import test from 'node:test';
import assert from 'node:assert/strict';
import { createStore, hasDurableStore } from '../src/storage.js';
import { collections } from '../src/state.js';

function fakeKv() {
  const data = new Map();
  return {
    data,
    async get(key, type) { return type === 'json' ? (data.get(key) ?? null) : (data.get(key) ?? null); },
    async put(key, value) { data.set(key, JSON.parse(value)); },
    async list({ prefix }) {
      return { keys: [...data.keys()].filter((key) => key.startsWith(prefix)).map((name) => ({ name })), listComplete: true };
    },
  };
}

test('memory store round-trips and lists by prefix', async () => {
  const store = createStore({});
  await store.put('ord:1', { id: 'ord_1' });
  assert.deepEqual(await store.get('ord:1'), { id: 'ord_1' });
  assert.deepEqual(Object.keys(await store.list('ord:')), ['ord:1']);
  assert.equal(hasDurableStore({}), false);
});

test('KV store serializes values and lists by prefix', async () => {
  const kv = fakeKv();
  const store = createStore({ RAILS_KV: kv });
  await store.put('plg:1', { id: 'plg_1', amountUsd: 5 });
  assert.deepEqual(await store.get('plg:1'), { id: 'plg_1', amountUsd: 5 });
  assert.deepEqual(Object.keys(await store.list('plg:')), ['plg:1']);
  assert.equal(hasDurableStore({ RAILS_KV: kv }), true);
  const coll = collections({ RAILS_KV: kv });
  await coll.loans.put('ln_1', { id: 'ln_1', status: 'active' });
  assert.equal((await coll.loans.get('ln_1')).status, 'active');
});
