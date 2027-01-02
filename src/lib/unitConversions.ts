import type { AppSettings, Product } from "@/types";

export type ProductUnit = Product["unit"];
/** Units a cashier may say or type; traditional weights convert to kg. */
export type SpokenUnit = ProductUnit | "maund" | "pao" | "chhatak";

/** Pakistani traditional weights in kg: 1 man = 40 kg, 1 pao = 250 g, 1 chhatak = 62.5 g. */
export const TRADITIONAL_WEIGHTS_KG: Record<"maund" | "pao" | "chhatak", number> = {
  maund: 40,
  pao: 0.25,
  chhatak: 0.0625,
};

/** Units that can be sold in any fraction (weighed or measured). */
export const DIVISIBLE_UNITS: ProductUnit[] = ["kg", "gram", "liter", "meter", "pound", "ml", "foot", "yard"];
/** Containers whose contents come from the product's own pack size, never from a guess. */
export const PACK_UNITS: SpokenUnit[] = ["packet", "box", "carton", "strip", "bundle", "roll"];
/** Exact international definitions. */
export const POUND_KG = 0.45359237;
export const FOOT_METER = 0.3048;
export const YARD_METER = 0.9144;
export function isDivisibleUnit(unit: ProductUnit): boolean {
  return DIVISIBLE_UNITS.includes(unit);
}

export interface UnitConversionSettings {
  dozenToPiece: number;
  gramsPerKg: number;
  piecesPerPacket?: number;
  piecesPerBox?: number;
  piecesPerCarton?: number;
}

export const DEFAULT_UNIT_CONVERSIONS: UnitConversionSettings = {
  dozenToPiece: 12,
  gramsPerKg: 1000,
};

export function getUnitConversions(settings?: Pick<AppSettings, "unitConversions">): UnitConversionSettings {
  return { ...DEFAULT_UNIT_CONVERSIONS, ...settings?.unitConversions };
}

const UNIT_ALIASES: Record<string, ProductUnit> = {
  pc: "piece", pcs: "piece", piece: "piece", pieces: "piece", each: "piece",
  kg: "kg", kilo: "kg", kilos: "kg", kilogram: "kg", kilograms: "kg",
  g: "gram", gm: "gram", gram: "gram", grams: "gram",
  l: "liter", litre: "liter", litres: "liter", liter: "liter", liters: "liter",
  dozen: "dozen", dozens: "dozen", dz: "dozen",
  packet: "packet", packets: "packet", pack: "packet", packs: "packet",
  box: "box", boxes: "box", carton: "carton", cartons: "carton",
  meter: "meter", meters: "meter", metre: "meter", metres: "meter",
  service: "service",
  ml: "ml", millilitre: "ml", millilitres: "ml", milliliter: "ml", milliliters: "ml",
  lb: "pound", lbs: "pound", pound: "pound", pounds: "pound",
  ft: "foot", foot: "foot", feet: "foot", yd: "yard", yard: "yard", yards: "yard", gaz: "yard",
  plate: "plate", plates: "plate", serving: "serving", servings: "serving", cup: "cup", cups: "cup",
  bottle: "bottle", bottles: "bottle", strip: "strip", strips: "strip", tablet: "tablet", tablets: "tablet",
  tab: "tablet", tabs: "tablet", capsule: "capsule", capsules: "capsule", pair: "pair", pairs: "pair", jora: "pair",
  set: "set", sets: "set", bundle: "bundle", bundles: "bundle", roll: "roll", rolls: "roll",
};

const SPOKEN_ALIASES: Record<string, SpokenUnit> = {
  maund: "maund", maunds: "maund", man: "maund", mann: "maund", mun: "maund", "من": "maund",
  pao: "pao", pau: "pao", paao: "pao", paav: "pao", "پاؤ": "pao", "پاو": "pao",
  chhatak: "chhatak", chhataks: "chhatak", chatak: "chhatak", chhattak: "chhatak", "چھٹانک": "chhatak",
  peti: "packet", petis: "packet", tin: "packet", tins: "packet",
};

