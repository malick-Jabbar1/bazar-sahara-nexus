import { format } from "date-fns";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

interface AuditEntry {
  created_at: string;
  performer_name?: string;
  performed_by: string;
  action: string;
  target_name?: string;
  details: Record<string, any>;
}

export const exportAuditLogPDF = (entries: AuditEntry[]) => {
  // Build an HTML document and print it as PDF
  const rows = entries.map(e => `
    <tr>
      <td>${format(new Date(e.created_at), "MMM dd, yyyy HH:mm")}</td>
      <td>${e.performer_name || e.performed_by}</td>
      <td>${e.action.replace(/_/g, " ")}</td>
      <td>${e.target_name || "—"}</td>
      <td>${formatDetails(e.action, e.details)}</td>
    </tr>
  `).join("");

  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <title>Audit Log Report</title>
      <style>
        body { font-family: Arial, sans-serif; padding: 20px; font-size: 12px; }
        h1 { font-size: 20px; margin-bottom: 4px; }
        .subtitle { color: #666; margin-bottom: 16px; font-size: 12px; }
        table { width: 100%; border-collapse: collapse; }
        th, td { border: 1px solid #ddd; padding: 6px 8px; text-align: left; }
        th { background: #f5f5f5; font-weight: 600; }
        tr:nth-child(even) { background: #fafafa; }
      </style>
    </head>
    <body>
      <h1>Audit Log Report</h1>
      <p class="subtitle">Generated on ${format(new Date(), "MMMM dd, yyyy 'at' HH:mm")} — ${entries.length} entries</p>
      <table>
        <thead>
          <tr>
            <th>Date</th>
            <th>Performed By</th>
            <th>Action</th>
            <th>Target</th>
            <th>Details</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    </body>
    </html>
  `;

  const printWindow = window.open("", "_blank");
  if (!printWindow) return false;
  printWindow.document.write(html);
  printWindow.document.close();
  printWindow.focus();
  setTimeout(() => printWindow.print(), 500);
  return true;
};

/**
 * Direct PDF download (no print dialog) using jsPDF + autoTable.
 * `scopeLabel` is shown in the subtitle, e.g. "Filtered view" or "Page 2 of 5".
 */
export const downloadAuditLogPDF = (entries: AuditEntry[], scopeLabel = "All filtered entries") => {
  try {
    const doc = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });
    doc.setFontSize(16);
    doc.text("Audit Log Report", 40, 40);
    doc.setFontSize(10);
    doc.setTextColor(120);
    doc.text(
      `Generated ${format(new Date(), "MMM dd, yyyy HH:mm")} · ${scopeLabel} · ${entries.length} entries`,
      40, 58,
    );
    doc.setTextColor(0);

    autoTable(doc, {
      startY: 75,
      head: [["Date", "Performed By", "Action", "Target", "Details"]],
      body: entries.map(e => [
        format(new Date(e.created_at), "MMM dd, yyyy HH:mm"),
        e.performer_name || e.performed_by,
        e.action.replace(/_/g, " "),
        e.target_name || "—",
        formatDetails(e.action, e.details),
      ]),
      styles: { fontSize: 8, cellPadding: 4, overflow: "linebreak" },
      headStyles: { fillColor: [30, 41, 59], textColor: 255 },
      alternateRowStyles: { fillColor: [248, 250, 252] },
      columnStyles: {
        0: { cellWidth: 95 },
        1: { cellWidth: 120 },
        2: { cellWidth: 90 },
        3: { cellWidth: 110 },
        4: { cellWidth: "auto" },
      },
      margin: { left: 40, right: 40 },
    });

    doc.save(`audit_log_${format(new Date(), "yyyy-MM-dd_HHmmss")}.pdf`);
    return true;
  } catch (err) {
    console.error("PDF download failed:", err);
    return false;
  }
};

function formatDetails(action: string, details: Record<string, any>): string {
  if (!details) return "—";
  switch (action) {
    case "role_change":
      return `${(details.old_role || "none").replace(/_/g, " ")} → ${(details.new_role || "").replace(/_/g, " ")}`;
    case "sign_in":
      return details.email || "—";
    case "profile_update":
      return `Name: ${details.display_name || "—"}`;
    case "sale_created":
      return `Order ${details.order_number || "—"} — $${details.total?.toFixed(2) || "0"} (${details.items_count || 0} items)`;
    case "product_created":
    case "product_updated":
      return `${details.product_name || "—"} (SKU: ${details.sku || "—"})`;
    case "product_deleted":
      return `${details.product_name || "—"}`;
    case "customer_created":
    case "customer_updated":
      return `${details.customer_name || "—"} (${details.email || "—"})`;
    case "customer_deleted":
      return `${details.customer_name || "—"}`;
    case "stock_adjustment":
      return `${details.product_name || "—"}: ${details.type || ""} ${details.quantity || 0} (${details.reason || ""})`;
    default:
      return JSON.stringify(details);
  }
}
