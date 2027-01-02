import { useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useReactToPrint } from "react-to-print";
import { format } from "date-fns";
import { ArrowLeft, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ShareActions } from "@/components/sharing/ShareActions";
import { PaymentMethodSelect } from "@/components/sales/PaymentMethodSelect";
import { useSalaryLedger } from "@/hooks/useSalaryLedger";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { settingsStorage } from "@/lib/storage";
import { getStoreBrand } from "@/lib/storeBrand";
import { salaryStorage } from "@/lib/salaryStorage";
import { syncManager } from "@/lib/syncManager";
import { formatCurrency } from "@/lib/currencies";
import { paymentMethodLabel } from "@/lib/receivables";
import { employeeRoleLabel } from "@/lib/employeeRoles";
import {
  SALARY_ENTRY_LABEL, activeSalaryEntries, currentSalaryMonth, isSalaryMonth, isSalaryPayout, monthSheet, payTypeInfo,
  payrollTotals, payslipText, roundMoney, salaryMonthLabel, salaryPaymentBatch,
  type SalaryEntry, type SalaryEntryType, type SalarySheet, type SalaryStatus,
} from "@/lib/payroll";
import type { Employee } from "@/types";

const localToday = () => format(new Date(), "yyyy-MM-dd");
const dateText = (date: string) => format(new Date(`${date}T00:00:00`), "dd/MM/yyyy");
const STATUS_VARIANT: Record<SalaryStatus, "default" | "secondary" | "destructive" | "outline"> = { Paid: "default", Partial: "secondary", Unpaid: "destructive", "Not set": "outline" };
const FORM_TITLE: Record<SalaryEntryType, string> = {
  base: "Set base salary", overtime: "Add overtime", bonus: "Add bonus / commission", deduction: "Add deduction",
  advance: "Give Advance", payment: "Pay Salary", reversal: "Reverse entry",
};

interface FormState { type: SalaryEntryType; target?: SalaryEntry }

