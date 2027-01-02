import type { Product } from "@/types";
import { ALL_PRODUCT_UNITS, unitProblem, type BusinessType } from "@/lib/businessTypes";

type EditableProductField = Pick<
  Product,
  "name" | "description" | "category" | "price" | "cost" | "stock" | "minStock" | "unit" | "barcode" | "isActive"
  | "translations" | "packSize"
>;

export interface ProductCsvUpdateRow {
  rowNumber: number;
  sku: string;
  updates: Partial<EditableProductField>;
  errors: string[];
}

export interface PlannedProductCsvUpdate extends ProductCsvUpdateRow {
  product?: Product;
  status: "update" | "not-found" | "invalid";
}

const validUnits = new Set<Product["unit"]>(ALL_PRODUCT_UNITS);

const normalizeHeader = (header: string) => header.replace(/^\uFEFF/, "").toLowerCase().replace(/[\s_-]/g, "");

function rowValue(row: Record<string, unknown>, names: string[]): string {
  for (const [header, value] of Object.entries(row)) {
    if (names.includes(normalizeHeader(header))) {
      return value == null ? "" : String(value).trim();
    }
  }
  return "";
}

export function parseProductCsvUpdateRows(rows: Record<string, unknown>[]): ProductCsvUpdateRow[] {
  const seenSkus = new Set<string>();

  return rows.map((row, index) => {
    const sku = rowValue(row, ["sku", "productsku", "itemsku"]);
    const updates: Partial<EditableProductField> = {};
    const errors: string[] = [];

    if (!sku) errors.push("SKU is required");
    const normalizedSku = sku.toLowerCase();
    if (normalizedSku && seenSkus.has(normalizedSku)) errors.push("SKU appears more than once in this file");
    if (normalizedSku) seenSkus.add(normalizedSku);

    const textFields: Array<["name" | "description" | "category" | "barcode", string[]]> = [
      ["name", ["name", "productname", "item"]],
      ["description", ["description", "details"]],
      ["category", ["category", "department"]],
      ["barcode", ["barcode", "upc"]],
    ];

    for (const [field, aliases] of textFields) {
      const value = rowValue(row, aliases);
      if (!value) continue;
      if (field === "name") updates.name = value;
      if (field === "description") updates.description = value;
      if (field === "category") updates.category = value;
      if (field === "barcode") updates.barcode = value;
    }

    const translations: NonNullable<Product["translations"]> = {};
    const nameUr = rowValue(row, ["nameur", "urdu", "urduname"]);
    const nameAr = rowValue(row, ["namear", "arabic", "arabicname"]);
    const nameFa = rowValue(row, ["namefa", "persian", "farsi", "persianname"]);
    if (nameUr) translations.ur = nameUr;
    if (nameAr) translations.ar = nameAr;
    if (nameFa) translations.fa = nameFa;
    if (Object.keys(translations).length) updates.translations = translations;

    const numericFields: Array<["price" | "cost" | "stock" | "minStock" | "packSize", string[]]> = [
      ["price", ["price", "sellingprice"]],
      ["cost", ["cost", "purchasecost"]],
      ["stock", ["stock", "quantity", "qty", "onhand"]],
      ["minStock", ["minstock", "lowstockthreshold"]],
      ["packSize", ["packsize", "pack", "cartonsize"]],
    ];

    for (const [field, aliases] of numericFields) {
      const value = rowValue(row, aliases);
      if (!value) continue;
      const parsed = Number(value);
      if (!Number.isFinite(parsed) || parsed < 0 || (field === "price" && parsed <= 0)) {
        errors.push(field === "price" && parsed <= 0
          ? "price must be greater than zero"
          : `${field} must be a non-negative number`);
      } else {
        updates[field] = parsed;
      }
    }

    const unit = rowValue(row, ["unit", "uom"]);
    if (unit) {
      const normalizedUnit = unit.toLowerCase() as Product["unit"];
      if (!validUnits.has(normalizedUnit)) {
        errors.push(`Unit must be one of: ${ALL_PRODUCT_UNITS.join(", ")}`);
      } else {
        updates.unit = normalizedUnit;
      }
    }

    const activeValue = rowValue(row, ["isactive", "active"]);
    if (activeValue) {
      if (["true", "yes", "1", "active"].includes(activeValue.toLowerCase())) {
        updates.isActive = true;
      } else if (["false", "no", "0", "inactive"].includes(activeValue.toLowerCase())) {
        updates.isActive = false;
      } else {
        errors.push("Active must be true or false");
      }
    }

    if (Object.keys(updates).length === 0 && errors.length === 0) {
      errors.push("At least one product field must be supplied");
    }

    return { rowNumber: index + 2, sku, updates, errors };
  });
}

export function planProductCsvUpdates(
  rows: ProductCsvUpdateRow[],
  products: Product[],
  business?: BusinessType,
): PlannedProductCsvUpdate[] {
  const bySku = new Map(products.map((product) => [String(product.sku ?? "").trim().toLowerCase(), product]));

  return rows.map((row) => {
    if (row.errors.length > 0) return { ...row, status: "invalid" };
    const product = bySku.get(row.sku.trim().toLowerCase());
    if (!product) return { ...row, status: "not-found" };
    // A store may only switch a product to one of its own Business Type units; its saved unit always stays valid.
    const problem = business && row.updates.unit ? unitProblem(business, row.updates.unit, product.unit) : undefined;
    if (problem) return { ...row, product, errors: [problem], status: "invalid" };
    const updates = row.updates.translations
      ? { ...row.updates, translations: { ...product.translations, ...row.updates.translations } }
      : row.updates;
    return { ...row, updates, product, status: "update" };
  });
}