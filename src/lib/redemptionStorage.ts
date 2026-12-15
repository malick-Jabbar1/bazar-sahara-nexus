import { storeDeviceStorage } from "@/lib/storeDeviceStorage";
import { RedemptionRequest } from "@/types";
import { loyaltyStorage } from "./loyaltyStorage";

const STORAGE_KEY = 'bazar_redemption_requests';
const POINTS_TO_CURRENCY_RATE = 100; // 100 points = $1

export const redemptionStorage = {
  getAll(): RedemptionRequest[] {
    const stored = storeDeviceStorage.getItem(STORAGE_KEY);
    return stored ? JSON.parse(stored) : [];
  },

  getByCustomer(customerId: string): RedemptionRequest[] {
    return this.getAll().filter(r => r.customerId === customerId);
  },

  getPending(): RedemptionRequest[] {
    return this.getAll().filter(r => r.status === 'pending');
  },

  create(customerId: string, customerName: string, points: number): RedemptionRequest | null {
    const customerLoyalty = loyaltyStorage.getCustomerLoyalty(customerId);
    
    if (points > customerLoyalty.totalPoints) {
      return null;
    }

    const request: RedemptionRequest = {
      id: crypto.randomUUID(),
      customerId,
      customerName,
      pointsToRedeem: points,
      currencyValue: points / POINTS_TO_CURRENCY_RATE,
      status: 'pending',
      createdAt: new Date().toISOString(),
    };

    const all = this.getAll();
    all.push(request);
    storeDeviceStorage.setItem(STORAGE_KEY, JSON.stringify(all));
    return request;
  },

  approve(requestId: string, processedBy: string): boolean {
    const all = this.getAll();
    const index = all.findIndex(r => r.id === requestId);
    
    if (index === -1) return false;
    
    const request = all[index];
    if (request.status !== 'pending') return false;

    // Deduct points from customer
    loyaltyStorage.addTransaction({
      customerId: request.customerId,
      points: request.pointsToRedeem,
      type: 'redeemed',
      description: `Redemption request approved - ${request.currencyValue.toFixed(2)} credit`,
    });

    all[index] = {
      ...request,
      status: 'approved',
      processedAt: new Date().toISOString(),
      processedBy,
    };
    
    storeDeviceStorage.setItem(STORAGE_KEY, JSON.stringify(all));
    return true;
  },

  reject(requestId: string, processedBy: string, notes?: string): boolean {
    const all = this.getAll();
    const index = all.findIndex(r => r.id === requestId);
    
    if (index === -1) return false;
    
    const request = all[index];
    if (request.status !== 'pending') return false;

    all[index] = {
      ...request,
      status: 'rejected',
      notes,
      processedAt: new Date().toISOString(),
      processedBy,
    };
    
    storeDeviceStorage.setItem(STORAGE_KEY, JSON.stringify(all));
    return true;
  },
};
