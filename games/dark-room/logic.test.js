import test from 'node:test';
import assert from 'node:assert/strict';
import { makeRng, seedString } from '../core/prng.js';
import * as L from './logic.js';

const cell = (r, c) => r * 8 + c;
async function day(date, secret = 'test-secret') {
  const rng = await makeRng(seedString(date, 'dark-room'));
  const srng = await makeRng(seedString(date, 'dark-room') + '|' + secret);
  return L.generate({ date, gameId: 'dark-room', rng, srng });
}

// ---- ray rules ----
test('empty box: rays pass straight through', () => {
  assert.equal(L.fire([], 0), 16);       // top col 0 -> bottom col 0
  assert.equal(L.fire([], 8), 24);       // right row 0 -> left row 0
  assert.equal(L.fire([], 21), 5);       // bottom col 5 -> top col 5
  assert.equal(L.fire([], 30), 14);      // left row 6 -> right row 6
});
test('hit: atom directly ahead absorbs the ray', () => {
  assert.equal(L.fire([cell(3, 2)], 2), 'H');
  assert.equal(L.fire([cell(3, 2)], 27), 'H');
  assert.equal(L.fire([cell(0, 5)], 5), 'H'); // atom in the very first cell
});
test('hit beats deflection', () => {
  assert.equal(L.fire([cell(3, 2), cell(3, 3)], 2), 'H');
});
test('deflection: 90 degrees away from a diagonal neighbour', () => {
  assert.equal(L.fire([cell(3, 3)], 2), 26);  // down col 2, atom front-left at (3,3) -> turns left, exits left row 2
  assert.equal(L.fire([cell(4, 5)], 27), 4);  // right along row 3, atom at (4,5) -> turns up, exits top col 4
  assert.equal(L.fire([cell(4, 5)], 4), 27);  // the same path reversed
});
test('reflection: atoms on both diagonals send the ray back out its entry', () => {
  assert.equal(L.fire([cell(3, 1), cell(3, 3)], 2), 'R');
});
test('entry edge cases: atom beside the entry cell reflects before entering', () => {
  assert.equal(L.fire([cell(0, 3)], 2), 'R');
  assert.equal(L.fire([cell(0, 3)], 4), 'R');
  assert.equal(L.fire([cell(0, 3)], 3), 'H');
  assert.equal(L.fire([cell(0, 0)], 25), 'R'); // corner atom, left row 1
  assert.equal(L.fire([cell(0, 0)], 1), 'R');  // corner atom, top col 1
  assert.equal(L.fire([cell(0, 0)], 24), 'H');
  assert.equal(L.fire([cell(7, 7)], 22), 'R');
});
test('ray paths are reversible on random layouts', async () => {
  const rng = await makeRng('reversible');
  for (let t = 0; t < 300; t++) {
    const atoms = rng.shuffle([...Array(64).keys()]).slice(0, rng.int(1, 6));
    for (let e = 0; e < 32; e++) {
      const x = L.fire(atoms, e);
      assert.ok(x === 'H' || x === 'R' || (Number.isInteger(x) && x !== e));
      if (typeof x === 'number') assert.equal(L.fire(atoms, x), e);
    }
  }
});

// ---- uniqueness ----
test('ambiguous layouts are detected (and would be rejected)', () => {
  for (const a of [[18, 28, 29, 33, 37], [7, 19, 21, 44, 54], [17, 22, 30, 35, 39]]) {
    assert.ok(L.countLayouts(a.length, L.fireAll(a)) > 1);
  }
  assert.equal(L.countLayouts(3, L.fireAll([cell(1, 1), cell(4, 6), cell(6, 2)])), 1);
});

