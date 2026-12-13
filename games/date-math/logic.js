// Date Math (#13): make every whole number 1..50 from the digits of today's date.
// Isomorphic, pure, deterministic. Expressions are parsed into an AST (never eval) and evaluated with
// exact BigInt rationals. The generator runs a bounded (iteration-count) reachability search for par.
export const meta = { id: 'date-math', hidden: false, crowd: false };

export const MIN_T = 1, MAX_T = 50;
export const MAX_EXPR_LEN = 120;
const MAX_DEPTH = 40;
const MAX_EXP = 64;          // |exponent| cap
const MAX_BITS = 2048;       // any intermediate numerator/denominator above this many bits is rejected
const MAX_FACT = 20;         // n! only for integer 0..20
export const BONUS_THRESHOLD = 35; // fewer reachable targets than this -> add a bonus digit
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

// Operators by weekday: base set every day; Fridays add factorial (!) and square root (√).
export function opsForWeekday(wd) {
  const ops = ['+', '-', '*', '/', '^', '(', ')'];
  if (wd === 5) ops.push('!', '√');
  return ops;
}
export function dateDigits(date) { return date.replace(/-/g, '').split('').map(Number); }
export function weekdayOf(date) { const [y, m, d] = date.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)).getUTCDay(); }

/* ---------------- exact rationals (BigInt) ---------------- */
const babs = x => (x < 0n ? -x : x);
function bgcd(a, b) { a = babs(a); b = babs(b); while (b) [a, b] = [b, a % b]; return a; }
function frac(n, d = 1n) {
  if (d === 0n) throw new Error('division by zero');
  if (d < 0n) { n = -n; d = -d; }
  const g = bgcd(n, d) || 1n;
  n /= g; d /= g;
  if (bitLen(n) > MAX_BITS || bitLen(d) > MAX_BITS) throw new Error('number too large');
  return { n, d };
}
function bitLen(x) { x = babs(x); return x === 0n ? 0 : x.toString(2).length; }
function bisqrt(x) { // floor sqrt for BigInt >= 0
  if (x < 2n) return x;
  let r = BigInt(Math.floor(Math.sqrt(Number(x))));
  while (r * r > x) r--;
  while ((r + 1n) * (r + 1n) <= x) r++;
  return r;
}
function fpow(a, e) {
  if (e.d !== 1n) throw new Error('exponent must be a whole number');
  const k = e.n;
  if (babs(k) > BigInt(MAX_EXP)) throw new Error('exponent too large');
  if (a.n === 0n) { if (k === 0n) throw new Error('0^0 is undefined'); if (k < 0n) throw new Error('division by zero'); return frac(0n); }
  const kk = Number(babs(k));
  if (Math.max(bitLen(a.n), bitLen(a.d)) * kk > MAX_BITS + 64) throw new Error('number too large');
  const n = a.n ** BigInt(kk), d = a.d ** BigInt(kk);
  return k < 0n ? frac(d, n) : frac(n, d);
}

