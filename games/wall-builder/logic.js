// Wall Builder: place a fixed set of wall pieces (polyominoes) on a map to seal castles off from the map edge.
//
// Map cells (row-major string, W*H):  '.' grass (buildable)   '^' crag (natural wall, blocks)   '~' water (open, not buildable)
//                                     '1'..'3' castle with that many towers (open, not buildable)
// Enclosure rule: a flood fill starts from every open map-edge cell and spreads up/down/left/right (4-connected)
// through every cell that is not a wall piece or a crag. Any castle the flood cannot reach is enclosed and scores its
// tower count. Diagonal gaps between walls do NOT leak. Pieces may be rotated and flipped freely, used in any order,
// and any piece may be left unused (fewer pieces used breaks ties).
//
// Submission: { placements: [ { piece: <index into puzzle.pieces>, cells: [[x,y], ...] }, ... ] }

export const meta = { id: 'wall-builder', hidden: false, crowd: false };
export const W = 10, H = 10;

const key = (x, y) => y * W + x;
export function normalize(cells) {
  const mx = Math.min(...cells.map(c => c[0])), my = Math.min(...cells.map(c => c[1]));
  return cells.map(([x, y]) => [x - mx, y - my]).sort((a, b) => a[1] - b[1] || a[0] - b[0]);
}
const sig = cells => normalize(cells).map(c => c.join(',')).join(';');
export const rotate = cells => normalize(cells.map(([x, y]) => [-y, x]));
export const flip = cells => normalize(cells.map(([x, y]) => [-x, y]));
export function orientations(cells) {
  const out = []; const seen = new Set(); let c = normalize(cells);
  for (let f = 0; f < 2; f++) {
    for (let r = 0; r < 4; r++) { const s = sig(c); if (!seen.has(s)) { seen.add(s); out.push(c); } c = rotate(c); }
    c = flip(c);
  }
  return out;
}

// walls: Set/array of occupied cell keys. Returns { outside: Uint8Array (1 = reached by flood), value, enclosed: [castle keys] }
export function evaluate(map, walls) {
  const wall = new Uint8Array(W * H); for (const k of walls) wall[k] = 1;
  const block = k => wall[k] || map[k] === '^';
  const out = new Uint8Array(W * H); const st = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (x && y && x < W - 1 && y < H - 1) continue;
    const k = key(x, y); if (!block(k) && !out[k]) { out[k] = 1; st.push(k); }
  }
  while (st.length) {
    const k = st.pop(); const x = k % W, y = (k / W) | 0;
    for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      const n = key(nx, ny); if (out[n] || block(n)) continue; out[n] = 1; st.push(n);
    }
  }
  let value = 0; const enclosed = [];
  for (let k = 0; k < W * H; k++) if (/[1-9]/.test(map[k]) && !out[k]) { value += +map[k]; enclosed.push(k); }
  return { outside: out, value, enclosed };
}

// Validate placements against the puzzle; returns the set of wall keys. Throws on anything illegal.
export function applyPlacements(puzzle, placements) {
  if (!Array.isArray(placements)) throw new Error('placements must be an array');
  if (placements.length > puzzle.pieces.length) throw new Error('too many placements');
  const used = new Set(); const walls = new Set();
  for (const p of placements) {
    if (!p || typeof p !== 'object') throw new Error('bad placement');
    const i = p.piece;
    if (!Number.isInteger(i) || i < 0 || i >= puzzle.pieces.length) throw new Error('bad piece index');
    if (used.has(i)) throw new Error('piece used twice');
    used.add(i);
    const shape = puzzle.pieces[i];
    if (!Array.isArray(p.cells) || p.cells.length !== shape.length) throw new Error('wrong cell count');
    for (const c of p.cells) {
      if (!Array.isArray(c) || c.length !== 2 || !Number.isInteger(c[0]) || !Number.isInteger(c[1])) throw new Error('bad cell');
      if (c[0] < 0 || c[1] < 0 || c[0] >= W || c[1] >= H) throw new Error('cell off the map');
      const k = key(c[0], c[1]);
      if (puzzle.map[k] !== '.') throw new Error('cell not buildable');
      if (walls.has(k)) throw new Error('overlapping walls');
      walls.add(k);
    }
    const s = sig(p.cells);
    if (!orientations(shape).some(o => sig(o) === s)) throw new Error('cells do not match the piece shape');
  }
  return walls;
}

