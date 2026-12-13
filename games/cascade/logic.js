// Cascade (#12): a threshold cascade on a small network.
// Spread days: pick k seeds to light up as much of the network as possible.
// Contain days: an outbreak starts at fixed sources; pick k nodes to immunize and save as many as possible.
// A node switches on in round r+1 when at least `t` of its neighbours were on after round r (synchronous rounds).
// Immunized nodes never switch on. Par = best k-subset by brute force (first best in lexicographic order).
export const meta = { id: 'cascade', hidden: false, crowd: false };

const MAX_ATTEMPTS = 14;
const SIZE = 100, MARGIN = 7;

export function popcount(x) {
  x = x - ((x >>> 1) & 0x55555555);
  x = (x & 0x33333333) + ((x >>> 2) & 0x33333333);
  return (((x + (x >>> 4)) & 0x0f0f0f0f) * 0x01010101) >>> 24;
}

// Day type is fixed by the date: spread and contain alternate day by day.
export function modeFor(date) {
  const day = Math.round(Date.parse(date + 'T00:00:00Z') / 864e5);
  return day % 2 === 0 ? 'spread' : 'contain';
}

function neighbourMasks(puzzle) {
  const m = new Array(puzzle.nodes.length).fill(0);
  for (const [a, b] of puzzle.edges) { m[a] |= 1 << b; m[b] |= 1 << a; }
  return m;
}

// Core propagation on bitmasks. Returns { active, rounds, layers } where layers[r] = mask switched on in round r
// (layers[0] = starting set).
function propagate(n, nbr, thr, start, blocked) {
  let active = start;
  const layers = [start];
  for (;;) {
    let add = 0;
    for (let i = 0; i < n; i++) {
      const b = 1 << i;
      if ((active | blocked) & b) continue;
      if (popcount(nbr[i] & active) >= thr[i]) add |= b;
    }
    if (!add) break;
    active |= add; layers.push(add);
  }
  return { active, rounds: layers.length - 1, layers };
}

const maskOf = ids => ids.reduce((m, i) => m | (1 << i), 0);
const idsOf = (mask, n) => { const out = []; for (let i = 0; i < n; i++) if (mask & (1 << i)) out.push(i); return out; };

// Public simulation used by both the UI animation and the server score.
export function simulate(puzzle, picks) {
  const n = puzzle.nodes.length;
  const nbr = neighbourMasks(puzzle);
  const thr = puzzle.nodes.map(v => v.t);
  const pickMask = maskOf(picks);
  const start = puzzle.mode === 'spread' ? pickMask : maskOf(puzzle.sources);
  const blocked = puzzle.mode === 'spread' ? 0 : pickMask;
  const r = propagate(n, nbr, thr, start, blocked);
  const on = popcount(r.active);
  return {
    layers: r.layers.map(m => idsOf(m, n)),
    rounds: r.rounds,
    on,
    value: puzzle.mode === 'spread' ? on : n - on, // reach (seeds included) or saved (immunized included)
  };
}

// ---------- generation ----------

function segCross(p, q, r, s) {
  const o = (a, b, c) => Math.sign((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x));
  return o(p, q, r) * o(p, q, s) < 0 && o(r, s, p) * o(r, s, q) < 0;
}

function placeNodes(rng, shape, n) {
  const pts = [];
  const minD = 15;
  const ok = (x, y) => x >= MARGIN && y >= MARGIN && x <= SIZE - MARGIN && y <= SIZE - MARGIN &&
    pts.every(p => (p.x - x) ** 2 + (p.y - y) ** 2 >= minD * minD);
  const centers = shape === 'clusters'
    ? rng.shuffle([[27, 27], [73, 27], [27, 73], [73, 73], [50, 50]]).slice(0, rng.int(3, 4))
    : null;
  for (let tries = 0; pts.length < n && tries < 4000; tries++) {
    let x, y;
    if (tries > 2500) { // shape could not fit: fill the rest uniformly
      x = MARGIN + rng() * (SIZE - 2 * MARGIN); y = MARGIN + rng() * (SIZE - 2 * MARGIN);
    } else if (shape === 'ring' && pts.length < Math.min(14, Math.ceil(n * 0.6))) {
      const a = rng() * Math.PI * 2, rad = 36 + rng() * 8;
      x = 50 + Math.cos(a) * rad; y = 50 + Math.sin(a) * rad;
    } else if (centers) {
      const [cx, cy] = centers[tries % centers.length];
      x = cx + (rng() - 0.5) * 46; y = cy + (rng() - 0.5) * 46;
    } else {
      x = MARGIN + rng() * (SIZE - 2 * MARGIN); y = MARGIN + rng() * (SIZE - 2 * MARGIN);
    }
    x = Math.round(x); y = Math.round(y);
    if (ok(x, y)) pts.push({ x, y });
  }
  return pts;
}

