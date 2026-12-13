import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeRng, seedString } from '../core/prng.js';
import * as L from './logic.js';

const gen = async date => L.generate({ date, gameId: 'dig-deep', rng: await makeRng(seedString(date, 'dig-deep')), srng: await makeRng(seedString(date, 'dig-deep') + '|t') });

test('golden seed produces a fixed cave and par', async () => {
  const o = await gen('2026-12-01');
  assert.deepEqual(o.puzzle, { w: 9, h: 8, grid: '##########.*.* oo## #.oo#.##.. .o .##.oo*.*.## ... .*## E. o*.##########', start: 33, budget: 15, gems: 6 });
  assert.deepEqual(o.par, { gems: 4, moves: 13 });
  assert.ok(!JSON.stringify(o.puzzle).includes(o.secret.path));
});

test('best known solution scores 1000', async () => {
  const o = await gen('2026-12-01');
  const r = L.validate(o.puzzle, o.secret, { moves: o.secret.path });
  assert.equal(r.score, 1000);
  assert.equal(r.tiebreak, o.par.moves);
  assert.equal(r.detail.result, 'exit');
});

test('gravity: bottom-to-top order, falling objects crush, resting ones do not', () => {
  // Column of rock over gem over empty: both drop together in one tick (bottom-up processing).
  const G = []; for (let y = 0; y < L.H; y++) for (let x = 0; x < L.W; x++) G.push(x === 0 || y === 0 || x === L.W - 1 || y === L.H - 1 ? '#' : ' ');
  G[1 * L.W + 4] = 'o'; G[2 * L.W + 4] = '*';
  L.tick(G, -1);
  assert.equal(G[2 * L.W + 4], 'O'); assert.equal(G[3 * L.W + 4], '+'); assert.equal(G[1 * L.W + 4], ' ');
  // A resting rock above the player stays; a falling one crushes.
  const A = G.slice(); A[3 * L.W + 4] = 'o'; A[2 * L.W + 4] = ' ';
  assert.equal(L.tick(A, 4 * L.W + 4), false);
  const B = G.slice(); B[3 * L.W + 4] = '+'; B[4 * L.W + 4] = ' ';
  assert.equal(L.tick(B, 4 * L.W + 4), true);
});

test('illegal or malformed submissions throw', async () => {
  const o = await gen('2026-12-01');
  const bad = [null, {}, { moves: 5 }, { moves: 'X' }, { moves: 'UUUU' }, { moves: 'D'.repeat(o.puzzle.budget + 1) }, { moves: o.secret.path + 'U' }];
  for (const b of bad) assert.throws(() => L.validate(o.puzzle, o.secret, b), JSON.stringify(b));
});

test('partial runs score below 1000; non-exit runs capped at 500', async () => {
  const o = await gen('2026-12-01');
  const r = L.validate(o.puzzle, o.secret, { moves: o.secret.path.slice(0, -1) });
  assert.ok(r.score <= 500);
  assert.equal(L.validate(o.puzzle, o.secret, { moves: '' }).score, 0);
});

test('30 consecutive dates generate within budget with a verified, exhaustive par', async () => {
  for (let k = 0; k < 30; k++) {
    const date = new Date(Date.UTC(2027, 0, 1 + k)).toISOString().slice(0, 10);
    const t = performance.now();
    const o = await gen(date);
    const dt = performance.now() - t;
    assert.ok(dt < 1500, `${date} took ${dt.toFixed(0)} ms`);
    assert.ok(o.par.gems >= 3);
    const r = L.validate(o.puzzle, o.secret, { moves: o.secret.path });
    assert.equal(r.score, 1000, date);
    assert.equal(r.detail.gems, o.par.gems);
    // Re-run the exhaustive solver: it completes under the cap and agrees with par.
    const s = L.solve(o.puzzle);
    assert.ok(s && s.gems === o.par.gems && s.moves === o.par.moves, date);
  }
});
