import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { makeRng, seedString } from '../core/prng.js';
import * as L from './logic.js';

const ID = 'cascade';
async function build(date) {
  const rng = await makeRng(seedString(date, ID));
  const srng = await makeRng(seedString(date, ID) + '|test');
  return L.generate({ date, gameId: ID, rng, srng });
}
const sha = o => createHash('sha256').update(JSON.stringify(o)).digest('hex');

// Independent slow reference simulation with arrays and sets.
function naiveValue(puzzle, picks) {
  const n = puzzle.nodes.length;
  const nb = Array.from({ length: n }, () => []);
  for (const [a, b] of puzzle.edges) { nb[a].push(b); nb[b].push(a); }
  const spread = puzzle.mode === 'spread';
  const on = new Set(spread ? picks : puzzle.sources);
  const blocked = new Set(spread ? [] : picks);
  for (;;) {
    const add = [];
    for (let i = 0; i < n; i++) if (!on.has(i) && !blocked.has(i) && nb[i].filter(j => on.has(j)).length >= puzzle.nodes[i].t) add.push(i);
    if (!add.length) break;
    add.forEach(i => on.add(i));
  }
  return spread ? on.size : n - on.size;
}
function naiveBest(puzzle) {
  const n = puzzle.nodes.length;
  const cands = [...Array(n).keys()].filter(i => !(puzzle.sources || []).includes(i));
  let best = -1;
  const rec = (start, chosen) => {
    if (chosen.length === puzzle.k) { best = Math.max(best, naiveValue(puzzle, chosen)); return; }
    for (let i = start; i < cands.length; i++) rec(i + 1, [...chosen, cands[i]]);
  };
  rec(0, []);
  return best;
}

test('golden seeds (one spread day, one contain day)', async () => {
  const a = await build('2026-12-13');
  assert.equal(a.puzzle.mode, 'spread');
  assert.equal(a.puzzle.k, 2);
  assert.equal(a.par, 11);
  assert.deepEqual(a.secret.solution, [5, 14]);
  assert.equal(sha(a.puzzle), '86e54f6a5869fbe002e1a14b0b7b4ceccea2ef8826fef6763e06c9c46d91b3d1');
  const b = await build('2026-12-12');
  assert.equal(b.puzzle.mode, 'contain');
  assert.equal(b.puzzle.k, 4);
  assert.equal(b.par, 26);
  assert.deepEqual(b.secret.solution, [0, 18, 22, 24]);
  assert.equal(sha(b.puzzle), '72f9324a9776ec2ca6aff448e922edd48066b417fbf8b79dc1f8f5251a86c94d');
  assert.deepEqual(await build('2026-12-13'), a);
});

test('par solution scores 1000; a weak pick scores less', async () => {
  for (const d of ['2026-12-13', '2026-12-12']) {
    const g = await build(d);
    const r = L.validate(g.puzzle, g.secret, { nodes: g.secret.solution });
    assert.equal(r.score, 1000);
    // Order of picks does not matter.
    assert.equal(L.validate(g.puzzle, g.secret, { nodes: g.secret.solution.slice().reverse() }).score, 1000);
    // Without the secret, par is recomputed and agrees.
    assert.equal(L.validate(g.puzzle, null, { nodes: g.secret.solution }).score, 1000);
    // Some other legal pick scores below 1000 (the first subset that is worse than par).
    const cands = [...Array(g.puzzle.nodes.length).keys()].filter(i => !(g.puzzle.sources || []).includes(i));
    let worse = null;
    for (let s = 0; s + g.puzzle.k <= cands.length && !worse; s++) {
      const pick = cands.slice(s, s + g.puzzle.k);
      if (L.simulate(g.puzzle, pick).value < g.par) worse = pick;
    }
    assert.ok(worse);
    const w = L.validate(g.puzzle, g.secret, { nodes: worse });
    assert.ok(w.score < 1000 && w.score >= 0);
    assert.equal(w.score, Math.round(1000 * naiveValue(g.puzzle, worse) / g.par));
  }
});

test('malformed submissions throw', async () => {
  const a = await build('2026-12-13'); // spread, k = 2
  const n = a.puzzle.nodes.length;
  const badA = [null, [5, 14], {}, { nodes: [5] }, { nodes: [5, 14, 1] }, { nodes: [5, 5] }, { nodes: [5, -1] },
    { nodes: [5, n] }, { nodes: [5, 1.5] }, { nodes: ['5', 14] }, { nodes: 'x' }];
  for (const s of badA) assert.throws(() => L.validate(a.puzzle, a.secret, s), JSON.stringify(s));
  const b = await build('2026-12-12'); // contain
  const src = b.puzzle.sources[0];
  const others = [...Array(b.puzzle.nodes.length).keys()].filter(i => !b.puzzle.sources.includes(i)).slice(0, b.puzzle.k - 1);
  assert.throws(() => L.validate(b.puzzle, b.secret, { nodes: [src, ...others] }), /source/);
});

test('30 consecutive dates: both modes, solvable, optimal, fast, no leaks', async () => {
  const modes = new Set();
  for (let i = 0; i < 30; i++) {
    const date = new Date(Date.UTC(2026, 11, 13 + i)).toISOString().slice(0, 10);
    const t = performance.now();
    const g = await build(date);
    const ms = performance.now() - t;
    assert.ok(ms < 500, `${date} took ${ms.toFixed(0)} ms`);
    const P = g.puzzle;
    modes.add(P.mode);
    assert.equal(P.mode, L.modeFor(date));
    assert.ok(P.nodes.length >= 20 && P.nodes.length <= 28, `${date} n=${P.nodes.length}`);
    assert.ok(P.k >= 2 && P.k <= 4);
    assert.ok(!('par' in P) && !('solution' in P));
    for (const v of P.nodes) assert.ok(v.t >= 1 && v.t <= 3);
    assert.equal(g.secret.solution.length, P.k);
    assert.equal(L.validate(P, g.secret, { nodes: g.secret.solution }).score, 1000);
    assert.equal(naiveValue(P, g.secret.solution), g.par);
    if (i < 6) assert.equal(naiveBest(P), g.par, `${date} brute force disagrees`);
  }
  assert.deepEqual([...modes].sort(), ['contain', 'spread']);
});
