import { Switch } from "@/components/ui/switch";
import { defaultSaleQuantity, type SaleMode } from "@/lib/saleMode";
import { useBusinessType } from "@/hooks/useStore";
import { getUnitConversions } from "@/lib/unitConversions";
import { packLine } from "@/lib/packCounter";
import { transferredStack } from "@/lib/stackCounter";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Plus, Minus, X, ShoppingCart, User, Printer, CreditCard, ScanLine, PauseCircle, PlayCircle, Trash2 } from "lucide-react";
import { useState, useEffect, useRef } from "react";
import { Product, Order, OrderItem, Customer, PaymentSplit } from "@/types";
import { productStorage, orderStorage, customerStorage, settingsStorage } from "@/lib/storage";
import { couponStorage } from "@/lib/couponStorage";
import { loyaltyStorage } from "@/lib/loyaltyStorage";
import { useToast } from "@/hooks/use-toast";
import { PrintReceipt } from "./PrintReceipt";
import { SplitPaymentDialog } from "./SplitPaymentDialog";
import { BarcodeScanner } from "@/components/barcode/BarcodeScanner";
import { syncManager } from "@/lib/syncManager";
import { logAuditEvent } from "@/lib/auditLog";
import { VoiceBillingPanel } from "./VoiceBillingPanel";
import { getStoreBrand, moduleEnabled } from "@/lib/storeBrand";
import { ProductLanguageSelect } from "@/components/products/ProductLanguageSelect";
import { isRtl, localizedName, matchesProductSearch, useProductLanguage } from "@/lib/productLanguage";
import { formatQuantity, roundMoney } from "@/lib/unitConversions";

import { repriceSaleItem } from "@/lib/saleRate";
import { resolveBarcode } from "@/lib/barcodeLabels";
import { PosInvoiceTable } from "./PosInvoiceTable";
import { PaymentMethodSelect } from "./PaymentMethodSelect";
import { broadMethod, settlePayment } from "@/lib/receivables";
import { buildHeldBill, heldBillStorage, resumeHeldBill, type HeldBill } from "@/lib/heldBills";
import { useAuth } from "@/hooks/useAuth";

interface CreateSaleFormProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaleCreated: () => void;
  startVoice?: boolean;
  initialPack?: { productId: string; count: number; packQuantity: number; pricePerPack: number; stack?: string };
}

