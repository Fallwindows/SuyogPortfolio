import test from 'node:test';
import assert from 'node:assert/strict';
import { makeRng, seedString } from '../core/prng.js';
import * as L from './logic.js';

const ctxFor = async (date, secret = 'test-secret') => ({
  date, gameId: 'probe',
  rng: await makeRng(seedString(date, 'probe')),
  srng: await makeRng(seedString(date, 'probe') + '|' + secret),
});
const dates = (start, n) => Array.from({ length: n }, (_, i) => new Date(Date.parse(start) + i * 864e5).toISOString().slice(0, 10));

test('meta: hidden-state game', () => {
  assert.equal(L.meta.id, 'probe');
  assert.equal(L.meta.hidden, true);
  assert.equal(L.meta.crowd, false);
});

test('golden seed -> fixed puzzle, secret and par', async () => {
  const o = await L.generate(await ctxFor('2026-01-01'));
  assert.deepEqual(o.puzzle, { min: 0, max: 49, maxProbes: 5, tests: [1, 10, 35] });
  assert.deepEqual(o.secret, { fn: { f: 'digits', a: 2, b: 4 }, outputs: [6, 6, 20], plan: [33], par: 3 });
  assert.equal(o.par, 3);
});

test('public puzzle reveals nothing: identical across server secrets except for the srng-drawn tests', async () => {
  const a = await L.generate(await ctxFor('2026-03-03', 'one'));
  const b = await L.generate(await ctxFor('2026-03-03', 'two'));
  for (const o of [a, b]) {
    assert.deepEqual(Object.keys(o.puzzle).sort(), ['max', 'maxProbes', 'min', 'tests']);
    const s = JSON.stringify(o.puzzle);
    assert.ok(!/"f"|outputs|plan|par/.test(s));
  }
  assert.notDeepEqual(a.secret, b.secret); // the machine depends on the server secret, not the date alone
});

test('perfect play (par probes, 3 right, right family) scores 1000', async () => {
  const { puzzle, secret } = await L.generate(await ctxFor('2026-01-01'));
  const probes = secret.plan;
  probes.forEach((x, i) => {
    const r = L.respond(puzzle, secret, probes.slice(0, i + 1));
    assert.equal(r.y, L.evalMachine(secret.fn, x));
  });
  const sub = { probes, predictions: secret.outputs, family: secret.fn.f };
  const v = L.validate(puzzle, secret, sub);
  assert.equal(v.score, 1000);
  assert.equal(v.tiebreak, probes.length);
  // 3 right at par without the family is still 1000 (capped); bonus only matters with extra probes.
  assert.equal(L.validate(puzzle, secret, { ...sub, family: null }).score, 1000);
  const rv = L.reveal(puzzle, secret, sub);
  assert.equal(rv.family, 'digits');
  assert.ok(rv.tests.every(t => t.ok));
});

test('scoring formula', () => {
  assert.deepEqual(L.scoreParts(3, 3, 3, false), { pred: 700, probeBonus: 300, rule: 0, total: 1000 });
  assert.deepEqual(L.scoreParts(3, 5, 3, false), { pred: 700, probeBonus: 180, rule: 0, total: 880 });
  assert.deepEqual(L.scoreParts(3, 5, 3, true), { pred: 700, probeBonus: 180, rule: 100, total: 980 });
  assert.deepEqual(L.scoreParts(2, 5, 3, true), { pred: 467, probeBonus: 120, rule: 100, total: 687 });
  assert.deepEqual(L.scoreParts(0, 0, 3, false), { pred: 0, probeBonus: 0, rule: 0, total: 0 });
  assert.deepEqual(L.scoreParts(0, 5, 3, true), { pred: 0, probeBonus: 0, rule: 100, total: 100 });
});

