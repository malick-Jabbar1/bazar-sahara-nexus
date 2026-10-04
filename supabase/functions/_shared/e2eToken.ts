import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";

export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

/** Constant-time comparison of the x-e2e-token header with E2E_PROVISION_TOKEN. */
export function checkE2EToken(req: Request): Response | null {
  const expected = Deno.env.get("E2E_PROVISION_TOKEN");
  if (!expected || expected.length < 24) return json({ error: "E2E provisioning is not configured" }, 503);
  const got = req.headers.get("x-e2e-token") ?? "";
  const a = new TextEncoder().encode(got);
  const b = new TextEncoder().encode(expected);
  let diff = a.length ^ b.length;
  for (let i = 0; i < b.length; i++) diff |= (a[i] ?? 0) ^ b[i];
  return diff === 0 ? null : json({ error: "Unauthorized" }, 401);
}
