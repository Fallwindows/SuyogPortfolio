// Homing Sequence (#11): find one command string that sends a robot home from every open cell.
// Par = shortest synchronizing word ending at the goal, found by BFS over subsets of cells (bitmasks).
export const meta = { id: 'homing-sequence', hidden: false, crowd: false };

export const DIRS = ['U', 'D', 'L', 'R'];
const DR = { U: -1, D: 1, L: 0, R: 0 };
const DC = { U: 0, D: 0, L: -1, R: 1 };
export const MAX_LEN = 200;
const PAR_MIN = 8, PAR_MAX = 26, MAX_ATTEMPTS = 80;

export const isOpen = (puzzle, r, c) =>
  r >= 0 && c >= 0 && r < puzzle.h && c < puzzle.w && puzzle.grid[r][c] === '.';

// One robot, one command. Bumping into a wall or the edge leaves it in place.
export function stepCell(puzzle, r, c, d) {
  const nr = r + DR[d], nc = c + DC[d];
  return isOpen(puzzle, nr, nc) ? [nr, nc] : [r, c];
}

export function openCells(puzzle) {
  const out = [];
  for (let r = 0; r < puzzle.h; r++) for (let c = 0; c < puzzle.w; c++) if (puzzle.grid[r][c] === '.') out.push([r, c]);
  return out;
}

// Run a full command string from every open cell. Returns final [r,c] per start cell (row-major order).
export function runAll(puzzle, moves) {
  const pos = openCells(puzzle);
  for (const d of moves) for (let i = 0; i < pos.length; i++) pos[i] = stepCell(puzzle, pos[i][0], pos[i][1], d);
  return pos;
}

export function distinctCount(pos) {
  return new Set(pos.map(([r, c]) => r * 64 + c)).size;
}

// ---------- generation ----------

// Grow a tree-like maze of n cells inside w x h, then add a few loop cells. Cells are open ('.') or wall ('#').
function carve(rng, w, h, n, loops) {
  const open = Array.from({ length: h }, () => Array(w).fill(false));
  const nb = (r, c) => [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]].filter(([a, b]) => a >= 0 && b >= 0 && a < h && b < w);
  const openNb = (r, c) => nb(r, c).filter(([a, b]) => open[a][b]).length;
  let r0 = rng.int(0, h - 1), c0 = rng.int(0, w - 1);
  open[r0][c0] = true; let count = 1;
  // Tree growth: only add cells touching exactly one open cell (corridors and branches, no rooms).
  for (let guard = 0; count < n - loops && guard < 400; guard++) {
    const cand = [];
    for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) if (!open[r][c] && openNb(r, c) === 1) cand.push([r, c]);
    if (!cand.length) break;
    const [r, c] = rng.pick(cand); open[r][c] = true; count++;
  }
  // A few loop cells (touching two or more open cells) so it isn't a pure tree.
  for (let guard = 0; count < n && guard < 100; guard++) {
    const cand = [];
    for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) if (!open[r][c] && openNb(r, c) >= 2) cand.push([r, c]);
    if (!cand.length) break;
    const [r, c] = rng.pick(cand); open[r][c] = true; count++;
  }
  // Crop to the bounding box of open cells so no row or column is all wall.
  const rows = open.map((row, r) => (row.some(Boolean) ? r : -1)).filter(r => r >= 0);
  const cols = [...Array(w).keys()].filter(c => open.some(row => row[c]));
  return rows.map(r => cols.map(c => (open[r][c] ? '.' : '#')).join(''));
}

// Reused BFS buffers (sized for n <= 20 cells).
let VIS = null, PAR = null, ACT = null, Q = null;
function buffers(size) {
  if (!VIS || VIS.length < size) { VIS = new Uint8Array(size); PAR = new Int32Array(size); ACT = new Uint8Array(size); Q = new Int32Array(size); }
  else VIS.fill(0, 0, size);
}

