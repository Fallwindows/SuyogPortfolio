import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeRng, seedString, sha256Hex } from '../core/prng.js';
import * as L from './logic.js';

const ID = 'join-five';
async function ctxFor(date) {
  return { date, gameId: ID, rng: await makeRng(seedString(date, ID)), srng: await makeRng(seedString(date, ID) + '|test-secret') };
}
const dateAdd = (d, n) => new Date(Date.parse(d) + n * 864e5).toISOString().slice(0, 10);

test('golden seed gives a fixed puzzle and par', async () => {
  const g = await L.generate(await ctxFor('2026-12-01'));
  assert.equal(g.par, 46);
  assert.equal(g.puzzle.rule, 'T');
  assert.equal(g.puzzle.dots.length, 20);
  assert.equal(await sha256Hex(JSON.stringify(g.puzzle)), 'b7e60569bbfd67487952dda6d84f53c81171283604667a483db55a95b2488b30');
  assert.ok(!('solution' in g.puzzle) && !('par' in g.puzzle));
});

test('generation is deterministic', async () => {
  const a = await L.generate(await ctxFor('2026-12-05'));
  const b = await L.generate(await ctxFor('2026-12-05'));
  assert.deepEqual(a, b);
});

test('known-best solution scores 1000, partial scores proportionally, none scores 0', async () => {
  const g = await L.generate(await ctxFor('2026-12-01'));
  const v = L.validate(g.puzzle, g.secret, { moves: g.secret.solution, undos: 3 });
  assert.equal(v.score, 1000);
  assert.equal(v.tiebreak, 3);
  assert.equal(v.detail.finished, true);
  const half = g.secret.solution.slice(0, 23);
  assert.equal(L.validate(g.puzzle, g.secret, { moves: half }).score, Math.round(1000 * 23 / 46));
  assert.equal(L.validate(g.puzzle, g.secret, { moves: [] }).score, 0);
});

test('rules: touching (T) allows a shared end dot, never a shared segment; disjoint (D) forbids both', () => {
  const row = xs => xs.map(x => [x, 5]);
  for (const rule of ['T', 'D']) {
    // shared end dot: line 0..4 (new dot 4), then line 4..8 (new dot 8)
    const s = L.initState({ size: 12, rule, dots: row([0, 1, 2, 3, 5, 6, 7]) });
    L.applyMove(s, [4, 5, 0, 4]);
    if (rule === 'T') L.applyMove(s, [8, 5, 0, 4]);
    else assert.throws(() => L.applyMove(s, [8, 5, 0, 4]));
    // shared segment: line 0..4, then line 2..6 (new dot 6) reuses segments 2-3 and 3-4
    const s2 = L.initState({ size: 12, rule, dots: row([0, 1, 2, 3, 5]) });
    L.applyMove(s2, [4, 5, 0, 4]);
    assert.throws(() => L.applyMove(s2, [6, 5, 0, 4]));
    // crossing a drawn line in another direction is fine: vertical line through (2,5)
    const s3 = L.initState({ size: 12, rule, dots: row([0, 1, 2, 3]).concat([[2, 3], [2, 4], [2, 6]]) });
    L.applyMove(s3, [4, 5, 0, 4]);
    L.applyMove(s3, [2, 7, 1, 4]);
    assert.equal(s3.lines.length, 2);
  }
  // the board edge bounds lines
  const e = L.initState({ size: 6, rule: 'T', dots: row([2, 3, 4, 5]).map(([x]) => [x, 2]) });
  assert.throws(() => L.applyMove(e, [6, 2, 0, 4]));
  L.applyMove(e, [1, 2, 0, 0]);
});

test('illegal submissions throw', async () => {
  const g = await L.generate(await ctxFor('2026-12-01'));
  const P = g.puzzle, S = g.secret, m0 = S.solution[0];
  assert.throws(() => L.validate(P, S, null));
  assert.throws(() => L.validate(P, S, { moves: 5 }));
  assert.throws(() => L.validate(P, S, { moves: [[1, 2, 3]] }));
  assert.throws(() => L.validate(P, S, { moves: [[m0[0], m0[1], m0[2], 9]] }));
  assert.throws(() => L.validate(P, S, { moves: [[-1, 0, 0, 0]] }));
  assert.throws(() => L.validate(P, S, { moves: [[0, 0, 0, 0]] })); // no line there
  assert.throws(() => L.validate(P, S, { moves: [m0, m0] })); // same dot twice
  assert.throws(() => L.validate(P, S, { moves: [P.dots[0].concat([0, 0])] })); // existing dot
  assert.throws(() => L.validate(P, S, { moves: [m0], undos: 'x' }));
});

test('30 consecutive dates: generate, solvable, 20-40 dots, under time budget', async () => {
  let d = '2026-12-13';
  for (let i = 0; i < 30; i++, d = dateAdd(d, 1)) {
    const t = performance.now();
    const g = await L.generate(await ctxFor(d));
    const ms = performance.now() - t;
    assert.ok(ms < 1500, `${d} took ${ms.toFixed(0)} ms`);
    assert.ok(g.puzzle.dots.length >= 20 && g.puzzle.dots.length <= 40, `${d} dots ${g.puzzle.dots.length}`);
    assert.ok(g.par >= 16, `${d} par ${g.par}`);
    const v = L.validate(g.puzzle, g.secret, { moves: g.secret.solution });
    assert.equal(v.score, 1000, d);
    assert.equal(v.detail.finished, true, d);
  }
});
