export function parseQuickProductEdit(draft: { price: string; cost: string; stock: string }) {
  const price = Number(draft.price), cost = Number(draft.cost), stock = Number(draft.stock);
  if (!draft.price.trim() || !Number.isFinite(price) || price <= 0) throw new Error("Sale Price must be greater than zero.");
  if (!draft.cost.trim() || !Number.isFinite(cost) || cost < 0) throw new Error("Purchase Price must be zero or more.");
  if (!draft.stock.trim() || !Number.isFinite(stock) || stock < 0) throw new Error("Quantity must be zero or more.");
  return { price, cost, stock };
}
