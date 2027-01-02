import type { Product } from "@/types";
import {
  calculateBudgetQuantity, convertQuantity, convertUnitPrice, formatQuantity, isDivisibleUnit, normalizeSpokenUnit, roundMoney, PACK_UNITS,
  type SpokenUnit, type UnitConversionSettings,
} from "./unitConversions";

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
  /** How the customer asked, e.g. "3 maund" or "Rs 100". */
  soldAs?: string;
  /** The spoken words this result came from. */
  segment?: string;
  message: string;
}

const NUMBER_WORDS: Record<string, string> = {
  zero: "0", one: "1", a: "1", an: "1", ek: "1", aik: "1", do: "2", two: "2",
  teen: "3", three: "3", chaar: "4", char: "4", four: "4", paanch: "5", panch: "5", five: "5",
  chhay: "6", chhe: "6", six: "6", saat: "7", seven: "7", aath: "8", eight: "8", nau: "9", nine: "9",
  das: "10", ten: "10", half: "0.5", adha: "0.5", aadha: "0.5", aadhi: "0.5", adhi: "0.5",
  derh: "1.5", dedh: "1.5", dhai: "2.5",
};

// Urdu numbers are irregular: preserve each spoken word rather than guessing from tens.
const URDU_NUMBERS = (`صفر ایک دو تین چار پانچ چھ سات آٹھ نو دس گیارہ بارہ تیرہ چودہ پندرہ سولہ سترہ اٹھارہ انیس
بیس اکیس بائیس تئیس چوبیس پچیس چھبیس ستائیس اٹھائیس انتیس
تیس اکتیس بتیس تینتیس چونتیس پینتیس چھتیس سینتیس اڑتیس انتالیس
چالیس اکتالیس بیالیس تینتالیس چوالیس پینتالیس چھیالیس سینتالیس اڑتالیس انچاس
پچاس اکیاون باون ترپن چوّن پچپن چھپن ستاون اٹھاون انسٹھ
ساٹھ اکسٹھ باسٹھ تریسٹھ چونسٹھ پینسٹھ چھیاسٹھ سڑسٹھ اڑسٹھ انہتر
ستر اکہتر بہتر تہتر چوہتر پچھتر چھہتر ستتر اٹھہتر اناسی
اسی اکیاسی بیاسی تراسی چوراسی پچاسی چھیاسی ستاسی اٹھاسی نواسی
نوے اکیانوے بانوے ترانوے چورانوے پچانوے چھیانوے ستانوے اٹھانوے ننانوے سو`).split(/\s+/);
const normalizeScript = (text: string) => text.normalize("NFKC").toLowerCase()
  .replace(/[\u064b-\u065f\u0670\u0640]/g, "").replace(/آ/g, "ا").replace(/ك/g, "ک").replace(/[يى]/g, "ی");
const SCRIPT_NUMBERS: Record<string, string> = Object.fromEntries(URDU_NUMBERS.map((word, number) => [normalizeScript(word), String(number)]));
Object.assign(SCRIPT_NUMBERS, { چھے: "6", چھہ: "6", ادھا: "0.5", ادھی: "0.5", ڈیڑھ: "1.5", ڈھائی: "2.5", ایکسو: "100" });

