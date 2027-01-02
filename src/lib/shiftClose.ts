import type { Expense, Order, Return } from "@/types";
import { collectionsReport, type ReceivablePayment } from "@/lib/receivables";
import { activeSupplierEntries, type SupplierEntry } from "@/lib/supplierPayables";

export interface CashMovement { id: string; type: "in" | "out"; amount: number; reason: string; at: string; by?: string }
export interface ShiftSummary {
  bills: number; sales: number;
  cashSales: number; otherSales: number;
  cashCollections: number; otherCollections: number;
  receivable: number;
  cashExpenses: number; cashRefunds: number; supplierCash: number;
  cashAdded: number; cashTakenOut: number;
  expectedCash: number;
}
export interface Shift {
  id: string; openedAt: string; openedBy: string; openingCash: number; movements: CashMovement[];
  closedAt?: string; closedBy?: string; countedCash?: number; difference?: number; note?: string;
  /** Frozen when the shift closes, so later edits to records never rewrite a report. */
  summary?: ShiftSummary;
}
export interface ShiftRecords { orders: Order[]; payments: ReceivablePayment[]; expenses: Expense[]; returns: Return[]; supplierEntries: SupplierEntry[]; currency: string }

const round = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
function money(text: string, label: string, allowZero: boolean): number {
  const t = text.trim();
  if (!/^\d+(\.\d{1,2})?$/.test(t)) throw new Error(`Enter ${label} as a number, for example 1500 or 1500.50.`);
  const n = Number(t);
  if (!Number.isFinite(n) || n > 1e12 || (!allowZero && n <= 0)) throw new Error(`Enter a valid ${label}.`);
  return round(n);
}

export function openShift(openingText: string, by: string, now: string, id: string): Shift {
  return { id, openedAt: now, openedBy: by, openingCash: money(openingText, "the opening cash", true), movements: [] };
}

export function addCashMovement(shift: Shift, type: "in" | "out", amountText: string, reason: string, by: string, now: string, id: string): Shift {
  if (shift.closedAt) throw new Error("This shift is closed and cannot be changed.");
  const amount = money(amountText, "the amount", false);
  if (!reason.trim()) throw new Error("Write why the cash was added or taken out.");
  return { ...shift, movements: [...shift.movements, { id, type, amount, reason: reason.trim().slice(0, 120), at: now, by }] };
}

/** Everything saved in this store's records from the moment the shift opened until `until`. */
export function summarizeShift(shift: Shift, records: ShiftRecords, until: string): ShiftSummary {
  const from = Date.parse(shift.openedAt), to = Date.parse(until);
  const inShift = (date: string) => { const t = Date.parse(date); return !Number.isNaN(t) && t >= from && t <= to; };
  const report = collectionsReport(records.orders, records.payments, inShift);
  const periodPayments = records.payments.filter(p => inShift(p.receivedAt));
  const cashCollections = round(periodPayments.filter(p => p.method === "cash").reduce((s, p) => s + p.amount, 0));
  const otherCollections = round(report.laterCollections - cashCollections);
  const cashSales = round(report.cashReceived - cashCollections);
  const otherSales = round(report.digitalReceived - otherCollections);
  const sum = (values: number[]) => round(values.reduce((s, v) => s + v, 0));
  const cashExpenses = sum(records.expenses.filter(e => e.status === "paid" && e.paymentMethod === "cash" && inShift(e.createdAt)).map(e => e.amount));
  const cashRefunds = sum(records.returns.filter(r => r.status === "approved" && r.refundMethod === "cash" && inShift(r.createdAt)).map(r => r.refundAmount));
  const supplierCash = sum(activeSupplierEntries(records.supplierEntries).filter(e => e.type === "payment" && e.method === "cash" && e.currency === records.currency && inShift(e.createdAt)).map(e => e.amount));
  const cashAdded = sum(shift.movements.filter(m => m.type === "in").map(m => m.amount));
  const cashTakenOut = sum(shift.movements.filter(m => m.type === "out").map(m => m.amount));
  const bills = records.orders.filter(o => o.status !== "cancelled" && o.paymentStatus !== "refunded" && inShift(o.createdAt)).length;
  const expectedCash = round(shift.openingCash + cashSales + cashCollections + cashAdded - cashExpenses - cashRefunds - supplierCash - cashTakenOut);
  return { bills, sales: report.sales, cashSales, otherSales, cashCollections, otherCollections, receivable: report.receivable, cashExpenses, cashRefunds, supplierCash, cashAdded, cashTakenOut, expectedCash };
}

/** Negative is short, positive is over. */
export function cashDifference(countedText: string, expected: number): number {
  return round(money(countedText, "the counted cash", true) - expected);
}

export function closeShift(shift: Shift, summary: ShiftSummary, countedText: string, note: string, by: string, now: string): Shift {
  if (shift.closedAt) throw new Error("This shift is already closed.");
  if (Date.parse(now) < Date.parse(shift.openedAt)) throw new Error("The device clock is earlier than when this shift opened. Correct the date and time first.");
  const countedCash = money(countedText, "the counted cash", true);
  const difference = round(countedCash - summary.expectedCash);
  if (difference !== 0 && !note.trim()) throw new Error(`The drawer is ${difference < 0 ? "short" : "over"}. Write the reason before closing.`);
  return { ...shift, closedAt: now, closedBy: by, countedCash, difference, note: note.trim().slice(0, 300) || undefined, summary };
}

export const differenceLabel = (difference: number) => difference === 0 ? "Balanced" : difference < 0 ? "Short" : "Over";

export function shiftReportText(shift: Shift, summary: ShiftSummary, store: string, fmt: (n: number) => string, when: (iso: string) => string): string {
  const lines = [
    store, shift.closedAt ? "Shift Close Report (Z-Report)" : "Shift so far (not closed)",
    `Opened: ${when(shift.openedAt)} by ${shift.openedBy}`,
    ...(shift.closedAt ? [`Closed: ${when(shift.closedAt)} by ${shift.closedBy}`] : []),
    "",
    `Bills: ${summary.bills} · Sales: ${fmt(summary.sales)}`,
    `Cash received on sales: ${fmt(summary.cashSales)}`,
    `Other methods on sales: ${fmt(summary.otherSales)}`,
    `Receivable Amount collected in cash: ${fmt(summary.cashCollections)}`,
    `Receivable Amount collected by other methods: ${fmt(summary.otherCollections)}`,
    `Receivable Amount still unpaid on these bills: ${fmt(summary.receivable)}`,
    "",
    `Opening cash: ${fmt(shift.openingCash)}`,
    `+ Cash sales and collections: ${fmt(summary.cashSales + summary.cashCollections)}`,
    `+ Cash added: ${fmt(summary.cashAdded)}`,
    `- Cash expenses paid: ${fmt(summary.cashExpenses)}`,
    `- Cash refunds: ${fmt(summary.cashRefunds)}`,
    `- Cash paid to suppliers: ${fmt(summary.supplierCash)}`,
    `- Cash taken out: ${fmt(summary.cashTakenOut)}`,
    `Expected cash in drawer: ${fmt(summary.expectedCash)}`,
  ];
  if (shift.closedAt && shift.countedCash !== undefined && shift.difference !== undefined) {
    lines.push(`Counted cash: ${fmt(shift.countedCash)}`, `${differenceLabel(shift.difference)}: ${fmt(Math.abs(shift.difference))}`);
    if (shift.note) lines.push(`Note: ${shift.note}`);
  }
  for (const m of shift.movements) lines.push(`${m.type === "in" ? "Added" : "Taken out"} ${fmt(m.amount)} — ${m.reason}`);
  return lines.join("\n");
}
