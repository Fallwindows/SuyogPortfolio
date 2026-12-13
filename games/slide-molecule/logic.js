// Slide Molecule: atoms slide until they hit a wall or another atom. Rebuild the target molecule
// on its marked spot (fixed position, shown as outlines). Atoms of the same kind are interchangeable.
// Generation: place the solved molecule, scramble it with REVERSE slides (always solvable), then an
// exact A* (admissible, consistent heuristic) from the scramble gives par = optimal move count.
// All search is capped by node counts, never wall-clock.
import { mulberry32 } from '../core/prng.js';

export const meta = { id: 'slide-molecule', hidden: false, crowd: false };

export const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]]; // 0 up, 1 right, 2 down, 3 left
export const DIR_NAMES = ['up', 'right', 'down', 'left'];
export const KINDS = 4; // kind index -> shape + letter in the UI
export const MAX_MOVES = 400;
const SOLVE_CAP = 10000; // A* expansions per candidate at generation time
const MIN_PAR = 7, GOOD_PAR = 12, MAX_PAR = 16, TRIES = 16;

// ---------- shared simulation (used by ui.js and validate) ----------
export function makeBoard(puzzle) {
  const { w, h, walls } = puzzle;
  const wall = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) wall[y * w + x] = walls[y][x] === '#' ? 1 : 0;
  return { w, h, wall };
}
// atoms: array of [x, y, kind]. Returns [x,y] where atom i stops sliding in direction d, or null if it can't move.
export function slideTarget(board, atoms, i, d) {
  const { w, h, wall } = board;
  const [dx, dy] = DIRS[d];
  let [x, y] = atoms[i];
  let moved = false;
  for (;;) {
    const nx = x + dx, ny = y + dy;
    if (nx < 0 || ny < 0 || nx >= w || ny >= h || wall[ny * w + nx]) break;
    if (atoms.some(a => a[0] === nx && a[1] === ny)) break;
    x = nx; y = ny; moved = true;
  }
  return moved ? [x, y] : null;
}
// Solved when every target cell holds an atom of the target kind.
export function isSolved(puzzle, atoms) {
  for (const [x, y, k] of puzzle.target) {
    const a = atoms.find(q => q[0] === x && q[1] === y);
    if (!a || a[2] !== k) return false;
  }
  return true;
}
// Apply one move [x, y, d] (slide the atom at x,y in direction d). Returns a copy. Throws if illegal.
export function applyMove(board, atoms, mv) {
  if (!Array.isArray(mv) || mv.length !== 3 || !mv.every(Number.isInteger)) throw new Error('bad move shape');
  const [x, y, d] = mv;
  if (d < 0 || d > 3) throw new Error('bad direction');
  const i = atoms.findIndex(a => a[0] === x && a[1] === y);
  if (i < 0) throw new Error(`no atom at ${x},${y}`);
  const to = slideTarget(board, atoms, i, d);
  if (!to) throw new Error('atom cannot move that way');
  const out = atoms.map(a => a.slice());
  out[i][0] = to[0]; out[i][1] = to[1];
  return out;
}

