import test from 'node:test';
import assert from 'node:assert/strict';
import { makeRng, seedString } from '../core/prng.js';
import * as L from './logic.js';

async function day(date, secret = 'test-secret') {
  const rng = await makeRng(seedString(date, 'secret-rule'));
  const srng = await makeRng(seedString(date, 'secret-rule') + '|' + secret);
  return L.generate({ date, gameId: 'secret-rule', rng, srng });
}
// Observations the example line gives: (prev, card, legal).
function observations(puzzle) {
  const obs = []; let prev = null;
  for (const { c, rej } of puzzle.line) {
    if (prev !== null) obs.push([prev, c, true]);
    for (const r of rej) obs.push([c, r, false]);
    prev = c;
  }
  return obs;
}
// Every rule of the grammar.
const ATOM_KEYS = ['red', 'black', 's0', 's1', 's2', 's3', 'even', 'odd', 'le6', 'le7', 'le8', 'ge6', 'ge7', 'ge8', 'face', 'nonface',
  'sameColor', 'diffColor', 'sameSuit', 'diffSuit', 'sameRank', 'sameParity', 'diffParity', 'higher', 'lower', 'sum13', 'sum14', 'sum15', 'sum16', 'near2', 'near3', 'near4'];
const GRAMMAR = [...ATOM_KEYS];
for (let i = 0; i < ATOM_KEYS.length; i++) for (let j = i + 1; j < ATOM_KEYS.length; j++) GRAMMAR.push(ATOM_KEYS[i] + '&' + ATOM_KEYS[j], ATOM_KEYS[i] + '|' + ATOM_KEYS[j]);
const sameRule = (a, b) => { const f = L.ruleFn(a), g = L.ruleFn(b); for (let p = 0; p < 52; p++) for (let c = 0; c < 52; c++) if (p !== c && f(p, c) !== g(p, c)) return false; return true; };

test('golden determinism', async () => {
  const a = await day('2026-12-13'), b = await day('2026-12-13');
  assert.deepEqual(a, b);
  assert.equal(a.secret.rule, GOLDEN.rule);
  assert.deepEqual(a.secret.answers, GOLDEN.answers);
  assert.equal(a.puzzle.line[0].c, GOLDEN.start);
});
const GOLDEN = { rule: 'diffParity&near4', answers: [false, true, true, true, false], start: 45 };

test('example line is consistent with the rule and makes it inferable', async () => {
  const t0 = Date.parse('2027-02-01');
  for (let d = 0; d < 10; d++) {
    const date = new Date(t0 + d * 864e5).toISOString().slice(0, 10);
    const { puzzle, secret } = await day(date);
    const obs = observations(puzzle); const f = L.ruleFn(secret.rule);
    for (const [p, c, ok] of obs) assert.equal(f(p, c), ok);
    // No other rule of equal or lower complexity explains the line (up to equivalence).
    const cx = s => (/[&|]/.test(s) ? 2 : 1);
    const rivals = GRAMMAR.filter(s => cx(s) <= cx(secret.rule) && obs.every(([p, c, ok]) => L.ruleFn(s)(p, c) === ok) && !sameRule(s, secret.rule));
    assert.deepEqual(rivals, [], `${date} ${secret.rule}`);
    // Quiz separates the rule from every grammar rule that still fits the line.
    const fits = GRAMMAR.filter(s => obs.every(([p, c, ok]) => L.ruleFn(s)(p, c) === ok) && !sameRule(s, secret.rule));
    for (const s of fits) {
      const g = L.ruleFn(s);
      assert.ok(puzzle.quiz.some(q => g(q.prev, q.card) !== f(q.prev, q.card)), `${date}: quiz does not separate ${s} from ${secret.rule}`);
    }
    assert.deepEqual(secret.answers, puzzle.quiz.map(q => f(q.prev, q.card)));
    const yes = secret.answers.filter(Boolean).length; assert.ok(yes >= 2 && yes <= 3);
  }
});