export function validate(puzzle, secret, submission) {
  if (!submission || typeof submission !== 'object') throw new Error('bad submission');
  const walls = applyPlacements(puzzle, submission.placements);
  const { value } = evaluate(puzzle.map, walls);
  if (!secret || !Array.isArray(secret.placements)) throw new Error('missing secret');
  const par = evaluate(puzzle.map, applyPlacements(puzzle, secret.placements)).value;
  const score = par > 0 ? Math.min(1000, Math.round(1000 * value / par)) : 0;
  return { score, tiebreak: submission.placements.length, detail: { towers: value, pieces: submission.placements.length } };
}

export function reveal(puzzle, secret) { return { placements: secret.placements }; }

// ---------- generation ----------
const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const EXTRA = [ // decoy shapes: T, S, L, O, I3, V
  [[0, 0], [1, 0], [2, 0], [1, 1]], [[1, 0], [2, 0], [0, 1], [1, 1]], [[0, 0], [0, 1], [0, 2], [1, 2]],
  [[0, 0], [1, 0], [0, 1], [1, 1]], [[0, 0], [1, 0], [2, 0]], [[0, 0], [0, 1], [1, 1]],
];

function ringOf(region, withCorners) {
  const inR = new Set(region); const ring = new Set();
  for (const k of region) {
    const x = k % W, y = (k / W) | 0;
    for (const [dx, dy] of N4) { const n = key(x + dx, y + dy); if (!inR.has(n)) ring.add(n); }
  }
  if (withCorners) for (const k of withCorners) if (!inR.has(k)) ring.add(k);
  return ring;
}
const rect = (x0, y0, x1, y1) => { const r = []; for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) r.push(key(x, y)); return r; };

// Cover every `need` cell with pieces (exact shapes, any orientation), cells must be grass, not in `forbid`.
// Deterministic DFS with a node cap. Returns placements or null.
function cover(map, pieces, need, forbid, budget, perCall = 6000) {
  const lim = Math.min(budget.n, perCall);
  const needArr = [...need].sort((a, b) => a - b);
  const total = pieces.reduce((a, p) => a + p.length, 0);
  if (needArr.length > total) return null;
  // Per piece: list of (orientation, anchor) offset lists; identical shapes are tried once per node.
  const canon = pieces.map(p => orientations(p).map(sig).sort()[0]);
  const offs = pieces.map(p => { const l = []; for (const o of orientations(p)) for (const [ax, ay] of o) l.push(o.map(([x, y]) => [x - ax, y - ay])); return l; });
  const block = new Uint8Array(W * H);
  for (let k = 0; k < W * H; k++) if (map[k] !== '.' || forbid.has(k)) block[k] = 1;
  const used = new Uint8Array(pieces.length); const out = [];
  let nodes = 0, left = needArr.length;
  function rec(remCells) {
    if (++nodes > lim) return null;
    if (left === 0) return out.slice();
    if (left > remCells) return null;
    let t = -1; for (const k of needArr) if (!block[k]) { t = k; break; }
    const tx = t % W, ty = (t / W) | 0; const tried = new Set();
    for (let i = 0; i < pieces.length; i++) {
      if (used[i] || tried.has(canon[i])) continue; tried.add(canon[i]);
      for (const o of offs[i]) {
        let ok = true; const ks = [];
        for (const [dx, dy] of o) { const x = tx + dx, y = ty + dy; if (x < 0 || y < 0 || x >= W || y >= H) { ok = false; break; } const k = y * W + x; if (block[k]) { ok = false; break; } ks.push(k); }
        if (!ok) continue;
        let hit = 0; for (const k of ks) { block[k] = 1; if (need.has(k)) hit++; }
        used[i] = 1; left -= hit; out.push({ piece: i, cells: ks.map(k => [k % W, (k / W) | 0]) });
        const r = rec(remCells - ks.length);
        if (r) return r;
        out.pop(); used[i] = 0; left += hit; for (const k of ks) block[k] = 0;
        if (nodes > lim) return null;
      }
    }
    return null;
  }
  const r = rec(total);
  budget.n -= nodes;
  return r;
}