/* ---------------- tokenizer + recursive-descent parser ---------------- */
// Grammar:  expr := term (('+'|'-') term)*      term := power (('*'|'/') power)*
//           power := unary ('^' power)?  (right-assoc)      unary := '√' unary | postfix
//           postfix := primary '!'*      primary := NUMBER | '(' expr ')'
// NUMBER is a run of adjacent digits (concatenation), no leading zero unless it is the single digit 0.
const ALIAS = { '×': '*', 'x': '*', 'X': '*', '·': '*', '÷': '/', '−': '-', '–': '-', '**': '^' };
function tokenize(s) {
  if (typeof s !== 'string') throw new Error('expression must be a string');
  if (s.length > MAX_EXPR_LEN) throw new Error('expression too long');
  const out = [];
  let i = 0;
  while (i < s.length) {
    const c = s[i];
    if (c === ' ' || c === '\t') { i++; continue; }
    if (c >= '0' && c <= '9') {
      let j = i; while (j < s.length && s[j] >= '0' && s[j] <= '9') j++;
      const lit = s.slice(i, j);
      if (lit.length > 1 && lit[0] === '0') throw new Error('no leading zeros in a number');
      out.push({ t: 'num', s: lit }); i = j; continue;
    }
    if (s.startsWith('**', i)) { out.push({ t: '^' }); i += 2; continue; }
    if (s.startsWith('sqrt', i)) { out.push({ t: '√' }); i += 4; continue; }
    const a = ALIAS[c] || c;
    if ('+-*/^()!√'.includes(a)) { out.push({ t: a }); i++; continue; }
    throw new Error(`unexpected character "${c}"`);
  }
  return out;
}
export function parse(s, allowed = opsForWeekday(0)) {
  const toks = tokenize(s);
  const ok = new Set(allowed);
  let p = 0;
  const peek = () => toks[p] && toks[p].t;
  const need = (t) => { if (!ok.has(t)) throw new Error(`operator ${t} is not allowed today`); };
  function expr(dep) {
    if (dep > MAX_DEPTH) throw new Error('too deeply nested');
    let l = term(dep);
    while (peek() === '+' || peek() === '-') { const op = toks[p++].t; need(op); l = { t: 'bin', op, l, r: term(dep) }; }
    return l;
  }
  function term(dep) {
    let l = power(dep);
    while (peek() === '*' || peek() === '/') { const op = toks[p++].t; need(op); l = { t: 'bin', op, l, r: power(dep) }; }
    return l;
  }
  function power(dep) {
    const b = unary(dep);
    if (peek() === '^') { p++; need('^'); return { t: 'bin', op: '^', l: b, r: power(dep + 1) }; }
    return b;
  }
  function unary(dep) {
    if (dep > MAX_DEPTH) throw new Error('too deeply nested');
    if (peek() === '√') { p++; need('√'); return { t: 'sqrt', a: unary(dep + 1) }; }
    let a = primary(dep);
    while (peek() === '!') { p++; need('!'); a = { t: 'fact', a }; }
    return a;
  }
  function primary(dep) {
    const k = toks[p];
    if (!k) throw new Error('expression ends too early');
    if (k.t === 'num') { p++; return { t: 'num', s: k.s }; }
    if (k.t === '(') {
      p++; need('(');
      const e = expr(dep + 1);
      if (peek() !== ')') throw new Error('missing )');
      p++; return e;
    }
    throw new Error(k.t === '-' ? 'no negative signs: use subtraction between numbers' : `unexpected "${k.t}"`);
  }
  if (!toks.length) throw new Error('empty expression');
  const ast = expr(0);
  if (p !== toks.length) throw new Error(`unexpected "${toks[p].t === 'num' ? toks[p].s : toks[p].t}"`);
  return ast;
}
export function evaluate(ast) {
  switch (ast.t) {
    case 'num': return frac(BigInt(ast.s));
    case 'fact': {
      const a = evaluate(ast.a);
      if (a.d !== 1n || a.n < 0n || a.n > BigInt(MAX_FACT)) throw new Error(`! needs a whole number 0..${MAX_FACT}`);
      let r = 1n; for (let i = 2n; i <= a.n; i++) r *= i; return frac(r);
    }
    case 'sqrt': {
      const a = evaluate(ast.a);
      if (a.n < 0n) throw new Error('√ of a negative number');
      const rn = bisqrt(a.n), rd = bisqrt(a.d);
      if (rn * rn !== a.n || rd * rd !== a.d) throw new Error('√ must come out exact');
      return frac(rn, rd);
    }
    case 'bin': {
      const a = evaluate(ast.l), b = evaluate(ast.r);
      switch (ast.op) {
        case '+': return frac(a.n * b.d + b.n * a.d, a.d * b.d);
        case '-': return frac(a.n * b.d - b.n * a.d, a.d * b.d);
        case '*': return frac(a.n * b.n, a.d * b.d);
        case '/': if (b.n === 0n) throw new Error('division by zero'); return frac(a.n * b.d, a.d * b.n);
        case '^': return fpow(a, b);
      }
    }
  }
  throw new Error('bad expression');
}
export function digitsUsed(ast, out = []) {
  if (ast.t === 'num') { for (const c of ast.s) out.push(+c); }
  else if (ast.t === 'bin') { digitsUsed(ast.l, out); digitsUsed(ast.r, out); }
  else digitsUsed(ast.a, out);
  return out;
}
export const pool = puzzle => puzzle.digits.concat(puzzle.bonus || []);
// Parse + digit check + evaluate. Throws with a readable message on any problem.
export function check(puzzle, s) {
  const ast = parse(s, puzzle.ops);
  const used = digitsUsed(ast);
  const left = new Array(10).fill(0);
  for (const d of pool(puzzle)) left[d]++;
  for (const d of used) if (--left[d] < 0) throw new Error(`digit ${d} used too many times`);
  const v = evaluate(ast);
  return { value: v, digits: used.length, integer: v.d === 1n ? Number(v.n) : null };
}
export const fracText = v => (v.d === 1n ? v.n.toString() : `${v.n}/${v.d}`);

