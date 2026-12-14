import { useEffect, useState } from "react";
import { Users, DollarSign, TrendingUp, Package, ShoppingCart } from "lucide-react";
import { StatCard } from "./StatCard";
import { settingsStorage, productStorage, orderStorage, customerStorage } from "@/lib/storage";
import { realtimeSyncManager } from "@/lib/realtimeSync";
import { cn } from "@/lib/utils";

import { dashboardRevenue, dashboardPeriodLabels, type DashboardPeriod } from "@/lib/dashboardRevenue";

export function DashboardStats({ period = "month", from = "", to = "", refreshKey = 0 }: { period?: DashboardPeriod; from?: string; to?: string; refreshKey?: number }) {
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
    
    // Product stats
    const lowStockProducts = products.filter(p => p.stock <= p.minStock).length;
    
    const selected = dashboardRevenue(orders, period, from, to);

    return {
      totalCustomers: customers.length,
      totalProducts: products.length,
      lowStockProducts,
      totalOrders: selected.count,
      monthlyRevenue: selected.revenue,
    };
  };

  // Update stats
  const updateStats = () => {
    setStats(calculateStats());
  };

  useEffect(() => {
    updateStats();

    // Subscribe to sync updates
    const unsubscribe = realtimeSyncManager.onSync(() => {
      updateStats();
    });

    // Refresh stats every 30 seconds
    const interval = setInterval(updateStats, 30000);

    return () => {
      unsubscribe();
      clearInterval(interval);
    };
  }, [period, from, to, refreshKey]);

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
        className="shadow-info bg-gradient-to-br from-[hsl(210,100%,15%)] to-[hsl(220,90%,25%)] backdrop-blur-sm border-blue-500/30 text-white [&_.text-muted-foreground]:text-white/70 [&_.text-foreground]:text-white"
      />

      <StatCard
        title="Total Products"
        value={stats.totalProducts}
        icon={<Package className="w-4 h-4" />}
        description="In inventory"
        className="shadow-elegant bg-gradient-to-br from-[hsl(140,100%,15%)] to-[hsl(150,90%,25%)] backdrop-blur-sm border-green-500/30 text-white [&_.text-muted-foreground]:text-white/70 [&_.text-foreground]:text-white"
      />

      <StatCard
        title="Low Stock Items"
        value={stats.lowStockProducts}
        icon={<TrendingUp className="w-4 h-4 text-yellow-400" />}
        description="Need restocking"
        className={cn(
          "shadow-info bg-gradient-to-br from-[hsl(45,100%,18%)] to-[hsl(55,95%,28%)] backdrop-blur-sm text-white [&_.text-muted-foreground]:text-white/70 [&_.text-foreground]:text-white",
          stats.lowStockProducts > 0 ? "border-yellow-500/40" : "border-yellow-500/20"
        )}
      />

      <StatCard
        title="Total Orders"
        value={stats.totalOrders}
        icon={<ShoppingCart className="w-4 h-4" />}
        description="Selected revenue period"
        className="shadow-success bg-gradient-to-br from-[hsl(25,100%,18%)] to-[hsl(35,95%,28%)] backdrop-blur-sm border-orange-500/30 text-white [&_.text-muted-foreground]:text-white/70 [&_.text-foreground]:text-white"
      />

      <StatCard
        title={dashboardPeriodLabels[period]}
        value={formatCurrency(stats.monthlyRevenue)}
        icon={<DollarSign className="w-4 h-4" />}
        description="Selected period’s sales total"
        className="shadow-success bg-gradient-to-br from-[hsl(0,100%,20%)] to-[hsl(10,90%,30%)] backdrop-blur-sm border-red-500/30 text-white [&_.text-muted-foreground]:text-white/70 [&_.text-foreground]:text-white"
      />
    </div>
  );
}