// ---- generation ----
test('golden determinism', async () => {
  const a = await day('2026-12-13'), b = await day('2026-12-13');
  assert.deepEqual(a, b);
  assert.deepEqual(a.puzzle, { size: 8, atoms: a.secret.atoms.length, maxRays: 32 });
  assert.equal(L.countLayouts(a.puzzle.atoms, a.secret.results), 1);
  assert.deepEqual(a.secret.results, L.fireAll(a.secret.atoms));
  assert.deepEqual(a.secret.atoms, [15, 29, 33, 39, 50]);
  assert.equal(a.par.rays, 5);
});
test('hidden state never appears in the puzzle', async () => {
  const a = await day('2026-12-13', 'secret-A'), b = await day('2026-12-13', 'secret-B');
  assert.deepEqual(a.puzzle, b.puzzle);               // puzzle independent of the server secret
  assert.notDeepEqual(a.secret.atoms, b.secret.atoms);
  const s = JSON.stringify(a.puzzle);
  assert.ok(!/results|layout|cells/.test(s));
  assert.ok(!('par' in a.puzzle) && !('secret' in a.puzzle));
});
test('respond answers the last ray and rejects bad logs', async () => {
  const { puzzle, secret } = await day('2026-12-13');
  assert.deepEqual(L.respond(puzzle, secret, [3, 17]), { edge: 17, result: secret.results[17], n: 2 });
  assert.ok(L.respond(puzzle, secret, []).error);
  assert.ok(L.respond(puzzle, secret, [1, 1]).error);
  assert.ok(L.respond(puzzle, secret, [32]).error);
  assert.ok(L.respond(puzzle, secret, [...Array(33).keys()].map(i => i % 32)).error);
  assert.ok(L.respond(puzzle, secret, 'x').error);
});
test('illegal submissions throw', async () => {
  const { puzzle, secret } = await day('2026-12-13');
  const atoms = secret.atoms;
  assert.throws(() => L.validate(puzzle, secret, null));
  assert.throws(() => L.validate(puzzle, secret, { rays: [], atoms: atoms.slice(1) }));
  assert.throws(() => L.validate(puzzle, secret, { rays: [], atoms: [atoms[0], ...atoms.slice(1, -1), atoms[0]] }));
  assert.throws(() => L.validate(puzzle, secret, { rays: [0, 0], atoms }));
  assert.throws(() => L.validate(puzzle, secret, { rays: [40], atoms }));
  assert.throws(() => L.validate(puzzle, secret, { rays: [], atoms: atoms.map(a => a + 0.5) }));
  assert.throws(() => L.validate(puzzle, secret, { rays: [], atoms: atoms.map(() => 64) }));
});
test('scoring: perfect play near 1000, formula per spec', async () => {
  const { puzzle, secret, par } = await day('2026-12-13');
  const rays = [...Array(par.rays).keys()];
  assert.equal(L.validate(puzzle, secret, { rays: [], atoms: secret.atoms }).score, 1000);
  const r = L.validate(puzzle, secret, { rays, atoms: secret.atoms });
  assert.equal(r.score, 1000 - 15 * par.rays);
  assert.ok(r.score >= 850);
  assert.equal(r.tiebreak, par.rays);
  const wrong = [...secret.atoms]; wrong[0] = [...Array(64).keys()].find(c => !secret.atoms.includes(c));
  const k = puzzle.atoms;
  assert.equal(L.validate(puzzle, secret, { rays: [0, 1], atoms: wrong }).score, Math.round(1000 * (k - 1) / k - 20 - 30));
  assert.equal(L.validate(puzzle, secret, { rays: [...Array(32).keys()], atoms: wrong }).score, Math.max(0, Math.round(1000 * (k - 1) / k - 20 - 480)));
  assert.deepEqual(L.reveal(puzzle, secret, {}).atoms, secret.atoms);
});
test('30 consecutive dates generate unique layouts within the time budget', async () => {
  const t0 = Date.parse('2027-03-01');
  for (let d = 0; d < 30; d++) {
    const date = new Date(t0 + d * 864e5).toISOString().slice(0, 10);
    const t = performance.now();
    const o = await day(date);
    const ms = performance.now() - t;
    assert.ok(ms < 1500, `${date} took ${ms}ms`);
    assert.ok(o.puzzle.atoms >= 3 && o.puzzle.atoms <= 5);
    assert.equal(L.countLayouts(o.puzzle.atoms, o.secret.results), 1, date);
    assert.ok(o.par.rays >= 1 && o.par.rays <= 32);
  }
});
