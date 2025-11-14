import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Trash2, Copy, Ticket } from "lucide-react";
import { Coupon } from "@/types";
import { couponStorage } from "@/lib/couponStorage";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";

export function CouponsTable() {
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const { toast } = useToast();

  useEffect(() => {
    loadCoupons();
  }, []);

  const loadCoupons = () => {
    setCoupons(couponStorage.getAll());
  };

  const handleToggleActive = (id: string, currentStatus: boolean) => {
    couponStorage.update(id, { isActive: !currentStatus });
    loadCoupons();
    toast({
      title: currentStatus ? "Coupon Deactivated" : "Coupon Activated",
      description: `The coupon has been ${currentStatus ? 'deactivated' : 'activated'}`,
    });
  };

  const handleDelete = (id: string, code: string) => {
    if (window.confirm(`Are you sure you want to delete coupon ${code}?`)) {
      couponStorage.delete(id);
      loadCoupons();
      toast({
        title: "Coupon Deleted",
        description: `Coupon ${code} has been deleted`,
      });
    }
  };

  const handleCopyCode = (code: string) => {
    navigator.clipboard.writeText(code);
    toast({
      title: "Code Copied",
      description: `Coupon code ${code} copied to clipboard`,
    });
  };

  const isExpired = (validUntil: string) => {
    return new Date(validUntil) < new Date();
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
    }).format(amount);
  };

  return (
    <Card className="animate-fade-in bg-card/80 backdrop-blur-sm border-border/50">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Ticket className="h-5 w-5" />
          Active Coupons
        </CardTitle>
        <CardDescription>
          Manage your discount coupon codes
        </CardDescription>
      </CardHeader>
      <CardContent>
        {coupons.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            <Ticket className="h-12 w-12 mx-auto mb-2 opacity-50" />
            <p>No coupons created yet</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Code</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Value</TableHead>
                  <TableHead>Valid Period</TableHead>
                  <TableHead>Usage</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {coupons.map((coupon) => (
                  <TableRow key={coupon.id}>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <code className="font-mono font-bold text-sm bg-muted px-2 py-1 rounded">
                          {coupon.code}
                        </code>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleCopyCode(coupon.code)}
                          className="h-6 w-6 p-0"
                        >
                          <Copy className="h-3 w-3" />
                        </Button>
                      </div>
                      {coupon.description && (
                        <p className="text-xs text-muted-foreground mt-1">{coupon.description}</p>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">
                        {coupon.type === 'percentage' ? 'Percentage' : 'Fixed Amount'}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="font-medium">
                        {coupon.type === 'percentage' ? `${coupon.value}%` : formatCurrency(coupon.value)}
                      </div>
                      {coupon.maxDiscount && (
                        <p className="text-xs text-muted-foreground">Max: {formatCurrency(coupon.maxDiscount)}</p>
                      )}
                      {coupon.minPurchase && (
                        <p className="text-xs text-muted-foreground">Min: {formatCurrency(coupon.minPurchase)}</p>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="text-sm">
                        <div>{format(new Date(coupon.validFrom), 'MMM dd, yyyy')}</div>
                        <div className="text-muted-foreground">to</div>
                        <div>{format(new Date(coupon.validUntil), 'MMM dd, yyyy')}</div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="text-sm">
                        <span className="font-medium">{coupon.usedCount}</span>
                        {coupon.usageLimit ? ` / ${coupon.usageLimit}` : ' (unlimited)'}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-col gap-1">
                        {isExpired(coupon.validUntil) ? (
                          <Badge variant="destructive">Expired</Badge>
                        ) : coupon.isActive ? (
                          <Badge className="bg-success text-success-foreground">Active</Badge>
                        ) : (
                          <Badge variant="secondary">Inactive</Badge>
                        )}
                        {coupon.usageLimit && coupon.usedCount >= coupon.usageLimit && (
                          <Badge variant="outline">Limit Reached</Badge>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-2">
                        <Switch
                          checked={coupon.isActive}
                          onCheckedChange={() => handleToggleActive(coupon.id, coupon.isActive)}
                          disabled={isExpired(coupon.validUntil)}
                        />
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleDelete(coupon.id, coupon.code)}
                          className="h-8 w-8 p-0 text-destructive hover:text-destructive"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
