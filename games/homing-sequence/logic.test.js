import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { makeRng, seedString } from '../core/prng.js';
import * as L from './logic.js';

const ID = 'homing-sequence';
async function build(date) {
  const rng = await makeRng(seedString(date, ID));
  const srng = await makeRng(seedString(date, ID) + '|test');
  return L.generate({ date, gameId: ID, rng, srng });
}
const sha = o => createHash('sha256').update(JSON.stringify(o)).digest('hex');

test('golden seed 2026-12-13', async () => {
  const g = await build('2026-12-13');
  assert.equal(g.par, 13);
  assert.equal(g.secret.solution, 'ULLRDDDDDLLLR');
  assert.deepEqual(g.puzzle.goal, GOLDEN_GOAL);
  assert.equal(sha(g.puzzle), GOLDEN_SHA);
  // Deterministic across runs.
  assert.deepEqual(await build('2026-12-13'), g);
});

test('par solution scores 1000 and longer solutions score less', async () => {
  const g = await build('2026-12-13');
  const r = L.validate(g.puzzle, g.secret, { moves: g.secret.solution });
  assert.equal(r.score, 1000);
  assert.equal(r.tiebreak, g.par);
  // Padding with a no-op-at-the-goal suffix is still valid but longer.
  const pad = g.secret.solution + g.secret.solution;
  const r2 = L.validate(g.puzzle, g.secret, { moves: pad });
  assert.equal(r2.score, 500);
  // Without the secret (par recomputed) the score is the same.
  assert.equal(L.validate(g.puzzle, null, { moves: g.secret.solution }).score, 1000);
});

test('malformed or failing submissions throw', async () => {
  const g = await build('2026-12-13');
  const bad = [null, 'ULLR', {}, { moves: '' }, { moves: 'ULX' }, { moves: 42 }, { moves: ['U'] },
    { moves: 'u' }, { moves: 'U'.repeat(L.MAX_LEN + 1) }, { moves: g.secret.solution.slice(0, -1) }];
  for (const s of bad) assert.throws(() => L.validate(g.puzzle, g.secret, s), JSON.stringify(s));
});

test('puzzle leaks no par or solution', async () => {
  const g = await build('2026-12-13');
  const s = JSON.stringify(g.puzzle);
  assert.ok(!('par' in g.puzzle) && !('solution' in g.puzzle));
  assert.ok(!s.includes(g.secret.solution));
});

test('30 consecutive dates generate, are solvable, and are fast', async () => {
  for (let i = 0; i < 30; i++) {
    const date = new Date(Date.UTC(2026, 11, 13 + i)).toISOString().slice(0, 10);
    const t = performance.now();
    const g = await build(date);
    const ms = performance.now() - t;
    assert.ok(ms < 500, `${date} took ${ms.toFixed(0)} ms`);
    const n = L.openCells(g.puzzle).length;
    assert.ok(n >= 12 && n <= 20, `${date} open cells ${n}`);
    assert.ok(g.par >= 8 && g.par <= 26, `${date} par ${g.par}`);
    assert.equal(g.secret.solution.length, g.par);
    assert.ok(!('par' in g.puzzle) && !('solution' in g.puzzle));
    assert.equal(L.validate(g.puzzle, g.secret, { moves: g.secret.solution }).score, 1000);
    // Optimality: an independent naive BFS agrees on the shortest length.
    if (i < 10) assert.equal(naiveShortest(g.puzzle), g.par);
    // The full set collapses to the goal.
    const end = L.runAll(g.puzzle, g.secret.solution);
    assert.equal(L.distinctCount(end), 1);
  }
});

const GOLDEN_GOAL = [5, 1];
const GOLDEN_SHA = 'ebae4fac21a6305ad897d94906d6d0e5c6c4b993a379070329064ee9f322c980';

// Independent, slow reference: BFS over sets stored as sorted string keys.
function naiveShortest(puzzle) {
  const key = pos => [...new Set(pos.map(([r, c]) => r + ',' + c))].sort().join(' ');
  const parse = k => k.split(' ').map(s => s.split(',').map(Number));
  const goal = puzzle.goal.join(',');
  let frontier = [key(L.openCells(puzzle))]; const seen = new Set(frontier);
  for (let depth = 0; frontier.length; depth++) {
    if (frontier.includes(goal)) return depth;
    const next = [];
    for (const k of frontier) for (const d of L.DIRS) {
      const nk = key(parse(k).map(([r, c]) => L.stepCell(puzzle, r, c, d)));
      if (!seen.has(nk)) { seen.add(nk); next.push(nk); }
    }
    frontier = next;
  }
  return null;
}