function connect(rng, pts, shape) {
  const n = pts.length;
  const pairs = [];
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
    const d = Math.hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y);
    pairs.push([d + rng() * 3, i, j]);
  }
  pairs.sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]);
  const maxDeg = shape === 'hubs' ? 7 : 5;
  const hubs = shape === 'hubs' ? new Set(rng.shuffle([...Array(n).keys()]).slice(0, 3)) : new Set();
  const cap = i => (hubs.has(i) ? maxDeg : shape === 'hubs' ? 3 : maxDeg);
  const maxLen = shape === 'clusters' ? 30 : 34;
  const deg = new Array(n).fill(0);
  const edges = [];
  const crosses = (i, j) => edges.some(([a, b]) => a !== i && a !== j && b !== i && b !== j && segCross(pts[i], pts[j], pts[a], pts[b]));
  for (const [d, i, j] of pairs) {
    if (d > (hubs.has(i) || hubs.has(j) ? maxLen + 14 : maxLen)) continue;
    if (deg[i] >= cap(i) || deg[j] >= cap(j)) continue;
    if (crosses(i, j)) continue;
    if (shape === 'clusters' && rng.chance(0.25) && deg[i] >= 2 && deg[j] >= 2) continue; // thin it a little
    edges.push([i, j]); deg[i]++; deg[j]++;
  }
  // Join components with the shortest non-crossing links.
  const comp = () => {
    const c = new Array(n).fill(-1); let k = 0;
    for (let s = 0; s < n; s++) if (c[s] < 0) {
      const st = [s]; c[s] = k;
      while (st.length) { const u = st.pop(); for (const [a, b] of edges) { const v = a === u ? b : b === u ? a : -1; if (v >= 0 && c[v] < 0) { c[v] = k; st.push(v); } } }
      k++;
    }
    return { c, k };
  };
  for (let guard = 0; guard < n; guard++) {
    const { c, k } = comp(); if (k === 1) break;
    const link = pairs.find(([, i, j]) => c[i] !== c[j] && !crosses(i, j)) || pairs.find(([, i, j]) => c[i] !== c[j]);
    edges.push([link[1], link[2]]); deg[link[1]]++; deg[link[2]]++;
  }
  edges.forEach(e => e.sort((a, b) => a - b));
  edges.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  return { edges, deg };
}

function thresholds(rng, mode, deg) {
  return deg.map(d => {
    let t;
    if (mode === 'spread') { const u = rng(); t = u < 0.15 ? 1 : u < 0.7 ? 2 : 3; }
    else { t = rng.chance(0.72) ? 1 : 2; }
    return Math.max(1, Math.min(t, d));
  });
}

// Every k-subset of `cands` in lexicographic order; calls f(mask, ids).
function forSubsets(cands, k, f) {
  const idx = Array.from({ length: k }, (_, i) => i);
  const m = cands.length;
  if (k > m) return;
  for (;;) {
    let mask = 0; for (const i of idx) mask |= 1 << cands[i];
    f(mask, idx);
    let p = k - 1;
    while (p >= 0 && idx[p] === m - k + p) p--;
    if (p < 0) return;
    idx[p]++;
    for (let q = p + 1; q < k; q++) idx[q] = idx[q - 1] + 1;
  }
}

