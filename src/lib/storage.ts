import { storeDeviceStorage } from "@/lib/storeDeviceStorage";
import { financialArchive } from "./financialArchive";
import { supplierPayableStorage } from "./supplierPayableStorage";
// localStorage utilities with graceful migration support

import { Supplier, SalesData, AppSettings, Product, Order, Customer, Return, StockAdjustment, PurchaseOrder, Expense } from '@/types';

const STORAGE_KEYS = {
  SUPPLIERS: 'bazar-sahara-suppliers',
  SALES: 'bazar-sahara-sales',
  PRODUCTS: 'bazar-sahara-products',
  ORDERS: 'bazar-sahara-orders',
  CUSTOMERS: 'bazar-sahara-customers',
  RETURNS: 'bazar-sahara-returns',
  STOCK_ADJUSTMENTS: 'bazar-sahara-stock-adjustments',
  PURCHASE_ORDERS: 'bazar-sahara-purchase-orders',
  EXPENSES: 'bazar-sahara-expenses',
  SETTINGS: 'bazar-sahara-settings',
  VERSION: 'bazar-sahara-version',
} as const;

const CURRENT_VERSION = '2.0.0';

// Generate unique ID
export const generateId = (): string => {
  return Date.now().toString(36) + Math.random().toString(36).substr(2, 9);
};

