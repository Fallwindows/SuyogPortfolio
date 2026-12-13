// Rewrite (#17): a tiny string-rewriting machine. Find the shortest input that the machine turns into today's output.
// Machine semantics (shared by server validation and the browser trial runs):
//   repeat: take the FIRST rule in priority order whose left side occurs anywhere in the string,
//           replace its LEFTMOST occurrence; stop when no rule applies (the string is then the output).
//   A run that needs more than STEP_CAP rewrites, or grows past LEN_CAP letters, halts with no output.
export const meta = { id: 'rewrite', hidden: false, crowd: false };

export const STEP_CAP = 64;      // max rewrites per run
export const LEN_CAP = 40;       // max working-string length during a run
export const MAX_INPUT = 24;     // max submitted input length
const CHECK_LEN = 7;             // every input up to this length must halt within the caps (else the rule set is rejected)
const ALPHA = 'ABC';

// Run the machine. Returns { ok, out, steps, trace:[{s, rule, at}], reason }.
export function run(rules, input, wantTrace = false) {
  let s = input; let steps = 0; const trace = wantTrace ? [{ s, rule: -1, at: -1 }] : null;
  for (;;) {
    let applied = false;
    for (let r = 0; r < rules.length; r++) {
      const at = s.indexOf(rules[r].from);
      if (at < 0) continue;
      s = s.slice(0, at) + rules[r].to + s.slice(at + rules[r].from.length);
      steps++; applied = true;
      if (trace) trace.push({ s, rule: r, at });
      break;
    }
    if (!applied) return { ok: true, out: s, steps, trace };
    if (steps >= STEP_CAP) return { ok: false, out: null, steps, trace, reason: 'step cap' };
    if (s.length > LEN_CAP) return { ok: false, out: null, steps, trace, reason: 'length cap' };
  }
}

function* allStrings(alpha, len) {
  const idx = new Array(len).fill(0);
  for (;;) {
    yield idx.map(i => alpha[i]).join('');
    let k = len - 1;
    while (k >= 0 && ++idx[k] === alpha.length) { idx[k] = 0; k--; }
    if (k < 0) return;
  }
}

// Map every input of length 1..maxLen (shortest first, then alphabetical) to its output.
// Returns null if any of them exceeds the caps (rule set rejected). Otherwise the first preimage found for each
// output is a shortest one (breadth-first over input length).
export function preimages(rules, alpha, maxLen) {
  const best = new Map(); // out -> shortest input
  for (let L = 1; L <= maxLen; L++) {
    for (const s of allStrings(alpha, L)) {
      const r = run(rules, s);
      if (!r.ok) return null;
      if (r.out.length && !best.has(r.out)) best.set(r.out, s);
    }
  }
  return best;
}

// Which rules ever fire on inputs up to maxLen (a rule that never fires is dead weight).
function liveRules(rules, alpha, maxLen) {
  const live = new Array(rules.length).fill(false);
  for (let L = 1; L <= maxLen; L++) for (const s of allStrings(alpha, L)) {
    const t = run(rules, s, true).trace; for (const x of t) if (x.rule >= 0) live[x.rule] = true;
  }
  return live.every(Boolean);
}

function randWord(rng, alpha, a, b) { let w = ''; const n = rng.int(a, b); for (let i = 0; i < n; i++) w += rng.pick(alpha); return w; }

function makeRules(rng, alpha) {
  const n = rng.int(3, 4); const rules = []; const seen = new Set();
  // At least one expanding rule (so short inputs can make long outputs) and one shrinking or reordering rule.
  const kinds = rng.shuffle(['grow', 'shrink', rng.pick(['swap', 'grow', 'shrink']), 'swap']).slice(0, n);
  if (!kinds.includes('grow')) kinds[0] = 'grow';
  for (const k of kinds) {
    for (let tries = 0; tries < 20; tries++) {
      let from, to;
      if (k === 'grow') { from = randWord(rng, alpha, 1, 1); to = randWord(rng, alpha, 2, 3); }
      else if (k === 'shrink') { from = randWord(rng, alpha, 2, 2); to = randWord(rng, alpha, 0, 1); }
      else { from = randWord(rng, alpha, 2, 2); to = from[1] + from[0]; }
      if (from === to || seen.has(from) || to.includes(from)) continue;
      seen.add(from); rules.push({ from, to }); break;
    }
  }
  return rules;
}

export async function generate(ctx) {
  const { rng } = ctx;
  for (let attempt = 0; attempt < 400; attempt++) {
    const alpha = ALPHA.slice(0, rng.chance(0.5) ? 2 : 3);
    const rules = makeRules(rng, alpha);
    if (rules.length < 3) continue;
    const pre = preimages(rules, alpha, CHECK_LEN);
    if (!pre) continue; // some short input loops or explodes: reject the rule set
    // Candidate targets: outputs at least 2 letters longer than their shortest input, length 5..12.
    if (!liveRules(rules, alpha, 4)) continue;
    const distinct = w => new Set(w).size;
    const cands = [];
    for (const [out, inp] of pre) {
      if (out.length < 5 || out.length > 12 || inp.length < 3 || out.length - inp.length < 2) continue;
      if (distinct(out) < 2 || distinct(inp) < 2) continue;
      const used = new Set(run(rules, inp, true).trace.map(x => x.rule).filter(r => r >= 0));
      if (used.size < 2) continue;
      cands.push([out, inp]);
    }
    if (cands.length < 3) continue;
    cands.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
    const [target, solution] = rng.pick(cands);
    return {
      puzzle: { alphabet: alpha, rules, target, stepCap: STEP_CAP, lenCap: LEN_CAP, maxInput: MAX_INPUT },
      secret: { solution },
      par: solution.length,
    };
  }
  throw new Error('rewrite: no puzzle found');
}

function check(puzzle, submission) {
  if (!submission || typeof submission !== 'object') throw new Error('submission must be an object');
  const input = submission.input;
  if (typeof input !== 'string' || input.length < 1 || input.length > MAX_INPUT) throw new Error('input must be 1..' + MAX_INPUT + ' letters');
  for (const ch of input) if (!puzzle.alphabet.includes(ch)) throw new Error('input uses a letter outside the alphabet');
  const runs = submission.runs === undefined ? 0 : submission.runs;
  if (!Number.isInteger(runs) || runs < 0 || runs > 100000) throw new Error('bad runs');
  return { input, runs };
}

export function validate(puzzle, secret, submission) {
  const { input, runs } = check(puzzle, submission);
  const r = run(puzzle.rules, input);
  const hit = r.ok && r.out === puzzle.target;
  const par = secret.solution.length;
  const score = hit ? Math.min(1000, Math.round(1000 * par / input.length)) : 0;
  return { score, tiebreak: runs, detail: { length: input.length, output: r.ok ? r.out || '(empty)' : 'halted', matched: hit ? 'yes' : 'no', runs } };
}

export function reveal(puzzle, secret) { return { solution: secret.solution }; }
