import { createClient } from "@supabase/supabase-js";
import {
  ASSISTANT_TOUCH_DAYS,
  OWNER_EMAIL,
  SITE,
  daysSinceSignup,
  localDate,
  sendBrevoEmail,
  sendFollowup,
} from "../../../lib/leadEmails.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/*
 * Runs once a day (see vercel.json):
 * 1. Sends each consenting lead the follow-up email that is due.
 * 2. Emails Que (and the assistant, ASSISTANT_EMAIL) a lead report:
 *    new leads from the last day and personal follow-ups due today.
 */

const CLOSED_STATUSES = ["enrolled", "not_now", "closed", "client", "customer"];
const LEAD_FIELDS =
  "id, created_at, first_name, email, phone, primary_goal, training_location, biggest_obstacle, source, email_consent, sms_consent, lead_status, followup_step, next_followup_at, unsubscribed_at, unsubscribe_token";

const esc = (v) =>
  String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

function getAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Supabase admin settings are missing.");
  return createClient(url, key, { auth: { persistSession: false } });
}

function isOpen(lead) {
  return !CLOSED_STATUSES.includes(String(lead.lead_status || "").toLowerCase());
}

function contactLine(lead) {
  const ways = [];
  if (lead.phone && lead.sms_consent) ways.push(`text ${esc(lead.phone)}`);
  else if (lead.phone) ways.push(`call ${esc(lead.phone)} (no text consent)`);
  ways.push(`email ${esc(lead.email)}`);
  return ways.join(" · ");
}

function leadRow(lead, extra = "") {
  const details = [lead.primary_goal, lead.training_location, lead.biggest_obstacle]
    .filter(Boolean)
    .map(esc)
    .join(" · ");
  return `<li style="margin-bottom:12px"><strong>${esc(lead.first_name || "No name")}</strong> (signed up ${esc(localDate(lead.created_at))})<br>
${details ? `${details}<br>` : ""}${contactLine(lead)}${extra}</li>`;
}

async function sendDueFollowups(admin) {
  const { data: due, error } = await admin
    .from("leads")
    .select(LEAD_FIELDS)
    .eq("email_consent", true)
    .is("unsubscribed_at", null)
    // Anything due by tonight goes out in this morning's run.
    .lte("next_followup_at", new Date(Date.now() + 12 * 3600000).toISOString())
    .lt("followup_step", 5)
    .limit(200);

  if (error) throw error;

  const results = { sent: 0, failed: 0, skipped: 0 };
  for (const lead of due || []) {
    if (!isOpen(lead)) {
      results.skipped++;
      continue;
    }
    try {
      const sent = await sendFollowup(admin, lead, Number(lead.followup_step) + 1);
      sent ? results.sent++ : results.skipped++;
    } catch (e) {
      console.error(`Follow-up email failed for lead ${lead.id}:`, e);
      results.failed++;
    }
  }
  return results;
}

async function sendDailyReport(admin, emailResults) {
  const since = new Date(Date.now() - 16 * 86400000).toISOString();
  const { data: recent, error } = await admin
    .from("leads")
    .select(LEAD_FIELDS)
    .gte("created_at", since)
    .order("created_at", { ascending: false })
    .limit(500);
  if (error) throw error;

  const now = new Date();
  const open = (recent || []).filter(isOpen);
  const newLeads = open.filter((l) => now - new Date(l.created_at) < 86400000);
  const touches = open
    .filter((l) => !l.unsubscribed_at)
    .map((l) => ({ lead: l, day: daysSinceSignup(l.created_at, now) }))
    .filter((x) => ASSISTANT_TOUCH_DAYS[x.day]);

  if (!newLeads.length && !touches.length && !emailResults.failed) {
    return { sent: false, reason: "nothing to report" };
  }

  const addressMissing = !process.env.BUSINESS_POSTAL_ADDRESS;
  const html = `<div style="font-family:Arial,sans-serif;font-size:14px;line-height:1.5;color:#1f2933;max-width:640px">
<h2 style="margin:0 0 4px">Lead report for ${esc(localDate(now))}</h2>
<p style="color:#52606d;margin-top:0">${newLeads.length} new lead${newLeads.length === 1 ? "" : "s"} · ${touches.length} personal follow-up${touches.length === 1 ? "" : "s"} due · ${emailResults.sent} automatic email${emailResults.sent === 1 ? "" : "s"} sent${emailResults.failed ? ` · <strong style="color:#b42318">${emailResults.failed} failed</strong>` : ""}</p>
${addressMissing ? `<p style="background:#fff4e5;padding:10px"><strong>Automatic follow-up emails are paused:</strong> add the business mailing address (BUSINESS_POSTAL_ADDRESS) in Vercel.</p>` : ""}
<h3>New leads: reply within the hour</h3>
${newLeads.length ? `<ul>${newLeads.map((l) => leadRow(l)).join("")}</ul>` : "<p>None in the last 24 hours.</p>"}
<h3>Personal follow-ups due today</h3>
${touches.length ? `<ul>${touches.map(({ lead, day }) => leadRow(lead, `<br><em>${esc(ASSISTANT_TOUCH_DAYS[day])}</em>`)).join("")}</ul>` : "<p>None today.</p>"}
<p style="color:#7b8794;font-size:12px">Skip anyone who already booked, enrolled, or said no, and update their Stage in the tracker. Only text people marked "text"; everyone else gets email or a call. Full scripts are in the assistant playbook. Leads in the database: ${esc(SITE)}.</p></div>`;

  const extra = String(process.env.ASSISTANT_EMAIL || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .map((email) => ({ email }));

  await sendBrevoEmail({
    to: [{ email: OWNER_EMAIL, name: "Que Kirby" }, ...extra],
    subject: `Leads today: ${newLeads.length} new, ${touches.length} follow-ups due`,
    html,
  });
  return { sent: true, newLeads: newLeads.length, followupsDue: touches.length };
}

export async function GET(request) {
  const auth = request.headers.get("authorization");
  if (!process.env.CRON_SECRET || auth !== `Bearer ${process.env.CRON_SECRET}`) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const admin = getAdmin();
    const emails = await sendDueFollowups(admin);
    const report = await sendDailyReport(admin, emails);
    return Response.json({ ok: true, emails, report });
  } catch (error) {
    console.error("Lead follow-up job failed:", error);
    return Response.json({ error: "Lead follow-up job failed." }, { status: 500 });
  }
}
