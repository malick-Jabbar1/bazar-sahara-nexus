import type { Product } from "@/types";
import { convertQuantity, convertUnitPrice, normalizeProductUnit, type UnitConversionSettings } from "./unitConversions";

export type VoiceCommandKind = "add" | "remove" | "quantity" | "price";
export type VoiceCommandStatus = "ready" | "needs-confirmation" | "not-found" | "ambiguous" | "unrecognized";

export interface VoiceCommandResult {
  kind: VoiceCommandKind;
  status: VoiceCommandStatus;
  product?: Product;
  candidates?: Product[];
  quantity?: number;
  price?: number;
  lineTotal?: number;
  message: string;
}

const NUMBER_WORDS: Record<string, string> = {
  zero: "0", one: "1", a: "1", an: "1", ek: "1", aik: "1", do: "2", two: "2",
  teen: "3", three: "3", chaar: "4", char: "4", four: "4", paanch: "5", panch: "5", five: "5",
  chhay: "6", chhe: "6", six: "6", saat: "7", seven: "7", aath: "8", eight: "8", nau: "9", nine: "9",
  das: "10", ten: "10",
};

const WORD_ALIASES: Array<[string, string]> = [
  ["انڈے", "eggs"], ["انڈا", "eggs"], ["دودھ", "milk"], ["چینی", "sugar"], ["شکر", "sugar"],
  ["چاول", "rice"], ["آٹا", "flour"], ["گندم", "wheat"], ["تیل", "oil"], ["نمک", "salt"],
  ["پانی", "water"], ["صابن", "soap"], ["دہی", "yogurt"], ["روپے", "rupees"], ["کلو", "kg"], ["لیٹر", "liter"],
  ["anda", "eggs"], ["anday", "eggs"], ["andey", "eggs"], ["doodh", "milk"], ["cheeni", "sugar"],
  ["shakkar", "sugar"], ["chawal", "rice"], ["atta", "flour"], ["aata", "flour"], ["daal", "pulses"],
  ["dal", "pulses"], ["chai", "tea"], ["namak", "salt"], ["tel", "oil"], ["pani", "water"],
  ["sabun", "soap"], ["dahi", "yogurt"], ["rupay", "rupees"], ["rupaye", "rupees"],
];

const UNIT_PATTERN = "(?:dozens?|packets?|packs?|cartons?|boxes?|kilograms?|kilos?|kg|grams?|gm|g|litres?|liters?|l|pieces?|pcs|each)";
const STOP_WORDS = new Set([
  "add", "remove", "delete", "take", "out", "please", "change", "set", "update", "correct", "price", "rate",
  "quantity", "qty", "to", "the", "of", "for", "at", "is", "per", "each", "rupee", "rupees", "rs", "pkr",
  "and", "with", "item", "product", "my", "cart", "do", "not", "found",
]);

function canonicalize(input: string): string {
  const digits: Record<string, string> = {
    "۰": "0", "۱": "1", "۲": "2", "۳": "3", "۴": "4", "۵": "5", "۶": "6", "۷": "7", "۸": "8", "۹": "9",
    "٠": "0", "١": "1", "٢": "2", "٣": "3", "٤": "4", "٥": "5", "٦": "6", "٧": "7", "٨": "8", "٩": "9",
  };
  let text = input.toLowerCase();
  for (const [digit, normalized] of Object.entries(digits)) text = text.split(digit).join(normalized);
  for (const [alias, normalized] of WORD_ALIASES) {
    const pattern = new RegExp(`(^|[^\\p{L}\\p{N}])${alias}(?=$|[^\\p{L}\\p{N}])`, "giu");
    text = text.replace(pattern, (_match, prefix: string) => `${prefix}${normalized}`);
  }
  text = text.replace(/[،,؛;]/g, " ");
  return text.replace(/\b[a-z]+\b/gi, (word) => NUMBER_WORDS[word] ?? word).replace(/\s+/g, " ").trim();
}

