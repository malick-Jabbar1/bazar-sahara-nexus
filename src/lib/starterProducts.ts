import { businessCategories, isBusinessUnit, type BusinessType, type BusinessUnit } from './businessTypes';
import type { Product } from '@/types';

export interface StarterItem { name: string; category: string; unit: BusinessUnit }
const item = (name: string, category: string, unit: BusinessUnit): StarterItem => ({ name, category, unit });
/** Suggestions, not inventory: nothing is saved until the owner supplies real values. */
const STARTERS: Record<BusinessType, StarterItem[]> = {
  karyana: [item('Whole Wheat Atta', 'Flour & Grains', 'kg'), item('Basmati Rice', 'Rice', 'kg'), item('Chana Dal', 'Pulses & Beans', 'kg'), item('Cooking Oil', 'Cooking Oil & Ghee', 'liter'), item('White Sugar', 'Salt, Sugar & Sweeteners', 'kg'), item('Table Salt', 'Salt, Sugar & Sweeteners', 'kg'), item('Tea Pack', 'Tea & Coffee', 'packet'), item('Eggs', 'Dairy & Eggs', 'dozen')],
  wholesale: [item('Flour Bag', 'Flour & Grains', 'kg'), item('Rice Bag', 'Rice', 'kg'), item('Cooking Oil Carton', 'Cooking Oil & Ghee', 'carton'), item('Sugar Bag', 'Salt, Sugar & Sweeteners', 'kg'), item('Tea Carton', 'Tea & Coffee', 'carton'), item('Biscuit Carton', 'Biscuits & Snacks', 'carton')],
  general_retail: [item('Storage Container', 'Household', 'piece'), item('Cooking Pot', 'Kitchenware', 'piece'), item('Notebook', 'Stationery', 'piece'), item('Toy Car', 'Toys & Gifts', 'piece'), item('Phone Charger', 'Mobile Accessories', 'piece'), item('Travel Bag', 'Bags & Luggage', 'piece')],
  bakery: [item('Bread Loaf', 'Bread & Buns', 'piece'), item('Burger Bun', 'Bread & Buns', 'piece'), item('Cake', 'Cakes', 'pound'), item('Pastry', 'Pastries', 'piece'), item('Cookies', 'Biscuits & Cookies', 'kg'), item('Rusk', 'Rusks', 'packet'), item('Mixed Mithai', 'Mithai & Sweets', 'kg')],
  restaurant: [item('Chicken Biryani', 'Rice & Biryani', 'plate'), item('Chicken Karahi', 'Main Course', 'serving'), item('Chicken Tikka', 'BBQ & Grill', 'piece'), item('Burger', 'Fast Food', 'piece'), item('Naan', 'Roti & Naan', 'piece'), item('Tea', 'Tea & Coffee', 'cup'), item('Soft Drink', 'Cold Drinks', 'bottle')],
  garments: [item("Men’s Shirt", 'Men', 'piece'), item('Trousers', 'Men', 'piece'), item('Stitched Suit', 'Stitched Suits', 'set'), item('Unstitched Fabric', 'Unstitched Fabric', 'meter'), item('Shoes', 'Shoes', 'pair'), item('Socks', 'Undergarments & Socks', 'pair'), item('Kids Outfit', 'Kids', 'set'), item('Scarf', 'Accessories', 'piece')],
  pharmacy: [item('Tablet Strip', 'Tablets & Capsules', 'strip'), item('Capsule Box', 'Tablets & Capsules', 'box'), item('Syrup Bottle', 'Syrups', 'bottle'), item('Eye Drops', 'Drops', 'bottle'), item('Bandage', 'Surgical & First Aid', 'piece'), item('Thermometer', 'Medical Devices', 'piece')],
  hardware: [item('Hammer', 'Tools', 'piece'), item('Screwdriver Set', 'Tools', 'set'), item('Electrical Wire', 'Wires & Cables', 'meter'), item('LED Bulb', 'Lighting', 'piece'), item('Water Tap', 'Plumbing & Sanitary', 'piece'), item('Screws', 'Fasteners', 'box'), item('Steel Rod', 'Building Material', 'kg')],
};
export const productNameKey = (name: string) => name.normalize('NFKC').trim().replace(/\s+/g, ' ').toLocaleLowerCase();
export function starterProducts(type: BusinessType): StarterItem[] { return STARTERS[type].map(i => ({ ...i })); }
export interface StarterDraft extends StarterItem { purchasePrice: string; salePrice: string; openingStock: string }
export function planStarterProducts(type: BusinessType, drafts: StarterDraft[], existing: Product[], id: () => string, now: string): Product[] {
  if (!drafts.length) throw new Error('Select at least one product.');
  const names = new Set(existing.map(p => productNameKey(p.name)));
  const skus = new Set(existing.map(p => p.sku.toUpperCase()));
  return drafts.map(d => {
    const name = d.name.trim();
    if (!name || name.length > 120) throw new Error('Product names must contain 1–120 characters.');
    const key = productNameKey(name);
    if (names.has(key)) throw new Error(`${name} already exists. Edit its existing product instead.`);
    names.add(key);
    if (!isBusinessUnit(type, d.unit) || !businessCategories(type).includes(d.category)) throw new Error(`${name} does not match this business type.`);
    const number = (raw: string, label: string) => {
      if (!raw.trim() || !/^\d+(\.\d+)?$/.test(raw.trim())) throw new Error(`Enter a valid ${label} for ${name}.`);
      const n = Number(raw);
      if (!Number.isFinite(n) || n < 0 || n > Number.MAX_SAFE_INTEGER) throw new Error(`Enter a valid ${label} for ${name}.`);
      return n;
    };
    const cost = number(d.purchasePrice, 'purchase price'), price = number(d.salePrice, 'sale price'), stock = number(d.openingStock, 'opening stock');
    let sequence = 1, sku = `START-${type.toUpperCase()}-${sequence}`;
    while (skus.has(sku)) sku = `START-${type.toUpperCase()}-${++sequence}`;
    skus.add(sku);
    return { id: id(), name, category: d.category, unit: d.unit, cost, price, stock, sku, minStock: 0, isActive: true, createdAt: now, updatedAt: now };
  });
}