test('hidden state never appears in the puzzle', async () => {
  const { puzzle, secret } = await day('2026-12-13');
  const s = JSON.stringify(puzzle);
  assert.ok(!s.includes(secret.rule));
  assert.ok(!/rule"|answers|legal/.test(s));
  assert.deepEqual(Object.keys(puzzle).sort(), ['hand', 'hint', 'line', 'quiz']);
  for (const q of puzzle.quiz) assert.deepEqual(Object.keys(q).sort(), ['card', 'prev']);
  const other = await day('2026-12-13', 'another-secret');
  assert.notDeepEqual(other.puzzle, puzzle);
});

test('respond replays the play log against the line end', async () => {
  const { puzzle, secret } = await day('2026-12-13');
  const f = L.ruleFn(secret.rule);
  let last = puzzle.line.at(-1).c; const log = [];
  for (const i of [2, 0, 5]) {
    log.push(i);
    const r = L.respond(puzzle, secret, log);
    const ok = f(last, puzzle.hand[i]);
    assert.deepEqual(r, { i, card: puzzle.hand[i], accepted: ok, n: log.length });
    if (ok) last = puzzle.hand[i];
  }
  assert.ok(L.respond(puzzle, secret, []).error);
  assert.ok(L.respond(puzzle, secret, [1, 1]).error);
  assert.ok(L.respond(puzzle, secret, [6]).error);
  assert.ok(L.respond(puzzle, secret, [0, 1, 2, 3, 4, 5, 0]).error);
});

test('illegal submissions throw', async () => {
  const { puzzle, secret } = await day('2026-12-13');
  const ans = secret.answers;
  assert.throws(() => L.validate(puzzle, secret, null));
  assert.throws(() => L.validate(puzzle, secret, { plays: [], answers: ans.slice(1) }));
  assert.throws(() => L.validate(puzzle, secret, { plays: [], answers: ans.map(a => (a ? 1 : 0)) }));
  assert.throws(() => L.validate(puzzle, secret, { plays: [0, 0], answers: ans }));
  assert.throws(() => L.validate(puzzle, secret, { plays: [9], answers: ans }));
  assert.throws(() => L.validate(puzzle, secret, { answers: ans }));
});

test('scoring per spec: quiz x 800 + efficiency x 200', async () => {
  const { puzzle, secret } = await day('2026-12-13');
  const ans = secret.answers;
  assert.equal(L.validate(puzzle, secret, { plays: [], answers: ans }).score, 1000);
  const r = L.validate(puzzle, secret, { plays: [0, 3], answers: ans });
  assert.equal(r.score, Math.round(800 + 200 * (1 - 2 / 6)));
  assert.equal(r.tiebreak, 2);
  const bad = ans.map((a, i) => (i < 2 ? !a : a));
  assert.equal(L.validate(puzzle, secret, { plays: [0, 1, 2, 3, 4, 5], answers: bad }).score, 480);
  assert.equal(L.validate(puzzle, secret, { plays: [], answers: ans.map(a => !a) }).score, 200);
  assert.deepEqual(L.reveal(puzzle, secret).answers, ans);
  assert.match(L.reveal(puzzle, secret).rule, /^A card is legal if /);
});

test('30 consecutive dates generate within the time budget', async () => {
  const t0 = Date.parse('2027-03-01');
  for (let d = 0; d < 30; d++) {
    const date = new Date(t0 + d * 864e5).toISOString().slice(0, 10);
    const t = performance.now();
    const o = await day(date);
    const ms = performance.now() - t;
    assert.ok(ms < 1500, `${date} took ${ms}ms`);
    assert.equal(o.puzzle.hand.length, 6);
    assert.equal(o.puzzle.quiz.length, 5);
    const all = [...o.puzzle.line.flatMap(x => [x.c, ...x.rej]), ...o.puzzle.hand, ...o.puzzle.quiz.map(q => q.card)];
    assert.equal(new Set(all).size, all.length, 'no card is used twice');
  }
});
