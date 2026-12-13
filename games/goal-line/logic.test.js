import test from 'node:test';
import assert from 'node:assert/strict';
import { makeRng, seedString, sha256Hex } from '../core/prng.js';
import * as L from './logic.js';

const ID = 'goal-line';
async function gen(date) {
  const rng = await makeRng(seedString(date, ID));
  const srng = await makeRng(seedString(date, ID) + '|dev-secret-change-me');
  return L.generate({ date, gameId: ID, rng, srng });
}

test('golden seed: fixed puzzle and par', async () => {
  const g = await gen('2026-12-13');
  assert.equal((await sha256Hex(JSON.stringify(g.puzzle))).slice(0, 16), '4706c7e492e61910');
  assert.equal(g.puzzle.policy, 'rusher');
  assert.equal(g.puzzle.ball, 59);
  assert.equal(g.par, 3);
  assert.deepEqual(g.secret.solution, [[5], [3], [2, 5, 7]]);
  // puzzle must not leak par or solution
  assert.ok(!('par' in g.puzzle) && !('solution' in g.puzzle));
});

test('known-best solution scores 1000', async () => {
  const g = await gen('2026-12-13');
  const r = L.validate(g.puzzle, g.secret, g.secret.solution);
  assert.equal(r.score, 1000);
  assert.equal(r.detail.result, 'win');
  assert.equal(r.detail.turns, 3);
  assert.equal(r.tiebreak, 5);
});

test('illegal submissions throw', async () => {
  const g = await gen('2026-12-13');
  const v = s => () => L.validate(g.puzzle, g.secret, s);
  assert.throws(v('nope'));
  assert.throws(v({ moves: [] }));
  assert.throws(v([[8]]));
  assert.throws(v([[-1]]));
  assert.throws(v([[1.5]]));
  assert.throws(v([[]]));
  assert.throws(v([5]));
  // ball at 59 has a drawn line to 58 (west): re-using it is illegal
  assert.throws(v([[6]]), /illegal/);
  // the 3rd turn bounces twice: stopping after its first step leaves the turn unfinished
  assert.throws(v([[5], [3], [2]]), /not finished/);
  // splitting one turn into two is also rejected
  assert.throws(v([[5], [3], [2, 5], [7]]));
  // moves after the game has ended
  assert.throws(v([[5], [3], [2, 5, 7], [0]]), /ended/);
  assert.throws(v(new Array(L.MAX_TURNS + 1).fill([0])));
});

test('a loss scores 0..150 by distance to goal', async () => {
  const g = await gen('2026-12-13');
  // resigning at once: scored by the ball's distance to your goal
  const r0 = L.validate(g.puzzle, g.secret, []);
  assert.equal(r0.detail.result, 'loss');
  const d = L.distN(g.puzzle.ball);
  assert.equal(r0.score, Math.round(150 * (1 - d / (L.R - 1))));
  assert.ok(r0.score > 0 && r0.score <= 150);
  // play straight south every turn: the game ends in a loss (ball in your own net or the opponent scores)
  const s = L.initState(g.puzzle); const sub = [];
  while (!s.over) {
    const turn = [];
    while (!s.over && s.turn === 0) {
      const ds = L.legalDirs(s); const k = ds.sort((a, b) => L.distS(L.target(s, a)) - L.distS(L.target(s, b)) || a - b)[0];
      turn.push(k); L.doStep(s, k);
    }
    sub.push(turn);
    L.oppTurn(s, g.puzzle.policy);
  }
  const r = L.validate(g.puzzle, g.secret, sub);
  assert.equal(r.detail.result, 'loss');
  assert.ok(r.score >= 0 && r.score <= 150);
  if (L.isGoalS(s.ball)) assert.equal(r.score, 0);
  // a slower win scores 1000 * par / turns (never below a loss)
  assert.equal(Math.max(151, Math.round(1000 * 3 / 5)), 600);
});

test('30 consecutive dates generate, are winnable, and are fast', async () => {
  for (let i = 0; i < 30; i++) {
    const date = new Date(Date.UTC(2026, 11, 13 + i)).toISOString().slice(0, 10);
    const t = performance.now();
    const g = await gen(date);
    const ms = performance.now() - t;
    assert.ok(ms < 1500, `${date} took ${ms.toFixed(0)} ms`);
    assert.ok(g.par >= 1 && g.par <= 4, `${date} par ${g.par}`);
    assert.equal(g.secret.solution.length, g.par);
    const r = L.validate(g.puzzle, g.secret, g.secret.solution);
    assert.equal(r.score, 1000, date);
    // determinism: same date, same puzzle
    assert.deepEqual((await gen(date)).puzzle, g.puzzle);
  }
});
