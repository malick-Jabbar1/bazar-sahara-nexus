import type { Product } from "@/types";
import {
  DEFAULT_UNIT_CONVERSIONS, convertQuantity, calculateBudgetQuantity, formatQuantity,
  isDivisibleUnit, normalizeSpokenUnit, roundMoney, PACK_UNITS, type SpokenUnit, type UnitConversionSettings,
} from "@/lib/unitConversions";

export interface ParsedManualQuantity {
  mode: "quantity" | "budget";
  /** Quantity in the product's own unit. */
  quantity: number;
  total: number;
  /** How the cashier asked for it, e.g. "130 g" or "Rs 100". */
  soldAs?: string;
  explanation: string;
}

export type ManualQuantityResult = { ok: boolean; value?: ParsedManualQuantity; error?: string };

const WORD_NUMBERS: Record<string, number> = {
  adha: 0.5, aadha: 0.5, half: 0.5, "آدھا": 0.5, derh: 1.5, dedh: 1.5, "ڈیڑھ": 1.5,
  dhai: 2.5, dhaai: 2.5, "ڈھائی": 2.5, sawa: 1.25, pona: 0.75, paune: 0.75,
};
const EXTRA_UNITS: Record<string, SpokenUnit> = {
  darzen: "dozen", darjan: "dozen", darjen: "dozen", "درجن": "dozen",
  "عدد": "piece", dana: "piece", "دانہ": "piece", kilo: "kg", "کلو": "kg", "گرام": "gram",
  ltr: "liter", "لیٹر": "liter", "میٹر": "meter", "پاؤنڈ": "pound", "فٹ": "foot", "گز": "yard",
  "پلیٹ": "plate", "کپ": "cup", "بوتل": "bottle", "پتہ": "strip", "گولی": "tablet", "کیپسول": "capsule",
  "جوڑا": "pair", "سیٹ": "set", "بنڈل": "bundle", "رول": "roll",
};
const BUDGET_WORDS = /^(rs\.?|rupees?|rupay|rupaye|rupe|روپے|روپیہ|pkr)$/i;
const toAsciiDigits = (s: string) => s.replace(/[۰-۹]/g, d => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d))).replace(/[٠-٩]/g, d => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));

function unitOf(word: string): SpokenUnit | undefined {
  const key = word.toLowerCase().replace(/\.$/, "");
  return EXTRA_UNITS[key] ?? normalizeSpokenUnit(key);
}

const UNIT_NAMES: Partial<Record<SpokenUnit, string>> = { gram: "g", piece: "pcs", maund: "man", dozen: "dozen", pound: "lb", foot: "ft" };
const unitName = (u: SpokenUnit) => UNIT_NAMES[u] ?? u;

/** Turns what the cashier types ("130 gm", "2 darzen", "Rs 100", "3") into a quantity and total for one product. */
export function parseManualQuantity(
  raw: string,
  product: Pick<Product, "unit" | "price" | "packSize">,
  conversions: UnitConversionSettings = DEFAULT_UNIT_CONVERSIONS,
): ManualQuantityResult {
  if (/(^|\s)[-−]\s*[\d۰-۹٠-٩]/.test(raw)) return { ok: false, error: "Quantity must be more than zero." };
  const text = toAsciiDigits(raw.trim()).replace(/,/g, "").replace(/(\d)([^\d\s.])/g, "$1 $2").replace(/([^\d\s.])(\d)/g, "$1 $2");
  if (!text) return { ok: false, error: "Enter a quantity, e.g. 2, 130 gm or Rs 100." };
  if (!Number.isFinite(product.price) || product.price <= 0) return { ok: false, error: "Set a sale price first." };
  const tokens = text.split(/\s+/).filter(Boolean);
  let amount: number | undefined;
  let unit: SpokenUnit | undefined;
  let budget = false;
  for (const token of tokens) {
    const n = Number(token);
    if (token !== "" && Number.isFinite(n)) { if (amount !== undefined) return { ok: false, error: "Enter only one number." }; amount = n; continue; }
    const lower = token.toLowerCase();
    if (lower in WORD_NUMBERS) { amount = (amount ?? 1) * WORD_NUMBERS[lower]; continue; }
    if (BUDGET_WORDS.test(lower) || lower === "ki" || lower === "ka" || lower === "ke" || lower === "کی" || lower === "کا") {
      if (BUDGET_WORDS.test(lower)) budget = true; continue;
    }
    const u = unitOf(lower);
    if (u) { if (unit && unit !== u) return { ok: false, error: "Use only one unit." }; unit = u; continue; }
    // Item words like "eggs" or "anday" are ignored.
  }
  if (amount === undefined && unit && unit !== "service") amount = 1;
  if (amount === undefined || !Number.isFinite(amount) || amount <= 0) return { ok: false, error: "Quantity must be more than zero." };

  if (budget) {
    if (unit) return { ok: false, error: "Enter either a rupee amount or a quantity, not both." };
    const qty = calculateBudgetQuantity(amount, product.price, product.unit);
    if (qty === undefined) return { ok: false, error: `This item is sold by the ${product.unit}. Enter a quantity instead of a rupee amount.` };
    const total = roundMoney(amount);
    const grams = product.unit === "kg" ? ` (${formatQuantity(qty * 1000)} g)` : "";
    return { ok: true, value: { mode: "budget", quantity: qty, total, soldAs: `Rs ${formatQuantity(amount)}`, explanation: `Rs ${formatQuantity(amount)} → ${formatQuantity(qty)} ${product.unit}${grams}` } };
  }

  const from = unit ?? product.unit;
  let qty: number | undefined;
  if (from === product.unit) qty = amount;
  else if (PACK_UNITS.includes(from) && product.packSize && product.packSize > 0 && !PACK_UNITS.includes(product.unit)) qty = amount * product.packSize;
  else qty = convertQuantity(amount, from, product.unit, conversions);
  if (qty === undefined) return { ok: false, error: `Can't convert ${unitName(from)} to ${product.unit} for this item.` };
  qty = Math.round(qty * 1e6) / 1e6;
  if (!isDivisibleUnit(product.unit) && product.unit !== "dozen" && !Number.isInteger(Math.round(qty * 1e6) / 1e6)) {
    return { ok: false, error: `This item is sold in whole ${product.unit}s.` };
  }
  const total = roundMoney(qty * product.price);
  const soldAs = unit && unit !== product.unit ? `${formatQuantity(amount)} ${unitName(unit)}` : undefined;
  const explanation = soldAs
    ? `${soldAs} = ${formatQuantity(qty)} ${product.unit} × ${product.price}/${product.unit}`
    : `${formatQuantity(qty)} ${product.unit} × ${product.price}/${product.unit}`;
  return { ok: true, value: { mode: "quantity", quantity: qty, total, soldAs, explanation } };
}
