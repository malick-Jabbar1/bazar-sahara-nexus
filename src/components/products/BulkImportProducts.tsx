import { useState, useRef } from "react";
import Papa from "papaparse";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Upload, Download, FileSpreadsheet, CheckCircle2, AlertCircle, X } from "lucide-react";
import { Product } from "@/types";
import { productStorage } from "@/lib/storage";
import { useToast } from "@/hooks/use-toast";
import { logAuditEvent } from "@/lib/auditLog";

interface BulkImportProductsProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onImported: () => void;
}

interface ParsedRow {
  name: string;
  category: string;
  sku: string;
  price: number;
  cost: number;
  stock: number;
  minStock: number;
  unit: string;
  description?: string;
  barcode?: string;
  isActive: boolean;
  _errors: string[];
}

const REQUIRED = ["name", "category", "sku", "price", "cost", "stock"];
const VALID_UNITS = ["piece", "kg", "liter", "meter", "box", "service"];

export function BulkImportProducts({ open, onOpenChange, onImported }: BulkImportProductsProps) {
  const [parsed, setParsed] = useState<ParsedRow[]>([]);
  const [fileName, setFileName] = useState<string>("");
  const [importing, setImporting] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  const reset = () => {
    setParsed([]);
    setFileName("");
    if (inputRef.current) inputRef.current.value = "";
  };

  const handleClose = (next: boolean) => {
    if (!next) reset();
    onOpenChange(next);
  };

  const downloadTemplate = () => {
    const csv = Papa.unparse([
      {
        name: "Sample T-Shirt",
        category: "Garments",
        sku: "GAR-MEN-001",
        price: 25.99,
        cost: 12.50,
        stock: 100,
        minStock: 10,
        unit: "piece",
        description: "Cotton t-shirt",
        barcode: "1234567890",
        isActive: true,
      },
    ]);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "products_template.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);

    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        const rows: ParsedRow[] = (results.data as Record<string, string>[]).map((row) => {
          const errors: string[] = [];
          REQUIRED.forEach((f) => {
            if (!row[f] || String(row[f]).trim() === "") errors.push(`Missing ${f}`);
          });

          const price = parseFloat(row.price);
          const cost = parseFloat(row.cost);
          const stock = parseInt(row.stock);
          const minStock = parseInt(row.minStock || "0");
          const unit = (row.unit || "piece").toLowerCase().trim();

          if (row.price && isNaN(price)) errors.push("Invalid price");
          if (row.cost && isNaN(cost)) errors.push("Invalid cost");
          if (row.stock && isNaN(stock)) errors.push("Invalid stock");
          if (!VALID_UNITS.includes(unit)) errors.push(`Invalid unit (use: ${VALID_UNITS.join(", ")})`);

          return {
            name: (row.name || "").trim(),
            category: (row.category || "").trim(),
            sku: (row.sku || "").trim(),
            price: price || 0,
            cost: cost || 0,
            stock: stock || 0,
            minStock: minStock || 0,
            unit,
            description: row.description?.trim() || undefined,
            barcode: row.barcode?.trim() || undefined,
            isActive: row.isActive ? String(row.isActive).toLowerCase() !== "false" : true,
            _errors: errors,
          };
        });
        setParsed(rows);
      },
      error: (err) => {
        toast({ title: "Parse error", description: err.message, variant: "destructive" });
      },
    });
  };

  const validRows = parsed.filter((r) => r._errors.length === 0);
  const errorRows = parsed.filter((r) => r._errors.length > 0);

  const handleImport = async () => {
    if (validRows.length === 0) return;
    setImporting(true);
    try {
      const existing = productStorage.getAll();
      const existingSkus = new Set(existing.map((p) => p.sku.toLowerCase()));
      let imported = 0;
      let skipped = 0;

      for (const row of validRows) {
        if (existingSkus.has(row.sku.toLowerCase())) {
          skipped++;
          continue;
        }
        const product = productStorage.add({
          name: row.name,
          category: row.category,
          sku: row.sku,
          price: row.price,
          cost: row.cost,
          stock: row.stock,
          minStock: row.minStock,
          unit: row.unit as Product["unit"],
          description: row.description,
          barcode: row.barcode,
          isActive: row.isActive,
        });
        existingSkus.add(row.sku.toLowerCase());
        imported++;

        await logAuditEvent("product_created", {
          product_name: product.name,
          sku: product.sku,
          source: "bulk_import",
        });
      }

      toast({
        title: "Import complete",
        description: `Imported ${imported} products${skipped > 0 ? `, skipped ${skipped} duplicate SKU(s)` : ""}.`,
      });
      onImported();
      handleClose(false);
    } catch (err: any) {
      toast({ title: "Import failed", description: err.message, variant: "destructive" });
    } finally {
      setImporting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Upload className="h-5 w-5" />
            Bulk Import Products from CSV
          </DialogTitle>
          <DialogDescription>
            Upload a CSV file to import many products at once. Download the template to see the expected format.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={downloadTemplate} className="gap-2">
              <Download className="h-4 w-4" />
              Download Template
            </Button>
            <input
              ref={inputRef}
              type="file"
              accept=".csv"
              onChange={handleFile}
              className="hidden"
              id="bulk-import-file"
            />
            <Button asChild className="gap-2">
              <label htmlFor="bulk-import-file" className="cursor-pointer">
                <FileSpreadsheet className="h-4 w-4" />
                Choose CSV File
              </label>
            </Button>
            {fileName && (
              <div className="flex items-center gap-2 text-sm text-muted-foreground ml-2">
                <span>{fileName}</span>
                <button onClick={reset} className="hover:text-destructive">
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>

          <Alert>
            <AlertDescription className="text-xs">
              <strong>Required columns:</strong> name, category, sku, price, cost, stock.{" "}
              <strong>Optional:</strong> minStock, unit (piece/kg/liter/meter/box/service), description, barcode, isActive.
              Duplicate SKUs will be skipped.
            </AlertDescription>
          </Alert>

          {parsed.length > 0 && (
            <>
              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-lg border p-3 bg-muted/30">
                  <p className="text-xs text-muted-foreground">Total Rows</p>
                  <p className="text-2xl font-bold">{parsed.length}</p>
                </div>
                <div className="rounded-lg border p-3 bg-success/10 border-success/30">
                  <p className="text-xs text-success flex items-center gap-1">
                    <CheckCircle2 className="h-3 w-3" /> Valid
                  </p>
                  <p className="text-2xl font-bold text-success">{validRows.length}</p>
                </div>
                <div className="rounded-lg border p-3 bg-destructive/10 border-destructive/30">
                  <p className="text-xs text-destructive flex items-center gap-1">
                    <AlertCircle className="h-3 w-3" /> Errors
                  </p>
                  <p className="text-2xl font-bold text-destructive">{errorRows.length}</p>
                </div>
              </div>

              <div className="rounded-lg border max-h-72 overflow-y-auto">
                <table className="w-full text-sm">
                  <thead className="bg-muted/50 sticky top-0">
                    <tr>
                      <th className="text-left p-2">Status</th>
                      <th className="text-left p-2">Name</th>
                      <th className="text-left p-2">SKU</th>
                      <th className="text-left p-2">Price</th>
                      <th className="text-left p-2">Stock</th>
                      <th className="text-left p-2">Issues</th>
                    </tr>
                  </thead>
                  <tbody>
                    {parsed.slice(0, 100).map((row, i) => (
                      <tr key={i} className="border-t">
                        <td className="p-2">
                          {row._errors.length === 0 ? (
                            <CheckCircle2 className="h-4 w-4 text-success" />
                          ) : (
                            <AlertCircle className="h-4 w-4 text-destructive" />
                          )}
                        </td>
                        <td className="p-2">{row.name || "—"}</td>
                        <td className="p-2 font-mono text-xs">{row.sku || "—"}</td>
                        <td className="p-2">{row.price}</td>
                        <td className="p-2">{row.stock}</td>
                        <td className="p-2 text-xs text-destructive">
                          {row._errors.join(", ")}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {parsed.length > 100 && (
                  <p className="text-xs text-muted-foreground p-2 text-center">
                    Showing first 100 of {parsed.length} rows
                  </p>
                )}
              </div>
            </>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => handleClose(false)}>Cancel</Button>
          <Button onClick={handleImport} disabled={validRows.length === 0 || importing} className="gap-2">
            <Upload className="h-4 w-4" />
            {importing ? "Importing..." : `Import ${validRows.length} Products`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
