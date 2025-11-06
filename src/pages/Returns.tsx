import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Plus, RotateCcw } from "lucide-react";
import { CreateReturnForm } from "@/components/returns/CreateReturnForm";
import { ReturnsTable } from "@/components/returns/ReturnsTable";
import { returnStorage } from "@/lib/storage";
import { Return } from "@/types";
import { useRealtimeSync } from "@/hooks/useRealtimeSync";

const Returns = () => {
  const [returns, setReturns] = useState<Return[]>([]);
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);

  const loadReturns = () => {
    const allReturns = returnStorage.getAll();
    // Sort by creation date (newest first)
    const sorted = allReturns.sort((a, b) => 
      new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    setReturns(sorted);
  };

  useEffect(() => {
    loadReturns();
  }, []);

  const { triggerSync } = useRealtimeSync('sales', loadReturns);

  const handleReturnCreated = () => {
    loadReturns();
    triggerSync();
  };

  const pendingReturns = returns.filter(r => r.status === 'pending');
  const approvedReturns = returns.filter(r => r.status === 'approved');
  const totalRefunded = approvedReturns.reduce((sum, r) => sum + r.refundAmount, 0);

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-3xl font-bold text-foreground flex items-center gap-2">
            <RotateCcw className="h-8 w-8 text-primary" />
            Returns & Refunds
          </h1>
          <p className="text-muted-foreground mt-1">
            Process customer returns and manage refunds
          </p>
        </div>
        <Button 
          onClick={() => setIsCreateDialogOpen(true)}
          className="gap-2"
        >
          <Plus className="h-4 w-4" />
          Process Return
        </Button>
      </div>

      {/* Stats Cards */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card className="bg-gradient-to-br from-amber-500/10 to-orange-600/10 border-amber-500/20">
          <CardHeader className="pb-3">
            <CardDescription className="text-amber-700 dark:text-amber-300 font-medium">Pending Returns</CardDescription>
            <CardTitle className="text-3xl text-amber-900 dark:text-amber-100">{pendingReturns.length}</CardTitle>
          </CardHeader>
        </Card>

        <Card className="bg-gradient-to-br from-green-500/10 to-emerald-600/10 border-green-500/20">
          <CardHeader className="pb-3">
            <CardDescription className="text-green-700 dark:text-green-300 font-medium">Approved Returns</CardDescription>
            <CardTitle className="text-3xl text-green-900 dark:text-green-100">{approvedReturns.length}</CardTitle>
          </CardHeader>
        </Card>

        <Card className="bg-gradient-to-br from-red-500/10 to-rose-600/10 border-red-500/20">
          <CardHeader className="pb-3">
            <CardDescription className="text-red-700 dark:text-red-300 font-medium">Total Refunded</CardDescription>
            <CardTitle className="text-3xl text-red-900 dark:text-red-100">
              PKR {totalRefunded.toLocaleString()}
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      {/* Returns Table */}
      <Card>
        <CardHeader>
          <CardTitle>Return History</CardTitle>
          <CardDescription>
            View and manage all return transactions
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ReturnsTable 
            returns={returns} 
            onReturnUpdated={handleReturnCreated}
          />
        </CardContent>
      </Card>

      {/* Create Return Dialog */}
      <CreateReturnForm
        open={isCreateDialogOpen}
        onOpenChange={setIsCreateDialogOpen}
        onReturnCreated={handleReturnCreated}
      />
    </div>
  );
};

export default Returns;
