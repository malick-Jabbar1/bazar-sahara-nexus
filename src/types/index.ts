// Core TypeScript interfaces for Bazar Sahara App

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

export interface SalesData {
  id: string;
  amount: number;
  date: string;
  supplierId?: string;
  status: 'completed' | 'pending' | 'cancelled';
}

export interface WebSocketMessage {
  type: 'SALES_UPDATE' | 'SUPPLIER_UPDATE' | 'DASHBOARD_REFRESH';
  data: any;
  timestamp: string;
}

export interface AppSettings {
  currency: string;
  dateFormat: string;
  theme: 'light' | 'dark' | 'system';
}

export type Currency = 'USD' | 'EUR' | 'GBP' | 'JPY' | 'AUD' | 'CAD' | 'CHF' | 'CNY' | 'INR' | 'BRL';
export type Country = 'US' | 'GB' | 'DE' | 'FR' | 'JP' | 'AU' | 'CA' | 'CH' | 'CN' | 'IN' | 'BR' | 'Other';