test('partial and wrong answers score less', async () => {
  const { puzzle, secret } = await L.generate(await ctxFor('2026-01-01'));
  const wrong = secret.outputs.map(y => y + 1);
  assert.equal(L.validate(puzzle, secret, { probes: [0, 2, 3, 4, 5], predictions: wrong, family: 'mod' }).score, 0);
  const two = [secret.outputs[0], secret.outputs[1], secret.outputs[2] + 7];
  assert.equal(L.validate(puzzle, secret, { probes: [0, 2, 3, 4, 5], predictions: two, family: null }).score, 587);
});

test('respond enforces probe rules', async () => {
  const { puzzle, secret } = await L.generate(await ctxFor('2026-01-01'));
  const [t0] = puzzle.tests;
  assert.ok(L.respond(puzzle, secret, []).error);
  assert.ok(L.respond(puzzle, secret, 'x').error);
  assert.ok(L.respond(puzzle, secret, [t0]).error, 'cannot probe a hidden input');
  assert.ok(L.respond(puzzle, secret, [50]).error);
  assert.ok(L.respond(puzzle, secret, [-1]).error);
  assert.ok(L.respond(puzzle, secret, [2.5]).error);
  assert.ok(L.respond(puzzle, secret, ['3']).error);
  assert.ok(L.respond(puzzle, secret, [3, 3]).error);
  assert.ok(L.respond(puzzle, secret, [0, 2, 3, 4, 5, 6]).error, 'max 5 probes');
  const r = L.respond(puzzle, secret, [0, 2, 3]);
  assert.deepEqual(r, { x: 3, y: L.evalMachine(secret.fn, 3), used: 3, left: 2 });
});

test('validate throws on malformed or illegal submissions', async () => {
  const { puzzle, secret } = await L.generate(await ctxFor('2026-01-01'));
  const ok = { probes: [0], predictions: [1, 2, 3], family: null };
  const bad = [
    null, 5, 'x', {},
    { ...ok, probes: 'x' },
    { ...ok, probes: [0, 2, 3, 4, 5, 6] },
    { ...ok, probes: [puzzle.tests[0]] },
    { ...ok, probes: [0, 0] },
    { ...ok, probes: [99] },
    { ...ok, predictions: [1, 2] },
    { ...ok, predictions: [1, 2, 'x'] },
    { ...ok, predictions: [1, 2, 3.5] },
    { ...ok, family: 'magic' },
  ];
  for (const s of bad) assert.throws(() => L.validate(puzzle, secret, s), undefined, JSON.stringify(s));
  assert.doesNotThrow(() => L.validate(puzzle, secret, ok));
});

test('30 consecutive dates: generate fast, 5 probes identify the machine, tests determined', async () => {
  const fams = new Set();
  for (const d of dates('2026-12-01', 30)) {
    const t = performance.now();
    const { puzzle, secret, par } = await L.generate(await ctxFor(d));
    const ms = performance.now() - t;
    assert.ok(ms < 1500, `${d} took ${ms}ms`);
    fams.add(secret.fn.f);
    assert.ok(secret.plan.length >= 1 && secret.plan.length <= L.MAX_PROBES);
    assert.ok(par >= secret.plan.length && par <= L.MAX_PROBES);
    assert.equal(puzzle.tests.length, 3);
    assert.ok(secret.plan.every(x => !puzzle.tests.includes(x)));
    // Independent check: every machine in the grammar that agrees with the plan's answers agrees everywhere.
    const truth = x => L.evalMachine(secret.fn, x);
    const consistent = L.hypothesisSpace().filter(h => secret.plan.every(x => h.v[x] === truth(x)));
    assert.ok(consistent.length >= 1);
    for (const h of consistent) for (let x = 0; x <= 49; x++) assert.equal(h.v[x], truth(x));
    assert.ok(L.probesDetermineTests(secret.fn, secret.plan, puzzle.tests));
    // The family is unambiguous (rule bonus is fair).
    assert.ok(consistent.every(h => h.fn.f === secret.fn.f));
    // Perfect play scores 1000.
    assert.equal(L.validate(puzzle, secret, { probes: secret.plan, predictions: secret.outputs, family: secret.fn.f }).score, 1000);
  }
  assert.ok(fams.size >= 3, 'variety across the month');
});