// Shortest word mapping the set of all open cells to exactly {goal}. Returns the word or null.
export function solve(puzzle) {
  const cells = openCells(puzzle);
  const n = cells.length;
  if (n > 20) throw new Error('maze too large for subset BFS');
  const idx = new Map(cells.map(([r, c], i) => [r * 64 + c, i]));
  const next = DIRS.map(d => cells.map(([r, c]) => { const [a, b] = stepCell(puzzle, r, c, d); return idx.get(a * 64 + b); }));
  // Chunk lookup tables: image of a 10-bit slice of the set under each direction.
  const tbl = DIRS.map((_, d) => [0, 1].map(ch => {
    const t = new Int32Array(1024);
    for (let v = 1; v < 1024; v++) {
      const low = v & -v; const b = 31 - Math.clz32(low); const i = ch * 10 + b;
      t[v] = t[v ^ low] | (i < n ? 1 << next[d][i] : 0);
    }
    return t;
  }));
  const size = 1 << n, full = size - 1;
  const goalI = idx.get(puzzle.goal[0] * 64 + puzzle.goal[1]);
  const target = 1 << goalI;
  buffers(size);
  let head = 0, tail = 0;
  Q[tail++] = full; VIS[full] = 1; PAR[full] = -1;
  let found = full === target;
  while (!found && head < tail) {
    const s = Q[head++];
    for (let d = 0; d < 4; d++) {
      const t = tbl[d][0][s & 1023] | tbl[d][1][(s >>> 10) & 1023];
      if (VIS[t]) continue;
      VIS[t] = 1; PAR[t] = s; ACT[t] = d; Q[tail++] = t;
      if (t === target) { found = true; break; }
    }
  }
  if (!found) return null;
  let word = '';
  for (let s = target; PAR[s] !== -1; s = PAR[s]) word = DIRS[ACT[s]] + word;
  return word;
}

export async function generate(ctx) {
  const { rng } = ctx;
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const W = rng.int(5, 7), H = rng.int(5, 7);
    const n = rng.int(12, Math.min(20, Math.floor(W * H * 0.6)));
    const loops = rng.int(0, 3);
    const grid = carve(rng, W, H, n, loops);
    const w = grid[0].length, h = grid.length;
    const cells = [];
    for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) if (grid[r][c] === '.') cells.push([r, c]);
    if (cells.length < 12 || cells.length > 20) continue;
    const goal = rng.pick(cells);
    const puzzle = { w, h, grid, goal };
    const word = solve(puzzle);
    if (!word || word.length < PAR_MIN || word.length > PAR_MAX) continue;
    return { puzzle, secret: { par: word.length, solution: word }, par: word.length };
  }
  // Deterministic fallback (verified synchronizing) if every attempt is rejected.
  const puzzle = { w: 5, h: 5, grid: ['..#..', '.....', '#.#.#', '...#.', '#....'], goal: [4, 4] };
  const word = solve(puzzle);
  return { puzzle, secret: { par: word.length, solution: word }, par: word.length };
}

export function parseMoves(submission) {
  if (!submission || typeof submission !== 'object') throw new Error('submission must be an object');
  const m = submission.moves;
  if (typeof m !== 'string' || !/^[UDLR]+$/.test(m)) throw new Error('moves must be a non-empty string of U, D, L, R');
  if (m.length > MAX_LEN) throw new Error('too many moves');
  return m;
}

export function validate(puzzle, secret, submission) {
  const moves = parseMoves(submission);
  const end = runAll(puzzle, moves);
  const [gr, gc] = puzzle.goal;
  const home = end.filter(([r, c]) => r === gr && c === gc).length;
  if (home !== end.length) throw new Error(`not a homing sequence: ${end.length - home} start cells do not end at the goal`);
  const par = secret && secret.par ? secret.par : solve(puzzle).length;
  return {
    score: Math.min(1000, Math.round(1000 * par / moves.length)),
    tiebreak: moves.length,
    detail: { length: moves.length, par },
  };
}

export function reveal(puzzle, secret) {
  return { solution: secret ? secret.solution : solve(puzzle) };
}