export function CreateSaleForm({ open, onOpenChange, onSaleCreated, startVoice = false, initialPack }: CreateSaleFormProps) {
  const { toast } = useToast();
  const [saleMode, setSaleMode] = useState<SaleMode>("retail");
  const business = useBusinessType();
  const [products, setProducts] = useState<Product[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [selectedProducts, setSelectedProductsState] = useState<OrderItem[]>([]);
  // A ref mirrors the cart so several voice items applied in one go all land.
  const itemsRef = useRef<OrderItem[]>([]);
  itemsRef.current = selectedProducts;
  const setSelectedProducts = (next: OrderItem[] | ((prev: OrderItem[]) => OrderItem[])) => {
    const value = typeof next === "function" ? next(itemsRef.current) : next;
    itemsRef.current = value;
    setSelectedProductsState(value);
  };
  const [productLanguage] = useProductLanguage();
  const [invalidItems, setInvalidItems] = useState<string[]>([]);
  const [receivedText, setReceivedText] = useState("");
  const [channel, setChannel] = useState("cash");
  const [reference, setReference] = useState("");
  const [productSearch, setProductSearch] = useState("");
  const [customerInfo, setCustomerInfo] = useState({
    customerId: '',
    customerName: '',
    customerEmail: '',
    customerPhone: '',
  });
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'card' | 'bank' | 'mobile' | 'credit'>('cash');
  const [discount, setDiscount] = useState(0);
  const [couponCode, setCouponCode] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<any>(null);
  const [notes, setNotes] = useState('');
  const [createdOrder, setCreatedOrder] = useState<Order | null>(null);
  const [isPrintDialogOpen, setIsPrintDialogOpen] = useState(false);
  const [isSplitPaymentOpen, setIsSplitPaymentOpen] = useState(false);
  const [paymentSplits, setPaymentSplits] = useState<PaymentSplit[]>([]);
  const [useSplitPayment, setUseSplitPayment] = useState(false);
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [pointsToRedeem, setPointsToRedeem] = useState(0);
  const { displayName, user } = useAuth();
  const [heldBills, setHeldBills] = useState<HeldBill[]>([]);
  const [holdLabel, setHoldLabel] = useState("");
  const [discardId, setDiscardId] = useState<string | null>(null);
  const loadHeldBills = () => { try { setHeldBills(heldBillStorage.getAll()); } catch (e) { setHeldBills([]); toast({ title: "Held bills", description: e instanceof Error ? e.message : "Could not read held bills.", variant: "destructive" }); } };
  
  const settings = settingsStorage.get();
  const taxRate = settings.taxRate / 100;
  
  // Points to currency conversion: 100 points = $1
  const POINTS_TO_CURRENCY_RATE = 100;

  useEffect(() => {
    if (open) {
      setProducts(productStorage.getAll().filter(p => p.isActive));
      setCustomers(customerStorage.getAll());
      // Reset form
      setSelectedProducts([]); setInvalidItems([]); setSaleMode(initialPack ? "wholesale" : "retail");
      setCustomerInfo({
        customerId: '',
        customerName: '',
        customerEmail: '',
        customerPhone: '',
      });
      setDiscount(0);
      setCouponCode('');
      setAppliedCoupon(null);
      setNotes('');
      setPaymentMethod('cash');
      setReceivedText(''); setChannel('cash'); setReference('');
      setUseSplitPayment(false);
      setPaymentSplits([]);
      setPointsToRedeem(0);
      setHoldLabel(""); setDiscardId(null); loadHeldBills();
      if (initialPack) {
        const p = productStorage.getById(initialPack.productId);
        if (p?.isActive && (initialPack.packQuantity === 1 || p.barcodePacks?.some(pack => pack.quantity === initialPack.packQuantity))) {
          const proof = transferredStack(initialPack.stack, initialPack.count);
          if (proof && !proof.ok) { toast({ title: "Pack count not added", description: "error" in proof ? proof.error : "Recheck stack measurements.", variant: "destructive" }); return; }
          const line = packLine({ ...initialPack, stock: p.stock, unit: p.unit });
          if (line.ok) setSelectedProducts([{ productId: p.id, productName: p.name, nameTranslations: p.translations, unit: p.unit, quantity: line.quantity, price: line.unitPrice, total: line.amount, soldAs: `${proof?.ok ? proof.breakdown : `${initialPack.count} packs`} (${initialPack.packQuantity} ${p.unit} each)` }]);
          else toast({ title: "Pack count not added", description: line.error, variant: "destructive" });
        } else toast({ title: "Product no longer available", variant: "destructive" });
      }
    }
  }, [open]);

  const addProductWithDetails = (product: Product, quantity: number, price: number, soldAs?: string, lineTotal?: number): boolean => {
    if (quantity <= 0 || price <= 0) return false;
    const existingItem = itemsRef.current.find(item => item.productId === product.id);
    const nextQuantity = Math.round(((existingItem?.quantity ?? 0) + quantity) * 1e6) / 1e6;
    if (nextQuantity > product.stock) {
      toast({
        title: "Insufficient Stock",
        description: `Only ${product.stock} ${product.unit} available`,
        variant: "destructive",
      });
      return false;
    }

    if (existingItem) {
      setSelectedProducts(prev => prev.map(item => item.productId === product.id
        ? { ...item, quantity: nextQuantity, price, total: item.price === price ? roundMoney(item.total + (lineTotal ?? quantity * price)) : roundMoney(nextQuantity * price), soldAs: undefined }
        : item));
    } else {
      const newItem: OrderItem = {
        productId: product.id,
        productName: product.name,
        nameTranslations: product.translations,
        unit: product.unit,
        soldAs,
        quantity,
        price,
        total: lineTotal ?? roundMoney(quantity * price),
      };
      setSelectedProducts(prev => [...prev, newItem]);
    }
    return true;
  };

  const addProduct = (product: Product) => {
    const parsed = defaultSaleQuantity(product, saleMode, getUnitConversions(settings), business);
    if (!parsed.ok || !parsed.value) { toast({ title: "Quantity not added", description: parsed.error, variant: "destructive" }); return; }
    addProductWithDetails(product, parsed.value.quantity, product.price, parsed.value.soldAs, parsed.value.total);
  };

  const updateQuantity = (productId: string, newQuantity: number): boolean => {
    const product = products.find(p => p.id === productId);
    if (!product) return false;

    if (newQuantity <= 0) {
      removeProduct(productId);
      return true;
    }

    if (newQuantity > product.stock) {
      toast({
        title: "Insufficient Stock",
        description: `Only ${product.stock} ${product.unit} available`,
        variant: "destructive",
      });
      return false;
    }

    setSelectedProducts(prev =>
      prev.map(item =>
        item.productId === productId
          ? { ...item, quantity: newQuantity, total: roundMoney(newQuantity * item.price), soldAs: undefined }
          : item
      )
    );
    return true;
  };

  const removeProduct = (productId: string): boolean => {
    setInvalidItems(prev => prev.filter(id => id !== productId));
    const exists = itemsRef.current.some(item => item.productId === productId);
    setSelectedProducts(prev => prev.filter(item => item.productId !== productId));
    return exists;
  };

  const updateLinePrice = (productId: string, price: number): boolean => {
    if (!itemsRef.current.some(item => item.productId === productId) || !Number.isFinite(price) || price <= 0) return false;
    setSelectedProducts(prev => prev.map(item => item.productId === productId
      ? repriceSaleItem(item, price)
      : item));
    return true;
  };

  const onCustomerSelect = (customerId: string) => {
    if (customerId === "walk-in") {
      setCustomerInfo({
        customerId: '',
        customerName: '',
        customerEmail: '',
        customerPhone: '',
      });
      return;
    }
    
    const customer = customers.find(c => c.id === customerId);
    if (customer) {
      setCustomerInfo({
        customerId: customer.id,
        customerName: customer.name,
        customerEmail: customer.email || '',
        customerPhone: customer.phone || '',
      });
    } else {
      setCustomerInfo({
        customerId: '',
        customerName: '',
        customerEmail: '',
        customerPhone: '',
      });
    }
  };

  const subtotal = selectedProducts.reduce((sum, item) => sum + item.total, 0);
  
  // Calculate discount from coupon or manual discount
  let discountAmount = 0;
  if (appliedCoupon) {
    discountAmount = couponStorage.calculateDiscount(appliedCoupon, subtotal);
  } else if (discount > 0) {
    discountAmount = (subtotal * discount) / 100;
  }
  
  // Calculate discount from loyalty points redemption
  const pointsDiscount = pointsToRedeem / POINTS_TO_CURRENCY_RATE;
  const totalDiscount = discountAmount + pointsDiscount;
  
  const taxableAmount = subtotal - totalDiscount;
  const tax = taxableAmount * taxRate;
  const total = taxableAmount + tax;

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: settings.currency,
    }).format(amount);
  };

  const handleApplyCoupon = () => {
    if (!couponCode.trim()) {
      toast({
        title: "Error",
        description: "Please enter a coupon code",
        variant: "destructive",
      });
      return;
    }

    const validation = couponStorage.validateCoupon(couponCode, subtotal);
    
    if (!validation.valid) {
      toast({
        title: "Invalid Coupon",
        description: validation.error,
        variant: "destructive",
      });
      return;
    }

    setAppliedCoupon(validation.coupon);
    setDiscount(0); // Clear manual discount when applying coupon
    toast({
      title: "Coupon Applied",
      description: `${validation.coupon?.code} has been applied successfully`,
    });
  };

  const handleRemoveCoupon = () => {
    setAppliedCoupon(null);
    setCouponCode('');
    toast({
      title: "Coupon Removed",
      description: "The coupon has been removed from this order",
    });
  };

  const handlePointsRedemption = (points: number) => {
    if (!customerInfo.customerId) return;
    
    const customerLoyalty = loyaltyStorage.getCustomerLoyalty(customerInfo.customerId);
    const maxPoints = Math.min(
      customerLoyalty.totalPoints,
      Math.floor(subtotal * POINTS_TO_CURRENCY_RATE) // Can't redeem more than subtotal worth
    );
    
    const validPoints = Math.max(0, Math.min(points, maxPoints));
    setPointsToRedeem(validPoints);
  };

  const handleBarcodeScanned = (barcode: string): boolean => {
    const hit = resolveBarcode(barcode, productStorage.getAll().filter(p => p.isActive));
    if (!hit) {
      toast({ title: "Product Not Found", description: "No unique product matches this barcode.", variant: "destructive" });
      return false;
    }
    const accepted = addProductWithDetails(hit.product, hit.quantity, itemsRef.current.find(i => i.productId === hit.product.id)?.price ?? hit.product.price, hit.soldAs);
    if (accepted) toast({ title: "Product Added", description: `${localizedName(hit.product, productLanguage)} added to cart` });
    return accepted;
  };

  const holdBill = () => {
    if (invalidItems.length) { toast({ title: "Check items", description: "Correct the quantity or amount highlighted in the invoice.", variant: "destructive" }); return; }
    try {
      const bill = buildHeldBill({ label: holdLabel, items: selectedProducts, customer: customerInfo, saleMode, discount: appliedCoupon ? 0 : discount, notes, heldBy: displayName || user?.email || undefined }, crypto.randomUUID(), new Date().toISOString());
      heldBillStorage.add(bill);
      setSelectedProducts([]); setInvalidItems([]);
      setCustomerInfo({ customerId: '', customerName: '', customerEmail: '', customerPhone: '' });
      setDiscount(0); setCouponCode(''); setAppliedCoupon(null); setNotes(''); setPointsToRedeem(0);
      setReceivedText(''); setReference(''); setUseSplitPayment(false); setPaymentSplits([]);
      setHoldLabel(""); loadHeldBills();
      toast({ title: "Bill on hold", description: `${bill.label} is saved. Serve the next customer.` });
    } catch (e) { toast({ title: "Bill not held", description: e instanceof Error ? e.message : "Could not hold this bill.", variant: "destructive" }); }
  };

  const resumeBill = (bill: HeldBill) => {
    if (itemsRef.current.length) { toast({ title: "Finish or hold the current bill first", description: "A held bill opens only into an empty bill.", variant: "destructive" }); return; }
    const fresh = productStorage.getAll().filter(p => p.isActive);
    const result = resumeHeldBill(bill, fresh);
    if (!result.items.length) { toast({ title: "Bill not resumed", description: `${result.problems.join("; ")}. The bill is still on hold.`, variant: "destructive" }); return; }
    try { heldBillStorage.remove(bill.id); } catch (e) { toast({ title: "Bill not resumed", description: e instanceof Error ? e.message : "Could not update held bills.", variant: "destructive" }); return; }
    setProducts(fresh);
    setSelectedProducts(result.items); setInvalidItems([]); setSaleMode(bill.saleMode);
    const known = bill.customer.customerId && customerStorage.getAll().some(c => c.id === bill.customer.customerId);
    setCustomerInfo({ ...bill.customer, customerId: known ? bill.customer.customerId : '' });
    setDiscount(bill.discount); setCouponCode(''); setAppliedCoupon(null); setNotes(bill.notes); setPointsToRedeem(0);
    loadHeldBills();
    toast(result.problems.length
      ? { title: "Bill resumed with changes", description: `Not added: ${result.problems.join("; ")}.`, variant: "destructive" }
      : { title: "Bill resumed", description: `${bill.label} is open again.` });
  };

  const discardBill = (id: string) => {
    try { heldBillStorage.remove(id); setDiscardId(null); loadHeldBills(); toast({ title: "Held bill discarded" }); }
    catch (e) { toast({ title: "Not discarded", description: e instanceof Error ? e.message : "Could not update held bills.", variant: "destructive" }); }
  };

  const handleCreateSale = () => {
    if (invalidItems.length) { toast({ title: "Check items", description: "Correct the quantity or amount highlighted in the invoice.", variant: "destructive" }); return; }
    if (selectedProducts.length === 0) {
      toast({
        title: "No Products Selected",
        description: "Please add at least one product to the sale.",
        variant: "destructive",
      });
      return;
    }

    // Validate split payment if enabled
    if (useSplitPayment && paymentSplits.length === 0) {
      toast({
        title: "Split Payment Required",
        description: "Please configure split payment or disable it.",
        variant: "destructive",
      });
      return;
    }

    let settlement;
    try {
      const received = useSplitPayment ? paymentSplits.filter(p => p.method !== "credit").reduce((sum, p) => sum + p.amount, 0)
        : receivedText === "" ? (paymentMethod === "credit" ? 0 : total) : Number(receivedText);
      if (!useSplitPayment && paymentMethod === "credit" && received > 0) throw new Error("Choose the method used to pay the received amount, not Unpaid.");
      settlement = settlePayment(total, received);
      if (settlement.dueAmount > 0 && !customerInfo.customerId && !customerInfo.customerName.trim()) throw new Error("Select or enter a customer name to record the Receivable Amount.");
    } catch (error) { toast({ title: "Check payment", description: error instanceof Error ? error.message : "Invalid payment", variant: "destructive" }); return; }
    for (const item of selectedProducts) {
      const product = productStorage.getById(item.productId);
      if (!product || product.stock < item.quantity) { toast({ title: "Insufficient stock", description: item.productName, variant: "destructive" }); return; }
    }
    try {
      // Create the order
      const orderData = {
        customerId: customerInfo.customerId || undefined,
        customerName: customerInfo.customerName || undefined,
        customerEmail: customerInfo.customerEmail || undefined,
        customerPhone: customerInfo.customerPhone || undefined,
        items: selectedProducts.map(item => {
          const product = productStorage.getById(item.productId);
          return { ...item, purchasePrice: product?.cost, unit: product?.unit ?? item.unit, nameTranslations: product?.translations ?? item.nameTranslations };
        }),
        subtotal,
        tax,
        discount: totalDiscount,
        couponCode: appliedCoupon?.code,
        total,
        status: 'confirmed' as const,
        ...settlement,
        paymentChannel: useSplitPayment ? undefined : channel,
        paymentReference: reference || undefined,
        paymentMethod: useSplitPayment ? 'cash' : paymentMethod,
        paymentSplits: useSplitPayment ? paymentSplits : undefined,
        notes: notes || undefined,
      };

      const order = orderStorage.add(orderData);

      // Increment coupon usage if applied
      if (appliedCoupon) {
        couponStorage.incrementUsage(appliedCoupon.id);
      }

      // Update product stock
      selectedProducts.forEach(item => {
        productStorage.updateStock(item.productId, -item.quantity);
      });

      // Update customer stats if customer selected
      if (customerInfo.customerId) {
        const customer = customers.find(c => c.id === customerInfo.customerId);
        if (customer) {
          customerStorage.update(customer.id, {
            totalOrders: customer.totalOrders + 1,
            totalSpent: customer.totalSpent + total,
          });
          
          // Redeem loyalty points if any
          if (pointsToRedeem > 0) {
            loyaltyStorage.addTransaction({
              customerId: customer.id,
              points: pointsToRedeem,
              type: 'redeemed',
              description: `Redeemed for Order ${order.orderNumber}`,
            });
          }
          
          // Award loyalty points
          const pointsEarned = loyaltyStorage.calculatePointsForSale(total);
          loyaltyStorage.addTransaction({
            customerId: customer.id,
            points: pointsEarned,
            type: 'earned',
            description: `Purchase - Order ${order.orderNumber}`,
          });
          
          const netPoints = pointsEarned - pointsToRedeem;
          if (netPoints !== 0) {
            toast({
              title: "Loyalty Points Updated",
              description: pointsToRedeem > 0 
                ? `Redeemed ${pointsToRedeem} points, earned ${pointsEarned} points (Net: ${netPoints > 0 ? '+' : ''}${netPoints})`
                : `Customer earned ${pointsEarned} points!`,
            });
          }
        }
      }

      setCreatedOrder(order);

      // Log audit event
      logAuditEvent("sale_created", {
        order_number: order.orderNumber,
        total: order.total,
        items_count: selectedProducts.length,
        payment_method: useSplitPayment ? "split" : paymentMethod,
        customer_name: customerInfo.customerName || "Walk-in",
      });

      // Sync data across devices
      syncManager.syncOrders();
      syncManager.syncProducts();
      if (customerInfo.customerId) {
        syncManager.syncCustomers();
      }

      toast({
        title: "Sale Created",
        description: `Order ${order.orderNumber} created successfully`,
        action: (
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              setIsPrintDialogOpen(true);
            }}
            className="gap-2"
          >
            <Printer className="h-4 w-4" />
            Print
          </Button>
        ),
      });

      onSaleCreated();
      onOpenChange(false);
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to create sale",
        variant: "destructive",
      });
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="h-[100dvh] w-screen max-w-none max-h-[100dvh] overflow-y-auto rounded-none p-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] animate-scale-in sm:h-auto sm:w-[calc(100vw-2rem)] sm:max-w-4xl sm:max-h-[90vh] sm:rounded-lg sm:p-6">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ShoppingCart className="h-5 w-5" />
            Create New Sale
          </DialogTitle>
          <DialogDescription>
            Select products and customer information to create a new sale
          </DialogDescription>
        </DialogHeader>

        <div className="rounded-lg border border-primary/30 bg-primary/5 p-3 space-y-2"><div className="flex items-center gap-3"><span className={saleMode === "retail" ? "font-bold text-gold" : "text-muted-foreground"}>Retail</span><Switch aria-label="Wholesale mode" checked={saleMode === "wholesale"} onCheckedChange={v => setSaleMode(v ? "wholesale" : "retail")} /><span className={saleMode === "wholesale" ? "font-bold text-gold" : "text-muted-foreground"}>Wholesale</span></div><p className="text-sm text-muted-foreground">{saleMode === "wholesale" ? "New product additions use pack or bulk quantities. Check Qty/Unit before checkout." : "New product additions use one base unit."} Switching modes keeps existing bill quantities and rates. Rates are per base unit; no automatic discount.</p></div>
        <div className="rounded-lg border border-primary/30 bg-primary/5 p-3 space-y-3" data-testid="hold-bill-panel">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
            <div className="flex-1"><Label htmlFor="hold-label">Hold label (optional)</Label><Input id="hold-label" value={holdLabel} maxLength={60} onChange={e => setHoldLabel(e.target.value)} placeholder="Customer name or counter note" /></div>
            <Button type="button" variant="outline" className="min-h-11 gap-2" disabled={selectedProducts.length === 0 || invalidItems.length > 0} onClick={holdBill}><PauseCircle className="h-4 w-4" />Hold Bill</Button>
          </div>
          <p className="text-sm text-muted-foreground">Held bills stay on this device and do not reserve stock. Coupons, loyalty points and payment are entered again at checkout.</p>
          {heldBills.length > 0 && <div className="space-y-2">
            <p className="font-semibold text-gold">Held Bills ({heldBills.length})</p>
            {heldBills.map(bill => <div key={bill.id} className="flex flex-col gap-2 rounded-md border border-border/60 p-2 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0"><p className="truncate font-medium">{bill.label}</p><p className="text-sm text-muted-foreground">{bill.items.length} items · {formatCurrency(bill.subtotal)} before discount and tax · {new Date(bill.heldAt).toLocaleString([], { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}</p></div>
              <div className="flex shrink-0 gap-2">
                <Button type="button" size="sm" className="min-h-11 gap-2" disabled={selectedProducts.length > 0} aria-label={`Resume ${bill.label}`} onClick={() => resumeBill(bill)}><PlayCircle className="h-4 w-4" />Resume</Button>
                {discardId === bill.id
                  ? <><Button type="button" size="sm" variant="destructive" className="min-h-11" aria-label={`Confirm discard ${bill.label}`} onClick={() => discardBill(bill.id)}>Confirm discard</Button><Button type="button" size="sm" variant="outline" className="min-h-11" onClick={() => setDiscardId(null)}>Keep</Button></>
                  : <Button type="button" size="sm" variant="outline" className="min-h-11 gap-2" aria-label={`Discard ${bill.label}`} onClick={() => setDiscardId(bill.id)}><Trash2 className="h-4 w-4" />Discard</Button>}
              </div>
            </div>)}
            {selectedProducts.length > 0 && <p className="text-sm text-muted-foreground">Finish or hold the current bill to resume another.</p>}
          </div>}
        </div>
        <div className="grid grid-cols-1 gap-6">
          {/* Product Selection */}
          <div className="space-y-4">
            {moduleEnabled(getStoreBrand(), "voice_billing") && <VoiceBillingPanel
              products={products}
              items={selectedProducts}
              settings={settings}
              autoOpen={startVoice}
              onAddProduct={addProductWithDetails}
              onRemoveProduct={removeProduct}
              onUpdateQuantity={updateQuantity}
              onUpdatePrice={updateLinePrice}
            />}
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-lg">Select Products</CardTitle>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setIsScannerOpen(true)}
                    className="gap-2"
                  >
                    <ScanLine className="h-4 w-4" />
                    Camera Scan
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Input
                    value={productSearch}
                    onChange={(e) => setProductSearch(e.target.value)}
                    onKeyDown={(e) => { if (e.key === "Enter" && /^\d{6,14}$/.test(productSearch.trim())) { e.preventDefault(); if (handleBarcodeScanned(productSearch.trim())) setProductSearch(""); } }}
                    placeholder="Search in any language or scan with USB gun…"
                    aria-label="Search products"
                    className="min-h-10"
                  />
                  <ProductLanguageSelect className="min-h-10 sm:w-[170px]" />
                </div>
                <div className="max-h-60 overflow-y-auto space-y-2">
                  {products.filter((product) => matchesProductSearch(product, productSearch)).map((product) => (
                    <div
                      key={product.id}
                      className="flex items-center justify-between p-3 border rounded-lg hover:bg-muted/50 cursor-pointer transition-colors"
                      onClick={() => addProduct(product)}
                    >
                      <div className="flex-1">
                        <div className="font-medium" dir={isRtl(productLanguage) ? "rtl" : undefined}>{localizedName(product, productLanguage)}</div>
                        <div className="text-sm text-muted-foreground">
                          {formatCurrency(product.price)}/{product.unit}{product.packSize ? ` • Pack ${product.packSize} ${product.unit}` : ""} • Stock: {formatQuantity(product.stock)} {product.unit}
                        </div>
                      </div>
                      <Button size="sm" variant="outline">
                        <Plus className="h-4 w-4" />
                      </Button>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* Customer Information */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-lg flex items-center gap-2">
                  <User className="h-4 w-4" />
                  Customer Information
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <Label>Select Customer</Label>
                  <Select 
                    onValueChange={onCustomerSelect} 
                    value={customerInfo.customerId || "walk-in"}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Choose existing customer" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="walk-in">Walk-in Customer</SelectItem>
                      {customers.map((customer) => (
                        <SelectItem key={customer.id} value={customer.id}>
                          {customer.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <Label>Customer Name</Label>
                    <Input
                      value={customerInfo.customerName}
                      onChange={(e) => setCustomerInfo(prev => ({ ...prev, customerName: e.target.value }))}
                      placeholder="Enter customer name"
                    />
                  </div>
                  <div>
                    <Label>Phone</Label>
                    <Input
                      value={customerInfo.customerPhone}
                      onChange={(e) => setCustomerInfo(prev => ({ ...prev, customerPhone: e.target.value }))}
                      placeholder="Phone number"
                    />
                  </div>
                </div>

                <div>
                  <Label>Email/Address</Label>
                  <Input
                    type="email"
                    value={customerInfo.customerEmail}
                    onChange={(e) => setCustomerInfo(prev => ({ ...prev, customerEmail: e.target.value }))}
                    placeholder="Customer email"
                  />
                </div>
              </CardContent>
            </Card>
            
            {/* Loyalty Program Info */}
            {customerInfo.customerId && (() => {
              const customerLoyalty = loyaltyStorage.getCustomerLoyalty(customerInfo.customerId);
              const currentTier = loyaltyStorage.getTierByPoints(customerLoyalty.totalPoints);
              const pointsToEarn = loyaltyStorage.calculatePointsForSale(total);
              const maxRedeemablePoints = Math.min(
                customerLoyalty.totalPoints,
                Math.floor(subtotal * POINTS_TO_CURRENCY_RATE)
              );
              
              return (
                <Card className="border-primary/20 bg-primary/5">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-lg flex items-center gap-2">
                      <Badge 
                        variant="outline" 
                        style={{ 
                          borderColor: currentTier.color,
                          color: currentTier.color 
                        }}
                      >
                        {currentTier.name}
                      </Badge>
                      Loyalty Status
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Available Points:</span>
                      <span className="font-semibold">{customerLoyalty.totalPoints}</span>
                    </div>
                    
                    {maxRedeemablePoints > 0 && (
                      <div className="space-y-2">
                        <Label className="text-sm">Redeem Points (100 pts = {formatCurrency(1)})</Label>
                        <div className="flex gap-2">
                          <Input
                            type="number"
                            min="0"
                            max={maxRedeemablePoints}
                            value={pointsToRedeem}
                            onChange={(e) => handlePointsRedemption(parseInt(e.target.value) || 0)}
                            placeholder="0"
                            className="flex-1"
                          />
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handlePointsRedemption(maxRedeemablePoints)}
                          >
                            Max
                          </Button>
                        </div>
                        {pointsToRedeem > 0 && (
                          <div className="text-xs text-success">
                            ✓ Redeeming {pointsToRedeem} points = {formatCurrency(pointsToRedeem / POINTS_TO_CURRENCY_RATE)} discount
                          </div>
                        )}
                      </div>
                    )}
                    
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Points to Earn:</span>
                      <span className="font-semibold text-primary">+{pointsToEarn}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Tier Discount:</span>
                      <span className="font-semibold">{currentTier.discount}% off</span>
                    </div>
                  </CardContent>
                </Card>
              );
            })()}
          </div>

          {/* Order Summary */}
          <div className="space-y-4">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-lg">Order Summary</CardTitle>
              </CardHeader>
              <CardContent>
                {selectedProducts.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    <ShoppingCart className="h-12 w-12 mx-auto mb-2 opacity-50" />
                    <p>No products selected</p>
                  </div>
                ) : (
                  <PosInvoiceTable saleMode={saleMode} items={selectedProducts} products={products} settings={settings} language={productLanguage}
                    onValidity={(id, valid) => setInvalidItems(prev => valid ? prev.filter(x => x !== id) : prev.includes(id) ? prev : [...prev, id])}
                    onRateChange={updateLinePrice} onRemove={removeProduct} onChange={(id, changes) => {
                      const product = products.find(p => p.id === id);
                      if (!product || changes.quantity <= 0 || changes.quantity > product.stock) return false;
                      setSelectedProducts(prev => prev.map(i => i.productId === id ? { ...i, ...changes } : i));
                      return true;
                    }} />
                )}
              </CardContent>
            </Card>

            {/* Order Totals */}
            {selectedProducts.length > 0 && (
              <Card>
                <CardContent className="pt-6 space-y-4">
                  {/* Coupon Code Section */}
                  <div className="space-y-2">
                    <Label>Coupon Code</Label>
                    <div className="flex gap-2">
                      <Input
                        value={couponCode}
                        onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                        placeholder="Enter coupon code"
                        disabled={!!appliedCoupon}
                      />
                      {appliedCoupon ? (
                        <Button
                          type="button"
                          variant="destructive"
                          onClick={handleRemoveCoupon}
                        >
                          Remove
                        </Button>
                      ) : (
                        <Button
                          type="button"
                          variant="outline"
                          onClick={handleApplyCoupon}
                        >
                          Apply
                        </Button>
                      )}
                    </div>
                    {appliedCoupon && (
                      <div className="text-sm text-success">
                        ✓ Coupon {appliedCoupon.code} applied: {appliedCoupon.type === 'percentage' ? `${appliedCoupon.value}%` : formatCurrency(appliedCoupon.value)} off
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <Label>Manual Discount (%)</Label>
                      <Input
                        type="number"
                        min="0"
                        max="100"
                        value={discount}
                        onChange={(e) => setDiscount(Math.max(0, Math.min(100, parseFloat(e.target.value) || 0)))}
                        disabled={!!appliedCoupon}
                      />
                      {appliedCoupon && (
                        <p className="text-xs text-muted-foreground mt-1">Remove coupon to use manual discount</p>
                      )}
                    </div>
                    <div>
                      <Label>Payment Method</Label>
                      {!useSplitPayment ? (
                        <PaymentMethodSelect value={channel} allowCredit onChange={value => { setChannel(value); setPaymentMethod(value === "credit" ? "credit" : broadMethod(value)); }} />
                      ) : (
                        <Button
                          variant="outline"
                          onClick={() => setIsSplitPaymentOpen(true)}
                          className="w-full justify-start"
                        >
                          <CreditCard className="h-4 w-4 mr-2" />
                          {paymentSplits.length > 0 ? `${paymentSplits.length} Methods` : 'Configure Split'}
                        </Button>
                      )}
                    </div>
                  </div>

                  <Button
                    variant={useSplitPayment ? "default" : "outline"}
                    onClick={() => {
                      setUseSplitPayment(!useSplitPayment);
                      if (useSplitPayment) {
                        setPaymentSplits([]);
                      }
                    }}
                    className="w-full"
                  >
                    <CreditCard className="h-4 w-4 mr-2" />
                    {useSplitPayment ? 'Use Single Payment' : 'Use Split Payment'}
                  </Button>

                  {!useSplitPayment && <div className="grid gap-3 sm:grid-cols-2">
                    <div><Label htmlFor="pos-received">Amount Received</Label><Input id="pos-received" type="number" min="0" step="0.01" value={receivedText} onChange={e => setReceivedText(e.target.value)} placeholder={paymentMethod === "credit" ? "0.00" : total.toFixed(2)} /></div>
                    <div><Label htmlFor="pos-reference">Transaction reference / TID</Label><Input id="pos-reference" value={reference} onChange={e => setReference(e.target.value)} /></div>
                    <div className="sm:col-span-2 flex justify-between font-semibold"><span>Receivable Amount</span><span>{formatCurrency(Math.max(0, total - (receivedText === "" ? (paymentMethod === "credit" ? 0 : total) : Number(receivedText))))}</span></div>
                  </div>}
                  <div>
                    <Label>Notes</Label>
                    <Textarea
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Order notes..."
                      rows={2}
                    />
                  </div>

                  <Separator />

                  <div className="space-y-2">
                    <div className="flex justify-between">
                      <span>Subtotal:</span>
                      <span>{formatCurrency(subtotal)}</span>
                    </div>
                    {discount > 0 && (
                      <div className="flex justify-between text-success">
                        <span>Discount ({discount}%):</span>
                        <span>-{formatCurrency(discountAmount)}</span>
                      </div>
                    )}
                    {pointsToRedeem > 0 && (
                      <div className="flex justify-between text-success">
                        <span>Points Redeemed ({pointsToRedeem} pts):</span>
                        <span>-{formatCurrency(pointsDiscount)}</span>
                      </div>
                    )}
                    <div className="flex justify-between">
                      <span>Tax ({settings.taxRate}%):</span>
                      <span>{formatCurrency(tax)}</span>
                    </div>
                    <Separator />
                    <div className="flex justify-between text-lg font-semibold">
                      <span>Total:</span>
                      <span>{formatCurrency(total)}</span>
                    </div>
                    {customerInfo.customerId && (() => {
                      const pointsToEarn = loyaltyStorage.calculatePointsForSale(total);
                      return (
                        <div className="flex justify-between text-sm text-primary font-medium pt-2 border-t">
                          <span>Loyalty Points to Earn:</span>
                          <span>+{pointsToEarn} points</span>
                        </div>
                      );
                    })()}
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        </div>

        <DialogFooter className="sticky bottom-[-1rem] z-10 -mx-4 -mb-4 border-t border-border/70 bg-background/95 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur sm:static sm:mx-0 sm:mb-0 sm:border-0 sm:bg-transparent sm:p-0 sm:pb-0 sm:backdrop-blur-none">
          <div className="flex w-full items-center justify-between gap-3 sm:hidden">
            <div className="min-w-0">
              <p className="text-xs text-muted-foreground">{selectedProducts.length} items</p>
              <p className="truncate text-lg font-bold">{formatCurrency(total)}</p>
            </div>
            <Button onClick={handleCreateSale} disabled={selectedProducts.length === 0 || invalidItems.length > 0} className="min-h-12 shrink-0 gap-2">
              <CreditCard className="h-4 w-4" />Charge / Pay
            </Button>
          </div>
          <div className="hidden sm:flex sm:items-center sm:justify-end sm:gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button
              onClick={handleCreateSale}
              disabled={selectedProducts.length === 0 || invalidItems.length > 0}
              className="bg-gradient-primary hover:opacity-90"
            >
              Create Sale
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>

      {createdOrder && (
        <PrintReceipt
          open={isPrintDialogOpen}
          onOpenChange={setIsPrintDialogOpen}
          order={createdOrder}
        />
      )}

      <SplitPaymentDialog
        open={isSplitPaymentOpen}
        onOpenChange={setIsSplitPaymentOpen}
        totalAmount={total}
        currency={settings.currency}
        onConfirm={(splits) => {
          setPaymentSplits(splits);
          toast({
            title: 'Split Payment Configured',
            description: `Payment split across ${splits.length} methods`,
          });
        }}
      />

      <BarcodeScanner
        open={isScannerOpen}
        onOpenChange={setIsScannerOpen}
        onScan={handleBarcodeScanned}
        allowContinuous
      />
    </Dialog>
  );
}