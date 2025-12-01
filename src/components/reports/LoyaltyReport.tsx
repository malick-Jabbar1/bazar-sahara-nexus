import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Award, TrendingUp, Users, Download, Gift, Star } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line, PieChart, Pie, Cell } from "recharts";
import { Customer, LoyaltyTransaction } from "@/types";
import { customerStorage, settingsStorage } from "@/lib/storage";
import { loyaltyStorage } from "@/lib/loyaltyStorage";
import { exportToCSV } from "@/lib/export";
import { toast } from "@/hooks/use-toast";
import { format } from "date-fns";

export function LoyaltyReport() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [transactions, setTransactions] = useState<LoyaltyTransaction[]>([]);
  const settings = settingsStorage.get();

  useEffect(() => {
    setCustomers(customerStorage.getAll());
    setTransactions(loyaltyStorage.getTransactions());
  }, []);

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: settings.currency,
    }).format(amount);
  };

  // Calculate metrics
  const tiers = loyaltyStorage.getTiers();
  const totalPointsEarned = transactions.filter(t => t.type === 'earned').reduce((sum, t) => sum + t.points, 0);
  const totalPointsRedeemed = transactions.filter(t => t.type === 'redeemed').reduce((sum, t) => sum + t.points, 0);
  const activePoints = totalPointsEarned - totalPointsRedeemed;
  const redemptionRate = totalPointsEarned > 0 ? (totalPointsRedeemed / totalPointsEarned) * 100 : 0;

  // Tier distribution
  const tierDistribution = customers.map(customer => {
    const loyalty = loyaltyStorage.getCustomerLoyalty(customer.id);
    const tier = loyaltyStorage.getTierByPoints(loyalty.totalPoints);
    return { tier: tier.name, color: tier.color };
  }).reduce((acc, { tier, color }) => {
    const existing = acc.find(t => t.tier === tier);
    if (existing) {
      existing.count += 1;
    } else {
      acc.push({ tier, count: 1, color });
    }
    return acc;
  }, [] as Array<{ tier: string; count: number; color: string }>);

  // Points activity over time
  const pointsActivity = transactions
    .reduce((acc, transaction) => {
      const date = format(new Date(transaction.createdAt), 'MMM dd');
      const existing = acc.find(item => item.date === date);
      
      if (existing) {
        if (transaction.type === 'earned') {
          existing.earned += transaction.points;
        } else {
          existing.redeemed += transaction.points;
        }
      } else {
        acc.push({
          date,
          earned: transaction.type === 'earned' ? transaction.points : 0,
          redeemed: transaction.type === 'redeemed' ? transaction.points : 0,
        });
      }
      
      return acc;
    }, [] as Array<{ date: string; earned: number; redeemed: number }>)
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
    .slice(-14);

  // Top loyalty customers
  const topLoyaltyCustomers = customers
    .map(customer => {
      const loyalty = loyaltyStorage.getCustomerLoyalty(customer.id);
      const tier = loyaltyStorage.getTierByPoints(loyalty.totalPoints);
      return {
        name: customer.name,
        points: loyalty.totalPoints,
        lifetimePoints: loyalty.lifetimePoints,
        tier: tier.name,
        tierColor: tier.color,
      };
    })
    .sort((a, b) => b.lifetimePoints - a.lifetimePoints)
    .slice(0, 10);

  // Points vs spending correlation
  const pointsVsSpending = customers.map(customer => {
    const loyalty = loyaltyStorage.getCustomerLoyalty(customer.id);
    return {
      name: customer.name.split(' ')[0],
      points: loyalty.totalPoints,
      spent: customer.totalSpent,
    };
  }).sort((a, b) => b.spent - a.spent).slice(0, 15);

  const COLORS = ['hsl(var(--primary))', 'hsl(var(--accent))', 'hsl(var(--success))', 'hsl(var(--warning))'];

  const handleExport = () => {
    const reportData = customers.map(c => {
      const loyalty = loyaltyStorage.getCustomerLoyalty(c.id);
      const tier = loyaltyStorage.getTierByPoints(loyalty.totalPoints);
      const customerTransactions = loyaltyStorage.getCustomerTransactions(c.id);
      const earned = customerTransactions.filter(t => t.type === 'earned').reduce((sum, t) => sum + t.points, 0);
      const redeemed = customerTransactions.filter(t => t.type === 'redeemed').reduce((sum, t) => sum + t.points, 0);
      
      return {
        name: c.name,
        currentPoints: loyalty.totalPoints,
        lifetimePoints: loyalty.lifetimePoints,
        pointsEarned: earned,
        pointsRedeemed: redeemed,
        tier: tier.name,
        totalSpent: c.totalSpent.toFixed(2),
        totalOrders: c.totalOrders,
      };
    });

    const success = exportToCSV(reportData, 'loyalty_report');
    
    if (success) {
      toast({
        title: "Report Exported",
        description: "Loyalty program report has been exported successfully.",
      });
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold flex items-center gap-2">
            <Award className="h-6 w-6" />
            Loyalty Program Analysis
          </h2>
          <p className="text-muted-foreground">Program performance, engagement, and rewards</p>
        </div>
        <Button variant="outline" size="sm" onClick={handleExport} className="gap-2">
          <Download className="h-4 w-4" />
          Export Report
        </Button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="hover:shadow-card-custom transition-shadow">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Total Points Earned</p>
                <p className="text-2xl font-bold">{totalPointsEarned.toLocaleString()}</p>
                <p className="text-xs text-muted-foreground mt-1">All time</p>
              </div>
              <div className="p-2 bg-gradient-primary rounded-lg">
                <Star className="h-6 w-6 text-primary-foreground" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="hover:shadow-card-custom transition-shadow">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Points Redeemed</p>
                <p className="text-2xl font-bold">{totalPointsRedeemed.toLocaleString()}</p>
                <p className="text-xs text-muted-foreground mt-1">Total value: {formatCurrency(totalPointsRedeemed / 100)}</p>
              </div>
              <div className="p-2 bg-gradient-success rounded-lg">
                <Gift className="h-6 w-6 text-success-foreground" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="hover:shadow-card-custom transition-shadow">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Active Points</p>
                <p className="text-2xl font-bold">{activePoints.toLocaleString()}</p>
                <p className="text-xs text-muted-foreground mt-1">Currently available</p>
              </div>
              <div className="p-2 bg-accent rounded-lg">
                <Award className="h-6 w-6 text-accent-foreground" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="hover:shadow-card-custom transition-shadow">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Redemption Rate</p>
                <p className="text-2xl font-bold">{redemptionRate.toFixed(1)}%</p>
                <p className="text-xs text-muted-foreground mt-1">Points used</p>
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
        {/* Tier Distribution */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Award className="h-5 w-5" />
              Loyalty Tier Distribution
            </CardTitle>
          </CardHeader>
          <CardContent>
            {tierDistribution.length > 0 ? (
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie
                    data={tierDistribution}
                    cx="50%"
                    cy="50%"
                    outerRadius={100}
                    fill="#8884d8"
                    dataKey="count"
                    label={({ tier, percent }) => `${tier} (${(percent * 100).toFixed(0)}%)`}
                  >
                    {tierDistribution.map((entry, index) => (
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

        {/* Points Activity */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5" />
              Points Activity (Last 14 Days)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={pointsActivity}>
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
                />
                <Line
                  type="monotone"
                  dataKey="earned"
                  stroke="hsl(var(--primary))"
                  strokeWidth={2}
                  name="Earned"
                />
                <Line
                  type="monotone"
                  dataKey="redeemed"
                  stroke="hsl(var(--accent))"
                  strokeWidth={2}
                  name="Redeemed"
                />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Top Loyalty Customers */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="h-5 w-5" />
            Top 10 Loyalty Program Members
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {topLoyaltyCustomers.map((customer, index) => (
              <div key={index} className="flex items-center justify-between p-4 border rounded-lg hover:bg-muted/50 transition-colors">
                <div className="flex items-center gap-4">
                  <div className="flex items-center justify-center w-8 h-8 rounded-full bg-primary/10 text-primary font-bold">
                    {index + 1}
                  </div>
                  <div>
                    <p className="font-medium">{customer.name}</p>
                    <p className="text-sm text-muted-foreground">
                      Lifetime: {customer.lifetimePoints.toLocaleString()} pts
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <div className="text-right">
                    <p className="font-semibold">{customer.points.toLocaleString()} pts</p>
                    <p className="text-xs text-muted-foreground">Current</p>
                  </div>
                  <Badge
                    variant="outline"
                    style={{
                      borderColor: customer.tierColor,
                      color: customer.tierColor,
                    }}
                  >
                    {customer.tier}
                  </Badge>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Points vs Spending */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <TrendingUp className="h-5 w-5" />
            Top Customers: Points vs Spending
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={400}>
            <BarChart data={pointsVsSpending}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis
                dataKey="name"
                tick={{ fontSize: 12 }}
                stroke="hsl(var(--muted-foreground))"
              />
              <YAxis
                yAxisId="left"
                tick={{ fontSize: 12 }}
                stroke="hsl(var(--muted-foreground))"
              />
              <YAxis
                yAxisId="right"
                orientation="right"
                tick={{ fontSize: 12 }}
                stroke="hsl(var(--muted-foreground))"
              />
              <Tooltip
                formatter={(value: number, name: string) => [
                  name === 'spent' ? formatCurrency(value) : `${value} pts`,
                  name === 'spent' ? 'Total Spent' : 'Loyalty Points'
                ]}
                contentStyle={{
                  backgroundColor: 'hsl(var(--card))',
                  border: '1px solid hsl(var(--border))',
                  borderRadius: '8px',
                }}
              />
              <Bar yAxisId="left" dataKey="points" fill="hsl(var(--primary))" radius={[8, 8, 0, 0]} name="points" />
              <Bar yAxisId="right" dataKey="spent" fill="hsl(var(--accent))" radius={[8, 8, 0, 0]} name="spent" />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>
    </div>
  );
}