// ---------- solver ----------
// State = cell index per atom, atoms grouped by kind and sorted within a group; packed base 64 into one Number.
function perms(m) {
  if (m <= 1) return [[0]];
  const out = [];
  for (const p of perms(m - 1)) for (let i = 0; i <= p.length; i++) out.push([...p.slice(0, i), m - 1, ...p.slice(i)]);
  return out;
}
function makeSolver(puzzle) {
  const board = makeBoard(puzzle);
  const { w, h, wall } = board;
  const N = w * h;
  const kindOf = puzzle.atoms.map(a => a[2]).sort((a, b) => a - b);
  const n = kindOf.length;
  const groups = [];
  for (let i = 0; i < n;) { let j = i; while (j < n && kindOf[j] === kindOf[i]) j++; groups.push([i, j]); i = j; }
  const enc = p => { let c = 0; for (let i = n - 1; i >= 0; i--) c = c * 64 + p[i]; return c; };
  const dec = c => { const p = new Array(n); for (let i = 0; i < n; i++) { p[i] = c % 64; c = Math.floor(c / 64); } return p; };
  const sortGroups = q => {
    for (let a = 1; a < n; a++) for (let b = a; b > 0 && kindOf[b] === kindOf[b - 1] && q[b] < q[b - 1]; b--) { const t = q[b]; q[b] = q[b - 1]; q[b - 1] = t; }
    return q;
  };
  // rook distance (straight moves that may stop anywhere) from each target cell: a relaxation of sliding
  const rook = c0 => {
    const dist = new Int16Array(N).fill(99); dist[c0] = 0; const qu = [c0];
    for (let qi = 0; qi < qu.length; qi++) {
      const c = qu[qi];
      for (const [dx, dy] of DIRS) {
        let x = c % w, y = (c / w) | 0;
        for (;;) {
          x += dx; y += dy;
          if (x < 0 || y < 0 || x >= w || y >= h || wall[y * w + x]) break;
          const nc = y * w + x;
          if (dist[nc] > dist[c] + 1) { dist[nc] = dist[c] + 1; qu.push(nc); }
        }
      }
    }
    return dist;
  };
  // target cells per group, in the same group order
  const tg = groups.map(([s, e]) => puzzle.target.filter(t => t[2] === kindOf[s]).map(t => rook(t[1] * w + t[0])));
  const gperms = groups.map(([s, e]) => perms(e - s));
  // h = sum over groups of min-cost matching; each move moves one atom one rook step at most -> consistent
  const heur = p => {
    let tot = 0;
    for (let g = 0; g < groups.length; g++) {
      const [s] = groups[g]; const T = tg[g];
      let best = 1e9;
      for (const pm of gperms[g]) { let v = 0; for (let i = 0; i < pm.length; i++) v += T[pm[i]][p[s + i]]; if (v < best) best = v; }
      tot += best;
    }
    return tot;
  };
  const occ = new Uint8Array(N);
  const step = [-w, 1, w, -1];
  // successors: calls fn(code, fromCell, dir, posArray)
  const expand = (p, fn) => {
    occ.fill(0);
    for (let i = 0; i < n; i++) occ[p[i]] = 1;
    for (let i = 0; i < n; i++) {
      const c0 = p[i];
      for (let d = 0; d < 4; d++) {
        let c = c0, x = c0 % w, y = (c0 / w) | 0;
        const [dx, dy] = DIRS[d];
        for (;;) {
          const nx = x + dx, ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= w || ny >= h) break;
          const nc = c + step[d];
          if (wall[nc] || occ[nc]) break;
          c = nc; x = nx; y = ny;
        }
        if (c !== c0) { const q = p.slice(); q[i] = c; sortGroups(q); fn(enc(q), c0, d, q); }
      }
    }
  };
  const start = sortGroups(puzzle.atoms.map(a => a[1] * w + a[0]).map((c, i) => [puzzle.atoms[i][2], c]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(x => x[1]));
  return { w, n, enc, dec, heur, expand, start };
}

// Exact A* with a bucket queue. Returns { par, solution:[[x,y,d],...] } or null if the cap is hit.
export function solve(puzzle, cap = SOLVE_CAP) {
  const S = makeSolver(puzzle);
  // open-addressing hash table keyed by the packed state split into two 24-bit halves
  let size = 1 << 12; while (size < cap * S.n * 6) size <<= 1;
  const mask = size - 1;
  const HI = new Int32Array(size).fill(-1), LO = new Int32Array(size);
  const G = new Int16Array(size), PAR = new Int32Array(size), MV = new Int16Array(size), CL = new Uint8Array(size);
  let used = 0;
  const slot = code => { // find or insert; returns [index, isNew]
    const hi = Math.floor(code / 16777216), lo = code - hi * 16777216;
    let i = (Math.imul(hi, 0x9E3779B1) ^ Math.imul(lo, 0x85EBCA6B)) & mask;
    for (;;) {
      if (HI[i] === -1) { HI[i] = hi; LO[i] = lo; used++; return i | 0x40000000; }
      if (HI[i] === hi && LO[i] === lo) return i;
      i = (i + 1) & mask;
    }
  };
  const codeAt = i => HI[i] * 16777216 + LO[i];
  const buckets = [];
  const push = (f, i) => { (buckets[f] || (buckets[f] = [])).push(i); };
  const i0 = slot(S.enc(S.start)) & 0x3FFFFFFF;
  G[i0] = 0; PAR[i0] = -1;
  push(S.heur(S.start), i0);
  let expanded = 0;
  for (let f = 0; f < buckets.length; f++) {
    const B = buckets[f];
    while (B && B.length) {
      const i = B.pop();
      if (CL[i]) continue;
      CL[i] = 1;
      const p = S.dec(codeAt(i));
      if (S.heur(p) === 0) {
        const path = [];
        for (let c = i; PAR[c] !== -1; c = PAR[c]) { const m = MV[c], cell = m >> 2; path.push([cell % S.w, Math.floor(cell / S.w), m & 3]); }
        path.reverse();
        return { par: path.length, solution: path, expanded };
      }
      if (++expanded > cap || used > size * 0.7) return null;
      const ng = G[i] + 1;
      S.expand(p, (nc, from, d, q) => {
        const r = slot(nc), j = r & 0x3FFFFFFF;
        if (!(r & 0x40000000)) { if (CL[j] || G[j] <= ng) return; }
        G[j] = ng; PAR[j] = i; MV[j] = from * 4 + d;
        push(ng + S.heur(q), j);
      });
    }
  }
  return null;
}

