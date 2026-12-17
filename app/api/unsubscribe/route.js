import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/*
 * One-click unsubscribe from the automatic follow-up emails.
 * GET shows a confirm button (so link scanners in email apps
 * don't unsubscribe people by accident); POST does it. The
 * List-Unsubscribe header in each email also POSTs here.
 */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function page(title, message, form = "") {
  return new Response(
    `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title></head>
<body style="font-family:Arial,sans-serif;max-width:480px;margin:60px auto;padding:0 20px;color:#1f2933;line-height:1.6">
<h1 style="font-size:24px">${title}</h1><p>${message}</p>${form}
<p><a href="https://www.getcharightfitness.com" style="color:#7b611d">Back to Get Cha Right Fitness</a></p></body></html>`,
    { headers: { "content-type": "text/html; charset=utf-8" } }
  );
}

async function unsubscribe(token) {
  if (!token || !UUID.test(token)) return false;
  const admin = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY,
    { auth: { persistSession: false } }
  );
  const { data, error } = await admin
    .from("leads")
    .update({ unsubscribed_at: new Date().toISOString(), next_followup_at: null })
    .eq("unsubscribe_token", token)
    .select("id");
  if (error) throw error;
  return Boolean(data?.length);
}

export async function GET(request) {
  const token = new URL(request.url).searchParams.get("token") || "";
  if (!UUID.test(token)) {
    return page("Link not valid", "This unsubscribe link isn't valid. Reply to any email from Coach Que and we'll remove you.");
  }
  return page(
    "Unsubscribe",
    "Stop getting follow-up emails from Get Cha Right Fitness?",
    `<form method="post"><input type="hidden" name="token" value="${token}"><button style="background:#182230;color:#fff;border:0;padding:12px 20px;font-weight:bold;border-radius:4px">Unsubscribe me</button></form>`
  );
}

export async function POST(request) {
  let token = new URL(request.url).searchParams.get("token") || "";
  try {
    const form = await request.formData();
    token = String(form.get("token") || token);
  } catch {}

  try {
    await unsubscribe(token);
  } catch (error) {
    console.error("Unsubscribe failed:", error);
    return page("Something went wrong", "Please reply to any email from Coach Que and we'll remove you.");
  }
  return page("You're unsubscribed", "You won't get any more follow-up emails from us.");
}
