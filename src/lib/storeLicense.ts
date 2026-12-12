/** Pure subscription/licence evaluation shared by the lock screen and Super Admin. */
export type PlanType = "monthly" | "yearly" | "forever";
export interface LicenseInfo {
  status: "active" | "blocked" | string;
  plan_type: PlanType | string;
  renewal_date: string | null;
  grace_days: number;
  /** Time reported by the server when this licence was fetched (ISO). */
  server_time: string;
}
export type LicenseState = "forever" | "active" | "due_soon" | "grace" | "expired" | "blocked" | "clock_tampered" | "verify_online";
export interface LicenseVerdict { state: LicenseState; locked: boolean; daysLeft: number | null; message: string }

const DAY = 86_400_000;
/** Allowed backward clock drift before we treat it as rollback. */
export const CLOCK_TOLERANCE_MS = 6 * 3_600_000;
/** Longest a non-lifetime store may work without checking in online. */
export const OFFLINE_LIMIT_DAYS = 5;

const dayStart = (iso: string) => { const d = new Date(iso); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()); };

/**
 * @param license  last licence from the server (live or cached)
 * @param deviceNow current device time (ms)
 * @param highestSeen highest time (ms) this device has ever trusted (server or device)
 * @param online whether `license` was just fetched from the server
 */
export function evaluateLicense(license: LicenseInfo, deviceNow: number, highestSeen: number, online: boolean): LicenseVerdict {
  if (license.status === "blocked") return { state: "blocked", locked: true, daysLeft: null, message: "This store has been blocked by the platform owner." };
  if (license.plan_type === "forever") return { state: "forever", locked: false, daysLeft: null, message: "Lifetime licence" };
  if (!online && deviceNow + CLOCK_TOLERANCE_MS < highestSeen) {
    return { state: "clock_tampered", locked: true, daysLeft: null, message: "The device date or time was moved back. Correct it and connect to the internet." };
  }
  const now = online ? new Date(license.server_time).getTime() : Math.max(deviceNow, highestSeen);
  if (!online && now - new Date(license.server_time).getTime() > OFFLINE_LIMIT_DAYS * DAY) {
    return { state: "verify_online", locked: true, daysLeft: null, message: `Connect to the internet to verify your subscription (offline more than ${OFFLINE_LIMIT_DAYS} days).` };
  }
  if (!license.renewal_date) return { state: "active", locked: false, daysLeft: null, message: "Active" };
  const today = dayStart(new Date(now).toISOString());
  const daysLeft = Math.round((dayStart(license.renewal_date) - today) / DAY);
  if (daysLeft >= 0) return { state: daysLeft <= 3 ? "due_soon" : "active", locked: false, daysLeft, message: daysLeft <= 3 ? `Subscription renews in ${daysLeft} day(s).` : "Active" };
  const graceLeft = license.grace_days + daysLeft;
  if (graceLeft >= 0) return { state: "grace", locked: false, daysLeft, message: `Payment overdue. ${graceLeft} day(s) left before this store is locked.` };
  return { state: "expired", locked: true, daysLeft, message: "Your subscription payment is overdue and this store is locked." };
}

/** Next renewal after a payment: extends from the later of today or the current renewal date. */
export function nextRenewal(plan: string, current: string | null, today = new Date()): string | null {
  if (plan === "forever") return null;
  const t = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()));
  const base = current && new Date(current) > t ? new Date(current) : t;
  if (plan === "monthly") base.setUTCMonth(base.getUTCMonth() + 1); else base.setUTCFullYear(base.getUTCFullYear() + 1);
  return base.toISOString().slice(0, 10);
}
