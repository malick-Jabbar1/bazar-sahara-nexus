import { useState, useRef, useMemo } from "react";
import { useBusinessType } from "@/hooks/useStore";
import { businessLabel, businessUnits, isProductUnit, unitProblem } from "@/lib/businessTypes";
import Papa from "papaparse";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { Upload, Download, FileSpreadsheet, CheckCircle2, AlertCircle, X, RotateCcw } from "lucide-react";
import { Product } from "@/types";
import { productStorage } from "@/lib/storage";
import { useToast } from "@/hooks/use-toast";
import { logAuditEvent } from "@/lib/auditLog";

type ImportMode = "import" | "restore";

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
  translations?: Product["translations"];
  packSize?: number;
  _errors: string[];
}

const REQUIRED = ["name", "category", "sku", "price", "cost", "stock"];

export function BulkImportProducts({ open, onOpenChange, onImported }: BulkImportProductsProps) {
  const business = useBusinessType();
  const VALID_UNITS: string[] = businessUnits(business);
  const [parsed, setParsed] = useState<ParsedRow[]>([]);
  const [fileName, setFileName] = useState<string>("");
  const [importing, setImporting] = useState(false);
  const [mode, setMode] = useState<ImportMode>("import");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  const reset = () => {
    setParsed([]);
    setFileName("");
    if (inputRef.current) inputRef.current.value = "";
  };

  const handleClose = (next: boolean) => {
    if (!next) {
      reset();
      setMode("import");
    }
    onOpenChange(next);
  };

  const downloadTemplate = () => {
    const csv = Papa.unparse({
      fields: ["name", "category", "sku", "price", "cost", "stock", "minStock", "unit", "description", "barcode", "isActive", "name_ur", "name_ar", "name_fa", "pack_size"],
      data: [],
    });
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "karyana_products_template.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);

    const savedUnits = new Map(productStorage.getAll().map((p) => [String(p.sku ?? "").trim().toLowerCase(), p.unit]));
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
          const stock = Number(row.stock);
          const minStock = Number(row.minStock || "0");
          const unit = (row.unit || "piece").toLowerCase().trim();

          if (row.price && isNaN(price)) errors.push("Invalid price");
          if (row.cost && isNaN(cost)) errors.push("Invalid cost");
          if (row.stock && (!Number.isFinite(stock) || stock < 0)) errors.push("Stock must be a non-negative number");
          if (row.minStock && (!Number.isFinite(minStock) || minStock < 0)) errors.push("Minimum stock must be a non-negative number");
          if (row.pack_size && !(Number(row.pack_size) >= 0)) errors.push("Pack size must be a non-negative number");
          // A product already on this device keeps its saved unit; a backup restore may bring back any known unit.
          const savedUnit = savedUnits.get(String(row.sku ?? "").trim().toLowerCase());
          const unitError = mode === "restore" && !savedUnit && isProductUnit(unit) ? undefined : unitProblem(business, unit, savedUnit);
          if (unitError) errors.push(unitError);

          return {
            name: (row.name || "").trim(),
            category: (row.category || "").trim(),
            sku: (row.sku || "").trim(),
            price: price || 0,
            cost: cost || 0,
            stock: Number.isFinite(stock) ? stock : 0,
            minStock: Number.isFinite(minStock) ? minStock : 0,
            unit,
            description: row.description?.trim() || undefined,
            barcode: row.barcode?.trim() || undefined,
            isActive: row.isActive ? String(row.isActive).toLowerCase() !== "false" : true,
            translations: (row.name_ur || row.name_ar || row.name_fa) ? {
              ...(row.name_ur?.trim() ? { ur: row.name_ur.trim() } : {}),
              ...(row.name_ar?.trim() ? { ar: row.name_ar.trim() } : {}),
              ...(row.name_fa?.trim() ? { fa: row.name_fa.trim() } : {}),
            } : undefined,
            packSize: Number(row.pack_size) > 0 ? Number(row.pack_size) : undefined,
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

  // Preview counts: how many will be created vs updated vs skipped
  const preview = useMemo(() => {
    const existing = productStorage.getAll();
    const skuSet = new Set(existing.map((p) => p.sku.toLowerCase()));
    let willCreate = 0, willUpdate = 0, willSkip = 0;
    for (const row of validRows) {
      if (skuSet.has(row.sku.toLowerCase())) {
        if (mode === "restore") willUpdate++;
        else willSkip++;
      } else {
        willCreate++;
      }
    }
    return { willCreate, willUpdate, willSkip };
  }, [validRows, mode]);

  const handleStart = () => {
    if (validRows.length === 0) return;
    if (mode === "restore") {
      setConfirmOpen(true);
    } else {
      handleImport();
    }
  };

  const handleImport = async () => {
    if (validRows.length === 0) return;
    setConfirmOpen(false);
    setImporting(true);
    try {
      const existing = productStorage.getAll();
      const skuMap = new Map(existing.map((p) => [p.sku.toLowerCase(), p]));
      let created = 0;
      let updated = 0;
      let skipped = 0;

      for (const row of validRows) {
        const existingProduct = skuMap.get(row.sku.toLowerCase());
        const payload = {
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
          ...(row.translations ? { translations: row.translations } : {}),
          ...(row.packSize ? { packSize: row.packSize } : {}),
        };

        if (existingProduct) {
          if (mode === "restore") {
            const result = productStorage.update(existingProduct.id, payload);
            if (result) {
              updated++;
              await logAuditEvent("product_updated", {
                product_name: result.name,
                sku: result.sku,
                source: "bulk_restore",
              });
            }
          } else {
            skipped++;
          }
        } else {
          const product = productStorage.add(payload);
          skuMap.set(product.sku.toLowerCase(), product);
          created++;
          await logAuditEvent("product_created", {
            product_name: product.name,
            sku: product.sku,
            source: mode === "restore" ? "bulk_restore" : "bulk_import",
          });
        }
      }

      const parts: string[] = [];
      if (created) parts.push(`created ${created}`);
      if (updated) parts.push(`updated ${updated}`);
      if (skipped) parts.push(`skipped ${skipped} duplicate SKU(s)`);

      toast({
        title: mode === "restore" ? "Restore complete" : "Import complete",
        description: parts.join(", ") || "No changes applied.",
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
            {mode === "restore" ? <RotateCcw className="h-5 w-5" /> : <Upload className="h-5 w-5" />}
            {mode === "restore" ? "Restore Products from Backup" : "Bulk Import Products from CSV"}
          </DialogTitle>
          <DialogDescription>
            {mode === "restore"
              ? "Re-import a backup CSV. Existing products are updated by SKU; new SKUs are added."
              : "Upload a CSV file to import many products at once. Download the template to see the expected format."}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Mode selector */}
          <div className="rounded-lg border p-3 bg-muted/20">
            <p className="text-xs font-medium text-muted-foreground mb-2">Mode</p>
            <RadioGroup
              value={mode}
              onValueChange={(v) => { setMode(v as ImportMode); setParsed([]); setFileName(""); }}
              className="grid grid-cols-1 sm:grid-cols-2 gap-2"
            >
              <Label
                htmlFor="mode-import"
                className={`flex items-start gap-2 rounded-md border p-3 cursor-pointer transition-colors ${
                  mode === "import" ? "border-primary bg-primary/5" : "hover:bg-muted/40"
                }`}
              >
                <RadioGroupItem value="import" id="mode-import" className="mt-0.5" />
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2 text-sm font-semibold">
                    <Upload className="h-4 w-4" /> Import (skip duplicates)
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Add new products only. Existing SKUs are left unchanged.
                  </p>
                </div>
              </Label>
              <Label
                htmlFor="mode-restore"
                className={`flex items-start gap-2 rounded-md border p-3 cursor-pointer transition-colors ${
                  mode === "restore" ? "border-primary bg-primary/5" : "hover:bg-muted/40"
                }`}
              >
                <RadioGroupItem value="restore" id="mode-restore" className="mt-0.5" />
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2 text-sm font-semibold">
                    <RotateCcw className="h-4 w-4" /> Restore from backup
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Update existing products by SKU and add any missing ones.
                  </p>
                </div>
              </Label>
            </RadioGroup>
          </div>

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
              <strong>Optional:</strong> minStock, unit ({VALID_UNITS.join("/")} for {businessLabel(business)}), description, barcode, isActive, name_ur, name_ar, name_fa, pack_size.{" "}
              {mode === "restore"
                ? "Existing products with matching SKUs will be updated; new SKUs will be added."
                : "Duplicate SKUs will be skipped."}
            </AlertDescription>
          </Alert>

          {parsed.length > 0 && (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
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
                <div className="rounded-lg border p-3 bg-warning/10 border-warning/30">
                  <p className="text-xs text-warning flex items-center gap-1">
                    {mode === "restore" ? <RotateCcw className="h-3 w-3" /> : <X className="h-3 w-3" />}
                    {mode === "restore" ? "Will Update" : "Skipped (dup SKU)"}
                  </p>
                  <p className="text-2xl font-bold text-warning">
                    {mode === "restore" ? preview.willUpdate : preview.willSkip}
                  </p>
                </div>
                <div className="rounded-lg border p-3 bg-destructive/10 border-destructive/30">
                  <p className="text-xs text-destructive flex items-center gap-1">
                    <AlertCircle className="h-3 w-3" /> Errors
                  </p>
                  <p className="text-2xl font-bold text-destructive">{errorRows.length}</p>
                </div>
              </div>

              <Alert>
                <AlertDescription className="text-xs">
                  <strong>Summary:</strong> {parsed.length} total · {validRows.length} valid ·{" "}
                  <span className="text-success">{preview.willCreate} new</span> ·{" "}
                  {mode === "restore" ? (
                    <span className="text-warning">{preview.willUpdate} will be updated</span>
                  ) : (
                    <span className="text-warning">{preview.willSkip} skipped (duplicate SKU)</span>
                  )} · <span className="text-destructive">{errorRows.length} errors</span>
                </AlertDescription>
              </Alert>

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
          <Button onClick={handleStart} disabled={validRows.length === 0 || importing} className="gap-2">
            {mode === "restore" ? <RotateCcw className="h-4 w-4" /> : <Upload className="h-4 w-4" />}
            {importing
              ? (mode === "restore" ? "Restoring..." : "Importing...")
              : (mode === "restore"
                  ? `Restore ${validRows.length} Products`
                  : `Import ${validRows.length} Products`)}
          </Button>
        </DialogFooter>

        <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle className="flex items-center gap-2">
                <RotateCcw className="h-5 w-5" /> Confirm Restore from Backup
              </AlertDialogTitle>
              <AlertDialogDescription asChild>
                <div className="space-y-3">
                  <p>This will modify your product catalog. Please review:</p>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="rounded-lg border p-3 bg-success/10 border-success/30">
                      <p className="text-xs text-success">Will be created</p>
                      <p className="text-2xl font-bold text-success">{preview.willCreate}</p>
                      <p className="text-[11px] text-muted-foreground">new SKUs added</p>
                    </div>
                    <div className="rounded-lg border p-3 bg-warning/10 border-warning/30">
                      <p className="text-xs text-warning">Will be updated</p>
                      <p className="text-2xl font-bold text-warning">{preview.willUpdate}</p>
                      <p className="text-[11px] text-muted-foreground">existing SKUs overwritten</p>
                    </div>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Existing products will be overwritten with values from the CSV. This cannot be undone.
                  </p>
                </div>
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction onClick={handleImport}>
                Yes, restore {validRows.length} products
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </DialogContent>
    </Dialog>
  );
}
