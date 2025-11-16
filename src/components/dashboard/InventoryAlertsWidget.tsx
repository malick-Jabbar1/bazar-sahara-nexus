import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { AlertTriangle, ArrowRight } from "lucide-react";
import { inventoryAlerts } from "@/lib/inventoryAlerts";
import { useRealtimeSync } from "@/hooks/useRealtimeSync";

export function InventoryAlertsWidget() {
  const [criticalAlerts, setCriticalAlerts] = useState(0);
  const [totalAlerts, setTotalAlerts] = useState(0);
  const navigate = useNavigate();

  const loadAlerts = () => {
    setCriticalAlerts(inventoryAlerts.getCriticalAlertCount());
    setTotalAlerts(inventoryAlerts.getAlertCount());
  };

  useRealtimeSync("products", loadAlerts);

  useEffect(() => {
    loadAlerts();
  }, []);

  const handleViewAlerts = () => {
    navigate("/inventory-alerts");
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <div>
          <CardTitle className="text-sm font-medium">Inventory Alerts</CardTitle>
          <CardDescription className="mt-1">
            Stock level warnings
          </CardDescription>
        </div>
        <AlertTriangle className={`h-4 w-4 ${criticalAlerts > 0 ? 'text-destructive' : 'text-muted-foreground'}`} />
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm text-muted-foreground">Critical</span>
            <Badge variant="destructive">{criticalAlerts}</Badge>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-sm text-muted-foreground">Total Alerts</span>
            <Badge variant="secondary">{totalAlerts}</Badge>
          </div>
          {totalAlerts > 0 && (
            <Button
              variant="outline"
              size="sm"
              className="w-full mt-2"
              onClick={handleViewAlerts}
            >
              View All Alerts
              <ArrowRight className="ml-2 h-3 w-3" />
            </Button>
          )}
          {totalAlerts === 0 && (
            <p className="text-xs text-muted-foreground text-center py-2">
              All products adequately stocked
            </p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
