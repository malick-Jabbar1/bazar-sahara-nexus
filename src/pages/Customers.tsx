import { Link } from "react-router-dom";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { CustomersTable } from "@/components/customers/CustomersTable";
import { AddCustomerForm } from "@/components/customers/AddCustomerForm";
import { Users, UserPlus, Download } from "lucide-react";
import { customerStorage } from "@/lib/storage";
import { exportCustomers } from "@/lib/export";
import { useToast } from "@/hooks/use-toast";

export default function Customers() {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const { toast } = useToast();

  const handleCustomerSaved = () => {
    setRefreshKey((prev) => prev + 1);
  };

  const handleExport = () => {
    const customers = customerStorage.getAll();
    const success = exportCustomers(customers);
    if (success) {
      toast({
        title: "Export Successful",
        description: `Exported ${customers.length} customers to CSV`,
      });
    } else {
      toast({
        title: "Export Failed",
        description: "Unable to export customers data",
        variant: "destructive",
      });
    }
  };

  return (
    <div className="space-y-6 bg-gradient-customers p-6 rounded-xl backdrop-blur-sm">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-2">
            <Users className="h-8 w-8" />
            Customers
          </h1>
          <p className="text-muted-foreground">
            Manage your customer database and relationships
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline"><Link to="/receivable-amount">Receive Payment</Link></Button>
          <Button 
            variant="outline" 
            onClick={handleExport}
            disabled={customerStorage.getAll().length === 0}
            className="gap-2 bg-background/50 backdrop-blur-sm"
          >
            <Download className="h-4 w-4" />
            Export CSV
          </Button>
          <Button onClick={() => setIsDialogOpen(true)} className="gap-2 bg-gradient-primary shadow-elegant">
            <UserPlus className="h-4 w-4" />
            Add Customer
          </Button>
        </div>
      </div>

      <CustomersTable key={refreshKey} />

      <AddCustomerForm
        open={isDialogOpen}
        onOpenChange={setIsDialogOpen}
        onCustomerSaved={handleCustomerSaved}
      />
    </div>
  );
}
