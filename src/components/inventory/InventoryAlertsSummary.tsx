import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AlertTriangle, Bell, Package } from "lucide-react";

interface InventoryAlertsSummaryProps {
  totalAlerts: number;
  criticalAlerts: number;
}

export function InventoryAlertsSummary({ totalAlerts, criticalAlerts }: InventoryAlertsSummaryProps) {
  const warningAlerts = totalAlerts - criticalAlerts;

  return (
    <div className="grid gap-4 md:grid-cols-3">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Total Alerts</CardTitle>
          <Bell className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{totalAlerts}</div>
          <p className="text-xs text-muted-foreground">
            Products requiring attention
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Critical Alerts</CardTitle>
          <AlertTriangle className="h-4 w-4 text-destructive" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold text-destructive">{criticalAlerts}</div>
          <p className="text-xs text-muted-foreground">
            Out of stock or below minimum
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Warning Alerts</CardTitle>
          <Package className="h-4 w-4 text-warning" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold text-warning">{warningAlerts}</div>
          <p className="text-xs text-muted-foreground">
            Low stock warnings
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
