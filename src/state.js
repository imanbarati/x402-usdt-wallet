import { createStore } from './storage.js';

export function collections(env = {}) {
  const store = createStore(env);
  const get = (kind, id) => store.get(`${kind}:${id}`);
  const put = (kind, id, value) => store.put(`${kind}:${id}`, value);
  const all = (kind) => store.list(`${kind}:`);
  return {
    store,
    orders: { get: (id) => get('ord', id), put: (id, value) => put('ord', id, value), all: () => all('ord') },
    campaigns: { get: (id) => get('cmp', id), put: (id, value) => put('cmp', id, value), all: () => all('cmp') },
    pledges: { get: (id) => get('plg', id), put: (id, value) => put('plg', id, value), all: () => all('plg') },
    loans: { get: (id) => get('ln', id), put: (id, value) => put('ln', id, value), all: () => all('ln') },
  };
}