const WORD_ALIASES: Array<[string, string]> = [
  ["انڈے", "eggs"], ["انڈا", "eggs"], ["دودھ", "milk"], ["چینی", "sugar"], ["شکر", "sugar"],
  ["چاول", "rice"], ["آٹا", "flour"], ["گندم", "wheat"], ["تیل", "oil"], ["نمک", "salt"],
  ["پانی", "water"], ["صابن", "soap"], ["دہی", "yogurt"], ["روپے", "rupees"], ["روپیہ", "rupees"], ["کلو", "kg"], ["لیٹر", "liter"],
  ["گرام", "gram"], ["درجن", "dozen"], ["پیکٹ", "packet"], ["پیٹی", "peti"], ["کارٹن", "carton"], ["من", "maund"],
  ["بنڈل", "bundle"], ["رول", "roll"], ["پاؤنڈ", "pound"], ["میٹر", "meter"], ["فٹ", "foot"], ["گز", "yard"], ["گولیاں", "tablet"], ["گولی", "tablet"], ["کیپسول", "capsule"], ["پاؤ", "pao"], ["پاو", "pao"], ["چھٹانک", "chhatak"], ["آدھا", "0.5"], ["آدھی", "0.5"], ["کی", "ki"], ["کا", "ka"], ["کے", "ke"],
  ["دال", "pulses"], ["بادام", "almond"], ["گھی", "ghee"],
  ["زیرہ", "cumin"], ["زيرا", "cumin"], ["zeera", "cumin"], ["zira", "cumin"], ["jeera", "cumin"],
  ["کالا", "black"], ["کالی", "black"], ["سفید", "white"], ["safaid", "white"], ["safed", "white"], ["kala", "black"],
  ["gee", "ghee"], ["ghi", "ghee"], ["gi", "ghee"],
  ["anda", "eggs"], ["anday", "eggs"], ["andey", "eggs"], ["doodh", "milk"], ["cheeni", "sugar"],
  ["shakkar", "sugar"], ["chawal", "rice"], ["atta", "flour"], ["aata", "flour"], ["daal", "pulses"],
  ["dal", "pulses"], ["chai", "tea"], ["namak", "salt"], ["tel", "oil"], ["pani", "water"],
  ["sabun", "soap"], ["dahi", "yogurt"], ["rupay", "rupees"], ["rupaye", "rupees"], ["rupe", "rupees"],
  ["badam", "almond"], ["badaam", "almond"], ["ghee", "ghee"], ["darjan", "dozen"],
  ["ائل", "oil"], ["آئل", "oil"], ["الائچی", "cardamom"], ["الایچی", "cardamom"],
  ["elaichi", "cardamom"], ["alaechi", "cardamom"], ["ilaichi", "cardamom"], ["elaechi", "cardamom"],
  ["سلطان", "sultan"],
];

const UNIT_PATTERN = "(?:bundles?|rolls?|pounds?|lbs?|gaz|dozens?|packets?|packs?|petis?|tins?|cartons?|boxes?|maunds?|mann?|mun|paao|pao|pau|chhataks?|chatak|kilograms?|kilos?|kg|grams?|gm|g|millilitres?|milliliters?|ml|litres?|liters?|l|metres?|meters?|feet|foot|ft|yards?|strips?|tablets?|capsules?|pieces?|pcs|each)";
const STOP_WORDS = new Set([
  "add", "remove", "delete", "take", "out", "please", "change", "set", "update", "correct", "price", "rate",
  "quantity", "qty", "to", "the", "of", "for", "at", "is", "per", "each", "rupee", "rupees", "rs", "pkr",
  "and", "with", "item", "product", "my", "cart", "do", "not", "found", "ki", "ka", "ke", "worth", "wala", "wali",
  "aur", "kar", "dein", "dena", "chahiye", "de",
]);

function canonicalize(input: string): string {
  const digits: Record<string, string> = {
    "۰": "0", "۱": "1", "۲": "2", "۳": "3", "۴": "4", "۵": "5", "۶": "6", "۷": "7", "۸": "8", "۹": "9",
    "٠": "0", "١": "1", "٢": "2", "٣": "3", "٤": "4", "٥": "5", "٦": "6", "٧": "7", "٨": "8", "٩": "9",
  };
  let text = normalizeScript(input);
  for (const [digit, normalized] of Object.entries(digits)) text = text.split(digit).join(normalized);
  for (const [alias, normalized] of WORD_ALIASES) {
    const pattern = new RegExp(`(^|[^\\p{L}\\p{N}])${normalizeScript(alias)}(?=$|[^\\p{L}\\p{N}])`, "giu");
    text = text.replace(pattern, (_match, prefix: string) => `${prefix}${normalized}`);
  }
  text = text.replace(/[،,؛;]/g, " ");
  text = text.replace(/\p{L}+/gu, (word) => SCRIPT_NUMBERS[word] ?? NUMBER_WORDS[word] ?? word);
  // "sawa do" is 2.25, "sawa kilo" is 1.25; likewise "saڑhe teen" is 3.5.
  text = text.replace(/(^|[^\p{L}\p{N}])(?:سوا|sawa)(?:\s+(\d+(?:\.\d+)?))?(?=$|[^\p{L}\p{N}])/gu,
    (_match, prefix: string, count?: string) => `${prefix}${Number(count ?? 1) + .25}`);
  text = text.replace(/(^|[^\p{L}\p{N}])(?:ساڑھے|sarhe|saare)\s+(\d+(?:\.\d+)?)(?=$|[^\p{L}\p{N}])/gu,
    (_match, prefix: string, count: string) => `${prefix}${Number(count) + .5}`);
  text = text.replace(/(^|\s)1\s+100(?=$|\s)/g, (_match, prefix: string) => `${prefix}100`);
  return text.replace(/\s+/g, " ").trim();
}

