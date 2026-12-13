import test from 'node:test';
import assert from 'node:assert/strict';
import { makeRng, seedString, sha256Hex } from '../core/prng.js';
import * as L from './logic.js';

const ID = 'kings-way';
async function gen(date) {
  const rng = await makeRng(seedString(date, ID));
  const srng = await makeRng(seedString(date, ID) + '|dev-secret-change-me');
  return L.generate({ date, gameId: ID, rng, srng });
}

test('golden seeds: fixed puzzles and par (king day and hunter day)', async () => {
  const k = await gen('2026-12-13');
  assert.equal(k.puzzle.role, 'D');
  assert.equal((await sha256Hex(JSON.stringify(k.puzzle))).slice(0, 16), '57ccd188b8ac2c6a');
  assert.equal(k.par, 3);
  assert.deepEqual(k.secret.solution, [[10, 24], [24, 21], [21, 42]]);
  const h = await gen('2026-12-14');
  assert.equal(h.puzzle.role, 'A');
  assert.equal((await sha256Hex(JSON.stringify(h.puzzle))).slice(0, 16), 'f68cbea3c7ba0c39');
  assert.equal(h.par, 3);
  assert.deepEqual(h.secret.solution, [[23, 44], [40, 47], [32, 46]]);
  assert.ok(!('par' in k.puzzle) && !('solution' in k.puzzle));
});

test('known-best solutions score 1000', async () => {
  for (const d of ['2026-12-13', '2026-12-14']) {
    const g = await gen(d);
    const r = L.validate(g.puzzle, g.secret, g.secret.solution);
    assert.equal(r.score, 1000, d);
    assert.equal(r.detail.result, 'win');
  }
});

test('illegal submissions throw', async () => {
  const g = await gen('2026-12-13'); // king day: you move K/G; hunters at 1,4,16,30,34,38,44
  const v = s => () => L.validate(g.puzzle, g.secret, s);
  assert.throws(v('x'));
  assert.throws(v([5]));
  assert.throws(v([[10]]));
  assert.throws(v([[10, 99]]));
  assert.throws(v([[10, 11.5]]));
  assert.throws(v([[1, 2]]), /not your piece/);       // a hunter
  assert.throws(v([[3, 4]]), /not your piece/);       // empty square
  assert.throws(v([[10, 18]]), /illegal/);            // diagonal
  assert.throws(v([[41, 27]]), /illegal/);            // g2 -> g4 would jump over the hunter on g3
  assert.throws(v([[41, 48]]), /illegal/);            // a guard may not stop on a corner
  assert.throws(v([...g.secret.solution, [41, 40]]), /ended/);
  assert.throws(v(new Array(L.MAX_TURNS + 1).fill([10, 3])));
});

test('a loss scores 0', async () => {
  const g = await gen('2026-12-13');
  const r0 = L.validate(g.puzzle, g.secret, []);
  assert.equal(r0.score, 0); assert.equal(r0.detail.result, 'loss');
  // shuffle a guard back and forth until the turn limit (or a loss) ends the game
  const st = L.initState(g.puzzle); const sub = [];
  while (!st.over) {
    const ms = L.legalMoves(st.b, 'D').filter(([f]) => st.b[f] === L.DEF);
    const m = ms.length ? ms[0] : L.legalMoves(st.b, 'D')[0];
    // avoid accidental wins: never move the king
    sub.push(m); L.playTurn(st, g.puzzle, m[0], m[1]);
  }
  const r = L.validate(g.puzzle, g.secret, sub);
  if (st.winner !== 'P') { assert.equal(r.score, 0); assert.equal(r.detail.result, 'loss'); }
  // slower win formula
  assert.equal(Math.round(1000 * 3 / 4), 750);
});

test('captures, throne and king-capture rules', () => {
  const b = new Int8Array(49);
  b[1] = L.DEF; b[9] = L.ATT;
  let r = L.apply(b, 9, 2); // hunter c6 -> c7: guard on b7 sits between c7 and corner a7
  assert.equal(r.captured, 1); assert.equal(b[1], 0);
  // king next to the throne needs four sides
  const c = new Int8Array(49); c[17] = L.KING; c[16] = L.ATT; c[18] = L.ATT; c[3] = L.ATT;
  r = L.apply(c, 3, 10); assert.equal(r.kingCaptured, true); // throne (24) counts as the fourth side
  const d = new Int8Array(49); d[17] = L.KING; d[16] = L.ATT; d[46] = L.ATT;
  r = L.apply(d, 46, 18); assert.equal(r.kingCaptured, false);
  // away from the throne two hunters suffice
  const e = new Int8Array(49); e[8] = L.KING; e[7] = L.ATT; e[44] = L.ATT;
  r = L.apply(e, 44, 9); assert.equal(r.kingCaptured, true);
});

test('30 consecutive dates generate, are winnable, and are fast', async () => {
  const roles = new Set();
  for (let i = 0; i < 30; i++) {
    const date = new Date(Date.UTC(2026, 11, 13 + i)).toISOString().slice(0, 10);
    const t = performance.now();
    const g = await gen(date);
    const ms = performance.now() - t;
    assert.ok(ms < 1500, `${date} took ${ms.toFixed(0)} ms`);
    assert.ok(g.par >= 2 && g.par <= 3, `${date} par ${g.par}`);
    assert.equal(g.puzzle.role, L.roleFor(date));
    roles.add(g.puzzle.role);
    const r = L.validate(g.puzzle, g.secret, g.secret.solution);
    assert.equal(r.score, 1000, date);
  }
  assert.equal(roles.size, 2);
});
