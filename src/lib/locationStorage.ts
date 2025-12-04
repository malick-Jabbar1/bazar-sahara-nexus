import { Location, StockTransfer, Product } from '@/types';
import { storage, generateId, productStorage } from './storage';

const STORAGE_KEYS = {
  LOCATIONS: 'bazar-sahara-locations',
  TRANSFERS: 'bazar-sahara-stock-transfers',
  PRODUCT_LOCATIONS: 'bazar-sahara-product-locations',
} as const;

// Location storage functions
export const locationStorage = {
  getAll: (): Location[] => {
    return storage.get(STORAGE_KEYS.LOCATIONS, []);
  },

  save: (locations: Location[]): boolean => {
    return storage.set(STORAGE_KEYS.LOCATIONS, locations);
  },

  add: (location: Omit<Location, 'id' | 'createdAt' | 'updatedAt'>): Location => {
    const locations = locationStorage.getAll();
    const newLocation: Location = {
      ...location,
      id: generateId(),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    locations.push(newLocation);
    locationStorage.save(locations);
    return newLocation;
  },

  update: (id: string, updates: Partial<Location>): Location | null => {
    const locations = locationStorage.getAll();
    const index = locations.findIndex(l => l.id === id);

    if (index === -1) return null;

    const updatedLocation = {
      ...locations[index],
      ...updates,
      updatedAt: new Date().toISOString(),
    };

    locations[index] = updatedLocation;
    locationStorage.save(locations);
    return updatedLocation;
  },

  delete: (id: string): boolean => {
    const locations = locationStorage.getAll();
    const filtered = locations.filter(l => l.id !== id);

    if (filtered.length === locations.length) return false;

    locationStorage.save(filtered);
    return true;
  },

  getById: (id: string): Location | undefined => {
    return locationStorage.getAll().find(l => l.id === id);
  },
};

// Stock transfer storage functions
export const transferStorage = {
  getAll: (): StockTransfer[] => {
    return storage.get(STORAGE_KEYS.TRANSFERS, []);
  },

  save: (transfers: StockTransfer[]): boolean => {
    return storage.set(STORAGE_KEYS.TRANSFERS, transfers);
  },

  add: (transfer: Omit<StockTransfer, 'id' | 'transferNumber' | 'createdAt'>): StockTransfer => {
    const transfers = transferStorage.getAll();
    const transferNumber = `TRF-${Date.now().toString().slice(-6)}`;
    const newTransfer: StockTransfer = {
      ...transfer,
      id: generateId(),
      transferNumber,
      createdAt: new Date().toISOString(),
    };

    transfers.push(newTransfer);
    transferStorage.save(transfers);
    return newTransfer;
  },

  update: (id: string, updates: Partial<StockTransfer>): StockTransfer | null => {
    const transfers = transferStorage.getAll();
    const index = transfers.findIndex(t => t.id === id);

    if (index === -1) return null;

    const updatedTransfer = {
      ...transfers[index],
      ...updates,
    };

    transfers[index] = updatedTransfer;
    transferStorage.save(transfers);
    return updatedTransfer;
  },

  approve: (id: string, processedBy: string): StockTransfer | null => {
    const transfer = transferStorage.getAll().find(t => t.id === id);
    if (!transfer || transfer.status !== 'pending') return null;

    // Update product stock (for single stock model, just update the main stock)
    const product = productStorage.getById(transfer.productId);
    if (product) {
      // Transfer moves stock - no net change in single stock model
      // This is a record-keeping operation
    }

    return transferStorage.update(id, {
      status: 'approved',
      processedAt: new Date().toISOString(),
      processedBy,
    });
  },

  reject: (id: string, processedBy: string, notes?: string): StockTransfer | null => {
    return transferStorage.update(id, {
      status: 'rejected',
      processedAt: new Date().toISOString(),
      processedBy,
      notes: notes || undefined,
    });
  },

  getPending: (): StockTransfer[] => {
    return transferStorage.getAll().filter(t => t.status === 'pending');
  },

  getByLocation: (locationId: string): StockTransfer[] => {
    return transferStorage.getAll().filter(
      t => t.fromLocationId === locationId || t.toLocationId === locationId
    );
  },
};

// Product-Location mapping for tracking which products are at which location
interface ProductLocation {
  productId: string;
  locationId: string;
}

export const productLocationStorage = {
  getAll: (): ProductLocation[] => {
    return storage.get(STORAGE_KEYS.PRODUCT_LOCATIONS, []);
  },

  save: (mappings: ProductLocation[]): boolean => {
    return storage.set(STORAGE_KEYS.PRODUCT_LOCATIONS, mappings);
  },

  setProductLocation: (productId: string, locationId: string): void => {
    const mappings = productLocationStorage.getAll();
    const existingIndex = mappings.findIndex(m => m.productId === productId);

    if (existingIndex !== -1) {
      mappings[existingIndex].locationId = locationId;
    } else {
      mappings.push({ productId, locationId });
    }

    productLocationStorage.save(mappings);
  },

  getProductLocation: (productId: string): string | null => {
    const mapping = productLocationStorage.getAll().find(m => m.productId === productId);
    return mapping?.locationId || null;
  },

  getProductsAtLocation: (locationId: string): string[] => {
    return productLocationStorage.getAll()
      .filter(m => m.locationId === locationId)
      .map(m => m.productId);
  },
};
