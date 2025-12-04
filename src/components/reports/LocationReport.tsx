import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Location, StockTransfer, Product } from "@/types";
import { locationStorage, transferStorage, productLocationStorage } from "@/lib/locationStorage";
import { productStorage, settingsStorage } from "@/lib/storage";
import { getCurrencyInfo } from "@/lib/currencies";
import { MapPin, ArrowLeftRight, Package, TrendingUp } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from "recharts";

const COLORS = ['hsl(220, 80%, 55%)', 'hsl(150, 70%, 45%)', 'hsl(45, 90%, 50%)', 'hsl(0, 75%, 55%)', 'hsl(280, 70%, 55%)'];

export function LocationReport() {
  const [locations, setLocations] = useState<Location[]>([]);
  const [transfers, setTransfers] = useState<StockTransfer[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [selectedLocation, setSelectedLocation] = useState<string>("all");
  const settings = settingsStorage.get();
  const currency = getCurrencyInfo(settings.currency);

  useEffect(() => {
    setLocations(locationStorage.getAll());
    setTransfers(transferStorage.getAll());
    setProducts(productStorage.getAll());
  }, []);

  const formatCurrency = (amount: number) => {
    return `${currency?.symbol || '$'}${amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  // Calculate transfer statistics
  const transferStats = {
    total: transfers.length,
    pending: transfers.filter(t => t.status === 'pending').length,
    approved: transfers.filter(t => t.status === 'approved').length,
    rejected: transfers.filter(t => t.status === 'rejected').length,
  };

  // Transfers by location
  const transfersByLocation = locations.map(location => {
    const outgoing = transfers.filter(t => t.fromLocationId === location.id).length;
    const incoming = transfers.filter(t => t.toLocationId === location.id).length;
    return {
      name: location.name,
      outgoing,
      incoming,
      total: outgoing + incoming,
    };
  });

  // Transfer status distribution
  const statusDistribution = [
    { name: 'Pending', value: transferStats.pending, color: 'hsl(45, 90%, 50%)' },
    { name: 'Approved', value: transferStats.approved, color: 'hsl(150, 70%, 45%)' },
    { name: 'Rejected', value: transferStats.rejected, color: 'hsl(0, 75%, 55%)' },
  ].filter(item => item.value > 0);

  // Products at each location (for display purposes using product-location mapping)
  const productMappings = productLocationStorage.getAll();
  const locationProductCounts = locations.map(location => {
    const productIds = productMappings.filter(m => m.locationId === location.id).map(m => m.productId);
    const locationProducts = products.filter(p => productIds.includes(p.id));
    const totalValue = locationProducts.reduce((sum, p) => sum + (p.stock * p.cost), 0);
    return {
      name: location.name,
      productCount: locationProducts.length,
      totalValue,
    };
  });

  // Filter transfers by selected location
  const filteredTransfers = selectedLocation === "all"
    ? transfers
    : transfers.filter(t => t.fromLocationId === selectedLocation || t.toLocationId === selectedLocation);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-2xl font-bold">Location Report</h2>
          <p className="text-muted-foreground">Multi-location inventory insights and transfer analytics</p>
        </div>
        <Select value={selectedLocation} onValueChange={setSelectedLocation}>
          <SelectTrigger className="w-[200px]">
            <SelectValue placeholder="All Locations" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Locations</SelectItem>
            {locations.map(location => (
              <SelectItem key={location.id} value={location.id}>
                {location.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card className="bg-gradient-to-br from-blue-500/10 to-blue-600/5 border-blue-500/20">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Total Locations</CardTitle>
            <MapPin className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{locations.length}</div>
            <p className="text-xs text-muted-foreground">
              {locations.filter(l => l.isActive).length} active
            </p>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-green-500/10 to-green-600/5 border-green-500/20">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Total Transfers</CardTitle>
            <ArrowLeftRight className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{transferStats.total}</div>
            <p className="text-xs text-muted-foreground">
              {transferStats.pending} pending approval
            </p>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-yellow-500/10 to-yellow-600/5 border-yellow-500/20">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Approved Transfers</CardTitle>
            <TrendingUp className="h-4 w-4 text-yellow-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{transferStats.approved}</div>
            <p className="text-xs text-muted-foreground">
              {transferStats.total > 0 ? ((transferStats.approved / transferStats.total) * 100).toFixed(0) : 0}% approval rate
            </p>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-purple-500/10 to-purple-600/5 border-purple-500/20">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Products Tracked</CardTitle>
            <Package className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{productMappings.length}</div>
            <p className="text-xs text-muted-foreground">
              Across {locations.length} locations
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Charts */}
      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Transfers by Location</CardTitle>
            <CardDescription>Incoming vs outgoing transfers</CardDescription>
          </CardHeader>
          <CardContent>
            {transfersByLocation.length > 0 ? (
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={transfersByLocation}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="name" tick={{ fill: 'hsl(var(--muted-foreground))' }} />
                  <YAxis tick={{ fill: 'hsl(var(--muted-foreground))' }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'hsl(var(--card))',
                      border: '1px solid hsl(var(--border))',
                      borderRadius: '8px',
                    }}
                  />
                  <Bar dataKey="incoming" name="Incoming" fill="hsl(150, 70%, 45%)" />
                  <Bar dataKey="outgoing" name="Outgoing" fill="hsl(0, 75%, 55%)" />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-[300px] flex items-center justify-center text-muted-foreground">
                No transfer data available
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Transfer Status Distribution</CardTitle>
            <CardDescription>Overview of transfer request statuses</CardDescription>
          </CardHeader>
          <CardContent>
            {statusDistribution.length > 0 ? (
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie
                    data={statusDistribution}
                    cx="50%"
                    cy="50%"
                    labelLine={false}
                    label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                    outerRadius={100}
                    fill="#8884d8"
                    dataKey="value"
                  >
                    {statusDistribution.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-[300px] flex items-center justify-center text-muted-foreground">
                No transfer data available
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Locations Summary Table */}
      <Card>
        <CardHeader>
          <CardTitle>Locations Summary</CardTitle>
          <CardDescription>Overview of all locations and their inventory</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Location</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Products</TableHead>
                <TableHead>Total Value</TableHead>
                <TableHead>Transfers</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {locations.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                    No locations configured
                  </TableCell>
                </TableRow>
              ) : (
                locations.map((location, index) => {
                  const stats = locationProductCounts[index];
                  const transferCount = transfersByLocation[index]?.total || 0;
                  return (
                    <TableRow key={location.id}>
                      <TableCell className="font-medium">{location.name}</TableCell>
                      <TableCell>
                        <Badge variant={location.isActive ? "default" : "secondary"}>
                          {location.isActive ? "Active" : "Inactive"}
                        </Badge>
                      </TableCell>
                      <TableCell>{stats?.productCount || 0}</TableCell>
                      <TableCell>{formatCurrency(stats?.totalValue || 0)}</TableCell>
                      <TableCell>{transferCount}</TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Recent Transfers */}
      <Card>
        <CardHeader>
          <CardTitle>Recent Transfers</CardTitle>
          <CardDescription>
            {selectedLocation === "all" ? "All locations" : locations.find(l => l.id === selectedLocation)?.name}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Transfer #</TableHead>
                <TableHead>Product</TableHead>
                <TableHead>From</TableHead>
                <TableHead>To</TableHead>
                <TableHead>Quantity</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredTransfers.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                    No transfers found
                  </TableCell>
                </TableRow>
              ) : (
                filteredTransfers.slice(0, 10).map((transfer) => (
                  <TableRow key={transfer.id}>
                    <TableCell className="font-mono text-sm">{transfer.transferNumber}</TableCell>
                    <TableCell>{transfer.productName}</TableCell>
                    <TableCell>{transfer.fromLocationName}</TableCell>
                    <TableCell>{transfer.toLocationName}</TableCell>
                    <TableCell>{transfer.quantity}</TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          transfer.status === 'approved' ? 'default' :
                          transfer.status === 'rejected' ? 'destructive' : 'secondary'
                        }
                      >
                        {transfer.status}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
