// Ripple: place up to 3 wave sources so bright targets ripple strongly and quiet targets stay calm.
// Exactness: everything that feeds the score is integer arithmetic. The cos/sin table is built with only
// IEEE +,*,/ (bit-identical in every engine) and rounded to integers; distances use an integer sqrt.
// The browser imports this same file, so the live readout and the server score agree exactly.
import { mulberry32 } from '../core/prng.js';

export const meta = { id: 'ripple', hidden: false, crowd: false };

export const N = 1440;            // phase bins per wave cycle (0.25 degree)
export const STEP = 60;           // one player phase step = 15 degrees = 60 bins
export const PHASES = 24;         // 24 x 15 degrees
export const SCALE = 4096;        // fixed-point scale of the cos/sin table

// Deterministic table: Taylor series on [0, pi/2] with fixed operation order, then exact symmetries.
function taylorCos(a) {
  let term = 1, sum = 1; const a2 = a * a;
  for (let k = 1; k <= 14; k++) { term = -term * a2 / ((2 * k - 1) * (2 * k)); sum += term; }
  return sum;
}
const Q = N / 4;
const quarter = [];
for (let i = 0; i <= Q; i++) quarter.push(Math.round(taylorCos((Math.PI / 2) * (i / Q)) * SCALE));
export const COS = new Int32Array(N), SIN = new Int32Array(N);
for (let i = 0; i < N; i++) {
  const q = Math.floor(i / Q), r = i % Q;
  COS[i] = q === 0 ? quarter[r] : q === 1 ? -quarter[Q - r] : q === 2 ? -quarter[r] : quarter[Q - r];
}
for (let i = 0; i < N; i++) SIN[i] = COS[(i - Q + N) % N];

export function isqrt(n) {
  let s = Math.floor(Math.sqrt(n));
  while (s * s > n) s--;
  while ((s + 1) * (s + 1) <= n) s++;
  return s;
}
// Phase (in bins) picked up travelling distance sqrt(d2) grid units with wavelength lam: floor(r * N / lam).
export const travel = (d2, lam) => Math.floor(isqrt(d2 * N * N) / lam) % N;

// Integer amplitude (0 .. n*SCALE) at grid point (x,y) for a list of sources {x,y,p}.
export function ampAt(puzzle, srcs, x, y) {
  let c = 0, s = 0;
  for (const q of srcs) {
    const dx = x - q.x, dy = y - q.y;
    const k = (travel(dx * dx + dy * dy, puzzle.lambda) + q.p * STEP) % N;
    c += COS[k]; s += SIN[k];
  }
  return isqrt(c * c + s * s);
}
// Normalised amplitude in thousandths (0..1000), integer.
export const milli = (amp, n) => n ? Math.floor(amp * 1000 / (n * SCALE)) : 0;

export function allSources(puzzle, sub) { return puzzle.fixed ? [puzzle.fixed, ...sub] : sub.slice(); }

// Objective numerator: SB*nq - SQ*nb with per-target milli amplitudes. Objective = num / (nb*nq*1000).
export function evaluate(puzzle, srcs) {
  const n = srcs.length;
  const bright = puzzle.bright.map(([x, y]) => milli(ampAt(puzzle, srcs, x, y), n));
  const quiet = puzzle.quiet.map(([x, y]) => milli(ampAt(puzzle, srcs, x, y), n));
  const sb = bright.reduce((a, b) => a + b, 0), sq = quiet.reduce((a, b) => a + b, 0);
  const num = sb * puzzle.quiet.length - sq * puzzle.bright.length;
  return { bright, quiet, num, objective: num / (puzzle.bright.length * puzzle.quiet.length * 1000) };
}
export const fmtObj = v => (Math.round(v * 1000) / 1000).toFixed(3);

function checkSub(puzzle, submission) {
  if (!submission || typeof submission !== 'object' || !Array.isArray(submission.sources)) throw new Error('sources missing');
  const list = submission.sources;
  const maxPlayer = puzzle.maxSources - (puzzle.fixed ? 1 : 0);
  if (list.length < 1 || list.length > maxPlayer) throw new Error(`place 1 to ${maxPlayer} sources`);
  const seen = new Set(puzzle.fixed ? [puzzle.fixed.x + ',' + puzzle.fixed.y] : []);
  const out = [];
  for (const s of list) {
    if (!s || typeof s !== 'object') throw new Error('bad source');
    const { x, y, p } = s;
    for (const v of [x, y, p]) if (!Number.isInteger(v)) throw new Error('non-integer source');
    if (x < 0 || y < 0 || x > puzzle.G || y > puzzle.G) throw new Error('source off the pond');
    if (p < 0 || p >= PHASES) throw new Error('bad phase');
    const key = x + ',' + y; if (seen.has(key)) throw new Error('two sources on one spot');
    seen.add(key); out.push({ x, y, p });
  }
  return out;
}

export function validate(puzzle, secret, submission) {
  const sub = checkSub(puzzle, submission);
  const ev = evaluate(puzzle, allSources(puzzle, sub));
  const parNum = secret.parNum;
  const score = ev.num <= 0 ? 0 : Math.min(1000, Math.floor(1000 * ev.num / parNum));
  return { score, tiebreak: sub.length, detail: { objective: fmtObj(ev.objective), sources: sub.length } };
}
export function reveal(puzzle, secret) { return { sources: secret.best, objective: fmtObj(secret.parNum / (puzzle.bright.length * puzzle.quiet.length * 1000)) }; }