function buildAttempt(rng) {
  const map = new Array(W * H).fill('.');
  const n = rng.int(3, 4); const castles = [];
  for (let t = 0; t < 200 && castles.length < n; t++) {
    const x = rng.int(2, W - 3), y = rng.int(2, H - 3);
    if (castles.every(c => Math.max(Math.abs(c.x - x), Math.abs(c.y - y)) >= 3)) castles.push({ x, y, v: rng.int(1, 3) });
  }
  if (castles.length < 3) return null;
  castles.forEach(c => { map[key(c.x, c.y)] = String(c.v); });
  // Planted solution: a rectangle around two castles.
  const a = rng.int(0, castles.length - 1); let b = rng.int(0, castles.length - 2); if (b >= a) b++;
  const A = castles[a], B = castles[b];
  const x0 = Math.max(1, Math.min(A.x, B.x) - rng.int(0, 1)), x1 = Math.min(W - 2, Math.max(A.x, B.x) + rng.int(0, 1));
  const y0 = Math.max(1, Math.min(A.y, B.y) - rng.int(0, 1)), y1 = Math.min(H - 2, Math.max(A.y, B.y) + rng.int(0, 1));
  const region = rect(x0, y0, x1, y1);
  const corners = [[x0 - 1, y0 - 1], [x1 + 1, y0 - 1], [x0 - 1, y1 + 1], [x1 + 1, y1 + 1]].filter(() => rng.chance(0.75)).map(([x, y]) => key(x, y));
  const ring = ringOf(region, corners);
  if ([...ring].some(k => map[k] !== '.')) return null;
  // Obstacles: crags (some on the ring, which saves pieces) and a little water away from the ring.
  const ringArr = [...ring].sort((p, q) => p - q);
  for (let i = rng.int(1, 2); i > 0; i--) map[rng.pick(ringArr)] = '^';
  for (let i = rng.int(2, 4); i > 0; i--) { const k = rng.int(0, W * H - 1); if (map[k] === '.' && !ring.has(k)) map[k] = '^'; }
  for (let i = rng.int(4, 8); i > 0; i--) { const k = rng.int(0, W * H - 1); if (map[k] === '.' && !ring.has(k)) map[k] = '~'; }
  // Cut the ring into pieces by random growth inside each connected run.
  const left = new Set(ringArr.filter(k => map[k] === '.')); const pieces = [];
  while (left.size) {
    const s = Math.min(...left); const cells = [s]; left.delete(s);
    const size = rng.int(2, 5);
    while (cells.length < size) {
      const opts = [];
      for (const c of cells) for (const [dx, dy] of N4) { const x = (c % W) + dx, y = ((c / W) | 0) + dy; const k = key(x, y); if (x >= 0 && y >= 0 && x < W && y < H && left.has(k) && !opts.includes(k)) opts.push(k); }
      if (!opts.length) break;
      const k = rng.pick(opts.sort((p, q) => p - q)); cells.push(k); left.delete(k);
    }
    pieces.push(cells.map(k => [k % W, (k / W) | 0]));
  }
  for (let i = rng.int(1, 2); i > 0; i--) pieces.push(rng.pick(EXTRA));
  // Show each piece in a random orientation and shuffle the order.
  let shown = pieces.map(p => { let o = normalize(p); for (let r = rng.int(0, 3); r > 0; r--) o = rotate(o); return rng.chance(0.5) ? flip(o) : o; });
  shown = rng.shuffle(shown);
  if (shown.length > 9 || shown.length < 4) return null;
  return { map: map.join(''), pieces: shown, castles, plantedRegion: region, plantedCorners: corners };
}

