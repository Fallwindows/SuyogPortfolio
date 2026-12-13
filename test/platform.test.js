import test from 'node:test'; import assert from 'node:assert/strict';
import { makeRng } from '../games/core/prng.js';
import { GAMES } from '../games/registry.js';
import { LOGIC } from '../api/_lib/games.js';

test('prng deterministic', async () => {
  const a = await makeRng('2026-12-13-x'), b = await makeRng('2026-12-13-x'), c = await makeRng('2026-12-14-x');
  const xs = [a(), a(), a()], ys = [b(), b(), b()];
  assert.deepEqual(xs, ys); assert.notEqual(xs[0], c());
});
test('every registry game has logic with the contract', () => {
  for (const g of GAMES) { const L = LOGIC[g.id]; assert.ok(L, g.id); assert.equal(typeof L.generate, 'function', g.id); assert.equal(typeof L.validate, 'function', g.id); assert.ok(L.meta && L.meta.id === g.id, g.id); }
});
