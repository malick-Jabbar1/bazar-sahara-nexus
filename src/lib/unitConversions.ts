import type { AppSettings, Product } from "@/types";

export type ProductUnit = Product["unit"];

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
};

export function normalizeProductUnit(value: string | undefined | null): ProductUnit | undefined {
  if (!value) return undefined;
  return UNIT_ALIASES[value.trim().toLowerCase()];
}

function factorToPiece(unit: ProductUnit, settings: UnitConversionSettings): number | undefined {
  if (unit === "piece") return 1;
  if (unit === "dozen") return settings.dozenToPiece;
  if (unit === "packet") return settings.piecesPerPacket;
  if (unit === "box") return settings.piecesPerBox;
  if (unit === "carton") return settings.piecesPerCarton;
  return undefined;
}

function factorToKg(unit: ProductUnit, settings: UnitConversionSettings): number | undefined {
  if (unit === "kg") return 1;
  if (unit === "gram") return 1 / settings.gramsPerKg;
  return undefined;
}

/** Converts quantities without guessing package sizes the store has not configured. */
export function convertQuantity(
  quantity: number,
  fromUnit: ProductUnit,
  toUnit: ProductUnit,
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

  return undefined;
}

/** Converts a price stated per spoken unit into the product's stored base unit. */
export function convertUnitPrice(
  pricePerUnit: number,
  fromUnit: ProductUnit,
  toUnit: ProductUnit,
  settings: UnitConversionSettings = DEFAULT_UNIT_CONVERSIONS,
): number | undefined {
  if (!Number.isFinite(pricePerUnit) || pricePerUnit < 0) return undefined;
  if (fromUnit === toUnit) return pricePerUnit;
  const convertedOne = convertQuantity(1, fromUnit, toUnit, settings);
  if (convertedOne === undefined || convertedOne <= 0) return undefined;
  return pricePerUnit / convertedOne;
}