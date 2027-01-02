import { setActiveStoreId } from "@/lib/storeDeviceStorage";
setActiveStoreId("unit-test-store");
import { it, expect, vi, afterEach } from "vitest";
import { QueryClient, QueryObserver, onlineManager } from "@tanstack/react-query";

vi.mock("@/lib/realtimeSync", () => ({ realtimeSyncManager: { onSync: () => () => {} } }));
import { salaryLedgerQuery } from "./useSalaryLedger";
import { salaryStorage } from "@/lib/salaryStorage";

afterEach(() => onlineManager.setOnline(true));

it("reads the salary record with no internet", async () => {
  salaryStorage.save([{ id: "b", employeeId: "e1", employeeName: "Ali", currency: "PKR", type: "bonus", amount: 500, month: "2027-01", date: "2027-01-02", createdAt: "2027-01-02T05:00:00Z" }]);
  onlineManager.setOnline(false);
  const client = new QueryClient();
  const observer = new QueryObserver(client, salaryLedgerQuery("unit-test-store"));
  const unsubscribe = observer.subscribe(() => {});
  await vi.waitFor(() => expect(observer.getCurrentResult().data).toHaveLength(1));
  expect(observer.getCurrentResult().fetchStatus).toBe("idle");
  unsubscribe();
});
