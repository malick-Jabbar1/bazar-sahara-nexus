import { useState, useEffect, useCallback, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";  
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Plus, Search, Download, Upload, DatabaseBackup, ShoppingBasket, Mic } from "lucide-react";
import { Product, Supplier } from "@/types";
import { productStorage, supplierStorage } from "@/lib/storage";
import { ProductsTable } from "@/components/products/ProductsTable";
import { AddProductForm } from "@/components/products/AddProductForm";
import { QuickBarcodeLookup } from "@/components/products/QuickBarcodeLookup";
import { BulkImportProducts } from "@/components/products/BulkImportProducts";
import { BulkProductUpdates } from "@/components/products/BulkProductUpdates";
import { exportProducts, exportInventoryReport, exportProductsBackup } from "@/lib/export";
import { seedKaryanaProducts, seedUrduCatalog } from "@/lib/seedProducts";
import { syncManager } from "@/lib/syncManager";
import { logAuditEvent } from "@/lib/auditLog";
import { PricingMargins } from "@/components/products/PricingMargins";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { matchesProductSearch } from "@/lib/productLanguage";
import { useRealtimeSync } from "@/hooks/useRealtimeSync";
import { ProductLanguageSelect } from "@/components/products/ProductLanguageSelect";
import { StarterProductPicker } from "@/components/products/StarterProductPicker";
import { useBusinessType } from "@/hooks/useStore";
import { businessLabel } from "@/lib/businessTypes";

