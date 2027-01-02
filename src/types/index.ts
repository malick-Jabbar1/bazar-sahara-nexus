import type { EmployeeRole } from '@/lib/employeeRoles';
import type { PayType } from '@/lib/payroll';
// Core TypeScript interfaces for MJ Traders Karyana POS

export interface Supplier {
  id: string;
  name: string;
  email: string;
  phone: string;
  country: string;
  currency: string;
  paymentMethod: 'cash' | 'bank' | 'credit' | 'mobile';
  isActive: boolean;
  address?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface SupplierFilters {
  search: string;
  country: string;
  currency: string;
  paymentMethod: string;
  onlyActive: boolean;
}

export interface DashboardStats {
  totalSuppliers: number;
  activeSuppliers: number;
  monthlyRevenue: number;
  receivedAmount: number;
  pendingAmount: number;
}

export interface Product {
  id: string;
  name: string;
  description?: string;
  category: string;
  price: number;
  cost: number;
  sku: string;
  barcode?: string;
  /** Internal labels for repacked quantities; included in device backups. */
  barcodePacks?: import("@/lib/barcodeLabels").BarcodePack[];
  stock: number;
  minStock: number;
  unit: import("@/lib/businessTypes").BusinessUnit;
  supplierId?: string;
  isActive: boolean;
  /** Product names in other languages; the primary name is the fallback. */
  translations?: Partial<Record<string, string>>;
  /** Wholesale pack size in the product's unit, e.g. 16 for a 16 kg pack of oil. */
  packSize?: number;
  images?: string[];
  tags?: string[];
  createdAt: string;
  updatedAt: string;
}

export interface PaymentSplit {
  id: string;
  method: 'cash' | 'card' | 'bank' | 'mobile' | 'credit';
  amount: number;
  reference?: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  customerId?: string;
  customerName?: string;
  customerEmail?: string;
  customerPhone?: string;
  items: OrderItem[];
  subtotal: number;
  tax: number;
  discount: number;
  couponCode?: string;
  total: number;
  status: 'draft' | 'pending' | 'confirmed' | 'processing' | 'shipped' | 'delivered' | 'cancelled';
  paymentStatus: 'pending' | 'paid' | 'partial' | 'refunded';
  paymentMethod: 'cash' | 'card' | 'bank' | 'mobile' | 'credit';
  paymentSplits?: PaymentSplit[];
  /** Money received so far; missing on older orders. */
  paidAmount?: number;
  /** Receivable amount still owed by the customer. */
  dueAmount?: number;
  /** Detailed method such as jazzcash or easypaisa when paymentMethod is broad. */
  paymentChannel?: string;
  paymentReference?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface OrderItem {
  productId: string;
  productName: string;
  unit?: Product['unit'];
  purchasePrice?: number;
  /** Product name translations captured at sale time so reprints stay consistent. */
  nameTranslations?: Partial<Record<string, string>>;
  /** How the quantity was asked for, e.g. "3 maund" or "Rs 100 budget". */
  soldAs?: string;
  quantity: number;
  price: number;
  total: number;
}

export interface SalesData {
  id: string;
  amount: number;
  date: string;
  supplierId?: string;
  orderId?: string;
  status: 'completed' | 'pending' | 'cancelled';
  paymentMethod?: 'cash' | 'card' | 'bank' | 'mobile' | 'credit';
}

export interface Customer {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  address?: string;
  city?: string;
  country?: string;
  totalOrders: number;
  totalSpent: number;
  createdAt: string;
  updatedAt: string;
}

export interface Return {
  id: string;
  returnNumber: string;
  orderId: string;
  orderNumber: string;
  customerId?: string;
  customerName: string;
  items: ReturnItem[];
  reason: string;
  refundAmount: number;
  refundMethod: 'cash' | 'card' | 'bank' | 'store_credit';
  status: 'pending' | 'approved' | 'rejected';
  notes?: string;
  createdAt: string;
  processedBy?: string;
}

export interface ReturnItem {
  productId: string;
  productName: string;
  quantity: number;
  price: number;
  total: number;
}

export interface StockAdjustment {
  id: string;
  adjustmentNumber: string;
  productId: string;
  productName: string;
  type: 'increase' | 'decrease';
  quantity: number;
  reason: 'damaged' | 'theft' | 'loss' | 'found' | 'correction' | 'other';
  notes?: string;
  createdAt: string;
  createdBy: string;
}

export interface PurchaseOrder {
  id: string;
  poNumber: string;
  supplierId: string;
  supplierName: string;
  items: PurchaseOrderItem[];
  subtotal: number;
  tax: number;
  total: number;
  status: 'draft' | 'sent' | 'confirmed' | 'received' | 'cancelled';
  expectedDate?: string;
  receivedDate?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface PurchaseOrderItem {
  productId: string;
  productName: string;
  quantity: number;
  cost: number;
  total: number;
}

export interface Expense {
  id: string;
  expenseNumber: string;
  category: 'rent' | 'utilities' | 'salaries' | 'supplies' | 'marketing' | 'transport' | 'maintenance' | 'taxes' | 'other';
  amount: number;
  currency: string;
  description: string;
  supplierId?: string;
  supplierName?: string;
  paymentMethod: 'cash' | 'bank' | 'card' | 'credit';
  status: 'paid' | 'pending' | 'approved';
  receiptUrl?: string;
  notes?: string;
  date: string;
  createdAt: string;
  createdBy?: string;
}

export interface WebSocketMessage {
  type: 'SALES_UPDATE' | 'SUPPLIER_UPDATE' | 'PRODUCT_UPDATE' | 'ORDER_UPDATE' | 'CUSTOMER_UPDATE' | 'RETURN_UPDATE' | 'STOCK_ADJUSTMENT_UPDATE' | 'PURCHASE_ORDER_UPDATE' | 'EXPENSE_UPDATE' | 'EMPLOYEE_UPDATE' | 'DASHBOARD_REFRESH';
  data: any;
  timestamp: string;
}

export interface AppSettings {
  currency: string;
  dateFormat: string;
  theme: 'light' | 'dark' | 'system';
  taxRate: number;
  businessName: string;
  businessAddress?: string;
  businessPhone?: string;
  businessEmail?: string;
  receiptFooter?: string;
  lowStockThreshold: number;
  unitConversions?: {
    dozenToPiece: number;
    gramsPerKg: number;
    piecesPerPacket?: number;
    piecesPerBox?: number;
    piecesPerCarton?: number;
  };
}

export interface Coupon {
  id: string;
  code: string;
  description: string;
  type: 'percentage' | 'fixed';
  value: number;
  minPurchase?: number;
  maxDiscount?: number;
  validFrom: string;
  validUntil: string;
  usageLimit?: number;
  usedCount: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Employee {
  id: string;
  name: string;
  email: string;
  phone: string;
  /** Job title for the staff record only; sign-in access is separate. */
  role: EmployeeRole;
  /** The typed title when role is 'other'. */
  customRole?: string;
  /** Agreed rate for the pay type: per month, week, day or hour. */
  salary?: number;
  payType?: PayType;
  /** Day of the month salary is normally paid (1-31). */
  payDay?: number;
  hireDate: string;
  status: 'active' | 'inactive';
  address?: string;
  emergencyContact?: string;
  createdAt: string;
  updatedAt: string;
}

export interface LoyaltyTier {
  id: string;
  name: string;
  minPoints: number;
  discount: number;
  color: string;
}

export interface LoyaltyTransaction {
  id: string;
  customerId: string;
  points: number;
  type: 'earned' | 'redeemed';
  description: string;
  createdAt: string;
}

export interface CustomerLoyalty {
  customerId: string;
  totalPoints: number;
  currentTier: string;
  lifetimePoints: number;
}

export interface RedemptionRequest {
  id: string;
  customerId: string;
  customerName: string;
  pointsToRedeem: number;
  currencyValue: number;
  status: 'pending' | 'approved' | 'rejected';
  notes?: string;
  createdAt: string;
  processedAt?: string;
  processedBy?: string;
}

export type NotificationPreference = 'email' | 'sms' | 'both';

export interface Location {
  id: string;
  name: string;
  address?: string;
  phone?: string;
  notificationEmail?: string;
  notificationPhone?: string;
  notificationPreference?: NotificationPreference;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface StockTransfer {
  id: string;
  transferNumber: string;
  fromLocationId: string;
  fromLocationName: string;
  toLocationId: string;
  toLocationName: string;
  productId: string;
  productName: string;
  quantity: number;
  status: 'pending' | 'approved' | 'rejected';
  notes?: string;
  requestedBy: string;
  createdAt: string;
  processedAt?: string;
  processedBy?: string;
}

// Currency type is now exported from currencies.ts
export type Country = 'US' | 'GB' | 'DE' | 'FR' | 'JP' | 'AU' | 'CA' | 'CH' | 'CN' | 'IN' | 'BR' | 'PK' | 'Other';