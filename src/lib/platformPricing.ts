export interface PlatformPlan { id: string; name: string; description: string; pkr_price: number; usd_price: number | null; exchange_rate: number | null; auto_convert: boolean; enabled: boolean; duration_months: number | null; terms: string }
export function planAmount(plan: PlatformPlan, currency: string): number | null {
  if (currency === 'PKR') return Number(plan.pkr_price);
  if (currency !== 'USD') return null;
  if (plan.auto_convert && Number(plan.exchange_rate) > 0) return Math.round(Number(plan.pkr_price) * 2 / Number(plan.exchange_rate) * 100) / 100;
  return plan.usd_price == null ? null : Number(plan.usd_price);
}
export function formatPlanAmount(amount: number, currency: string) { return new Intl.NumberFormat('en-US', { style: 'currency', currency, maximumFractionDigits: currency === 'PKR' ? 0 : 2 }).format(amount); }
