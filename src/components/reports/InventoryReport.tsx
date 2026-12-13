import { useReportData } from "@/hooks/useReportData";
import { PartyFilter, useReportParams } from "./ReportFilters";
import { partyMatches } from "@/lib/reportFilters";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Package, AlertTriangle, TrendingDown, Download, DollarSign, Box } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from "recharts";
import { Product } from "@/types";
import { settingsStorage } from "@/lib/storage";
import { exportToCSV } from "@/lib/export";
import { toast } from "@/hooks/use-toast";

export function InventoryReport() {
  const q = useReportData(); const { params } = useReportParams();
  const supplier = params.get('supplier') || 'all'; const search = params.get('supplier-search') || '';
  const ids = new Set((q.data?.suppliers || []).filter(p => partyMatches(p, search)).map(p => p.id));
  const products = (q.data?.products || []).filter(p => (supplier === 'all' || (supplier === 'unassigned' ? !p.supplierId : p.supplierId === supplier)) && (supplier !== 'all' || !search || (p.supplierId && ids.has(p.supplierId))));
  const settings = settingsStorage.get();


  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: settings.currency,
    }).format(amount);
  };

  // Calculate metrics
  const totalProducts = products.length;
  const activeProducts = products.filter(p => p.isActive).length;
  const lowStockProducts = products.filter(p => p.stock <= p.minStock && p.isActive).length;
  const outOfStockProducts = products.filter(p => p.stock === 0 && p.isActive).length;
  const totalInventoryValue = products.reduce((sum, p) => sum + (p.stock * p.cost), 0);
  const totalRetailValue = products.reduce((sum, p) => sum + (p.stock * p.price), 0);
  const potentialProfit = totalRetailValue - totalInventoryValue;

  // Stock status distribution
  const stockStatusData = [
    { status: 'In Stock', count: products.filter(p => p.stock > p.minStock && p.isActive).length },
    { status: 'Low Stock', count: lowStockProducts },
    { status: 'Out of Stock', count: outOfStockProducts },
  ].filter(item => item.count > 0);

  // Top value products by inventory value
  const topValueProducts = products
    .map(p => ({
      name: p.name,
      value: p.stock * p.cost,
      stock: p.stock,
    }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 10);

  // Category distribution
  const categoryData = products.reduce((acc, product) => {
    const category = product.category || 'Uncategorized';
    const existing = acc.find(c => c.category === category);
    if (existing) {
      existing.count += 1;
      existing.value += product.stock * product.cost;
    } else {
      acc.push({
        category,
        count: 1,
        value: product.stock * product.cost,
      });
    }
    return acc;
  }, [] as Array<{ category: string; count: number; value: number }>)
  .sort((a, b) => b.value - a.value);

  const COLORS = ['hsl(var(--primary))', 'hsl(var(--accent))', 'hsl(var(--success))', 'hsl(var(--warning))', 'hsl(var(--info))'];

  const handleExport = () => {
    const reportData = products.map(p => ({
      name: p.name,
      sku: p.sku,
      category: p.category || 'Uncategorized',
      stock: p.stock,
      minStock: p.minStock,
      cost: p.cost.toFixed(2),
      price: p.price.toFixed(2),
      inventoryValue: (p.stock * p.cost).toFixed(2),
      retailValue: (p.stock * p.price).toFixed(2),
      status: p.stock === 0 ? 'Out of Stock' : p.stock <= p.minStock ? 'Low Stock' : 'In Stock',
      isActive: p.isActive ? 'Yes' : 'No',
    }));

    const success = exportToCSV(reportData, 'inventory_report');
    
    if (success) {
      toast({
        title: "Report Exported",
        description: "Inventory report has been exported successfully.",
      });
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold flex items-center gap-2">
            <Package className="h-6 w-6" />
            Inventory Analysis
          </h2>
          <p className="text-muted-foreground">Stock levels, valuation, and distribution</p>
        </div>
        <Button variant="outline" size="sm" onClick={handleExport} className="gap-2">
          <Download className="h-4 w-4" />
          Export Report
        </Button>
      </div>

      {q.isError && <p role="alert">Could not read report records: {q.error.message}</p>}
      <PartyFilter kind="Supplier" parties={q.data?.suppliers || []} extra={{ id: 'unassigned', name: 'Unassigned supplier' }} />
      {!products.length && <p role="status">No products match this supplier.</p>}
      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="hover:shadow-card-custom transition-shadow">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Total Products</p>
                <p className="text-2xl font-bold">{totalProducts}</p>
                <p className="text-xs text-muted-foreground mt-1">{activeProducts} active</p>
              </div>
              <div className="p-2 bg-gradient-primary rounded-lg">
                <Package className="h-6 w-6 text-primary-foreground" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="hover:shadow-card-custom transition-shadow">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Inventory Value</p>
                <p className="text-2xl font-bold">{formatCurrency(totalInventoryValue)}</p>
                <p className="text-xs text-muted-foreground mt-1">At cost</p>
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
                <p className="text-sm text-muted-foreground">Potential Profit</p>
                <p className="text-2xl font-bold">{formatCurrency(potentialProfit)}</p>
                <p className="text-xs text-muted-foreground mt-1">If all sold</p>
              </div>
              <div className="p-2 bg-accent rounded-lg">
                <TrendingDown className="h-6 w-6 text-accent-foreground" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="hover:shadow-card-custom transition-shadow border-warning/50">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Low/Out Stock</p>
                <p className="text-2xl font-bold text-warning">{lowStockProducts + outOfStockProducts}</p>
                <p className="text-xs text-muted-foreground mt-1">Needs attention</p>
              </div>
              <div className="p-2 bg-warning/10 rounded-lg">
                <AlertTriangle className="h-6 w-6 text-warning" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Stock Status Distribution */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Box className="h-5 w-5" />
              Stock Status Distribution
            </CardTitle>
          </CardHeader>
          <CardContent>
            {stockStatusData.length > 0 ? (
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie
                    data={stockStatusData}
                    cx="50%"
                    cy="50%"
                    outerRadius={100}
                    fill="#8884d8"
                    dataKey="count"
                    label={({ status, percent }) => `${status} (${(percent * 100).toFixed(0)}%)`}
                  >
                    {stockStatusData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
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

        {/* Category Distribution */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Package className="h-5 w-5" />
              Category Value Distribution
            </CardTitle>
          </CardHeader>
          <CardContent>
            {categoryData.length > 0 ? (
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={categoryData.slice(0, 6)}>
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
                    formatter={(value: number) => [formatCurrency(value), 'Value']}
                    contentStyle={{
                      backgroundColor: 'hsl(var(--card))',
                      border: '1px solid hsl(var(--border))',
                      borderRadius: '8px',
                    }}
                  />
                  <Bar dataKey="value" fill="hsl(var(--primary))" radius={[8, 8, 0, 0]} />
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

      {/* Top Value Products */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <DollarSign className="h-5 w-5" />
            Top 10 Products by Inventory Value
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={400}>
            <BarChart data={topValueProducts} layout="vertical">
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
                  name === 'value' ? formatCurrency(value) : value,
                  name === 'value' ? 'Inventory Value' : 'Stock'
                ]}
                contentStyle={{
                  backgroundColor: 'hsl(var(--card))',
                  border: '1px solid hsl(var(--border))',
                  borderRadius: '8px',
                }}
              />
              <Bar dataKey="value" fill="hsl(var(--accent))" radius={[0, 8, 8, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {/* Low Stock Alert */}
      {lowStockProducts > 0 && (
        <Card className="border-warning">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-warning">
              <AlertTriangle className="h-5 w-5" />
              Low Stock Alert
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {products
                .filter(p => p.stock <= p.minStock && p.stock > 0 && p.isActive)
                .slice(0, 10)
                .map(p => (
                  <div key={p.id} className="flex items-center justify-between p-3 border rounded-lg">
                    <div className="flex-1">
                      <p className="font-medium">{p.name}</p>
                      <p className="text-sm text-muted-foreground">SKU: {p.sku}</p>
                    </div>
                    <div className="text-right">
                      <Badge variant="outline" className="border-warning text-warning">
                        {p.stock} {p.unit}
                      </Badge>
                      <p className="text-xs text-muted-foreground mt-1">Min: {p.minStock}</p>
                    </div>
                  </div>
                ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
