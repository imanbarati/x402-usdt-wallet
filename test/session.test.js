import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/worker.js';
import { issueSession, verifySession, sessionCookie, parseProtectedPatterns, matchesPattern } from '../src/session.js';

const env = { JWT_SECRET: 'test-secret', PAY_TO: '0xabc', X402_ASSET: '0xtoken' };

test('session token is signed and verifies from a Cookie header', async () => {
  const token = await issueSession(env, { payer: '0xpayer' });
  const cookie = sessionCookie(token);
  assert.match(cookie, /HttpOnly; Secure; SameSite=Lax/);
  const claims = await verifySession(env, cookie);
  assert.equal(claims.payer, '0xpayer');
  assert.equal(await verifySession(env, 'x402_session=tampered.sig'), null);
  assert.equal(await verifySession(env, ''), null);
});

test('__x402/protected returns 402 then content with a valid cookie', async () => {
  const anonymous = await worker.fetch(new Request('https://x/__x402/protected'), env);
  assert.equal(anonymous.status, 402);
  const token = await issueSession(env, { payer: '0xpayer' });
  const authed = await worker.fetch(new Request('https://x/__x402/protected', {
    headers: { Cookie: sessionCookie(token) },
  }), env);
  assert.equal(authed.status, 200);
  assert.match((await authed.json()).message, /Premium content accessed/);
});

test('protected patterns gate proxy mode', async () => {
  const proxyEnv = {
    ...env,
    ORIGIN_URL: 'https://origin.invalid',
    PROTECTED_PATTERNS: JSON.stringify([{ pattern: '/premium/*', price: '$0.01' }]),
  };
  const response = await worker.fetch(new Request('https://x/premium/report'), proxyEnv);
  assert.equal(response.status, 402);
  assert.equal(parseProtectedPatterns(proxyEnv.PROTECTED_PATTERNS)[0].price, '$0.01');
  assert.equal(matchesPattern('/premium/report', '/premium/*'), true);
});
