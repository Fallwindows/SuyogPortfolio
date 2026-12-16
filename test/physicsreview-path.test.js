// Mastery path content checks: every concept in the chain exists, teaches, and has a valid question pool.
import test from 'node:test'; import assert from 'node:assert/strict';
import fs from 'node:fs'; import vm from 'node:vm'; import path from 'node:path'; import { fileURLToPath } from 'node:url';

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'physicsreview', 'js');
function loadSite() {
  const window = { matchMedia: () => ({ matches: false }) };
  window.window = window;
  const ctx = vm.createContext({ window, console, Math, Date, JSON, Object, Array, String, Number, Set, Map });
  const files = ['pr.js', 'learn-kit.js', 'learn-electrostatics.js', 'learn-circuits.js', 'learn-magnetism.js', 'learn-thermo.js', 'core-ideas.js',
    'path-chain.js', 'path-thermo.js', 'path-es-a.js', 'path-es-b.js', 'path-circuits.js', 'path-mag.js'];
  for (const f of files) {
    const p = path.join(dir, f);
    if (!fs.existsSync(p)) continue;
    vm.runInContext(fs.readFileSync(p, 'utf8'), ctx, { filename: f });
  }
  return window;
}
const W = loadSite();
const chainIds = W.PR_PATH.tracks.flatMap((t) => t.sections.flatMap((s) => s.ids));

test('chain ids are unique', () => {
  assert.equal(new Set(chainIds).size, chainIds.length);
});

test('every chain concept has content and nothing extra is registered', () => {
  const C = W.PR_PATH_CONCEPTS;
  for (const id of chainIds) assert.ok(C[id], `missing concept ${id}`);
  for (const id of Object.keys(C)) assert.ok(chainIds.includes(id), `concept ${id} is not in path-chain.js`);
});

test('concept fields', () => {
  const C = W.PR_PATH_CONCEPTS;
  const core = new Set(W.PR_CORE.map((i) => i.id));
  const lessons = new Set((W.LESSONS || []).map((l) => l.id));
  for (const t of W.PR_PATH.tracks) {
    const ids = t.sections.flatMap((s) => s.ids);
    ids.forEach((id, i) => {
      const c = C[id]; if (!c) return;
      assert.equal(c.id, id);
      assert.ok(typeof c.title === 'string' && c.title.length > 3, `${id} title`);
      assert.ok(typeof c.big === 'string' && c.big.length > 10, `${id} big`);
      if (i > 0) assert.ok(typeof c.builds === 'string' && c.builds.length > 10, `${id} builds`);
      assert.equal(typeof c.teach, 'function', `${id} teach`);
      assert.ok(Array.isArray(c.core), `${id} core`);
      c.core.forEach((k) => assert.ok(core.has(k), `${id}: unknown core idea ${k}`));
      if (c.lesson) assert.ok(lessons.has(c.lesson), `${id}: unknown lesson ${c.lesson}`);
    });
  }
});

test('question pools are valid', () => {
  const C = W.PR_PATH_CONCEPTS;
  for (const id of chainIds) {
    const c = C[id]; if (!c) continue;
    assert.ok(Array.isArray(c.quiz) && c.quiz.length >= 7, `${id}: needs at least 7 questions, has ${c.quiz && c.quiz.length}`);
    c.quiz.forEach((item, k) => {
      for (let seed = 1; seed <= (typeof item === 'function' ? 25 : 1); seed++) {
        const q = typeof item === 'function' ? item(W.PR.rng(seed * 7919)) : item;
        const tag = `${id} q${k}${typeof item === 'function' ? ' seed ' + seed : ''}`;
        assert.ok(typeof q.q === 'string' && q.q.length > 5, `${tag}: q`);
        assert.ok(Array.isArray(q.opts) && q.opts.length >= 3 && q.opts.length <= 5, `${tag}: 3–5 opts`);
        q.opts.forEach((o) => assert.ok(typeof o === 'string' && o.length, `${tag}: opt text`));
        assert.equal(new Set(q.opts).size, q.opts.length, `${tag}: duplicate options ${JSON.stringify(q.opts)}`);
        assert.ok(Number.isInteger(q.ans) && q.ans >= 0 && q.ans < q.opts.length, `${tag}: ans`);
        assert.ok(typeof q.why === 'string' && q.why.length > 10, `${tag}: why`);
        if (q.fig) assert.ok(/^\s*<svg[\s>]/.test(q.fig), `${tag}: fig must be inline <svg>`);
        assert.ok(!/<script|on\w+=/i.test(q.q + q.opts.join('') + q.why + (q.fig || '')), `${tag}: no scripts or inline handlers`);
      }
    });
  }
});
