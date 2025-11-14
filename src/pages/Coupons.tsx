import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Plus, Ticket } from "lucide-react";
import { CreateCouponForm } from "@/components/coupons/CreateCouponForm";
import { CouponsTable } from "@/components/coupons/CouponsTable";

export default function Coupons() {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const handleCouponCreated = () => {
    setRefreshKey(prev => prev + 1);
  };

  return (
    <div className="space-y-6 bg-gradient-sales p-6 rounded-xl backdrop-blur-sm">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Discount Coupons</h1>
          <p className="text-muted-foreground">Create and manage discount coupon codes</p>
        </div>
        <Button onClick={() => setIsDialogOpen(true)} className="gap-2 bg-gradient-success shadow-success">
          <Plus className="h-4 w-4" />
          New Coupon
        </Button>
      </div>

      <Card className="animate-fade-in bg-card/80 backdrop-blur-sm border-border/50 shadow-success">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Ticket className="h-5 w-5" />
            Coupon Management
          </CardTitle>
          <CardDescription>
            Create promotional codes with percentage or fixed discounts
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button onClick={() => setIsDialogOpen(true)} size="lg" className="w-full gap-2 bg-gradient-success shadow-success">
            <Ticket className="h-5 w-5" />
            Create New Coupon
          </Button>
        </CardContent>
      </Card>

      <CouponsTable key={refreshKey} />

      <CreateCouponForm 
        open={isDialogOpen}
        onOpenChange={setIsDialogOpen}
        onCouponCreated={handleCouponCreated}
      />
    </div>
  );
}
