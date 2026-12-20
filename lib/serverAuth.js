import { createClient } from "@supabase/supabase-js";

/* Shared helpers for API routes that act for a signed-in user. */

export function adminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY,
    { auth: { persistSession: false, autoRefreshToken: false } }
  );
}

export function userClient(token) {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      global: { headers: { Authorization: `Bearer ${token}` } },
      auth: { persistSession: false, autoRefreshToken: false },
    }
  );
}

/** The signed-in user from the request's Bearer token, or null. */
export async function getUser(req) {
  const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!token) return { user: null, token: null };
  const { data, error } = await userClient(token).auth.getUser(token);
  if (error || !data?.user) return { user: null, token: null };
  return { user: data.user, token };
}

/** The coach's own workspace, or an error response. */
export async function requireCoachWorkspace(admin, userId) {
  const { data: profile } = await admin.from("profiles").select("id, role").eq("id", userId).single();
  if (!profile || !["coach", "admin"].includes(profile.role)) {
    return { error: Response.json({ error: "Coach access required." }, { status: 403 }) };
  }
  const { data: workspace } = await admin
    .from("coach_workspaces")
    .select("id, owner_id, name, brand_name, client_limit, subscription_status, subscription_tier")
    .eq("owner_id", userId)
    .maybeSingle();
  if (!workspace) {
    return { error: Response.json({ error: "Your coach workspace is not set up yet." }, { status: 403 }) };
  }
  return { workspace, profile };
}
