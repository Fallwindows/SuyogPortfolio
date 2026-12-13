import test from 'node:test';
import assert from 'node:assert/strict';
import { makeRng, seedString } from '../core/prng.js';
import * as L from './logic.js';

const gen = async date => L.generate({ date, gameId: 'ripple', rng: await makeRng(seedString(date, 'ripple')), srng: null });

test('cos/sin table is exact and symmetric', () => {
  assert.equal(L.COS[0], L.SCALE); assert.equal(L.COS[L.N / 4], 0); assert.equal(L.COS[L.N / 2], -L.SCALE);
  for (let i = 0; i < L.N; i++) { assert.equal(L.COS[i], L.COS[(L.N - i) % L.N]); assert.equal(L.SIN[i] + L.SIN[(L.N - i) % L.N], 0); }
  let h = 0; for (let i = 0; i < L.N; i++) h = (h * 31 + L.COS[i] + 5000) % 1000000007;
  assert.equal(h, TABLE_HASH);
});
const TABLE_HASH = 918978661; // golden: the table must be bit-identical everywhere

test('isqrt is exact', () => {
  for (const n of [0, 1, 2, 3, 4, 15, 16, 17, 99999999, 100000000, 2 ** 40 - 1]) {
    const s = L.isqrt(n); assert.ok(s * s <= n && (s + 1) * (s + 1) > n, String(n));
  }
});

test('golden seed 2026-12-13', async () => {
  const g = await gen('2026-12-13');
  assert.deepEqual(g.puzzle, { G: 14, lambda: 4, bright: [[9, 13], [3, 7], [5, 13], [12, 2]], quiet: [[1, 10], [13, 10]], maxSources: 3, fixed: null });
  assert.deepEqual(g.par, { objective: '0.957', sources: 2 });
  assert.equal(g.secret.parNum, 7656);
  assert.ok(!('parNum' in g.puzzle) && !('best' in g.puzzle));
});

test('par layout scores 1000; near-par scores near 1000; worse scores lower', async () => {
  const g = await gen('2026-12-13');
  const best = g.secret.best;
  assert.equal(L.validate(g.puzzle, g.secret, { sources: best }).score, 1000);
  const near = best.map((s, i) => i === 1 ? { ...s, p: (s.p + 1) % 24 } : s);
  const r = L.validate(g.puzzle, g.secret, { sources: near });
  assert.ok(r.score >= 800 && r.score <= 1000, 'near-par ' + r.score);
  assert.equal(r.tiebreak, 2);
  const one = L.validate(g.puzzle, g.secret, { sources: [best[0]] });
  assert.equal(one.score, 0); // a lone source is flat: objective 0
});

test('illegal submissions throw', async () => {
  const g = await gen('2026-12-13');
  const bad = [null, {}, { sources: [] }, { sources: [{ x: 1, y: 1, p: 0 }, { x: 2, y: 2, p: 0 }, { x: 3, y: 3, p: 0 }, { x: 4, y: 4, p: 0 }] },
    { sources: [{ x: 15, y: 1, p: 0 }] }, { sources: [{ x: -1, y: 1, p: 0 }] }, { sources: [{ x: 1, y: 1, p: 24 }] },
    { sources: [{ x: 1.5, y: 1, p: 0 }] }, { sources: [{ x: '1', y: 1, p: 0 }] }, { sources: [{ x: 1, y: 1, p: 0 }, { x: 1, y: 1, p: 3 }] }];
  for (const s of bad) assert.throws(() => L.validate(g.puzzle, g.secret, s), JSON.stringify(s));
});

test('fixed-source days reject sources on the fixed spot and cap the count', async () => {
  let g = null;
  for (let i = 1; i <= 31 && !g; i++) { const x = await gen(`2027-01-${String(i).padStart(2, '0')}`); if (x.puzzle.fixed) g = x; }
  assert.ok(g, 'found a fixed-source day');
  const f = g.puzzle.fixed;
  assert.throws(() => L.validate(g.puzzle, g.secret, { sources: [{ x: f.x, y: f.y, p: 0 }] }));
  const three = [];
  for (let x = 0; three.length < 3; x++) if (x !== f.x || f.y !== 0) three.push({ x, y: 0, p: 0 });
  assert.throws(() => L.validate(g.puzzle, g.secret, { sources: three }), 'only 2 player sources when one is fixed');
  assert.equal(L.validate(g.puzzle, g.secret, { sources: g.secret.best }).score, 1000);
});

test('30 consecutive dates generate within budget and par validates to 1000', async () => {
  for (let i = 0; i < 30; i++) {
    const d = new Date(Date.UTC(2026, 11, 1 + i)).toISOString().slice(0, 10);
    const t = performance.now(); const g = await gen(d); const ms = performance.now() - t;
    assert.ok(ms < 1500, `${d} took ${ms}`);
    assert.ok(g.secret.parNum > 0, d);
    assert.equal(L.validate(g.puzzle, g.secret, { sources: g.secret.best }).score, 1000, d);
  }
});
