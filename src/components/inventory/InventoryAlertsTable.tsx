import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { AlertTriangle, Package, ShoppingCart } from "lucide-react";
import { InventoryAlert, inventoryAlerts } from "@/lib/inventoryAlerts";
import { useRealtimeSync } from "@/hooks/useRealtimeSync";

export function InventoryAlertsTable() {
  const [alerts, setAlerts] = useState<InventoryAlert[]>([]);
  const navigate = useNavigate();

  const loadAlerts = () => {
    const data = inventoryAlerts.checkAllProducts();
    setAlerts(data);
  };

  useRealtimeSync("products", loadAlerts);

  useEffect(() => {
    loadAlerts();
  }, []);

  const getSeverityBadge = (severity: InventoryAlert["severity"]) => {
    const variants = {
      critical: { variant: "destructive" as const, label: "Critical" },
      warning: { variant: "secondary" as const, label: "Warning" },
      info: { variant: "outline" as const, label: "Info" },
    };
    const { variant, label } = variants[severity];
    return <Badge variant={variant}>{label}</Badge>;
  };

  const getSeverityIcon = (severity: InventoryAlert["severity"]) => {
    if (severity === "critical") {
      return <AlertTriangle className="h-4 w-4 text-destructive" />;
    }
    return <Package className="h-4 w-4 text-warning" />;
  };

  const handleCreatePurchaseOrder = (alert: InventoryAlert) => {
    navigate("/purchase-orders", {
      state: {
        productId: alert.productId,
        suggestedQty: alert.suggestedOrderQty,
      },
    });
  };

  const handleViewProduct = (productId: string) => {
    navigate("/products", { state: { highlightProductId: productId } });
  };

  if (alerts.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center">
        <Package className="h-12 w-12 text-muted-foreground mb-4" />
        <h3 className="text-lg font-semibold mb-2">No Active Alerts</h3>
        <p className="text-muted-foreground">
          All products are adequately stocked
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-md border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-12"></TableHead>
            <TableHead>Product</TableHead>
            <TableHead>Current Stock</TableHead>
            <TableHead>Min Stock</TableHead>
            <TableHead>Severity</TableHead>
            <TableHead>Suggested Order</TableHead>
            <TableHead className="text-right">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {alerts.map((alert) => (
            <TableRow key={alert.id}>
              <TableCell>{getSeverityIcon(alert.severity)}</TableCell>
              <TableCell className="font-medium">{alert.productName}</TableCell>
              <TableCell>
                <span
                  className={
                    alert.currentStock === 0
                      ? "text-destructive font-semibold"
                      : alert.currentStock < alert.minStock
                      ? "text-warning font-semibold"
                      : ""
                  }
                >
                  {alert.currentStock}
                </span>
              </TableCell>
              <TableCell>{alert.minStock}</TableCell>
              <TableCell>{getSeverityBadge(alert.severity)}</TableCell>
              <TableCell>
                <span className="font-medium">{alert.suggestedOrderQty} units</span>
              </TableCell>
              <TableCell className="text-right">
                <div className="flex justify-end gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleViewProduct(alert.productId)}
                  >
                    <Package className="h-3 w-3 mr-1" />
                    View
                  </Button>
                  <Button
                    variant="default"
                    size="sm"
                    onClick={() => handleCreatePurchaseOrder(alert)}
                  >
                    <ShoppingCart className="h-3 w-3 mr-1" />
                    Order
                  </Button>
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