// ---------- generation + par search ----------
function pickTargets(rng, G, nb, nq) {
  const pts = [];
  const far = (x, y) => pts.every(([a, b]) => Math.max(Math.abs(a - x), Math.abs(b - y)) >= 2);
  let guard = 0;
  while (pts.length < nb + nq && guard++ < 2000) {
    const x = rng.int(1, G - 1), y = rng.int(1, G - 1);
    if (far(x, y)) pts.push([x, y]);
  }
  return { bright: pts.slice(0, nb), quiet: pts.slice(nb) };
}

// Coordinate descent over (cell, phase) per source with a fixed number of sweeps and seeded restarts.
export function searchPar(puzzle, seed) {
  const { G, lambda } = puzzle, W = G + 1, cells = W * W;
  const targets = [...puzzle.bright, ...puzzle.quiet], nb = puzzle.bright.length, nq = puzzle.quiet.length, T = targets.length;
  const ph = new Int32Array(T * cells);
  for (let t = 0; t < T; t++) for (let c = 0; c < cells; c++) {
    const dx = targets[t][0] - c % W, dy = targets[t][1] - Math.floor(c / W);
    ph[t * cells + c] = travel(dx * dx + dy * dy, lambda);
  }
  const fixed = puzzle.fixed ? { c: puzzle.fixed.y * W + puzzle.fixed.x, p: puzzle.fixed.p } : null;
  const rnd = mulberry32(seed);
  const baseC = new Int32Array(T), baseS = new Int32Array(T);
  let bestNum = -Infinity, best = null;
  const maxPlayer = puzzle.maxSources - (fixed ? 1 : 0);
  for (let k = 1; k <= maxPlayer; k++) {
    const n = k + (fixed ? 1 : 0);
    if (n < 2) continue; // a lone source is flat everywhere
    const restarts = k === 1 ? 1 : 8;
    for (let r = 0; r < restarts; r++) {
      const src = [];
      while (src.length < k) {
        const c = Math.floor(rnd() * cells);
        if ((fixed && c === fixed.c) || src.some(s => s.c === c)) continue;
        src.push({ c, p: Math.floor(rnd() * PHASES) });
      }
      let cur = -Infinity;
      for (let sweep = 0; sweep < 8; sweep++) {
        let improved = false;
        for (let i = 0; i < k; i++) {
          for (let t = 0; t < T; t++) {
            let c = 0, s = 0;
            const all = fixed ? [fixed, ...src] : src;
            for (const q of all) { if (q === src[i]) continue; const b = (ph[t * cells + q.c] + q.p * STEP) % N; c += COS[b]; s += SIN[b]; }
            baseC[t] = c; baseS[t] = s;
          }
          let bi = src[i];
          const pEnd = (!fixed && i === 0) ? 1 : PHASES; // a common phase shift changes nothing, so pin source 1
          for (let cell = 0; cell < cells; cell++) {
            if ((fixed && cell === fixed.c) || src.some((s, j) => j !== i && s.c === cell)) continue;
            for (let p = 0; p < pEnd; p++) {
              let sb = 0, sq = 0;
              for (let t = 0; t < T; t++) {
                const b = (ph[t * cells + cell] + p * STEP) % N;
                const c = baseC[t] + COS[b], s = baseS[t] + SIN[b];
                const m = milli(isqrt(c * c + s * s), n);
                if (t < nb) sb += m; else sq += m;
              }
              const num = sb * nq - sq * nb;
              if (num > cur) { cur = num; bi = { c: cell, p }; improved = true; }
            }
          }
          src[i] = bi;
        }
        if (!improved) break;
      }
      if (cur > bestNum) { bestNum = cur; best = src.map(s => ({ x: s.c % W, y: Math.floor(s.c / W), p: s.p })); }
    }
  }
  return { parNum: bestNum, best };
}

export async function generate(ctx) {
  const { rng } = ctx;
  const G = 14;
  const lambda = rng.pick([3, 4, 4, 5]);
  const nb = rng.int(3, 4), nq = rng.int(2, 4);
  const { bright, quiet } = pickTargets(rng, G, nb, nq);
  let fixed = null;
  if (rng.chance(0.25)) {
    const taken = new Set([...bright, ...quiet].map(([x, y]) => x + ',' + y));
    do { fixed = { x: rng.int(0, G), y: rng.int(0, G), p: 0 }; } while (taken.has(fixed.x + ',' + fixed.y));
  }
  const puzzle = { G, lambda, bright, quiet, maxSources: 3, fixed };
  const seed = rng.int(1, 2 ** 31 - 1);
  const { parNum, best } = searchPar(puzzle, seed);
  // Re-score the par layout with the public scorer so par and validate can never disagree.
  const check = evaluate(puzzle, allSources(puzzle, best));
  if (check.num !== parNum) throw new Error('par mismatch');
  const secret = { parNum, best };
  const par = { objective: fmtObj(check.objective), sources: best.length };
  return { puzzle, secret, par };
}