/** Reuse Urdu/English number normalization for reviewed product-field drafts. */
export function normalizeVoiceNumbers(input: string): string { return canonicalize(input); }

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

/** Shared conservative matcher for voice and manual selection across all catalog names. */
export function matchBillingProducts(text: string, products: Product[]): { matched?: Product; candidates: Product[]; ambiguous: boolean } {
  const query = [...new Set(meaningfulTokens(text))];
  if (!query.length) return { candidates: [], ambiguous: false };
  const phonetic = (word: string) => word.replace(/ph/g, 'f').replace(/kh/g, 'k').replace(/sh/g, 's').replace(/ee|ea|ie/g, 'i').replace(/oo|ou/g, 'u').replace(/([a-z])\1+/g, '$1').replace(/[aeiou]/g, '');
  const similarity = (a: string, b: string) => {
    if (a === b) return 1;
    if (Math.min(a.length, b.length) < 4) return 0;
    if (/^[a-z]+$/.test(a) && /^[a-z]+$/.test(b) && phonetic(a).length >= 3 && phonetic(a) === phonetic(b)) return .88;
    const distance = levenshtein(a, b);
    if (distance <= (Math.max(a.length, b.length) >= 7 ? 2 : 1)) return .82;
    if (Math.min(a.length, b.length) >= 5 && (a.startsWith(b) || b.startsWith(a))) return .8;
    return 0;
  };
  const aliases = (p: Product) => [p.name, ...Object.values(p.translations ?? {}),
    // The imported Urdu catalog retains its English name in its tags.
    ...(p.sku.startsWith('UR-') ? [p.description?.split(' — ')[0], ...(p.tags ?? []).filter(t => !['karyana','packed','loose'].includes(t) && t.length > 3)] : [])].filter(Boolean) as string[];
  const records = products.filter(p => p.isActive).map(product => ({ product, names: aliases(product).map(n => meaningfulTokens(n)) }));
  const frequency = (token: string) => records.filter(r => r.names.some(n => n.some(t => similarity(token, t) >= .8))).length;
  const weights = query.map(t => 1 + Math.log(1 + records.length / Math.max(1, frequency(t))));
  const totalWeight = weights.reduce((a,b) => a+b,0);
  const ranked = records.map(({product, names}) => {
    const score = Math.max(0, ...names.map(tokens => {
      if (!tokens.length) return 0;
      const hits = query.map(q => Math.max(0, ...tokens.map(t => similarity(q,t))));
      const coverage = hits.reduce((n,h,i) => n + h*weights[i],0) / totalWeight;
      // Generic requests must keep all varieties; extra name words do not penalize them.
      return coverage;
    }));
    return {product,score};
  }).filter(r => r.score >= .58).sort((a,b) => b.score-a.score || a.product.name.localeCompare(b.product.name));
  const first = ranked[0];
  if (!first) return {candidates: [], ambiguous: false};
  const candidates = ranked.filter(r => first.score-r.score <= .12).map(r => r.product);
  // Partial recognition can suggest choices, but never auto-select a weak match.
  const confident = first.score >= .8;
  return {matched: candidates.length === 1 && confident ? first.product : undefined, candidates, ambiguous: candidates.length > 1 || !confident};
}

function parseQuantity(text: string): { value: number; unit?: SpokenUnit } | undefined {
  text = text.replace(/\d+(?:\.\d+)?\s*\/\s*\d+(?:\.\d+)?/g, " ");
  const match = text.match(new RegExp(`(?:\\b(?:quantity|qty)\\s*(?:is|to)?\\s*)?(\\d+(?:\\.\\d+)?)\\s*(${UNIT_PATTERN})?`, "i"));
  if (!match?.[1]) return undefined;
  const value = Number(match[1]);
  if (!Number.isFinite(value) || value <= 0) return undefined;
  return { value, unit: normalizeSpokenUnit(match[2]) };
}

