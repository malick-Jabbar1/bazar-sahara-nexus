// localStorage utilities with graceful migration support

import { Supplier, SalesData, AppSettings } from '@/types';

const STORAGE_KEYS = {
  SUPPLIERS: 'bazar-sahara-suppliers',
  SALES: 'bazar-sahara-sales',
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
      const item = localStorage.getItem(key);
      return item ? JSON.parse(item) : defaultValue;
    } catch (error) {
      console.warn(`Failed to parse localStorage item ${key}:`, error);
      return defaultValue;
    }
  },

  // Set data with error handling
  set: <T>(key: string, value: T): boolean => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (error) {
      console.error(`Failed to save to localStorage ${key}:`, error);
      return false;
    }
  },

  // Remove data
  remove: (key: string): void => {
    try {
      localStorage.removeItem(key);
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
        currency: supplier.currency || 'USD',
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

// Supplier storage functions
export const supplierStorage = {
  getAll: (): Supplier[] => {
    return storage.get(STORAGE_KEYS.SUPPLIERS, []);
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
    
    suppliers.push(newSupplier);
    supplierStorage.save(suppliers);
    return newSupplier;
  },

  update: (id: string, updates: Partial<Supplier>): Supplier | null => {
    const suppliers = supplierStorage.getAll();
    const index = suppliers.findIndex(s => s.id === id);
    
    if (index === -1) return null;
    
    const updatedSupplier = {
      ...suppliers[index],
      ...updates,
      updatedAt: new Date().toISOString(),
    };
    
    suppliers[index] = updatedSupplier;
    supplierStorage.save(suppliers);
    return updatedSupplier;
  },

  delete: (id: string): boolean => {
    const suppliers = supplierStorage.getAll();
    const filtered = suppliers.filter(s => s.id !== id);
    
    if (filtered.length === suppliers.length) return false;
    
    supplierStorage.save(filtered);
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

// Settings storage functions
export const settingsStorage = {
  get: (): AppSettings => {
    return storage.get(STORAGE_KEYS.SETTINGS, {
      currency: 'USD',
      dateFormat: 'MM/dd/yyyy',
      theme: 'system' as const,
    });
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

// Initialize storage on app start
export const initializeStorage = (): void => {
  migrateStorage();
};