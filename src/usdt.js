const CONTRACT = 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t';

export function normalizeAddress(address) {
  return typeof address === 'string' && /^T[1-9A-HJ-NP-Za-km-z]{33}$/.test(address) ? address : null;
}

function headers(env) {
  return {
    Accept: 'application/json',
    ...(env.TRONGRID_API_KEY ? { 'TRON-PRO-API-KEY': env.TRONGRID_API_KEY } : {}),
  };
}

export async function usdtBalance(env, address) {
  const contract = env.USDT_TRC20_CONTRACT || CONTRACT;
  const base = (env.TRONGRID_BASE || 'https://api.trongrid.io').replace(/\/$/, '');
  const url = `${base}/v1/accounts/${address}/tokens?contract_address=${contract}`;
  const response = await fetch(url, { headers: headers(env) });
  if (!response.ok) throw new Error(`TronGrid balance failed: ${response.status}`);
  const json = await response.json();
  const raw = json.data?.[0]?.balance ?? 0;
  return { address, contract, raw: String(raw), usdt: Number(raw) / 1e6 };
}

export async function usdtTransfers(env, address, limit = 20) {
  const contract = env.USDT_TRC20_CONTRACT || CONTRACT;
  const base = (env.TRONGRID_BASE || 'https://api.trongrid.io').replace(/\/$/, '');
  const url = `${base}/v1/accounts/${address}/events?contract_address=${contract}&event_name=Transfer&only_confirmed=true&limit=${limit}`;
  const response = await fetch(url, { headers: headers(env) });
  if (!response.ok) throw new Error(`TronGrid events failed: ${response.status}`);
  const json = await response.json();
  return (json.data || []).map((event) => ({
    txHash: event.transaction_id,
    from: event.result?.from,
    to: event.result?.to,
    amount: Number(event.result?.value ?? 0) / 1e6,
    timestamp: event.block_timestamp,
  }));
}
