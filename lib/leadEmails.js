/*
 * Automatic follow-up emails for people who take the free
 * 3-Day Coaching Preview and tick "Email me my coaching
 * information and follow-ups", plus the daily lead report
 * for Que and his assistant.
 *
 * Sent through Brevo (BREVO_API_KEY). Every follow-up email
 * carries an unsubscribe link and the business mailing address
 * (BUSINESS_POSTAL_ADDRESS); without that address, follow-ups
 * are held back, as US email law (CAN-SPAM) requires it.
 */

export const SITE = "https://www.getcharightfitness.com";
export const BOOKING_URL =
  "https://calendly.com/quehometech/15-minute-program-walkthrough";
export const ENROLL_URL = `${SITE}/online-coaching`;
export const OWNER_EMAIL = "que@getcharightfitness.com";
export const TIME_ZONE = "America/New_York";

// Days after signup for emails 2..5 (email 1 goes right away).
export const FOLLOWUP_DAYS = [0, 2, 4, 7, 10];

// Days after signup when the assistant sends a personal message
// (matches the follow-up schedule in the assistant playbook).
export const ASSISTANT_TOUCH_DAYS = {
  1: 'Day 1: "Hey [Name], just checking you got the preview. Did you get to try Day 1 yet?"',
  3: 'Day 3: "How did the first workout feel? Any exercise that felt off?"',
  6: 'Day 6: "Que has a few call times open this week. Want me to hold one for you?"',
  10: 'Day 10: "Quick one: is getting in shape still a priority for you, or should I check back later?"',
  14: 'Day 14: "I\'ll stop bugging you! If you ever want a plan built around you, just reply here." Then mark Not now.',
};

const esc = (v) =>
  String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

/** The 5 follow-up emails. `n` is 1..5. */
export function followupEmail(n, lead) {
  const name = lead.first_name ? esc(lead.first_name) : "there";
  const goal = lead.primary_goal ? esc(lead.primary_goal).toLowerCase() : "";

  const emails = {
    1: {
      subject: "Your free 3-day coaching preview",
      body: `<p>Hey ${name},</p>
<p>Thanks for taking the free 3-Day Coaching Preview. Start with Day 1 this week. It's built around your goal${goal ? ` (${goal})` : ""}, your equipment, and your schedule.</p>
<p>I'm Que. I've coached for 10 years, including 5 years leading fitness in the U.S. Army. Today I work with busy adults over 35, former athletes, and people getting back into training who want to get strong without getting hurt.</p>
<p>Hit reply and tell me one thing: <strong>what's the biggest thing holding you back from training right now?</strong> I read every reply.</p>
<p>Coach Que</p>`,
    },
    2: {
      subject: "Why I don't coach you like a 22-year-old",
      body: `<p>Hey ${name},</p>
<p>Most programs are written for young athletes with no aches and unlimited time. That's not you, and it shouldn't be your plan.</p>
<p>After 35 the goal changes: move well first, build strength steadily, and stay consistent. That's why every plan I write starts with how your body moves, your training history, your equipment, and your week.</p>
<p>How did Day 1 go? Reply and let me know.</p>
<p>Coach Que</p>`,
    },
    3: {
      subject: "The 3 mistakes that keep adults over 35 stuck",
      body: `<p>Hey ${name},</p>
<p>I see the same three things over and over:</p>
<ol><li>Doing too much too fast, then stopping for weeks.</li><li>Following workouts built for someone else's body and equipment.</li><li>Going it alone, with nobody checking form or adjusting the plan.</li></ol>
<p>The fix for all three is the same: a plan that fits you, and someone checking in every week.</p>
<p>Coach Que</p>`,
    },
    4: {
      subject: "What 12 weeks of coaching actually looks like",
      body: `<p>Hey ${name},</p>
<p>Here's how the 12-Week Online Strength &amp; Nutrition Rebuild works:</p>
<ul><li><strong>Weeks 1 to 4, Rebuild:</strong> movement quality, foundation strength, simple nutrition habits.</li><li><strong>Weeks 5 to 8, Strengthen:</strong> heavier progressions, better technique, conditioning.</li><li><strong>Weeks 9 to 12, Perform:</strong> test your progress and leave with a plan for what's next.</li></ul>
<p>Every week you check in, send a form video, and I adjust your plan. Everything lives in your private client portal.</p>
<p>Questions? Just reply to this email.</p>
<p>Coach Que</p>`,
    },
    5: {
      subject: "Want a plan built around you?",
      body: `<p>Hey ${name},</p>
<p>If the 3-day preview felt good, the next step is the 12-Week Online Strength &amp; Nutrition Rebuild: an individual program, nutrition coaching, weekly check-ins, video form reviews, and your own client portal.</p>
<p>It's $997, or 3 payments of $349.</p>
<p><a href="${BOOKING_URL}">Book a free 15-minute call</a> and we'll see if it's a fit. No obligation. Or, if you're ready, <a href="${ENROLL_URL}">enroll here</a>.</p>
<p>Coach Que</p>`,
    },
  };

  const email = emails[n];
  if (!email) return null;

  const unsubscribeUrl = `${SITE}/api/unsubscribe?token=${encodeURIComponent(lead.unsubscribe_token)}`;
  const address = esc(process.env.BUSINESS_POSTAL_ADDRESS || "");

  return {
    subject: email.subject,
    html: `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.6;color:#1f2933;max-width:560px">${email.body}
<hr style="border:none;border-top:1px solid #e4e7eb;margin:28px 0 14px">
<p style="font-size:12px;color:#7b8794">You're getting this because you took the free 3-Day Coaching Preview at getcharightfitness.com and asked for follow-ups.<br>
Get Cha Right Fitness · ${address}<br>
<a href="${unsubscribeUrl}" style="color:#7b8794">Unsubscribe</a></p></div>`,
    unsubscribeUrl,
  };
}

