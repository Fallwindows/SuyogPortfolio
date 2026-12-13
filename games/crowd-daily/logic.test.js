import test from 'node:test';
import assert from 'node:assert/strict';
import { makeRng, seedString } from '../core/prng.js';
import * as L from './logic.js';

const ctxFor = async (date, secret = 'test-secret') => ({
  date, gameId: 'crowd-daily',
  rng: await makeRng(seedString(date, 'crowd-daily')),
  srng: await makeRng(seedString(date, 'crowd-daily') + '|' + secret),
});
const dates = (start, n) => Array.from({ length: n }, (_, i) => new Date(Date.parse(start) + i * 864e5).toISOString().slice(0, 10));
const P = rule => (rule === 'minority' ? { rule, name: 'Minority Choice', labels: { A: 'Tea', B: 'Coffee' } } : { rule, name: rule, min: rule === 'lun' ? 1 : 0, max: 100 });
const E = (device, pick, t, name = device) => ({ device, name, submission: { pick }, t });
const NOBOTS = { bots: [] };
const scoreOf = (out, dev) => out.results.find(r => r.device === dev).score;

test('meta: crowd game', () => {
  assert.equal(L.meta.crowd, true);
  assert.equal(L.meta.hidden, false);
});

test('golden seed -> fixed puzzle and bots', async () => {
  const o = await L.generate(await ctxFor('2026-01-01'));
  assert.deepEqual(o.puzzle, { rule: 'lun', name: 'Lowest Unique Number', text: L.RULES.lun.text, min: 1, max: 100 });
  assert.equal(o.par, null);
  assert.deepEqual(o.secret.bots.slice(0, 3), GOLDEN_BOTS);
  assert.equal(o.secret.bots.length, GOLDEN_N);
  // Bots stay out of the public puzzle.
  assert.ok(!JSON.stringify(o.puzzle).includes('Bot'));
});
const GOLDEN_N = 16;
const GOLDEN_BOTS = [{ name: 'Bot 01', pick: 4 }, { name: 'Bot 02', pick: 2 }, { name: 'Bot 03', pick: 6 }];

test('rule rotates by date', () => {
  assert.deepEqual(['2026-01-01', '2026-01-02', '2026-01-03', '2026-01-04'].map(L.ruleFor), ['lun', 'twothirds', 'minority', 'lun']);
});

test('validate checks shape only and scores 0', () => {
  assert.deepEqual(L.validate(P('lun'), NOBOTS, { pick: 1 }), { score: 0, tiebreak: 0, detail: { pick: 1 } });
  assert.equal(L.validate(P('twothirds'), NOBOTS, { pick: 0 }).score, 0);
  assert.equal(L.validate(P('minority'), NOBOTS, { pick: 'B' }).score, 0);
  const bad = [
    ['lun', null], ['lun', 5], ['lun', []], ['lun', {}], ['lun', { pick: 0 }], ['lun', { pick: 101 }], ['lun', { pick: 2.5 }], ['lun', { pick: '7' }],
    ['twothirds', { pick: -1 }], ['twothirds', { pick: 101 }], ['minority', { pick: 'C' }], ['minority', { pick: 1 }], ['minority', { pick: 'a' }],
  ];
  for (const [r, s] of bad) assert.throws(() => L.validate(P(r), NOBOTS, s), undefined, `${r} ${JSON.stringify(s)}`);
});

test('Lowest Unique: lowest unique wins, others by distance, ties broken by earlier submission', () => {
  const out = L.resolve(P('lun'), NOBOTS, [E('a', 1, 30), E('b', 1, 10), E('c', 3, 20), E('d', 7, 40), E('e', 5, 50)]);
  assert.equal(out.summary.target, 3);
  assert.deepEqual(out.summary.winner, { name: 'c', bot: false, pick: 3 });
  assert.equal(scoreOf(out, 'c'), 1000);
  assert.equal(scoreOf(out, 'a'), 980);
  assert.equal(scoreOf(out, 'b'), 980);
  assert.equal(scoreOf(out, 'd'), 960);
  // Tiebreak = submission order index (lower is better): b (t=10) before a (t=30).
  assert.ok(out.results.find(r => r.device === 'b').tiebreak < out.results.find(r => r.device === 'a').tiebreak);
  assert.deepEqual(out.summary.distribution, [{ pick: 1, players: 2, bots: 0 }, { pick: 3, players: 1, bots: 0 }, { pick: 5, players: 1, bots: 0 }, { pick: 7, players: 1, bots: 0 }]);
});

test('Lowest Unique: no unique number -> no winner, capped at 900', () => {
  const out = L.resolve(P('lun'), NOBOTS, [E('a', 2, 1), E('b', 2, 2), E('c', 4, 3), E('d', 4, 4)]);
  assert.equal(out.summary.winner, null);
  assert.equal(out.summary.target, 2);
  assert.deepEqual(out.results.map(r => r.score), [900, 900, 880, 880]);
});

test('Lowest Unique: far picks clamp at 0', () => {
  const out = L.resolve(P('lun'), NOBOTS, [E('a', 1, 1), E('b', 100, 2)]);
  assert.equal(scoreOf(out, 'a'), 1000);
  assert.equal(scoreOf(out, 'b'), 10);
  const out2 = L.resolve({ ...P('lun') }, NOBOTS, [E('a', 1, 1), E('b', 1, 2), E('c', 100, 3)]);
  assert.equal(out2.summary.target, 100);
  assert.equal(scoreOf(out2, 'a'), 10);
});

