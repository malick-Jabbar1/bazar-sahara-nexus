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
