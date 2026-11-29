import { buildRequirements, parsePaymentHeader, verifyPayment, settlePayment, encodingCheck } from './x402.js';
import { normalizeAddress, usdtBalance, usdtTransfers } from './usdt.js';
import { capabilities, trading, crowdfunding, loans } from './rails.js';
import { collections } from './state.js';
import { hasDurableStore } from './storage.js';

const json = (body, status = 200, extra = {}) => new Response(JSON.stringify(body, null, 2), {
  status,
  headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*', ...extra },
});

async function readBody(request) {
  try { return await request.json(); } catch { return {}; }
}

async function applySettlement(ref, txHash, coll) {
  if (!ref) return null;
  if (ref.startsWith('ord_')) return trading.fillOrder(ref, txHash, coll);
  if (ref.startsWith('plg_')) return crowdfunding.fundPledge(ref, txHash, coll);
  if (ref.startsWith('ln_')) return loans.approveLoan(ref, coll);
  return null;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;
    const coll = collections(env);

    try {
      if (path === '/' || path === '/health') {
        return json({
          ok: true,
          service: 'x402-usdt-wallet',
          durable: hasDurableStore(env),
          note: 'watch-only USDT + x402 settlement + finance rails',
        });
      }
      if (path === '/capabilities') return json({ capabilities });

      if (path === '/usdt/balance' || path === '/usdt/transfers') {
        const address = normalizeAddress(url.searchParams.get('address') || '');
        if (!address) return json({ error: 'invalid TRON address' }, 400);
        return json(path.endsWith('balance')
          ? await usdtBalance(env, address)
          : { address, transfers: await usdtTransfers(env, address) });
      }

      if (path === '/paid/order') {
        const requirements = buildRequirements(env, url.toString());
        const payment = parsePaymentHeader(request.headers.get('X-PAYMENT'));
        if (!payment) return json(requirements, 402);
        const verification = await verifyPayment(env, payment, requirements);
        if (!verification.isValid) return json({ error: 'payment invalid', detail: verification }, 402);
        const settlement = await settlePayment(env, payment, requirements);
        if (!settlement.success) return json({ error: 'settlement failed', detail: settlement }, 502);

        const ref = url.searchParams.get('ref');
        const txHash = settlement.txHash || 'unknown';
        const idemKey = `idem:${txHash}`;
        const cached = await coll.store.get(idemKey);
        if (cached) return json({ ...cached, replayed: true });

        const result = {
          ok: true,
          payer: verification.payer ?? null,
          txHash: settlement.txHash ?? null,
          settled: await applySettlement(ref, settlement.txHash, coll),
          next: `${env.MOADIAN_BRIDGE_URL || ''}/invoice/submit`,
        };
        await coll.store.put(idemKey, result);
        await coll.store.put(`audit:${Date.now()}:${ref || 'generic'}`, {
          ref, txHash, payer: result.payer, at: new Date().toISOString(),
        });
        return json(result);
      }

      if (path === '/trade/quote' && request.method === 'POST') {
        return json(trading.getQuote(await readBody(request)));
      }
      if (path === '/trade/order' && request.method === 'POST') {
        const order = await trading.placeOrder(await readBody(request), coll);
        return json({ ...order, paymentRef: `/paid/order?ref=${order.id}` }, 201);
      }

      if (path === '/crowdfund/campaigns' && request.method === 'GET') {
        return json({ campaigns: await crowdfunding.listCampaigns(coll) });
      }
      if (path === '/crowdfund/campaigns' && request.method === 'POST') {
        return json(await crowdfunding.createCampaign(await readBody(request), coll), 201);
      }
      let match = path.match(/^\/crowdfund\/campaigns\/([^/]+)\/pledge$/);
      if (match && request.method === 'POST') {
        return json(await crowdfunding.pledge(match[1], await readBody(request), coll), 201);
      }

      if (path === '/loans/apply' && request.method === 'POST') {
        return json(await loans.applyForLoan(await readBody(request), coll), 201);
      }
      match = path.match(/^\/loans\/([^/]+)\/schedule$/);
      if (match) {
        const loan = await coll.loans.get(match[1]);
        return json({ schedule: loans.repaymentSchedule(match[1], loan) });
      }
      match = path.match(/^\/loans\/([^/]+)\/repay$/);
      if (match && request.method === 'POST') {
        const body = await readBody(request);
        return json(await loans.repayLoan(match[1], body.amountUsd, coll));
      }

      if (path === '/roadmap') {
        return json({ phases: ['watch-only USDT', 'x402 gate', 'durable finance rails', 'hardware custody', 'mainnet hardening'] });
      }

      return json({ error: 'not found' }, 404);
    } catch (error) {
      return json({ error: error instanceof Error ? error.message : String(error) }, 400);
    }
  },
};

export { buildRequirements, parsePaymentHeader, normalizeAddress, encodingCheck };
