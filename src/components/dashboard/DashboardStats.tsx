import { useEffect, useState } from "react";
import { Users, DollarSign, TrendingUp, TrendingDown, UserCheck } from "lucide-react";
import { StatCard } from "./StatCard";
import { supplierStorage, salesStorage, settingsStorage } from "@/lib/storage";
import { subscribeToWebSocket } from "@/lib/websocket";
import { WebSocketMessage } from "@/types";
import { DashboardStats as DashboardStatsType } from "@/types";

export function DashboardStats() {
  const [stats, setStats] = useState<DashboardStatsType>({
    totalSuppliers: 0,
    activeSuppliers: 0,
    monthlyRevenue: 0,
    receivedAmount: 0,
    pendingAmount: 0,
  });

  const settings = settingsStorage.get();

  // Calculate stats from local data
  const calculateStats = (): DashboardStatsType => {
    const suppliers = supplierStorage.getAll();
    const sales = salesStorage.getAll();
    
    const totalSuppliers = suppliers.length;
    const activeSuppliers = suppliers.filter(s => s.isActive).length;

    // Calculate monthly revenue (current month)
    const now = new Date();
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();
    
    const monthlySales = sales.filter(sale => {
      const saleDate = new Date(sale.date);
      return saleDate.getMonth() === currentMonth && 
             saleDate.getFullYear() === currentYear;
    });

    const monthlyRevenue = monthlySales
      .filter(sale => sale.status === 'completed')
      .reduce((sum, sale) => sum + sale.amount, 0);

    const receivedAmount = monthlySales
      .filter(sale => sale.status === 'completed')
      .reduce((sum, sale) => sum + sale.amount, 0);

    const pendingAmount = monthlySales
      .filter(sale => sale.status === 'pending')
      .reduce((sum, sale) => sum + sale.amount, 0);

    return {
      totalSuppliers,
      activeSuppliers,
      monthlyRevenue,
      receivedAmount,
      pendingAmount,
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

  const supplierGrowth = stats.totalSuppliers > 0 ? 
    ((stats.activeSuppliers / stats.totalSuppliers) * 100) - 100 : 0;

  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
      <StatCard
        title="Total Suppliers"
        value={stats.totalSuppliers}
        change={{
          value: Math.abs(supplierGrowth),
          type: supplierGrowth >= 0 ? 'increase' : 'decrease'
        }}
        icon={<Users className="w-4 h-4" />}
        description="All registered suppliers"
      />
      
      <StatCard
        title="Active Suppliers"
        value={stats.activeSuppliers}
        icon={<UserCheck className="w-4 h-4" />}
        description="Currently active"
      />

      <StatCard
        title="Monthly Revenue"
        value={formatCurrency(stats.monthlyRevenue)}
        change={{
          value: 12.5,
          type: 'increase'
        }}
        icon={<TrendingUp className="w-4 h-4" />}
        description="This month's total"
      />

      <StatCard
        title="Received Amount"
        value={formatCurrency(stats.receivedAmount)}
        icon={<DollarSign className="w-4 h-4" />}
        description="Completed payments"
      />

      <StatCard
        title="Pending Amount"
        value={formatCurrency(stats.pendingAmount)}
        icon={<TrendingDown className="w-4 h-4" />}
        description="Outstanding payments"
        className="border-warning/20"
      />
    </div>
  );
}