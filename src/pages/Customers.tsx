import { useState } from "react";
import { Button } from "@/components/ui/button";
import { CustomersTable } from "@/components/customers/CustomersTable";
import { AddCustomerForm } from "@/components/customers/AddCustomerForm";
import { Users, UserPlus } from "lucide-react";

export default function Customers() {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const handleCustomerSaved = () => {
    setRefreshKey((prev) => prev + 1);
  };

  return (
    <div className="space-y-6">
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
        <Button onClick={() => setIsDialogOpen(true)} className="gap-2">
          <UserPlus className="h-4 w-4" />
          Add Customer
        </Button>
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
