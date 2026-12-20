import * as webpush from "web-push";

/*
 * Phone notifications (Web Push). Works in Chrome/Android, desktop browsers,
 * and on iPhone/iPad (iOS 16.4+) once the site is added to the Home Screen.
 *
 * Needs NEXT_PUBLIC_VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY in Vercel.
 * Without them, sending is skipped quietly.
 */

let configured = false;
function configure() {
  if (configured) return true;
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  if (!pub || !priv) return false;
  webpush.setVapidDetails(
    process.env.VAPID_SUBJECT || "mailto:que@getcharightfitness.com",
    pub,
    priv
  );
  configured = true;
  return true;
}

/**
 * Send one notification to every device the given users have turned
 * notifications on for. Expired devices are removed.
 * Returns how many devices received it.
 */
export async function sendPushToUsers(admin, userIds, { title, body, url = "/", tag }) {
  const ids = [...new Set((userIds || []).filter(Boolean))];
  if (!ids.length || !configure()) return 0;

  const { data: subs, error } = await admin
    .from("push_subscriptions")
    .select("id, endpoint, p256dh, auth")
    .in("user_id", ids);
  if (error) throw error;

  const payload = JSON.stringify({ title, body: String(body || "").slice(0, 180), url, tag });
  let delivered = 0;

  await Promise.all(
    (subs || []).map(async (s) => {
      try {
        await webpush.sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          payload,
          { TTL: 60 * 60 * 24 }
        );
        delivered++;
      } catch (e) {
        // 404/410: the device unsubscribed or the browser was reset.
        if (e?.statusCode === 404 || e?.statusCode === 410) {
          await admin.from("push_subscriptions").delete().eq("id", s.id);
        } else {
          console.error("Push failed:", e?.statusCode, e?.body || e?.message);
        }
      }
    })
  );
  return delivered;
}

/** Workspace owners (coaches) who can see this client. */
export async function coachesForClient(admin, clientId) {
  const { data, error } = await admin
    .from("workspace_members")
    .select("workspace_id, coach_workspaces!inner(owner_id)")
    .eq("user_id", clientId)
    .eq("workspace_role", "client")
    .eq("status", "active");
  if (error) throw error;
  return (data || []).map((r) => r.coach_workspaces?.owner_id).filter(Boolean);
}
