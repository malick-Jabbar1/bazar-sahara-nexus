import { describe, it, expect } from "vitest";
import {
  filterSuppliers,
  paginate,
  pageCount,
  scopeIds,
  type SupplierLike,
} from "./exportScopeFilter";

const rows: SupplierLike[] = [
  { id: "s1", name: "Acme Pharma",      email: "acme@example.com",  country: "Pakistan", currency: "PKR", paymentMethod: "cash", isActive: true },
  { id: "s2", name: "Beta Medical",     email: "beta@example.com",  country: "USA",      currency: "USD", paymentMethod: "bank", isActive: true },
  { id: "s3", name: "Gamma Devices",    email: "gamma@example.com", country: "UK",       currency: "GBP", paymentMethod: "card", isActive: false },
  { id: "s4", name: "Delta Diagnostics",email: "delta@example.com", country: "Pakistan", currency: "PKR", paymentMethod: "bank", isActive: true },
  { id: "s5", name: "Epsilon Labs",     email: "eps@example.com",   country: "USA",      currency: "USD", paymentMethod: "bank", isActive: false },
];

describe("filterSuppliers", () => {
  it("returns everything with no filters", () => {
    expect(filterSuppliers(rows).map((r) => r.id)).toEqual(["s1", "s2", "s3", "s4", "s5"]);
  });
  it("filters by country", () => {
    expect(filterSuppliers(rows, { country: "Pakistan" }).map((r) => r.id)).toEqual(["s1", "s4"]);
  });
  it("filters by currency", () => {
    expect(filterSuppliers(rows, { currency: "USD" }).map((r) => r.id)).toEqual(["s2", "s5"]);
  });
  it("filters by payment method", () => {
    expect(filterSuppliers(rows, { paymentMethod: "bank" }).map((r) => r.id)).toEqual(["s2", "s4", "s5"]);
  });
  it("filters by activeOnly", () => {
    expect(filterSuppliers(rows, { activeOnly: true }).map((r) => r.id)).toEqual(["s1", "s2", "s4"]);
  });
  it("combines filters (country + active)", () => {
    expect(
      filterSuppliers(rows, { country: "Pakistan", activeOnly: true }).map((r) => r.id),
    ).toEqual(["s1", "s4"]);
  });
  it('treats "all" as no filter', () => {
    expect(
      filterSuppliers(rows, { country: "all", currency: "all", paymentMethod: "all" }).length,
    ).toBe(rows.length);
  });
  it("search matches name/email/country", () => {
    expect(filterSuppliers(rows, { search: "acme" }).map((r) => r.id)).toEqual(["s1"]);
    expect(filterSuppliers(rows, { search: "pakistan" }).map((r) => r.id)).toEqual(["s1", "s4"]);
    expect(filterSuppliers(rows, { search: "eps@" }).map((r) => r.id)).toEqual(["s5"]);
  });
});

describe("paginate / pageCount", () => {
  it("paginates correctly", () => {
    expect(paginate(rows, 1, 2).map((r) => r.id)).toEqual(["s1", "s2"]);
    expect(paginate(rows, 2, 2).map((r) => r.id)).toEqual(["s3", "s4"]);
    expect(paginate(rows, 3, 2).map((r) => r.id)).toEqual(["s5"]);
  });
  it("handles edge sizes", () => {
    expect(paginate(rows, 1, 0).length).toBe(rows.length);
    expect(paginate(rows, 10, 2)).toEqual([]);
  });
  it("computes page counts", () => {
    expect(pageCount(0, 10)).toBe(1);
    expect(pageCount(10, 10)).toBe(1);
    expect(pageCount(11, 10)).toBe(2);
    expect(pageCount(25, 10)).toBe(3);
  });
});

describe("scopeIds (matches what export-scope dialog must produce)", () => {
  it('"filtered" returns every matching id', () => {
    expect(scopeIds(rows, { country: "Pakistan" }, "filtered")).toEqual(["s1", "s4"]);
  });
  it('"page" returns only the current page slice', () => {
    expect(scopeIds(rows, {}, "page", 1, 2)).toEqual(["s1", "s2"]);
    expect(scopeIds(rows, {}, "page", 2, 2)).toEqual(["s3", "s4"]);
    expect(scopeIds(rows, {}, "page", 3, 2)).toEqual(["s5"]);
  });
  it("stays consistent across the filter matrix", () => {
    const matrix = [
      { f: {}, expected: ["s1", "s2", "s3", "s4", "s5"] },
      { f: { country: "Pakistan" }, expected: ["s1", "s4"] },
      { f: { currency: "USD" }, expected: ["s2", "s5"] },
      { f: { paymentMethod: "bank" }, expected: ["s2", "s4", "s5"] },
      { f: { activeOnly: true }, expected: ["s1", "s2", "s4"] },
    ];
    for (const { f, expected } of matrix) {
      expect(scopeIds(rows, f, "filtered")).toEqual(expected);
    }
  });
});
