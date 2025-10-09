import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { DashboardStats } from "@/components/dashboard/DashboardStats";
import { SalesTrendChart } from "@/components/dashboard/SalesTrendChart";
import { TopProducts } from "@/components/dashboard/TopProducts";
import { Plus, RefreshCw, Activity, TrendingUp, Package, AlertTriangle } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useToast } from "@/hooks/use-toast";
import { orderStorage, productStorage } from "@/lib/storage";
import { useState, useEffect } from "react";
import { useRealtimeSync } from "@/hooks/useRealtimeSync";
import { syncManager } from "@/lib/syncManager";

function RecentOrders() {
  const [orders, setOrders] = useState(orderStorage.getAll().slice(-5).reverse());
  const navigate = useNavigate();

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
            <p className="text-sm font-semibold">${order.total.toFixed(2)}</p>
            <Badge variant={order.status === 'delivered' ? 'default' : order.status === 'cancelled' ? 'destructive' : 'secondary'} className="text-xs">
              {order.status}
            </Badge>
          </div>
        </div>
      ))}
    </div>
  );
}

function LowStockAlert() {
  const [lowStockProducts, setLowStockProducts] = useState(
    productStorage.getAll().filter(p => p.stock <= p.minStock).slice(0, 5)
  );
  const navigate = useNavigate();

  useEffect(() => {
    const interval = setInterval(() => {
      setLowStockProducts(productStorage.getAll().filter(p => p.stock <= p.minStock).slice(0, 5));
    }, 5000);
    return () => clearInterval(interval);
  }, []);

  if (lowStockProducts.length === 0) {
    return (
      <div className="text-center py-8 text-muted-foreground">
        <Package className="w-8 h-8 mx-auto mb-2 opacity-50" />
        <p className="text-sm">All products well stocked</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {lowStockProducts.map((product) => (
        <div key={product.id} className="flex items-center justify-between p-3 rounded-lg border border-warning/20 bg-warning/5 hover:bg-warning/10 transition-colors cursor-pointer" onClick={() => navigate('/products')}>
          <div className="flex items-center gap-3">
            <AlertTriangle className="w-4 h-4 text-warning" />
            <div>
              <p className="text-sm font-medium">{product.name}</p>
              <p className="text-xs text-muted-foreground">SKU: {product.sku}</p>
            </div>
          </div>
          <div className="text-right">
            <p className="text-sm font-semibold">{product.stock} {product.unit}</p>
            <p className="text-xs text-muted-foreground">Min: {product.minStock}</p>
          </div>
        </div>
      ))}
    </div>
  );
}

export default function Dashboard() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [refreshKey, setRefreshKey] = useState(0);

  // Subscribe to realtime sync updates
  useRealtimeSync('dashboard', () => {
    setRefreshKey(prev => prev + 1);
  });

  const handleRefreshData = () => {
    // Trigger a refresh via sync manager
    syncManager.requestDashboardRefresh();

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
          <h1 className="text-3xl font-bold text-foreground">Dashboard</h1>
          <p className="text-muted-foreground">
            Overview of your business operations and key metrics
          </p>
        </div>
        
        <div className="flex items-center gap-2">
          <Button 
            variant="outline" 
            onClick={handleRefreshData}
            className="flex items-center gap-2 bg-background/50 backdrop-blur-sm"
          >
            <RefreshCw className="w-4 h-4" />
            Refresh
          </Button>
          
          <Button 
            variant="business"
            onClick={() => navigate('/suppliers')}
            className="flex items-center gap-2 shadow-glow"
          >
            <Plus className="w-4 h-4" />
            Add Supplier
          </Button>
        </div>
      </div>

      {/* Stats Cards */}
      <DashboardStats />

      {/* Sales Trend Chart */}
      <SalesTrendChart />

      {/* Analytics Grid */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Top Products */}
        <TopProducts />

        {/* Low Stock Alerts */}
        <Card className="shadow-info bg-gradient-to-br from-[hsl(0,85%,25%/0.4)] to-[hsl(15,80%,30%/0.5)] backdrop-blur-sm border-destructive/30">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-white">
              <AlertTriangle className="w-5 h-5 text-warning" />
              Low Stock Alerts
            </CardTitle>
            <CardDescription className="text-white/80">
              Products that need restocking
            </CardDescription>
          </CardHeader>
          <CardContent>
            <LowStockAlert />
          </CardContent>
        </Card>
      </div>

      {/* Quick Actions & Recent Activity */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Quick Actions */}
        <Card className="shadow-elegant bg-gradient-to-br from-[hsl(262,85%,30%/0.5)] to-[hsl(280,80%,35%/0.6)] backdrop-blur-sm border-primary/30">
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
        <Card className="shadow-success bg-gradient-to-br from-[hsl(195,90%,25%/0.5)] to-[hsl(210,85%,30%/0.6)] backdrop-blur-sm border-info/30">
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