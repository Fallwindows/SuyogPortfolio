import test from 'node:test';
import assert from 'node:assert/strict';
import { makeRng, seedString } from '../core/prng.js';
import * as L from './logic.js';

const gen = async date => L.generate({ date, gameId: 'predecessor', rng: await makeRng(seedString(date, 'predecessor')) });
const empty = '0'.repeat(100);

test('Life step basics (blinker, block, edges dead)', () => {
  const set = (cells) => { const b = empty.split(''); for (const [r, c] of cells) b[r * 10 + c] = '1'; return b.join(''); };
  const blinkH = set([[4, 3], [4, 4], [4, 5]]), blinkV = set([[3, 4], [4, 4], [5, 4]]);
  assert.equal(L.step(blinkH), blinkV);
  assert.equal(L.step(blinkV), blinkH);
  const block = set([[0, 0], [0, 1], [1, 0], [1, 1]]);
  assert.equal(L.step(block), block);
  assert.equal(L.step(set([[0, 9], [9, 0]])), empty);
});

test('golden seed 2026-12-13', async () => {
  const g = await gen('2026-12-13');
  assert.equal(g.puzzle.target, '0110100000011000100000011011111000011111110001011011100000010111');
  assert.deepEqual(g.par, { mismatches: 0, liveCells: 34 });
  assert.equal(g.secret.board, '0011001110000100011000001100011000010110101111000100000000100110001100100100110000010100110000000000');
  assert.ok(!JSON.stringify(g.puzzle).includes(g.secret.board));
  assert.deepEqual(await gen('2026-12-13'), g);
});

test('perfect answer scores 1000; mismatches scale down', async () => {
  const g = await gen('2026-12-13');
  const r = L.validate(g.puzzle, g.secret, { board: g.secret.board });
  assert.deepEqual(r, { score: 1000, tiebreak: 34, detail: { mismatched: 0, liveCells: 34, perfect: true } });
  const e = L.validate(g.puzzle, g.secret, { board: empty });
  const live = [...g.puzzle.target].filter(x => x === '1').length;
  assert.equal(e.detail.mismatched, live);
  assert.equal(e.score, Math.round(950 * (1 - live / 64)));
  assert.equal(L.scoreFor(1), Math.round(950 * 63 / 64));
  assert.ok(L.scoreFor(1) < 1000 - 16, 'perfect bonus');
});

test('malformed submissions throw', async () => {
  const g = await gen('2026-12-13');
  for (const s of [null, 1, 'x', [], {}, { board: 5 }, { board: '0'.repeat(99) }, { board: '0'.repeat(101) },
    { board: '2'.repeat(100) }, { board: Array(100).fill('0') }, { board: '0'.repeat(99) + ' ' }])
    assert.throws(() => L.validate(g.puzzle, g.secret, s), undefined, JSON.stringify(s));
});

test('30 consecutive dates generate, solvable, within budget', async () => {
  const start = Date.UTC(2026, 11, 13);
  for (let i = 0; i < 30; i++) {
    const date = new Date(start + i * 864e5).toISOString().slice(0, 10);
    const t0 = performance.now();
    const g = await gen(date);
    assert.ok(performance.now() - t0 < 1500, date);
    assert.equal(g.puzzle.target.length, 64);
    assert.equal(L.mismatches(g.secret.board, g.puzzle.target), 0, date);
    assert.equal(L.validate(g.puzzle, g.secret, { board: g.secret.board }).score, 1000);
    assert.equal(g.par.liveCells, L.live(g.secret.board));
  }
});
