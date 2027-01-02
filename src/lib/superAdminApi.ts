import { supabase } from "@/integrations/supabase/client";

/** Calls the protected Super Admin service and surfaces its plain-language error. */
export async function superAdminCall(body: Record<string, unknown>) {
  const { data, error } = await supabase.functions.invoke("super-admin", { body });
  if (error) {
    let msg = "Something went wrong";
    try { msg = (await (error as any).context?.json())?.error ?? msg; } catch { /* ignore */ }
    throw new Error(msg);
  }
  if (data?.error) throw new Error(data.error);
  return data;
}
