import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { orderStorage, productStorage, settingsStorage } from "@/lib/storage";
import { useState, useEffect } from "react";
import { Award, Package } from "lucide-react";
import { useNavigate } from "react-router-dom";

interface ProductSales {
  productId: string;
  productName: string;
  quantity: number;
  revenue: number;
  orders: number;
}

export function TopProducts() {
  const [topProducts, setTopProducts] = useState<ProductSales[]>([]);
  const settings = settingsStorage.get();
  const navigate = useNavigate();

  useEffect(() => {
    const orders = orderStorage.getAll().filter(order => order.status !== 'cancelled');
    const productSalesMap = new Map<string, ProductSales>();

    // Aggregate product sales
    orders.forEach(order => {
      order.items.forEach(item => {
        const existing = productSalesMap.get(item.productId);
        if (existing) {
          existing.quantity += item.quantity;
          existing.revenue += item.total;
          existing.orders += 1;
        } else {
          productSalesMap.set(item.productId, {
            productId: item.productId,
            productName: item.productName,
            quantity: item.quantity,
            revenue: item.total,
            orders: 1,
          });
        }
      });
    });

    // Sort by revenue and get top 5
    const sorted = Array.from(productSalesMap.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 5);

    setTopProducts(sorted);
  }, []);

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: settings.currency,
    }).format(amount);
  };

  if (topProducts.length === 0) {
    return (
      <Card className="shadow-success bg-gradient-to-br from-[hsl(145,75%,25%/0.5)] to-[hsl(160,70%,30%/0.6)] backdrop-blur-sm border-success/30">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-white">
            <Award className="w-5 h-5" />
            Top Selling Products
          </CardTitle>
          <CardDescription className="text-white/80">
            Best performers by revenue
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8 text-white/70">
            <Package className="w-8 h-8 mx-auto mb-2 opacity-50" />
            <p className="text-sm">No sales data yet</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="shadow-success bg-gradient-to-br from-[hsl(145,75%,25%/0.5)] to-[hsl(160,70%,30%/0.6)] backdrop-blur-sm border-success/30">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-white">
          <Award className="w-5 h-5" />
          Top Selling Products
        </CardTitle>
        <CardDescription className="text-white/80">
          Best performers by revenue
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {topProducts.map((product, index) => (
            <div 
              key={product.productId} 
              className="flex items-center justify-between p-3 rounded-lg border hover:bg-muted/50 transition-colors cursor-pointer"
              onClick={() => navigate('/products')}
            >
              <div className="flex items-center gap-3 flex-1">
                <div className="flex items-center justify-center w-8 h-8 rounded-full bg-primary/10">
                  <span className="text-sm font-bold text-primary">#{index + 1}</span>
                </div>
                <div className="flex-1">
                  <p className="text-sm font-medium">{product.productName}</p>
                  <p className="text-xs text-muted-foreground">
                    {product.quantity} units sold in {product.orders} orders
                  </p>
                </div>
              </div>
              <div className="text-right">
                <p className="text-sm font-semibold">{formatCurrency(product.revenue)}</p>
                <Badge variant="secondary" className="text-xs mt-1">
                  Revenue
                </Badge>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}