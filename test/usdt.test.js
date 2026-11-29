import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeAddress } from '../src/usdt.js';

test('accepts a TRON address and rejects junk', () => {
  assert.equal(normalizeAddress('TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t'), 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t');
  assert.equal(normalizeAddress('0xabc'), null);
  assert.equal(normalizeAddress(''), null);
});