test('Two-Thirds: 1000 - 10 x |guess - target|, ties by earlier submission', () => {
  const out = L.resolve(P('twothirds'), NOBOTS, [E('a', 30, 5), E('b', 60, 1), E('c', 0, 3), E('d', 20, 4), E('e', 20, 2)]);
  // mean = 26, target = 17.33
  assert.equal(out.summary.mean, 26);
  assert.equal(out.summary.target, 17.33);
  assert.equal(scoreOf(out, 'd'), Math.round(1000 - 10 * (20 - 17.33)));
  assert.equal(scoreOf(out, 'e'), scoreOf(out, 'd'));
  assert.equal(scoreOf(out, 'b'), Math.round(1000 - 10 * (60 - 17.33)));
  assert.equal(scoreOf(out, 'c'), Math.round(1000 - 10 * 17.33));
  assert.equal(out.summary.winner.name, 'e', 'earlier of the tied closest guesses');
  const tb = Object.fromEntries(out.results.map(r => [r.device, r.tiebreak]));
  assert.ok(tb.e < tb.d);
  const far = L.resolve(P('twothirds'), NOBOTS, [E('a', 100, 1), E('b', 0, 2), E('c', 0, 3)]);
  assert.equal(scoreOf(far, 'a'), Math.max(0, Math.round(1000 - 10 * (100 - 22.22))));
});

test('Minority: minority 1000, majority 300, tie 650', () => {
  const out = L.resolve(P('minority'), NOBOTS, [E('a', 'A', 1), E('b', 'B', 2), E('c', 'B', 3)]);
  assert.equal(out.summary.target, 'A');
  assert.deepEqual(out.results.map(r => r.score), [1000, 300, 300]);
  assert.deepEqual(out.summary.distribution, [{ pick: 'A', players: 1, bots: 0 }, { pick: 'B', players: 2, bots: 0 }]);
  const tie = L.resolve(P('minority'), NOBOTS, [E('a', 'A', 1), E('b', 'B', 2)]);
  assert.equal(tie.summary.target, 'tie');
  assert.deepEqual(tie.results.map(r => r.score), [650, 650]);
  const allB = L.resolve(P('minority'), NOBOTS, [E('a', 'B', 1), E('b', 'B', 2)]);
  assert.equal(allB.summary.target, 'A'); // zero A picks is still the minority side
  assert.deepEqual(allB.results.map(r => r.score), [300, 300]);
});

test('single-entry pool (no bots): the lone player is scored for every rule', () => {
  assert.deepEqual(L.resolve(P('lun'), NOBOTS, [E('a', 42, 1)]).results, [{ device: 'a', score: 1000, tiebreak: 0 }]);
  const t = L.resolve(P('twothirds'), NOBOTS, [E('a', 30, 1)]);
  assert.equal(t.summary.target, 20);
  assert.equal(t.results[0].score, 900);
  assert.equal(L.resolve(P('minority'), NOBOTS, [E('a', 'A', 1)]).results[0].score, 300); // 1 vs 0: A is majority
});

test('bots join the pool, are labelled, and never appear in results', async () => {
  const { puzzle, secret } = await L.generate(await ctxFor('2026-01-01'));
  const out = L.resolve(puzzle, secret, [E('me', 1, 1)]);
  assert.equal(out.results.length, 1);
  assert.equal(out.summary.players, 1);
  assert.equal(out.summary.bots, secret.bots.length);
  assert.equal(out.summary.botPicks.length, secret.bots.length);
  assert.ok(out.summary.botPicks.every(b => b.name.endsWith('(bot)')));
  const total = out.summary.distribution.reduce((s, d) => s + d.players + d.bots, 0);
  assert.equal(total, 1 + secret.bots.length);
  // Empty pool of players still resolves thanks to bots.
  const none = L.resolve(puzzle, secret, []);
  assert.equal(none.results.length, 0);
  assert.ok(none.summary.target !== null);
});

test('resolve never throws: malformed stored entries are skipped', async () => {
  const { puzzle, secret } = await L.generate(await ctxFor('2026-01-02'));
  const out = L.resolve(puzzle, secret, [null, { device: 'x' }, { device: 'y', submission: { pick: 'nope' } }, E('z', 10, 5), 7]);
  assert.deepEqual(out.results.map(r => r.device), ['z']);
  assert.doesNotThrow(() => L.resolve(puzzle, secret, null));
  assert.doesNotThrow(() => L.resolve(puzzle, null, []));
});

test('30 consecutive dates: all generate, rotate, have bots, resolve', async () => {
  const seen = new Set();
  for (const d of dates('2026-12-01', 30)) {
    const t = performance.now();
    const { puzzle, secret } = await L.generate(await ctxFor(d));
    assert.ok(performance.now() - t < 1500);
    seen.add(puzzle.rule);
    assert.ok(secret.bots.length >= 11 && secret.bots.length <= 21);
    for (const b of secret.bots) assert.doesNotThrow(() => L.validate(puzzle, secret, { pick: b.pick }));
    const pick = puzzle.rule === 'minority' ? 'A' : puzzle.min;
    const out = L.resolve(puzzle, secret, [E('p1', pick, 1), E('p2', pick, 2)]);
    assert.equal(out.results.length, 2);
    for (const r of out.results) assert.ok(r.score >= 0 && r.score <= 1000);
    // Deterministic for the date.
    const again = await L.generate(await ctxFor(d));
    assert.deepEqual(again, { puzzle, secret, par: null });
  }
  assert.deepEqual([...seen].sort(), ['lun', 'minority', 'twothirds']);
});
