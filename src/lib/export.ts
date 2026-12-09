import Papa from 'papaparse';
import { format } from 'date-fns';

export const exportToCSV = <T extends Record<string, any>>(
  data: T[],
  filename: string,
  columns?: { key: keyof T; label: string }[]
) => {
  try {
    // If columns are specified, map data to only include those columns with labels
    const processedData = columns
      ? data.map(row => {
          const newRow: Record<string, any> = {};
          columns.forEach(col => {
            newRow[col.label] = row[col.key];
          });
          return newRow;
        })
      : data;

    const csv = Papa.unparse(processedData);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    
    link.setAttribute('href', url);
    link.setAttribute('download', `${filename}_${format(new Date(), 'yyyy-MM-dd_HHmmss')}.csv`);
    link.style.visibility = 'hidden';
    
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    
    return true;
  } catch (error) {
    console.error('Export failed:', error);
    return false;
  }
};

export const exportTableToCSV = (tableId: string, filename: string) => {
  try {
    const table = document.getElementById(tableId);
    if (!table) return false;

    const rows = Array.from(table.querySelectorAll('tr'));
    const data = rows.map(row => {
      const cells = Array.from(row.querySelectorAll('th, td'));
      return cells.map(cell => cell.textContent?.trim() || '');
    });

    const csv = Papa.unparse(data);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    
    link.setAttribute('href', url);
    link.setAttribute('download', `${filename}_${format(new Date(), 'yyyy-MM-dd_HHmmss')}.csv`);
    link.style.visibility = 'hidden';
    
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    
    return true;
  } catch (error) {
    console.error('Export failed:', error);
    return false;
  }
};

// Type-safe export functions for specific entities
export const exportSuppliers = (suppliers: any[]) => {
  return exportToCSV(suppliers, 'suppliers', [
    { key: 'name', label: 'Supplier Name' },
    { key: 'email', label: 'Email' },
    { key: 'phone', label: 'Phone' },
    { key: 'country', label: 'Country' },
    { key: 'currency', label: 'Currency' },
    { key: 'paymentMethod', label: 'Payment Method' },
    { key: 'isActive', label: 'Status' },
  ]);
};

export const exportProducts = (products: any[]) => {
  return exportToCSV(products, 'products', [
    { key: 'name', label: 'Product Name' },
    { key: 'sku', label: 'SKU' },
    { key: 'category', label: 'Category' },
    { key: 'price', label: 'Price' },
    { key: 'cost', label: 'Cost' },
    { key: 'stock', label: 'Stock' },
    { key: 'minStock', label: 'Min Stock' },
    { key: 'unit', label: 'Unit' },
    { key: 'isActive', label: 'Status' },
  ]);
};

/**
 * Backup export: produces a CSV with lowercase headers that match
 * the bulk import parser, so the file can be re-imported as-is.
 */
export const exportProductsBackup = (products: any[]) => {
  const data = products.map(p => ({
    name: p.name ?? '',
    category: p.category ?? '',
    sku: p.sku ?? '',
    price: p.price ?? 0,
    cost: p.cost ?? 0,
    stock: p.stock ?? 0,
    minStock: p.minStock ?? 0,
    unit: p.unit ?? 'piece',
    description: p.description ?? '',
    barcode: p.barcode ?? '',
    isActive: p.isActive !== false,
    name_ur: p.translations?.ur ?? '',
    name_ar: p.translations?.ar ?? '',
    name_fa: p.translations?.fa ?? '',
    pack_size: p.packSize ?? '',
  }));
  return exportToCSV(data, 'products_backup');
};

export const exportCustomers = (customers: any[]) => {
  return exportToCSV(customers, 'customers', [
    { key: 'name', label: 'Customer Name' },
    { key: 'email', label: 'Email' },
    { key: 'phone', label: 'Phone' },
    { key: 'city', label: 'City' },
    { key: 'country', label: 'Country' },
    { key: 'totalOrders', label: 'Total Orders' },
    { key: 'totalSpent', label: 'Total Spent' },
  ]);
};

export const exportOrders = (orders: any[]) => {
  const processedOrders = orders.map(order => ({
    orderNumber: order.orderNumber,
    date: format(new Date(order.createdAt), 'yyyy-MM-dd HH:mm'),
    customer: order.customerName || 'Walk-in',
    items: order.items.length,
    subtotal: order.subtotal.toFixed(2),
    tax: order.tax.toFixed(2),
    discount: order.discount.toFixed(2),
    total: order.total.toFixed(2),
    status: order.status,
    paymentMethod: order.paymentMethod,
    paymentStatus: order.paymentStatus,
  }));

  return exportToCSV(processedOrders, 'orders');
};

export const exportInventoryReport = (products: any[]) => {
  const inventoryData = products.map(product => ({
    name: product.name,
    sku: product.sku,
    category: product.category,
    currentStock: product.stock,
    minStock: product.minStock,
    stockStatus: product.stock <= product.minStock ? 'Low Stock' : 'Good',
    unit: product.unit,
    valueAtCost: (product.stock * product.cost).toFixed(2),
    valueAtPrice: (product.stock * product.price).toFixed(2),
  }));

  return exportToCSV(inventoryData, 'inventory_report');
};