// ---------- generation ----------
function growShape(r, n) {
  const cells = [[0, 0]];
  const has = (x, y) => cells.some(c => c[0] === x && c[1] === y);
  let guard = 0;
  while (cells.length < n && guard++ < 1000) {
    const [x, y] = cells[Math.floor(r() * cells.length)];
    const [dx, dy] = DIRS[Math.floor(r() * 4)];
    const nx = x + dx, ny = y + dy;
    if (has(nx, ny)) continue;
    const xs = cells.map(c => c[0]).concat(nx), ys = cells.map(c => c[1]).concat(ny);
    const bw = Math.max(...xs) - Math.min(...xs) + 1, bh = Math.max(...ys) - Math.min(...ys) + 1;
    if (bw > 4 || bh > 4 || bw * bh > (n <= 5 ? 9 : 12)) continue;
    cells.push([nx, ny]);
  }
  const mx = Math.min(...cells.map(c => c[0])), my = Math.min(...cells.map(c => c[1]));
  return cells.map(([x, y]) => [x - mx, y - my]);
}

function connected(w, h, wall) {
  const free = []; for (let i = 0; i < w * h; i++) if (!wall[i]) free.push(i);
  if (!free.length) return false;
  const seen = new Uint8Array(w * h); const st = [free[0]]; seen[free[0]] = 1; let cnt = 1;
  while (st.length) {
    const c = st.pop(); const x = c % w, y = (c / w) | 0;
    for (const [dx, dy] of DIRS) {
      const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      const nc = ny * w + nx; if (wall[nc] || seen[nc]) continue; seen[nc] = 1; cnt++; st.push(nc);
    }
  }
  return cnt === free.length;
}

export function tryBuild(r, opts) {
  const { w, h, n, density, scramble, minPar, maxPar, cap } = opts;
  const shape = growShape(r, n);
  if (shape.length !== n) return null;
  const kinds = shape.map(() => Math.floor(r() * KINDS));
  if (new Set(kinds).size < Math.min(3, n - 1)) return null;
  const sw = Math.max(...shape.map(c => c[0])) + 1, sh = Math.max(...shape.map(c => c[1])) + 1;
  const ox = 1 + Math.floor(r() * (w - sw - 1)), oy = 1 + Math.floor(r() * (h - sh - 1)); // not hugging the edge
  const wall = new Uint8Array(w * h);
  const inShape = (x, y) => shape.some(([dx, dy]) => dx + ox === x && dy + oy === y);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!inShape(x, y) && r() < density) wall[y * w + x] = 1;
  if (!connected(w, h, wall)) return null;
  const walls = []; for (let y = 0; y < h; y++) { let s = ''; for (let x = 0; x < w; x++) s += wall[y * w + x] ? '#' : '.'; walls.push(s); }
  const target = shape.map(([x, y], i) => [x + ox, y + oy, kinds[i]]).sort((a, b) => a[1] - b[1] || a[0] - b[0]);
  let atoms = target.map(a => a.slice());
  const occAt = (x, y) => atoms.some(q => q[0] === x && q[1] === y);
  for (let s = 0; s < scramble; s++) {
    const cand = [];
    atoms.forEach((a, i) => {
      for (let d = 0; d < 4; d++) {
        const [dx, dy] = DIRS[d];
        const bx = a[0] + dx, by = a[1] + dy;
        if (!(bx < 0 || by < 0 || bx >= w || by >= h || wall[by * w + bx] || occAt(bx, by))) continue;
        let x = a[0], y = a[1]; // pull the atom backwards; sliding forward from there returns it here
        for (;;) {
          x -= dx; y -= dy;
          if (x < 0 || y < 0 || x >= w || y >= h || wall[y * w + x] || occAt(x, y)) break;
          cand.push([i, x, y]);
        }
      }
    });
    if (!cand.length) break; // no predecessor states: stop scrambling here
    const [i, x, y] = cand[Math.floor(r() * cand.length)];
    atoms = atoms.map((a, j) => j === i ? [x, y, a[2]] : a);
  }
  atoms.sort((a, b) => a[1] - b[1] || a[0] - b[0]);
  const puzzle = { w, h, walls, atoms, target };
  const sol = solve(puzzle, cap);
  if (!sol || sol.par < minPar || sol.par > maxPar) return null;
  let st = atoms; for (const mv of sol.solution) st = applyMove(makeBoard(puzzle), st, mv);
  if (!isSolved(puzzle, st)) return null;
  return { puzzle, solution: sol.solution };
}

