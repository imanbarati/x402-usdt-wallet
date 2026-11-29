import { buildRequirements, parsePaymentHeader, verifyPayment, settlePayment, encodingCheck } from './x402.js';
import { normalizeAddress, usdtBalance, usdtTransfers } from './usdt.js';
import { capabilities, trading, crowdfunding, loans } from './rails.js';

const json = (body, status = 200, extra = {}) => new Response(JSON.stringify(body, null, 2), {
  status,
  headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*', ...extra },
});

async function readBody(request) {
  try { return await request.json(); } catch { return {}; }
}

function applySettlement(ref, txHash) {
  if (!ref) return null;
  if (ref.startsWith('ord_')) return trading.fillOrder(ref, txHash);
  if (ref.startsWith('plg_')) return crowdfunding.fundPledge(ref, txHash);
  if (ref.startsWith('ln_')) return loans.approveLoan(ref);
  return null;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;

    try {
      if (path === '/' || path === '/health') {
        return json({ ok: true, service: 'x402-usdt-wallet', note: 'watch-only USDT + x402 settlement + finance rails' });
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
        return json({
          ok: true,
          payer: verification.payer ?? null,
          txHash: settlement.txHash ?? null,
          settled: applySettlement(ref, settlement.txHash),
          next: `${env.MOADIAN_BRIDGE_URL || ''}/invoice/submit`,
        });
      }

      if (path === '/trade/quote' && request.method === 'POST') {
        return json(trading.getQuote(await readBody(request)));
      }
      if (path === '/trade/order' && request.method === 'POST') {
        const order = trading.placeOrder(await readBody(request));
        return json({ ...order, paymentRef: `/paid/order?ref=${order.id}` }, 201);
      }

      if (path === '/crowdfund/campaigns' && request.method === 'GET') return json({ campaigns: crowdfunding.listCampaigns() });
      if (path === '/crowdfund/campaigns' && request.method === 'POST') {
        return json(crowdfunding.createCampaign(await readBody(request)), 201);
      }
      let match = path.match(/^\/crowdfund\/campaigns\/([^/]+)\/pledge$/);
      if (match && request.method === 'POST') {
        const pledge = crowdfunding.pledge(match[1], await readBody(request));
        return json(pledge, 201);
      }

      if (path === '/loans/apply' && request.method === 'POST') {
        return json(loans.applyForLoan(await readBody(request)), 201);
      }
      match = path.match(/^\/loans\/([^/]+)\/schedule$/);
      if (match) return json({ schedule: loans.repaymentSchedule(match[1]) });
      match = path.match(/^\/loans\/([^/]+)\/repay$/);
      if (match && request.method === 'POST') {
        const body = await readBody(request);
        return json(loans.repayLoan(match[1], body.amountUsd));
      }

      if (path === '/roadmap') {
        return json({ phases: ['watch-only USDT', 'x402 gate', 'finance rails', 'hardware custody', 'mainnet hardening'] });
      }

      return json({ error: 'not found' }, 404);
    } catch (error) {
      return json({ error: error instanceof Error ? error.message : String(error) }, 400);
    }
  },
};

export { buildRequirements, parsePaymentHeader, normalizeAddress, encodingCheck };
