const b64 = (s) => (typeof Buffer !== 'undefined' ? Buffer.from(s).toString('base64') : btoa(s));
const unb64 = (s) => {
  if (typeof Buffer !== 'undefined') return Buffer.from(s, 'base64').toString('utf8');
  return atob(s);
};

export function buildRequirements(env, resourceUrl) {
  return {
    x402Version: 1,
    accepts: [{
      scheme: env.X402_SCHEME || 'exact',
      network: env.X402_NETWORK || 'base',
      maxAmountRequired: env.X402_MAX_AMOUNT || '10000',
      resource: resourceUrl,
      description: env.X402_DESCRIPTION || 'Paid resource',
      mimeType: 'application/json',
      payTo: env.PAY_TO || '',
      maxTimeoutSeconds: Number(env.X402_TIMEOUT || 60),
      asset: env.X402_ASSET || '',
      extra: { name: env.X402_CURRENCY || 'USD', version: '1' },
    }],
  };
}

export function parsePaymentHeader(header) {
  if (!header) return null;
  try {
    const value = typeof header === 'string' && header.trim().startsWith('{')
      ? JSON.parse(header)
      : JSON.parse(unb64(header));
    return value && value.x402Version ? value : null;
  } catch {
    return null;
  }
}

async function facilitator(env, path, body) {
  const bases = [env.FACILITATOR_URL, env.FACILITATOR_FALLBACK_URL, 'https://facilitator.x402.org']
    .filter(Boolean)
    .map((base) => base.replace(/\/$/, ''));
  let lastError;
  for (const base of bases) {
    try {
      const response = await fetch(`${base}${path}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const text = await response.text();
      if (!response.ok) throw new Error(`facilitator ${path} failed: ${response.status} ${text.slice(0, 200)}`);
      return JSON.parse(text);
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError;
}

export async function verifyPayment(env, paymentPayload, requirements) {
  return facilitator(env, '/verify', {
    x402Version: paymentPayload.x402Version,
    paymentPayload,
    paymentRequirements: requirements.accepts[0],
  });
}

export async function settlePayment(env, paymentPayload, requirements) {
  return facilitator(env, '/settle', {
    x402Version: paymentPayload.x402Version,
    paymentPayload,
    paymentRequirements: requirements.accepts[0],
  });
}

export function encodingCheck() {
  return b64('x402') === 'eDQwMg==';
}
