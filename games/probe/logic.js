// Probe (#19): a hidden machine maps whole numbers 0..49 to whole numbers. Probe up to 5 inputs,
// then predict the outputs for 3 hidden inputs, and optionally name the machine's family.
// The machine is drawn from a small public grammar using ctx.srng (server secret), so the public
// puzzle (seeded by the date alone) says nothing about it.
export const meta = { id: 'probe', hidden: true, crowd: false };

export const DOMAIN_MIN = 0;
export const DOMAIN_MAX = 49;
export const MAX_PROBES = 5;
export const N_TESTS = 3;
export const PAR_FLOOR = 3;

// Fixed, public list of machine families (the rule-choice bonus picks one of these).
export const FAMILIES = [
  { id: 'linear', name: 'Straight line', desc: 'a·x + b' },
  { id: 'mod', name: 'Remainder', desc: '(a·x + b) mod m' },
  { id: 'digits', name: 'Digit sum', desc: 'a·(sum of the digits of x) + b' },
  { id: 'parity', name: 'Even / odd', desc: 'even x: x/2 + b, odd x: a·x + c' },
  { id: 'clamp', name: 'Clamped line', desc: 'a·x + b, held between a floor and a ceiling' },
];
const FAMILY_IDS = FAMILIES.map(f => f.id);

const digitSum = x => { let s = 0; for (let v = Math.abs(x); v > 0; v = Math.floor(v / 10)) s += v % 10; return s; };
const mod = (v, m) => ((v % m) + m) % m;

// Evaluate a machine { f, ...params } at x (integer arithmetic only).
export function evalMachine(fn, x) {
  switch (fn.f) {
    case 'linear': return fn.a * x + fn.b;
    case 'mod': return mod(fn.a * x + fn.b, fn.m);
    case 'digits': return fn.a * digitSum(x) + fn.b;
    case 'parity': return x % 2 === 0 ? x / 2 + fn.b : fn.a * x + fn.c;
    case 'clamp': return Math.min(fn.hi, Math.max(fn.lo, fn.a * x + fn.b));
    default: throw new Error('unknown machine');
  }
}

export function describe(fn) {
  const lin = (a, b) => `${a === 1 ? '' : a === -1 ? '-' : a}x${b === 0 ? '' : b > 0 ? ` + ${b}` : ` - ${-b}`}`;
  switch (fn.f) {
    case 'linear': return `f(x) = ${lin(fn.a, fn.b)}`;
    case 'mod': return `f(x) = (${lin(fn.a, fn.b)}) mod ${fn.m}`;
    case 'digits': return `f(x) = ${fn.a === 1 ? '' : fn.a + '·'}digitsum(x)${fn.b ? ' + ' + fn.b : ''}`;
    case 'parity': return `f(x) = x/2${fn.b ? ' + ' + fn.b : ''} if x is even, ${lin(fn.a, fn.c)} if x is odd`;
    case 'clamp': return `f(x) = ${lin(fn.a, fn.b)}, kept between ${fn.lo} and ${fn.hi}`;
    default: return '?';
  }
}

const range = (a, b) => { const r = []; for (let i = a; i <= b; i++) r.push(i); return r; };
const DOMAIN = range(DOMAIN_MIN, DOMAIN_MAX);

// Every machine the grammar can produce (the hypothesis space players reason over). Deterministic order.
let SPACE = null;
export function hypothesisSpace() {
  if (SPACE) return SPACE;
  const out = [];
  for (const a of [2, 3, 4, 5, -1, -2]) for (const b of range(-9, 12)) out.push({ f: 'linear', a, b });
  for (const m of range(4, 11)) for (const a of range(1, 6)) for (const b of range(0, 9)) if (a % m !== 0) out.push({ f: 'mod', a, b, m });
  for (const a of range(1, 4)) for (const b of range(0, 9)) out.push({ f: 'digits', a, b });
  for (const a of range(1, 3)) for (const b of range(0, 6)) for (const c of range(0, 6)) out.push({ f: 'parity', a, b, c });
  for (const a of range(1, 3)) for (const b of range(-15, 5)) for (const lo of [0, 5, 10, 15, 20]) for (const hi of [30, 40, 50, 60, 70]) out.push({ f: 'clamp', a, b, lo, hi });
  SPACE = out.map(fn => { const v = DOMAIN.map(x => evalMachine(fn, x)); return { fn, v, key: v.join(',') }; });
  return SPACE;
}

// A drawn machine must actually show its family's behaviour inside the domain.
function interesting(fn, v) {
  if (fn.f === 'mod') return v.some((y, i) => fn.a * DOMAIN[i] + fn.b >= 2 * fn.m); // wraps at least twice
  if (fn.f === 'clamp') {
    const nLo = v.filter(y => y === fn.lo).length, nHi = v.filter(y => y === fn.hi).length;
    return nLo >= 4 && nHi >= 4; // both floor and ceiling visible on several inputs
  }
  if (fn.f === 'parity') return !(fn.a === 1 && fn.c === 0) || fn.b > 0;
  return true;
}

// Greedy probe plan (knowing the truth): repeatedly probe the input that leaves the fewest distinct
// candidate behaviours consistent with all answers so far. Returns the plan once the machine's
// behaviour on the whole domain is pinned down, or null if more than MAX_PROBES would be needed.
export function probePlan(truthKey, forbidden) {
  const space = hypothesisSpace();
  const truth = space.find(h => h.key === truthKey).v;
  let alive = [...new Map(space.map(h => [h.key, h.v])).values()]; // distinct behaviours
  const plan = [];
  while (alive.length > 1) {
    if (plan.length >= MAX_PROBES) return null;
    let best = -1, bestN = Infinity;
    for (let i = 0; i < DOMAIN.length; i++) {
      if (forbidden.includes(DOMAIN[i]) || plan.includes(DOMAIN[i])) continue;
      let n = 0; for (const v of alive) if (v[i] === truth[i]) n++;
      if (n < bestN) { bestN = n; best = i; }
    }
    plan.push(DOMAIN[best]);
    alive = alive.filter(v => v[best] === truth[best]);
  }
  return plan;
}

