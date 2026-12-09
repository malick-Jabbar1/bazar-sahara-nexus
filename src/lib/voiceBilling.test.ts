import { describe, expect, it } from "vitest";
import type { Product } from "@/types";
import { parseVoiceTranscript } from "./voiceBilling";
import { DEFAULT_UNIT_CONVERSIONS } from "./unitConversions";

const products: Product[] = [
  { id: "eggs", name: "Eggs", category: "Dairy & Eggs", price: 12, cost: 8, sku: "EGG-1", stock: 100, minStock: 5, unit: "piece", isActive: true, createdAt: "", updatedAt: "" },
  { id: "pantene", name: "Pantene Shampoo", category: "Personal Care", price: 140, cost: 100, sku: "PANT-1", stock: 20, minStock: 2, unit: "piece", isActive: true, createdAt: "", updatedAt: "" },
  { id: "sugar", name: "Sugar", category: "Salt, Sugar & Sweeteners", price: 160, cost: 120, sku: "SUG-1", stock: 20, minStock: 2, unit: "kg", isActive: true, createdAt: "", updatedAt: "" },
  { id: "milk", name: "Fresh Milk", category: "Dairy & Eggs", price: 220, cost: 180, sku: "MILK-1", stock: 20, minStock: 2, unit: "liter", isActive: true, createdAt: "", updatedAt: "" },
];

describe("voice billing transcript parser", () => {
  it("calculates three dozen eggs at PKR 330 per dozen", () => {
    const parsed = parseVoiceTranscript("Eggs 3 dozen, rate 330 per dozen", products, DEFAULT_UNIT_CONVERSIONS);
    expect(parsed.status).toBe("ready");
    expect(parsed.quantity).toBe(36);
    expect(parsed.price).toBe(27.5);
    expect(parsed.lineTotal).toBe(990);
  });

  it("calculates three shampoo bottles at PKR 150 each", () => {
    const parsed = parseVoiceTranscript("3 Pantene shampoo, 150 rupees each", products, DEFAULT_UNIT_CONVERSIONS);
    expect(parsed.status).toBe("ready");
    expect(parsed.quantity).toBe(3);
    expect(parsed.price).toBe(150);
    expect(parsed.lineTotal).toBe(450);
  });

  it("calculates five kilograms of sugar at PKR 170 per kilogram", () => {
    const parsed = parseVoiceTranscript("Sugar 5 kg, 170 per kg", products, DEFAULT_UNIT_CONVERSIONS);
    expect(parsed.status).toBe("ready");
    expect(parsed.quantity).toBe(5);
    expect(parsed.price).toBe(170);
    expect(parsed.lineTotal).toBe(850);
  });

  it("calculates two litres of milk at PKR 250 per litre", () => {
    const parsed = parseVoiceTranscript("Milk 2 litres, 250 per litre", products, DEFAULT_UNIT_CONVERSIONS);
    expect(parsed.status).toBe("ready");
    expect(parsed.quantity).toBe(2);
    expect(parsed.price).toBe(250);
    expect(parsed.lineTotal).toBe(500);
  });

  it("understands a common Roman Urdu milk request", () => {
    const parsed = parseVoiceTranscript("Doodh do litre 250 rupay", products, DEFAULT_UNIT_CONVERSIONS);
    expect(parsed.status).toBe("ready");
    expect(parsed.quantity).toBe(2);
    expect(parsed.lineTotal).toBe(500);
  });

  it("understands an Urdu-script milk request", () => {
    const parsed = parseVoiceTranscript("دودھ ۲ لیٹر ۲۵۰ روپے", products, DEFAULT_UNIT_CONVERSIONS);
    expect(parsed.status).toBe("ready");
    expect(parsed.quantity).toBe(2);
    expect(parsed.lineTotal).toBe(500);
  });

  it("changes the quantity and price of an item already in the cart", () => {
    const quantity = parseVoiceTranscript("change sugar quantity to 10 kg", products, DEFAULT_UNIT_CONVERSIONS);
    const price = parseVoiceTranscript("change price of sugar to 180 per kg", products, DEFAULT_UNIT_CONVERSIONS);
    expect(quantity.kind).toBe("quantity");
    expect(quantity.quantity).toBe(10);
    expect(price.kind).toBe("price");
    expect(price.price).toBe(180);
  });

  it("recognizes a voice removal command", () => {
    const parsed = parseVoiceTranscript("remove eggs", products, DEFAULT_UNIT_CONVERSIONS);
    expect(parsed.kind).toBe("remove");
    expect(parsed.status).toBe("ready");
    expect(parsed.product?.id).toBe("eggs");
  });

  it("adds one base unit when only a product name is spoken", () => {
    const parsed = parseVoiceTranscript("eggs", products, DEFAULT_UNIT_CONVERSIONS);
    expect(parsed.status).toBe("ready");
    expect(parsed.quantity).toBe(1);
    expect(parsed.lineTotal).toBe(parsed.price);
  });

  it("asks for confirmation when a package size has not been configured", () => {
    const parsed = parseVoiceTranscript("Eggs 1 carton", products, DEFAULT_UNIT_CONVERSIONS);
    expect(parsed.status).toBe("needs-confirmation");
    expect(parsed.lineTotal).toBeUndefined();
  });
});