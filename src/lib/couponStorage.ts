import { storeDeviceStorage } from "@/lib/storeDeviceStorage";
import { Coupon } from "@/types";

const STORAGE_KEY = 'bazar-sahara-coupons';

const getStorage = (): Coupon[] => {
  const data = storeDeviceStorage.getItem(STORAGE_KEY);
  return data ? JSON.parse(data) : [];
};

const saveStorage = (data: Coupon[]) => {
  storeDeviceStorage.setItem(STORAGE_KEY, JSON.stringify(data));
};

export const couponStorage = {
  getAll: (): Coupon[] => {
    return getStorage();
  },

  getById: (id: string): Coupon | undefined => {
    return getStorage().find(c => c.id === id);
  },

  getByCode: (code: string): Coupon | undefined => {
    return getStorage().find(c => c.code.toLowerCase() === code.toLowerCase());
  },

  add: (coupon: Omit<Coupon, 'id' | 'createdAt' | 'updatedAt'>): Coupon => {
    const coupons = getStorage();
    const newCoupon: Coupon = {
      ...coupon,
      id: `coupon-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    saveStorage([...coupons, newCoupon]);
    return newCoupon;
  },

  update: (id: string, updates: Partial<Coupon>): Coupon | null => {
    const coupons = getStorage();
    const index = coupons.findIndex(c => c.id === id);
    if (index === -1) return null;

    coupons[index] = {
      ...coupons[index],
      ...updates,
      updatedAt: new Date().toISOString(),
    };
    saveStorage(coupons);
    return coupons[index];
  },

  delete: (id: string): boolean => {
    const coupons = getStorage();
    const filtered = coupons.filter(c => c.id !== id);
    saveStorage(filtered);
    return filtered.length < coupons.length;
  },

  validateCoupon: (code: string, orderSubtotal: number): { valid: boolean; error?: string; coupon?: Coupon } => {
    const coupon = couponStorage.getByCode(code);
    
    if (!coupon) {
      return { valid: false, error: 'Invalid coupon code' };
    }

    if (!coupon.isActive) {
      return { valid: false, error: 'This coupon is no longer active' };
    }

    const now = new Date();
    const validFrom = new Date(coupon.validFrom);
    const validUntil = new Date(coupon.validUntil);

    if (now < validFrom) {
      return { valid: false, error: 'This coupon is not yet valid' };
    }

    if (now > validUntil) {
      return { valid: false, error: 'This coupon has expired' };
    }

    if (coupon.usageLimit && coupon.usedCount >= coupon.usageLimit) {
      return { valid: false, error: 'This coupon has reached its usage limit' };
    }

    if (coupon.minPurchase && orderSubtotal < coupon.minPurchase) {
      return { valid: false, error: `Minimum purchase of ${coupon.minPurchase} required` };
    }

    return { valid: true, coupon };
  },

  incrementUsage: (id: string): void => {
    const coupon = couponStorage.getById(id);
    if (coupon) {
      couponStorage.update(id, { usedCount: coupon.usedCount + 1 });
    }
  },

  calculateDiscount: (coupon: Coupon, subtotal: number): number => {
    let discount = 0;
    
    if (coupon.type === 'percentage') {
      discount = (subtotal * coupon.value) / 100;
    } else {
      discount = coupon.value;
    }

    // Apply max discount limit if set
    if (coupon.maxDiscount && discount > coupon.maxDiscount) {
      discount = coupon.maxDiscount;
    }

    // Ensure discount doesn't exceed subtotal
    return Math.min(discount, subtotal);
  },
};
