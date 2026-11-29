import test from 'node:test';
import assert from 'node:assert/strict';
import { buildRequirements, parsePaymentHeader, encodingCheck } from '../src/x402.js';

const env = {
  PAY_TO: '0xabc', X402_NETWORK: 'base', X402_ASSET: '0xtoken', X402_MAX_AMOUNT: '10000',
};

test('builds a 402 payment-requirements object', () => {
  const req = buildRequirements(env, 'https://example.com/paid/order');
  assert.equal(req.x402Version, 1);
  assert.equal(req.accepts[0].network, 'base');
  assert.equal(req.accepts[0].payTo, '0xabc');
  assert.equal(req.accepts[0].resource, 'https://example.com/paid/order');
});

test('parses both raw JSON and base64 payment headers', () => {
  const payload = { x402Version: 1, payload: {}, scheme: 'exact', network: 'base' };
  assert.deepEqual(parsePaymentHeader(JSON.stringify(payload)), payload);
  assert.deepEqual(parsePaymentHeader(Buffer.from(JSON.stringify(payload)).toString('base64')), payload);
  assert.equal(parsePaymentHeader('not-json'), null);
});

test('base64 helper works', () => assert.equal(encodingCheck(), true));
