// Overhang: stack seeded convex blocks (in the given order) out past a table edge.
// Geometry is all integers: vertices, offsets, masses (density x twice the area) and first moments,
// so every stability test is an exact integer comparison (values stay far below 2^53).
// Table top is y = 0 and the table occupies x <= 0. Overhang = largest x of any block vertex.
import { mulberry32 } from '../core/prng.js';

export const meta = { id: 'overhang', hidden: false, crowd: false };
export const XLIM = 600;          // offsets must lie in [-XLIM, XLIM]
// Orientation o: bit 0 = mirror left/right, bit 1 = flip upside down.
export const ORIENTS = 4;

function cross(ax, ay, bx, by) { return ax * by - ay * bx; }
function isConvexCCW(v) {
  for (let i = 0; i < v.length; i++) {
    const a = v[i], b = v[(i + 1) % v.length], c = v[(i + 2) % v.length];
    if (cross(b[0] - a[0], b[1] - a[1], c[0] - b[0], c[1] - b[1]) <= 0) return false;
  }
  return true;
}
// Oriented shape: vertices (CCW, min x = 0, min y = 0) and integer statics.
export function shape(block, o) {
  const W = Math.max(...block.v.map(p => p[0])), H = block.h;
  let v = block.v.map(([x, y]) => [o & 1 ? W - x : x, o & 2 ? H - y : y]);
  if ((o & 1) ^ ((o >> 1) & 1)) v = v.reverse(); // one reflection flips winding
  let S = 0, Qx = 0;
  for (let i = 0; i < v.length; i++) {
    const [x0, y0] = v[i], [x1, y1] = v[(i + 1) % v.length];
    const c = x0 * y1 - x1 * y0; S += c; Qx += (x0 + x1) * c;
  }
  const xsAt = y => v.filter(p => p[1] === y).map(p => p[0]);
  const bot = xsAt(0), top = xsAt(H);
  // Mass M = rho*S (S = 2*area). Moment: 3*M*cx = rho*Qx. With offset d: rho*Qx + 3*M*d.
  return { v, h: H, W, M: block.rho * S, Q: block.rho * Qx, bl: Math.min(...bot), br: Math.max(...bot), tl: Math.min(...top), tr: Math.max(...top) };
}
export const shapes = puzzle => puzzle.blocks.map(b => [0, 1, 2, 3].map(o => shape(b, o)));
const floorDiv = (a, b) => Math.floor(a / b); // b > 0, |a|,|b| < 2^40: float quotient floors exactly here

function checkSub(puzzle, submission) {
  if (!submission || typeof submission !== 'object' || !Array.isArray(submission.blocks)) throw new Error('blocks missing');
  const list = submission.blocks;
  if (list.length < 1 || list.length > puzzle.blocks.length) throw new Error('use 1 to ' + puzzle.blocks.length + ' blocks');
  return list.map(b => {
    if (!b || typeof b !== 'object') throw new Error('bad block');
    const { o, x } = b;
    if (!Number.isInteger(o) || o < 0 || o >= ORIENTS) throw new Error('bad orientation');
    if (!Number.isInteger(x) || x < -XLIM || x > XLIM) throw new Error('bad offset');
    return { o, x };
  });
}

// Full static analysis of a stack (list of {o,x}, bottom first). Shared by validate, the UI and the par search.
// Level i: the blocks i..top must have their combined centre of mass inside the contact interval under block i,
// shrunk by the wind margin on both sides, and that interval must have positive length.
export function analyse(puzzle, stack, SH = shapes(puzzle)) {
  const m = puzzle.wind || 0, n = stack.length;
  const sh = stack.map((b, i) => SH[i][b.o]);
  const levels = new Array(n);
  let P = 0, T = 0, y = 0, overhang = -Infinity, stable = true;
  const ys = []; for (let i = 0; i < n; i++) { ys.push(y); y += sh[i].h; }
  for (let i = n - 1; i >= 0; i--) {
    const s = sh[i], x = stack[i].x;
    P += s.Q + 3 * s.M * x; T += 3 * s.M;
    overhang = Math.max(overhang, s.W + x);
    let lo, hi;
    if (i === 0) { lo = s.bl + x; hi = Math.min(s.br + x, 0); }
    else { const u = sh[i - 1], ux = stack[i - 1].x; lo = Math.max(s.bl + x, u.tl + ux); hi = Math.min(s.br + x, u.tr + ux); }
    let why = '';
    if (!(lo < hi)) why = i === 0 ? 'not touching the table' : 'not touching the block below';
    else if (P < (lo + m) * T) why = 'tips left';
    else if (P > (hi - m) * T) why = 'tips right';
    if (why) stable = false;
    levels[i] = { lo, hi, com: P / T, ok: !why, why, y: ys[i] };
  }
  return { levels, overhang, stable, ys };
}

export function validate(puzzle, secret, submission) {
  const stack = checkSub(puzzle, submission);
  const a = analyse(puzzle, stack);
  if (!a.stable) { const i = a.levels.findIndex(l => !l.ok); throw new Error(`unstable: block ${i + 1} ${a.levels[i].why}`); }
  const ov = a.overhang, par = secret.parOverhang;
  const score = ov <= 0 ? 0 : Math.min(1000, Math.floor(1000 * ov / par));
  return { score, tiebreak: stack.length, detail: { overhang: ov, blocks: stack.length } };
}
export function reveal(puzzle, secret) { return { blocks: secret.best.blocks, overhang: secret.parOverhang }; }

