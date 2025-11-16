import { useState, useEffect } from "react";
import { AppLayout } from "@/components/layout/AppLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { InventoryAlertsTable } from "@/components/inventory/InventoryAlertsTable";
import { InventoryAlertsSummary } from "@/components/inventory/InventoryAlertsSummary";
import { inventoryAlerts } from "@/lib/inventoryAlerts";
import { useRealtimeSync } from "@/hooks/useRealtimeSync";

export default function InventoryAlerts() {
  const [alertCount, setAlertCount] = useState(0);
  const [criticalCount, setCriticalCount] = useState(0);

  const loadAlertCounts = () => {
    setAlertCount(inventoryAlerts.getAlertCount());
    setCriticalCount(inventoryAlerts.getCriticalAlertCount());
  };

  useRealtimeSync("products", loadAlertCounts);

  useEffect(() => {
    loadAlertCounts();
  }, []);

  return (
    <AppLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold">Inventory Alerts</h1>
          <p className="text-muted-foreground mt-2">
            Monitor stock levels and get notified when products need reordering
          </p>
        </div>

        <InventoryAlertsSummary 
          totalAlerts={alertCount}
          criticalAlerts={criticalCount}
        />

        <Card>
          <CardHeader>
            <CardTitle>Active Alerts</CardTitle>
            <CardDescription>
              Products that are low on stock or need immediate attention
            </CardDescription>
          </CardHeader>
          <CardContent>
            <InventoryAlertsTable />
          </CardContent>
        </Card>
      </div>
    </AppLayout>
  );
}
