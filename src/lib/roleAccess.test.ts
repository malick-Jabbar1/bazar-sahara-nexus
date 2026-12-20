import { describe, it, expect } from "vitest";
import { isAdminPanelUser, ADMIN_PANEL_EMAIL, canAccessRoute } from "./roleAccess";

describe("Admin Panel visibility", () => {
  it("is hidden by default (no email / other admins)", () => {
    expect(isAdminPanelUser(undefined)).toBe(false);
    expect(isAdminPanelUser(null)).toBe(false);
    expect(isAdminPanelUser("")).toBe(false);
    expect(isAdminPanelUser("someone@example.com")).toBe(false);
  });

  it("appears only for the owner email, case/whitespace insensitive", () => {
    expect(isAdminPanelUser(ADMIN_PANEL_EMAIL)).toBe(true);
    expect(isAdminPanelUser("  AjmalLack@Gmail.com ")).toBe(true);
    expect(isAdminPanelUser("ajmallack@gmail.com.evil.com")).toBe(false);
  });

  it("keeps /admin route access role-gated to admins", () => {
    expect(canAccessRoute("admin", "/admin")).toBe(true);
    expect(canAccessRoute("manager", "/admin")).toBe(false);
    expect(canAccessRoute(null, "/admin")).toBe(false);
  });
});

describe('Receivable Amount access', () => {
  it('allows admin, manager and cashier', () => { for (const role of ['admin','manager','cashier'] as const) expect(canAccessRoute(role, '/receivable-amount')).toBe(true); });
  it('does not give stock keepers access to collections', () => expect(canAccessRoute('stock_keeper', '/receivable-amount')).toBe(false));
});

describe('Generate Barcode access', () => {
 it('allows stock staff, managers and administrators', () => {for(const role of ['admin','manager','stock_keeper'] as const) expect(canAccessRoute(role,'/generate-barcode')).toBe(true);});
 it('does not add inventory-label access for cashiers or guests', () => {expect(canAccessRoute('cashier','/generate-barcode')).toBe(false);expect(canAccessRoute(null,'/generate-barcode')).toBe(false);});
});

describe('Supplier Payable access', () => {
  it('allows only administrators and managers', () => { expect(canAccessRoute('admin', '/supplier-payable')).toBe(true); expect(canAccessRoute('manager', '/supplier-payable')).toBe(true); for (const role of ['cashier', 'stock_keeper', null] as const) expect(canAccessRoute(role, '/supplier-payable')).toBe(false); });
});

describe('Camera Pack Counter access', () => {
  it('allows existing store roles to count packs but does not grant stock keepers sales', () => {
    for (const role of ['admin', 'manager', 'cashier', 'stock_keeper'] as const) expect(canAccessRoute(role, '/camera-pack-counter')).toBe(true);
    expect(canAccessRoute('stock_keeper', '/sales')).toBe(false);
    expect(canAccessRoute(null, '/camera-pack-counter')).toBe(false);
  });
});