// Offline par search: for castle subsets (best value first), try enclosing them with axis-aligned rectangles
// (one shared rectangle, or one per castle) of every margin, and tile the needed ring with the real pieces.
function search(puzzle, budget) {
  const { map, pieces } = puzzle;
  const castles = []; for (let k = 0; k < W * H; k++) if (/[1-9]/.test(map[k])) castles.push({ x: k % W, y: (k / W) | 0, v: +map[k] });
  const subsets = [];
  for (let m = 1; m < 1 << castles.length; m++) { const s = castles.filter((_, i) => m >> i & 1); subsets.push({ s, v: s.reduce((a, c) => a + c.v, 0) }); }
  subsets.sort((p, q) => q.v - p.v || p.s.length - q.s.length);
  let best = { value: 0, placements: [] };
  const tryRegions = regions => {
    const all = new Set(regions.flat());
    const ring = new Set(); for (const r of regions) for (const k of ringOf(r)) if (!all.has(k)) ring.add(k);
    for (const k of ring) if (map[k] !== '.' && map[k] !== '^') return;
    const need = new Set([...ring].filter(k => map[k] === '.'));
    const pl = cover(map, pieces, need, all, budget);
    if (!pl) return;
    const v = evaluate(map, pl.flatMap(p => p.cells.map(([x, y]) => key(x, y)))).value;
    if (v > best.value || (v === best.value && pl.length < best.placements.length)) best = { value: v, placements: pl };
  };
  const rectsAround = cs => {
    const out = []; const bx0 = Math.min(...cs.map(c => c.x)), bx1 = Math.max(...cs.map(c => c.x));
    const by0 = Math.min(...cs.map(c => c.y)), by1 = Math.max(...cs.map(c => c.y));
    for (let m = 0; m < 16; m++) {
      const x0 = bx0 - (m & 1), x1 = bx1 + (m >> 1 & 1), y0 = by0 - (m >> 2 & 1), y1 = by1 + (m >> 3 & 1);
      if (x0 < 1 || y0 < 1 || x1 > W - 2 || y1 > H - 2) continue;
      out.push(rect(x0, y0, x1, y1));
    }
    return out;
  };
  for (const { s, v } of subsets) {
    if (v < best.value || budget.n <= 0) continue;
    for (const r of rectsAround(s)) { if (budget.n <= 0) break; tryRegions([r]); }
    if (s.length > 1 && s.length <= 3) {
      const opts = s.map(c => rectsAround([c]).slice(0, 4));
      const combo = (i, acc) => { if (budget.n <= 0) return; if (i === opts.length) return tryRegions(acc); for (const r of opts[i]) combo(i + 1, [...acc, r]); };
      combo(0, []);
    }
  }
  return best;
}

export async function generate(ctx) {
  const { rng } = ctx;
  for (let attempt = 0; attempt < 100; attempt++) {
    const a = buildAttempt(rng); if (!a) continue;
    const puzzle = { w: W, h: H, map: a.map, pieces: a.pieces };
    // Planted solution, recovered with the real pieces (verifies it is buildable).
    const planted = new Set(a.plantedRegion);
    const need = new Set([...ringOf(a.plantedRegion, a.plantedCorners)].filter(k => a.map[k] === '.'));
    const base = cover(a.map, a.pieces, need, planted, { n: 20000 }, 20000);
    if (!base) continue;
    const baseVal = evaluate(a.map, base.flatMap(p => p.cells.map(([x, y]) => key(x, y)))).value;
    const best = search(puzzle, { n: 300000 });
    const pick = best.value > baseVal || (best.value === baseVal && best.placements.length < base.length) ? best : { value: baseVal, placements: base };
    if (pick.value < 2) continue;
    return { puzzle, secret: { placements: pick.placements }, par: { towers: pick.value, pieces: pick.placements.length } };
  }
  throw new Error('wall-builder: no map generated');
}