export default function Products() {
  const [products, setProducts] = useState<Product[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [startVoice, setStartVoice] = useState(false);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [isUpdateOpen, setIsUpdateOpen] = useState(false);
  const [isStarterOpen, setIsStarterOpen] = useState(false);
  const business = useBusinessType();
  const { toast } = useToast();

  const loadData = useCallback(() => {
    setProducts(productStorage.getAll());
    setSuppliers(supplierStorage.getAll());
  }, []);
  useRealtimeSync("products", loadData);

  useEffect(() => {
    loadData();
  }, []);

  const filteredProducts = useMemo(() => products.filter(product =>
    matchesProductSearch(product, searchTerm)
  ), [products, searchTerm]);

  const handleExport = () => {
    const success = exportProducts(filteredProducts);
    if (success) {
      toast({
        title: "Export Successful",
        description: `Exported ${filteredProducts.length} products to CSV`,
      });
    } else {
      toast({
        title: "Export Failed",
        description: "Unable to export products data",
        variant: "destructive",
      });
    }
  };

  const handleBackup = () => {
    const success = exportProductsBackup(products);
    if (success) {
      toast({
        title: "Backup Created",
        description: `Backed up ${products.length} products to a re-importable CSV file`,
      });
    } else {
      toast({
        title: "Backup Failed",
        description: "Unable to create products backup",
        variant: "destructive",
      });
    }
  };

  const handleExportInventory = () => {
    const success = exportInventoryReport(products);
    if (success) {
      toast({
        title: "Inventory Report Exported",
        description: "Inventory valuation report exported to CSV",
      });
    } else {
      toast({
        title: "Export Failed",
        description: "Unable to export inventory report",
        variant: "destructive",
      });
    }
  };

  return (
    <div className="w-full p-3 sm:p-6 space-y-6 animate-fade-in bg-gradient-products rounded-xl backdrop-blur-sm">
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Products</h1>
          <p className="text-muted-foreground">{businessLabel(business)} · Manage products, prices, and on-hand quantities</p>
        </div>
        <div className="flex flex-wrap gap-2 w-full lg:w-auto">
          <Button 
            variant="outline" 
            onClick={handleExport}
            disabled={filteredProducts.length === 0}
            className="gap-2 bg-background/50 backdrop-blur-sm"
          >
            <Download className="h-4 w-4" />
            Export
          </Button>
          <Button 
            variant="outline" 
            onClick={handleExportInventory}
            disabled={products.length === 0}
            className="gap-2 bg-background/50 backdrop-blur-sm"
          >
            <Download className="h-4 w-4" />
            Inventory Report
          </Button>
          <Button
            variant="outline"
            onClick={() => setIsImportOpen(true)}
            className="gap-2 bg-background/50 backdrop-blur-sm"
          >
            <Upload className="h-4 w-4" />
            Import items CSV
          </Button>
          <Button
            variant="outline"
            onClick={() => setIsUpdateOpen(true)}
            className="gap-2 bg-background/50 backdrop-blur-sm"
          >
            <Upload className="h-4 w-4" />
            Update prices / qty
          </Button>
          <Button
            variant="outline"
            onClick={handleBackup}
            disabled={products.length === 0}
            className="gap-2 bg-background/50 backdrop-blur-sm"
          >
            <DatabaseBackup className="h-4 w-4" />
            Backup CSV
          </Button>
          <Button variant="outline" className="gap-2" onClick={() => setIsStarterOpen(true)}><ShoppingBasket className="h-4 w-4" />Add Starter Products</Button>
          {business === 'karyana' && <Button
            variant="outline"
            onClick={() => {
              const count = seedKaryanaProducts();
              loadData();
              if (count > 0) {
                syncManager.syncProducts();
                void logAuditEvent("product_created", { source: "karyana_starter_catalog", products_added: count });
              }
              toast({
                title: count > 0 ? "Karyana catalog added" : "Catalog already added",
                description: count > 0
                  ? `Added ${count} grocery items. Set your prices and opening quantities before enabling them for sale.`
                  : "All starter items already exist in your inventory.",
              });
            }}
            className="gap-2 bg-background/50 backdrop-blur-sm"
          >
            <ShoppingBasket className="h-4 w-4" />
            Add Karyana catalog
          </Button>}
          {business === 'karyana' && <Button
            variant="outline"
            onClick={async () => {
              const count = await seedUrduCatalog();
              loadData();
              if (count > 0) {
                syncManager.syncProducts();
                void logAuditEvent("product_created", { source: "urdu_price_list", products_added: count });
              }
              toast({
                title: count > 0 ? "Urdu item list added" : "List already added",
                description: count > 0
                  ? `Added ${count} items with current market prices. Enter your stock and purchase prices.`
                  : "All items from the list already exist.",
              });
            }}
            className="gap-2 bg-background/50 backdrop-blur-sm"
          >
            <ShoppingBasket className="h-4 w-4" />
            Add Urdu list (with prices)
          </Button>}
          <Button variant="outline" className="gap-2" onClick={() => { setStartVoice(true); setIsFormOpen(true); }}><Mic className="h-4 w-4"/>Voice Add</Button>
          <Button onClick={() => { setStartVoice(false); setIsFormOpen(true); }} className="bg-gradient-primary hover:opacity-90 hover-scale shadow-info">
            <Plus className="mr-2 h-4 w-4" />
            Add Product
          </Button>
        </div>
      </div>

      <Card className="bg-card/80 backdrop-blur-sm border-border/50 shadow-info">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Search className="h-5 w-5" />
            Search & Filter
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col gap-3 sm:flex-row">
            <ProductLanguageSelect className="min-h-10 sm:w-[180px]" />
            <div className="flex-1">
              <Input
                placeholder="Search in any language..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="max-w-md bg-background/50"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      <QuickBarcodeLookup />
      {products.length === 0 && <Card className="border-primary/30"><CardContent className="p-5 space-y-3"><h2 className="font-semibold text-lg">Set up your {businessLabel(business)} products</h2><p className="text-muted-foreground">Choose suggested items, then enter your own prices and opening stock. You can also add products individually or import your list.</p><Button variant="outline" onClick={() => setIsStarterOpen(true)}>Choose Starter Products</Button></CardContent></Card>}

      <Tabs defaultValue="catalog" className="space-y-5">
        <TabsList className="w-full sm:w-auto h-auto flex-wrap">
          <TabsTrigger value="catalog">Products</TabsTrigger>
          <TabsTrigger value="margins">Pricing & Margins</TabsTrigger>
        </TabsList>
        <TabsContent value="catalog"><ProductsTable products={filteredProducts} suppliers={suppliers} onProductUpdate={loadData} /></TabsContent>
        <TabsContent value="margins"><PricingMargins products={filteredProducts} /></TabsContent>
      </Tabs>

      <StarterProductPicker open={isStarterOpen} onOpenChange={setIsStarterOpen} onSaved={loadData} />
      <AddProductForm
        startVoice={startVoice}
        open={isFormOpen}
        onOpenChange={setIsFormOpen}
        onProductSaved={loadData}
      />

      <BulkImportProducts
        open={isImportOpen}
        onOpenChange={setIsImportOpen}
        onImported={loadData}
      />

      <BulkProductUpdates
        open={isUpdateOpen}
        onOpenChange={setIsUpdateOpen}
        products={products}
        onUpdated={loadData}
      />
    </div>
  );
}