function levenshtein(left: string, right: string): number {
  const row = Array.from({ length: right.length + 1 }, (_value, index) => index);
  for (let i = 1; i <= left.length; i++) {
    let previous = row[0] ?? 0;
    row[0] = i;
    for (let j = 1; j <= right.length; j++) {
      const current = row[j] ?? 0;
      row[j] = Math.min((row[j - 1] ?? 0) + 1, current + 1, previous + (left[i - 1] === right[j - 1] ? 0 : 1));
      previous = current;
    }
  }
  return row[right.length] ?? Number.POSITIVE_INFINITY;
}

function meaningfulTokens(value: string): string[] {
  return canonicalize(value)
    .replace(/\d+(?:\.\d+)?/g, " ")
    .replace(new RegExp(`\\b${UNIT_PATTERN}\\b`, "gi"), " ")
    .split(/[^\p{L}\p{N}]+/u)
    .filter((token) => token.length > 1 && !STOP_WORDS.has(token));
}

function findProducts(text: string, products: Product[]): { matched?: Product; candidates: Product[]; ambiguous: boolean } {
  const query = meaningfulTokens(text);
  if (!query.length) return { candidates: [], ambiguous: false };

  const ranked = products.map((product) => {
    const normalizedName = canonicalize(product.name);
    const nameTokens = meaningfulTokens(product.name);
    const fullPhrase = normalizedName && text.includes(normalizedName);
    let matches = 0;
    for (const nameToken of nameTokens) {
      if (query.includes(nameToken)) matches++;
      else if (query.some((queryToken) => queryToken.length > 3 && levenshtein(queryToken, nameToken) === 1)) matches += 0.75;
    }
    const score = fullPhrase ? 2 + nameTokens.length : nameTokens.length ? matches / nameTokens.length : 0;
    return { product, score };
  }).filter((entry) => entry.score >= 0.5).sort((a, b) => b.score - a.score);

  const first = ranked[0];
  if (!first) return { candidates: [], ambiguous: false };
  const ties = ranked.filter((entry) => entry.score === first.score).map((entry) => entry.product);
  return {
    matched: ties.length === 1 ? first.product : undefined,
    candidates: ties,
    ambiguous: ties.length > 1,
  };
}

function parseQuantity(text: string): { value: number; unit?: ReturnType<typeof normalizeProductUnit> } | undefined {
  const match = text.match(new RegExp(`(?:\\b(?:quantity|qty)\\s*(?:is|to)?\\s*)?(\\d+(?:\\.\\d+)?)\\s*(${UNIT_PATTERN})?`, "i"));
  if (!match?.[1]) return undefined;
  const value = Number(match[1]);
  if (!Number.isFinite(value) || value <= 0) return undefined;
  return { value, unit: normalizeProductUnit(match[2]) };
}

function parseRate(text: string, productUnit: Product["unit"]): { value: number; unit: Product["unit"] } | undefined {
  const rateLabeled = text.match(/(?:rate|price)\s+(?:is\s+|of\s+|to\s+)?(\d+(?:\.\d+)?)/i);
  const perUnit = text.match(new RegExp(`(\\d+(?:\\.\\d+)?)\\s*(?:rupees?|rupee|rupay|rupaye|rs\\.?|pkr)?\\s*(?:per|/)\\s*(${UNIT_PATTERN})`, "i"));
  const currencyAmount = text.match(/(\d+(?:\.\d+)?)\s*(?:rupees?|rupee|rupay|rupaye|rs\.?|pkr)\s*(each)?/i);
  const eachAmount = text.match(/(\d+(?:\.\d+)?)\s*each/i);
  const match = rateLabeled ?? perUnit ?? currencyAmount ?? eachAmount;
  if (!match?.[1]) return undefined;
  const value = Number(match[1]);
  if (!Number.isFinite(value) || value < 0) return undefined;

  const remainder = text.slice((match.index ?? 0) + match[0].length);
  const rateUnit = remainder.match(new RegExp(`^\\s*(?:per|/)\\s*(${UNIT_PATTERN})`, "i"))?.[1]
    ?? match[2]
    ?? (match === currencyAmount && match[2] === "each" ? "each" : undefined)
    ?? (match === eachAmount ? "each" : undefined);
  return { value, unit: normalizeProductUnit(rateUnit) ?? productUnit };
}