// Brute force: best value (and first best subset), how many subsets tie it, and the median value.
export function bestSubset(puzzle) {
  const n = puzzle.nodes.length;
  const nbr = neighbourMasks(puzzle);
  const thr = puzzle.nodes.map(v => v.t);
  const spread = puzzle.mode === 'spread';
  const srcMask = spread ? 0 : maskOf(puzzle.sources);
  const cands = [];
  for (let i = 0; i < n; i++) if (!(srcMask & (1 << i))) cands.push(i);
  let best = -1, bestIds = null, ties = 0, total = 0;
  const hist = new Array(n + 1).fill(0);
  forSubsets(cands, puzzle.k, (mask, idx) => {
    const r = spread ? propagate(n, nbr, thr, mask, 0) : propagate(n, nbr, thr, srcMask, mask);
    const on = popcount(r.active);
    const v = spread ? on : n - on;
    hist[v]++; total++;
    if (v > best) { best = v; ties = 1; bestIds = idx.map(i => cands[i]); }
    else if (v === best) ties++;
  });
  let acc = 0, median = 0;
  for (let v = 0; v <= n; v++) { acc += hist[v]; if (acc * 2 >= total) { median = v; break; } }
  return { best, ids: bestIds, ties, total, median };
}

export async function generate(ctx) {
  const { rng, date } = ctx;
  const mode = modeFor(date);
  let fallback = null;
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const shape = rng.pick(['web', 'clusters', 'ring', 'hubs']);
    const n = rng.int(20, 28);
    const pts = placeNodes(rng, shape, n);
    if (pts.length < 20) continue;
    const { edges, deg } = connect(rng, pts, shape);
    const t = thresholds(rng, mode, deg);
    const N = pts.length;
    const k = mode === 'spread' ? (N <= 23 ? rng.int(2, 3) : rng.int(3, 4)) : rng.int(2, 4);
    const puzzle = { mode, k, shape, nodes: pts.map((p, i) => ({ x: p.x, y: p.y, t: t[i] })), edges };
    if (mode === 'contain') {
      const ns = rng.int(1, 2);
      // Sources: pick from well-connected nodes so the outbreak has somewhere to go.
      const order = rng.shuffle([...Array(N).keys()]).filter(i => deg[i] >= 2);
      puzzle.sources = order.slice(0, ns).sort((a, b) => a - b);
      if (puzzle.sources.length < ns) continue;
      const free = simulate(puzzle, []);
      if (free.on < 0.7 * N) continue; // unchecked outbreak must cover most of the graph
    }
    const b = bestSubset(puzzle);
    const quality = b.median <= 0.7 * b.best && b.ties <= Math.max(3, b.total * 0.01);
    const cand = { puzzle, secret: { par: b.best, solution: b.ids }, par: b.best };
    if (mode === 'spread' && b.best < 0.45 * N) continue;
    if (quality) return cand;
    if (!fallback) fallback = cand;
  }
  if (fallback) return fallback;
  throw new Error('cascade: no puzzle generated');
}

export function parsePicks(puzzle, submission) {
  if (!submission || typeof submission !== 'object' || !Array.isArray(submission.nodes)) throw new Error('submission.nodes must be an array');
  const ids = submission.nodes;
  if (ids.length !== puzzle.k) throw new Error(`pick exactly ${puzzle.k} nodes`);
  const n = puzzle.nodes.length;
  const seen = new Set();
  for (const i of ids) {
    if (!Number.isInteger(i) || i < 0 || i >= n) throw new Error('node id out of range');
    if (seen.has(i)) throw new Error('duplicate node');
    if (puzzle.mode === 'contain' && puzzle.sources.includes(i)) throw new Error('cannot immunize an outbreak source');
    seen.add(i);
  }
  return ids.slice().sort((a, b) => a - b);
}

export function validate(puzzle, secret, submission) {
  const ids = parsePicks(puzzle, submission);
  const r = simulate(puzzle, ids);
  const par = secret && secret.par ? secret.par : bestSubset(puzzle).best;
  const spread = puzzle.mode === 'spread';
  return {
    score: Math.min(1000, Math.round(1000 * r.value / par)),
    tiebreak: spread ? r.rounds : r.on,
    detail: spread
      ? { mode: 'spread', reached: r.value, of: puzzle.nodes.length, rounds: r.rounds, best: par }
      : { mode: 'contain', saved: r.value, of: puzzle.nodes.length, burned: r.on, best: par },
  };
}

export function reveal(puzzle, secret) {
  return { solution: secret ? secret.solution : bestSubset(puzzle).ids };
}
