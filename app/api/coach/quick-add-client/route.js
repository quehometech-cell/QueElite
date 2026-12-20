import { randomUUID } from "crypto";
import { adminClient, getUser, requireCoachWorkspace } from "../../../../lib/serverAuth.js";

export const runtime = "nodejs";

/*
 * Add a gym client in seconds: name (required), phone, goal, email.
 * The client gets an account behind the scenes so sessions, progress and
 * messages work right away. Without an email, a private placeholder
 * address is used until the coach invites them to the app.
 */

const PLACEHOLDER_DOMAIN = "clients.getcharightfitness.com";
const clean = (v, n = 200) => (typeof v === "string" ? v.trim().slice(0, n) : "");

export async function POST(req) {
  try {
    const { user } = await getUser(req);
    if (!user) return Response.json({ error: "Please sign in again." }, { status: 401 });

    const admin = adminClient();
    const { workspace, error: denied } = await requireCoachWorkspace(admin, user.id);
    if (denied) return denied;

    const body = await req.json().catch(() => ({}));
    const fullName = clean(body.fullName, 120);
    const phone = clean(body.phone, 40);
    const goal = clean(body.goal, 200);
    const email = clean(body.email, 320).toLowerCase();

    if (!fullName) return Response.json({ error: "Enter the client's name." }, { status: 400 });
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return Response.json({ error: "That email doesn't look right." }, { status: 400 });
    }

    // Respect the workspace's client limit.
    const { count } = await admin
      .from("workspace_members")
      .select("id", { count: "exact", head: true })
      .eq("workspace_id", workspace.id)
      .eq("workspace_role", "client")
      .eq("status", "active");
    if (workspace.client_limit && count >= workspace.client_limit) {
      return Response.json({ error: `Your plan allows ${workspace.client_limit} active clients.` }, { status: 403 });
    }

    if (email) {
      const { data: existing } = await admin.from("profiles").select("id, role").eq("email", email).maybeSingle();
      if (existing) {
        return Response.json(
          { error: "Someone already has an account with that email. Use Invite client instead." },
          { status: 409 }
        );
      }
    }

    const loginEmail = email || `gym-${randomUUID()}@${PLACEHOLDER_DOMAIN}`;
    const { data: created, error: createError } = await admin.auth.admin.createUser({
      email: loginEmail,
      email_confirm: true,
      user_metadata: { full_name: fullName, added_by_coach: true },
    });
    if (createError || !created?.user) {
      return Response.json({ error: createError?.message || "Couldn't create the client." }, { status: 400 });
    }
    const clientId = created.user.id;

    // The sign-up trigger creates the profile; fill in the details.
    const { error: profileError } = await admin
      .from("profiles")
      .upsert({
        id: clientId,
        full_name: fullName,
        email: loginEmail,
        role: "member",
        membership_status: "active",
        phone: phone || null,
        goal: goal || null,
        added_by_coach: true,
      });
    if (profileError) throw profileError;

    const { error: memberError } = await admin.from("workspace_members").insert({
      workspace_id: workspace.id,
      user_id: clientId,
      workspace_role: "client",
      status: "active",
    });
    if (memberError) throw memberError;

    return Response.json({
      ok: true,
      client: { id: clientId, full_name: fullName, phone, goal, email: email || null },
    });
  } catch (error) {
    console.error("Quick add client failed:", error);
    return Response.json({ error: "Couldn't add the client. Please try again." }, { status: 500 });
  }
}