export function PayrollTab({ employees }: { employees: Employee[] }) {
  const [params, setParams] = useSearchParams();
  const client = useQueryClient();
  const { user } = useAuth();
  const { toast } = useToast();
  const ledger = useSalaryLedger();
  const entries = useMemo(() => ledger.data ?? [], [ledger.data]);
  const currency = settingsStorage.get().currency || "PKR";
  const money = (n: number) => formatCurrency(n, currency);

  const monthParam = params.get("month") ?? "";
  const month = isSalaryMonth(monthParam) ? monthParam : currentSalaryMonth();
  const search = params.get("q") ?? "", statusFilter = params.get("pay") ?? "all";
  const selected = employees.find(e => e.id === params.get("employee"));
  const setParam = (key: string, value: string) => setParams(prev => { const next = new URLSearchParams(prev); if (value) next.set(key, value); else next.delete(key); return next; });

  /* ---- Month overview ---- */
  const rows = useMemo(() => employees
    .map(employee => ({ employee, sheet: monthSheet(entries, employee, month) }))
    .filter(r => r.employee.status === "active" || entries.some(e => e.employeeId === r.employee.id && e.month === month) || r.sheet.broughtForward > 0),
  [employees, entries, month]);
  const totals = payrollTotals(rows.map(r => r.sheet));
  const visible = rows.filter(r =>
    (statusFilter === "all" || r.sheet.status === statusFilter) &&
    (!search.trim() || `${r.employee.name} ${employeeRoleLabel(r.employee.role, r.employee.customRole)}`.toLowerCase().includes(search.trim().toLowerCase())));

  /* ---- One employee ---- */
  const sheet: SalarySheet | undefined = selected && monthSheet(entries, selected, month);
  const mine = selected ? entries.filter(e => e.employeeId === selected.id) : [];
  const monthEntries = mine.filter(e => e.month === month).sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt));
  const isReversed = (id: string) => mine.some(e => e.reversesId === id);
  const pay = payTypeInfo(selected?.payType);

  const [form, setForm] = useState<FormState>();
  const [amount, setAmount] = useState(""), [units, setUnits] = useState(""), [rate, setRate] = useState("");
  const [date, setDate] = useState(localToday()), [method, setMethod] = useState("cash");
  const [reference, setReference] = useState(""), [note, setNote] = useState(""), [error, setError] = useState("");
  const byUnits = form?.type === "base" && pay.value !== "monthly";
  const computedBase = roundMoney(Number(units) * Number(rate));

  const openForm = (type: SalaryEntryType, target?: SalaryEntry) => {
    if (!selected || !sheet) return;
    setForm({ type, target });
    setAmount(target ? String(target.amount) : type === "payment" ? (sheet.remaining > 0 ? String(sheet.remaining) : "") : type === "base" ? String(sheet.base || selected.salary || "") : "");
    setUnits(""); setRate(selected.salary ? String(selected.salary) : "");
    setDate(localToday()); setMethod("cash"); setReference(""); setNote(""); setError("");
  };

  const post = useMutation({
    networkMode: "always", // device records: must save with no internet
    mutationFn: async () => {
      if (!selected || !form) throw new Error("Select an employee.");
      if (date > localToday()) throw new Error("Use today's date or an earlier date.");
      const value = byUnits ? computedBase : Number(amount);
      if (byUnits && !(Number(units) > 0 && Number(rate) > 0)) throw new Error(`Enter the ${pay.unit}s worked and the rate.`);
      const now = new Date().toISOString();
      const common = { employeeId: selected.id, employeeName: selected.name, currency, month, date, createdAt: now, createdBy: user?.id };
      const entry: SalaryEntry = {
        ...common, id: crypto.randomUUID(), type: form.type, amount: value, note: note.trim() || undefined,
        method: form.type === "payment" || form.type === "advance" ? method : undefined,
        reference: reference.trim() || undefined, reversesId: form.target?.id,
        units: byUnits ? Number(units) : undefined, rate: byUnits ? Number(rate) : undefined,
      };
      let batch: SalaryEntry[] = [entry];
      if (form.type === "payment") batch = salaryPaymentBatch(entries, selected, entry);
      if (form.type === "base") {
        const current = activeSalaryEntries(mine).find(e => e.type === "base" && e.month === month);
        if (current) batch = [{ ...common, id: crypto.randomUUID(), type: "reversal", amount: current.amount, reversesId: current.id, note: "Base salary replaced" }, entry];
      }
      salaryStorage.post(batch, selected);
      return batch;
    },
    onSuccess: batch => {
      setForm(undefined);
      void client.invalidateQueries({ queryKey: ["salary-ledger"] });
      setTimeout(() => { syncManager.syncSalaryLedger(); syncManager.syncExpenses(); }, 0);
      const paidOut = batch.some(isSalaryPayout);
      toast({ title: "Salary record saved", description: paidOut ? "Also added to Expenses under Salaries." : batch.some(e => e.type === "reversal" && form?.type === "reversal") ? "The entry was reversed and stays in the history." : undefined });
    },
    onError: e => setError(e instanceof Error ? e.message : "Could not save this entry."),
  });

  /* ---- Payslip ---- */
  const [paper, setPaper] = useState("80mm");
  const printRef = useRef<HTMLDivElement>(null);
  const print = useReactToPrint({ contentRef: printRef, documentTitle: selected ? `Payslip-${selected.name}-${month}` : "Payslip", pageStyle: `@page { size: ${paper === "A4" ? "A4" : `${paper} auto`}; margin: 5mm; }` });
  const settings = settingsStorage.get();
  const roleLabel = selected ? employeeRoleLabel(selected.role, selected.customRole) : "";
  const slipText = selected && sheet ? payslipText({ brand: getStoreBrand().name, employee: selected.name, role: roleLabel, sheet, currency }) : "";

  if (ledger.isLoading) return <p>Loading salary record…</p>;
  if (ledger.error) return <div role="alert" className="space-y-2"><p>The salary record could not be read. Your existing records have not been changed.</p><Button onClick={() => void ledger.refetch()}>Try again</Button></div>;

  const monthPicker = <div className="space-y-1"><Label htmlFor="salary-month">Salary month</Label><Input id="salary-month" type="month" className="w-44" value={month} onChange={e => setParam("month", e.target.value)} /></div>;

  if (!selected || !sheet) return <div className="space-y-4">
    <div className="flex flex-wrap items-end gap-3">
      {monthPicker}
      <div className="space-y-1"><Label htmlFor="salary-search">Search</Label><Input id="salary-search" className="w-56" placeholder="Name or role…" value={search} onChange={e => setParam("q", e.target.value)} /></div>
      <div className="space-y-1"><Label htmlFor="salary-status">Status</Label>
        <Select value={statusFilter} onValueChange={v => setParam("pay", v === "all" ? "" : v)}>
          <SelectTrigger id="salary-status" className="w-40" aria-label="Salary status"><SelectValue /></SelectTrigger>
          <SelectContent>{["all", "Unpaid", "Partial", "Paid", "Not set"].map(s => <SelectItem key={s} value={s}>{s === "all" ? "All" : s}</SelectItem>)}</SelectContent>
        </Select>
      </div>
    </div>
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {[["Total payroll", totals.payroll, "payroll-total"], ["Advances given", totals.advances, "payroll-advances"], ["Salary paid", totals.paid, "payroll-paid"], ["Remaining to pay", totals.remaining, "payroll-remaining"]].map(([label, value, id]) =>
        <Card key={id as string} className="p-4"><p className="text-sm text-muted-foreground">{label}</p><p className="break-words text-lg font-semibold sm:text-xl" data-testid={id as string}>{money(value as number)}</p></Card>)}
    </div>
    <p className="text-sm text-muted-foreground">{salaryMonthLabel(month)} · Total payroll is base plus overtime and bonus, less deductions.</p>
    <div className="overflow-x-auto rounded-md border">
      <Table>
        <TableHeader><TableRow>{["Employee", "Base", "Extra", "Advances", "Deductions", "Net payable", "Paid", "Remaining", "Status", ""].map(h => <TableHead key={h} className="whitespace-nowrap">{h}</TableHead>)}</TableRow></TableHeader>
        <TableBody>
          {visible.length === 0 && <TableRow><TableCell colSpan={10} className="text-center text-muted-foreground">{employees.length === 0 ? "Add an employee first, then their salary appears here." : "No employees match."}</TableCell></TableRow>}
          {visible.map(({ employee, sheet: s }) => <TableRow key={employee.id}>
            <TableCell><p className="font-medium">{employee.name}</p><p className="text-xs text-muted-foreground">{employeeRoleLabel(employee.role, employee.customRole)} · {payTypeInfo(employee.payType).label}</p></TableCell>
            <TableCell className="whitespace-nowrap">{money(s.base)}</TableCell>
            <TableCell className="whitespace-nowrap">{money(roundMoney(s.overtime + s.bonus))}</TableCell>
            <TableCell className="whitespace-nowrap">{money(roundMoney(s.advances + s.broughtForward))}</TableCell>
            <TableCell className="whitespace-nowrap">{money(s.deductions)}</TableCell>
            <TableCell className="whitespace-nowrap">{money(s.net)}</TableCell>
            <TableCell className="whitespace-nowrap">{money(s.paid)}</TableCell>
            <TableCell className="whitespace-nowrap font-medium">{money(s.remaining)}</TableCell>
            <TableCell><Badge variant={STATUS_VARIANT[s.status]}>{s.status === "Not set" ? "Work not entered" : s.status}</Badge></TableCell>
            <TableCell className="text-right"><Button size="sm" variant="outline" aria-label={`Open salary record for ${employee.name}`} onClick={() => setParam("employee", employee.id)}>Open</Button></TableCell>
          </TableRow>)}
        </TableBody>
      </Table>
    </div>
  </div>;

  const lines: [string, string, string?][] = [
    ["Base salary", money(sheet.base)],
    ["Overtime", `+ ${money(sheet.overtime)}`], ["Bonus / Commission", `+ ${money(sheet.bonus)}`],
    ["Advances", `− ${money(sheet.advances)}`], ["Deductions", `− ${money(sheet.deductions)}`],
    ...(sheet.broughtForward > 0 ? [["Brought forward", `− ${money(sheet.broughtForward)}`] as [string, string]] : []),
    ["Net payable", money(sheet.net), "salary-net"], ["Paid", money(sheet.paid), "salary-paid"],
    sheet.carriedForward > 0 ? ["Carried to next month", money(sheet.carriedForward), "salary-carried"] : ["Remaining", money(sheet.remaining), "salary-remaining"],
  ];

  return <div className="space-y-4">
    <Button variant="ghost" onClick={() => setParam("employee", "")}><ArrowLeft className="mr-2 h-4 w-4" />All employees</Button>
    <Card className="space-y-4 p-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold">{selected.name}</h2>
          <p className="text-sm text-muted-foreground">{roleLabel} · {pay.label}{selected.salary ? ` · ${money(selected.salary)} per ${pay.unit}` : " · rate not set"}{selected.payDay ? ` · pay day ${selected.payDay}` : ""}</p>
        </div>
        <div className="flex flex-wrap items-end gap-3">{monthPicker}<Badge data-testid="salary-status" variant={STATUS_VARIANT[sheet.status]}>{sheet.status === "Not set" ? "Work not entered" : sheet.status}</Badge></div>
      </div>
      {!sheet.baseRecorded && sheet.base === 0 && <p className="text-sm text-muted-foreground">{pay.value === "monthly" ? "No salary is set for this month. Use Set base salary, or add the monthly salary on the employee." : `Enter the ${pay.unit}s worked with Set base salary before paying.`}</p>}
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {lines.map(([label, value, id]) => <div key={label} className="rounded-md border p-3"><dt className="text-xs text-muted-foreground">{label}</dt><dd className="font-semibold" data-testid={id}>{value}</dd></div>)}
      </dl>
      <div className="flex flex-wrap gap-2">
        <Button disabled={sheet.remaining <= 0} onClick={() => openForm("payment")}>Pay Salary</Button>
        <Button variant="secondary" onClick={() => openForm("advance")}>Give Advance</Button>
        <Button variant="outline" onClick={() => openForm("base")}>Set base salary</Button>
        <Button variant="outline" onClick={() => openForm("overtime")}>Overtime</Button>
        <Button variant="outline" onClick={() => openForm("bonus")}>Bonus / Commission</Button>
        <Button variant="outline" onClick={() => openForm("deduction")}>Deduction</Button>
      </div>
    </Card>

    <Card className="space-y-3 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="font-semibold">Payslip · {salaryMonthLabel(month)}</h3>
        <div className="flex flex-wrap items-center gap-2">
          <Select value={paper} onValueChange={setPaper}><SelectTrigger className="w-28" aria-label="Payslip paper size"><SelectValue /></SelectTrigger><SelectContent>{["58mm", "80mm", "A4"].map(p => <SelectItem key={p} value={p}>{p}</SelectItem>)}</SelectContent></Select>
          <Button variant="outline" onClick={() => print()}><Printer className="mr-2 h-4 w-4" />Print payslip</Button>
          <ShareActions title={`payslip ${selected.name}`} text={slipText} phone={selected.phone} currency={currency} />
        </div>
      </div>
    </Card>

    <div className="overflow-x-auto rounded-md border">
      <Table>
        <TableHeader><TableRow>{["Date", "Entry", "Amount", "Details", ""].map(h => <TableHead key={h}>{h}</TableHead>)}</TableRow></TableHeader>
        <TableBody>
          {monthEntries.length === 0 && <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground">No entries for {salaryMonthLabel(month)} yet.</TableCell></TableRow>}
          {monthEntries.map(e => <TableRow key={e.id}>
            <TableCell className="whitespace-nowrap">{dateText(e.date)}</TableCell>
            <TableCell>{SALARY_ENTRY_LABEL[e.type]} {isReversed(e.id) && <Badge variant="secondary">Reversed</Badge>}</TableCell>
            <TableCell className="whitespace-nowrap">{money(e.amount)}</TableCell>
            <TableCell className="text-sm text-muted-foreground">{[e.units && e.rate ? `${e.units} × ${money(e.rate)}` : "", e.method ? paymentMethodLabel(e.method) : "", e.reference, e.note].filter(Boolean).join(" · ") || "—"}</TableCell>
            <TableCell className="text-right">{e.type !== "reversal" && !isReversed(e.id) && <Button size="sm" variant="ghost" aria-label={`Reverse ${SALARY_ENTRY_LABEL[e.type]} ${e.amount}`} onClick={() => openForm("reversal", e)}>Reverse</Button>}</TableCell>
          </TableRow>)}
        </TableBody>
      </Table>
    </div>

    <div style={{ display: "none" }}>
      <div ref={printRef} style={{ color: "black", background: "white", fontFamily: "Arial, sans-serif", fontSize: paper === "A4" ? 12 : 10, width: paper === "A4" ? "190mm" : paper === "58mm" ? "48mm" : "70mm", padding: "2mm" }}>
        <h2 style={{ margin: 0 }}>{getStoreBrand().name}</h2>
        <p style={{ margin: 0 }}>{settings.businessAddress}</p>
        <h3>Payslip – {salaryMonthLabel(month)}</h3>
        <p>{selected.name} · {roleLabel}</p>
        {lines.map(([label, value]) => <p key={label} style={{ display: "flex", justifyContent: "space-between", margin: "2px 0", borderBottom: "1px dotted #999" }}><span>{label}</span><strong>{value}</strong></p>)}
        <p>Status: {sheet.status}</p>
        {activeSalaryEntries(monthEntries).filter(isSalaryPayout).map(e => <p key={e.id} style={{ margin: "2px 0" }}>{dateText(e.date)} · {SALARY_ENTRY_LABEL[e.type]} · {money(e.amount)} · {paymentMethodLabel(e.method)}</p>)}
        <p style={{ marginTop: "8mm" }}>Employee signature: ______________</p>
        <p>Paid by: ______________</p>
      </div>
    </div>

    <Dialog open={!!form} onOpenChange={open => { if (!open && !post.isPending) setForm(undefined); }}>
      <DialogContent className="max-h-[90svh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{form ? FORM_TITLE[form.type] : ""}</DialogTitle>
          <DialogDescription>{selected.name} · {salaryMonthLabel(month)}. Entries are permanent; a mistake is corrected with a reversal.</DialogDescription>
        </DialogHeader>
        <form className="space-y-3" onSubmit={e => { e.preventDefault(); if (!post.isPending) { setError(""); post.mutate(); } }}>
          {byUnits ? <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1"><Label htmlFor="salary-units">{pay.unit.charAt(0).toUpperCase() + pay.unit.slice(1)}s worked</Label><Input id="salary-units" type="number" min="0.01" step="0.01" value={units} onChange={e => setUnits(e.target.value)} required /></div>
            <div className="space-y-1"><Label htmlFor="salary-rate">{pay.rateLabel}</Label><Input id="salary-rate" type="number" min="0.01" step="0.01" value={rate} onChange={e => setRate(e.target.value)} required /></div>
            <p className="col-span-2 text-sm" data-testid="salary-computed-base">Base for {salaryMonthLabel(month)}: <strong>{money(Number.isFinite(computedBase) ? computedBase : 0)}</strong></p>
          </div> : <div className="space-y-1">
            <Label htmlFor="salary-amount">Amount ({currency})</Label>
            <Input id="salary-amount" type="number" min="0.01" step="0.01" readOnly={form?.type === "reversal"} value={amount} onChange={e => setAmount(e.target.value)} required />
            {form?.type === "payment" && <p className="text-xs text-muted-foreground">Remaining for this month: {money(sheet.remaining)}. A smaller amount is saved as a part payment.</p>}
            {form?.type === "advance" && <p className="text-xs text-muted-foreground">Taken off {salaryMonthLabel(month)}'s salary.</p>}
          </div>}
          {(form?.type === "payment" || form?.type === "advance") && <>
            <div className="space-y-1"><Label htmlFor="salary-method">Paid by</Label><PaymentMethodSelect id="salary-method" value={method} onChange={setMethod} /></div>
            <div className="space-y-1"><Label htmlFor="salary-reference">Reference (optional)</Label><Input id="salary-reference" value={reference} maxLength={60} onChange={e => setReference(e.target.value)} placeholder="Transaction or cheque number" /></div>
          </>}
          <div className="space-y-1"><Label htmlFor="salary-date">Date</Label><Input id="salary-date" type="date" max={localToday()} value={date} onChange={e => setDate(e.target.value)} required /></div>
          <div className="space-y-1"><Label htmlFor="salary-note">{form?.type === "reversal" ? "Reason for reversal" : "Note (optional)"}</Label><Textarea id="salary-note" rows={2} maxLength={200} value={note} onChange={e => setNote(e.target.value)} required={form?.type === "reversal"} /></div>
          {(form?.type === "payment" || form?.type === "advance") && <p className="text-xs text-muted-foreground">This amount is also added to Expenses under Salaries.</p>}
          {form?.type === "reversal" && form.target && isSalaryPayout(form.target) && <p className="text-xs text-muted-foreground">Its Salaries expense will be removed as well.</p>}
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setForm(undefined)} disabled={post.isPending}>Cancel</Button>
            <Button type="submit" disabled={post.isPending}>{post.isPending ? "Saving…" : "Save"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  </div>;
}