// ---------- generation ----------
function makeBlock(rng) {
  for (let tries = 0; tries < 50; tries++) {
    const h = rng.int(8, 18), bw = rng.int(14, 56), tw = rng.int(14, 56), tx = rng.int(-12, 12);
    const v = [[0, 0], [bw, 0]];
    const right = rng.chance(0.5), left = rng.chance(0.5);
    if (right) { const ym = rng.int(2, h - 2); const xl = bw + (tx + tw - bw) * ym / h; v.push([Math.ceil(xl) + rng.int(1, 6), ym]); }
    v.push([tx + tw, h], [tx, h]);
    if (left) { const ym = rng.int(2, h - 2); const xl = tx * (h - ym) / h; v.push([Math.floor(xl) - rng.int(1, 6), ym]); }
    // reorder: left bulge goes after the top-left vertex (already last). Normalise min x to 0.
    const mx = Math.min(...v.map(p => p[0]));
    const vv = v.map(([x, y]) => [x - mx, y]);
    if (tx + tw <= tx || !isConvexCCW(vv)) continue;
    return { v: vv, h, rho: rng.pick([1, 1, 2, 2, 3]) };
  }
  return { v: [[0, 0], [30, 0], [30, 10], [0, 10]], h: 10, rho: 1 };
}

// Top-down beam search: build the stack from block n down to block 1 in relative coordinates, then slide the
// whole stack as far right as the table allows. Iteration-capped and deterministic.
export function searchPar(puzzle, opts = {}) {
  const B = opts.beam || 200, K = opts.offsets || 13;
  const SH = shapes(puzzle), m = puzzle.wind || 0, N = puzzle.blocks.length;
  let best = { overhang: -Infinity, blocks: null };
  const finish = st => {
    const bl = st.bl, br = st.br, P = st.P, T = st.T;
    if (P < (bl + m) * T || P > (br - m) * T) return;
    // largest integer shift s with COM + s <= -m and bl + s < 0
    const sh = Math.min(floorDiv(-m * T - P, T), -bl - 1);
    const blocks = st.list.map(b => ({ o: b.o, x: b.d + sh })).reverse();
    if (blocks.some(b => Math.abs(b.x) > XLIM)) return;
    const a = analyse(puzzle, blocks, SH);
    if (!a.stable) return;
    if (a.overhang > best.overhang || (a.overhang === best.overhang && blocks.length < best.blocks.length)) best = { overhang: a.overhang, blocks };
  };
  for (let n = 1; n <= N; n++) {
    let beam = [];
    for (let o = 0; o < ORIENTS; o++) {
      const s = SH[n - 1][o];
      beam.push({ list: [{ o, d: 0 }], P: s.Q, T: 3 * s.M, R: s.W, bl: s.bl, br: s.br, o0: o });
    }
    for (let k = n - 1; k >= 1; k--) {
      const next = [];
      for (const st of beam) {
        if (st.P < (st.bl + m) * st.T || st.P > (st.br - m) * st.T) continue; // cannot sit on anything
        for (let o = 0; o < ORIENTS; o++) {
          const s = SH[k - 1][o];
          // need d+tl+m <= COM <= d+tr-m and overlap with [bl,br]
          let dmax = floorDiv(st.P - (s.tl + m) * st.T, st.T), dmin = -floorDiv(-(st.P - (s.tr - m) * st.T), st.T);
          dmax = Math.min(dmax, st.br - s.tl - 1); dmin = Math.max(dmin, st.bl - s.tr + 1);
          if (dmin > dmax) continue;
          const ds = new Set([dmin, dmax]);
          for (let j = 1; j < K - 1; j++) ds.add(dmin + Math.round((dmax - dmin) * j / (K - 1)));
          for (const d of ds) {
            const P = st.P + s.Q + 3 * s.M * d, T = st.T + 3 * s.M;
            next.push({ list: [...st.list, { o, d }], P, T, R: Math.max(st.R, s.W + d), bl: s.bl + d, br: s.br + d, o0: o });
          }
        }
      }
      next.sort((a, b) => (b.R - b.P / b.T) - (a.R - a.P / a.T));
      beam = next.slice(0, B);
    }
    for (const st of beam) finish(st);
  }
  return best;
}

// Deterministic local polish of a stable stack: nudge one block, flip one, or slide everything; keep if not worse.
export function polish(puzzle, start, seed, iters = 3000) {
  const SH = shapes(puzzle), rnd = mulberry32(seed);
  let cur = start.blocks.map(b => ({ ...b })), cv = start.overhang;
  for (let it = 0; it < iters; it++) {
    const c = cur.map(b => ({ ...b })), j = Math.floor(rnd() * c.length);
    if (rnd() < 0.2) c[j].o = Math.floor(rnd() * ORIENTS); else c[j].x += Math.floor(rnd() * 7) - 3;
    if (rnd() < 0.3) { const s = Math.floor(rnd() * 5) - 2; c.forEach(b => { b.x += s; }); }
    if (c.some(b => Math.abs(b.x) > XLIM)) continue;
    const a = analyse(puzzle, c, SH);
    if (a.stable && a.overhang >= cv) { cur = c; cv = a.overhang; }
  }
  return { overhang: cv, blocks: cur };
}

export async function generate(ctx) {
  const { rng } = ctx;
  const count = rng.int(6, 8);
  const blocks = [];
  for (let i = 0; i < count; i++) blocks.push(makeBlock(rng));
  const wind = rng.chance(0.25) ? rng.int(1, 3) : 0;
  const puzzle = { blocks, wind };
  const seed = rng.int(1, 2 ** 31 - 1);
  const found = searchPar(puzzle);
  if (!found.blocks) throw new Error('no stable stack found');
  const best = polish(puzzle, found, seed);
  const secret = { parOverhang: best.overhang, best };
  return { puzzle, secret, par: { overhang: best.overhang, blocks: best.blocks.length } };
}
