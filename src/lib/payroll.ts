import type { Expense } from "@/types";

/**
 * Salary record rules. Entries are permanent: a mistake is corrected with a reversal entry.
 * A month's sheet is recomputed from the entries every time, so nothing is ever edited in place.
 */
export type PayType = "monthly" | "weekly" | "daily" | "hourly";
export const PAY_TYPES: { value: PayType; label: string; rateLabel: string; unit: string }[] = [
  { value: "monthly", label: "Monthly", rateLabel: "Monthly salary", unit: "month" },
  { value: "weekly", label: "Weekly", rateLabel: "Weekly wage", unit: "week" },
  { value: "daily", label: "Daily", rateLabel: "Daily wage", unit: "day" },
  { value: "hourly", label: "Hourly", rateLabel: "Hourly rate", unit: "hour" },
];
export const payTypeInfo = (type?: string) => PAY_TYPES.find(p => p.value === type) ?? PAY_TYPES[0];

export type SalaryEntryType = "base" | "overtime" | "bonus" | "deduction" | "advance" | "payment" | "reversal";
export const SALARY_ENTRY_LABEL: Record<SalaryEntryType, string> = {
  base: "Base salary", overtime: "Overtime", bonus: "Bonus / Commission", deduction: "Deduction",
  advance: "Advance given", payment: "Salary paid", reversal: "Reversal",
};

export interface SalaryEntry {
  id: string; employeeId: string; employeeName: string; currency: string;
  type: SalaryEntryType; amount: number;
  /** Salary month this entry belongs to, YYYY-MM. */
  month: string;
  /** Day the entry happened, YYYY-MM-DD. */
  date: string; createdAt: string;
  note?: string; method?: string; reference?: string;
  /** For a base entry worked out from weeks, days or hours. */
  units?: number; rate?: number;
  reversesId?: string; createdBy?: string;
}

export interface PayrollEmployee { id: string; name: string; salary?: number; payType?: PayType; hireDate?: string; status?: string }

export type SalaryStatus = "Not set" | "Unpaid" | "Partial" | "Paid";
export interface SalarySheet {
  month: string; base: number; baseRecorded: boolean; overtime: number; bonus: number;
  advances: number; deductions: number; broughtForward: number;
  net: number; paid: number; remaining: number; carriedForward: number; status: SalaryStatus;
}

export const roundMoney = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
const TYPES: SalaryEntryType[] = ["base", "overtime", "bonus", "deduction", "advance", "payment", "reversal"];
const validDate = (s: unknown) => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s)) && new Date(s).toISOString().slice(0, 10) === s;

export const isSalaryMonth = (s: string) => MONTH.test(s);
export const currentSalaryMonth = (now = new Date()) => `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
export function nextSalaryMonth(month: string) {
  const [y, m] = month.split("-").map(Number);
  return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, "0")}`;
}
export function salaryMonthLabel(month: string) {
  if (!MONTH.test(month)) return month;
  const [y, m] = month.split("-").map(Number);
  return `${["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"][m - 1]} ${y}`;
}

export function validateSalaryEntry(entry: SalaryEntry) {
  if (!entry || typeof entry !== "object" || !entry.id || !entry.employeeId || !entry.employeeName) throw new Error("Select an employee.");
  if (!/^[A-Z]{3}$/.test(entry.currency)) throw new Error("Invalid currency.");
  if (!TYPES.includes(entry.type)) throw new Error("Invalid salary entry type.");
  if (typeof entry.amount !== "number" || !Number.isFinite(entry.amount) || roundMoney(entry.amount) <= 0) throw new Error("Amount must be greater than zero.");
  if (typeof entry.month !== "string" || !MONTH.test(entry.month)) throw new Error("Choose a salary month.");
  if (!validDate(entry.date)) throw new Error("Enter a valid date.");
  if (typeof entry.createdAt !== "string" || Number.isNaN(Date.parse(entry.createdAt))) throw new Error("Invalid entry creation date.");
  if (entry.type === "reversal" && !entry.reversesId) throw new Error("Select the entry to reverse.");
}

/** Entries that still count: reversals and the entries they cancel are left out. */
export function activeSalaryEntries(entries: SalaryEntry[]) {
  const reversed = new Set(entries.filter(e => e.type === "reversal").map(e => e.reversesId));
  return entries.filter(e => e.type !== "reversal" && !reversed.has(e.id));
}

