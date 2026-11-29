// Risk controls. No secret keys are stored in the Worker; signatures use WebCrypto
// with a server-held secret, and the audit trail is hash-chained without encryption.

const enc = new TextEncoder();
const toHex = (bytes) => [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('');

export function parseAllowlist(value = '') {
  return value.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
}

export function isPayerAllowed(env, payer) {
  const list = parseAllowlist(env.PAYER_ALLOWLIST);
  if (!list.length) return true;
  return Boolean(payer) && list.includes(String(payer).toLowerCase());
}

export async function checkDailyLimit(coll, payer, amountUsd, limitUsd, date = new Date()) {
  const day = date.toISOString().slice(0, 10);
  const key = `spend:${day}:${payer || 'unknown'}`;
  const current = (await coll.store.get(key)) || 0;
  const limit = Number(limitUsd || 100);
  if (Number(current) + Number(amountUsd) > limit) {
    throw new Error(`daily limit exceeded: ${current} + ${amountUsd} > ${limit}`);
  }
  await coll.store.put(key, Number(current) + Number(amountUsd));
  return { key, spent: Number(current) + Number(amountUsd), limit };
}

export async function rateLimit(coll, key, limit = 60, windowSeconds = 60) {
  const bucket = `ratelimit:${key}:${Math.floor(Date.now() / (windowSeconds * 1000))}`;
  const count = Number((await coll.store.get(bucket)) || 0) + 1;
  await coll.store.put(bucket, count);
  return { allowed: count <= Number(limit), count, limit: Number(limit) };
}

export async function sha256(text) {
  const digest = await crypto.subtle.digest('SHA-256', enc.encode(text));
  return toHex(digest);
}

export async function auditEvent(coll, event) {
  const previous = (await coll.store.get('audit:chain:head')) || '0'.repeat(64);
  const record = { ...event, previous, at: new Date().toISOString() };
  const hash = await sha256(`${previous}|${JSON.stringify(record)}`);
  record.hash = hash;
  await coll.store.put(`audit:${hash}`, record);
  await coll.store.put('audit:chain:head', hash);
  return record;
}

export async function verifyWebhookSignature(secret, body, signature) {
  if (!secret || !signature) return false;
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const signed = await crypto.subtle.sign('HMAC', key, enc.encode(body));
  const expected = toHex(signed);
  const given = String(signature).replace(/^sha256=/, '').toLowerCase();
  if (expected.length !== given.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ given.charCodeAt(i);
  return diff === 0;
}
