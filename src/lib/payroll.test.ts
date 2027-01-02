import { describe, it, expect } from "vitest";
import { monthSheet, planSalaryEntries, salaryPaymentBatch, mergeSalaryEntries, planSalaryExpenses, salaryExpenseId, payrollTotals, expectedBase, type SalaryEntry, type PayrollEmployee } from "./payroll";

const ali: PayrollEmployee = { id: "e1", name: "Ali", salary: 30000, payType: "monthly", hireDate: "2026-06-01", status: "active" };
const entry = (over: Partial<SalaryEntry>): SalaryEntry => ({ id: "x", employeeId: "e1", employeeName: "Ali", currency: "PKR", type: "bonus", amount: 1, month: "2027-01", date: "2027-01-10", createdAt: "2027-01-10T08:00:00Z", ...over });
const post = (existing: SalaryEntry[], additions: SalaryEntry[], emp = ali) => planSalaryEntries(existing, additions, emp);

describe("monthly salary sheet", () => {
  it("Base + overtime/bonus − advances − deductions = Net Payable, with Paid and Remaining", () => {
    const entries = post([], [
      entry({ id: "ot", type: "overtime", amount: 2000 }), entry({ id: "bo", type: "bonus", amount: 1000 }),
      entry({ id: "ad", type: "advance", amount: 5000, method: "cash" }), entry({ id: "de", type: "deduction", amount: 1500 }),
    ]);
    const paid = post(entries, salaryPaymentBatch(entries, ali, entry({ id: "p1", type: "payment", amount: 10000, method: "cash" })));
    expect(monthSheet(paid, ali, "2027-01")).toMatchObject({ base: 30000, overtime: 2000, bonus: 1000, advances: 5000, deductions: 1500, net: 26500, paid: 10000, remaining: 16500, status: "Partial" });
  });
  it("is Unpaid before any payment, Partial after part and Paid when settled", () => {
    expect(monthSheet([], ali, "2027-01").status).toBe("Unpaid");
    let entries = post([], salaryPaymentBatch([], ali, entry({ id: "p1", type: "payment", amount: 12000, method: "bank" })));
    expect(monthSheet(entries, ali, "2027-01").status).toBe("Partial");
    entries = post(entries, [entry({ id: "p2", type: "payment", amount: 18000, method: "jazzcash" })]);
    expect(monthSheet(entries, ali, "2027-01")).toMatchObject({ remaining: 0, status: "Paid" });
  });
  it("refuses a payment larger than the remaining salary and a payout without a method", () => {
    expect(() => post([], salaryPaymentBatch([], ali, entry({ id: "p", type: "payment", amount: 30000.01, method: "cash" })))).toThrow("more than the remaining");
    expect(() => post([], [entry({ id: "a", type: "advance", amount: 500 })])).toThrow("payment method");
  });
  it("keeps the salary agreed at the first payment when the rate changes later", () => {
    const entries = post([], salaryPaymentBatch([], ali, entry({ id: "p1", type: "payment", amount: 1000, method: "cash" })));
    const raised = { ...ali, salary: 40000 };
    expect(monthSheet(entries, raised, "2027-01").base).toBe(30000);
    expect(monthSheet(entries, raised, "2027-02").base).toBe(40000);
  });
  it("carries an advance larger than the month's salary into the next month", () => {
    const entries = post([], [entry({ id: "a", type: "advance", amount: 35000, method: "cash" })]);
    expect(monthSheet(entries, ali, "2027-01")).toMatchObject({ remaining: 0, carriedForward: 5000, status: "Paid" });
    expect(monthSheet(entries, ali, "2027-02")).toMatchObject({ broughtForward: 5000, net: 25000, remaining: 25000 });
  });
  it("does not expect salary before the hire month or for inactive staff", () => {
    expect(expectedBase(ali, "2026-05")).toBe(0);
    expect(expectedBase({ ...ali, status: "inactive" }, "2027-01")).toBe(0);
  });
});

