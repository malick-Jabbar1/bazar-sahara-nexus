import { useEffect, useState } from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import { CreateSaleForm } from "@/components/sales/CreateSaleForm";
import { ManualSaleForm } from "@/components/sales/ManualSaleForm";
import { SalesHistory } from "@/components/sales/SalesHistory";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ShoppingCart, Plus, FilePenLine, PauseCircle } from "lucide-react";
import { heldBillStorage } from "@/lib/heldBills";

export default function Sales() {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isManualOpen, setIsManualOpen] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  // Re-read whenever the sale window opens or closes, since bills are held and resumed inside it.
  const heldCount = (() => { void isDialogOpen; try { return heldBillStorage.getAll().length; } catch { return 0; } })();
  const startVoice = searchParams.get("voice") === "1";

  useEffect(() => {
    if (searchParams.get("new") === "1") setIsDialogOpen(true);
  }, [searchParams]);

  useEffect(() => {
    if (location.hash === "#history") {
      requestAnimationFrame(() => document.getElementById("sales-history")?.scrollIntoView({ behavior: "smooth", block: "start" }));
    }
  }, [location.hash]);

  const handleSaleDialogChange = (open: boolean) => {
    setIsDialogOpen(open);
    if (!open && searchParams.has("new")) {
      const next = new URLSearchParams(searchParams);
      next.delete("new");
      next.delete("voice");
      for (const key of ["packProduct", "packCount", "packQuantity", "packPrice", "packStack"]) next.delete(key);
      setSearchParams(next, { replace: true });
    }
  };

  const handleSaleCreated = () => {
    setRefreshKey(prev => prev + 1);
  };

  return (
    <div className="space-y-6 bg-gradient-sales p-6 rounded-xl backdrop-blur-sm">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold">Sales</h1>
          <p className="text-muted-foreground">Track and manage your sales transactions</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => setIsManualOpen(true)} className="gap-2">
            <FilePenLine className="h-4 w-4" />Manual Sale
          </Button>
          {heldCount > 0 && <Button variant="outline" onClick={() => setIsDialogOpen(true)} className="gap-2 border-primary/50 text-gold">
            <PauseCircle className="h-4 w-4" />Held Bills ({heldCount})
          </Button>}
          <Button onClick={() => setIsDialogOpen(true)} className="gap-2 bg-gradient-success shadow-success">
            <Plus className="h-4 w-4" />New Sale
          </Button>
        </div>
      </div>

      <Card className="hidden animate-fade-in bg-card/80 backdrop-blur-sm border-border/50 shadow-success sm:block">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShoppingCart className="h-5 w-5" />
            Quick Sale
          </CardTitle>
          <CardDescription>
            Create a new sale transaction quickly
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button onClick={() => setIsDialogOpen(true)} size="lg" className="w-full gap-2 bg-gradient-success shadow-success">
            <ShoppingCart className="h-5 w-5" />
            Start New Sale
          </Button>
        </CardContent>
      </Card>

      <div id="sales-history" className="scroll-mt-20">
        <SalesHistory key={refreshKey} />
      </div>

      <CreateSaleForm 
        open={isDialogOpen}
        onOpenChange={handleSaleDialogChange}
        onSaleCreated={handleSaleCreated}
        startVoice={startVoice}
        initialPack={searchParams.has("packProduct") ? { productId: searchParams.get("packProduct")!, count: Number(searchParams.get("packCount")), packQuantity: Number(searchParams.get("packQuantity")), pricePerPack: Number(searchParams.get("packPrice")), stack: searchParams.get("packStack") ?? undefined } : undefined}
      />
      <ManualSaleForm open={isManualOpen} onOpenChange={setIsManualOpen} onSaleCreated={handleSaleCreated} />
    </div>
  );
}