/* ---------------- bounded reachability search (small-int rationals) ---------------- */
// Values are exact rationals n/d with |n| <= LIM_N, 1 <= d <= LIM_D (so all products stay < 2^53).
// Each sub-multiset of the digit pool gets a value set (capped), built from literals (concatenation)
// and binary combinations of complementary sub-multisets. Bounded by a pair-count budget (deterministic).
const LIM_N = 200000, LIM_D = 1000, MAXSET = 2500, BUDGET = 6_000_000, MAX_LIT = 4;
const P_ADD = 1, P_MUL = 2, P_POW = 3, P_UN = 4, P_FACT = 5, P_ATOM = 6;
function ngcd(a, b) { a = Math.abs(a); b = Math.abs(b); while (b) { const t = a % b; a = b; b = t; } return a; }
const wrap = (x, need) => (x.p < need ? '(' + x.e + ')' : x.e);

export function solveDigits(digits, ops, minT = MIN_T, maxT = MAX_T) {
  const fri = ops.includes('!');
  const cnt = new Array(10).fill(0); for (const d of digits) cnt[d]++;
  const ds = [], cs = [], rad = [];
  let N = 1;
  for (let d = 0; d < 10; d++) if (cnt[d]) { ds.push(d); cs.push(cnt[d]); rad.push(N); N *= cnt[d] + 1; }
  const vec = idx => cs.map((c, i) => Math.floor(idx / rad[i]) % (c + 1));
  const subsets = [];
  for (let i = 1; i < N; i++) { const v = vec(i); subsets.push({ i, v, k: v.reduce((a, b) => a + b, 0) }); }
  subsets.sort((a, b) => a.k - b.k || a.i - b.i);
  const sets = new Array(N);
  const found = new Map(); // target -> {e, k}
  let budget = BUDGET;

  for (const S of subsets) {
    const M = new Map();
    const add = (n, d, e, p) => {
      if (d < 0) { n = -n; d = -d; }
      const g = ngcd(n, d) || 1; n /= g; d /= g;
      if (Math.abs(n) > LIM_N || d > LIM_D) return;
      if (d === 1 && n >= minT && n <= maxT && !found.has(n)) found.set(n, { e: typeof e === 'function' ? e() : e, k: S.k });
      const key = n * 2048 + d;
      if (M.size >= MAXSET || M.has(key)) return;
      M.set(key, { n, d, e: typeof e === 'function' ? e() : e, p });
    };
    // literals: distinct permutations of the multiset, no leading zero
    if (S.k <= MAX_LIT) {
      const c = S.v.slice();
      const rec = (s, left) => {
        if (!left) { add(+s, 1, s, P_ATOM); return; }
        for (let j = 0; j < ds.length; j++) if (c[j] && !(s === '' && ds[j] === 0 && left > 1)) { c[j]--; rec(s + ds[j], left - 1); c[j]++; }
      };
      rec('', S.k);
    }
    // binary combinations over complementary splits A + B = S
    if (S.k > 1) {
      const sub = cs.map(() => 0);
      const splits = [];
      const recS = (j, idx) => {
        if (j === ds.length) { if (idx !== 0 && idx !== S.i) splits.push(idx); return; }
        for (let a = 0; a <= S.v[j]; a++) recS(j + 1, idx + a * rad[j]);
      };
      recS(0, 0);
      for (const ia of splits) {
        const ib = S.i - ia;
        const A = sets[ia], B = sets[ib];
        if (!A || !B || !A.size || !B.size) continue;
        const comm = ia <= ib;
        budget -= A.size * B.size;
        if (budget < 0) break;
        for (const a of A.values()) for (const b of B.values()) {
          if (comm) {
            add(a.n * b.d + b.n * a.d, a.d * b.d, () => wrap(a, P_ADD) + '+' + wrap(b, P_ADD), P_ADD);
            add(a.n * b.n, a.d * b.d, () => wrap(a, P_MUL) + '*' + wrap(b, P_MUL), P_MUL);
          }
          add(a.n * b.d - b.n * a.d, a.d * b.d, () => wrap(a, P_ADD) + '-' + wrap(b, P_MUL), P_ADD);
          if (b.n !== 0) add(a.n * b.d, a.d * b.n, () => wrap(a, P_MUL) + '/' + wrap(b, P_UN), P_MUL);
          if (b.d === 1 && Math.abs(b.n) <= 24 && !(a.n === 0 && b.n <= 0)) {
            const k = Math.abs(b.n);
            const pn = Math.pow(a.n, k), pd = Math.pow(a.d, k);
            if (Math.abs(pn) <= LIM_N && pd <= LIM_N) {
              const e = () => wrap(a, P_UN) + '^' + wrap(b, P_POW);
              if (b.n >= 0) add(pn, pd, e, P_POW); else if (pn !== 0) add(pd, pn, e, P_POW);
            }
          }
        }
      }
    }
    // Friday unary operators: one closure pass of ! and √
    if (fri) {
      for (const x of [...M.values()]) {
        if (x.d === 1 && x.n >= 3 && x.n <= 9) { let f = 1; for (let i = 2; i <= x.n; i++) f *= i; add(f, 1, () => wrap(x, P_ATOM) + '!', P_FACT); }
        if (x.n > 0) {
          const rn = Math.round(Math.sqrt(x.n)), rd = Math.round(Math.sqrt(x.d));
          if (rn * rn === x.n && rd * rd === x.d && !(rn === x.n && rd === x.d)) add(rn, rd, () => '√' + wrap(x, P_UN), P_UN);
        }
      }
    }
    sets[S.i] = M;
    if (found.size === maxT - minT + 1 || budget < 0) break;
  }
  const solutions = {};
  for (let t = minT; t <= maxT; t++) if (found.has(t)) solutions[t] = found.get(t).e;
  return { reachable: found.size, solutions };
}

