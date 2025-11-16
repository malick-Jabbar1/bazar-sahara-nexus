import { Product } from "@/types";
import { productStorage } from "./storage";

export interface InventoryAlert {
  id: string;
  productId: string;
  productName: string;
  currentStock: number;
  minStock: number;
  severity: 'critical' | 'warning' | 'info';
  suggestedOrderQty: number;
  lastChecked: string;
}

export const inventoryAlerts = {
  checkAllProducts: (): InventoryAlert[] => {
    const products = productStorage.getAll();
    const alerts: InventoryAlert[] = [];

    products.forEach((product) => {
      if (!product.isActive) return;

      const stockPercentage = (product.stock / product.minStock) * 100;
      let severity: 'critical' | 'warning' | 'info' | null = null;

      if (product.stock === 0) {
        severity = 'critical';
      } else if (product.stock < product.minStock) {
        severity = 'critical';
      } else if (stockPercentage <= 150) {
        severity = 'warning';
      }

      if (severity) {
        const suggestedOrderQty = Math.max(
          product.minStock * 2 - product.stock,
          product.minStock
        );

        alerts.push({
          id: `alert-${product.id}`,
          productId: product.id,
          productName: product.name,
          currentStock: product.stock,
          minStock: product.minStock,
          severity,
          suggestedOrderQty,
          lastChecked: new Date().toISOString(),
        });
      }
    });

    return alerts.sort((a, b) => {
      const severityOrder = { critical: 0, warning: 1, info: 2 };
      return severityOrder[a.severity] - severityOrder[b.severity];
    });
  },

  getAlertsByProduct: (productId: string): InventoryAlert | null => {
    const alerts = inventoryAlerts.checkAllProducts();
    return alerts.find((alert) => alert.productId === productId) || null;
  },

  getCriticalAlerts: (): InventoryAlert[] => {
    const alerts = inventoryAlerts.checkAllProducts();
    return alerts.filter((alert) => alert.severity === 'critical');
  },

  getAlertCount: (): number => {
    return inventoryAlerts.checkAllProducts().length;
  },

  getCriticalAlertCount: (): number => {
    return inventoryAlerts.getCriticalAlerts().length;
  },
};
