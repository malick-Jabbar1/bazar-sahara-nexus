import { useState, useEffect } from "react";
import { AppLayout } from "@/components/layout/AppLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Plus, TrendingUp, TrendingDown, AlertCircle } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { CreateAdjustmentForm } from "@/components/stock/CreateAdjustmentForm";
import { AdjustmentsTable } from "@/components/stock/AdjustmentsTable";
import { adjustmentStorage } from "@/lib/storage";
import { StockAdjustment } from "@/types";

export default function StockAdjustments() {
  const [adjustments, setAdjustments] = useState<StockAdjustment[]>([]);
  const [dialogOpen, setDialogOpen] = useState(false);

  const loadAdjustments = () => {
    setAdjustments(adjustmentStorage.getAll());
  };

  useEffect(() => {
    loadAdjustments();
  }, []);

  const totalIncreases = adjustments
    .filter(a => a.type === 'increase')
    .reduce((sum, a) => sum + a.quantity, 0);

  const totalDecreases = adjustments
    .filter(a => a.type === 'decrease')
    .reduce((sum, a) => sum + a.quantity, 0);

  const netChange = totalIncreases - totalDecreases;

  return (
    <AppLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold">Stock Adjustments</h1>
            <p className="text-muted-foreground">Manage inventory adjustments and corrections</p>
          </div>
          <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="h-4 w-4 mr-2" />
                New Adjustment
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl">
              <DialogHeader>
                <DialogTitle>Create Stock Adjustment</DialogTitle>
              </DialogHeader>
              <CreateAdjustmentForm 
                onSuccess={() => {
                  setDialogOpen(false);
                  loadAdjustments();
                }}
              />
            </DialogContent>
          </Dialog>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card className="bg-gradient-to-br from-green-500/10 to-green-600/10 border-green-500/20">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Increases</CardTitle>
              <TrendingUp className="h-4 w-4 text-green-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-500">+{totalIncreases}</div>
              <p className="text-xs text-muted-foreground">Units added to inventory</p>
            </CardContent>
          </Card>

          <Card className="bg-gradient-to-br from-red-500/10 to-red-600/10 border-red-500/20">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Decreases</CardTitle>
              <TrendingDown className="h-4 w-4 text-red-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-red-500">-{totalDecreases}</div>
              <p className="text-xs text-muted-foreground">Units removed from inventory</p>
            </CardContent>
          </Card>

          <Card className="bg-gradient-to-br from-blue-500/10 to-blue-600/10 border-blue-500/20">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Net Change</CardTitle>
              <AlertCircle className="h-4 w-4 text-blue-500" />
            </CardHeader>
            <CardContent>
              <div className={`text-2xl font-bold ${netChange >= 0 ? 'text-green-500' : 'text-red-500'}`}>
                {netChange >= 0 ? '+' : ''}{netChange}
              </div>
              <p className="text-xs text-muted-foreground">Overall inventory change</p>
            </CardContent>
          </Card>
        </div>

        {/* Adjustments Table */}
        <Card>
          <CardHeader>
            <CardTitle>Adjustment History</CardTitle>
          </CardHeader>
          <CardContent>
            <AdjustmentsTable adjustments={adjustments} onAdjustmentUpdated={loadAdjustments} />
          </CardContent>
        </Card>
      </div>
    </AppLayout>
  );
}
