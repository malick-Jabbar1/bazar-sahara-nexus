import type { Product } from '@/types';
import { catalogProfit, productMargin } from '@/lib/profitAnalysis';
import { settingsStorage } from '@/lib/storage';
import { ProfitMetrics } from '@/components/reports/ProfitMetrics';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';

export function PricingMargins({ products }: { products: Product[] }) {
  const totals = catalogProfit(products);
  const currency = settingsStorage.get().currency;
  const money = (value: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency, minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value);
  return <section className="space-y-5">
    <h2 className="text-xl font-semibold">Pricing & Margins</h2>
    <ProfitMetrics metrics={[
      { label: 'Inventory Purchase Value', value: money(totals.cost) },
      { label: 'Inventory Retail Value', value: money(totals.retail) },
      { label: 'Potential Gross Profit', value: money(totals.profit) },
      { label: 'Stock-weighted Margin', value: totals.margin === null ? '—' : `${totals.margin.toFixed(1)}%` },
    ]} />
    {products.length === 0 ? <p className="text-muted-foreground py-8">No products found.</p> : <Table>
      <TableHeader><TableRow>{['Product / SKU', 'Category', 'Purchase Price', 'Sale Price', 'Unit Profit', 'Margin', 'On Hand', 'Potential Stock Profit'].map(label => <TableHead key={label}>{label}</TableHead>)}</TableRow></TableHeader>
      <TableBody>{products.map(p => {
        const { profit, margin } = productMargin(p.price, p.cost);
        const tone = profit < 0 ? 'text-destructive' : margin !== null && margin > 15 ? 'text-success' : 'text-warning';
        return <TableRow key={p.id}>
          <TableCell><span className="font-medium">{p.name}</span><p className="text-xs text-muted-foreground">{p.sku}{!p.isActive ? ' · Inactive' : ''}</p></TableCell>
          <TableCell>{p.category}</TableCell><TableCell>{money(p.cost)}</TableCell><TableCell>{money(p.price)}</TableCell>
          <TableCell className={tone}>{money(profit)}</TableCell>
          <TableCell><Badge variant="outline" className={tone}>{margin === null ? 'Unpriced' : `${margin.toFixed(1)}%`}</Badge></TableCell>
          <TableCell>{p.stock} {p.unit}</TableCell><TableCell className={tone}>{money(profit * p.stock)}</TableCell>
        </TableRow>;
      })}</TableBody>
    </Table>}
  </section>;
}
