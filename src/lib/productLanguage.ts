import { storeDeviceStorage } from "@/lib/storeDeviceStorage";
import { useEffect, useState } from "react";
import type { Product } from "@/types";

export type ProductLanguage = string;
export type ProductTranslations = Partial<Record<string, string>>;

export const PRODUCT_LANGUAGES: Array<{ value: ProductLanguage; label: string; speech: string; rtl: boolean }> = [
  { value: "en", label: "English", speech: "en-PK", rtl: false },
  { value: "ur", label: "اردو (Urdu)", speech: "ur-PK", rtl: true },
  { value: "ar", label: "العربية (Arabic)", speech: "ar-SA", rtl: true },
  { value: "fa", label: "فارسی (Persian)", speech: "fa-IR", rtl: true },
];

const STORAGE_KEY = "bazar-sahara-product-language";
const EVENT = "product-language-change";

export function isRtl(language: ProductLanguage): boolean {
  return /^(ur|ar|fa|ps|he|sd|ug)(-|$)/.test(language);
}

export function speechLanguage(language: ProductLanguage): string {
  return PRODUCT_LANGUAGES.find((entry) => entry.value === language)?.speech ?? "en-PK";
}

/** Returns the name in the chosen language, falling back to the primary name so a line is never blank. */
export function localizedName(
  item: { name?: string; productName?: string; translations?: ProductTranslations; nameTranslations?: ProductTranslations },
  language: ProductLanguage,
): string {
  const primary = item.name ?? item.productName ?? "";
  if (language === "en") return primary;
  const translated = (item.translations ?? item.nameTranslations)?.[language]?.trim();
  return translated || primary;
}

/** Every name a product can be searched by, in all languages. */
export function productSearchText(product: Pick<Product, "name" | "sku" | "category" | "translations">): string {
  return [product.name, product.sku, product.category, ...Object.values(product.translations ?? {})]
    .filter(Boolean).join(" ").toLowerCase();
}

export function matchesProductSearch(product: Pick<Product, "name" | "sku" | "category" | "translations">, query: string): boolean {
  const needle = query.trim().toLowerCase();
  return !needle || productSearchText(product).includes(needle);
}

export function getProductLanguage(): ProductLanguage {
  try {
    const value = storeDeviceStorage.getItem(STORAGE_KEY);
    if (value && /^[a-z]{2,3}(?:-[a-z]{2})?$/.test(value)) return value;
  } catch { /* storage unavailable */ }
  return "en";
}

export function setProductLanguage(language: ProductLanguage): void {
  try { storeDeviceStorage.setItem(STORAGE_KEY, language); } catch { /* storage unavailable */ }
  window.dispatchEvent(new CustomEvent(EVENT, { detail: language }));
}

export function useProductLanguage(): [ProductLanguage, (language: ProductLanguage) => void] {
  const [language, setLanguage] = useState<ProductLanguage>(getProductLanguage);
  useEffect(() => {
    const sync = () => setLanguage(getProductLanguage());
    window.addEventListener(EVENT, sync);
    window.addEventListener("storage", sync);
    return () => { window.removeEventListener(EVENT, sync); window.removeEventListener("storage", sync); };
  }, []);
  return [language, setProductLanguage];
}

/** Receipt labels so a thermal print is entirely in one language. */
export const RECEIPT_LABELS: Record<ProductLanguage, Record<string, string>> = {
  en: { order: "Order #", date: "Date", customer: "Customer", item: "Item", qty: "Qty", rate: "Rate", amount: "Amount",
    subtotal: "Subtotal", discount: "Discount", tax: "Tax", total: "TOTAL", payment: "Payment", status: "Status", notes: "Notes",
    paid: "Amount Paid", due: "Receivable Amount", items: "Items", thanks: "Thank you for shopping at MJ Traders!", net: "Net" },
  ur: { order: "آرڈر نمبر", date: "تاریخ", customer: "گاہک", item: "آئٹم", qty: "تعداد", rate: "ریٹ", amount: "رقم",
    subtotal: "ذیلی کل", discount: "رعایت", tax: "ٹیکس", total: "کل رقم", payment: "ادائیگی", status: "حیثیت", notes: "نوٹ",
    paid: "وصول شدہ رقم", due: "قابل وصول رقم", items: "اشیاء", thanks: "ایم جے ٹریڈرز سے خریداری کا شکریہ!", net: "خالص" },
  ar: { order: "رقم الطلب", date: "التاريخ", customer: "العميل", item: "الصنف", qty: "الكمية", rate: "السعر", amount: "المبلغ",
    subtotal: "المجموع الفرعي", discount: "الخصم", tax: "الضريبة", total: "الإجمالي", payment: "الدفع", status: "الحالة", notes: "ملاحظات",
    paid: "المبلغ المدفوع", due: "المبلغ المستحق", items: "الأصناف", thanks: "شكراً لتسوقكم من إم جي تريدرز!", net: "صافي" },
  fa: { order: "شماره سفارش", date: "تاریخ", customer: "مشتری", item: "کالا", qty: "تعداد", rate: "نرخ", amount: "مبلغ",
    subtotal: "جمع جزء", discount: "تخفیف", tax: "مالیات", total: "جمع کل", payment: "پرداخت", status: "وضعیت", notes: "یادداشت",
    paid: "مبلغ پرداخت شده", due: "مبلغ قابل دریافت", items: "اقلام", thanks: "از خرید شما از ام جی تریدرز سپاسگزاریم!", net: "خالص" },
};

export const UNIT_LABELS: Record<ProductLanguage, Record<string, string>> = {
  en: {},
  ur: { kg: "کلو", gram: "گرام", liter: "لیٹر", piece: "عدد", dozen: "درجن", packet: "پیکٹ", carton: "کارٹن", box: "ڈبہ", meter: "میٹر", maund: "من", pack: "پیک", g: "گرام", pao: "پاؤ", chhatak: "چھٹانک" },
  ar: { kg: "كغ", gram: "غرام", liter: "لتر", piece: "قطعة", dozen: "دزينة", packet: "علبة", carton: "كرتون", box: "صندوق", meter: "متر", maund: "مَن", pack: "عبوة", g: "غرام", pao: "ربع كيلو", chhatak: "چھٹانک" },
  fa: { kg: "کیلو", gram: "گرم", liter: "لیتر", piece: "عدد", dozen: "دوجین", packet: "بسته", carton: "کارتن", box: "جعبه", meter: "متر", maund: "مَن", pack: "بسته", g: "گرم", pao: "پاو", chhatak: "چھٹانک" },
};

export function unitLabel(unit: string | undefined, language: ProductLanguage): string {
  if (!unit) return "";
  return UNIT_LABELS[language]?.[unit] ?? unit;
}

/** Localizes a "3 maund" style note; money notes such as "Rs 100" are left as they are. */
export function localizeSoldAs(soldAs: string | undefined, language: ProductLanguage): string {
  if (!soldAs) return "";
  const match = soldAs.match(/^([\d.]+) (\S+)$/);
  return match ? `${match[1]} ${unitLabel(match[2], language)}` : soldAs;
}
