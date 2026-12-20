import { adminClient, getUser, requireCoachWorkspace, userClient } from "../../../../lib/serverAuth.js";

export const runtime = "nodejs";

/*
 * Invite a client the coach already added (e.g. a quick-added gym client)
 * to use the app: saves their real email if needed, then emails a
 * one-tap sign-in link to their member area.
 */

const PLACEHOLDER_DOMAIN = "@clients.getcharightfitness.com";

export async function POST(req) {
  try {
    const { user, token } = await getUser(req);
    if (!user) return Response.json({ error: "Please sign in again." }, { status: 401 });

    const admin = adminClient();
    const { workspace, error: denied } = await requireCoachWorkspace(admin, user.id);
    if (denied) return denied;

    const body = await req.json().catch(() => ({}));
    const clientId = String(body.clientId || "");
    const email = String(body.email || "").trim().toLowerCase();

    const { data: membership } = await admin
      .from("workspace_members")
      .select("id")
      .eq("workspace_id", workspace.id)
      .eq("user_id", clientId)
      .eq("workspace_role", "client")
      .eq("status", "active")
      .maybeSingle();
    if (!membership) return Response.json({ error: "That client isn't in your workspace." }, { status: 404 });

    const { data: profile } = await admin.from("profiles").select("id, email, full_name").eq("id", clientId).single();
    let target = profile?.email || "";

    if (!target || target.endsWith(PLACEHOLDER_DOMAIN)) {
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return Response.json({ error: "Enter the client's email to invite them." }, { status: 400 });
      }
      const { data: taken } = await admin.from("profiles").select("id").eq("email", email).maybeSingle();
      if (taken && taken.id !== clientId) {
        return Response.json({ error: "That email already belongs to another account." }, { status: 409 });
      }
      const { error: updError } = await admin.auth.admin.updateUserById(clientId, { email, email_confirm: true });
      if (updError) return Response.json({ error: updError.message }, { status: 400 });
      await admin.from("profiles").update({ email }).eq("id", clientId);
      target = email;
    }

    const redirect = "https://www.getcharightfitness.com/members";
    const { error: otpError } = await userClient(token).auth.signInWithOtp({
      email: target,
      options: { shouldCreateUser: false, emailRedirectTo: redirect },
    });
    if (otpError) return Response.json({ error: otpError.message }, { status: 400 });

    return Response.json({ ok: true, email: target, message: `Sign-in link emailed to ${target}.` });
  } catch (error) {
    console.error("Invite to app failed:", error);
    return Response.json({ error: "Couldn't send the invite. Please try again." }, { status: 500 });
  }
}