/**
 * Base used for a month that has no recorded base yet. Only a monthly salary is known in advance;
 * weekly, daily and hourly staff need their work entered, and staff marked inactive stop accruing.
 */
export function expectedBase(emp: PayrollEmployee, month: string) {
  if ((emp.payType ?? "monthly") !== "monthly" || emp.status === "inactive") return 0;
  const salary = Number(emp.salary);
  if (!Number.isFinite(salary) || salary <= 0) return 0;
  if (emp.hireDate && month < emp.hireDate.slice(0, 7)) return 0;
  return roundMoney(salary);
}

/**
 * Base + overtime/bonus − advances − deductions = Net Payable; Remaining = Net − Paid.
 * Money given beyond a month's net (for example a large advance) is carried into the next month.
 */
export function monthSheet(entries: SalaryEntry[], emp: PayrollEmployee, month: string): SalarySheet {
  const active = activeSalaryEntries(entries.filter(e => e.employeeId === emp.id));
  let cursor = active.reduce((first, e) => (e.month < first ? e.month : first), month);
  let carry = 0;
  for (let guard = 0; ; guard++) {
    const rows = active.filter(e => e.month === cursor);
    const sum = (type: SalaryEntryType) => roundMoney(rows.filter(e => e.type === type).reduce((n, e) => n + e.amount, 0));
    const bases = rows.filter(e => e.type === "base").sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
    const baseRecorded = bases.length > 0;
    const base = baseRecorded ? roundMoney(bases[bases.length - 1].amount) : expectedBase(emp, cursor);
    const overtime = sum("overtime"), bonus = sum("bonus"), advances = sum("advance"), deductions = sum("deduction"), paid = sum("payment");
    const net = roundMoney(base + overtime + bonus - advances - deductions - carry);
    const balance = roundMoney(net - paid);
    const status: SalaryStatus = !baseRecorded && base === 0 ? "Not set" : balance <= 0 ? "Paid" : paid > 0 ? "Partial" : "Unpaid";
    const sheet: SalarySheet = { month: cursor, base, baseRecorded, overtime, bonus, advances, deductions, broughtForward: carry, net, paid, remaining: Math.max(0, balance), carriedForward: Math.max(0, roundMoney(-balance)), status };
    if (cursor >= month || guard > 600) return sheet;
    carry = sheet.carriedForward;
    cursor = nextSalaryMonth(cursor);
  }
}

/** Validates new entries against the existing record and returns the full list to save. */
export function planSalaryEntries(existing: SalaryEntry[], additions: SalaryEntry[], emp: PayrollEmployee): SalaryEntry[] {
  const result = [...existing];
  for (const input of additions) {
    const entry: SalaryEntry = { ...input, amount: roundMoney(input.amount) };
    validateSalaryEntry(entry);
    if (entry.employeeId !== emp.id) throw new Error("This entry belongs to another employee.");
    if (result.some(e => e.id === entry.id)) throw new Error("This entry has already been recorded.");
    if (result.some(e => e.employeeId === emp.id && e.currency !== entry.currency)) throw new Error("The currency cannot change while this employee has salary entries.");
    const activeNow = activeSalaryEntries(result.filter(e => e.employeeId === emp.id));
    if (entry.type === "base" && activeNow.some(e => e.type === "base" && e.month === entry.month)) throw new Error("This month already has a base salary. Use Set base salary to replace it.");
    if ((entry.type === "payment" || entry.type === "advance") && !entry.method) throw new Error("Select a payment method.");
    if (entry.type === "payment") {
      const sheet = monthSheet(result, emp, entry.month);
      if (sheet.status === "Not set") throw new Error("Enter this month's base salary or work first.");
      if (entry.amount > sheet.remaining) throw new Error("Amount is more than the remaining salary for this month.");
    }
    if (entry.type === "reversal") {
      const target = result.find(e => e.id === entry.reversesId);
      if (!target || target.employeeId !== emp.id || target.type === "reversal" || result.some(e => e.reversesId === target.id) || target.amount !== entry.amount || target.month !== entry.month) throw new Error("This entry cannot be reversed.");
      if (!entry.note?.trim()) throw new Error("Enter a reason for the reversal.");
    }
    result.push(entry);
  }
  return result;
}

