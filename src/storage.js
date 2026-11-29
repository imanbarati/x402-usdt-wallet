// Durable adapter for Cloudflare KV with an in-memory fallback for local tests.
// The memory map is shared within an isolate only; KV is required for production.
const memory = new Map();

export function createStore(env = {}) {
  const kv = env.RAILS_KV;
  return {
    async get(key) {
      if (kv) return kv.get(key, 'json');
      return memory.has(key) ? memory.get(key) : null;
    },
    async put(key, value) {
      if (kv) await kv.put(key, JSON.stringify(value));
      else memory.set(key, value);
      return value;
    },
    async list(prefix) {
      if (kv) {
        const out = {};
        const result = await kv.list({ prefix });
        for (const item of result.keys || []) {
          const key = typeof item === 'string' ? item : item.name;
          out[key] = await kv.get(key, 'json');
        }
        return out;
      }
      const out = {};
      for (const [key, value] of memory) if (key.startsWith(prefix)) out[key] = value;
      return out;
    },
  };
}

export function hasDurableStore(env = {}) {
  return Boolean(env.RAILS_KV);
}
