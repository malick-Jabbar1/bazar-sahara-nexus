import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { DashboardStats } from "@/components/dashboard/DashboardStats";
import { SalesTrendChart } from "@/components/dashboard/SalesTrendChart";
import { TopProducts } from "@/components/dashboard/TopProducts";
import { InventoryAlertsWidget } from "@/components/dashboard/InventoryAlertsWidget";
import { Plus, RefreshCw, Activity, TrendingUp, Package, AlertTriangle, LifeBuoy } from "lucide-react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useToast } from "@/hooks/use-toast";
import { formatCurrency } from "@/lib/currencies";
import { orderStorage, settingsStorage } from "@/lib/storage";
import { useState, useEffect } from "react";
import { useRealtimeSync } from "@/hooks/useRealtimeSync";
import { syncManager } from "@/lib/syncManager";
import { useStoreBrand } from "@/hooks/useStore";

import { DashboardPromotions } from "@/components/dashboard/PromotionCard";
import { DashboardDateFilter } from "@/components/dashboard/DashboardDateFilter";
import { dashboardPeriodLabels, type DashboardPeriod } from "@/lib/dashboardRevenue";

function RecentOrders() {
  const [orders, setOrders] = useState(orderStorage.getAll().slice(-5).reverse());
  const navigate = useNavigate();
  const currency = settingsStorage.get().currency;

  useEffect(() => {
    const interval = setInterval(() => {
      setOrders(orderStorage.getAll().slice(-5).reverse());
    }, 5000);
    return () => clearInterval(interval);
  }, []);

  if (orders.length === 0) {
    return (
      <div className="text-center py-8 text-muted-foreground">
        <Package className="w-8 h-8 mx-auto mb-2 opacity-50" />
        <p className="text-sm">No orders yet</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {orders.map((order) => (
        <div key={order.id} className="flex items-center justify-between p-3 rounded-lg border hover:bg-muted/50 transition-colors cursor-pointer" onClick={() => navigate('/sales')}>
          <div className="flex-1">
            <p className="text-sm font-medium">{order.orderNumber}</p>
            <p className="text-xs text-muted-foreground">{order.customerName || 'Walk-in Customer'}</p>
          </div>
          <div className="text-right">
            <p className="text-sm font-semibold">{formatCurrency(order.total, currency)}</p>
            <Badge variant={order.status === 'delivered' ? 'default' : order.status === 'cancelled' ? 'destructive' : 'secondary'} className="text-xs">
              {order.status}
            </Badge>
          </div>
        </div>
      ))}
    </div>
  );
}

export default function Dashboard() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const from = params.get("from") || "";
  const to = params.get("to") || "";
  const requestedPeriod = params.get("revenue-period") || "month";
  const period: DashboardPeriod = from || to ? "custom" : Object.prototype.hasOwnProperty.call(dashboardPeriodLabels, requestedPeriod) ? requestedPeriod as DashboardPeriod : "month";
  const brand = useStoreBrand();
  const storeHeading = /^samadia\b/i.test(brand.name) ? "Samadia Salamia Departmental Store" : brand.name;
  const { toast } = useToast();
  const [refreshKey, setRefreshKey] = useState(0);

  // Subscribe to realtime sync updates
  useRealtimeSync('dashboard', () => {
    setRefreshKey(prev => prev + 1);
  });

  const handleRefreshData = () => {
    // Trigger a refresh via sync manager
    syncManager.requestDashboardRefresh();
    setRefreshKey(prev => prev + 1);

    toast({
      title: "Dashboard Refreshed",
      description: "All data has been updated across devices.",
    });
  };

  return (
    <div className="space-y-6 bg-gradient-dashboard p-6 rounded-xl backdrop-blur-sm">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-foreground break-words">{storeHeading}</h1>
          <p className="text-sm text-primary">Powered by Pioneer Digital Solutions</p>
          <p className="text-muted-foreground">
            Sales, stock, and customer activity at a glance
          </p>
        </div>
        
        <div className="flex flex-wrap items-center gap-2">
          <Button 
            variant="outline" 
            onClick={handleRefreshData}
            className="flex items-center gap-2 bg-background/50 backdrop-blur-sm"
          >
            <RefreshCw className="w-4 h-4" />
            Refresh
          </Button>
          <Button asChild variant="outline"><Link to="/contact"><LifeBuoy className="w-4 h-4 mr-2" />Contact Us</Link></Button>
          
          <Button 
            variant="business"
            onClick={() => navigate('/sales')}
            className="flex items-center gap-2 shadow-glow"
          >
            <Activity className="w-4 h-4" />
            Record Sale
          </Button>
        </div>
      </div>

      <DashboardPromotions />

      <DashboardDateFilter period={period} />

      {/* Stats Cards */}
      <DashboardStats period={period} from={from} to={to} refreshKey={refreshKey} />

      {/* Sales Trend Chart */}
      <SalesTrendChart />

      {/* Analytics Grid */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Top Products */}
        <TopProducts />

        {/* Inventory Alerts Widget */}
        <InventoryAlertsWidget />
      </div>

      {/* Quick Actions & Recent Activity */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Quick Actions */}
        <Card className="shadow-elegant bg-gradient-to-br from-[hsl(25,100%,18%)] to-[hsl(35,95%,28%)] backdrop-blur-sm border-orange-500/40">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-white">
              <Activity className="w-5 h-5" />
              Quick Actions
            </CardTitle>
            <CardDescription className="text-white/80">
              Common business operations
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <Button 
                variant="outline" 
                className="h-20 flex flex-col gap-2 bg-white/10 backdrop-blur-sm border-white/20 text-white hover:bg-white/20"
                onClick={() => navigate('/suppliers')}
              >
                <Plus className="w-6 h-6" />
                <span className="text-sm">Add Supplier</span>
              </Button>
              
              <Button 
                variant="outline" 
                className="h-20 flex flex-col gap-2 bg-white/10 backdrop-blur-sm border-white/20 text-white hover:bg-white/20"
                onClick={() => navigate('/sales')}
              >
                <Activity className="w-6 h-6" />
                <span className="text-sm">Record Sale</span>
              </Button>
              
              <Button 
                variant="outline" 
                className="h-20 flex flex-col gap-2 bg-white/10 backdrop-blur-sm border-white/20 text-white hover:bg-white/20"
                onClick={() => navigate('/reports')}
              >
                <TrendingUp className="w-6 h-6" />
                <span className="text-sm">View Reports</span>
              </Button>
              
              <Button 
                variant="outline" 
                className="h-20 flex flex-col gap-2 bg-white/10 backdrop-blur-sm border-white/20 text-white hover:bg-white/20"
                onClick={() => navigate('/products')}
              >
                <Package className="w-6 h-6" />
                <span className="text-sm">Manage Products</span>
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Recent Orders */}
        <Card className="shadow-success bg-gradient-to-br from-[hsl(45,100%,18%)] to-[hsl(55,95%,28%)] backdrop-blur-sm border-yellow-500/40">
          <CardHeader>
            <CardTitle className="text-white">Recent Orders</CardTitle>
            <CardDescription className="text-white/80">
              Latest customer orders
            </CardDescription>
          </CardHeader>
          <CardContent>
            <RecentOrders />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}