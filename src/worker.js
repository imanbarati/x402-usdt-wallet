import { buildRequirements, parsePaymentHeader, verifyPayment, settlePayment, encodingCheck } from './x402.js';
import { normalizeAddress, usdtBalance, usdtTransfers } from './usdt.js';

const json = (body, status = 200, extra = {}) => new Response(JSON.stringify(body, null, 2), {
  status,
  headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*', ...extra },
});

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    try {
      if (url.pathname === '/' || url.pathname === '/health') {
        return json({ ok: true, service: 'x402-usdt-wallet', note: 'watch-only USDT + x402 settlement template' });
      }

      if (url.pathname === '/usdt/balance' || url.pathname === '/usdt/transfers') {
        const address = normalizeAddress(url.searchParams.get('address') || '');
        if (!address) return json({ error: 'invalid TRON address' }, 400);
        return json(url.pathname.endsWith('balance')
          ? await usdtBalance(env, address)
          : { address, transfers: await usdtTransfers(env, address) });
      }

      if (url.pathname === '/paid/order') {
        const requirements = buildRequirements(env, url.toString());
        const payment = parsePaymentHeader(request.headers.get('X-PAYMENT'));
        if (!payment) {
          return json(requirements, 402, { 'Content-Type': 'application/json' });
        }
        const verification = await verifyPayment(env, payment, requirements);
        if (!verification.isValid) return json({ error: 'payment invalid', detail: verification }, 402);
        const settlement = await settlePayment(env, payment, requirements);
        if (!settlement.success) return json({ error: 'settlement failed', detail: settlement }, 502);
        return json({
          ok: true,
          payer: verification.payer ?? null,
          txHash: settlement.txHash ?? null,
          next: `${env.MOADIAN_BRIDGE_URL || ''}/invoice/submit`,
        });
      }

      if (url.pathname === '/roadmap') {
        return json({ phases: ['watch-only USDT', 'x402 gate', 'merchant settlement', 'hardware custody', 'mainnet hardening'] });
      }

      return json({ error: 'not found' }, 404);
    } catch (error) {
      return json({ error: error instanceof Error ? error.message : String(error) }, 500);
    }
  },
};

export { buildRequirements, parsePaymentHeader, normalizeAddress, encodingCheck };