/** A payment keeps the salary agreed at that time: the month's base is recorded with its first payment. */
export function salaryPaymentBatch(existing: SalaryEntry[], emp: PayrollEmployee, payment: SalaryEntry): SalaryEntry[] {
  const hasBase = activeSalaryEntries(existing.filter(e => e.employeeId === emp.id)).some(e => e.type === "base" && e.month === payment.month);
  const base = expectedBase(emp, payment.month);
  if (hasBase || base <= 0) return [payment];
  return [{ id: `${payment.id}-base`, employeeId: emp.id, employeeName: emp.name, currency: payment.currency, type: "base", amount: base, month: payment.month, date: payment.date, createdAt: payment.createdAt, note: "Salary agreed when first paid", createdBy: payment.createdBy }, payment];
}

/** Unique-ID union keeps entries made on two tills at the same time; nothing posted is overwritten. */
export function mergeSalaryEntries(local: SalaryEntry[], remote: SalaryEntry[]) {
  const map = new Map(local.map(e => [e.id, e]));
  for (const e of remote) { validateSalaryEntry(e); if (!map.has(e.id)) map.set(e.id, e); }
  return [...map.values()];
}

export function payrollTotals(sheets: SalarySheet[]) {
  const sum = (pick: (s: SalarySheet) => number) => roundMoney(sheets.reduce((n, s) => n + pick(s), 0));
  return { payroll: sum(s => roundMoney(s.base + s.overtime + s.bonus - s.deductions)), advances: sum(s => s.advances), paid: sum(s => s.paid), remaining: sum(s => s.remaining) };
}

/* ---- Expenses: money actually handed over (salary payments and advances) is an expense, once only ---- */
export const isSalaryPayout = (e: SalaryEntry) => e.type === "payment" || e.type === "advance";
export const salaryExpenseId = (entryId: string) => `salary-${entryId}`;
export function salaryExpense(entry: SalaryEntry): Expense {
  const method: Expense["paymentMethod"] = entry.method === "cash" ? "cash" : entry.method === "card" ? "card" : "bank";
  return {
    id: salaryExpenseId(entry.id), expenseNumber: `SAL-${entry.id.replace(/-/g, "").slice(0, 6).toUpperCase()}`,
    category: "salaries", amount: roundMoney(entry.amount), currency: entry.currency,
    description: `${entry.type === "advance" ? "Salary advance" : "Salary"} – ${entry.employeeName} (${salaryMonthLabel(entry.month)})`,
    paymentMethod: method, status: "paid", date: entry.date, createdAt: entry.createdAt, createdBy: entry.createdBy,
    notes: ["Added automatically from the salary record", entry.reference, entry.note].filter(Boolean).join(" · "),
  };
}
/** Expenses to add for new payouts and to remove for reversed payouts. Re-running it never duplicates. */
export function planSalaryExpenses(expenses: Expense[], additions: SalaryEntry[], allEntries: SalaryEntry[]) {
  const next = [...expenses];
  const removedIds: string[] = [];
  for (const entry of additions) {
    if (isSalaryPayout(entry)) {
      if (!next.some(x => x.id === salaryExpenseId(entry.id))) next.push(salaryExpense(entry));
    } else if (entry.type === "reversal") {
      const target = allEntries.find(e => e.id === entry.reversesId);
      if (!target || !isSalaryPayout(target)) continue;
      const index = next.findIndex(x => x.id === salaryExpenseId(target.id));
      if (index >= 0) { next.splice(index, 1); removedIds.push(salaryExpenseId(target.id)); }
    }
  }
  return { next, removedIds };
}

export function payslipText(args: { brand: string; employee: string; role: string; sheet: SalarySheet; currency: string }) {
  const { sheet: s, currency } = args;
  const money = (n: number) => `${currency} ${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  return [
    args.brand, `Payslip – ${salaryMonthLabel(s.month)}`, `${args.employee} · ${args.role}`, "",
    `Base salary: ${money(s.base)}`,
    s.overtime > 0 && `Overtime: + ${money(s.overtime)}`,
    s.bonus > 0 && `Bonus / Commission: + ${money(s.bonus)}`,
    s.advances > 0 && `Advances: − ${money(s.advances)}`,
    s.deductions > 0 && `Deductions: − ${money(s.deductions)}`,
    s.broughtForward > 0 && `Brought forward from earlier months: − ${money(s.broughtForward)}`,
    `Net payable: ${money(s.net)}`, `Paid: ${money(s.paid)}`,
    s.carriedForward > 0 ? `Carried to next month: ${money(s.carriedForward)}` : `Remaining: ${money(s.remaining)}`,
    `Status: ${s.status}`,
  ].filter(Boolean).join("\n");
}