/** When email number `n` (2..5) is due, counted from signup. */
export function followupDueAt(createdAt, n) {
  const days = FOLLOWUP_DAYS[n - 1];
  if (days === undefined) return null;
  const d = new Date(createdAt);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString();
}

/** Calendar date (YYYY-MM-DD) in Que's time zone. */
export function localDate(value) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE }).format(new Date(value));
}

/** Whole days between signup and today, in Que's time zone. */
export function daysSinceSignup(createdAt, now = new Date()) {
  const a = new Date(`${localDate(createdAt)}T00:00:00Z`);
  const b = new Date(`${localDate(now)}T00:00:00Z`);
  return Math.round((b - a) / 86400000);
}

export async function sendBrevoEmail({ to, subject, html, unsubscribeUrl }) {
  if (!process.env.BREVO_API_KEY) throw new Error("BREVO_API_KEY is not set.");

  const payload = {
    sender: { name: "Coach Que · Get Cha Right Fitness", email: OWNER_EMAIL },
    replyTo: { email: OWNER_EMAIL, name: "Coach Que" },
    to,
    subject,
    htmlContent: html,
  };
  if (unsubscribeUrl) payload.headers = { "List-Unsubscribe": `<${unsubscribeUrl}>` };

  const response = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: {
      "api-key": process.env.BREVO_API_KEY,
      "content-type": "application/json",
      accept: "application/json",
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const text = await response.text().catch(() => "");
    throw new Error(`Brevo responded ${response.status}: ${text.slice(0, 300)}`);
  }
  return response.json().catch(() => ({}));
}

/**
 * Send follow-up email `n` to a lead and save its progress.
 * Returns true if sent. Never sends twice: it only moves a lead
 * from step n-1 to step n.
 */
export async function sendFollowup(admin, lead, n) {
  if (!lead.email_consent || lead.unsubscribed_at) return false;
  if (!process.env.BUSINESS_POSTAL_ADDRESS) return false;
  if (Number(lead.followup_step) !== n - 1) return false;

  // Claim the step first, so two runs can't both send it.
  const { data: claimed, error: claimError } = await admin
    .from("leads")
    .update({
      followup_step: n,
      next_followup_at: followupDueAt(lead.created_at, n + 1),
      last_contacted_at: new Date().toISOString(),
    })
    .eq("id", lead.id)
    .eq("followup_step", n - 1)
    .select("id");

  if (claimError) throw claimError;
  if (!claimed?.length) return false;

  const email = followupEmail(n, lead);
  try {
    await sendBrevoEmail({
      to: [{ email: lead.email, name: lead.first_name || undefined }],
      ...email,
    });
  } catch (error) {
    // Put the step back so tomorrow's run tries again.
    await admin
      .from("leads")
      .update({ followup_step: n - 1, next_followup_at: new Date().toISOString() })
      .eq("id", lead.id)
      .eq("followup_step", n);
    throw error;
  }
  return true;
}
