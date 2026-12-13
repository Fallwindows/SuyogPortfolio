import test from 'node:test';
import assert from 'node:assert/strict';
import { makeRng, seedString } from '../core/prng.js';
import { generate, validate, plan, initState, step, MAX_CMDS } from './logic.js';

const gen = async date => generate({ date, gameId: 'one-room', rng: await makeRng(seedString(date, 'one-room')), srng: await makeRng('x') });

test('golden seed', async () => {
  const g = await gen('2026-12-13');
  assert.deepEqual(g, await gen('2026-12-13'));
  assert.equal(g.par, 12);
  assert.deepEqual(g.puzzle.rooms.map(r => r.name), ['tilted clock room', 'damp workshop', 'moonlit boathouse']);
  assert.deepEqual(g.puzzle.exits.map(e => e.name), ['iron gate', 'arched door', 'cellar hatch']);
  assert.ok(!('plan' in g.puzzle) && !('par' in g.puzzle));
});

test('par plan scores 1000; a wasted command costs more; not escaping scores 0', async () => {
  const g = await gen('2026-12-13');
  const v = validate(g.puzzle, g.secret, { cmds: g.secret.plan });
  assert.equal(v.score, 1000); assert.equal(v.detail.escaped, 'yes');
  const decoy = g.puzzle.things.findIndex(t => t.kind === 'fixture' && t.reveals === null && t.room === g.puzzle.start);
  const waste = decoy >= 0 ? ['look', 't' + decoy] : ['drop', 't0']; // either changes nothing at the start
  const w = validate(g.puzzle, g.secret, { cmds: [waste, ...g.secret.plan] });
  assert.equal(w.detail.useless, 1);
  assert.equal(w.score, Math.round(1000 * g.par / (g.par + 1)) - 20);
  assert.equal(validate(g.puzzle, g.secret, { cmds: g.secret.plan.slice(0, -1) }).score, 0);
});

test('malformed submissions throw', async () => {
  const g = await gen('2026-12-13');
  const bad = [null, {}, { cmds: [] }, { cmds: 'go' }, { cmds: [['dance', 't0']] }, { cmds: [['use', 't0']] }, { cmds: [['go', 'x0', 't1']] },
    { cmds: [['take', 't999']] }, { cmds: [['take', 3]] }, { cmds: [['take']] }, { cmds: [...g.secret.plan, ['look', 't0']] },
    { cmds: Array.from({ length: MAX_CMDS + 1 }, () => ['look', 't0']) }];
  for (const s of bad) assert.throws(() => validate(g.puzzle, g.secret, s), undefined, JSON.stringify(s)?.slice(0, 60));
});

test('30 consecutive dates generate fast, solvable, no dead ends, verified par', async () => {
  const start = Date.parse('2027-01-01');
  for (let i = 0; i < 30; i++) {
    const date = new Date(start + i * 864e5).toISOString().slice(0, 10);
    const t0 = performance.now();
    const g = await gen(date);
    const ms = performance.now() - t0;
    assert.ok(ms < 1500, `${date} took ${ms}ms`);
    const p = plan(g.puzzle);
    assert.equal(p.deadEnds, 0); assert.equal(p.par, g.par); assert.equal(g.secret.plan.length, g.par);
    let S = initState(g.puzzle); for (const c of g.secret.plan) { const r = step(g.puzzle, S, c); assert.ok(r.changed); S = r.S; }
    assert.ok(S.out);
    assert.equal(validate(g.puzzle, g.secret, { cmds: g.secret.plan }).score, 1000);
    const names = [...g.puzzle.things.map(t => t.name).filter((n, j) => g.puzzle.things[j].kind !== 'code'), ...g.puzzle.exits.map(e => e.name)];
    assert.equal(new Set(names).size, names.length, `${date}: duplicate names`);
  }
});
