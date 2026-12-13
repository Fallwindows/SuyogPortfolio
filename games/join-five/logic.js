// Join Five: each move adds one dot and draws a straight line through five dots in a row
// (horizontal, vertical or diagonal) that includes the new dot. Rule 'T' (touching): a line may not
// reuse a unit segment of another line in the same direction, but may share an end dot. Rule 'D'
// (disjoint): parallel lines may not share any dot. Lines in different directions may always cross.
// Par: nested Monte Carlo search (level 1, plus restarts) with a fixed rollout budget (deterministic).
import { mulberry32 } from '../core/prng.js';

export const meta = { id: 'join-five', hidden: false, crowd: false };

export const DIRS = [[1, 0], [0, 1], [1, 1], [1, -1]]; // E, S, SE, NE
export const LEN = 5;
export const MAX_MOVES = 1000;
const STEP_BUDGET = 300000; // total simulated moves across all searches (iteration cap)

// ---------- shared rules (used by ui.js, validate, and the solver) ----------
// State: { size, rule, dots: Uint8Array, seg: [Uint8Array x4], pt: [Uint8Array x4], lines: [] }
export function initState(puzzle) {
  const { size, rule, dots } = puzzle;
  const N = size * size;
  const st = { size, rule, dots: new Uint8Array(N), seg: DIRS.map(() => new Uint8Array(N)), pt: DIRS.map(() => new Uint8Array(N)), lines: [] };
  for (const [x, y] of dots) st.dots[y * size + x] = 1;
  return st;
}
export function cloneState(s) {
  return { size: s.size, rule: s.rule, dots: s.dots.slice(), seg: s.seg.map(a => a.slice()), pt: s.pt.map(a => a.slice()), lines: s.lines.slice() };
}
// Line (sx, sy, d) is a legal move if all 5 points are on the board, exactly one is empty, and the
// line overlaps no parallel line under the day's rule. Returns the empty point index or -1.
export function lineEmpty(s, sx, sy, d) {
  const { size } = s; const [dx, dy] = DIRS[d];
  const ex = sx + dx * (LEN - 1), ey = sy + dy * (LEN - 1);
  if (sx < 0 || sy < 0 || sx >= size || sy >= size || ex < 0 || ey < 0 || ex >= size || ey >= size) return -1;
  const segA = s.seg[d], ptA = s.pt[d], D = s.rule === 'D';
  let empty = -1;
  for (let i = 0; i < LEN; i++) {
    const p = (sy + dy * i) * size + sx + dx * i;
    if (!s.dots[p]) { if (empty >= 0) return -1; empty = p; }
    if (D ? ptA[p] : (i < LEN - 1 && segA[p])) return -1;
  }
  return empty;
}
// Apply move [x, y, d, o]: new dot (x,y) at position o (0..4) along a line in direction d. Mutates s. Throws if illegal.
export function applyMove(s, mv) {
  if (!Array.isArray(mv) || mv.length !== 4 || !mv.every(Number.isInteger)) throw new Error('bad move shape');
  const [x, y, d, o] = mv;
  if (d < 0 || d > 3 || o < 0 || o >= LEN) throw new Error('bad direction/offset');
  if (x < 0 || y < 0 || x >= s.size || y >= s.size) throw new Error('off board');
  const [dx, dy] = DIRS[d];
  const sx = x - dx * o, sy = y - dy * o;
  const e = lineEmpty(s, sx, sy, d);
  if (e !== y * s.size + x) throw new Error(`illegal line at ${x},${y}`);
  playLine(s, sx, sy, d, e);
}
function playLine(s, sx, sy, d, e) {
  const { size } = s; const [dx, dy] = DIRS[d];
  s.dots[e] = 1;
  for (let i = 0; i < LEN; i++) {
    const p = (sy + dy * i) * size + sx + dx * i;
    s.pt[d][p] = 1;
    if (i < LEN - 1) s.seg[d][p] = 1;
  }
  s.lines.push([sx, sy, d, e]);
}
// All legal moves as [x, y, d, o].
export function legalMoves(s) {
  const out = []; const { size } = s;
  for (let d = 0; d < 4; d++) for (let sy = 0; sy < size; sy++) for (let sx = 0; sx < size; sx++) {
    const e = lineEmpty(s, sx, sy, d);
    if (e < 0) continue;
    const x = e % size, y = (e / size) | 0;
    out.push([x, y, d, d === 1 ? y - sy : x - sx]);
  }
  return out;
}