describe("daily, weekly and hourly staff", () => {
  const daily: PayrollEmployee = { id: "e1", name: "Ali", salary: 1200, payType: "daily", status: "active" };
  it("needs the month's work entered before salary can be paid", () => {
    expect(monthSheet([], daily, "2027-01").status).toBe("Not set");
    expect(() => post([], salaryPaymentBatch([], daily, entry({ id: "p", type: "payment", amount: 100, method: "cash" })), daily)).toThrow("base salary or work first");
    const worked = post([], [entry({ id: "b", type: "base", amount: 26 * 1200, units: 26, rate: 1200 })], daily);
    expect(monthSheet(worked, daily, "2027-01")).toMatchObject({ base: 31200, remaining: 31200, status: "Unpaid" });
  });
  it("allows only one base per month until it is replaced through a reversal", () => {
    const worked = post([], [entry({ id: "b", type: "base", amount: 1000 })], daily);
    expect(() => post(worked, [entry({ id: "b2", type: "base", amount: 2000 })], daily)).toThrow("already has a base");
    const replaced = post(worked, [entry({ id: "r", type: "reversal", amount: 1000, reversesId: "b", note: "Wrong days" }), entry({ id: "b2", type: "base", amount: 2000 })], daily);
    expect(monthSheet(replaced, daily, "2027-01").base).toBe(2000);
  });
});

describe("reversals and syncing", () => {
  it("a reversal needs a reason, cancels the entry once and keeps both as evidence", () => {
    const entries = post([], [entry({ id: "a", type: "advance", amount: 4000, method: "cash" })]);
    expect(() => post(entries, [entry({ id: "r", type: "reversal", amount: 4000, reversesId: "a" })])).toThrow("reason");
    const reversed = post(entries, [entry({ id: "r", type: "reversal", amount: 4000, reversesId: "a", note: "Entered twice" })]);
    expect(reversed).toHaveLength(2);
    expect(monthSheet(reversed, ali, "2027-01").advances).toBe(0);
    expect(() => post(reversed, [entry({ id: "r2", type: "reversal", amount: 4000, reversesId: "a", note: "again" })])).toThrow("cannot be reversed");
  });
  it("merging two tills keeps every entry once", () => {
    const a = entry({ id: "a", type: "advance", amount: 100, method: "cash" }), b = entry({ id: "b", type: "bonus", amount: 50 });
    expect(mergeSalaryEntries([a], [a, b]).map(e => e.id)).toEqual(["a", "b"]);
    expect(() => mergeSalaryEntries([a], [{ ...b, amount: -5 }])).toThrow();
  });
  it("totals the month across staff", () => {
    const entries = post([], [entry({ id: "a", type: "advance", amount: 5000, method: "cash" })]);
    const bilal: PayrollEmployee = { id: "e2", name: "Bilal", salary: 20000, status: "active" };
    expect(payrollTotals([monthSheet(entries, ali, "2027-01"), monthSheet(entries, bilal, "2027-01")])).toEqual({ payroll: 50000, advances: 5000, paid: 0, remaining: 45000 });
  });
});

describe("Expenses → Salaries", () => {
  const pay = entry({ id: "p1", type: "payment", amount: 10000, method: "easypaisa" }), adv = entry({ id: "a1", type: "advance", amount: 2000, method: "cash" });
  it("adds money paid out once only, and never bonuses or deductions", () => {
    const first = planSalaryExpenses([], [pay, adv, entry({ id: "b", type: "bonus", amount: 500 })], [pay, adv]);
    expect(first.next.map(x => [x.id, x.category, x.amount, x.paymentMethod, x.status])).toEqual([[salaryExpenseId("p1"), "salaries", 10000, "bank", "paid"], [salaryExpenseId("a1"), "salaries", 2000, "cash", "paid"]]);
    expect(planSalaryExpenses(first.next, [pay, adv], [pay, adv]).next).toHaveLength(2);
  });
  it("removes the expense when the payment is reversed", () => {
    const expenses = planSalaryExpenses([], [pay], [pay]).next;
    const rev = entry({ id: "r", type: "reversal", amount: 10000, reversesId: "p1", note: "Not paid" });
    expect(planSalaryExpenses(expenses, [rev], [pay, rev])).toEqual({ next: [], removedIds: [salaryExpenseId("p1")] });
  });
});
