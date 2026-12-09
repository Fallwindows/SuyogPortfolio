// Problem source for the DECA duel. Same interface the shared duel engine expects
// (PRProblems.generate / check). Every question in the bank (DH.bank) becomes one
// multiple-choice generator; the choice order is shuffled from the shared seed, so both
// players see the same question with the same choice order.
window.PRProblems = (function () {
  'use strict';
  const gens = [];
  const esc = (s) => PR.esc(s);

  (window.DH && DH.bank ? DH.bank : []).forEach((q) => {
    const area = (window.DECA_AREAS || {})[q.t] || { unit: 2, lesson: null };
    gens.push({
      id: q.id,
      unit: area.unit,
      topic: q.t,
      lesson: area.lesson,
      make(rng) {
        const order = rng.shuffle(q.c.map((_, i) => i));
        return {
          type: 'mc',
          prompt: esc(q.q),
          choices: order.map((i) => esc(q.c[i])),
          correct: order.indexOf(q.a),
          steps: [esc(q.e), `<b>Answer: ${esc(q.c[q.a])}</b>`],
        };
      },
    });
  });

  function seedNum(seed) {
    if (typeof seed === 'number' && isFinite(seed)) return seed >>> 0;
    const s = String(seed);
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
    return h >>> 0;
  }
  function mix(a, b) {
    let h = (Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) + Math.imul(b + 1, 0xc2b2ae35)) >>> 0;
    h ^= h >>> 16; h = Math.imul(h, 0x7feb352d); h ^= h >>> 15; h = Math.imul(h, 0x846ca68b); h ^= h >>> 16;
    return h >>> 0;
  }
  // Shuffled bag over the selected units: no question repeats until the pool runs out.
  function generate(seed, count, units) {
    const s = seedNum(seed);
    const us = Array.isArray(units) && units.length ? units.map(Number) : Object.keys(PR.UNITS).map(Number);
    let pool = gens.filter((g) => us.includes(g.unit));
    if (!pool.length) pool = gens;
    const master = PR.rng(mix(s, 0x5eed));
    const out = [];
    let bag = [];
    for (let i = 0; i < count; i++) {
      if (!bag.length) bag = master.shuffle(pool);
      const g = bag.shift();
      out.push(Object.assign({ id: `${g.id}-${seed}-${i}`, unit: g.unit, topic: g.topic, lesson: g.lesson }, g.make(PR.rng(mix(s, i)))));
    }
    return out;
  }
  function check(problem, response) {
    return !!problem && response !== '' && response !== null && Number(response) === problem.correct;
  }
  return { generators: gens, generate, check };
})();
