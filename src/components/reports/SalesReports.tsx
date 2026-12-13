import { useReportData } from "@/hooks/useReportData";
import { PartyFilter, ReportDates, useReportParams } from "./ReportFilters";
import { customerMatches, customerParties, partyMatches, inReportDates, supplierOrders } from "@/lib/reportFilters";
import { salesProfit } from "@/lib/profitAnalysis";
import { ReportOrderTable } from "./ReportOrderTable";
import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Calendar, TrendingUp, DollarSign, Package, Users, FileText, Filter, Download, Percent } from "lucide-react";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar, PieChart, Pie, Cell } from "recharts";
import { Order, Product, Customer } from "@/types";
import { settingsStorage } from "@/lib/storage";
import { exportToCSV } from "@/lib/export";
import { toast } from "@/hooks/use-toast";
import { format, subDays, startOfMonth, endOfMonth, isWithinInterval } from "date-fns";

type DateRange = '7d' | '30d' | '90d' | 'month' | 'all';

interface SalesReportsProps {
  className?: string;
}

export function SalesReports({ className }: SalesReportsProps) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [products, setProducts] = useState<Product[]>([]);  
  const [customers, setCustomers] = useState<Customer[]>([]);
  const { params, set } = useReportParams();
  const dateRange = (params.get('sales-period') || '30d') as DateRange;
  const setDateRange = (v: DateRange) => set('sales-period', v);
  const q = useReportData();
  const supplier = params.get('supplier') || 'all';
  const customer = params.get('customer') || 'all';
  const from = params.get('from') || ''; const to = params.get('to') || '';
  const customerSearch = params.get('customer-search') || '';
  const supplierSearch = params.get('supplier-search') || '';
  const [filteredOrders, setFilteredOrders] = useState<Order[]>([]);
  
  const settings = settingsStorage.get();

  useEffect(() => {
    if (!q.data) return;
    setOrders(q.data.orders); setProducts(q.data.products); setCustomers(q.data.customers);
  }, [q.data]);

  useEffect(() => {
    filterOrdersByDateRange();
  }, [orders, products, dateRange, supplier, customer, from, to, customerSearch, supplierSearch, q.data]);

  const filterOrdersByDateRange = () => {
    const parties = customerParties(customers, orders);
    const customerIds = new Set(parties.filter(p => partyMatches(p, customerSearch)).map(p => p.id));
    let source = orders.filter(o => !['cancelled', 'draft'].includes(o.status) && o.paymentStatus !== 'refunded' && customerMatches(o, customer) && inReportDates(o.createdAt, from, to) && (customer !== 'all' || !customerSearch || parties.some(p => customerIds.has(p.id) && customerMatches(o, p.id))));
    source = supplierOrders(source, products, supplier);
    if (supplier === 'all' && supplierSearch) {
      const ids = new Set((q.data?.suppliers || []).filter(p => partyMatches(p, supplierSearch)).map(p => p.id));
      source = supplierOrders(source, products.filter(p => p.supplierId && ids.has(p.supplierId)).map(p => ({ ...p, supplierId: 'all-matching' })), 'all-matching');
    }
    const now = new Date();
    let startDate: Date;
    let endDate = now;

    if (from || to) { setFilteredOrders(source); return; }
    switch (dateRange) {
      case '7d':
        startDate = subDays(now, 7);
        break;
      case '30d':
        startDate = subDays(now, 30);
        break;
      case '90d':
        startDate = subDays(now, 90);
        break;
      case 'month':
        startDate = startOfMonth(now);
        endDate = endOfMonth(now);
        break;
      case 'all':
      default:
        setFilteredOrders(source);
        return;
    }

    const filtered = source.filter(order => {
      const orderDate = new Date(order.createdAt);
      return isWithinInterval(orderDate, { start: startDate, end: endDate });
    });

    setFilteredOrders(filtered);
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: settings.currency,
    }).format(amount);
  };

  // Calculate metrics
  const totalRevenue = filteredOrders.reduce((sum, order) => sum + order.total, 0);
  const totalOrders = filteredOrders.length;
  const averageOrderValue = totalOrders > 0 ? totalRevenue / totalOrders : 0;
  const totalProductsSold = filteredOrders.reduce((sum, order) => 
    sum + order.items.reduce((itemSum, item) => itemSum + item.quantity, 0), 0
  );

  // Prepare daily sales data for line chart
  const dailySalesData = filteredOrders.reduce((acc, order) => {
    const date = format(new Date(order.createdAt), 'MMM dd');
    const existing = acc.find(item => item.date === date);
    
    if (existing) {
      existing.revenue += order.total;
      existing.orders += 1;
    } else {
      acc.push({
        date,
        revenue: order.total,
        orders: 1,
      });
    }
    
    return acc;
  }, [] as Array<{ date: string; revenue: number; orders: number }>)
  .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
  .slice(-14); // Last 14 days

  // Top products data
  const productSales = filteredOrders.reduce((acc, order) => {
    order.items.forEach(item => {
      const existing = acc.find(p => p.productId === item.productId);
      if (existing) {
        existing.quantity += item.quantity;
        existing.revenue += item.total;
      } else {
        acc.push({
          productId: item.productId,
          productName: item.productName,
          quantity: item.quantity,
          revenue: item.total,
        });
      }
    });
    return acc;
  }, [] as Array<{ productId: string; productName: string; quantity: number; revenue: number }>)
  .sort((a, b) => b.revenue - a.revenue)
  .slice(0, 5);

  // Payment method distribution
  const paymentMethodData = filteredOrders.reduce((acc, order) => {
    const method = order.paymentMethod || 'cash';
    const existing = acc.find(p => p.method === method);
    if (existing) {
      existing.count += 1;
      existing.revenue += order.total;
    } else {
      acc.push({
        method: method.charAt(0).toUpperCase() + method.slice(1),
        count: 1,
        revenue: order.total,
      });
    }
    return acc;
  }, [] as Array<{ method: string; count: number; revenue: number }>);

  // Top customers data
  const customerPurchases = filteredOrders.reduce((acc, order) => {
    if (!order.customerId) return acc;
    
    const existing = acc.find(c => c.customerId === order.customerId);
    if (existing) {
      existing.orders += 1;
      existing.revenue += order.total;
    } else {
      acc.push({
        customerId: order.customerId,
        customerName: order.customerName || 'Unknown',
        orders: 1,
        revenue: order.total,
      });
    }
    return acc;
  }, [] as Array<{ customerId: string; customerName: string; orders: number; revenue: number }>)
  .sort((a, b) => b.revenue - a.revenue)
  .slice(0, 5);

  // Category performance
  const categoryPerformance = filteredOrders.reduce((acc, order) => {
    order.items.forEach(item => {
      const product = products.find(p => p.id === item.productId);
      const category = product?.category || 'Uncategorized';
      
      const existing = acc.find(c => c.category === category);
      if (existing) {
        existing.revenue += item.total;
        existing.quantity += item.quantity;
      } else {
        acc.push({
          category,
          revenue: item.total,
          quantity: item.quantity,
        });
      }
    });
    return acc;
  }, [] as Array<{ category: string; revenue: number; quantity: number }>)
  .sort((a, b) => b.revenue - a.revenue);

  // Order status breakdown
  const orderStatusData = filteredOrders.reduce((acc, order) => {
    const status = order.status.charAt(0).toUpperCase() + order.status.slice(1);
    const existing = acc.find(s => s.status === status);
    if (existing) {
      existing.count += 1;
    } else {
      acc.push({
        status,
        count: 1,
      });
    }
    return acc;
  }, [] as Array<{ status: string; count: number }>);

  // Historical costs only; never substitute today's catalog cost.
  const profit = salesProfit(filteredOrders, [], 'all');
  const totalProfit = profit.profit;
  const profitMargin = profit.margin;

  const COLORS = ['hsl(var(--primary))', 'hsl(var(--accent))', 'hsl(var(--success))', 'hsl(var(--warning))', 'hsl(var(--info))'];

  const getDateRangeLabel = () => {
    if (from || to) return `${from || 'Start'} to ${to || 'Now'}`;
    switch (dateRange) {
      case '7d': return 'Last 7 Days';
      case '30d': return 'Last 30 Days';
      case '90d': return 'Last 90 Days';
      case 'month': return 'This Month';
      case 'all': return 'All Time';
      default: return 'Last 30 Days';
    }
  };

  const handleExportReport = () => {
    const reportData = filteredOrders.map(order => ({
      orderNumber: order.orderNumber,
      date: format(new Date(order.createdAt), 'yyyy-MM-dd HH:mm'),
      customer: order.customerName || 'Walk-in',
      items: order.items.map(i => `${i.productName} × ${i.quantity}`).join('; '),
      subtotal: order.subtotal.toFixed(2),
      tax: order.tax.toFixed(2),
      discount: order.discount.toFixed(2),
      total: order.total.toFixed(2),
      status: order.status,
      paymentMethod: order.paymentMethod,
    }));

    const success = exportToCSV(reportData, `sales_report_${dateRange}`);
    
    if (success) {
      toast({
        title: "Report Exported",
        description: `Sales report for ${getDateRangeLabel()} has been exported successfully.`,
      });
    } else {
      toast({
        title: "Export Failed",
        description: "Failed to export report. Please try again.",
        variant: "destructive",
      });
    }
  };

  return (
    <div className={`space-y-6 animate-fade-in ${className}`}>
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-2xl font-bold text-foreground flex items-center gap-2">
            <FileText className="h-6 w-6" />
            Sales Reports
          </h2>
          <p className="text-muted-foreground">Analyze your sales performance and trends</p>
        </div>
        
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleExportReport} className="gap-2">
            <Download className="h-4 w-4" />
            Export Report
          </Button>
          <Filter className="h-4 w-4 text-muted-foreground" />
          <Select value={dateRange} onValueChange={(value: DateRange) => setDateRange(value)}>
            <SelectTrigger className="w-[150px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="7d">Last 7 Days</SelectItem>
              <SelectItem value="30d">Last 30 Days</SelectItem>
              <SelectItem value="90d">Last 90 Days</SelectItem>
              <SelectItem value="month">This Month</SelectItem>
              <SelectItem value="all">All Time</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {q.isError && <p role="alert">Could not read report records: {q.error.message}</p>}
      <PartyFilter kind="Customer" parties={customerParties(customers, orders)} extra={{ id: 'walk-in', name: 'Walk-in (unnamed)' }} />
      <PartyFilter kind="Supplier" parties={q.data?.suppliers || []} extra={{ id: 'unassigned', name: 'Unassigned supplier' }} />
      <ReportDates />
      {(supplier !== 'all' || supplierSearch) && <p className="text-sm text-muted-foreground">Supplier sales use current catalog assignments, not historical sourcing. Only matching item amounts are included; invoice tax and discounts are allocated proportionally.</p>}
      <p className="text-xs text-muted-foreground">Profit uses recorded purchase prices, excludes tax and deducts discounts. This sales-period view does not subtract returns; see Profit &amp; Loss for return-adjusted totals.</p>
      <ReportOrderTable orders={filteredOrders} currency={settings.currency} />
      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
        <Card className="hover:shadow-card-custom transition-shadow">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Total Revenue</p>
                <p className="text-2xl font-bold text-foreground">{formatCurrency(totalRevenue)}</p>
                <p className="text-xs text-muted-foreground mt-1">{getDateRangeLabel()}</p>
              </div>
              <div className="p-2 bg-gradient-primary rounded-lg">
                <DollarSign className="h-6 w-6 text-primary-foreground" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="hover:shadow-card-custom transition-shadow">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Total Orders</p>
                <p className="text-2xl font-bold text-foreground">{totalOrders}</p>
                <p className="text-xs text-muted-foreground mt-1">{getDateRangeLabel()}</p>
              </div>
              <div className="p-2 bg-gradient-success rounded-lg">
                <FileText className="h-6 w-6 text-success-foreground" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="hover:shadow-card-custom transition-shadow">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Avg Order Value</p>
                <p className="text-2xl font-bold text-foreground">{formatCurrency(averageOrderValue)}</p>
                <p className="text-xs text-muted-foreground mt-1">Per Order</p>
              </div>
              <div className="p-2 bg-accent rounded-lg">
                <TrendingUp className="h-6 w-6 text-accent-foreground" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="hover:shadow-card-custom transition-shadow">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Products Sold</p>
                <p className="text-2xl font-bold text-foreground">{totalProductsSold}</p>
                <p className="text-xs text-muted-foreground mt-1">Total Units</p>
              </div>
              <div className="p-2 bg-gradient-business rounded-lg">
                <Package className="h-6 w-6 text-primary-foreground" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="hover:shadow-card-custom transition-shadow">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Profit Margin</p>
                <p className="text-2xl font-bold text-foreground">{profitMargin === null ? 'Unavailable' : `${profitMargin.toFixed(1)}%`}</p>
                <p className="text-xs text-muted-foreground mt-1">{totalProfit === null ? 'Purchase prices missing' : formatCurrency(totalProfit)}</p>
              </div>
              <div className="p-2 bg-gradient-success rounded-lg">
                <Percent className="h-6 w-6 text-success-foreground" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Daily Sales Trend */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5" />
              Daily Sales Trend
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={dailySalesData}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis 
                  dataKey="date" 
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
                  formatter={(value: number, name: string) => [
                    name === 'revenue' ? formatCurrency(value) : value,
                    name === 'revenue' ? 'Revenue' : 'Orders'
                  ]}
                />
                <Line 
                  type="monotone" 
                  dataKey="revenue" 
                  stroke="hsl(var(--primary))" 
                  strokeWidth={3}
                  dot={{ fill: 'hsl(var(--primary))', strokeWidth: 2, r: 4 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Payment Methods */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <DollarSign className="h-5 w-5" />
              Payment Methods
            </CardTitle>
          </CardHeader>
          <CardContent>
            {paymentMethodData.length > 0 ? (
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie
                    data={paymentMethodData}
                    cx="50%"
                    cy="50%"
                    outerRadius={100}
                    fill="#8884d8"
                    dataKey="revenue"
                    label={({ method, percent }) => `${method} (${(percent * 100).toFixed(0)}%)`}
                  >
                    {paymentMethodData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip 
                    formatter={(value: number) => [formatCurrency(value), 'Revenue']}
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
                No payment data available
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Additional Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Category Performance */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Package className="h-5 w-5" />
              Category Performance
            </CardTitle>
          </CardHeader>
          <CardContent>
            {categoryPerformance.length > 0 ? (
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={categoryPerformance}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis 
                    dataKey="category" 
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
                    formatter={(value: number) => [formatCurrency(value), 'Revenue']}
                  />
                  <Bar dataKey="revenue" fill="hsl(var(--primary))" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex items-center justify-center h-[300px] text-muted-foreground">
                No category data available
              </div>
            )}
          </CardContent>
        </Card>

        {/* Order Status Breakdown */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5" />
              Order Status
            </CardTitle>
          </CardHeader>
          <CardContent>
            {orderStatusData.length > 0 ? (
              <div className="space-y-3">
                {orderStatusData.map((status, index) => (
                  <div key={status.status} className="flex items-center justify-between p-3 border rounded-lg">
                    <div className="flex items-center gap-3">
                      <div 
                        className="w-3 h-3 rounded-full" 
                        style={{ backgroundColor: COLORS[index % COLORS.length] }}
                      />
                      <span className="font-medium">{status.status}</span>
                    </div>
                    <Badge variant="outline">{status.count} orders</Badge>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex items-center justify-center h-[300px] text-muted-foreground">
                No order status data available
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Top Performers */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Top Products */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Package className="h-5 w-5" />
              Top Selling Products
            </CardTitle>
          </CardHeader>
          <CardContent>
            {productSales.length > 0 ? (
              <div className="space-y-4">
                {productSales.map((product, index) => (
                  <div key={product.productId} className="flex items-center justify-between p-4 border rounded-lg hover:bg-muted/50 transition-colors">
                    <div className="flex items-center gap-4">
                      <div className="flex items-center justify-center w-8 h-8 bg-primary/10 text-primary rounded font-semibold text-sm">
                        {index + 1}
                      </div>
                      <div>
                        <h4 className="font-medium">{product.productName}</h4>
                        <p className="text-sm text-muted-foreground">
                          {product.quantity} units sold
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-semibold">{formatCurrency(product.revenue)}</div>
                      <Badge variant="outline" className="mt-1">
                        {product.quantity} units
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8 text-muted-foreground">
                <Package className="h-12 w-12 mx-auto mb-2 opacity-50" />
                <p>No product sales data available</p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Top Customers */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-5 w-5" />
              Top Customers
            </CardTitle>
          </CardHeader>
          <CardContent>
            {customerPurchases.length > 0 ? (
              <div className="space-y-4">
                {customerPurchases.map((customer, index) => (
                  <div key={customer.customerId} className="flex items-center justify-between p-4 border rounded-lg hover:bg-muted/50 transition-colors">
                    <div className="flex items-center gap-4">
                      <div className="flex items-center justify-center w-8 h-8 bg-accent/10 text-accent rounded font-semibold text-sm">
                        {index + 1}
                      </div>
                      <div>
                        <h4 className="font-medium">{customer.customerName}</h4>
                        <p className="text-sm text-muted-foreground">
                          {customer.orders} orders
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-semibold">{formatCurrency(customer.revenue)}</div>
                      <Badge variant="outline" className="mt-1">
                        {customer.orders} orders
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8 text-muted-foreground">
                <Users className="h-12 w-12 mx-auto mb-2 opacity-50" />
                <p>No customer data available</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}