export function normalizeSpokenUnit(value: string | undefined | null): SpokenUnit | undefined {
  if (!value) return undefined;
  const key = value.trim().toLowerCase();
  return SPOKEN_ALIASES[key] ?? UNIT_ALIASES[key];
}

export function normalizeProductUnit(value: string | undefined | null): ProductUnit | undefined {
  if (!value) return undefined;
  return UNIT_ALIASES[value.trim().toLowerCase()];
}

function factorToPiece(unit: SpokenUnit, settings: UnitConversionSettings): number | undefined {
  if (unit === "piece") return 1;
  if (unit === "dozen") return settings.dozenToPiece;
  if (unit === "packet") return settings.piecesPerPacket;
  if (unit === "box") return settings.piecesPerBox;
  if (unit === "carton") return settings.piecesPerCarton;
  return undefined;
}

function factorToKg(unit: SpokenUnit, settings: UnitConversionSettings): number | undefined {
  if (unit === "kg") return 1;
  if (unit === "maund" || unit === "pao" || unit === "chhatak") return TRADITIONAL_WEIGHTS_KG[unit];
  if (unit === "gram") return 1 / settings.gramsPerKg;
  if (unit === "pound") return POUND_KG;
  return undefined;
}

function factorToLiter(unit: SpokenUnit): number | undefined {
  return unit === "liter" ? 1 : unit === "ml" ? 0.001 : undefined;
}

function factorToMeter(unit: SpokenUnit): number | undefined {
  return unit === "meter" ? 1 : unit === "foot" ? FOOT_METER : unit === "yard" ? YARD_METER : undefined;
}

/** Converts quantities without guessing package sizes the store has not configured. */
export function convertQuantity(
  quantity: number,
  fromUnit: SpokenUnit,
  toUnit: SpokenUnit,
  settings: UnitConversionSettings = DEFAULT_UNIT_CONVERSIONS,
): number | undefined {
  if (!Number.isFinite(quantity) || quantity < 0) return undefined;
  if (fromUnit === toUnit) return quantity;

  const fromCount = factorToPiece(fromUnit, settings);
  const toCount = factorToPiece(toUnit, settings);
  if (fromCount !== undefined && toCount !== undefined && fromCount > 0 && toCount > 0) {
    return quantity * fromCount / toCount;
  }

  const fromWeight = factorToKg(fromUnit, settings);
  const toWeight = factorToKg(toUnit, settings);
  if (fromWeight !== undefined && toWeight !== undefined && fromWeight > 0 && toWeight > 0) {
    return quantity * fromWeight / toWeight;
  }

  for (const factor of [factorToLiter, factorToMeter]) {
    const from = factor(fromUnit), to = factor(toUnit);
    if (from !== undefined && to !== undefined) return quantity * from / to;
  }

  return undefined;
}

/** Converts a price stated per spoken unit into the product's stored base unit. */
export function convertUnitPrice(
  pricePerUnit: number,
  fromUnit: SpokenUnit,
  toUnit: SpokenUnit,
  settings: UnitConversionSettings = DEFAULT_UNIT_CONVERSIONS,
): number | undefined {
  if (!Number.isFinite(pricePerUnit) || pricePerUnit < 0) return undefined;
  if (fromUnit === toUnit) return pricePerUnit;
  const convertedOne = convertQuantity(1, fromUnit, toUnit, settings);
  if (convertedOne === undefined || convertedOne <= 0) return undefined;
  return pricePerUnit / convertedOne;
}

/** Quantity of a divisible item a fixed amount of money buys, kept precise so the line totals the budget. */
export function calculateBudgetQuantity(budget: number, unitPrice: number, unit: ProductUnit): number | undefined {
  if (!Number.isFinite(budget) || budget <= 0 || !Number.isFinite(unitPrice) || unitPrice <= 0) return undefined;
  if (!isDivisibleUnit(unit)) return undefined;
  return Math.round((budget / unitPrice) * 1e6) / 1e6;
}

export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/** Display a quantity with up to 3 decimals, trimming trailing zeros. */
export function formatQuantity(value: number): string {
  return Number(value.toFixed(3)).toString();
}
