import { storeDeviceStorage as localStorage, setActiveStoreId } from "@/lib/storeDeviceStorage";
setActiveStoreId("unit-test-store");
import { beforeEach, afterEach, it, expect, vi } from "vitest";
const channel = vi.hoisted(() => ({ on: vi.fn().mockReturnThis(), subscribe: vi.fn().mockReturnThis(), send: vi.fn(), track: vi.fn(), presenceState: vi.fn().mockReturnValue({}) }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { channel: () => channel, removeChannel: vi.fn() } }));
import { realtimeSyncManager } from "./realtimeSync";
import { supplierPayableStorage } from "./supplierPayableStorage";
import type { SupplierEntry } from "./supplierPayables";
const bill: SupplierEntry = { id: "bill", supplierId: "s", supplierName: "Supplier", currency: "PKR", type: "invoice", amount: 100, date: "2026-12-01", createdAt: "2026-12-01T00:00:00Z", reference: "B-1" };
beforeEach(async () => { setActiveStoreId("unit-test-store"); await realtimeSyncManager.connectStore("unit-test-store"); localStorage.clear(); channel.send.mockClear(); (realtimeSyncManager as any).status.isOnline = true; });
afterEach(() => { (realtimeSyncManager as any).status.isOnline = false; });
it("sends persisted supplier ledger in ordinary broadcast and full sync", () => { supplierPayableStorage.post([bill]); realtimeSyncManager.syncSupplierLedger(); (realtimeSyncManager as any).sendFullSync(); const payloads = channel.send.mock.calls.map(c => c[0].payload); expect(payloads.find(p => p.type === "SUPPLIER_LEDGER_UPDATE").data).toEqual([bill]); expect(payloads.find(p => p.type === "FULL_SYNC_RESPONSE").data.supplierLedger).toEqual([bill]); });
it("repeated incremental and full-sync delivery preserve local and remote entries", () => { supplierPayableStorage.post([bill]); const remote = { ...bill, id: "bill2", reference: "B-2", amount: 200 }; for (let i=0;i<2;i++) (realtimeSyncManager as any).handleIncomingMessage({ type: "SUPPLIER_LEDGER_UPDATE", data: [remote], timestamp: "2026-12-01T00:00:00Z", senderId: "qa-other", storeId: "unit-test-store" }); (realtimeSyncManager as any).applyFullSync({ supplierLedger: [remote] }, "qa-other"); expect(supplierPayableStorage.getAll().map(e => e.id).sort()).toEqual(["bill", "bill2"]); });

it("ignores data sent for another store", () => { (realtimeSyncManager as any).handleIncomingMessage({ type: "SUPPLIER_LEDGER_UPDATE", data: [bill], senderId: "other", storeId: "another-store", timestamp: "2026-12-01" }); expect(supplierPayableStorage.getAll()).toEqual([]); });
