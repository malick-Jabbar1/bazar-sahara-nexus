import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { createClient } from "npm:@supabase/supabase-js@2";
import { checkE2EToken, json } from "../_shared/e2eToken.ts";

export const E2E_ADMIN_EMAIL = "e2e-admin@ci.local";

function randomPassword() {
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  return "E2e!" + btoa(String.fromCharCode(...bytes)).replace(/[^A-Za-z0-9]/g, "x");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const denied = checkE2EToken(req);
  if (denied) return denied;

  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false },
  });
  const password = randomPassword();

  try {
    // Find existing test user (only this one email is ever touched).
    let userId: string | null = null;
    for (let page = 1; page <= 20 && !userId; page++) {
      const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
      if (error) throw error;
      userId = data.users.find((u) => u.email?.toLowerCase() === E2E_ADMIN_EMAIL)?.id ?? null;
      if (data.users.length < 200) break;
    }

    if (userId) {
      const { error } = await admin.auth.admin.updateUserById(userId, { password, email_confirm: true });
      if (error) throw error;
    } else {
      const { data, error } = await admin.auth.admin.createUser({
        email: E2E_ADMIN_EMAIL,
        password,
        email_confirm: true,
        user_metadata: { display_name: "CI Test Admin" },
      });
      if (error) throw error;
      userId = data.user.id;
    }

    const { error: roleErr } = await admin
      .from("user_roles")
      .upsert({ user_id: userId, role: "admin" }, { onConflict: "user_id,role" });
    if (roleErr) throw roleErr;

    return json({ email: E2E_ADMIN_EMAIL, password, user_id: userId });
  } catch (e) {
    console.error("provision-e2e-user failed", e);
    return json({ error: e instanceof Error ? e.message : "Provisioning failed" }, 500);
  }
});
