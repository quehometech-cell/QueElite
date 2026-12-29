import { adminClient } from "../../../lib/serverAuth.js";
import { sendBrevoEmail } from "../../../lib/leadEmails.js";
import { sendPushToUsers } from "../../../lib/push.js";
import { buildReminder, localDay } from "../../../lib/clientReminders.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/*
 * Runs Monday, Wednesday and Friday mornings (see vercel.json).
 * Sends only to people switched on in client_reminders who are still
 * active clients (or the coach, for testing), once per day at most.
 */

async function todaysWorkout(db, userId, day) {
  const { data: assigned, error } = await db
    .from("member_programs")
    .select("program_id, current_week")
    .eq("user_id", userId)
    .eq("status", "active")
    .order("assigned_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  if (!assigned) return null;

  const { data: week, error: weekError } = await db
    .from("program_weeks")
    .select("id")
    .eq("program_id", assigned.program_id)
    .eq("week_number", assigned.current_week || 1)
    .maybeSingle();
  if (weekError) throw weekError;
  if (!week) return null;

  const { data: workout, error: workoutError } = await db
    .from("program_workouts")
    .select("name, estimated_minutes, is_rest_day")
    .eq("program_week_id", week.id)
    .eq("workout_day", day)
    .limit(1)
    .maybeSingle();
  if (workoutError) throw workoutError;
  return workout;
}

async function canReceive(db, profile) {
  if (["coach", "admin"].includes(profile.role)) return true;
  const { data, error } = await db
    .from("workspace_members")
    .select("id")
    .eq("user_id", profile.id)
    .eq("workspace_role", "client")
    .eq("status", "active")
    .limit(1);
  if (error) throw error;
  return Boolean(data?.length);
}

export async function GET(request) {
  const auth = request.headers.get("authorization");
  if (!process.env.CRON_SECRET || auth !== `Bearer ${process.env.CRON_SECRET}`) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { date, day } = localDay();
  if (![1, 3, 5].includes(day)) return Response.json({ ok: true, skipped: "not a reminder day" });

  const db = adminClient();
  const { data: rows, error } = await db
    .from("client_reminders")
    .select("user_id, stop_token, last_sent_on, profiles(id, full_name, email, role)")
    .eq("enabled", true)
    .is("stopped_at", null);
  if (error) {
    console.error("Client reminders failed:", error);
    return Response.json({ error: "Client reminders failed." }, { status: 500 });
  }

  const results = { sent: 0, skipped: 0, failed: 0 };
  for (const row of rows || []) {
    const profile = row.profiles;
    let claimed = false;
    try {
      if (!profile?.email || row.last_sent_on === date || !(await canReceive(db, profile))) {
        results.skipped++;
        continue;
      }
      const workout = await todaysWorkout(db, row.user_id, day);
      const reminder = buildReminder({ day, fullName: profile.full_name, workout, stopToken: row.stop_token });

      // Claim today first, so two runs can't both send.
      const { data: claim, error: claimError } = await db
        .from("client_reminders")
        .update({ last_sent_on: date })
        .eq("user_id", row.user_id)
        .eq("enabled", true)
        .is("stopped_at", null)
        .or(`last_sent_on.is.null,last_sent_on.neq.${date}`)
        .select("user_id");
      if (claimError) throw claimError;
      if (!claim?.length) {
        results.skipped++;
        continue;
      }
      claimed = true;

      await sendBrevoEmail({
        to: [{ email: profile.email, name: profile.full_name || undefined }],
        subject: reminder.subject,
        html: reminder.html,
        unsubscribeUrl: reminder.unsubscribeUrl,
      });
      results.sent++;

      // A phone alert is a bonus. The email already went out.
      await sendPushToUsers(db, [row.user_id], {
        title: "Coach Que",
        body: reminder.push,
        url: "/members",
        tag: `reminder-${date}`,
      }).catch((e) => console.error("Reminder alert failed:", e));
    } catch (e) {
      console.error(`Reminder failed for ${row.user_id}:`, e);
      results.failed++;
      if (claimed) {
        await db.from("client_reminders").update({ last_sent_on: row.last_sent_on }).eq("user_id", row.user_id);
      }
    }
  }
  return Response.json({ ok: true, ...results });
}
