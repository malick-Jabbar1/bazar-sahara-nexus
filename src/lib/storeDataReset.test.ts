import { storeDeviceStorage as localStorage, setActiveStoreId } from "@/lib/storeDeviceStorage";
setActiveStoreId("unit-test-store");
import { describe, it, expect, beforeEach } from "vitest";
import { clearStoreBusinessData } from "@/lib/storeDataReset";

describe("clearStoreBusinessData", () => {
  beforeEach(() => localStorage.clear());

  it("removes test products, sales, customers and staff but keeps settings", () => {
    localStorage.setItem("bazar-sahara-products", "[1]");
    localStorage.setItem("bazar-sahara-sales", "[1]");
    localStorage.setItem("bazar-sahara-customers", "[1]");
    localStorage.setItem("bazar-sahara-offline-queue", "[1]");
    localStorage.setItem("bazar_employees", "[1]");
    localStorage.setItem("bazar-sahara-settings", "{}");
    localStorage.setItem("bazar-sahara-device-id", "d1");
    localStorage.setItem("sb-auth-token", "keep");

    expect(clearStoreBusinessData()).toBe(5);
    expect(localStorage.getItem("bazar-sahara-products")).toBeNull();
    expect(localStorage.getItem("bazar_employees")).toBeNull();
    expect(localStorage.getItem("bazar-sahara-settings")).toBe("{}");
    expect(localStorage.getItem("bazar-sahara-device-id")).toBe("d1");
    expect(localStorage.getItem("sb-auth-token")).toBe("keep");
  });
});
