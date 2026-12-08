import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { createClient } from "npm:@supabase/supabase-js@2";

const response = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { ...corsHeaders, "Content-Type": "application/json" },
});

const invalidCredentials = () => response({ error: "Invalid username or password" }, 401);

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return response({ error: "Method not allowed" }, 405);

  const url = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !anonKey || !serviceKey) return response({ error: "Sign-in is temporarily unavailable" }, 503);

  let body: { username?: unknown; password?: unknown };
  try {
    body = await request.json();
  } catch {
    return invalidCredentials();
  }

  const username = typeof body.username === "string" ? body.username.trim() : "";
  const password = typeof body.password === "string" ? body.password : "";
  if (!/^[a-zA-Z0-9._-]{3,30}$/.test(username) || password.length < 1 || password.length > 72) {
    return invalidCredentials();
  }

  const admin = createClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
  const authClient = createClient(url, anonKey, { auth: { autoRefreshToken: false, persistSession: false } });
  const { data: profile } = await admin
    .from("profiles")
    .select("user_id")
    .ilike("username", username)
    .maybeSingle();

  let email: string | undefined;
  if (profile?.user_id) {
    const { data } = await admin.auth.admin.getUserById(profile.user_id);
    email = data.user?.email;
  }

  if (!email) {
    await authClient.auth.signInWithPassword({ email: "unknown-user@invalid.local", password });
    return invalidCredentials();
  }

  const { data, error } = await authClient.auth.signInWithPassword({ email, password });
  if (error || !data.session) return invalidCredentials();

  return response({
    session: {
      access_token: data.session.access_token,
      refresh_token: data.session.refresh_token,
    },
  });
});