function parseRate(text: string, productUnit: SpokenUnit): { value: number; unit: SpokenUnit; explicit: boolean; perCount?: number } | undefined {
  const slashCount = text.match(/(?:rate|price)?\s*(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)(?![\d.]|\s*[a-z])/i);
  if (slashCount?.[1] && slashCount[2]) {
    const value = Number(slashCount[1]);
    const perCount = Number(slashCount[2]);
    if (Number.isFinite(value) && perCount > 0) return { value, unit: productUnit, explicit: true, perCount };
  }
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
  const spoken = normalizeSpokenUnit(rateUnit);
  return { value, unit: spoken ?? productUnit, explicit: Boolean(spoken) };
}

const BUDGET_PATTERNS = [
  /(?:rs\.?|pkr)\s*(\d+(?:\.\d+)?)\s*(?:ki|ka|ke|of|worth)\b/i,
  /(\d+(?:\.\d+)?)\s*(?:rupees|rs\.?|pkr)\s*(?:ki|ka|ke|of|worth)\b/i,
  /\bworth\s*(?:of\s*)?(?:rs\.?|rupees|pkr)?\s*(\d+(?:\.\d+)?)/i,
  /\b(?:rs\.?|pkr)\s*(\d+(?:\.\d+)?)\s*(?:budget)\b/i,
];

function parseBudget(text: string): { amount: number; rest: string } | undefined {
  for (const pattern of BUDGET_PATTERNS) {
    const match = text.match(pattern);
    if (match?.[1]) {
      const amount = Number(match[1]);
      if (Number.isFinite(amount) && amount > 0) return { amount, rest: text.replace(match[0], " ") };
    }
  }
  return undefined;
}


/** Base-unit count of one spoken unit, using the product's own pack size for packs. */
function spokenFactor(spoken: SpokenUnit, product: Product, conversions: UnitConversionSettings): number | undefined {
  if (spoken === product.unit) return 1;
  if (PACK_UNITS.includes(spoken) && product.packSize && product.packSize > 0 && !PACK_UNITS.includes(product.unit)) {
    return product.packSize;
  }
  return convertQuantity(1, spoken, product.unit, conversions);
}

