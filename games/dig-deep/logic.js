// Dig Deep: turn-based cave. Tunnel through dirt, collect gems, reach the exit before the move budget runs out.
//
// Cells (one char each, row-major, W*H, border is always wall):
//   '#' wall   '.' dirt   ' ' empty   'o' rock   '*' gem   'E' exit
//   'O' rock that is falling   '+' gem that is falling   (falling = it dropped one cell on the previous tick)
//
// One turn = the player moves one step (U/D/L/R), then ONE gravity tick runs.
//   Player may enter dirt (cleared), empty, a gem (collected) or the exit (game ends at once, no tick).
//   Player may NOT enter walls or rocks (no pushing). Moving off the grid or after the game ended is illegal.
// Gravity tick, deterministic order: rows from BOTTOM to TOP, and within a row LEFT to RIGHT. For each rock/gem:
//   - if the cell below is empty (and the player is not there) it drops one cell and becomes "falling";
//   - else if the player is directly below and the object was ALREADY falling, the player is crushed (game over);
//   - otherwise it comes to rest (not falling). A resting object may sit on the player's head safely.
// Because rows are processed bottom-up, a stack of loose objects drops together in one tick.
// The exit acts as solid ground for objects. The game ends on exit, crush, or when the budget is spent.

export const meta = { id: 'dig-deep', hidden: false, crowd: false };

export const W = 9, H = 8;
const DIRS = { U: -W, D: W, L: -1, R: 1 };
const isObj = c => c === 'o' || c === '*' || c === 'O' || c === '+';
const isGem = c => c === '*' || c === '+';
const rest = c => (c === 'O' ? 'o' : c === '+' ? '*' : c);
const fall = c => (c === 'o' || c === 'O' ? 'O' : '+');

// Gravity tick on a mutable char array. Returns true if the player is crushed.
export function tick(g, p) {
  let crushed = false;
  for (let y = H - 2; y >= 0; y--) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x; const c = g[i];
      if (!isObj(c)) continue;
      const j = i + W;
      if (g[j] === ' ' && j !== p) { g[j] = fall(c); g[i] = ' '; }
      else if (j === p && (c === 'O' || c === '+')) { crushed = true; g[i] = rest(c); }
      else g[i] = rest(c);
    }
  }
  return crushed;
}

export function initState(puzzle) {
  return { g: puzzle.grid.split(''), p: puzzle.start, gems: 0, moves: 0, end: null };
}
// Pure move without throwing: returns a NEW state, or a string describing why the move is illegal.
export function tryStep(s, d, budget) {
  if (s.end) return 'game already over';
  if (s.moves >= budget) return 'move budget exhausted';
  const dd = DIRS[d]; if (dd === undefined) return 'bad move ' + d;
  const x = s.p % W;
  if ((d === 'L' && x === 0) || (d === 'R' && x === W - 1)) return 'off the grid';
  const t = s.p + dd; if (t < 0 || t >= W * H) return 'off the grid';
  const c = s.g[t];
  if (c === '#' || c === 'o' || c === 'O') return 'blocked';
  const g = s.g.slice(); let gems = s.gems;
  const moves = s.moves + 1;
  if (c === 'E') return { g, p: t, gems, moves, end: 'exit' };
  if (isGem(c)) gems++;
  g[t] = ' ';
  const crushed = tick(g, t);
  return { g, p: t, gems, moves, end: crushed ? 'crushed' : moves >= budget ? 'out' : null };
}
// Same, but throws on an illegal move.
export function step(s, d, budget) {
  const r = tryStep(s, d, budget);
  if (typeof r === 'string') throw new Error(r);
  return r;
}

function settle(g) { for (let k = 0; k < 40; k++) { const before = g.join(''); tick(g, -1); if (g.join('') === before) break; } for (let i = 0; i < g.length; i++) g[i] = rest(g[i]); }

// BFS over full states (grid incl. falling flags + player). Returns best gems reachable AT the exit within
// budget, min moves for that, and one witness move string. Exhaustive: returns null if the state cap is hit,
// and the generator rejects such caves, so par is always the true optimum.
export function solve(puzzle, cap = 30000) {
  const { budget } = puzzle; const total = puzzle.grid.split('').filter(isGem).length;
  const ex = puzzle.grid.indexOf('E'); const exX = ex % W, exY = (ex / W) | 0;
  const dist = p => Math.abs((p % W) - exX) + Math.abs(((p / W) | 0) - exY);
  const s0 = initState(puzzle); s0.path = '';
  let frontier = [s0];
  const seen = new Set([s0.g.join('') + s0.p]);
  let best = -1, bestMoves = 0, bestPath = null;
  for (let depth = 0; depth < budget && frontier.length; depth++) {
    const next = []; const left = budget - depth;
    for (const s of frontier) {
      if (dist(s.p) > left || total <= best) continue;
      for (const d of 'UDLR') {
        const ns = tryStep(s, d, budget); if (typeof ns === 'string') continue;
        if (ns.end === 'exit') { if (ns.gems > best) { best = ns.gems; bestMoves = ns.moves; bestPath = s.path + d; } continue; }
        if (ns.end) continue;
        const k = ns.g.join('') + ns.p;
        if (seen.has(k)) continue;
        seen.add(k); ns.path = s.path + d; next.push(ns);
        if (seen.size > cap) return null;
      }
    }
    frontier = next;
  }
  if (best < 0) return { gems: -1 };
  return { gems: best, moves: bestMoves, path: bestPath, states: seen.size };
}

