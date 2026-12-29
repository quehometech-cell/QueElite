/*
 * Client reminders: Monday (start), Wednesday (check in), Friday (finish).
 * Day numbers match program_workouts.workout_day (Monday = 1).
 */

const TIME_ZONE = "America/New_York";
const DAY_NUMBERS = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 };
const SITE = "https://www.getcharightfitness.com";

const esc = (v) =>
  String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const COPY = {
  1: { subject: "New week, fresh start", open: "New week. Let's start it strong.", close: "Get this first one done and the rest of the week gets easier." },
  3: { subject: "Midweek check-in", open: "Halfway through the week. How's it going?", close: "Missed one? No stress. Just pick up with the next workout." },
  5: { subject: "Finish the week strong", open: "It's Friday. Let's finish strong.", close: "Tell me your win for the week in the chat. I want to hear it." },
};

/** Today's date (YYYY-MM-DD) and day number (Monday = 1) in Que's time zone. */
export function localDay(now = new Date()) {
  const weekday = new Intl.DateTimeFormat("en-US", { timeZone: TIME_ZONE, weekday: "short" }).format(now);
  const date = new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE }).format(now);
  return { date, day: DAY_NUMBERS[weekday] };
}

/** The reminder for a day, or null on days without one. */
export function buildReminder({ day, fullName, workout, stopToken }) {
  const copy = COPY[day];
  if (!copy) return null;

  const first = String(fullName || "").trim().split(/\s+/)[0] || "there";
  const minutes = Number(workout?.estimated_minutes || 0);
  let plan = "Open your plan to see what's next.";
  if (workout?.is_rest_day) plan = "Today is a recovery day. Take an easy walk, drink water, and get good sleep.";
  else if (workout?.name) plan = `Today is ${workout.name}${minutes ? `, about ${minutes} minutes` : ""}. Log it when you're done.`;

  const stopUrl = `${SITE}/api/stop-reminders?token=${encodeURIComponent(stopToken)}`;
  return {
    subject: copy.subject,
    push: `${copy.open} ${plan}`,
    unsubscribeUrl: stopUrl,
    html: `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.6;color:#1f2933;max-width:560px">
<p>Hi ${esc(first)},</p>
<p>${esc(copy.open)}</p>
<p><strong>${esc(plan)}</strong></p>
<p>${esc(copy.close)}</p>
<p><a href="${SITE}/members" style="display:inline-block;background:#f4c20d;color:#111;font-weight:bold;text-decoration:none;padding:12px 20px;border-radius:8px">Open my plan</a></p>
<p>Coach Que</p>
<hr style="border:none;border-top:1px solid #e4e7eb;margin:28px 0 14px">
<p style="font-size:12px;color:#7b8794">You get this on Mondays, Wednesdays and Fridays as a Get Cha Right Fitness client. <a href="${stopUrl}" style="color:#7b8794">Stop these reminders</a></p></div>`,
  };
}