// ---------- solver: incremental move lists + nested Monte Carlo ----------
// A move is a line key = (sy*size+sx)*4+d. After playing a line, only lines through the new dot can
// become legal; existing candidates are rechecked. Lines are played/undone in place (no copying).
function makeEngine(puzzle) {
  const s = initState(puzzle);
  const { size } = s; const D = s.rule === 'D'; const N = size * size;
  // precomputed line tables: LP[k*5+i] = i-th point of line k (or -1 if the line leaves the board)
  const LP = new Int32Array(N * 4 * LEN).fill(-1);
  const THR = new Int32Array(N * 4 * LEN).fill(-1); // lines through each point
  const thrN = new Uint8Array(N);
  for (let sy = 0; sy < size; sy++) for (let sx = 0; sx < size; sx++) for (let d = 0; d < 4; d++) {
    const [dx, dy] = DIRS[d]; const ex = sx + dx * (LEN - 1), ey = sy + dy * (LEN - 1);
    if (ex < 0 || ey < 0 || ex >= size || ey >= size) continue;
    const k = (sy * size + sx) * 4 + d;
    for (let i = 0; i < LEN; i++) { const p = (sy + dy * i) * size + sx + dx * i; LP[k * LEN + i] = p; THR[p * 4 * LEN + thrN[p]++] = k; }
  }
  const dots = s.dots, used = DIRS.map((_, d) => D ? s.pt[d] : s.seg[d]), nchk = D ? LEN : LEN - 1;
  const keyEmpty = k => {
    const b = k * LEN; if (LP[b] < 0) return -1;
    const A = used[k & 3]; let empty = -1;
    for (let i = 0; i < LEN; i++) {
      const p = LP[b + i];
      if (!dots[p]) { if (empty >= 0) return -1; empty = p; }
      if (i < nchk && A[p]) return -1;
    }
    return empty;
  };
  const mark = (k, on) => { const A = used[k & 3], b = k * LEN; for (let i = 0; i < nchk; i++) A[LP[b + i]] = on; };
  const play = k => { const e = keyEmpty(k); dots[e] = 1; mark(k, 1); return e; };
  const unplay = (k, e) => { dots[e] = 0; mark(k, 0); };
  const stamp = new Int32Array(N * 4); let gen = 1;
  // Only candidates whose empty point was e, or parallel to the played line, can become illegal.
  const emptyOf = new Int32Array(N * 4);
  const next = (cand, k, e) => {
    gen++;
    const out = []; const d = k & 3;
    for (let i = 0; i < cand.length; i++) {
      const q = cand[i];
      if (q === k || emptyOf[q] === e) continue;
      if ((q & 3) === d && keyEmpty(q) < 0) continue;
      out.push(q); stamp[q] = gen;
    }
    const b = e * 4 * LEN, m = thrN[e];
    for (let i = 0; i < m; i++) { const q = THR[b + i]; if (stamp[q] !== gen) { const em = keyEmpty(q); if (em >= 0) { stamp[q] = gen; emptyOf[q] = em; out.push(q); } } }
    return out;
  };
  const initial = legalMoves(s).map(([x, y, d, o]) => { const [dx, dy] = DIRS[d]; const k = ((y - dy * o) * size + (x - dx * o)) * 4 + d; emptyOf[k] = y * size + x; return k; });
  return { s, size, play, unplay, next, initial, keyEmpty };
}

export function solve(puzzle, seed, budget = STEP_BUDGET) {
  const r = mulberry32(seed >>> 0);
  const E = makeEngine(puzzle);
  let steps = 0;
  const ks = [], es = [];
  const rollout = cand => { // plays random lines, records them, then undoes them; returns the keys
    const base = ks.length;
    while (cand.length) {
      const k = cand[Math.floor(r() * cand.length)];
      const e = E.play(k); ks.push(k); es.push(e); steps++;
      cand = E.next(cand, k, e);
    }
    const seq = ks.slice(base);
    while (ks.length > base) E.unplay(ks.pop(), es.pop());
    return seq;
  };
  let best = [];
  // level-1 NMCS with best-sequence memorisation; restarted while the step budget remains
  while (steps < budget && E.initial.length) {
    let cand = E.initial; const played = [], playedE = [];
    let localBest = null;
    while (cand.length && steps < budget) {
      for (const k of cand) {
        const e = E.play(k); steps++;
        const tail = rollout(E.next(cand, k, e));
        E.unplay(k, e);
        if (!localBest || played.length + 1 + tail.length > localBest.length) localBest = [...played, k, ...tail];
        if (steps >= budget) break;
      }
      const k = localBest[played.length];
      const e = E.play(k); cand = E.next(cand, k, e); played.push(k); playedE.push(e);
    }
    while (played.length) E.unplay(played.pop(), playedE.pop());
    if (localBest && localBest.length > best.length) best = localBest;
  }
  // convert keys to [x,y,d,o]
  const moves = [];
  for (const k of best) {
    const e = E.play(k);
    const d = k & 3, c = k >> 2, sx = c % E.size, sy = (c / E.size) | 0, x = e % E.size, y = (e / E.size) | 0;
    moves.push([x, y, d, d === 1 ? y - sy : x - sx]);
  }
  return moves;
}

