import { storeDeviceStorage } from "@/lib/storeDeviceStorage";
import { LoyaltyTier, LoyaltyTransaction, CustomerLoyalty } from '@/types';

const STORAGE_KEYS = {
  TIERS: 'loyalty_tiers',
  TRANSACTIONS: 'loyalty_transactions',
  CUSTOMER_LOYALTY: 'customer_loyalty',
};

// Default tiers
const DEFAULT_TIERS: LoyaltyTier[] = [
  { id: '1', name: 'Bronze', minPoints: 0, discount: 0, color: 'hsl(25, 75%, 47%)' },
  { id: '2', name: 'Silver', minPoints: 100, discount: 5, color: 'hsl(0, 0%, 63%)' },
  { id: '3', name: 'Gold', minPoints: 500, discount: 10, color: 'hsl(45, 100%, 51%)' },
  { id: '4', name: 'Platinum', minPoints: 1000, discount: 15, color: 'hsl(240, 21%, 68%)' },
];

export const loyaltyStorage = {
  // Tiers
  getTiers: (): LoyaltyTier[] => {
    const stored = storeDeviceStorage.getItem(STORAGE_KEYS.TIERS);
    if (!stored) {
      storeDeviceStorage.setItem(STORAGE_KEYS.TIERS, JSON.stringify(DEFAULT_TIERS));
      return DEFAULT_TIERS;
    }
    return JSON.parse(stored);
  },

  saveTiers: (tiers: LoyaltyTier[]) => {
    storeDeviceStorage.setItem(STORAGE_KEYS.TIERS, JSON.stringify(tiers));
  },

  // Transactions
  getTransactions: (): LoyaltyTransaction[] => {
    const stored = storeDeviceStorage.getItem(STORAGE_KEYS.TRANSACTIONS);
    return stored ? JSON.parse(stored) : [];
  },

  addTransaction: (transaction: Omit<LoyaltyTransaction, 'id' | 'createdAt'>) => {
    const transactions = loyaltyStorage.getTransactions();
    const newTransaction: LoyaltyTransaction = {
      ...transaction,
      id: Date.now().toString(),
      createdAt: new Date().toISOString(),
    };
    transactions.push(newTransaction);
    storeDeviceStorage.setItem(STORAGE_KEYS.TRANSACTIONS, JSON.stringify(transactions));
    
    // Update customer loyalty
    loyaltyStorage.updateCustomerPoints(transaction.customerId, transaction.points, transaction.type);
    
    return newTransaction;
  },

  getCustomerTransactions: (customerId: string): LoyaltyTransaction[] => {
    return loyaltyStorage.getTransactions().filter(t => t.customerId === customerId);
  },

  // Customer Loyalty
  getCustomerLoyalty: (customerId: string): CustomerLoyalty => {
    const stored = storeDeviceStorage.getItem(STORAGE_KEYS.CUSTOMER_LOYALTY);
    const loyalties: Record<string, CustomerLoyalty> = stored ? JSON.parse(stored) : {};
    
    if (!loyalties[customerId]) {
      loyalties[customerId] = {
        customerId,
        totalPoints: 0,
        currentTier: DEFAULT_TIERS[0].id,
        lifetimePoints: 0,
      };
    }
    
    return loyalties[customerId];
  },

  updateCustomerPoints: (customerId: string, points: number, type: 'earned' | 'redeemed') => {
    const stored = storeDeviceStorage.getItem(STORAGE_KEYS.CUSTOMER_LOYALTY);
    const loyalties: Record<string, CustomerLoyalty> = stored ? JSON.parse(stored) : {};
    
    if (!loyalties[customerId]) {
      loyalties[customerId] = {
        customerId,
        totalPoints: 0,
        currentTier: DEFAULT_TIERS[0].id,
        lifetimePoints: 0,
      };
    }
    
    if (type === 'earned') {
      loyalties[customerId].totalPoints += points;
      loyalties[customerId].lifetimePoints += points;
    } else {
      loyalties[customerId].totalPoints -= points;
    }
    
    // Update tier
    const tiers = loyaltyStorage.getTiers().sort((a, b) => b.minPoints - a.minPoints);
    const currentTier = tiers.find(t => loyalties[customerId].totalPoints >= t.minPoints);
    if (currentTier) {
      loyalties[customerId].currentTier = currentTier.id;
    }
    
    storeDeviceStorage.setItem(STORAGE_KEYS.CUSTOMER_LOYALTY, JSON.stringify(loyalties));
  },

  getAllCustomerLoyalties: (): CustomerLoyalty[] => {
    const stored = storeDeviceStorage.getItem(STORAGE_KEYS.CUSTOMER_LOYALTY);
    const loyalties: Record<string, CustomerLoyalty> = stored ? JSON.parse(stored) : {};
    return Object.values(loyalties);
  },

  calculatePointsForSale: (amount: number): number => {
    // 1 point per dollar spent
    return Math.floor(amount);
  },

  getTierByPoints: (points: number): LoyaltyTier => {
    const tiers = loyaltyStorage.getTiers().sort((a, b) => b.minPoints - a.minPoints);
    return tiers.find(t => points >= t.minPoints) || tiers[tiers.length - 1];
  },
};