function result(kind: VoiceCommandKind, status: VoiceCommandStatus, message: string, fields: Partial<VoiceCommandResult> = {}): VoiceCommandResult {
  return { kind, status, message, ...fields };
}

export function parseVoiceTranscript(
  transcript: string,
  products: Product[],
  conversions: UnitConversionSettings,
  selectedProductId?: string,
): VoiceCommandResult {
  const text = canonicalize(transcript);
  if (!text) return result("add", "unrecognized", "I didn’t hear a product name.");

  const kind: VoiceCommandKind = /\b(remove|delete|take out|nikaal|hatao)\b/i.test(text)
    ? "remove"
    : /\b(change|set|update|correct)\b.*\b(quantity|qty)\b/i.test(text)
      ? "quantity"
      : /\b(change|set|update|correct)\b.*\b(price|rate)\b/i.test(text)
        ? "price"
        : "add";

  const activeProducts = products.filter((product) => product.isActive);
  const selectedProduct = selectedProductId ? activeProducts.find((product) => product.id === selectedProductId) : undefined;
  const match = selectedProduct
    ? { matched: selectedProduct, candidates: [] as Product[], ambiguous: false }
    : findProducts(text, activeProducts);
  if (match.ambiguous) {
    return result(kind, "ambiguous", "I found more than one matching item. Choose the correct product.", { candidates: match.candidates });
  }
  if (!match.matched) {
    return result(kind, "not-found", "I couldn’t match that item to your inventory. Choose an item or add it manually.");
  }

  const product = match.matched;
  if (kind === "remove") return result(kind, "ready", `${product.name} is ready to remove.`, { product });

  const parsedQuantity = parseQuantity(text);
  if (kind === "quantity" && !parsedQuantity) {
    return result(kind, "needs-confirmation", "Please say the new quantity and unit.", { product });
  }
  if (kind === "price") {
    const parsedRate = parseRate(text, product.unit);
    if (!parsedRate) return result(kind, "needs-confirmation", "Please say the new price per unit.", { product });
    const price = convertUnitPrice(parsedRate.value, parsedRate.unit, product.unit, conversions);
    if (price === undefined) return result(kind, "needs-confirmation", "That price unit needs a store conversion before it can be applied.", { product });
    return result(kind, "ready", `${product.name} price is ready to update for this sale.`, { product, price });
  }

  if (!parsedQuantity) return result(kind, "needs-confirmation", "Please confirm the quantity for this item.", { product });
  const spokenUnit = parsedQuantity.unit ?? product.unit;
  const quantity = convertQuantity(parsedQuantity.value, spokenUnit, product.unit, conversions);
  if (quantity === undefined) {
    return result(kind, "needs-confirmation", `I can’t convert ${spokenUnit} to ${product.unit} without a store setting.`, { product });
  }

  const parsedRate = parseRate(text, product.unit);
  const price = parsedRate
    ? convertUnitPrice(parsedRate.value, parsedRate.unit, product.unit, conversions)
    : product.price;
  if (price === undefined) return result(kind, "needs-confirmation", "That rate unit needs a store conversion before it can be applied.", { product });
  if (price <= 0) return result(kind, "needs-confirmation", `Confirm a selling price for ${product.name} before adding it.`, { product, quantity });
  return result(kind, "ready", `${product.name} is ready to add.`, { product, quantity, price, lineTotal: quantity * price });
}