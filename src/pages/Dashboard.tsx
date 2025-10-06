import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { DashboardStats } from "@/components/dashboard/DashboardStats";
import { SalesTrendChart } from "@/components/dashboard/SalesTrendChart";
import { TopProducts } from "@/components/dashboard/TopProducts";
import { Plus, RefreshCw, Activity, TrendingUp, Package, AlertTriangle } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { websocketManager } from "@/lib/websocket";
import { useToast } from "@/hooks/use-toast";
import { orderStorage, productStorage } from "@/lib/storage";
import { useState, useEffect } from "react";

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

  const handleRefreshData = () => {
    // Trigger a refresh via WebSocket
    websocketManager.send({
      type: 'DASHBOARD_REFRESH',
      data: {},
      timestamp: new Date().toISOString(),
    });

    toast({
      title: "Dashboard Refreshed",
      description: "All data has been updated from the server.",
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
        <Card className="shadow-card-custom bg-card/80 backdrop-blur-sm border-border/50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-warning" />
              Low Stock Alerts
            </CardTitle>
            <CardDescription>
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
        <Card className="shadow-card-custom bg-card/80 backdrop-blur-sm border-border/50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Activity className="w-5 h-5" />
              Quick Actions
            </CardTitle>
            <CardDescription>
              Common business operations
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <Button 
                variant="outline" 
                className="h-20 flex flex-col gap-2 bg-background/50 backdrop-blur-sm"
                onClick={() => navigate('/suppliers')}
              >
                <Plus className="w-6 h-6" />
                <span className="text-sm">Add Supplier</span>
              </Button>
              
              <Button 
                variant="outline" 
                className="h-20 flex flex-col gap-2 bg-background/50 backdrop-blur-sm"
                onClick={() => navigate('/sales')}
              >
                <Activity className="w-6 h-6" />
                <span className="text-sm">Record Sale</span>
              </Button>
              
              <Button 
                variant="outline" 
                className="h-20 flex flex-col gap-2 bg-background/50 backdrop-blur-sm"
                onClick={() => navigate('/reports')}
              >
                <TrendingUp className="w-6 h-6" />
                <span className="text-sm">View Reports</span>
              </Button>
              
              <Button 
                variant="outline" 
                className="h-20 flex flex-col gap-2 bg-background/50 backdrop-blur-sm"
                onClick={() => navigate('/products')}
              >
                <Package className="w-6 h-6" />
                <span className="text-sm">Manage Products</span>
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Recent Orders */}
        <Card className="shadow-card-custom bg-card/80 backdrop-blur-sm border-border/50">
          <CardHeader>
            <CardTitle>Recent Orders</CardTitle>
            <CardDescription>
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