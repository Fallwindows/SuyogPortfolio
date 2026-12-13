import test from 'node:test';
import assert from 'node:assert/strict';
import { makeRng, seedString } from '../core/prng.js';
import * as L from './logic.js';

const gen = async date => L.generate({ date, gameId: 'date-math', rng: await makeRng(seedString(date, 'date-math')) });
const val = (s, ops = L.opsForWeekday(0)) => L.fracText(L.evaluate(L.parse(s, ops)));
const P = { digits: [2, 0, 2, 6, 1, 2, 1, 3], bonus: [], ops: L.opsForWeekday(0), min: 1, max: 50 };

test('golden seed 2026-12-13', async () => {
  const g = await gen('2026-12-13');
  assert.deepEqual(g.puzzle, { digits: [2, 0, 2, 6, 1, 2, 1, 3], bonus: [], ops: ['+', '-', '*', '/', '^', '(', ')'], min: 1, max: 50, weekday: 'Sunday' });
  assert.equal(g.par, 50);
  assert.equal(g.secret.solutions['27'], '3^(1+2)');
  assert.ok(!('par' in g.puzzle) && !('solutions' in g.puzzle));
  assert.deepEqual(await gen('2026-12-13'), g, 'deterministic');
});

test('Fridays add ! and √', async () => {
  const g = await gen('2026-12-18');
  assert.equal(g.puzzle.weekday, 'Friday');
  assert.ok(g.puzzle.ops.includes('!') && g.puzzle.ops.includes('√'));
  assert.equal(val('3!+√16', g.puzzle.ops), '10');
  assert.throws(() => L.parse('3!', L.opsForWeekday(0)), /not allowed/);
});

test('perfect answer (all known solutions) scores 1000', async () => {
  const g = await gen('2026-12-13');
  const r = L.validate(g.puzzle, g.secret, { solutions: g.secret.solutions });
  assert.equal(r.score, 1000);
  assert.equal(r.detail.solved, 50);
  assert.ok(r.tiebreak > 0);
  const half = Object.fromEntries(Object.entries(g.secret.solutions).slice(0, 25));
  assert.equal(L.validate(g.puzzle, g.secret, { solutions: half }).score, 500);
  assert.equal(L.validate(g.puzzle, g.secret, { solutions: {} }).score, 0);
  assert.equal(Object.keys(L.reveal(g.puzzle, g.secret, { solutions: half }).missed).length, 25);
});

test('malformed / illegal submissions throw', async () => {
  const g = await gen('2026-12-13');
  const bad = [null, 5, 'x', [], {}, { solutions: [] }, { solutions: null },
    { solutions: { 7: '2+6' } },          // wrong value
    { solutions: { 51: '51' } },          // out of range
    { solutions: { 0: '0' } }, { solutions: { abc: '1' } }, { solutions: { '07': '7' } },
    { solutions: { 4: 4 } },              // not a string
    { solutions: { 4: '2+2+2-2' } },      // too many 2s? (pool has three 2s) -> four used
    { solutions: { 5: 'eval(5)' } }, { solutions: { 3: '1+2'.repeat(60) } }];
  for (const s of bad) assert.throws(() => L.validate(g.puzzle, g.secret, s), undefined, JSON.stringify(s));
});

test('parser: precedence, associativity, concatenation', () => {
  assert.equal(val('2+3*6'), '20');
  assert.equal(val('(2+3)*6'), '30');
  assert.equal(val('20-6-2'), '12');
  assert.equal(val('12/2/3'), '2');
  assert.equal(val('2^3^2'), '512');          // right-assoc: 2^(3^2)
  assert.equal(val('(2^3)^2'), '64');
  assert.equal(val('1/3+1/6'), '1/2');        // exact rationals
  assert.equal(val('2^(0-1)'), '1/2');
  assert.equal(val('2 × 6 ÷ 3 − 1'), '3');
  assert.equal(val('21'), '21');
  assert.throws(() => L.parse('-2+3'), /negative/);
  assert.throws(() => L.parse('2(3)'));
  assert.throws(() => L.parse('(2+3'), /missing/);
  assert.throws(() => L.parse('02'), /leading/);
  assert.throws(() => L.parse(''), /empty/);
});

test('parser: division by zero, 0^0, huge exponents rejected', () => {
  assert.throws(() => val('6/(2-2)'), /division by zero/);
  assert.throws(() => val('0^(0-1)'), /division by zero/);
  assert.throws(() => val('0^0'), /undefined/);
  assert.throws(() => val('2^99'), /exponent too large/);
  assert.throws(() => val('9^(9^9)'), /exponent too large/);
  assert.throws(() => val('(99^60)^60'), /too large/);
  assert.throws(() => val('2^(1/2)'), /whole/);
  assert.throws(() => val('√2', L.opsForWeekday(5)), /exact/);
  assert.throws(() => val('21!', L.opsForWeekday(5)), /!/);
});

test('digit reuse rejected', () => {
  assert.equal(L.check(P, '22+2').integer, 24);
  assert.throws(() => L.check(P, '22+22'), /digit 2/);
  assert.throws(() => L.check(P, '3*3'), /digit 3/);
  assert.throws(() => L.check(P, '5'), /digit 5/);
});

test('bonus digit for stingy digit pools', async () => {
  const rng = await makeRng('bonus-test');
  const g = L.buildFromDigits([0, 0, 0, 0, 0, 0, 0, 1], 0, rng);
  assert.ok(g.puzzle.bonus.length >= 1);
  assert.ok(g.par >= L.BONUS_THRESHOLD);
  for (const [t, e] of Object.entries(g.secret.solutions)) assert.equal(L.check(g.puzzle, e).integer, +t);
});

test('30 consecutive dates generate, solvable, within budget', async () => {
  const start = Date.UTC(2026, 11, 13);
  for (let i = 0; i < 30; i++) {
    const date = new Date(start + i * 864e5).toISOString().slice(0, 10);
    const t0 = performance.now();
    const g = await gen(date);
    const ms = performance.now() - t0;
    assert.ok(ms < 1500, `${date} took ${ms}ms`);
    assert.ok(g.par >= L.BONUS_THRESHOLD, date);
    assert.equal(L.validate(g.puzzle, g.secret, { solutions: g.secret.solutions }).score, 1000, date);
  }
});
