import { describe, it, expect, beforeEach } from "vitest";
import { buildBackup, restoreBackup } from "./storeBackup";

describe("store backup", () => {
  beforeEach(() => localStorage.clear());
  it("restores exactly the backed-up records", async () => {
    localStorage.setItem("bazar-sahara-products", "[1]");
    const file = await buildBackup("MJ Traders");
    localStorage.setItem("bazar-sahara-products", "[]");
    localStorage.setItem("bazar-sahara-orders", "[9]");
    expect(await restoreBackup(JSON.stringify(file))).toBe(1);
    expect(localStorage.getItem("bazar-sahara-products")).toBe("[1]");
    expect(localStorage.getItem("bazar-sahara-orders")).toBeNull();
  });
  it("rejects an edited backup", async () => {
    localStorage.setItem("bazar-sahara-products", "[1]");
    const file = await buildBackup("MJ");
    file.data["bazar-sahara-products"] = "[2]";
    await expect(restoreBackup(JSON.stringify(file))).rejects.toThrow("damaged");
  });
});
