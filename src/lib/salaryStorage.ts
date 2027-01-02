import { storeDeviceStorage } from "@/lib/storeDeviceStorage";
import { expenseStorage, tombstones } from "@/lib/storage";
import { mergeSalaryEntries, planSalaryEntries, planSalaryExpenses, validateSalaryEntry, type PayrollEmployee, type SalaryEntry } from "./payroll";

/** Under the store-record prefix so Backup, Restore and Reset treat it like every other store record. */
export const SALARY_LEDGER_KEY = "bazar-sahara-salary-ledger";
export const SALARY_LEDGER_EVENT = "salary-ledger-changed";

export const salaryStorage = {
  getAll(): SalaryEntry[] {
    const raw = storeDeviceStorage.getItem(SALARY_LEDGER_KEY);
    if (!raw) return [];
    const data = JSON.parse(raw);
    if (!Array.isArray(data)) throw new Error("The salary record could not be read. Restore a valid backup.");
    data.forEach(validateSalaryEntry);
    return data;
  },
  save(entries: SalaryEntry[]) {
    try { storeDeviceStorage.setItem(SALARY_LEDGER_KEY, JSON.stringify(entries)); return true; } catch { return false; }
  },
  /** Saves the entries and their Salaries expenses together; if the expense cannot be saved nothing is kept. */
  post(additions: SalaryEntry[], employee: PayrollEmployee) {
    const before = salaryStorage.getAll();
    const next = planSalaryEntries(before, additions, employee);
    const expenses = planSalaryExpenses(expenseStorage.getAll(), additions, next);
    if (!salaryStorage.save(next)) throw new Error("Could not save the salary record on this device.");
    if (!expenseStorage.save(expenses.next)) {
      salaryStorage.save(before);
      throw new Error("Could not add this to Expenses, so nothing was saved. Please try again.");
    }
    expenses.removedIds.forEach(id => tombstones.add(id));
    window.dispatchEvent(new Event(SALARY_LEDGER_EVENT));
    return additions;
  },
  merge(remote: SalaryEntry[]) {
    const next = mergeSalaryEntries(salaryStorage.getAll(), remote);
    if (!salaryStorage.save(next)) throw new Error("Could not save synchronized salary entries.");
    window.dispatchEvent(new Event(SALARY_LEDGER_EVENT));
  },
  hasHistory: (employeeId: string) => salaryStorage.getAll().some(e => e.employeeId === employeeId),
};
