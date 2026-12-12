import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { createClient } from "npm:@supabase/supabase-js@2";

const response = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { ...corsHeaders, "Content-Type": "application/json" },
});

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return response({ error: "Method not allowed" }, 405);

  const url = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const authorization = request.headers.get("Authorization");
  if (!url || !anonKey || !serviceKey || !authorization) return response({ error: "Your session could not be verified" }, 401);

  let body: { currentPassword?: unknown; newPassword?: unknown };
  try {
    body = await request.json();
  } catch {
    return response({ error: "Enter your current and new passwords" }, 400);
  }

  const currentPassword = typeof body.currentPassword === "string" ? body.currentPassword : "";
  const newPassword = typeof body.newPassword === "string" ? body.newPassword : "";
  if (newPassword.length < 8 || newPassword.length > 72 || currentPassword.length < 1 || currentPassword.length > 72) {
    return response({ error: "Use a new password with at least 8 characters" }, 400);
  }
  if (currentPassword === newPassword) return response({ error: "Choose a password different from your current one" }, 400);

  const userClient = createClient(url, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data: authData, error: authError } = await userClient.auth.getUser();
  const user = authData.user;
  if (authError || !user?.email) return response({ error: "Your session could not be verified" }, 401);

  const verifier = createClient(url, anonKey, { auth: { autoRefreshToken: false, persistSession: false } });
  const { error: passwordError } = await verifier.auth.signInWithPassword({ email: user.email, password: currentPassword });
  if (passwordError) return response({ error: "Current password is incorrect" }, 400);

  const admin = createClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
  const { error: updateError } = await admin.auth.admin.updateUserById(user.id, { password: newPassword });
  if (updateError) return response({ error: "Password could not be changed" }, 400);

  const { error: profileError } = await admin
    .from("profiles")
    .update({ must_change_password: false })
    .eq("user_id", user.id);
  if (profileError) return response({ error: "Password changed, but account setup could not be completed. Sign in and try again." }, 500);

  await admin.from("store_credentials").update({ issued_password: null, changed_by_user: true, updated_at: new Date().toISOString() }).eq("user_id", user.id);

  return response({ ok: true });
});