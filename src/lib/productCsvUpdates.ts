import type { Product } from "@/types";

type EditableProductField = Pick<
  Product,
  "name" | "description" | "category" | "price" | "cost" | "stock" | "minStock" | "unit" | "barcode" | "isActive"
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

const validUnits = new Set<Product["unit"]>(["piece", "kg", "liter", "meter", "box", "service"]);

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

    const numericFields: Array<["price" | "cost" | "stock" | "minStock", string[], boolean]> = [
      ["price", ["price", "sellingprice"], false],
      ["cost", ["cost", "purchasecost"], false],
      ["stock", ["stock", "quantity", "qty", "onhand"], true],
      ["minStock", ["minstock", "lowstockthreshold"], true],
    ];

    for (const [field, aliases, wholeNumber] of numericFields) {
      const value = rowValue(row, aliases);
      if (!value) continue;
      const parsed = Number(value);
      if (!Number.isFinite(parsed) || parsed < 0 || (field === "price" && parsed <= 0) || (wholeNumber && !Number.isInteger(parsed))) {
        errors.push(field === "price" && parsed <= 0
          ? "price must be greater than zero"
          : `${field} must be a non-negative ${wholeNumber ? "whole number" : "number"}`);
      } else {
        updates[field] = parsed;
      }
    }

    const unit = rowValue(row, ["unit", "uom"]);
    if (unit) {
      const normalizedUnit = unit.toLowerCase() as Product["unit"];
      if (!validUnits.has(normalizedUnit)) {
        errors.push("Unit must be piece, kg, liter, meter, box, or service");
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
): PlannedProductCsvUpdate[] {
  const bySku = new Map(products.map((product) => [String(product.sku ?? "").trim().toLowerCase(), product]));

  return rows.map((row) => {
    if (row.errors.length > 0) return { ...row, status: "invalid" };
    const product = bySku.get(row.sku.trim().toLowerCase());
    if (!product) return { ...row, status: "not-found" };
    return { ...row, product, status: "update" };
  });
}