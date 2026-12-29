import { adminClient } from "../../../lib/serverAuth.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/*
 * Lets a client stop the Monday/Wednesday/Friday reminders.
 * GET shows a confirm button (so email link scanners don't stop them
 * by accident); POST does it.
 */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function page(title, message, form = "") {
  return new Response(
    `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title></head>
<body style="font-family:Arial,sans-serif;max-width:480px;margin:60px auto;padding:0 20px;color:#1f2933;line-height:1.6">
<h1 style="font-size:24px">${title}</h1><p>${message}</p>${form}
<p><a href="https://www.getcharightfitness.com/members" style="color:#7b611d">Back to my plan</a></p></body></html>`,
    { headers: { "content-type": "text/html; charset=utf-8" } }
  );
}

const invalid = () => page("Link not valid", "This link isn't valid. Reply to any email from Coach Que and he'll turn reminders off.");

export async function GET(request) {
  const token = new URL(request.url).searchParams.get("token") || "";
  if (!UUID.test(token)) return invalid();
  return page(
    "Stop reminders?",
    "You'll stop getting the Monday, Wednesday and Friday reminders. Your coaching doesn't change.",
    `<form method="post"><input type="hidden" name="token" value="${token}"><button style="background:#182230;color:#fff;border:0;padding:12px 20px;font-weight:bold;border-radius:4px">Stop my reminders</button></form>`
  );
}

export async function POST(request) {
  let token = new URL(request.url).searchParams.get("token") || "";
  try {
    const form = await request.formData();
    token = String(form.get("token") || token);
  } catch {}
  if (!UUID.test(token)) return invalid();

  const { data, error } = await adminClient()
    .from("client_reminders")
    .update({ enabled: false, stopped_at: new Date().toISOString() })
    .eq("stop_token", token)
    .select("user_id");
  if (error) {
    console.error("Stop reminders failed:", error);
    return page("Something went wrong", "Please reply to any email from Coach Que and he'll turn reminders off.");
  }
  if (!data?.length) return invalid();
  return page("Reminders are off", "You won't get these reminders anymore.");
}
