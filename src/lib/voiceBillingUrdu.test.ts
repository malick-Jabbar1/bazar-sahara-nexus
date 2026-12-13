import { describe, expect, it } from "vitest";
import type { Product } from "@/types";
import { matchBillingProducts, parseVoiceBill, parseVoiceTranscript } from "./voiceBilling";
import { DEFAULT_UNIT_CONVERSIONS } from "./unitConversions";

const product = (id: string, name: string, price: number): Product => ({
  id, name, price, cost: 0, stock: 500, minStock: 0, unit: "kg", sku: id,
  category: "Grocery", isActive: true, createdAt: "", updatedAt: "",
});
const products = [product("sugar", "Cheeni", 170), product("oil", "Oil", 500),
  product("flour", "Aata", 120), product("salt", "Namak", 100),
  product("cardamom", "Elaichi", 6000), product("sultan", "Sultan Oil", 560)];
const parse = (text: string, catalog = products) => parseVoiceTranscript(text, catalog, DEFAULT_UNIT_CONVERSIONS);

describe("requested Urdu billing phrases", () => {
  it.each([
    ["دو کلو چینی", "sugar", 2, 340],
    ["ادھا کلو اٹا", "flour", .5, 60],
    ["آدھا کلو آٹا", "flour", .5, 60],
    ["ایک پاؤ نمک", "salt", .25, 25],
    ["10 گرام الائچی", "cardamom", .01, 60],
    ["دو کلو سلطان ائل", "sultan", 2, 1120],
    ["دو کلو سلطان آئل", "sultan", 2, 1120],
  ])("%s preserves quantity and amount", (phrase, id, quantity, total) => {
    const r = parse(String(phrase));
    expect(r.status).toBe("ready");
    expect(r.product?.id).toBe(id);
    expect(r.quantity).toBe(quantity);
    expect(r.lineTotal).toBe(total);
  });
  it("keeps generic oil ambiguous until the cashier selects the variety", () => {
    const r = parse("پانچ کلو ائل");
    expect(r.status).toBe("ambiguous");
    expect(r.candidates?.map(p => p.id).sort()).toEqual(["oil", "sultan"]);
    const selected = parseVoiceTranscript("پانچ کلو ائل", products, DEFAULT_UNIT_CONVERSIONS, "oil");
    expect(selected.quantity).toBe(5);
    expect(selected.lineTotal).toBe(2500);
    expect(parse("پانچ کلو ائل", products.filter(p => p.id !== "sultan")).quantity).toBe(5);
  });
  it("parses the complete six-item sentence and resolves only the pending item", () => {
    const results = parseVoiceBill("دو کلو چینی , پانچ کلو ائل, ادھا کلو اٹا, ایک پاؤ نمک, 10 گرام الائچی, دو کلو سلطان ائل", products, DEFAULT_UNIT_CONVERSIONS);
    expect(results).toHaveLength(6);
    expect(results.map(r => r.status)).toEqual(["ready", "ambiguous", "ready", "ready", "ready", "ready"]);
    expect(results.map(r => r.quantity)).toEqual([2, undefined, .5, .25, .01, 2]);
    expect(parseVoiceBill(results[1].segment!, products, DEFAULT_UNIT_CONVERSIONS, "oil")[0].quantity).toBe(5);
  });
});

describe("Urdu numbers, fractions and existing billing compatibility", () => {
  it.each([
    ["ایک", 1], ["دو", 2], ["تین", 3], ["چار", 4], ["پانچ", 5], ["چھ", 6],
    ["سات", 7], ["آٹھ", 8], ["نو", 9], ["دس", 10], ["گیارہ", 11], ["بیس", 20],
    ["اکیس", 21], ["پچیس", 25], ["تیس", 30], ["چالیس", 40], ["پچاس", 50],
    ["ساٹھ", 60], ["ستر", 70], ["اسی", 80], ["نوے", 90], ["ننانوے", 99], ["سو", 100], ["ایک سو", 100],
    ["ڈیڑھ", 1.5], ["ڈھائی", 2.5], ["سوا", 1.25], ["سوا دو", 2.25], ["ساڑھے تین", 3.5],
  ])("%s kilo has quantity %s", (word, quantity) => {
    const r = parse(`${word} کلو چینی`);
    expect(r.status).toBe("ready");
    expect(r.quantity).toBe(quantity);
    expect(r.lineTotal).toBe(Number(quantity) * 170);
  });
  it.each(["ادھا پاؤ نمک", "آدھا پاو نمک"])("%s uses traditional weights", phrase => {
    expect(parse(phrase).quantity).toBe(.125);
    expect(parse(phrase).lineTotal).toBe(12.5);
  });
  it.each(["paanch kilo cheeni", "five kg sugar", "۵ کلو چینی", "٥ کلو چینی"])("retains %s", phrase => {
    expect(parse(phrase).quantity).toBe(5);
    expect(parse(phrase).lineTotal).toBe(850);
  });
  it("retains mixed-language lists and Urdu conjunctions", () => {
    const results = parseVoiceBill("دو کلو چینی اور half kg aata aur ۱۰ گرام الائچی", products, DEFAULT_UNIT_CONVERSIONS);
    expect(results.map(r => r.quantity)).toEqual([2, .5, .01]);
    expect(results.every(r => r.status === "ready")).toBe(true);
  });
  it("uses Urdu numbers for budgets and rates without changing catalog prices", () => {
    expect(parse("سو روپے کی چینی").lineTotal).toBe(100);
    const r = parse("دو کلو چینی rate سو");
    expect(r.quantity).toBe(2);
    expect(r.price).toBe(100);
    expect(r.lineTotal).toBe(200);
    expect(products[0].price).toBe(170);
  });
  it("does not convert an oil weight to litres without a conversion", () => {
    const literOil: Product = { ...products[1], unit: "liter" };
    expect(parse("پانچ کلو ائل", [literOil]).status).toBe("needs-confirmation");
    expect(parse("پانچ لیٹر ائل", [literOil]).quantity).toBe(5);
  });
  it("does not default zero to one unit", () => {
    expect(parse("صفر کلو چینی").status).toBe("needs-confirmation");
    expect(parse("-2 kg cheeni").status).toBe("needs-confirmation");
  });
  it("keeps product-name-only billing and existing cart commands", () => {
    expect(parse("cheeni").quantity).toBe(1);
    expect(parse("remove cheeni").kind).toBe("remove");
    expect(parse("change quantity cheeni to دو kg").quantity).toBe(2);
    const r = parse("change price cheeni to سو rupees per kg");
    expect(r.kind).toBe("price");
    expect(r.price).toBe(100);
  });
  it("normalizes variants for manual selection as well as voice", () => {
    expect(matchBillingProducts("اٹا", products).matched?.id).toBe("flour");
    expect(matchBillingProducts("سلطان ائل", products).matched?.id).toBe("sultan");
    expect(matchBillingProducts("اَلائچی", products).matched?.id).toBe("cardamom");
    expect(matchBillingProducts("unknown ائل", products).matched).toBeUndefined();
  });
});