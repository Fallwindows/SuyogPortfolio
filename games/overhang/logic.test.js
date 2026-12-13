import test from 'node:test';
import assert from 'node:assert/strict';
import { makeRng, seedString, mulberry32 } from '../core/prng.js';
import * as L from './logic.js';

const gen = async date => L.generate({ date, gameId: 'overhang', rng: await makeRng(seedString(date, 'overhang')), srng: null });

test('oriented shapes: integer statics, convex, mirror/flip consistent', async () => {
  const g = await gen('2026-12-13');
  for (const b of g.puzzle.blocks) for (let o = 0; o < 4; o++) {
    const s = L.shape(b, o);
    assert.ok(s.M > 0 && Number.isInteger(s.M) && Number.isInteger(s.Q));
    assert.equal(s.M, L.shape(b, 0).M);
    assert.ok(s.bl < s.br && s.tl < s.tr);
    // mirrored centroid reflects about the width
    if (o === 1) { const s0 = L.shape(b, 0); assert.equal(s.Q + s0.Q, 3 * s0.M * s0.W); }
  }
});

test('golden seed 2026-12-13', async () => {
  const g = await gen('2026-12-13');
  assert.equal(g.puzzle.blocks.length, 8);
  assert.equal(g.puzzle.wind, 2);
  assert.deepEqual(g.puzzle.blocks[0], { v: [[5, 0], [45, 0], [32, 11], [9, 11], [0, 8]], h: 11, rho: 3 });
  assert.deepEqual(g.puzzle.blocks[7], { v: [[8, 0], [27, 0], [38, 3], [41, 9], [0, 9], [3, 5]], h: 9, rho: 2 });
  assert.deepEqual(g.par, { overhang: 73, blocks: 8 });
  assert.ok(!('parOverhang' in g.puzzle) && !('best' in g.puzzle));
});

test('par stack scores 1000; a near-par stack scores near 1000', async () => {
  const g = await gen('2026-12-13');
  const best = g.secret.best.blocks;
  const r = L.validate(g.puzzle, g.secret, { blocks: best });
  assert.equal(r.score, 1000); assert.equal(r.detail.overhang, 73); assert.equal(r.tiebreak, best.length);
  const near = best.map(b => ({ ...b, x: b.x - 1 })); // whole stack one unit back from the edge
  const n = L.validate(g.puzzle, g.secret, { blocks: near });
  assert.equal(n.score, Math.floor(1000 * 72 / 73));
});

test('unstable and illegal submissions throw', async () => {
  const g = await gen('2026-12-13');
  const best = g.secret.best.blocks;
  assert.throws(() => L.validate(g.puzzle, g.secret, { blocks: best.map(b => ({ ...b, x: b.x + 6 })) }), /unstable/);
  const top = best.length - 1;
  assert.throws(() => L.validate(g.puzzle, g.secret, { blocks: best.map((b, i) => i === top ? { ...b, x: b.x + 80 } : b) }), /unstable/);
  assert.throws(() => L.validate(g.puzzle, g.secret, { blocks: [{ o: 0, x: 10 }] }), /unstable/); // entirely off the table
  const bad = [null, {}, { blocks: [] }, { blocks: Array(9).fill({ o: 0, x: -20 }) }, { blocks: [{ o: 4, x: -20 }] },
    { blocks: [{ o: 0, x: 1.5 }] }, { blocks: [{ o: 0, x: 100000 }] }, { blocks: [{ o: '0', x: -20 }] }, { blocks: [null] }];
  for (const s of bad) assert.throws(() => L.validate(g.puzzle, g.secret, s), JSON.stringify(s));
});

test('wind margin is enforced exactly (inclusive boundary)', () => {
  const sq = { v: [[0, 0], [20, 0], [20, 10], [0, 10]], h: 10, rho: 1 };
  const p0 = { blocks: [sq], wind: 0 }, p2 = { blocks: [sq], wind: 2 };
  // centre at x+10. No wind: COM may sit exactly on the edge (x = -10). Wind 2: needs x <= -12.
  assert.ok(L.analyse(p0, [{ o: 0, x: -10 }]).stable);
  assert.ok(!L.analyse(p0, [{ o: 0, x: -9 }]).stable);
  assert.ok(!L.analyse(p2, [{ o: 0, x: -11 }]).stable);
  assert.ok(L.analyse(p2, [{ o: 0, x: -12 }]).stable);
  assert.equal(L.analyse(p2, [{ o: 0, x: -12 }]).overhang, 8);
});

test('random legal stacks do not beat par', async () => {
  for (const d of ['2026-12-13', '2026-12-14', '2026-12-15']) {
    const g = await gen(d); const SH = L.shapes(g.puzzle); const rnd = mulberry32(99);
    let tried = 0, legal = 0;
    while (tried++ < 4000) {
      const n = 1 + Math.floor(rnd() * g.puzzle.blocks.length); const st = [];
      let x = -Math.floor(rnd() * 40);
      for (let i = 0; i < n; i++) { st.push({ o: Math.floor(rnd() * 4), x }); x += Math.floor(rnd() * 21) - 8; }
      const a = L.analyse(g.puzzle, st, SH);
      if (a.stable) { legal++; assert.ok(a.overhang <= g.par.overhang, `${d}: ${a.overhang} > ${g.par.overhang}`); }
    }
    assert.ok(legal > 0, d);
  }
});

test('30 consecutive dates generate within budget and par validates to 1000', async () => {
  for (let i = 0; i < 30; i++) {
    const d = new Date(Date.UTC(2026, 11, 1 + i)).toISOString().slice(0, 10);
    const t = performance.now(); const g = await gen(d); const ms = performance.now() - t;
    assert.ok(ms < 1500, `${d} took ${ms}`);
    assert.ok(g.par.overhang > 0, d);
    assert.equal(L.validate(g.puzzle, g.secret, { blocks: g.secret.best.blocks }).score, 1000, d);
  }
});
