import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeRng, seedString, sha256Hex } from '../core/prng.js';
import * as L from './logic.js';

const ID = 'slide-molecule';
async function ctxFor(date) {
  return { date, gameId: ID, rng: await makeRng(seedString(date, ID)), srng: await makeRng(seedString(date, ID) + '|test-secret') };
}
const dateAdd = (d, n) => new Date(Date.parse(d) + n * 864e5).toISOString().slice(0, 10);

// Independent plain BFS (string keys, no heuristic) used to cross-check the A* par on small boards.
function bfsPar(puzzle, cap = 300000) {
  const board = L.makeBoard(puzzle);
  const key = a => a.map(q => q.join(',')).sort().join(';');
  if (L.isSolved(puzzle, puzzle.atoms)) return 0;
  const seen = new Set([key(puzzle.atoms)]); let fr = [puzzle.atoms]; let depth = 0;
  while (fr.length && seen.size < cap) {
    depth++; const nx = [];
    for (const st of fr) for (let i = 0; i < st.length; i++) for (let d = 0; d < 4; d++) {
      const to = L.slideTarget(board, st, i, d); if (!to) continue;
      const ns = st.map((a, j) => j === i ? [to[0], to[1], a[2]] : a); const k = key(ns);
      if (seen.has(k)) continue; seen.add(k);
      if (L.isSolved(puzzle, ns)) return depth;
      nx.push(ns);
    }
    fr = nx;
  }
  return null;
}

test('golden seed gives a fixed puzzle and par', async () => {
  const g = await L.generate(await ctxFor('2026-12-01'));
  assert.equal(g.par, 12);
  assert.equal(await sha256Hex(JSON.stringify(g.puzzle)), '877172667cd5f8159b736e9c1c2e47903e3cc8350c74d03f1b1af0f48eeeccfd');
  assert.deepEqual(g.puzzle.walls, ['.#.#...', '....#..', '.......', '...#...', '.......', '#......', '...#..#']);
  // puzzle never leaks the solution or par
  assert.ok(!('solution' in g.puzzle) && !('par' in g.puzzle));
});

test('generation is deterministic', async () => {
  const a = await L.generate(await ctxFor('2026-12-07'));
  const b = await L.generate(await ctxFor('2026-12-07'));
  assert.deepEqual(a, b);
});

test('known-best solution scores 1000; unsolved scores 0', async () => {
  const g = await L.generate(await ctxFor('2026-12-01'));
  const v = L.validate(g.puzzle, g.secret, { moves: g.secret.solution, undos: 2 });
  assert.equal(v.score, 1000);
  assert.equal(v.tiebreak, 2);
  assert.equal(v.detail.solved, true);
  const part = L.validate(g.puzzle, g.secret, { moves: g.secret.solution.slice(0, -1) });
  assert.equal(part.score, 0);
  assert.equal(part.detail.solved, false);
});

test('score formula: 1000 * par / moves', () => {
  // one-move optimum, solved in 3 moves by a detour
  const puzzle = { w: 4, h: 4, walls: ['....', '....', '....', '....'], atoms: [[0, 0, 0], [3, 3, 1]], target: [[0, 0, 0], [1, 0, 1]] };
  const secret = { solution: [[3, 3, 0], [3, 0, 3]] }; // par 2: up, then left
  assert.equal(L.validate(puzzle, secret, { moves: secret.solution }).score, 1000);
  // detour: up, down (back), up, left -> 4 moves -> 500
  const v = L.validate(puzzle, secret, { moves: [[3, 3, 0], [3, 0, 2], [3, 3, 0], [3, 0, 3]] });
  assert.equal(v.detail.solved, true);
  assert.equal(v.score, 500);
});

test('illegal submissions throw', async () => {
  const g = await L.generate(await ctxFor('2026-12-01'));
  const P = g.puzzle, S = g.secret;
  assert.throws(() => L.validate(P, S, null));
  assert.throws(() => L.validate(P, S, { moves: 'up' }));
  assert.throws(() => L.validate(P, S, { moves: [[0, 0]] }));
  assert.throws(() => L.validate(P, S, { moves: [[1.5, 0, 1]] }));
  assert.throws(() => L.validate(P, S, { moves: [[P.atoms[0][0], P.atoms[0][1], 7]] }));
  // no atom on an empty cell
  const empty = (() => { for (let y = 0; y < P.h; y++) for (let x = 0; x < P.w; x++) if (P.walls[y][x] === '.' && !P.atoms.some(a => a[0] === x && a[1] === y)) return [x, y]; })();
  assert.throws(() => L.validate(P, S, { moves: [[empty[0], empty[1], 0]] }));
  // a slide that moves zero cells
  const board = L.makeBoard(P);
  let stuck = null;
  P.atoms.forEach((a, i) => { for (let d = 0; d < 4 && !stuck; d++) if (!L.slideTarget(board, P.atoms, i, d)) stuck = [a[0], a[1], d]; });
  if (stuck) assert.throws(() => L.validate(P, S, { moves: [stuck] }));
  // moves after completion
  const sol = S.solution;
  const extra = [...sol, sol[sol.length - 1]];
  assert.throws(() => L.validate(P, S, { moves: extra }));
  assert.throws(() => L.validate(P, S, { moves: sol, undos: -1 }));
  assert.throws(() => L.validate(P, S, { moves: new Array(L.MAX_MOVES + 1).fill(sol[0]) }));
});

test('A* par matches an independent BFS on small boards', () => {
  const puzzle = { w: 5, h: 5, walls: ['.....', '.#...', '.....', '...#.', '.....'],
    atoms: [[0, 0, 0], [4, 0, 1], [0, 4, 2], [4, 4, 0]], target: [[1, 2, 0], [2, 2, 1], [2, 3, 2], [3, 2, 0]] };
  const a = L.solve(puzzle, 200000);
  const b = bfsPar(puzzle);
  assert.equal(a.par, 11);
  assert.equal(b, 11);
  assert.equal(L.validate(puzzle, { solution: a.solution }, { moves: a.solution }).score, 1000);
});

test('30 consecutive dates: generate, solvable, par in range, under time budget', async () => {
  let d = '2026-12-13';
  for (let i = 0; i < 30; i++, d = dateAdd(d, 1)) {
    const t = performance.now();
    const g = await L.generate(await ctxFor(d));
    const ms = performance.now() - t;
    assert.ok(ms < 1500, `${d} took ${ms.toFixed(0)} ms`);
    assert.ok(g.par >= 7 && g.par <= 16, `${d} par ${g.par}`);
    assert.ok(g.puzzle.atoms.length >= 4 && g.puzzle.atoms.length <= 8);
    assert.equal(L.validate(g.puzzle, g.secret, { moves: g.secret.solution }).score, 1000, d);
    assert.equal(L.isSolved(g.puzzle, g.puzzle.atoms), false);
  }
});
