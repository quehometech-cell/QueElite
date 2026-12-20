import { adminClient, getUser } from "../../../lib/serverAuth.js";
import { coachesForClient, sendPushToUsers } from "../../../lib/push.js";

export const runtime = "nodejs";

/*
 * Called right after the app saves something the other side should hear
 * about. The server re-reads the record and checks the caller created it,
 * so nobody can send arbitrary notifications.
 *   { type: "message", id }  -> notify the other person in the conversation
 *   { type: "checkin", id }  -> notify the client's coach
 */
export async function POST(req) {
  try {
    const { user } = await getUser(req);
    if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });
    const admin = adminClient();
    const { type, id } = await req.json().catch(() => ({}));

    if (type === "message") {
      const { data: msg } = await admin
        .from("client_messages")
        .select("id, client_id, sender_id, body")
        .eq("id", id)
        .maybeSingle();
      if (!msg || msg.sender_id !== user.id) return Response.json({ ok: false }, { status: 404 });

      const { data: sender } = await admin.from("profiles").select("full_name").eq("id", user.id).single();
      const fromClient = msg.sender_id === msg.client_id;
      const recipients = fromClient ? await coachesForClient(admin, msg.client_id) : [msg.client_id];
      const sent = await sendPushToUsers(admin, recipients, {
        title: fromClient ? `${sender?.full_name || "Client"}` : "Coach Que",
        body: msg.body,
        url: fromClient ? `/coach/app?client=${msg.client_id}&tab=chat` : "/members?tab=messages",
        tag: `chat-${msg.client_id}`,
      });
      return Response.json({ ok: true, sent });
    }

    if (type === "checkin") {
      const { data: checkin } = await admin
        .from("weekly_checkins")
        .select("id, user_id")
        .eq("id", id)
        .maybeSingle();
      if (!checkin || checkin.user_id !== user.id) return Response.json({ ok: false }, { status: 404 });
      const { data: client } = await admin.from("profiles").select("full_name").eq("id", user.id).single();
      const sent = await sendPushToUsers(admin, await coachesForClient(admin, user.id), {
        title: "New weekly check-in",
        body: `${client?.full_name || "A client"} just submitted their check-in.`,
        url: `/coach/app?client=${user.id}`,
        tag: `checkin-${user.id}`,
      });
      return Response.json({ ok: true, sent });
    }

    return Response.json({ error: "Unknown type" }, { status: 400 });
  } catch (error) {
    console.error("Notify failed:", error);
    return Response.json({ error: "Notify failed" }, { status: 500 });
  }
}