// ---------- generation ----------
function crossPoints(a, l) {
  // outline of a plus sign: arm width a cells, arm length l cells; points every unit along the boundary
  const W = a + 2 * l;
  const poly = [[l, 0], [l + a, 0], [l + a, l], [W, l], [W, l + a], [l + a, l + a], [l + a, W], [l, W], [l, l + a], [0, l + a], [0, l], [l, l]];
  const pts = [];
  for (let i = 0; i < poly.length; i++) {
    const [x0, y0] = poly[i], [x1, y1] = poly[(i + 1) % poly.length];
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
    for (let t = 0; t < n; t++) pts.push([x0 + Math.sign(x1 - x0) * t, y0 + Math.sign(y1 - y0) * t]);
  }
  return pts;
}
function ringPoints(r, R) {
  const pts = [];
  for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) {
    const d = Math.sqrt(x * x + y * y);
    if (d <= R + 0.5 && d > R - 0.75) pts.push([x, y]);
  }
  return pts;
}
function blobPoints(r, R, dens) {
  const pts = [];
  for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) if (x * x + y * y <= R * R + 1 && r() < dens) pts.push([x, y]);
  return pts;
}
const SHAPES = ['cross', 'ring', 'cluster', 'blob'];
function makePattern(r) {
  const shape = SHAPES[Math.floor(r() * SHAPES.length)];
  let pts;
  if (shape === 'cross') {
    const [a, l] = [[2, 2], [3, 2], [2, 3], [3, 3]][Math.floor(r() * 4)];
    pts = crossPoints(a, l);
    // noise: drop up to 2 dots, add up to 2 dots inside the bbox
    const drop = Math.floor(r() * 3);
    for (let i = 0; i < drop; i++) pts.splice(Math.floor(r() * pts.length), 1);
  } else if (shape === 'ring') {
    pts = ringPoints(r, 3 + Math.floor(r() * 2));
  } else if (shape === 'cluster') {
    pts = blobPoints(r, 3, 0.55);
  } else {
    pts = blobPoints(r, 4, 0.38);
  }
  const keyset = new Set(pts.map(([x, y]) => x * 1000 + y));
  const adds = shape === 'cluster' || shape === 'blob' ? 0 : Math.floor(r() * 3);
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  for (let i = 0; i < adds; i++) {
    const x = x0 + Math.floor(r() * (x1 - x0 + 1)), y = y0 + Math.floor(r() * (y1 - y0 + 1));
    if (!keyset.has(x * 1000 + y)) { keyset.add(x * 1000 + y); pts.push([x, y]); }
  }
  return { shape, pts };
}

export const SIZE = 22;
export async function generate(ctx) {
  const r = mulberry32(Math.floor(ctx.rng() * 4294967296));
  const rule = r() < 0.25 ? 'D' : 'T';
  for (let attempt = 0; attempt < 50; attempt++) {
    const { shape, pts } = makePattern(r);
    if (pts.length < 20 || pts.length > 40) continue;
    const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
    const bw = Math.max(...xs) - Math.min(...xs) + 1, bh = Math.max(...ys) - Math.min(...ys) + 1;
    // centre, shifted off-centre for 'cluster'
    const slack = shape === 'cluster' ? 3 : 1;
    const ox = Math.floor((SIZE - bw) / 2) - Math.min(...xs) + Math.floor(r() * (2 * slack + 1)) - slack;
    const oy = Math.floor((SIZE - bh) / 2) - Math.min(...ys) + Math.floor(r() * (2 * slack + 1)) - slack;
    const dots = pts.map(([x, y]) => [x + ox, y + oy]).sort((a, b) => a[1] - b[1] || a[0] - b[0]);
    const puzzle = { size: SIZE, rule, shape, dots };
    if (legalMoves(initState(puzzle)).length < 4) continue;
    const seed = Math.floor(r() * 4294967296);
    if (solve(puzzle, seed, 4000).length < 16) continue; // cheap probe rejects dull starts
    const solution = solve(puzzle, seed);
    return { puzzle, secret: { solution }, par: solution.length };
  }
  throw new Error('join-five: no puzzle generated');
}

// ---------- validation ----------
export function validate(puzzle, secret, submission) {
  if (!submission || typeof submission !== 'object') throw new Error('submission must be an object');
  const { moves } = submission;
  if (!Array.isArray(moves)) throw new Error('moves must be an array');
  if (moves.length > MAX_MOVES) throw new Error('too many moves');
  const undos = submission.undos === undefined ? 0 : submission.undos;
  if (!Number.isInteger(undos) || undos < 0 || undos > 1e6) throw new Error('bad undos');
  const s = initState(puzzle);
  for (const mv of moves) applyMove(s, mv);
  const par = secret.solution.length;
  const n = moves.length;
  const score = n ? Math.min(1000, Math.round(1000 * n / par)) : 0;
  const left = legalMoves(s).length;
  return { score, tiebreak: undos, detail: { lines: n, par, finished: left === 0, undos, beatPar: n > par } };
}

export function reveal(puzzle, secret) {
  return { solution: secret.solution };
}