/* ---------------- contract ---------------- */
export function buildFromDigits(digits, weekday, rng) {
  const ops = opsForWeekday(weekday);
  const bonus = [];
  let res = solveDigits(digits, ops);
  // Rule-bending bonus digit: if the date is too stingy, deterministically add digits (max 3).
  const order = rng.shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]);
  let oi = 0;
  while (res.reachable < BONUS_THRESHOLD && bonus.length < 3) {
    bonus.push(order[oi++]);
    res = solveDigits(digits.concat(bonus), ops);
  }
  const puzzle = { digits, bonus, ops, min: MIN_T, max: MAX_T, weekday: WEEKDAYS[weekday] };
  return { puzzle, secret: { solutions: res.solutions }, par: res.reachable };
}
export async function generate(ctx) {
  return buildFromDigits(dateDigits(ctx.date), weekdayOf(ctx.date), ctx.rng);
}
function cleanSubmission(puzzle, submission) {
  if (!submission || typeof submission !== 'object' || Array.isArray(submission)) throw new Error('submission must be an object');
  const sol = submission.solutions;
  if (!sol || typeof sol !== 'object' || Array.isArray(sol)) throw new Error('solutions must be an object');
  const keys = Object.keys(sol);
  if (keys.length > puzzle.max - puzzle.min + 1) throw new Error('too many solutions');
  const out = [];
  for (const k of keys) {
    if (!/^[1-9]\d{0,2}$/.test(k)) throw new Error('bad target ' + k);
    const t = +k;
    if (t < puzzle.min || t > puzzle.max) throw new Error('target out of range ' + k);
    const r = check(puzzle, sol[k]);
    if (r.integer !== t) throw new Error(`expression for ${t} equals ${fracText(r.value)}`);
    out.push({ t, digits: r.digits });
  }
  return out;
}
export function validate(puzzle, secret, submission) {
  const ok = cleanSubmission(puzzle, submission);
  const par = Math.max(1, Object.keys(secret && secret.solutions || {}).length);
  const solved = ok.length;
  const digits = ok.reduce((a, x) => a + x.digits, 0);
  const score = Math.min(1000, Math.round(1000 * solved / par));
  return { score, tiebreak: digits, detail: { solved, reachable: par, digitsUsed: digits } };
}
export function reveal(puzzle, secret, submission) {
  const mine = new Set();
  try { for (const x of cleanSubmission(puzzle, submission)) mine.add(x.t); } catch { /* reveal everything */ }
  const missed = {};
  for (const [t, e] of Object.entries(secret.solutions)) if (!mine.has(+t)) missed[t] = e;
  return { missed };
}
