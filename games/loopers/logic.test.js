import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { makeRng, seedString } from '../core/prng.js';
import * as L from './logic.js';

const gen = async date => {
  const rng = await makeRng(seedString(date, 'loopers'));
  const srng = await makeRng(seedString(date, 'loopers') + '|test');
  return L.generate({ date, gameId: 'loopers', rng, srng });
};
const wire = x => JSON.parse(JSON.stringify(x));
const hash = x => createHash('sha256').update(JSON.stringify(x)).digest('hex').slice(0, 16);
const addDays = (d, n) => new Date(Date.parse(d) + n * 864e5).toISOString().slice(0, 10);

// 2026-01-01: loop 1 parks on button a, loop 2 walks through door A to the exit.
const GOLDEN = { puzzle: '1899cf8121016f93', solution: ['UULLDD', 'UUUUUURRDDDD'], par: { steps: 18, loops: 2 } };

test('golden seed: fixed puzzle, solution and par', async () => {
  const g = await gen('2026-01-01');
  assert.equal(hash(g.puzzle), GOLDEN.puzzle);
  assert.deepEqual(g.secret.solution, GOLDEN.solution);
  assert.deepEqual(g.par, GOLDEN.par);
  assert.ok(!JSON.stringify(g.puzzle).includes('solution'));
});

test('known solution scores 1000; longer or extra-loop solutions score less', async () => {
  const g = await gen('2026-01-01');
  const P = wire(g.puzzle), S = wire(g.secret);
  assert.equal(L.validate(P, S, { loops: g.secret.solution }).score, 1000);
  // Pad loop 1 with waits: still legal (ghost reaches the button later), more steps -> lower score.
  const padded = ['WWW' + g.secret.solution[0], 'WWW' + g.secret.solution[1]];
  const v = L.validate(P, S, { loops: padded });
  assert.ok(v.score < 1000 && v.score > 0, String(v.score));
  // Same plan with an extra idle loop in front costs the loop penalty.
  const extra = L.validate(P, S, { loops: ['', ...g.secret.solution] });
  assert.equal(extra.score, Math.round(1000 * 0.85));
  assert.ok(extra.tiebreak > L.validate(P, S, { loops: g.secret.solution }).tiebreak);
});

test('malformed or illegal submissions throw', async () => {
  const g = await gen('2026-01-01');
  const P = wire(g.puzzle), S = wire(g.secret), sol = g.secret.solution;
  const bad = [
    null, 5, {}, { loops: 'UUU' }, { loops: [] }, { loops: ['a'] }, { loops: [7] },
    { loops: ['U'.repeat(16)] }, { loops: ['', '', '', ''] },
    { loops: [sol[0]] },                              // never reaches the exit
    { loops: [sol[1]] },                              // door closed without the ghost: blocked, no exit
    { loops: [...sol.slice(0, -1), sol[sol.length - 1] + 'W'] },  // moves after reaching the exit
    { loops: [...sol, 'W'] },                          // exit reached before the last loop
  ];
  for (const b of bad) assert.throws(() => L.validate(P, S, b), undefined, JSON.stringify(b));
});

test('order of operations: doors use start-of-step occupancy, ghosts replay actions', () => {
  // Corridor: start S(1,1) -> button a at (1,3) is below; door A at (3,1) leads to exit (4,1).
  const P = { w: 5, h: 4, rows: ['#####', '#..A.', '#.###', '#a###'].map(r => r.padEnd(5, '#')), start: { x: 1, y: 1 }, exit: { x: 4, y: 1 }, maxLoops: 3, maxSteps: 15 };
  // Wait: row 1 is '#..A.' -> (1,1) start, (2,1) floor, (3,1) door, (4,1) exit.
  // Solo: impossible.
  assert.equal(L.soloReachable(P), false);
  // Ghost: D D (reaches a at step 2). Player: R R R -> at step 2 the door is still closed (ghost reached a only
  // after step 2's moves... start of step 2 the ghost is at (1,2)), so player's step-2 move bumps.
  const r = L.simulate(P, ['DD', 'RRRR']);
  const f = r.frames[1];
  assert.deepEqual(f[1].bodies[1], { x: 2, y: 1 });             // step 1: R
  assert.deepEqual(f[2].bodies[1], { x: 2, y: 1 });             // step 2: door closed at start of step -> bump
  assert.deepEqual(f[3].bodies[1], { x: 3, y: 1 });             // step 3: ghost on a since step 2 -> door open
  assert.equal(r.reached, true); assert.equal(r.reachedStep, 4);
  assert.deepEqual(f[4].bodies[0], { x: 1, y: 3 });             // ghost waits (holds) after its recording
  // Strict validate of the same.
  assert.equal(L.validate(P, { par: { steps: 6, loops: 2 } }, { loops: ['DD', 'RRRR'] }).score, 1000);
  // Ghost replays actions: if the ghost's path is blocked differently, it stays and continues from there.
  const r2 = L.simulate(P, ['RRRR']);                            // alone: bumps on the door twice
  assert.deepEqual(r2.frames[0][4].bodies[0], { x: 2, y: 1 });
  // Determinism.
  assert.deepEqual(L.simulate(P, ['DD', 'RRRR']), r);
});

test('determinism: generate twice, identical puzzle and replay frames', async () => {
  const a = await gen('2026-05-05'), b = await gen('2026-05-05');
  assert.deepEqual(a, b);
  assert.deepEqual(L.simulate(wire(a.puzzle), a.secret.solution), L.simulate(wire(b.puzzle), b.secret.solution));
});

test('30 consecutive dates generate fast, solvable, and need more than one loop', async () => {
  let d = '2026-12-01';
  for (let i = 0; i < 30; i++, d = addDays(d, 1)) {
    const t0 = performance.now();
    const g = await gen(d);
    const ms = performance.now() - t0;
    assert.ok(ms < 1500, `${d} took ${ms} ms`);
    assert.equal(L.validate(wire(g.puzzle), wire(g.secret), { loops: g.secret.solution }).score, 1000, d);
    assert.ok(g.par.loops >= 2, d);
    assert.equal(L.soloReachable(g.puzzle), false, d);
    assert.ok(g.secret.solution.every(s => s.length <= 15), d);
  }
});
