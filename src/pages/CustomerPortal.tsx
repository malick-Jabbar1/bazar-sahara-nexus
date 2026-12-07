import { useState, useEffect } from "react";
import { useParams } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Award, Gift, Receipt, History, Store, Eye } from "lucide-react";
import { customerStorage, orderStorage } from "@/lib/storage";
import { loyaltyStorage } from "@/lib/loyaltyStorage";
import { redemptionStorage } from "@/lib/redemptionStorage";
import { settingsStorage } from "@/lib/storage";
import { Customer, Order, CustomerLoyalty, LoyaltyTier, LoyaltyTransaction, RedemptionRequest } from "@/types";
import { format } from "date-fns";
import { toast } from "sonner";
import { DigitalReceipt } from "@/components/loyalty/DigitalReceipt";

const POINTS_TO_CURRENCY_RATE = 100;

export default function CustomerPortal() {
  const { customerId } = useParams<{ customerId: string }>();
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [loyalty, setLoyalty] = useState<CustomerLoyalty | null>(null);
  const [tier, setTier] = useState<LoyaltyTier | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [transactions, setTransactions] = useState<LoyaltyTransaction[]>([]);
  const [redemptions, setRedemptions] = useState<RedemptionRequest[]>([]);
  const [pointsToRedeem, setPointsToRedeem] = useState<string>("");
  const [settings] = useState(settingsStorage.get());
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [receiptOpen, setReceiptOpen] = useState(false);

  useEffect(() => {
    if (customerId) {
      loadData();
    }
  }, [customerId]);

  const loadData = () => {
    if (!customerId) return;
    
    const foundCustomer = customerStorage.getAll().find(c => c.id === customerId);
    setCustomer(foundCustomer || null);
    
    if (foundCustomer) {
      const customerLoyalty = loyaltyStorage.getCustomerLoyalty(customerId);
      setLoyalty(customerLoyalty);
      setTier(loyaltyStorage.getTierByPoints(customerLoyalty.totalPoints));
      
      const customerOrders = orderStorage.getAll()
        .filter(o => o.customerId === customerId)
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      setOrders(customerOrders);
      
      setTransactions(loyaltyStorage.getCustomerTransactions(customerId));
      setRedemptions(redemptionStorage.getByCustomer(customerId));
    }
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: settings.currency || 'PKR',
    }).format(amount);
  };

  const handleRedemptionRequest = () => {
    const points = parseInt(pointsToRedeem);
    if (!points || points <= 0) {
      toast.error("Please enter valid points");
      return;
    }
    
    if (!loyalty || points > loyalty.totalPoints) {
      toast.error("Insufficient points");
      return;
    }

    const result = redemptionStorage.create(customerId!, customer!.name, points);
    if (result) {
      toast.success("Redemption request submitted!");
      setPointsToRedeem("");
      loadData();
    } else {
      toast.error("Failed to submit request");
    }
  };

  if (!customer) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 flex items-center justify-center p-4">
        <Card className="w-full max-w-md bg-slate-800/50 border-slate-700">
          <CardContent className="pt-6 text-center">
            <Store className="h-16 w-16 mx-auto text-muted-foreground mb-4" />
            <h2 className="text-xl font-semibold text-white mb-2">Customer Not Found</h2>
            <p className="text-muted-foreground">This loyalty portal link may be invalid or expired.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900">
      {/* Header */}
      <div className="bg-slate-800/50 border-b border-slate-700 p-4">
        <div className="container mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-full bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center">
              <Award className="h-5 w-5 text-white" />
            </div>
            <div>
              <h1 className="font-bold text-white">{settings.businessName || 'MJ Traders'}</h1>
              <p className="text-xs text-muted-foreground">Powered by Pioneer Digital Solutions</p>
            </div>
          </div>
        </div>
      </div>

      <div className="container mx-auto p-4 space-y-6 max-w-2xl">
        {/* Welcome Card */}
        <Card className="bg-gradient-to-br from-purple-600/30 to-pink-600/30 border-purple-500/30">
          <CardContent className="pt-6">
            <div className="flex items-center gap-4">
              <div className="h-16 w-16 rounded-full bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center text-2xl font-bold text-white">
                {customer.name.charAt(0)}
              </div>
              <div className="flex-1">
                <h2 className="text-xl font-bold text-white">{customer.name}</h2>
                {tier && (
                  <Badge 
                    className="mt-1"
                    style={{ backgroundColor: tier.color, color: '#fff' }}
                  >
                    {tier.name} Member
                  </Badge>
                )}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Points Summary */}
        <div className="grid grid-cols-2 gap-4">
          <Card className="bg-slate-800/50 border-slate-700">
            <CardContent className="pt-6 text-center">
              <Award className="h-8 w-8 mx-auto text-yellow-500 mb-2" />
              <p className="text-3xl font-bold text-white">{loyalty?.totalPoints || 0}</p>
              <p className="text-sm text-muted-foreground">Available Points</p>
            </CardContent>
          </Card>
          <Card className="bg-slate-800/50 border-slate-700">
            <CardContent className="pt-6 text-center">
              <Gift className="h-8 w-8 mx-auto text-green-500 mb-2" />
              <p className="text-3xl font-bold text-white">
                {formatCurrency((loyalty?.totalPoints || 0) / POINTS_TO_CURRENCY_RATE)}
              </p>
              <p className="text-sm text-muted-foreground">Redeemable Value</p>
            </CardContent>
          </Card>
        </div>

        {/* Tabs */}
        <Tabs defaultValue="redeem" className="space-y-4">
          <TabsList className="w-full bg-slate-800/50">
            <TabsTrigger value="redeem" className="flex-1">
              <Gift className="h-4 w-4 mr-2" />
              Redeem
            </TabsTrigger>
            <TabsTrigger value="history" className="flex-1">
              <History className="h-4 w-4 mr-2" />
              History
            </TabsTrigger>
            <TabsTrigger value="orders" className="flex-1">
              <Receipt className="h-4 w-4 mr-2" />
              Orders
            </TabsTrigger>
          </TabsList>

          <TabsContent value="redeem" className="space-y-4">
            <Card className="bg-slate-800/50 border-slate-700">
              <CardHeader>
                <CardTitle className="text-lg">Request Points Redemption</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-sm text-muted-foreground">
                  100 points = {formatCurrency(1)} discount on your next purchase
                </p>
                <div className="flex gap-2">
                  <Input
                    type="number"
                    placeholder="Points to redeem"
                    value={pointsToRedeem}
                    onChange={(e) => setPointsToRedeem(e.target.value)}
                    max={loyalty?.totalPoints || 0}
                    className="bg-slate-700 border-slate-600"
                  />
                  <Button onClick={handleRedemptionRequest} className="bg-gradient-to-r from-purple-600 to-pink-600">
                    Request
                  </Button>
                </div>
                {pointsToRedeem && parseInt(pointsToRedeem) > 0 && (
                  <p className="text-sm text-green-400">
                    = {formatCurrency(parseInt(pointsToRedeem) / POINTS_TO_CURRENCY_RATE)} discount
                  </p>
                )}
              </CardContent>
            </Card>

            {/* Pending Requests */}
            {redemptions.filter(r => r.status === 'pending').length > 0 && (
              <Card className="bg-slate-800/50 border-slate-700">
                <CardHeader>
                  <CardTitle className="text-lg">Pending Requests</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {redemptions
                    .filter(r => r.status === 'pending')
                    .map(request => (
                      <div key={request.id} className="flex justify-between items-center p-3 bg-slate-700/50 rounded-lg">
                        <div>
                          <p className="font-medium text-white">{request.pointsToRedeem} points</p>
                          <p className="text-sm text-muted-foreground">
                            {format(new Date(request.createdAt), 'MMM dd, yyyy')}
                          </p>
                        </div>
                        <Badge variant="outline" className="text-yellow-500 border-yellow-500">
                          Pending
                        </Badge>
                      </div>
                    ))}
                </CardContent>
              </Card>
            )}

            {/* Past Requests */}
            {redemptions.filter(r => r.status !== 'pending').length > 0 && (
              <Card className="bg-slate-800/50 border-slate-700">
                <CardHeader>
                  <CardTitle className="text-lg">Past Requests</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {redemptions
                    .filter(r => r.status !== 'pending')
                    .slice(0, 5)
                    .map(request => (
                      <div key={request.id} className="flex justify-between items-center p-3 bg-slate-700/50 rounded-lg">
                        <div>
                          <p className="font-medium text-white">{request.pointsToRedeem} points</p>
                          <p className="text-sm text-muted-foreground">
                            {format(new Date(request.createdAt), 'MMM dd, yyyy')}
                          </p>
                        </div>
                        <Badge 
                          variant={request.status === 'approved' ? 'default' : 'destructive'}
                        >
                          {request.status}
                        </Badge>
                      </div>
                    ))}
                </CardContent>
              </Card>
            )}
          </TabsContent>

          <TabsContent value="history" className="space-y-4">
            <Card className="bg-slate-800/50 border-slate-700">
              <CardHeader>
                <CardTitle className="text-lg">Points History</CardTitle>
              </CardHeader>
              <CardContent>
                {transactions.length === 0 ? (
                  <p className="text-center text-muted-foreground py-8">No transactions yet</p>
                ) : (
                  <div className="space-y-3">
                    {transactions
                      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
                      .slice(0, 20)
                      .map(tx => (
                        <div key={tx.id} className="flex justify-between items-center p-3 bg-slate-700/50 rounded-lg">
                          <div>
                            <p className="text-sm text-white">{tx.description}</p>
                            <p className="text-xs text-muted-foreground">
                              {format(new Date(tx.createdAt), 'MMM dd, yyyy HH:mm')}
                            </p>
                          </div>
                          <span className={tx.type === 'earned' ? 'text-green-500 font-semibold' : 'text-red-500 font-semibold'}>
                            {tx.type === 'earned' ? '+' : '-'}{tx.points}
                          </span>
                        </div>
                      ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="orders" className="space-y-4">
            <Card className="bg-slate-800/50 border-slate-700">
              <CardHeader>
                <CardTitle className="text-lg">Purchase History</CardTitle>
              </CardHeader>
              <CardContent>
                {orders.length === 0 ? (
                  <p className="text-center text-muted-foreground py-8">No orders yet</p>
                ) : (
                  <div className="space-y-3">
                    {orders.slice(0, 20).map(order => (
                      <div key={order.id} className="p-3 bg-slate-700/50 rounded-lg">
                        <div className="flex justify-between items-start mb-2">
                          <div>
                            <p className="font-medium text-white">#{order.orderNumber}</p>
                            <p className="text-xs text-muted-foreground">
                              {format(new Date(order.createdAt), 'MMM dd, yyyy HH:mm')}
                            </p>
                          </div>
                          <div className="text-right">
                            <p className="font-semibold text-white">{formatCurrency(order.total)}</p>
                            <Badge variant="outline" className="text-xs">
                              {order.status}
                            </Badge>
                          </div>
                        </div>
                        <div className="flex justify-between items-center">
                          <span className="text-sm text-muted-foreground">
                            {order.items.length} item{order.items.length > 1 ? 's' : ''}
                          </span>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-8 text-purple-400 hover:text-purple-300 hover:bg-purple-500/10"
                            onClick={() => {
                              setSelectedOrder(order);
                              setReceiptOpen(true);
                            }}
                          >
                            <Eye className="h-4 w-4 mr-1" />
                            View Receipt
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        {/* Tier Info */}
        <Card className="bg-slate-800/50 border-slate-700">
          <CardHeader>
            <CardTitle className="text-lg">Your Benefits</CardTitle>
          </CardHeader>
          <CardContent>
            {tier && (
              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground">Current Tier</span>
                  <Badge style={{ backgroundColor: tier.color, color: '#fff' }}>
                    {tier.name}
                  </Badge>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground">Tier Discount</span>
                  <span className="text-white font-semibold">{tier.discount}% off</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground">Lifetime Points</span>
                  <span className="text-white font-semibold">{loyalty?.lifetimePoints || 0}</span>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <DigitalReceipt
        order={selectedOrder}
        settings={settings}
        open={receiptOpen}
        onOpenChange={setReceiptOpen}
      />
    </div>
  );
}
