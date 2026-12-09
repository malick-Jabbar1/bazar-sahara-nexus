import { useRef } from "react";
import { useReactToPrint } from "react-to-print";
import { Button } from "@/components/ui/button";
import { Printer } from "lucide-react";
import { Expense } from "@/types";
import { settingsStorage } from "@/lib/storage";
import { format } from "date-fns";

interface PrintExpenseProps {
  expense: Expense;
}

function ExpensePrintView({ expense }: { expense: Expense }) {
  const settings = settingsStorage.get();
  const currency = settings.currency || "PKR";
  const statusColor = expense.status === "paid" ? "#16a34a" : expense.status === "approved" ? "#4f46e5" : "#f59e0b";

  return (
    <div style={{ fontFamily: "Arial, sans-serif", padding: "32px", maxWidth: "600px", margin: "0 auto", color: "#1a1a1a" }}>
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "32px", borderBottom: "2px solid #e5e7eb", paddingBottom: "20px" }}>
        <div>
          <h1 style={{ fontSize: "26px", fontWeight: "bold", margin: 0 }}>{settings.businessName || "MJ Traders"}</h1>
          <p style={{ fontStyle: "italic", fontSize: "13px", margin: "2px 0 0" }}>Quality Products, Better Life</p>
          <p>Powered by Pioneer Digital Solutions</p>
          {settings.businessAddress && <p style={{ margin: "4px 0", color: "#6b7280", fontSize: "13px" }}>{settings.businessAddress}</p>}
        </div>
        <div style={{ textAlign: "right" }}>
          <p style={{ fontSize: "20px", fontWeight: "bold", color: "#4f46e5", margin: 0 }}>EXPENSE</p>
          <p style={{ fontSize: "16px", fontWeight: "600", margin: "4px 0" }}>{expense.expenseNumber}</p>
          <span style={{ background: statusColor, color: "white", padding: "2px 10px", borderRadius: "4px", fontSize: "12px", textTransform: "capitalize" }}>
            {expense.status}
          </span>
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", marginBottom: "24px" }}>
        {[
          ["Date", format(new Date(expense.date), "dd/MM/yyyy")],
          ["Category", expense.category.charAt(0).toUpperCase() + expense.category.slice(1)],
          ["Payment Method", expense.paymentMethod],
          ["Supplier", expense.supplierName || "—"],
        ].map(([label, val]) => (
          <div key={label} style={{ padding: "12px", background: "#f9fafb", borderRadius: "6px" }}>
            <p style={{ fontSize: "11px", color: "#6b7280", marginBottom: "4px", textTransform: "uppercase", fontWeight: "600" }}>{label}</p>
            <p style={{ fontWeight: "600", margin: 0 }}>{val}</p>
          </div>
        ))}
      </div>

      <div style={{ padding: "12px", background: "#f9fafb", borderRadius: "6px", marginBottom: "16px" }}>
        <p style={{ fontSize: "11px", color: "#6b7280", marginBottom: "4px", textTransform: "uppercase", fontWeight: "600" }}>Description</p>
        <p style={{ margin: 0 }}>{expense.description}</p>
      </div>

      {expense.notes && (
        <div style={{ padding: "12px", background: "#f9fafb", borderRadius: "6px", marginBottom: "16px" }}>
          <p style={{ fontSize: "11px", color: "#6b7280", marginBottom: "4px", textTransform: "uppercase", fontWeight: "600" }}>Notes</p>
          <p style={{ margin: 0 }}>{expense.notes}</p>
        </div>
      )}

      <div style={{ display: "flex", justifyContent: "flex-end" }}>
        <div style={{ width: "220px", background: "#eff6ff", borderRadius: "8px", padding: "16px", border: "1px solid #bfdbfe" }}>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: "20px", fontWeight: "bold" }}>
            <span>Amount:</span>
            <span style={{ color: "#1d4ed8" }}>{currency} {expense.amount.toLocaleString()}</span>
          </div>
        </div>
      </div>

      <div style={{ marginTop: "40px", borderTop: "1px solid #e5e7eb", paddingTop: "12px", textAlign: "center", color: "#9ca3af", fontSize: "12px" }}>
        <p>Powered by Pioneer Digital Solutions</p>
      </div>
    </div>
  );
}

export function PrintExpenseButton({ expense }: PrintExpenseProps) {
  const printRef = useRef<HTMLDivElement>(null);

  const handlePrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: `Expense-${expense.expenseNumber}`,
  });

  return (
    <>
      <Button variant="outline" size="sm" onClick={() => handlePrint()} className="gap-1">
        <Printer className="h-3.5 w-3.5" />
        Print
      </Button>
      <div style={{ display: "none" }}>
        <div ref={printRef}>
          <ExpensePrintView expense={expense} />
        </div>
      </div>
    </>
  );
}