// True if every machine in the grammar consistent with the probes also agrees on the test inputs.
export function probesDetermineTests(truthFn, probes, tests) {
  return hypothesisSpace().every(h => probes.some(x => h.v[x - DOMAIN_MIN] !== evalMachine(truthFn, x)) ||
    tests.every(x => h.v[x - DOMAIN_MIN] === evalMachine(truthFn, x)));
}

export async function generate(ctx) {
  const r = ctx.srng; // secret-seeded: nothing here is derivable from the public date seed
  const space = hypothesisSpace();
  const famOf = new Map(); // behaviour -> set of families producing it
  for (const h of space) { if (!famOf.has(h.key)) famOf.set(h.key, new Set()); famOf.get(h.key).add(h.fn.f); }
  const byFam = {}; for (const h of space) (byFam[h.fn.f] ||= []).push(h);
  const fam = r.pick(FAMILY_IDS); // family first, so each family is equally likely
  for (let attempt = 0; attempt < 500; attempt++) {
    const h = r.pick(byFam[fam]);
    const tests = r.shuffle(DOMAIN).slice(0, N_TESTS).sort((a, b) => a - b);
    if (!interesting(h.fn, h.v)) continue;
    if (famOf.get(h.key).size !== 1) continue; // family must be unambiguous for the rule bonus
    const plan = probePlan(h.key, tests);
    if (!plan) continue;
    const outputs = tests.map(x => evalMachine(h.fn, x));
    // Par: probes needed in principle (greedy, knowing the answer), floored at a humane 3.
    const par = Math.max(PAR_FLOOR, plan.length);
    return { puzzle: { min: DOMAIN_MIN, max: DOMAIN_MAX, maxProbes: MAX_PROBES, tests }, secret: { fn: h.fn, outputs, plan, par }, par };
  }
  throw new Error('probe: no machine found'); // never observed; deterministic attempt cap
}

function checkProbe(puzzle, x, seen) {
  if (!Number.isInteger(x)) return 'probe must be a whole number';
  if (x < puzzle.min || x > puzzle.max) return `probe must be between ${puzzle.min} and ${puzzle.max}`;
  if (puzzle.tests.includes(x)) return 'that is one of the hidden inputs';
  if (seen.has(x)) return 'already probed';
  seen.add(x);
  return null;
}

// actions: full ordered list of probe inputs so far. Returns the output for the last one.
export function respond(puzzle, secret, actions) {
  if (!Array.isArray(actions) || actions.length < 1) return { error: 'no probe' };
  if (actions.length > puzzle.maxProbes) return { error: `only ${puzzle.maxProbes} probes` };
  const seen = new Set();
  for (const x of actions) { const e = checkProbe(puzzle, x, seen); if (e) return { error: e }; }
  const x = actions[actions.length - 1];
  return { x, y: evalMachine(secret.fn, x), used: actions.length, left: puzzle.maxProbes - actions.length };
}

// submission: { probes:[int], predictions:[int,int,int], family: id|null }
export function scoreParts(correct, probes, par, familyRight) {
  const pred = Math.round(700 * correct / N_TESTS);
  const probeBonus = Math.round(Math.max(0, 300 - 60 * Math.max(0, probes - par)) * correct / N_TESTS);
  const rule = familyRight ? 100 : 0;
  return { pred, probeBonus, rule, total: Math.min(1000, pred + probeBonus + rule) };
}

export function validate(puzzle, secret, submission, ctx = {}) {
  if (!submission || typeof submission !== 'object') throw new Error('submission must be an object');
  const { probes, predictions, family } = submission;
  if (!Array.isArray(probes) || probes.length > puzzle.maxProbes) throw new Error('bad probes');
  const seen = new Set();
  for (const x of probes) { const e = checkProbe(puzzle, x, seen); if (e) throw new Error(e); }
  if (!Array.isArray(predictions) || predictions.length !== N_TESTS) throw new Error('need 3 predictions');
  for (const p of predictions) if (!Number.isInteger(p) || Math.abs(p) > 1e6) throw new Error('predictions must be whole numbers');
  if (family !== null && family !== undefined && !FAMILY_IDS.includes(family)) throw new Error('unknown family');
  const correct = predictions.filter((p, i) => p === secret.outputs[i]).length;
  const familyRight = family === secret.fn.f;
  const nProbes = Math.min(puzzle.maxProbes, Math.max(probes.length, ctx.actCount || 0)); // server-observed wins
  const s = scoreParts(correct, nProbes, secret.par, familyRight);
  return {
    score: s.total, tiebreak: nProbes,
    detail: { correct: `${correct}/${N_TESTS}`, probes: nProbes, family: family ? (familyRight ? 'right' : 'wrong') : 'skipped', points: `${s.pred} + ${s.probeBonus} + ${s.rule}` },
  };
}

export function reveal(puzzle, secret, submission) {
  const preds = (submission && Array.isArray(submission.predictions)) ? submission.predictions : [];
  return {
    rule: describe(secret.fn),
    family: secret.fn.f,
    familyName: FAMILIES.find(f => f.id === secret.fn.f).name,
    tests: puzzle.tests.map((x, i) => ({ x, y: secret.outputs[i], yours: preds[i] ?? null, ok: preds[i] === secret.outputs[i] })),
    plan: secret.plan,
  };
}
