import { storeDeviceStorage } from "@/lib/storeDeviceStorage";
import { settingsStorage } from "@/lib/storage";
import { normalizeBusinessType, type BusinessType } from "@/lib/businessTypes";

/** Branding allotted by the Super Admin, cached on the device so printing works offline. */
export interface StoreBrand {
  name: string;
  tagline?: string | null;
  logo_url?: string | null;
  phone?: string | null;
  whatsapp?: string | null;
  email?: string | null;
  address?: string | null;
  tax_number?: string | null;
  primary_color: string;
  accent_color: string;
  invoice_terms?: string | null;
  invoice_footer?: string | null;
  modules?: Record<string, boolean>;
  /** Decides which units and shortcuts this store sees; allotted by the Super Admin. */
  business_type?: string | null;
}
const KEY = "bazar-sahara-store-brand";
export const DEFAULT_BRAND: StoreBrand = {
  name: "MJ Traders", tagline: "Quality Products, Better Life", primary_color: "#1e3a8a", accent_color: "#d4a017",
  invoice_footer: "Thank You for Shopping with Us!",
};

export function getStoreBrand(): StoreBrand {
  try { const v = JSON.parse(storeDeviceStorage.getItem(KEY) || "null"); return v ? { ...DEFAULT_BRAND, ...v } : { ...DEFAULT_BRAND, name: settingsStorage.get().businessName || DEFAULT_BRAND.name }; }
  catch { return DEFAULT_BRAND; }
}

/** Saves the allotted brand and mirrors name/contact into store settings used by every printout. */
export function saveStoreBrand(brand: StoreBrand) {
  storeDeviceStorage.setItem(KEY, JSON.stringify(brand));
  settingsStorage.update({
    businessName: brand.name,
    ...(brand.address ? { businessAddress: brand.address } : {}),
    ...(brand.phone ? { businessPhone: brand.phone } : {}),
    ...(brand.email ? { businessEmail: brand.email } : {}),
  });
  window.dispatchEvent(new Event("store-brand-changed"));
}

/** A module is on unless the Super Admin switched it off. */
export const moduleEnabled = (brand: StoreBrand, key: string) => brand.modules?.[key] !== false;

/** The store's Business Type from the cached brand, so unit lists also work offline. */
export function getBusinessType(): BusinessType {
  return normalizeBusinessType(getStoreBrand().business_type);
}
