import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { makeRng, seedString } from '../core/prng.js';
import * as L from './logic.js';

const gen = async date => {
  const rng = await makeRng(seedString(date, 'walkers'));
  const srng = await makeRng(seedString(date, 'walkers') + '|test');
  return L.generate({ date, gameId: 'walkers', rng, srng });
};
const wire = x => JSON.parse(JSON.stringify(x)); // what the client / server actually see
const hash = x => createHash('sha256').update(JSON.stringify(x)).digest('hex').slice(0, 16);
const addDays = (d, n) => new Date(Date.parse(d) + n * 864e5).toISOString().slice(0, 10);

test('golden seed: fixed puzzle, solution and par', async () => {
  const g = await gen('2026-01-01');
  assert.equal(hash(g.puzzle), GOLDEN.puzzle);
  assert.deepEqual(g.secret.solution, GOLDEN.solution);
  assert.deepEqual(g.par, GOLDEN.par);
});

test('puzzle leaks no solution or par', async () => {
  const g = await gen('2026-01-01');
  const s = JSON.stringify(g.puzzle);
  assert.ok(!s.includes('solution') && !s.includes('par'));
});

test('known solution scores 1000; doing nothing scores low', async () => {
  const g = await gen('2026-01-01');
  const v = L.validate(wire(g.puzzle), wire(g.secret), wire({ script: g.secret.solution }));
  assert.equal(v.score, 1000);
  assert.equal(v.detail.saved, g.par.saved);
  const none = L.validate(wire(g.puzzle), wire(g.secret), { script: [] });
  assert.ok(none.score < 400, 'no-skill run must fail the target');
  assert.ok(none.detail.saved < g.puzzle.need);
});

test('malformed or illegal scripts throw', async () => {
  const g = await gen('2026-01-01');
  const P = wire(g.puzzle), S = wire(g.secret), sol = g.secret.solution;
  const bad = [
    null, 'x', {}, { script: 'abc' }, { script: [[1, 0]] }, { script: [[1.5, 0, 'dig']] },
    { script: [[-1, 0, 'dig']] }, { script: [[P.maxTicks, 0, 'dig']] }, { script: [[1, 99, 'dig']] },
    { script: [[1, 0, 'fly']] }, { script: Array(65).fill([1, 0, 'climb']) },
    { script: [[5, 0, 'climb'], [3, 0, 'climb']] },                // unsorted
    { script: [[0, 0, 'climb']] },                                 // walker 0 not spawned yet at tick 0
    { script: [[1, P.count - 1, 'climb']] },                       // last walker not out yet
    { script: [[1, 0, 'climb'], [1, 0, 'climb']] },                // already a climber
    { script: [[P.maxTicks - 1, 0, 'climb']] },                    // after the run ended
  ];
  for (const b of bad) assert.throws(() => L.validate(P, S, b), undefined, JSON.stringify(b));
  // Over supply: one climb in stock, given to two different walkers once both are out.
  const one = { ...P, skills: { ...P.skills, climb: 1 } };
  const t = P.spawnEvery + 1;
  assert.doesNotThrow(() => L.validate(one, S, { script: [[t, 0, 'climb']] }));
  assert.throws(() => L.validate(one, S, { script: [[t, 0, 'climb'], [t, 1, 'climb']] }), /no climb left/);
  // Skill not offered today.
  const missing = L.SKILLS.find(s => !P.skills[s]);
  if (missing) assert.throws(() => L.validate(P, S, { script: [[1, 0, missing]] }));
});

test('sim order of operations: spawn timing, one cell per tick, fall limit', () => {
  // Flat floor, wall at x=8, a 6-deep pit at x=4 that kills (fall > maxFall).
  const rows = [
    '........', '........', '........', // y0..2
    '....#...',                         // y3: walker row; dirt bump at x=4? no: keep it as a 1-cell step
    '========', '========', '========', '========',
  ];
  const P = { w: 8, h: 8, rows, hatch: { x: 1, y: 3, dir: 1 }, exit: { x: 6, y: 3 }, count: 2, spawnEvery: 3, maxFall: 4, maxTicks: 40, need: 1, skills: { dig: 1, bridge: 0, block: 0, climb: 0 } };
  const trace = [];
  L.simulate(P, [], { onTick: s => trace.push(s.walkers.map(w => [w.x, w.y, w.dir, w.out])) });
  // Tick 0: walker 0 spawns at hatch AND moves (spawn happens before update): x=2.
  assert.deepEqual(trace[0], [[2, 3, 1, '']]);
  // Tick 1: x=3. Tick 2: steps up onto the dirt bump at x=4 (y=2). Tick 3: walker 1 spawns and moves; walker 0 x=5 y=2.
  assert.deepEqual(trace[1][0], [3, 3, 1, '']);
  assert.deepEqual(trace[2][0], [4, 2, 1, '']);
  assert.deepEqual(trace[3], [[5, 2, 1, ''], [2, 3, 1, '']]);
  // Tick 4: walker 0 walks off the bump, falls 1 cell (safe) to (5,3). Tick 5: reaches the exit (6,3) -> saved.
  assert.deepEqual(trace[4][0], [5, 3, 1, '']);
  assert.deepEqual(trace[5][0], [6, 3, 1, 'saved']);
  // Determinism: same trace twice.
  const t2 = []; L.simulate(P, [], { onTick: s => t2.push(s.walkers.map(w => [w.x, w.y, w.dir, w.out])) });
  assert.deepEqual(trace, t2);
  // Dig: walker 0 at tick 2 stands at x=3 on steel -> 'only dirt can be dug' throws.
  assert.throws(() => L.simulate(P, [[2, 0, 'dig']]), /dirt/);
  // Lethal fall: open a pit 7 deep under x=5..6 and check walker is lost with 'splat' or 'fell'.
  const deep = { ...P, h: 12, rows: [...rows.slice(0, 3), '........', '=====..=', '=====..=', '=====..=', '=====..=', '=====..=', '=====..=', '=====..=', '========'], exit: { x: 0, y: 0 } };
  const s = L.simulate(deep, []);
  assert.ok(s.events.some(e => e[2] === 'splat'), 'falling 7 cells must splat');
});

test('determinism: generate + simulate twice gives identical traces', async () => {
  const a = await gen('2026-03-14'), b = await gen('2026-03-14');
  assert.deepEqual(a, b);
  const tr = g => { const out = []; L.simulate(wire(g.puzzle), g.secret.solution, { onTick: s => out.push(JSON.stringify(s.walkers)) }); return out; };
  assert.deepEqual(tr(a), tr(b));
});

test('30 consecutive dates generate fast with a verified solution', async () => {
  let d = '2026-12-01';
  for (let i = 0; i < 30; i++, d = addDays(d, 1)) {
    const t0 = performance.now();
    const g = await gen(d);
    const ms = performance.now() - t0;
    assert.ok(ms < 1500, `${d} took ${ms} ms`);
    const v = L.validate(wire(g.puzzle), wire(g.secret), { script: g.secret.solution });
    assert.equal(v.score, 1000, d);
    assert.ok(g.secret.solution.length >= 2, d);
    assert.ok(L.validate(wire(g.puzzle), wire(g.secret), { script: [] }).detail.saved < g.puzzle.need, d);
  }
});

// 2026-01-01: bridge a 4-wide gap, dig through to the lower corridor.
const GOLDEN = { puzzle: '0ebe3fbd9e857e3e', solution: [[2, 0, 'bridge'], [12, 0, 'dig']], par: { saved: 14, skills: 2, points: 152 } };
