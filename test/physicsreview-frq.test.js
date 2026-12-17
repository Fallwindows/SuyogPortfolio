// FRQ practice sets: every question is well formed and its rubric adds up.
import test from 'node:test'; import assert from 'node:assert/strict';
import fs from 'node:fs'; import vm from 'node:vm'; import path from 'node:path'; import { fileURLToPath } from 'node:url';

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'physicsreview', 'js');
const ctx = vm.createContext({ Math, Date, JSON, Object, Array, String, Number, console });
ctx.window = ctx;
for (const f of ['pr.js', 'learn-test-kit.js', 'frq-u1.js', 'frq-u2.js', 'frq-u3.js', 'frq-u4.js'].filter((f) => fs.existsSync(path.join(dir, f))))
  vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), ctx, { filename: f });
const FRQ = ctx.PR_FRQ || [];
const TOTAL = { MR: 10, TBR: 12, LAB: 10, QQT: 10 };

test('ids unique', () => {
  const ids = FRQ.map((f) => f.id);
  assert.equal(new Set(ids).size, ids.length);
});

for (const u of [1, 2, 3, 4]) {
  test(`unit ${u} has one of each FRQ type`, () => {
    const types = new Set(FRQ.filter((f) => f.unit === u).map((f) => f.type));
    for (const t of Object.keys(TOTAL)) assert.ok(types.has(t), `unit ${u} missing ${t}`);
  });
}

test('each FRQ is well formed', () => {
  for (const f of FRQ) {
    const tag = f.id;
    assert.ok(/^frq-u[1-4]-/.test(f.id), `${tag}: id`);
    assert.ok([1, 2, 3, 4].includes(f.unit), `${tag}: unit`);
    assert.ok(TOTAL[f.type], `${tag}: type`);
    assert.ok(f.title && f.stem, `${tag}: title/stem`);
    assert.ok(Array.isArray(f.parts) && f.parts.length >= 2, `${tag}: parts`);
    let sum = 0;
    for (const p of f.parts) {
      assert.ok(p.label && p.q && p.answer, `${tag} ${p.label}: label/q/answer`);
      assert.ok(Array.isArray(p.rubric) && p.rubric.length, `${tag} ${p.label}: rubric`);
      const ps = p.rubric.reduce((a, r) => a + r.pts, 0);
      assert.equal(ps, p.points, `${tag} ${p.label}: rubric sums to ${ps}, part says ${p.points}`);
      p.rubric.forEach((r) => assert.ok(Number.isInteger(r.pts) && r.pts > 0 && r.text, `${tag} ${p.label}: rubric line`));
      sum += p.points;
      for (const s of [p.q, p.answer, p.fig || '', ...p.rubric.map((r) => r.text)]) assert.ok(!/<script|\son\w+=/i.test(s), `${tag}: no scripts`);
      if (p.fig) assert.match(p.fig, /^\s*<svg[\s>]/, `${tag}: fig`);
    }
    if (f.fig) assert.match(f.fig, /^\s*<svg[\s>]/, `${tag}: fig`);
    assert.equal(sum, TOTAL[f.type], `${tag}: ${f.type} should total ${TOTAL[f.type]}, has ${sum}`);
  }
});
