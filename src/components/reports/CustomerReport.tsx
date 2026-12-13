import { useReportData } from "@/hooks/useReportData";
import { PartyFilter, ReportDates, useReportParams } from "./ReportFilters";
import { customerMatches, customerParties, partyMatches, inReportDates } from "@/lib/reportFilters";
import { CustomerStatement } from "./CustomerStatement";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Users, DollarSign, ShoppingCart, Download, TrendingUp, Award } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from "recharts";
import { Customer, Order } from "@/types";
import { settingsStorage } from "@/lib/storage";
import { loyaltyStorage } from "@/lib/loyaltyStorage";
import { exportToCSV } from "@/lib/export";
import { toast } from "@/hooks/use-toast";

export function CustomerReport() {
  const q = useReportData(); const { params, set } = useReportParams();
  const selected = params.get('customer') || 'all'; const search = params.get('customer-search') || '';
  const from = params.get('from') || ''; const to = params.get('to') || '';
  const data = q.data;
  const allParties = customerParties(data?.customers || [], data?.financialOrders || []);
  const parties = allParties.filter(p => (selected === 'all' || p.id === selected) && (selected !== 'all' || partyMatches(p,search)));
  const orders = (data?.orders || []).filter(o => !['cancelled', 'draft'].includes(o.status) && o.paymentStatus !== 'refunded' && inReportDates(o.createdAt,from,to) && customerMatches(o,selected) && (selected !== 'all' || !search || parties.some(p => customerMatches(o,p.id))));
  const customers: Customer[] = parties.map(p => { const sales = orders.filter(o => customerMatches(o,p.id)); return { ...p, totalOrders: sales.length, totalSpent: sales.reduce((n,o) => n+o.total,0), createdAt: '', updatedAt: '' }; });
  const settings = settingsStorage.get();

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: settings.currency,
    }).format(amount);
  };

  // Calculate metrics
  const totalCustomers = customers.length;
  const totalRevenue = orders.reduce((sum, o) => sum + o.total, 0);
  const averageCustomerValue = totalCustomers > 0 ? totalRevenue / totalCustomers : 0;
  const totalOrders = orders.length;
  const averageOrdersPerCustomer = totalCustomers > 0 ? totalOrders / totalCustomers : 0;

  // Top customers by revenue
  const topCustomers = [...customers]
    .sort((a, b) => b.totalSpent - a.totalSpent)
    .slice(0, 10)
    .map(c => ({
      name: c.name,
      revenue: c.totalSpent,
      orders: c.totalOrders,
    }));

  const COLORS = ['hsl(var(--primary))', 'hsl(var(--accent))', 'hsl(var(--success))', 'hsl(var(--warning))', 'hsl(var(--info))'];

  // Customer segments by spending
  const customerSegments = [
    { segment: 'High Value', count: customers.filter(c => c.totalSpent > 1000).length, color: COLORS[0] },
    { segment: 'Medium Value', count: customers.filter(c => c.totalSpent >= 500 && c.totalSpent <= 1000).length, color: COLORS[1] },
    { segment: 'Low Value', count: customers.filter(c => c.totalSpent < 500).length, color: COLORS[2] },
  ].filter(s => s.count > 0);

  // Customer activity by orders
  const customersByOrders = [
    { range: '10+ Orders', count: customers.filter(c => c.totalOrders >= 10).length },
    { range: '5-9 Orders', count: customers.filter(c => c.totalOrders >= 5 && c.totalOrders < 10).length },
    { range: '2-4 Orders', count: customers.filter(c => c.totalOrders >= 2 && c.totalOrders < 5).length },
    { range: '1 Order', count: customers.filter(c => c.totalOrders === 1).length },
  ].filter(item => item.count > 0);

  // Loyalty tier distribution
  const loyaltyDistribution = customers.reduce((acc, customer) => {
    const loyalty = loyaltyStorage.getCustomerLoyalty(customer.id);
    const tier = loyaltyStorage.getTierByPoints(loyalty.totalPoints);
    
    const existing = acc.find(t => t.tier === tier.name);
    if (existing) {
      existing.count += 1;
    } else {
      acc.push({ tier: tier.name, count: 1, color: tier.color });
    }
    return acc;
  }, [] as Array<{ tier: string; count: number; color: string }>);

  const handleExport = () => {
    const reportData = customers.map(c => {
      const loyalty = loyaltyStorage.getCustomerLoyalty(c.id);
      const tier = loyaltyStorage.getTierByPoints(loyalty.totalPoints);
      
      return {
        name: c.name,
        email: c.email || '',
        phone: c.phone || '',
        totalOrders: c.totalOrders,
        totalSpent: c.totalSpent.toFixed(2),
        averageOrderValue: c.totalOrders > 0 ? (c.totalSpent / c.totalOrders).toFixed(2) : '0.00',
        loyaltyPoints: loyalty.totalPoints,
        loyaltyTier: tier.name,
        createdAt: c.createdAt,
      };
    });

    const success = exportToCSV(reportData, 'customer_report');
    
    if (success) {
      toast({
        title: "Report Exported",
        description: "Customer report has been exported successfully.",
      });
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold flex items-center gap-2">
            <Users className="h-6 w-6" />
            Customer Analysis
          </h2>
          <p className="text-muted-foreground">Customer behavior, segmentation, and insights</p>
        </div>
        <Button variant="outline" size="sm" onClick={handleExport} className="gap-2">
          <Download className="h-4 w-4" />
          Export Report
        </Button>
      </div>

      {q.isError && <p role="alert">Could not read report records: {q.error.message}</p>}
      <PartyFilter kind="Customer" parties={allParties} extra={{ id: 'walk-in', name: 'Walk-in (unnamed)' }} />
      <ReportDates />
      <p className="text-sm text-muted-foreground">Spend and order counts follow the selected dates. Receivable Amount and loyalty points are current, across all dates.</p>
      <CustomerStatement parties={parties} selected={selected} orders={orders} financialOrders={data?.financialOrders || []} payments={data?.payments || []} from={from} to={to} currency={settings.currency} onSelect={id => set('customer',id)} />
      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="hover:shadow-card-custom transition-shadow">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Total Customers</p>
                <p className="text-2xl font-bold">{totalCustomers}</p>
                <p className="text-xs text-muted-foreground mt-1">Matching customers</p>
              </div>
              <div className="p-2 bg-gradient-primary rounded-lg">
                <Users className="h-6 w-6 text-primary-foreground" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="hover:shadow-card-custom transition-shadow">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Avg Customer Value</p>
                <p className="text-2xl font-bold">{formatCurrency(averageCustomerValue)}</p>
                <p className="text-xs text-muted-foreground mt-1">Selected period</p>
              </div>
              <div className="p-2 bg-gradient-success rounded-lg">
                <DollarSign className="h-6 w-6 text-success-foreground" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="hover:shadow-card-custom transition-shadow">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Avg Orders/Customer</p>
                <p className="text-2xl font-bold">{averageOrdersPerCustomer.toFixed(1)}</p>
                <p className="text-xs text-muted-foreground mt-1">Purchase frequency</p>
              </div>
              <div className="p-2 bg-accent rounded-lg">
                <ShoppingCart className="h-6 w-6 text-accent-foreground" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="hover:shadow-card-custom transition-shadow">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Total Revenue</p>
                <p className="text-2xl font-bold">{formatCurrency(totalRevenue)}</p>
                <p className="text-xs text-muted-foreground mt-1">Selected customers and dates</p>
              </div>
              <div className="p-2 bg-gradient-business rounded-lg">
                <TrendingUp className="h-6 w-6 text-primary-foreground" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Customer Segments */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-5 w-5" />
              Customer Segments by Spending
            </CardTitle>
          </CardHeader>
          <CardContent>
            {customerSegments.length > 0 ? (
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie
                    data={customerSegments}
                    cx="50%"
                    cy="50%"
                    outerRadius={100}
                    fill="#8884d8"
                    dataKey="count"
                    label={({ segment, percent }) => `${segment} (${(percent * 100).toFixed(0)}%)`}
                  >
                    {customerSegments.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'hsl(var(--card))',
                      border: '1px solid hsl(var(--border))',
                      borderRadius: '8px',
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex items-center justify-center h-[300px] text-muted-foreground">
                No data available
              </div>
            )}
          </CardContent>
        </Card>

        {/* Loyalty Distribution */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Award className="h-5 w-5" />
              Loyalty Tier Distribution
            </CardTitle>
          </CardHeader>
          <CardContent>
            {loyaltyDistribution.length > 0 ? (
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={loyaltyDistribution}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis
                    dataKey="tier"
                    tick={{ fontSize: 12 }}
                    stroke="hsl(var(--muted-foreground))"
                  />
                  <YAxis
                    tick={{ fontSize: 12 }}
                    stroke="hsl(var(--muted-foreground))"
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'hsl(var(--card))',
                      border: '1px solid hsl(var(--border))',
                      borderRadius: '8px',
                    }}
                  />
                  <Bar dataKey="count" fill="hsl(var(--primary))" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex items-center justify-center h-[300px] text-muted-foreground">
                No data available
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Customer Activity */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShoppingCart className="h-5 w-5" />
            Customer Activity by Order Count
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={customersByOrders}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis
                dataKey="range"
                tick={{ fontSize: 12 }}
                stroke="hsl(var(--muted-foreground))"
              />
              <YAxis
                tick={{ fontSize: 12 }}
                stroke="hsl(var(--muted-foreground))"
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: 'hsl(var(--card))',
                  border: '1px solid hsl(var(--border))',
                  borderRadius: '8px',
                }}
              />
              <Bar dataKey="count" fill="hsl(var(--accent))" radius={[8, 8, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {/* Top Customers */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <TrendingUp className="h-5 w-5" />
            Top 10 Customers by Revenue
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={400}>
            <BarChart data={topCustomers} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis
                type="number"
                tick={{ fontSize: 12 }}
                stroke="hsl(var(--muted-foreground))"
              />
              <YAxis
                dataKey="name"
                type="category"
                width={150}
                tick={{ fontSize: 11 }}
                stroke="hsl(var(--muted-foreground))"
              />
              <Tooltip
                formatter={(value: number, name: string) => [
                  name === 'revenue' ? formatCurrency(value) : value,
                  name === 'revenue' ? 'Total Spent' : 'Orders'
                ]}
                contentStyle={{
                  backgroundColor: 'hsl(var(--card))',
                  border: '1px solid hsl(var(--border))',
                  borderRadius: '8px',
                }}
              />
              <Bar dataKey="revenue" fill="hsl(var(--primary))" radius={[0, 8, 8, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>
    </div>
  );
}