const UNIT_WORDS: Partial<Record<SpokenUnit, string>> = { maund: "maund", pao: "pao", chhatak: "chhatak", packet: "pack", carton: "carton", box: "box", dozen: "dozen", gram: "g" };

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
    : matchBillingProducts(text, activeProducts);
  if (match.ambiguous) {
    return result(kind, "ambiguous", "I found more than one matching item. Choose the correct product.", { candidates: match.candidates });
  }
  if (!match.matched) {
    return result(kind, "not-found", "I couldn’t match that item to your inventory. Choose an item or add it manually.");
  }

  const product = match.matched;
  if (kind === "remove") return result(kind, "ready", `${product.name} is ready to remove.`, { product });

  const parsedQuantity = parseQuantity(text);
  if (/(^|\s)-\d+(?:\.\d+)?/.test(text) || (!parsedQuantity && /(^|\s)0(?:\.0+)?(?=$|\s)/.test(text) && !parseBudget(text) && kind !== "price")) {
    return result(kind, "needs-confirmation", "Please say a quantity greater than zero.", { product });
  }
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

  const budget = parseBudget(text);
  if (budget) {
    const labeled = budget.rest.match(/(?:rate|price)\s+(?:is\s+|of\s+|to\s+)?(\d+(?:\.\d+)?)/i);
    const price = labeled?.[1] ? Number(labeled[1]) : product.price;
    if (!isDivisibleUnit(product.unit)) {
      return result(kind, "needs-confirmation", `${product.name} is sold per ${product.unit}, so it can’t be sold by amount. Say a quantity instead.`, { product });
    }
    if (!(price > 0)) return result(kind, "needs-confirmation", `Confirm a selling price for ${product.name} before adding it.`, { product });
    const quantity = calculateBudgetQuantity(budget.amount, price, product.unit);
    if (quantity === undefined || quantity <= 0) return result(kind, "needs-confirmation", "That amount is too small to bill.", { product });
    return result(kind, "ready", `${product.name}: ${formatQuantity(quantity)} ${product.unit} for Rs ${budget.amount}.`, {
      product, quantity, price, lineTotal: roundMoney(budget.amount), soldAs: `Rs ${budget.amount}`,
    });
  }

  if (!parsedQuantity) {
    // Item-by-item billing: a spoken product name alone adds one base unit.
    if (!(product.price > 0)) return result(kind, "needs-confirmation", `Confirm a selling price for ${product.name} before adding it.`, { product, quantity: 1 });
    return result(kind, "ready", `${product.name} added (1 ${product.unit}). Edit the quantity or amount in the table.`, {
      product, quantity: 1, price: product.price, lineTotal: roundMoney(product.price),
    });
  }
  const spokenUnit: SpokenUnit = parsedQuantity.unit ?? product.unit;
  const factor = spokenFactor(spokenUnit, product, conversions);
  if (factor === undefined || factor <= 0) {
    const hint = PACK_UNITS.includes(spokenUnit) ? " Set the pack size on this product first." : "";
    return result(kind, "needs-confirmation", `I can’t convert ${spokenUnit} to ${product.unit} without a store setting.${hint}`, { product });
  }
  const quantity = Math.round(parsedQuantity.value * factor * 1e6) / 1e6;

  const parsedRate = parseRate(text, product.unit);
  let price: number | undefined = product.price;
  if (parsedRate) {
    if (parsedRate.perCount) price = parsedRate.value / parsedRate.perCount;
    else if (parsedRate.explicit) {
      const rateFactor = spokenFactor(parsedRate.unit, product, conversions);
      price = rateFactor ? parsedRate.value / rateFactor : undefined;
    } else if (spokenUnit !== product.unit && factor !== 1 && (spokenUnit === "maund" || PACK_UNITS.includes(spokenUnit))) {
      // "3 man daal rate 47500" means 47,500 per man; "2 pack oil rate 8960" means per pack.
      price = parsedRate.value / factor;
    } else price = parsedRate.value;
  }
  if (price === undefined) return result(kind, "needs-confirmation", "That rate unit needs a store conversion before it can be applied.", { product });
  if (price <= 0) return result(kind, "needs-confirmation", `Confirm a selling price for ${product.name} before adding it.`, { product, quantity });
  const soldAs = spokenUnit !== product.unit ? `${formatQuantity(parsedQuantity.value)} ${UNIT_WORDS[spokenUnit] ?? spokenUnit}` : undefined;
  return result(kind, "ready", `${product.name} is ready to add.`, { product, quantity, price, lineTotal: roundMoney(quantity * price), soldAs });
}

const SEGMENT_SPLIT = /\s*(?:,|،|\n|;|\band\b|\baur\b|\bphir\b|\bplus\b|(?:^|\s)اور(?=\s|$)|(?:^|\s)پھر(?=\s|$))\s*/iu;

/** Splits a spoken list ("2 kilo cheeni, 1 darjan anday aur 100 rupay ka doodh") into item phrases. */
export function splitVoiceSegments(transcript: string): string[] {
  const parts = transcript.split(SEGMENT_SPLIT).map((part) => part.trim()).filter(Boolean);
  const segments: string[] = [];
  for (const part of parts) {
    const hasName = meaningfulTokens(part).length > 0;
    if (!hasName && segments.length) segments[segments.length - 1] = `${segments[segments.length - 1]} ${part}`;
    else segments.push(part);
  }
  // A leading fragment without a product ("rate 300") attaches to the next phrase.
  if (segments.length > 1 && meaningfulTokens(segments[0] ?? "").length === 0) {
    segments[1] = `${segments[0]} ${segments[1]}`;
    segments.shift();
  }
  return segments;
}

/** Parses every item in a transcript; a single item behaves exactly like parseVoiceTranscript. */
export function parseVoiceBill(
  transcript: string,
  products: Product[],
  conversions: UnitConversionSettings,
  selectedProductId?: string,
): VoiceCommandResult[] {
  if (selectedProductId) return [{ ...parseVoiceTranscript(transcript, products, conversions, selectedProductId), segment: transcript }];
  const segments = splitVoiceSegments(transcript);
  if (segments.length <= 1) return [{ ...parseVoiceTranscript(transcript, products, conversions), segment: transcript }];
  return segments.map((segment) => ({ ...parseVoiceTranscript(segment, products, conversions), segment }));
}
