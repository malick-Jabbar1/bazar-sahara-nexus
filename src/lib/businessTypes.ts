/** Business Type decides which units, selling shortcuts and category suggestions a store sees. */
export const ALL_PRODUCT_UNITS = [
  "piece", "dozen", "packet", "box", "carton", "kg", "gram", "liter", "meter", "service",
  "pound", "ml", "foot", "yard", "plate", "serving", "cup", "bottle", "strip", "tablet", "capsule",
  "pair", "set", "bundle", "roll",
] as const;
export type BusinessUnit = typeof ALL_PRODUCT_UNITS[number];
export type TraditionalUnit = "maund" | "pao" | "chhatak";

export const BUSINESS_TYPES = [
  { id: "karyana", label: "Karyana / Grocery" },
  { id: "wholesale", label: "Wholesale / Trade" },
  { id: "general_retail", label: "General Retail" },
  { id: "bakery", label: "Bakery / Sweets" },
  { id: "restaurant", label: "Restaurant / Cafe" },
  { id: "garments", label: "Garments / Shoes" },
  { id: "pharmacy", label: "Pharmacy / Medical" },
  { id: "hardware", label: "Hardware / Electronics" },
] as const;
export type BusinessType = typeof BUSINESS_TYPES[number]["id"];
export const DEFAULT_BUSINESS_TYPE: BusinessType = "karyana";

export const UNIT_LABELS: Record<BusinessUnit, string> = {
  piece: "Piece", dozen: "Dozen", packet: "Packet", box: "Box", carton: "Carton", kg: "Kilogram", gram: "Gram",
  liter: "Liter", meter: "Meter", service: "Service", pound: "Pound", ml: "Millilitre (ml)", foot: "Foot", yard: "Yard",
  plate: "Plate", serving: "Serving", cup: "Cup", bottle: "Bottle", strip: "Strip", tablet: "Tablet", capsule: "Capsule",
  pair: "Pair", set: "Set", bundle: "Bundle", roll: "Roll",
};

const UNITS: Record<BusinessType, BusinessUnit[]> = {
  karyana: ["kg", "gram", "liter", "piece", "dozen", "packet", "box", "carton"],
  wholesale: ["kg", "gram", "liter", "piece", "dozen", "packet", "box", "carton", "bundle"],
  general_retail: ["piece", "dozen", "packet", "box", "carton", "set", "pair", "service"],
  bakery: ["kg", "gram", "pound", "piece", "dozen", "box", "packet", "plate", "serving"],
  restaurant: ["plate", "serving", "piece", "cup", "bottle", "liter", "ml", "box", "packet"],
  garments: ["piece", "pair", "set", "dozen", "meter", "yard", "bundle", "box"],
  pharmacy: ["strip", "tablet", "capsule", "bottle", "ml", "box", "packet", "piece"],
  hardware: ["piece", "set", "pair", "meter", "foot", "yard", "roll", "bundle", "kg", "box", "carton"],
};

/** Traditional weights are selling shortcuts, never stock units: stock stays in kg. */
const TRADITIONAL: Record<BusinessType, TraditionalUnit[]> = {
  karyana: ["maund", "pao", "chhatak"], wholesale: ["maund"], general_retail: [], bakery: [], restaurant: [],
  garments: [], pharmacy: [], hardware: [],
};

const KARYANA_CATEGORIES = [
  "Flour & Grains", "Rice", "Pulses & Beans", "Cooking Oil & Ghee", "Salt, Sugar & Sweeteners",
  "Spices & Masala", "Tea & Coffee", "Dairy & Eggs", "Bakery & Breakfast", "Biscuits & Snacks",
  "Sweets & Confectionery", "Beverages", "Condiments & Sauces", "Fresh Fruits", "Fresh Vegetables",
  "Frozen Foods", "Cleaning & Household", "Personal Care", "Baby & Family", "Other",
];
/** Suggestions only: no products or categories are ever created for a store automatically. */
const CATEGORIES: Record<BusinessType, string[]> = {
  karyana: KARYANA_CATEGORIES,
  wholesale: KARYANA_CATEGORIES,
  general_retail: ["Household", "Kitchenware", "Stationery", "Toys & Gifts", "Cosmetics", "Personal Care", "Mobile Accessories", "Bags & Luggage", "Services", "Other"],
  bakery: ["Bread & Buns", "Cakes", "Pastries", "Biscuits & Cookies", "Rusks", "Mithai & Sweets", "Nimko & Snacks", "Savouries", "Dairy & Eggs", "Beverages", "Other"],
  restaurant: ["Starters", "Main Course", "Rice & Biryani", "BBQ & Grill", "Fast Food", "Roti & Naan", "Salads & Raita", "Desserts", "Tea & Coffee", "Cold Drinks", "Other"],
  garments: ["Men", "Women", "Kids", "Unstitched Fabric", "Stitched Suits", "Shoes", "Undergarments & Socks", "Accessories", "Other"],
  pharmacy: ["Tablets & Capsules", "Syrups", "Injections", "Drops", "Ointments & Creams", "Surgical & First Aid", "Baby Care", "Personal Care", "Supplements", "Medical Devices", "Other"],
  hardware: ["Tools", "Electrical", "Wires & Cables", "Lighting", "Plumbing & Sanitary", "Paint", "Fasteners", "Building Material", "Electronics", "Mobile Accessories", "Other"],
};

export function isBusinessType(value: unknown): value is BusinessType {
  return typeof value === "string" && BUSINESS_TYPES.some(type => type.id === value);
}
/** Unknown or missing types fall back to Karyana, which is how every earlier store worked. */
export function normalizeBusinessType(value: unknown): BusinessType {
  return isBusinessType(value) ? value : DEFAULT_BUSINESS_TYPE;
}
export function businessLabel(value: unknown): string {
  const id = normalizeBusinessType(value);
  return BUSINESS_TYPES.find(type => type.id === id)!.label;
}
export function isProductUnit(value: unknown): value is BusinessUnit {
  return typeof value === "string" && (ALL_PRODUCT_UNITS as readonly string[]).includes(value);
}
export function businessUnits(type: BusinessType): BusinessUnit[] {
  return [...UNITS[type]];
}
export function isBusinessUnit(type: BusinessType, unit: string): boolean {
  return (UNITS[type] as string[]).includes(unit);
}
/** Only the business's own units, plus a product's already-saved unit so older records never break. */
export function unitOptions(type: BusinessType, savedUnit?: string): Array<{ value: BusinessUnit; label: string }> {
  const list = businessUnits(type);
  if (isProductUnit(savedUnit) && !list.includes(savedUnit)) list.unshift(savedUnit);
  return list.map(value => ({ value, label: UNIT_LABELS[value] }));
}
export function traditionalUnits(type: BusinessType): TraditionalUnit[] {
  return [...TRADITIONAL[type]];
}
export function businessCategories(type: BusinessType, savedCategory?: string): string[] {
  const list = [...CATEGORIES[type]];
  if (savedCategory && !list.includes(savedCategory)) list.unshift(savedCategory);
  return list;
}
/** Why a unit is refused for this store, or undefined when it may be used. */
export function unitProblem(type: BusinessType, unit: string, savedUnit?: string): string | undefined {
  if (!isProductUnit(unit)) return `Unknown unit "${unit}". Use: ${UNITS[type].join(", ")}`;
  if (unit === savedUnit || isBusinessUnit(type, unit)) return undefined;
  return `"${unit}" is not a ${businessLabel(type)} unit. Use: ${UNITS[type].join(", ")}`;
}
