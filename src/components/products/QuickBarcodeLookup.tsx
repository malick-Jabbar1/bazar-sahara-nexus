import { resolveBarcode } from "@/lib/barcodeLabels";
import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScanLine, Package, DollarSign, Warehouse } from "lucide-react";
import { BarcodeScanner } from "@/components/barcode/BarcodeScanner";
import { Product } from "@/types";
import { productStorage } from "@/lib/storage";
import { useToast } from "@/hooks/use-toast";

export function QuickBarcodeLookup() {
  const { toast } = useToast();
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [scannedProduct, setScannedProduct] = useState<Product | null>(null);

  const handleBarcodeScanned = (barcode: string) => {
    const product = resolveBarcode(barcode, productStorage.getAll())?.product;
    
    if (product) {
      setScannedProduct(product);
      toast({
        title: "Product Found",
        description: `${product.name} - ${product.sku}`,
      });
    } else {
      setScannedProduct(null);
      toast({
        title: "Product Not Found",
        description: `No product found with barcode: ${barcode}`,
        variant: "destructive",
      });
    }
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
    }).format(amount);
  };

  return (
    <>
      <Card className="animate-fade-in bg-card/80 backdrop-blur-sm border-border/50">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ScanLine className="h-5 w-5" />
            Quick Barcode Lookup
          </CardTitle>
          <CardDescription>
            Scan a product barcode to view details instantly
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Button 
            onClick={() => setIsScannerOpen(true)} 
            size="lg" 
            className="w-full gap-2 bg-gradient-primary shadow-glow"
          >
            <ScanLine className="h-5 w-5" />
            Scan Product Barcode
          </Button>

          {scannedProduct && (
            <div className="border rounded-lg p-4 space-y-3 bg-muted/30">
              <div className="flex items-start justify-between">
                <div className="space-y-1">
                  <h3 className="font-semibold text-lg">{scannedProduct.name}</h3>
                  <p className="text-sm text-muted-foreground">{scannedProduct.description}</p>
                </div>
                <Badge variant={scannedProduct.isActive ? "default" : "secondary"}>
                  {scannedProduct.isActive ? "Active" : "Inactive"}
                </Badge>
              </div>

              <div className="grid grid-cols-2 gap-4 pt-2">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Package className="h-4 w-4" />
                    <span>SKU</span>
                  </div>
                  <p className="font-mono font-medium">{scannedProduct.sku}</p>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Package className="h-4 w-4" />
                    <span>Barcode</span>
                  </div>
                  <p className="font-mono font-medium">{scannedProduct.barcode || "N/A"}</p>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <DollarSign className="h-4 w-4" />
                    <span>Price</span>
                  </div>
                  <p className="font-semibold text-lg">{formatCurrency(scannedProduct.price)}</p>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Warehouse className="h-4 w-4" />
                    <span>Stock</span>
                  </div>
                  <p className="font-semibold text-lg">
                    {scannedProduct.stock} {scannedProduct.unit}
                    {scannedProduct.stock <= scannedProduct.minStock && (
                      <Badge variant="destructive" className="ml-2 text-xs">Low</Badge>
                    )}
                  </p>
                </div>
              </div>

              <div className="pt-2">
                <Badge variant="outline" className="text-xs">
                  {scannedProduct.category}
                </Badge>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <BarcodeScanner
        open={isScannerOpen}
        onOpenChange={setIsScannerOpen}
        onScan={handleBarcodeScanned}
      />
    </>
  );
}
