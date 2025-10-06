import { useState } from "react";
import { CreateSaleForm } from "@/components/sales/CreateSaleForm";
import { SalesHistory } from "@/components/sales/SalesHistory";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ShoppingCart, Plus } from "lucide-react";

export default function Sales() {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const handleSaleCreated = () => {
    setRefreshKey(prev => prev + 1);
  };

  return (
    <div className="space-y-6 bg-gradient-sales p-6 rounded-xl backdrop-blur-sm">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Sales</h1>
          <p className="text-muted-foreground">Track and manage your sales transactions</p>
        </div>
        <Button onClick={() => setIsDialogOpen(true)} className="gap-2 bg-gradient-success shadow-success">
          <Plus className="h-4 w-4" />
          New Sale
        </Button>
      </div>

      <Card className="animate-fade-in bg-card/80 backdrop-blur-sm border-border/50 shadow-success">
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

      <SalesHistory key={refreshKey} />

      <CreateSaleForm 
        open={isDialogOpen}
        onOpenChange={setIsDialogOpen}
        onSaleCreated={handleSaleCreated}
      />
    </div>
  );
}
