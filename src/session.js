// Stateless HMAC-signed session cookie, matching the Cloudflare x402-proxy-template
// pattern: one hour after settlement, repeat visits need no new payment.
const enc = new TextEncoder();
const b64url = (input) => Buffer.from(input).toString('base64url');
const unb64 = (s) => JSON.parse(Buffer.from(s, 'base64url').toString('utf8'));

async function sign(env, data) {
  const secret = env.JWT_SECRET || 'dev-only-secret-change-me';
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(data));
  return Buffer.from(sig).toString('base64url');
}

export async function issueSession(env, claims = {}) {
  const payload = { ...claims, iat: Date.now(), exp: Date.now() + 3600_000 };
  const body = b64url(JSON.stringify(payload));
  return `${body}.${await sign(env, body)}`;
}

export async function verifySession(env, cookieHeader = '') {
  const token = String(cookieHeader)
    .split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith('x402_session='))?.slice('x402_session='.length);
  if (!token) return null;
  const [body, signature] = token.split('.');
  if (!body || !signature || (await sign(env, body)) !== signature) return null;
  try {
    const claims = unb64(body);
    return claims.exp > Date.now() ? claims : null;
  } catch {
    return null;
  }
}

export function sessionCookie(token) {
  return `x402_session=${token}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=3600`;
}

export function parseProtectedPatterns(value) {
  if (Array.isArray(value)) return value;
  if (!value) return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return String(value).split(',').map((s) => s.trim()).filter(Boolean).map((pattern) => ({ pattern }));
  }
}

export function matchesPattern(path, pattern) {
  const prefix = String(pattern).replace(/\*$/, '');
  return path === prefix || (pattern.endsWith('*') && path.startsWith(prefix));
}
