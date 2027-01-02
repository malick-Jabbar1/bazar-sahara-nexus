import { storeDeviceStorage as localStorage, setActiveStoreId } from "@/lib/storeDeviceStorage";
setActiveStoreId("unit-test-store");
import { beforeEach, describe, expect, it } from "vitest";
import { addCashMovement, cashDifference, closeShift, openShift, summarizeShift, type ShiftRecords } from "./shiftClose";
import { shiftStorage } from "./shiftStorage";

const order = (o: any) => ({ id: o.id, orderNumber: o.id, items: [], subtotal: o.total, tax: 0, discount: 0, status: "confirmed", paymentStatus: "paid", paymentMethod: "cash", updatedAt: o.createdAt, ...o });
const empty: ShiftRecords = { orders: [], payments: [], expenses: [], returns: [], supplierEntries: [], currency: "PKR" };
const T = (hm: string) => `2027-01-02T${hm}:00.000Z`;

describe("shift cash rules", () => {
  it("expected cash = opening + cash sales + cash collections + added − cash expenses − cash refunds − supplier cash − taken out", () => {
    let shift = openShift("1000", "Ali", T("09:00"), "s1");
    shift = addCashMovement(shift, "in", "200", "Change from owner", "Ali", T("10:00"), "m1");
    shift = addCashMovement(shift, "out", "500", "Given to owner", "Ali", T("11:00"), "m2");
    const records: ShiftRecords = {
      currency: "PKR",
      orders: [
        order({ id: "A", total: 600, paidAmount: 400, dueAmount: 200, paymentStatus: "partial", paymentChannel: "cash", customerName: "Bilal", createdAt: T("09:30") }),
        order({ id: "B", total: 300, paidAmount: 300, dueAmount: 0, paymentMethod: "mobile", paymentChannel: "jazzcash", createdAt: T("09:40") }),
        order({ id: "C", total: 900, paidAmount: 900, dueAmount: 0, paymentChannel: "cash", createdAt: T("08:00") }),
        order({ id: "D", total: 150, paidAmount: 150, dueAmount: 0, paymentChannel: "cash", status: "cancelled", createdAt: T("09:50") }),
        order({ id: "E", total: 500, paidAmount: 500, dueAmount: 0, paymentChannel: "cash", createdAt: T("07:00") }),
      ] as any,
      payments: [
        { id: "p1", customerKey: "k", customerName: "Old", amount: 250, method: "cash", allocations: [{ orderId: "E", orderNumber: "E", amount: 0 }], receivedAt: T("10:30") },
        { id: "p2", customerKey: "k", customerName: "Old", amount: 100, method: "easypaisa", allocations: [], receivedAt: T("10:40") },
      ],
      expenses: [
        { id: "e1", amount: 120, status: "paid", paymentMethod: "cash", createdAt: T("10:10") },
        { id: "e2", amount: 999, status: "pending", paymentMethod: "cash", createdAt: T("10:11") },
        { id: "e3", amount: 888, status: "paid", paymentMethod: "bank", createdAt: T("10:12") },
        { id: "e4", amount: 777, status: "paid", paymentMethod: "cash", createdAt: T("08:12") },
      ] as any,
      returns: [
        { id: "r1", refundAmount: 50, refundMethod: "cash", status: "approved", createdAt: T("10:20") },
        { id: "r2", refundAmount: 60, refundMethod: "cash", status: "pending", createdAt: T("10:21") },
      ] as any,
      supplierEntries: [
        { id: "x1", supplierId: "s", supplierName: "S", currency: "PKR", type: "payment", amount: 300, method: "cash", date: "2027-01-02", createdAt: T("10:50"), reference: "a" },
        { id: "x2", supplierId: "s", supplierName: "S", currency: "PKR", type: "payment", amount: 70, method: "cash", date: "2027-01-02", createdAt: T("10:51"), reference: "b" },
        { id: "x3", supplierId: "s", supplierName: "S", currency: "PKR", type: "reversal", amount: 70, reversesId: "x2", date: "2027-01-02", createdAt: T("10:52"), reference: "c" },
        { id: "x4", supplierId: "s", supplierName: "S", currency: "PKR", type: "payment", amount: 40, method: "bank", date: "2027-01-02", createdAt: T("10:53"), reference: "d" },
      ] as any,
    };
    const s = summarizeShift(shift, records, T("12:00"));
    expect(s).toMatchObject({ bills: 2, sales: 900, cashSales: 400, otherSales: 300, cashCollections: 250, otherCollections: 100, receivable: 200, cashExpenses: 120, cashRefunds: 50, supplierCash: 300, cashAdded: 200, cashTakenOut: 500 });
    // 1000 + 400 + 250 + 200 − 120 − 50 − 300 − 500
    expect(s.expectedCash).toBe(880);
  });

  it("counts only the cash part of a split payment", () => {
    const shift = openShift("0", "Ali", T("09:00"), "s1");
    const s = summarizeShift(shift, { ...empty, orders: [order({ id: "A", total: 1000, paidAmount: 1000, dueAmount: 0, createdAt: T("09:10"), paymentSplits: [{ id: "1", method: "cash", amount: 400 }, { id: "2", method: "mobile", amount: 600 }] })] as any }, T("10:00"));
    expect(s.cashSales).toBe(400); expect(s.otherSales).toBe(600); expect(s.expectedCash).toBe(400);
  });

  it("Short / Over = counted − expected and a reason is required when they differ", () => {
    const shift = openShift("1000", "Ali", T("09:00"), "s1");
    const summary = summarizeShift(shift, empty, T("12:00"));
    expect(cashDifference("950", summary.expectedCash)).toBe(-50);
    expect(cashDifference("1020.50", summary.expectedCash)).toBe(20.5);
    expect(() => closeShift(shift, summary, "950", " ", "Ali", T("12:00"))).toThrow(/short/);
    const closed = closeShift(shift, summary, "950", "Wrong change given", "Ali", T("12:00"));
    expect(closed).toMatchObject({ countedCash: 950, difference: -50, closedBy: "Ali", note: "Wrong change given" });
    expect(closeShift(shift, summary, "1000", "", "Ali", T("12:00")).difference).toBe(0);
  });

  it("rejects bad amounts, missing reasons, re-closing and a clock set before opening", () => {
    expect(() => openShift("-5", "Ali", T("09:00"), "s1")).toThrow();
    expect(() => openShift("abc", "Ali", T("09:00"), "s1")).toThrow();
    const shift = openShift("0", "Ali", T("09:00"), "s1");
    expect(() => addCashMovement(shift, "out", "0", "x", "Ali", T("09:10"), "m")).toThrow();
    expect(() => addCashMovement(shift, "out", "10", "  ", "Ali", T("09:10"), "m")).toThrow(/why/);
    const summary = summarizeShift(shift, empty, T("10:00"));
    expect(() => closeShift(shift, summary, "", "", "Ali", T("10:00"))).toThrow();
    expect(() => closeShift(shift, summary, "0", "", "Ali", T("08:00"))).toThrow(/clock/);
    const closed = closeShift(shift, summary, "0", "", "Ali", T("10:00"));
    expect(() => closeShift(closed, summary, "0", "", "Ali", T("11:00"))).toThrow(/already closed/);
    expect(() => addCashMovement(closed, "in", "10", "x", "Ali", T("11:00"), "m")).toThrow(/closed/);
  });
});

describe("shift records on the device", () => {
  beforeEach(() => localStorage.clear());
  it("allows one open shift and never rewrites a closed report", () => {
    const shift = openShift("100", "Ali", T("09:00"), "s1");
    shiftStorage.open(shift);
    expect(() => shiftStorage.open(openShift("5", "Sana", T("09:05"), "s2"))).toThrow(/already open/);
    const closed = closeShift(shift, summarizeShift(shift, empty, T("10:00")), "100", "", "Ali", T("10:00"));
    shiftStorage.replaceOpen(closed);
    expect(shiftStorage.current()).toBeUndefined();
    expect(() => shiftStorage.replaceOpen({ ...closed, countedCash: 999 })).toThrow(/already closed/);
    expect(shiftStorage.getAll()[0].countedCash).toBe(100);
    shiftStorage.open(openShift("5", "Sana", T("10:05"), "s2"));
    expect(shiftStorage.current()?.id).toBe("s2");
  });
});
