import { storeDeviceStorage as localStorage, setActiveStoreId, isStoreOwnedKey } from "@/lib/storeDeviceStorage";
setActiveStoreId("unit-test-store");
import { beforeEach, it, expect, vi } from "vitest";
import { salaryStorage, SALARY_LEDGER_KEY } from "./salaryStorage";
import { expenseStorage } from "./storage";
import { listStoreDataKeys } from "./storeDataReset";
import { buildBackup } from "./storeBackup";
import { salaryPaymentBatch, type SalaryEntry } from "./payroll";

const ali = { id: "e1", name: "Ali", salary: 30000, status: "active" };
const pay: SalaryEntry = { id: "p1", employeeId: "e1", employeeName: "Ali", currency: "PKR", type: "payment", amount: 10000, method: "cash", month: "2027-01", date: "2027-01-31", createdAt: "2027-01-31T10:00:00Z" };
beforeEach(() => { localStorage.clear(); vi.restoreAllMocks(); });

it("paying salary saves the entry and one Salaries expense", () => {
  salaryStorage.post(salaryPaymentBatch([], ali, pay), ali);
  expect(salaryStorage.getAll().map(e => e.type)).toEqual(["base", "payment"]);
  expect(expenseStorage.getAll()).toMatchObject([{ category: "salaries", amount: 10000, paymentMethod: "cash", status: "paid" }]);
});
it("keeps nothing when the expense cannot be saved", () => {
  vi.spyOn(expenseStorage, "save").mockReturnValue(false);
  expect(() => salaryStorage.post(salaryPaymentBatch([], ali, pay), ali)).toThrow("nothing was saved");
  expect(salaryStorage.getAll()).toHaveLength(0);
});
it("reversing a payment removes its expense and restores the remaining salary", () => {
  salaryStorage.post(salaryPaymentBatch([], ali, pay), ali);
  salaryStorage.post([{ ...pay, id: "r1", type: "reversal", reversesId: "p1", note: "Wrong employee", method: undefined }], ali);
  expect(expenseStorage.getAll()).toHaveLength(0);
  expect(salaryStorage.getAll()).toHaveLength(3);
});
it("an entry arriving from another till does not add a second expense", () => {
  salaryStorage.post(salaryPaymentBatch([], ali, pay), ali);
  salaryStorage.merge(salaryStorage.getAll());
  expect(expenseStorage.getAll()).toHaveLength(1);
});
it("is part of Backup and is cleared by Reset like other store records", async () => {
  salaryStorage.post(salaryPaymentBatch([], ali, pay), ali);
  expect(isStoreOwnedKey(SALARY_LEDGER_KEY)).toBe(true);
  expect(Object.keys((await buildBackup("Test")).data)).toContain(SALARY_LEDGER_KEY);
  expect(listStoreDataKeys()).toContain(SALARY_LEDGER_KEY);
});
it("refuses corrupt salary data instead of showing a false zero", () => {
  localStorage.setItem(SALARY_LEDGER_KEY, '[{"amount":"bad"}]');
  expect(() => salaryStorage.getAll()).toThrow();
});
