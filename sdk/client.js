/**
 * Framework-agnostic client for the x402/USDT rails.
 * Works in Next.js, React Native, plain Node and can be called from Android via HTTP.
 */
export function createRailsClient({ baseUrl = 'http://localhost:8787', apiKey } = {}) {
  const root = baseUrl.replace(/\/$/, '');
  const headers = { Accept: 'application/json', ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}) };

  async function call(path, options = {}) {
    const response = await fetch(`${root}${path}`, {
      ...options,
      headers: { ...headers, ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...(options.headers || {}) },
    });
    const body = await response.json().catch(() => ({}));
    if (response.status === 402) return { paymentRequired: true, requirements: body };
    if (!response.ok) throw new Error(`${response.status}: ${body.error || 'request failed'}`);
    return body;
  }

  const post = (path, data, extraHeaders) => call(path, {
    method: 'POST',
    body: JSON.stringify(data),
    headers: extraHeaders,
  });

  return {
    health: () => call('/health'),
    capabilities: () => call('/capabilities'),
    wallet: {
      balance: (address) => call(`/usdt/balance?address=${encodeURIComponent(address)}`),
      transfers: (address) => call(`/usdt/transfers?address=${encodeURIComponent(address)}`),
    },
    payments: {
      requirements: (resource = '/paid/order') => call(resource),
      pay: (resource, payload) => post(resource, payload, { 'X-PAYMENT': JSON.stringify(payload) }),
    },
    trading: {
      quote: (input) => post('/trade/quote', input),
      placeOrder: (input) => post('/trade/order', input),
    },
    crowdfunding: {
      list: () => call('/crowdfund/campaigns'),
      create: (input) => post('/crowdfund/campaigns', input),
      pledge: (campaignId, input) => post(`/crowdfund/campaigns/${campaignId}/pledge`, input),
    },
    loans: {
      apply: (input) => post('/loans/apply', input),
      schedule: (id) => call(`/loans/${id}/schedule`),
      repay: (id, amountUsd) => post(`/loans/${id}/repay`, { amountUsd }),
    },
  };
}
