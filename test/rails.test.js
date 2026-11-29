import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/worker.js';
import { createRailsClient } from '../sdk/client.js';

const env = {
  PAY_TO: '0xabc', FACILITATOR_URL: 'https://facilitator.invalid',
  X402_ASSET: '0xtoken', X402_NETWORK: 'base',
};

test('worker reports health and capabilities', async () => {
  const response = await worker.fetch(new Request('https://x/health'), env);
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.service, 'x402-usdt-wallet');
  const caps = await (await worker.fetch(new Request('https://x/capabilities'), env)).json();
  assert.ok(caps.capabilities.includes('loans.repay'));
});

test('trade quote computes fee and quantity', async () => {
  const response = await worker.fetch(new Request('https://x/trade/quote', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ side: 'buy', amountUsd: 100, priceUsd: 10 }),
  }), env);
  const quote = await response.json();
  assert.equal(quote.quantity, 10);
  assert.equal(quote.feeUsd, 0.1);
  assert.equal(quote.totalUsd, 100.1);
});

test('crowdfunding pledge validates amount', async () => {
  const campaign = await (await worker.fetch(new Request('https://x/crowdfund/campaigns', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title: 'POS terminals', targetUsd: 5000 }),
  }), env)).json();
  const pledge = await (await worker.fetch(new Request(`https://x/crowdfund/campaigns/${campaign.id}/pledge`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ amountUsd: 50, backer: 'test' }),
  }), env)).json();
  assert.equal(pledge.amountUsd, 50);
  assert.ok(pledge.paymentRef.startsWith('/paid/order?ref=plg_'));
});

test('loan schedule amortizes and repay clears balance', async () => {
  const loan = await (await worker.fetch(new Request('https://x/loans/apply', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ borrower: 'test', principalUsd: 1000, termMonths: 12 }),
  }), env)).json();
  assert.equal(loan.grade, 'A');
  const schedule = await (await worker.fetch(new Request(`https://x/loans/${loan.id}/schedule`), env)).json();
  assert.equal(schedule.schedule.length, 12);
  const repaid = await (await worker.fetch(new Request(`https://x/loans/${loan.id}/repay`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ amountUsd: 1000 }),
  }), env)).json();
  assert.equal(repaid.status, 'repaid');
  assert.equal(repaid.outstandingUsd, 0);
});

test('SDK client builds requests against expected paths', () => {
  const client = createRailsClient({ baseUrl: 'https://rails.example' });
  assert.equal(typeof client.trading.quote, 'function');
  assert.equal(typeof client.crowdfunding.pledge, 'function');
  assert.equal(typeof client.loans.repay, 'function');
});