export async function generate(ctx) {
  const r = mulberry32(Math.floor(ctx.rng() * 4294967296));
  const n = 5 + Math.floor(r() * 3); // 5..7 atoms
  const w = 7 + Math.floor(r() * 2), h = 7 + Math.floor(r() * 2); // at most 8x8 = 64 cells (6-bit cells)
  const density = 0.10 + r() * 0.08;
  const opts = { w, h, n, density, scramble: 30 + Math.floor(r() * 30), minPar: MIN_PAR, maxPar: MAX_PAR, cap: SOLVE_CAP };
  // Try a bounded number of candidates; keep the hardest (stop early once one reaches GOOD_PAR).
  let best = null;
  for (let attempt = 0; attempt < TRIES && !(best && best.solution.length >= GOOD_PAR); attempt++) {
    const b = tryBuild(r, attempt < TRIES / 2 ? opts : { ...opts, n: 5 });
    if (b && (!best || b.solution.length > best.solution.length)) best = b;
  }
  if (!best) for (let attempt = 0; attempt < 200 && !best; attempt++) best = tryBuild(r, { ...opts, n: 4, minPar: 3, cap: 400000 });
  if (best) return { puzzle: best.puzzle, secret: { solution: best.solution }, par: best.solution.length };
  // last-resort fallback (never hit in the 30-day test): a one-move puzzle
  const puzzle = { w: 7, h: 7, walls: Array(7).fill('.......'),
    atoms: [[0, 0, 0], [1, 0, 1], [2, 0, 2], [3, 6, 3]], target: [[0, 0, 0], [1, 0, 1], [2, 0, 2], [3, 0, 3]] };
  return { puzzle, secret: { solution: [[3, 6, 0]] }, par: 1 };
}

// ---------- validation ----------
export function validate(puzzle, secret, submission) {
  if (!submission || typeof submission !== 'object') throw new Error('submission must be an object');
  const { moves } = submission;
  if (!Array.isArray(moves)) throw new Error('moves must be an array');
  if (moves.length > MAX_MOVES) throw new Error('too many moves');
  const undos = submission.undos === undefined ? 0 : submission.undos;
  if (!Number.isInteger(undos) || undos < 0 || undos > 1e6) throw new Error('bad undos');
  const board = makeBoard(puzzle);
  let atoms = puzzle.atoms.map(a => a.slice());
  for (let i = 0; i < moves.length; i++) {
    if (isSolved(puzzle, atoms)) throw new Error('moves after the molecule was complete');
    atoms = applyMove(board, atoms, moves[i]);
  }
  const done = isSolved(puzzle, atoms);
  const par = secret.solution.length;
  const score = done && moves.length ? Math.min(1000, Math.round(1000 * par / moves.length)) : 0;
  return { score, tiebreak: undos, detail: { solved: done, moves: moves.length, par, undos } };
}

export function reveal(puzzle, secret) {
  return { solution: secret.solution };
}