// Storage utilities
export const storage = {
  // Get data with type safety
  get: <T>(key: string, defaultValue: T): T => {
    try {
      const item = storeDeviceStorage.getItem(key);
      return item ? JSON.parse(item) : defaultValue;
    } catch (error) {
      console.warn(`Failed to parse localStorage item ${key}:`, error);
      return defaultValue;
    }
  },

  // Set data with error handling
  set: <T>(key: string, value: T): boolean => {
    try {
      storeDeviceStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (error) {
      console.error(`Failed to save to localStorage ${key}:`, error);
      return false;
    }
  },

  // Remove data
  remove: (key: string): void => {
    try {
      storeDeviceStorage.removeItem(key);
    } catch (error) {
      console.error(`Failed to remove from localStorage ${key}:`, error);
    }
  },

  // Clear all app data
  clear: (): void => {
    Object.values(STORAGE_KEYS).forEach(key => {
      storage.remove(key);
    });
  }
};

// Migration logic for older versions
export const migrateStorage = (): void => {
  const currentVersion: string = storage.get(STORAGE_KEYS.VERSION, '1.0.0');
  
  if (currentVersion === CURRENT_VERSION) {
    return; // No migration needed
  }

  console.log(`Migrating storage from ${currentVersion} to ${CURRENT_VERSION}`);

  // Migration from 1.x to 2.x
  if (currentVersion.startsWith('1.')) {
    // Migrate old supplier format if exists
    const oldSuppliers = storage.get('suppliers', []);
    if (oldSuppliers.length > 0) {
      const migratedSuppliers: Supplier[] = oldSuppliers.map((supplier: any) => ({
        ...supplier,
        id: supplier.id || generateId(),
        currency: supplier.currency || 'PKR',
        paymentMethod: supplier.paymentMethod || 'cash',
        isActive: supplier.isActive !== undefined ? supplier.isActive : true,
        createdAt: supplier.createdAt || new Date().toISOString(),
        updatedAt: supplier.updatedAt || new Date().toISOString(),
      }));
      
      storage.set(STORAGE_KEYS.SUPPLIERS, migratedSuppliers);
      storage.remove('suppliers'); // Remove old key
    }
  }

  // Update version
  storage.set(STORAGE_KEYS.VERSION, CURRENT_VERSION);
  console.log('Storage migration completed');
};

// Normalization for legacy / mixed-type supplier fields.
// Currency may arrive as "usd" / " USD " / null → coerce to upper-trimmed string, default "PKR".
// paymentMethod may arrive as "BANK" / "Bank Transfer" / unknown → coerce to lowercase, fallback "cash".
// country may arrive as null / number / "  Pakistan  " → trimmed string, fallback "Unknown".
// This runs in getAll() so every consumer (dashboard totals, filters, exports)
// sees the same shape regardless of how the row was originally written.
const ALLOWED_PAYMENT_METHODS = new Set(['cash', 'bank', 'card', 'credit', 'cheque', 'other']);

export const normalizeSupplier = (raw: any): Supplier | null => {
  if (!raw || typeof raw !== 'object') return null;

  const currencyRaw = typeof raw.currency === 'string' ? raw.currency.trim() : '';
  const currency = currencyRaw ? currencyRaw.toUpperCase() : 'PKR';

  const pmRaw = typeof raw.paymentMethod === 'string' ? raw.paymentMethod.trim().toLowerCase() : '';
  const paymentMethod = ALLOWED_PAYMENT_METHODS.has(pmRaw) ? pmRaw : 'cash';

  const countryRaw =
    typeof raw.country === 'string'
      ? raw.country.trim()
      : raw.country == null
        ? ''
        : String(raw.country).trim();
  const country = countryRaw || 'Unknown';

  const isActive =
    typeof raw.isActive === 'boolean' ? raw.isActive : Boolean(raw.isActive);

  return {
    ...raw,
    id: raw.id || generateId(),
    name: typeof raw.name === 'string' ? raw.name : String(raw.name ?? ''),
    email: typeof raw.email === 'string' ? raw.email : '',
    phone: typeof raw.phone === 'string' ? raw.phone : String(raw.phone ?? ''),
    address: typeof raw.address === 'string' ? raw.address : '',
    country,
    currency,
    paymentMethod,
    isActive,
    createdAt: raw.createdAt || new Date(0).toISOString(),
    updatedAt: raw.updatedAt || new Date(0).toISOString(),
  } as Supplier;
};

// Diagnostics version of normalizeSupplier — returns the normalized row
// plus the list of fields that had to be coerced. Used by the admin-only
// "Storage Diagnostics" panel and migration troubleshooting.
export interface SupplierNormalizationDiagnostic {
  id: string;
  name: string;
  /** Fields whose supplied value had to be coerced (" usd " -> "USD", 1 -> true). */
  normalizedFields: Array<{ field: string; before: unknown; after: unknown }>;
  /** Fields that were absent and filled with a generated default (id, timestamps). */
  defaultedFields: Array<{ field: string; before: unknown; after: unknown }>;
}

export const normalizeSupplierWithDiagnostics = (
  raw: any,
): { supplier: Supplier | null; diagnostic: SupplierNormalizationDiagnostic | null } => {
  const supplier = normalizeSupplier(raw);
  if (!supplier || !raw || typeof raw !== 'object') {
    return { supplier, diagnostic: null };
  }
  const changes: Array<{ field: string; before: unknown; after: unknown }> = [];
  const check = (field: keyof Supplier, before: unknown) => {
    const after = (supplier as any)[field];
    // Strict inequality covers type changes (number→string) and value changes (" usd "→"USD")
    if (before !== after) changes.push({ field: String(field), before, after });
  };
  check('currency', raw.currency);
  check('paymentMethod', raw.paymentMethod);
  check('country', raw.country);
  check('isActive', raw.isActive);
  // Missing identity/timestamp fields are *defaults*, not coercions, so they are
  // tracked separately — a row that only lacks timestamps was not mis-shaped.
  const defaults: Array<{ field: string; before: unknown; after: unknown }> = [];
  if (!raw.id) defaults.push({ field: 'id', before: raw.id, after: supplier.id });
  if (!raw.createdAt) defaults.push({ field: 'createdAt', before: raw.createdAt, after: supplier.createdAt });
  if (!raw.updatedAt) defaults.push({ field: 'updatedAt', before: raw.updatedAt, after: supplier.updatedAt });

  return {
    supplier,
    diagnostic: changes.length || defaults.length
      ? {
          id: supplier.id,
          name: supplier.name || '(unnamed)',
          normalizedFields: changes,
          defaultedFields: defaults,
        }
      : null,
  };
};

export const getSupplierNormalizationReport = (): SupplierNormalizationDiagnostic[] => {
  const raw = storage.get<unknown>(STORAGE_KEYS.SUPPLIERS, []);
  if (!Array.isArray(raw)) return [];
  return raw
    .map(normalizeSupplierWithDiagnostics)
    .map(r => r.diagnostic)
    .filter((d): d is SupplierNormalizationDiagnostic => d !== null);
};

/**
 * Deletion tombstones.
 *
 * Records live in localStorage and are merged with peer devices over realtime.
 * Without a record of deletions, any peer (or a peer's full-sync snapshot) that
 * still holds a deleted record simply re-inserts it, so deletes appear to "come
 * back" after a reload. Every delete writes an id -> timestamp tombstone here;
 * the sync merge drops any incoming record whose id is tombstoned.
 */
const TOMBSTONES_KEY = 'bazar-sahara-deletions';
const TOMBSTONE_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

export const tombstones = {
  all: (): Record<string, number> => {
    const raw = storage.get<Record<string, number>>(TOMBSTONES_KEY, {});
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
    const cutoff = Date.now() - TOMBSTONE_TTL_MS;
    const fresh: Record<string, number> = {};
    Object.entries(raw).forEach(([id, ts]) => {
      if (typeof ts === 'number' && ts > cutoff) fresh[id] = ts;
    });
    return fresh;
  },

  add: (id: string): boolean => {
    const current = tombstones.all();
    current[id] = Date.now();
    return storage.set(TOMBSTONES_KEY, current);
  },

  has: (id: string): boolean => Object.prototype.hasOwnProperty.call(tombstones.all(), id),

  /** Drop the tombstone, e.g. when a record with the same id is re-created. */
  clear: (id: string): void => {
    const current = tombstones.all();
    if (id in current) {
      delete current[id];
      storage.set(TOMBSTONES_KEY, current);
    }
  },

  /** Merge tombstones received from a peer device. */
  merge: (remote: Record<string, number> | undefined | null): void => {
    if (!remote || typeof remote !== 'object') return;
    const current = tombstones.all();
    let changed = false;
    Object.entries(remote).forEach(([id, ts]) => {
      if (typeof ts === 'number' && !(id in current)) {
        current[id] = ts;
        changed = true;
      }
    });
    if (changed) storage.set(TOMBSTONES_KEY, current);
  },

  /** Remove every incoming record that this device has deleted. */
  filterDeleted: <T extends { id: string }>(records: T[]): T[] => {
    const dead = tombstones.all();
    return records.filter(r => !(r.id in dead));
  },
};

// Supplier storage functions
export const supplierStorage = {
  getAll: (): Supplier[] => {
    const raw = storage.get<unknown>(STORAGE_KEYS.SUPPLIERS, []);
    if (!Array.isArray(raw)) return [];
    return raw.map(normalizeSupplier).filter((s): s is Supplier => s !== null);
  },

  save: (suppliers: Supplier[]): boolean => {
    return storage.set(STORAGE_KEYS.SUPPLIERS, suppliers);
  },

  add: (supplier: Omit<Supplier, 'id' | 'createdAt' | 'updatedAt'>): Supplier => {
    const suppliers = supplierStorage.getAll();
    const newSupplier: Supplier = {
      ...supplier,
      id: generateId(),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    
    tombstones.clear(newSupplier.id);
    suppliers.push(newSupplier);
    supplierStorage.save(suppliers);
    return newSupplier;
  },

  update: (id: string, updates: Partial<Supplier>): Supplier | null => {
    const suppliers = supplierStorage.getAll();
    const index = suppliers.findIndex(s => s.id === id);
    
    if (index === -1) return null;
    
    const ledger = supplierPayableStorage.getAll().filter(e => e.supplierId === id);
    if (updates.currency && ledger.some(e => e.currency !== updates.currency)) throw new Error("Supplier currency cannot change while its ledger contains entries.");
    const updatedSupplier = {
      ...suppliers[index],
      ...updates,
      updatedAt: new Date().toISOString(),
    };
    
    suppliers[index] = updatedSupplier;
    if (!supplierStorage.save(suppliers)) throw new Error("Supplier changes could not be saved on this device.");
    return updatedSupplier;
  },

  hasHistory: (id: string): boolean => {
    return supplierPayableStorage.getAll().some(e => e.supplierId === id)
      || purchaseOrderStorage.getAll().some(po => po.supplierId === id)
      || expenseStorage.getAll().some(e => e.supplierId === id);
  },

  delete: (id: string): boolean => {
    const suppliers = supplierStorage.getAll();
    const filtered = suppliers.filter(s => s.id !== id);
    if (filtered.length === suppliers.length) return false;
    if (supplierStorage.hasHistory(id)) throw new Error("This supplier has financial or purchase history. Mark it inactive instead of deleting it.");

    const products = productStorage.getAll();
    const linked = products.some(p => p.supplierId === id);
    const previousTombstones = storage.get<Record<string, number>>(TOMBSTONES_KEY, {});
    if (!tombstones.add(id)) return false;
    if (linked && !productStorage.save(products.map(p => {
      if (p.supplierId !== id) return p;
      const { supplierId: _supplierId, ...rest } = p;
      return { ...rest, updatedAt: new Date().toISOString() };
    }))) {
      storage.set(TOMBSTONES_KEY, previousTombstones);
      return false;
    }
    if (!supplierStorage.save(filtered)) {
      if (linked) productStorage.save(products);
      storage.set(TOMBSTONES_KEY, previousTombstones);
      return false;
    }
    return true;
  },

  toggleActive: (id: string): Supplier | null => {
    const supplier = supplierStorage.getAll().find(s => s.id === id);
    if (!supplier) return null;
    
    return supplierStorage.update(id, { isActive: !supplier.isActive });
  }
};

// Sales storage functions
export const salesStorage = {
  getAll: (): SalesData[] => {
    return storage.get(STORAGE_KEYS.SALES, []);
  },

  save: (sales: SalesData[]): boolean => {
    return storage.set(STORAGE_KEYS.SALES, sales);
  },

  add: (sale: Omit<SalesData, 'id'>): SalesData => {
    const sales = salesStorage.getAll();
    const newSale: SalesData = {
      ...sale,
      id: generateId(),
    };
    
    sales.push(newSale);
    salesStorage.save(sales);
    return newSale;
  }
};

// Product storage functions
export const productStorage = {
  getAll: (): Product[] => {
    return storage.get(STORAGE_KEYS.PRODUCTS, []);
  },

  save: (products: Product[]): boolean => {
    return storage.set(STORAGE_KEYS.PRODUCTS, products);
  },

  add: (product: Omit<Product, 'id' | 'createdAt' | 'updatedAt'>): Product => {
    const products = productStorage.getAll();
    const newProduct: Product = {
      ...product,
      id: generateId(),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    
    products.push(newProduct);
    productStorage.save(products);
    return newProduct;
  },

  update: (id: string, updates: Partial<Product>): Product | null => {
    const products = productStorage.getAll();
    const index = products.findIndex(p => p.id === id);
    
    if (index === -1) return null;
    
    const updatedProduct = {
      ...products[index],
      ...updates,
      updatedAt: new Date().toISOString(),
    };
    
    products[index] = updatedProduct;
    if (!productStorage.save(products)) return null;
    return updatedProduct;
  },

  delete: (id: string): boolean => {
    const products = productStorage.getAll();
    const filtered = products.filter(p => p.id !== id);
    
    if (filtered.length === products.length) return false;
    
    const previousTombstones = storage.get<Record<string, number>>(TOMBSTONES_KEY, {});
    if (!tombstones.add(id)) return false;
    if (!productStorage.save(filtered)) { storage.set(TOMBSTONES_KEY, previousTombstones); return false; }
    return true;
  },

  updateStock: (id: string, quantity: number): Product | null => {
    const product = productStorage.getAll().find(p => p.id === id);
    if (!product) return null;
    
    return productStorage.update(id, { stock: Math.max(0, product.stock + quantity) });
  },

  getById: (id: string): Product | undefined => {
    return productStorage.getAll().find(p => p.id === id);
  }
};

// Order storage functions
export const orderStorage = {
  getAll: (): Order[] => {
    return storage.get(STORAGE_KEYS.ORDERS, []);
  },

  save: (orders: Order[]): boolean => {
    return storage.set(STORAGE_KEYS.ORDERS, orders);
  },

  add: (order: Omit<Order, 'id' | 'orderNumber' | 'createdAt' | 'updatedAt'>): Order => {
    const orders = orderStorage.getAll();
    const orderNumber = `ORD-${Date.now().toString().slice(-6)}`;
    const newOrder: Order = {
      ...order,
      id: generateId(),
      orderNumber,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    
    orders.push(newOrder);
    if (!orderStorage.save(orders)) throw new Error('Could not save sale on this device.');
    return newOrder;
  },

  update: (id: string, updates: Partial<Order>): Order | null => {
    const orders = orderStorage.getAll();
    const index = orders.findIndex(o => o.id === id);
    
    if (index === -1) return null;
    
    const updatedOrder = {
      ...orders[index],
      ...updates,
      updatedAt: new Date().toISOString(),
    };
    
    orders[index] = updatedOrder;
    if (!orderStorage.save(orders)) return null;
    return updatedOrder;
  },

  delete: (id: string): boolean => {
    const orders = orderStorage.getAll();
    const filtered = orders.filter(o => o.id !== id);
    
    if (filtered.length === orders.length) return false;
    
    const deleted = orders.find(o => o.id === id);
    if (deleted && !financialArchive.merge([deleted])) return false;
    if (!orderStorage.save(filtered)) return false;
    if (!tombstones.add(id)) {
      orderStorage.save(orders);
      return false;
    }
    return true;
  }
};

// Customer storage functions
export const customerStorage = {
  getAll: (): Customer[] => {
    return storage.get(STORAGE_KEYS.CUSTOMERS, []);
  },

  save: (customers: Customer[]): boolean => {
    return storage.set(STORAGE_KEYS.CUSTOMERS, customers);
  },

  add: (customer: Omit<Customer, 'id' | 'totalOrders' | 'totalSpent' | 'createdAt' | 'updatedAt'>): Customer => {
    const customers = customerStorage.getAll();
    const newCustomer: Customer = {
      ...customer,
      id: generateId(),
      totalOrders: 0,
      totalSpent: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    
    customers.push(newCustomer);
    customerStorage.save(customers);
    return newCustomer;
  },

  update: (id: string, updates: Partial<Customer>): Customer | null => {
    const customers = customerStorage.getAll();
    const index = customers.findIndex(c => c.id === id);
    
    if (index === -1) return null;
    
    const updatedCustomer = {
      ...customers[index],
      ...updates,
      updatedAt: new Date().toISOString(),
    };
    
    customers[index] = updatedCustomer;
    customerStorage.save(customers);
    return updatedCustomer;
  },

  delete: (id: string): boolean => {
    const customers = customerStorage.getAll();
    const filtered = customers.filter(c => c.id !== id);
    
    if (filtered.length === customers.length) return false;
    
    tombstones.add(id);
    customerStorage.save(filtered);
    return true;
  }
};

// Settings storage functions
export const settingsStorage = {
  get: (): AppSettings => {
    const defaults: AppSettings = {
      currency: 'PKR',
      dateFormat: 'dd/MM/yyyy',
      theme: 'system' as const,
      taxRate: 18,
      businessName: 'MJ Traders',
      lowStockThreshold: 10,
      unitConversions: { dozenToPiece: 12, gramsPerKg: 1000 },
    };
    const saved = storage.get<Partial<AppSettings>>(STORAGE_KEYS.SETTINGS, {});
    return {
      ...defaults,
      ...saved,
      unitConversions: { ...defaults.unitConversions, ...saved.unitConversions },
      businessName: saved.businessName === 'Bazar Sahara' ? 'MJ Traders' : saved.businessName || defaults.businessName,
    };
  },

  save: (settings: AppSettings): boolean => {
    return storage.set(STORAGE_KEYS.SETTINGS, settings);
  },

  update: (updates: Partial<AppSettings>): AppSettings => {
    const current = settingsStorage.get();
    const updated = { ...current, ...updates };
    settingsStorage.save(updated);
    return updated;
  }
};

// Return storage functions
export const returnStorage = {
  getAll: (): Return[] => {
    return storage.get(STORAGE_KEYS.RETURNS, []);
  },

  save: (returns: Return[]): boolean => {
    return storage.set(STORAGE_KEYS.RETURNS, returns);
  },

  add: (returnData: Omit<Return, 'id' | 'returnNumber' | 'createdAt'>): Return => {
    const returns = returnStorage.getAll();
    const returnNumber = `RET-${Date.now().toString().slice(-6)}`;
    const newReturn: Return = {
      ...returnData,
      id: generateId(),
      returnNumber,
      createdAt: new Date().toISOString(),
    };
    
    returns.push(newReturn);
    returnStorage.save(returns);
    return newReturn;
  },

  update: (id: string, updates: Partial<Return>): Return | null => {
    const returns = returnStorage.getAll();
    const index = returns.findIndex(r => r.id === id);
    
    if (index === -1) return null;
    
    const updatedReturn = {
      ...returns[index],
      ...updates,
    };
    
    returns[index] = updatedReturn;
    returnStorage.save(returns);
    return updatedReturn;
  },

  delete: (id: string): boolean => {
    const returns = returnStorage.getAll();
    const filtered = returns.filter(r => r.id !== id);
    
    if (filtered.length === returns.length) return false;
    
    tombstones.add(id);
    returnStorage.save(filtered);
    return true;
  }
};

// Stock adjustment storage functions
export const adjustmentStorage = {
  getAll: (): StockAdjustment[] => {
    return storage.get(STORAGE_KEYS.STOCK_ADJUSTMENTS, []);
  },

  save: (adjustments: StockAdjustment[]): boolean => {
    return storage.set(STORAGE_KEYS.STOCK_ADJUSTMENTS, adjustments);
  },

  add: (adjustment: Omit<StockAdjustment, 'id' | 'adjustmentNumber' | 'createdAt'>): StockAdjustment => {
    const adjustments = adjustmentStorage.getAll();
    const adjustmentNumber = `ADJ-${Date.now().toString().slice(-6)}`;
    const newAdjustment: StockAdjustment = {
      ...adjustment,
      id: generateId(),
      adjustmentNumber,
      createdAt: new Date().toISOString(),
    };

    adjustments.push(newAdjustment);
    adjustmentStorage.save(adjustments);
    return newAdjustment;
  },

  getById: (id: string): StockAdjustment | undefined => {
    return adjustmentStorage.getAll().find(a => a.id === id);
  },

  getByProduct: (productId: string): StockAdjustment[] => {
    return adjustmentStorage.getAll().filter(a => a.productId === productId);
  }
};

// Purchase order storage functions
export const purchaseOrderStorage = {
  getAll: (): PurchaseOrder[] => {
    return storage.get(STORAGE_KEYS.PURCHASE_ORDERS, []);
  },

  save: (purchaseOrders: PurchaseOrder[]): boolean => {
    return storage.set(STORAGE_KEYS.PURCHASE_ORDERS, purchaseOrders);
  },

  add: (purchaseOrder: Omit<PurchaseOrder, 'id' | 'poNumber' | 'createdAt' | 'updatedAt'>): PurchaseOrder => {
    const purchaseOrders = purchaseOrderStorage.getAll();
    const poNumber = `PO-${Date.now().toString().slice(-6)}`;
    const newPurchaseOrder: PurchaseOrder = {
      ...purchaseOrder,
      id: generateId(),
      poNumber,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    purchaseOrders.push(newPurchaseOrder);
    if (!purchaseOrderStorage.save(purchaseOrders)) throw new Error("Could not save the purchase order on this device.");
    return newPurchaseOrder;
  },

  update: (id: string, updates: Partial<PurchaseOrder>): PurchaseOrder | null => {
    const purchaseOrders = purchaseOrderStorage.getAll();
    const index = purchaseOrders.findIndex(po => po.id === id);

    if (index === -1) return null;

    const updatedPurchaseOrder = {
      ...purchaseOrders[index],
      ...updates,
      updatedAt: new Date().toISOString(),
    };

    purchaseOrders[index] = updatedPurchaseOrder;
    purchaseOrderStorage.save(purchaseOrders);
    return updatedPurchaseOrder;
  },

  delete: (id: string): boolean => {
    const purchaseOrders = purchaseOrderStorage.getAll();
    const filtered = purchaseOrders.filter(po => po.id !== id);

    if (filtered.length === purchaseOrders.length) return false;

    tombstones.add(id);
    purchaseOrderStorage.save(filtered);
    return true;
  },

  getById: (id: string): PurchaseOrder | undefined => {
    return purchaseOrderStorage.getAll().find(po => po.id === id);
  },

  getBySupplier: (supplierId: string): PurchaseOrder[] => {
    return purchaseOrderStorage.getAll().filter(po => po.supplierId === supplierId);
  }
};

// Expense storage functions
export const expenseStorage = {
  getAll: (): Expense[] => {
    return storage.get(STORAGE_KEYS.EXPENSES, []);
  },

  save: (expenses: Expense[]): boolean => {
    return storage.set(STORAGE_KEYS.EXPENSES, expenses);
  },

  add: (expense: Omit<Expense, 'id' | 'expenseNumber' | 'createdAt'>): Expense => {
    const expenses = expenseStorage.getAll();
    const expenseNumber = `EXP-${Date.now().toString().slice(-6)}`;
    const newExpense: Expense = {
      ...expense,
      id: generateId(),
      expenseNumber,
      createdAt: new Date().toISOString(),
    };

    expenses.push(newExpense);
    expenseStorage.save(expenses);
    return newExpense;
  },

  update: (id: string, updates: Partial<Expense>): Expense | null => {
    const expenses = expenseStorage.getAll();
    const index = expenses.findIndex(e => e.id === id);

    if (index === -1) return null;

    const updatedExpense = {
      ...expenses[index],
      ...updates,
    };

    expenses[index] = updatedExpense;
    expenseStorage.save(expenses);
    return updatedExpense;
  },

  delete: (id: string): boolean => {
    const expenses = expenseStorage.getAll();
    const filtered = expenses.filter(e => e.id !== id);

    if (filtered.length === expenses.length) return false;

    tombstones.add(id);
    expenseStorage.save(filtered);
    return true;
  },

  getById: (id: string): Expense | undefined => {
    return expenseStorage.getAll().find(e => e.id === id);
  },

  getBySupplier: (supplierId: string): Expense[] => {
    return expenseStorage.getAll().filter(e => e.supplierId === supplierId);
  },

  getByDateRange: (startDate: string, endDate: string): Expense[] => {
    return expenseStorage.getAll().filter(e => {
      const expenseDate = new Date(e.date);
      return expenseDate >= new Date(startDate) && expenseDate <= new Date(endDate);
    });
  }
};

// Initialize storage on app start
export const initializeStorage = (): void => {
  migrateStorage();
};