export async function generate(ctx) {
  const { rng } = ctx;
  for (let attempt = 0; attempt < 200; attempt++) {
    const g = [];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (x === 0 || y === 0 || x === W - 1 || y === H - 1) { g.push('#'); continue; }
      const r = rng();
      g.push(r < 0.45 ? '.' : r < 0.60 ? ' ' : r < 0.76 ? 'o' : r < 0.88 ? '*' : '#');
    }
    settle(g);
    const cells = t => g.map((c, i) => (c === t ? i : -1)).filter(i => i >= 0);
    const top = [...cells('.'), ...cells(' ')].filter(i => ((i / W) | 0) <= 3);
    if (!top.length) continue;
    const start = rng.pick(top); g[start] = ' ';
    const far = [...cells('.'), ...cells(' ')].filter(i => ((i / W) | 0) >= 4 && Math.abs((i % W) - (start % W)) + Math.abs(((i / W) | 0) - ((start / W) | 0)) >= 6);
    if (!far.length) continue;
    const exit = rng.pick(far); g[exit] = 'E';
    const totalGems = g.filter(isGem).length;
    if (totalGems < 5) continue;
    const base = { w: W, h: H, grid: g.join(''), start, budget: 40 };
    // Shortest route to the exit (ignoring gems): BFS with a generous budget, stop at first exit.
    const d0 = shortestExit(base);
    if (d0 < 0 || d0 > 16) continue;
    const budget = d0 + rng.int(5, 8);
    const puzzle = { w: W, h: H, grid: g.join(''), start, budget, gems: totalGems };
    const sol = solve(puzzle);
    if (!sol || sol.gems < 3) continue;
    return { puzzle, secret: { path: sol.path }, par: { gems: sol.gems, moves: sol.moves } };
  }
  throw new Error('dig-deep: no cave generated');
}

function shortestExit(puzzle) {
  let frontier = [initState(puzzle)]; const seen = new Set([frontier[0].g.join('') + frontier[0].p]);
  for (let depth = 0; depth < puzzle.budget && frontier.length; depth++) {
    const next = [];
    for (const s of frontier) for (const d of 'UDLR') {
      const ns = tryStep(s, d, puzzle.budget); if (typeof ns === 'string') continue;
      if (ns.end === 'exit') return ns.moves;
      if (ns.end) continue;
      const k = ns.g.join('') + ns.p; if (seen.has(k)) continue; seen.add(k); next.push(ns);
      if (seen.size > 8000) return -1;
    }
    frontier = next;
  }
  return -1;
}

// submission: { moves: 'RRDL...' }  (U/D/L/R). The run may end early (crush/out); extra moves after the end are illegal.
export function replay(puzzle, moves) {
  if (typeof moves !== 'string' || !/^[UDLR]*$/.test(moves)) throw new Error('moves must be a U/D/L/R string');
  if (moves.length > puzzle.budget) throw new Error('over the move budget');
  let s = initState(puzzle);
  for (const d of moves) s = step(s, d, puzzle.budget);
  return s;
}

export function validate(puzzle, secret, submission) {
  if (!submission || typeof submission !== 'object') throw new Error('bad submission');
  const s = replay(puzzle, submission.moves);
  const target = puzzleParFromSecret(puzzle, secret);
  const exited = s.end === 'exit';
  const frac = target > 0 ? s.gems / target : 0;
  // Exiting is required for full credit: a run that never reaches the exit is capped at 500.
  const score = exited ? Math.min(1000, Math.round(1000 * frac)) : Math.min(500, Math.round(500 * frac));
  return { score, tiebreak: s.moves, detail: { gems: s.gems, moves: s.moves, budget: puzzle.budget, result: s.end || 'stopped' } };
}

// The par gem count is recomputed from the stored witness path (secret is server-only).
function puzzleParFromSecret(puzzle, secret) {
  if (!secret || typeof secret.path !== 'string') throw new Error('missing secret');
  return replay(puzzle, secret.path).gems;
}

export function reveal(puzzle, secret) { return { path: secret.path }; }
