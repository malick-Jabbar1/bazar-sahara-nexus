import { supabase } from "@/integrations/supabase/client";

export type AuditAction =
  | "role_change"
  | "sign_in"
  | "profile_update"
  | "sale_created"
  | "sale_deleted"
  | "payment_received"
  | "supplier_entry_posted"
  | "product_created"
  | "product_updated"
  | "product_deleted"
  | "stock_adjustment"
  | "customer_created"
  | "customer_updated"
  | "customer_deleted";

export const logAuditEvent = async (
  action: AuditAction,
  details: Record<string, any>,
  targetUserId?: string
) => {
  try {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    await supabase.from("audit_log").insert({
      performed_by: user.id,
      action,
      target_user_id: targetUserId || null,
      details,
    });
  } catch (err) {
    console.error("Failed to log audit event:", err);
  }
};
