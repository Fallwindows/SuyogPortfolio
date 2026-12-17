// 1.16 Test yourself (electrostatics): question banks are well formed and the answer parser is forgiving.
import test from 'node:test'; import assert from 'node:assert/strict';
import fs from 'node:fs'; import vm from 'node:vm'; import path from 'node:path'; import { fileURLToPath } from 'node:url';

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'physicsreview', 'js');
const ctx = vm.createContext({ Math, Date, JSON, Object, Array, String, Number, console });
const window = ctx; ctx.window = ctx; // browser-like: window properties are globals
for (const f of ['pr.js', 'learn-test-kit.js', 'learn-es-test.js', 'learn-circuits-test.js', 'learn-mag-test.js', 'learn-thermo-test.js'].filter((f) => fs.existsSync(path.join(dir, f)))) vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), ctx, { filename: f });
const T = Object.assign({}, window.PRTest, window.PR_U1_TEST);
const BANKS = Object.entries(window).filter(([k]) => /^PR_U\d_TEST$/.test(k));

test('lesson registers as unit 1, order 16', () => {
  const l = window.LESSONS.find((x) => x.id === 'u1-test');
  assert.ok(l); assert.equal(l.unit, 1); assert.equal(l.order, 16);
});

for (const [name, B] of BANKS) test(`${name}: banks`, () => checkBanks(B));
function checkBanks(T) {
  assert.ok(T.NOCALC.length >= 20, 'at least 20 no-calculator items');
  assert.ok(T.CALC.length >= 12, 'at least 12 calculation generators');
  const kinds = new Set();
  T.NOCALC.forEach((q, i) => {
    kinds.add(q.kind);
    assert.ok(q.q && q.why && q.topic && q.lesson, `item ${i}`);
    assert.equal(q.opts.length, 4, `item ${i} opts`);
    assert.equal(new Set(q.opts).size, 4, `item ${i} duplicate opts`);
    assert.ok(q.ans >= 0 && q.ans < 4, `item ${i} ans`);
    if (q.fig) assert.match(q.fig, /^<svg /);
  });
  assert.deepEqual([...kinds].sort(), ['Conceptual', 'Proportional']);

  T.CALC.forEach((g, i) => {
    for (let seed = 1; seed <= 200; seed++) {
      const q = g(window.PR.rng(seed));
      assert.ok(isFinite(q.ans) && q.ans !== 0, `gen ${i} seed ${seed}: ans ${q.ans}`);
      assert.ok(q.q && q.sol && q.unit && q.topic && q.lesson, `gen ${i} fields`);
      assert.ok(!/NaN|undefined|Infinity/.test(q.q + q.sol), `gen ${i} seed ${seed}: text`);
    }
  });
}

test('answer parser', () => {
  const cases = [['3.6e-3', 3.6e-3], ['3.6x10^-3', 3.6e-3], ['3.6×10^-3', 3.6e-3], ['3.6 * 10^(-3)', 3.6e-3], ['−2.5', -2.5], ['1,200', 1200], ['4.5 N/C', 4.5], ['12 m/s²', 12], ['2E5', 2e5]];
  for (const [s, v] of cases) assert.ok(Math.abs(T.parse(s) - v) < 1e-12 * Math.max(1, Math.abs(v)), `${s} → ${T.parse(s)}`);
  assert.ok(Number.isNaN(T.parse('abc')));
  assert.ok(T.close(1.02, 1)); assert.ok(!T.close(1.05, 1));
});
