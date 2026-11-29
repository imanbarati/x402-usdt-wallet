import test from 'node:test';
import assert from 'node:assert/strict';
import { createStore } from '../src/storage.js';
import { collections } from '../src/state.js';
import { isPayerAllowed, checkDailyLimit, rateLimit, auditEvent, verifyWebhookSignature } from '../src/risk.js';

const coll = collections({});

test('allowlist restricts payers when configured', () => {
  assert.equal(isPayerAllowed({}, '0xANY'), true);
  assert.equal(isPayerAllowed({ PAYER_ALLOWLIST: '0xabc, 0xdef' }, '0xABC'), true);
  assert.equal(isPayerAllowed({ PAYER_ALLOWLIST: '0xabc' }, '0x999'), false);
});

test('daily limit accumulates and rejects overages', async () => {
  const local = collections({});
  const first = await checkDailyLimit(local, 'payer1', 40, 100);
  assert.equal(first.spent, 40);
  await assert.rejects(() => checkDailyLimit(local, 'payer1', 70, 100), /daily limit exceeded/);
});

test('rate limit counts within the current window', async () => {
  const local = collections({});
  assert.equal((await rateLimit(local, 'ip1', 2, 60)).allowed, true);
  assert.equal((await rateLimit(local, 'ip1', 2, 60)).allowed, true);
  assert.equal((await rateLimit(local, 'ip1', 2, 60)).allowed, false);
});

test('audit events form a hash chain', async () => {
  const local = collections({});
  const a = await auditEvent(local, { kind: 'settlement', ref: 'ord_1' });
  const b = await auditEvent(local, { kind: 'settlement', ref: 'ord_2' });
  assert.equal(b.previous, a.hash);
  assert.match(a.hash, /^[0-9a-f]{64}$/);
});

test('webhook HMAC signature verifies and rejects tampering', async () => {
  const body = '{"ok":true}';
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode('secret'), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = [...new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(body)))]
    .map((b) => b.toString(16).padStart(2, '0')).join('');
  assert.equal(await verifyWebhookSignature('secret', body, sig), true);
  assert.equal(await verifyWebhookSignature('secret', body + 'x', sig), false);
  assert.equal(await verifyWebhookSignature('', body, sig), false);
});
