import { useEffect, useState } from "react";
import { Users, DollarSign, TrendingUp, Package, ShoppingCart } from "lucide-react";
import { StatCard } from "./StatCard";
import { supplierStorage, salesStorage, settingsStorage, productStorage, orderStorage, customerStorage } from "@/lib/storage";
import { subscribeToWebSocket } from "@/lib/websocket";
import { WebSocketMessage } from "@/types";

export function DashboardStats() {
  const [stats, setStats] = useState({
    totalCustomers: 0,
    totalProducts: 0,
    lowStockProducts: 0,
    totalOrders: 0,
    monthlyRevenue: 0,
  });

  const settings = settingsStorage.get();

  // Calculate stats from all modules
  const calculateStats = () => {
    const customers = customerStorage.getAll();
    const products = productStorage.getAll();
    const orders = orderStorage.getAll();
    const sales = salesStorage.getAll();
    
    // Product stats
    const lowStockProducts = products.filter(p => p.stock <= p.minStock).length;
    
    // Calculate monthly revenue
    const now = new Date();
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();
    
    const monthlyOrders = orders.filter(order => {
      const orderDate = new Date(order.createdAt);
      return orderDate.getMonth() === currentMonth && 
             orderDate.getFullYear() === currentYear &&
             order.status !== 'cancelled';
    });

    const monthlyRevenue = monthlyOrders.reduce((sum, order) => sum + order.total, 0);

    return {
      totalCustomers: customers.length,
      totalProducts: products.length,
      lowStockProducts,
      totalOrders: orders.length,
      monthlyRevenue,
    };
  };

  // Update stats
  const updateStats = () => {
    setStats(calculateStats());
  };

  useEffect(() => {
    updateStats();

    // Subscribe to WebSocket updates
    const handleWebSocketMessage = (message: WebSocketMessage) => {
      if (message.type === 'SUPPLIER_UPDATE' || message.type === 'SALES_UPDATE' || message.type === 'DASHBOARD_REFRESH') {
        updateStats();
      }
    };

    subscribeToWebSocket('SUPPLIER_UPDATE', handleWebSocketMessage);
    subscribeToWebSocket('SALES_UPDATE', handleWebSocketMessage);
    subscribeToWebSocket('PRODUCT_UPDATE', handleWebSocketMessage);
    subscribeToWebSocket('ORDER_UPDATE', handleWebSocketMessage);
    subscribeToWebSocket('DASHBOARD_REFRESH', handleWebSocketMessage);

    // Refresh stats every 30 seconds
    const interval = setInterval(updateStats, 30000);

    return () => {
      clearInterval(interval);
    };
  }, []);

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: settings.currency,
    }).format(amount);
  };

  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
      <StatCard
        title="Total Customers"
        value={stats.totalCustomers}
        icon={<Users className="w-4 h-4" />}
        description="Registered customers"
      />

      <StatCard
        title="Total Products"
        value={stats.totalProducts}
        icon={<Package className="w-4 h-4" />}
        description="In inventory"
      />

      <StatCard
        title="Low Stock Items"
        value={stats.lowStockProducts}
        icon={<TrendingUp className="w-4 h-4 text-warning" />}
        description="Need restocking"
        className={stats.lowStockProducts > 0 ? "border-warning/20" : ""}
      />

      <StatCard
        title="Total Orders"
        value={stats.totalOrders}
        icon={<ShoppingCart className="w-4 h-4" />}
        description="All time"
      />

      <StatCard
        title="Monthly Revenue"
        value={formatCurrency(stats.monthlyRevenue)}
        change={{
          value: 12.5,
          type: 'increase'
        }}
        icon={<DollarSign className="w-4 h-4" />}
        description="This month's total"
      />
    </div>
  );
}