const orders = new Map();

export function getQuote({ side = 'buy', amountUsd = 0, priceUsd = 0 } = {}) {
  const amount = Number(amountUsd);
  const price = Number(priceUsd);
  if (!(amount > 0) || !(price > 0)) throw new Error('amountUsd and priceUsd must be positive');
  const fee = Math.round(amount * 0.001 * 1e6) / 1e6;
  return {
    side,
    amountUsd: amount,
    priceUsd: price,
    quantity: Math.round((amount / price) * 1e8) / 1e8,
    feeUsd: fee,
    totalUsd: Math.round((amount + fee) * 1e6) / 1e6,
  };
}

export function placeOrder(input) {
  const quote = getQuote(input);
  const id = `ord_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const order = { id, ...quote, status: 'pending_payment', createdAt: new Date().toISOString() };
  orders.set(id, order);
  return order;
}

export function fillOrder(id, txHash) {
  const order = orders.get(id);
  if (!order) throw new Error('order not found');
  order.status = 'filled';
  order.txHash = txHash || null;
  return order;
}

export function getOrder(id) { return orders.get(id) || null; }
export function listOrders() { return [...orders.values()]; }
