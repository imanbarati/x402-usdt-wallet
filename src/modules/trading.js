export function getQuote({ side = 'buy', amountUsd = 0, priceUsd = 0 } = {}) {
  const amount = Number(amountUsd);
  const price = Number(priceUsd);
  if (!(amount > 0) || !(price > 0)) throw new Error('amountUsd and priceUsd must be positive');
  const fee = Math.round(amount * 0.001 * 1e6) / 1e6;
  return {
    side, amountUsd: amount, priceUsd: price,
    quantity: Math.round((amount / price) * 1e8) / 1e8,
    feeUsd: fee, totalUsd: Math.round((amount + fee) * 1e6) / 1e6,
  };
}

export async function placeOrder(input, coll) {
  const quote = getQuote(input);
  const id = `ord_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const order = { id, ...quote, status: 'pending_payment', createdAt: new Date().toISOString() };
  await coll.orders.put(id, order);
  return order;
}

export async function fillOrder(id, txHash, coll) {
  const order = await coll.orders.get(id);
  if (!order) throw new Error('order not found');
  order.status = 'filled';
  order.txHash = txHash || null;
  await coll.orders.put(id, order);
  return order;
}

export function getOrder(id, coll) { return coll.orders.get(id); }
export function listOrders(coll) { return coll.orders.all(); }
