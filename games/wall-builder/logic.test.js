import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeRng, seedString } from '../core/prng.js';
import * as L from './logic.js';

const gen = async date => L.generate({ date, gameId: 'wall-builder', rng: await makeRng(seedString(date, 'wall-builder')), srng: await makeRng(seedString(date, 'wall-builder') + '|t') });
const GOLD_MAP = '............~..............^.......3.....~.~.^......^....^..............3..^3.............~....~....';

test('golden seed produces a fixed map, pieces and par', async () => {
  const o = await gen('2026-12-01');
  assert.equal(o.puzzle.map, GOLD_MAP);
  assert.deepEqual(o.puzzle.pieces, [[[0, 0], [1, 0]], [[1, 0], [0, 1], [1, 1], [0, 2]], [[0, 0], [0, 1]], [[0, 0], [1, 0], [2, 0], [3, 0]], [[0, 0]], [[0, 0], [1, 0], [1, 1]], [[0, 0], [0, 1]], [[0, 0], [1, 0], [2, 0], [0, 1]]]);
  assert.deepEqual(o.par, { towers: 9, pieces: 8 });
  assert.equal(o.puzzle.placements, undefined);
});

test('best known solution scores 1000', async () => {
  const o = await gen('2026-12-01');
  const r = L.validate(o.puzzle, o.secret, { placements: o.secret.placements });
  assert.equal(r.score, 1000);
  assert.equal(r.tiebreak, o.par.pieces);
  assert.equal(r.detail.towers, o.par.towers);
});

test('rotated and flipped placements are accepted; empty scores 0', async () => {
  const o = await gen('2026-12-01');
  assert.equal(L.validate(o.puzzle, o.secret, { placements: [] }).score, 0);
  // Piece 3 is an I-tetromino: place it vertically in an open column.
  const r = L.validate(o.puzzle, o.secret, { placements: [{ piece: 3, cells: [[0, 0], [0, 1], [0, 2], [0, 3]] }] });
  assert.equal(r.tiebreak, 1);
  assert.equal(L.orientations([[0, 0], [1, 0], [2, 0], [0, 1]]).length, 8);
});

test('enclosure is a 4-connected flood from the map edge', () => {
  const map = '..........' + '..........' + '.....1....' + '..........'.repeat(7);
  const ring = [[5, 1], [4, 2], [6, 2], [5, 3]].map(([x, y]) => y * 10 + x);
  assert.equal(L.evaluate(map, ring).value, 1); // diagonal gaps do not leak
  assert.equal(L.evaluate(map, ring.slice(1)).value, 0);
});

test('illegal or malformed submissions throw', async () => {
  const o = await gen('2026-12-01');
  const P = o.secret.placements;
  const bad = [
    null, {}, { placements: 'x' }, { placements: [null] },
    { placements: [{ piece: 99, cells: [[0, 0]] }] },
    { placements: [P[0], P[0]] },                                       // piece used twice
    { placements: [{ piece: 4, cells: [[-1, 0]] }] },                   // off the map
    { placements: [{ piece: 4, cells: [[2, 1]] }] },                    // water
    { placements: [{ piece: 4, cells: [[5, 3]] }] },                    // castle
    { placements: [{ piece: 3, cells: [[0, 0], [1, 0], [2, 0], [2, 1]] }] }, // wrong shape
    { placements: [{ piece: 0, cells: [[0, 0], [1, 0]] }, { piece: 2, cells: [[0, 0], [0, 1]] }] }, // overlap
    { placements: [{ piece: 4, cells: [[0.5, 0]] }] },
  ];
  for (const b of bad) assert.throws(() => L.validate(o.puzzle, o.secret, b), JSON.stringify(b));
});

test('30 consecutive dates generate within budget with a verified par', async () => {
  for (let k = 0; k < 30; k++) {
    const date = new Date(Date.UTC(2027, 0, 1 + k)).toISOString().slice(0, 10);
    const t = performance.now();
    const o = await gen(date);
    const dt = performance.now() - t;
    assert.ok(dt < 1500, `${date} took ${dt.toFixed(0)} ms`);
    assert.ok(o.par.towers >= 2);
    const r = L.validate(o.puzzle, o.secret, { placements: o.secret.placements });
    assert.equal(r.score, 1000, date);
    assert.equal(r.detail.towers, o.par.towers);
    assert.ok(!JSON.stringify(o.puzzle).includes('placements'));
  }
});
