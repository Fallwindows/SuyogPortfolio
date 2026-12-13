import test from 'node:test';
import assert from 'node:assert/strict';
import { makeRng, seedString } from '../core/prng.js';
import { generate, validate, run, preimages, STEP_CAP } from './logic.js';

const gen = async date => generate({ date, gameId: 'rewrite', rng: await makeRng(seedString(date, 'rewrite')), srng: await makeRng('x') });

test('golden seed', async () => {
  const g = await gen('2026-12-13');
  const again = await gen('2026-12-13');
  assert.deepEqual(g, again);
  assert.ok(!('par' in g.puzzle) && !('solution' in g.puzzle));
  assert.deepEqual({ rules: g.puzzle.rules, target: g.puzzle.target, par: g.par }, GOLDEN);
});

test('par solution scores 1000; longer scores less; wrong output scores 0', async () => {
  const g = await gen('2026-12-13');
  const v = validate(g.puzzle, g.secret, { input: g.secret.solution, runs: 3 });
  assert.equal(v.score, 1000); assert.equal(v.tiebreak, 3);
  // the target itself is irreducible, so it is always a (longer) preimage
  const t = validate(g.puzzle, g.secret, { input: g.puzzle.target, runs: 0 });
  assert.equal(t.score, Math.round(1000 * g.par / g.puzzle.target.length));
  const bad = validate(g.puzzle, g.secret, { input: g.puzzle.alphabet[0], runs: 0 });
  assert.equal(bad.score, 0);
});

test('malformed submissions throw', async () => {
  const g = await gen('2026-12-13');
  for (const s of [null, 'AB', {}, { input: '' }, { input: 'ABZ' }, { input: 'ab' }, { input: 'A'.repeat(25) }, { input: 5 }, { input: 'A', runs: -1 }, { input: 'A', runs: 1.5 }])
    assert.throws(() => validate(g.puzzle, g.secret, s));
});

test('machine semantics: first rule wins, leftmost spot, caps', () => {
  const rules = [{ from: 'AB', to: 'BA' }, { from: 'B', to: 'AA' }];
  assert.deepEqual(run(rules, 'AB').out, 'AAA'); // AB -> BA -> AAA
  const loop = [{ from: 'A', to: 'AA' }];
  assert.equal(run(loop, 'A').ok, false);
  assert.equal(preimages(loop, 'A', 2), null);
  assert.ok(STEP_CAP > 0);
});

test('30 consecutive dates generate fast with verified par', async () => {
  const start = Date.parse('2027-01-01');
  for (let i = 0; i < 30; i++) {
    const date = new Date(start + i * 864e5).toISOString().slice(0, 10);
    const t0 = performance.now();
    const g = await gen(date);
    const ms = performance.now() - t0;
    assert.ok(ms < 1500, `${date} took ${ms}ms`);
    assert.equal(run(g.puzzle.rules, g.secret.solution).out, g.puzzle.target);
    assert.equal(g.par, g.secret.solution.length);
    // brute-force check: no strictly shorter input reaches the target
    const pre = preimages(g.puzzle.rules, g.puzzle.alphabet, g.par - 1);
    assert.ok(pre && !pre.has(g.puzzle.target), `${date}: shorter preimage exists`);
    assert.equal(validate(g.puzzle, g.secret, { input: g.secret.solution, runs: 0 }).score, 1000);
  }
});

const GOLDEN = {"rules":[{"from":"AB","to":"BA"},{"from":"A","to":"CC"},{"from":"BB","to":""}],"target":"CCBCCCCCC","par":6};
