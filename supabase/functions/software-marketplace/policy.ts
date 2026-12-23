export type PurchaseAccess = { user_id: string; status: string; expires_at: string | null };
export function canDownloadPurchase(p: PurchaseAccess | null, userId: string, now = Date.now()): boolean {
  return !!p && p.user_id === userId && p.status === 'approved' && (p.expires_at === null || new Date(p.expires_at).getTime() > now);
}
export function accessExpiry(days: number | null, now = Date.now()): string | null {
  if (days === null) return null;
  if (!Number.isInteger(days) || days < 1 || days > 3650) throw new Error('Invalid access duration');
  return new Date(now + days * 86400000).toISOString();
}
