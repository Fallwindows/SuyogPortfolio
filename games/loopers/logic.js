// Loopers (#18): team up with your own past selves. Record a loop, then replay it as a ghost while you act again.
// Isomorphic, pure, deterministic. The UI and the server both run simulate() below.
//
// ---------------------------------------------------------------------------------------------
// WORLD
//   Grid rows of chars: '#' wall, '.' floor, 'a'..'c' buttons, 'A'..'C' doors. Start and exit are given as
//   coordinates (both on floor). Outside the grid is wall. Door X is OPEN while any body (the live player
//   or any ghost) stands on button x, else CLOSED.
//
// SUBMISSION   { loops: ['RRDW', 'UUL...', ...] }   1..maxLoops strings over U D L R W (W = wait),
//   each at most maxSteps (15) long. Loop k is played with ghosts replaying loops 0..k-1.
//
// ORDER OF OPERATIONS
//   For each loop k = 0..n-1:
//     All bodies (ghosts 0..k-1, then the live player k) start on the start cell. The loop lasts
//     len(loops[k]) steps. For step s = 1..len:
//       1. DOORS: compute which doors are open from where every body stands at the START of the step.
//       2. MOVE: every body takes its s-th action (a ghost whose recording is shorter WAITS, which is how a
//          ghost keeps holding a button). The target cell must be inside the grid, not a wall, and not a
//          door that was closed in step 1; otherwise the body stays put. Bodies never block each other,
//          so the update order (ghosts by loop index, then the player) cannot change the outcome.
//       3. A door that closes on a body standing in it does not hurt it; the body may walk out.
//       4. EXIT: if the live player now stands on the exit, the loop (and the game) ends here.
//   Ghosts replay ACTIONS, not positions: if a door is closed for a ghost this time, it bumps and stays,
//   and its later moves continue from wherever it actually is.
//   Rules enforced by validate (throw): only the LAST loop may reach the exit, it must reach it on its
//   final action (no moves after the exit), and it must reach it at all.
//
// SCORE   steps = total actions over all loops (waits count).
//   score = round(1000 * min(1, parSteps/steps) * (1 - 0.15 * max(0, loops - parLoops)))
//   tiebreak = loops * 1000 + steps (lower is better).
// ---------------------------------------------------------------------------------------------

export const meta = { id: 'loopers', hidden: false, crowd: false };
export const MOVES = { U: [0, -1], D: [0, 1], L: [-1, 0], R: [1, 0], W: [0, 0] };
const MAX_STEPS = 15, MAX_LOOPS = 3;

const isDoor = c => c >= 'A' && c <= 'C';
const isButton = c => c >= 'a' && c <= 'c';
export const cellAt = (p, x, y) => (x < 0 || y < 0 || x >= p.w || y >= p.h) ? '#' : p.rows[y][x];

export function openDoors(p, bodies) {
  const open = {};
  for (const b of bodies) { const c = cellAt(p, b.x, b.y); if (isButton(c)) open[c.toUpperCase()] = true; }
  return open;
}
function canEnter(p, x, y, open) {
  const c = cellAt(p, x, y);
  if (c === '#') return false;
  if (isDoor(c) && !open[c]) return false;
  return true;
}

// Shape check. THROWS on malformed input; returns the loops array.
export function checkLoops(p, submission) {
  if (!submission || typeof submission !== 'object') throw new Error('submission must be an object');
  const L = submission.loops;
  if (!Array.isArray(L) || L.length < 1 || L.length > p.maxLoops) throw new Error(`loops must be 1..${p.maxLoops} move lists`);
  for (const s of L) {
    if (typeof s !== 'string' || s.length > p.maxSteps || !/^[UDLRW]*$/.test(s)) throw new Error(`each loop is at most ${p.maxSteps} of U D L R W`);
  }
  return L;
}

// Simulate loops. Returns { frames: [[{bodies:[{x,y}], open}] per loop], reached, reachedLoop, reachedStep }.
// frames[k][s] = state after step s of loop k (s = 0 is the start). bodies: ghosts in order, player last.
// strict: throw on rule violations (exit before the last loop, moves after the exit, never reaching it).
export function simulate(p, loops, strict = false) {
  const frames = [];
  let reached = false, reachedLoop = -1, reachedStep = -1;
  for (let k = 0; k < loops.length; k++) {
    const bodies = [];
    for (let i = 0; i <= k; i++) bodies.push({ x: p.start.x, y: p.start.y });
    const fr = [{ bodies: bodies.map(b => ({ ...b })), open: openDoors(p, bodies) }];
    const len = loops[k].length;
    for (let s = 0; s < len; s++) {
      const open = openDoors(p, bodies);                       // 1. doors from start-of-step positions
      for (let i = 0; i <= k; i++) {                            // 2. everyone moves
        const m = loops[i][s] || 'W';
        const [dx, dy] = MOVES[m];
        const nx = bodies[i].x + dx, ny = bodies[i].y + dy;
        if ((dx || dy) && canEnter(p, nx, ny, open)) { bodies[i].x = nx; bodies[i].y = ny; }
      }
      fr.push({ bodies: bodies.map(b => ({ ...b })), open: openDoors(p, bodies) });
      const me = bodies[k];
      if (me.x === p.exit.x && me.y === p.exit.y) {             // 4. exit
        if (strict && k < loops.length - 1) throw new Error(`loop ${k + 1} reached the exit; only the last loop may`);
        if (strict && s < len - 1) throw new Error(`loop ${k + 1} has moves after reaching the exit`);
        reached = true; reachedLoop = k; reachedStep = s + 1;
        break;
      }
    }
    frames.push(fr);
    if (reached) break;
  }
  if (strict && !reached) throw new Error('the last loop never reaches the exit');
  return { frames, reached, reachedLoop, reachedStep };
}

export function scoreOf(par, loops, steps) {
  const extra = Math.max(0, loops - par.loops);
  return Math.max(0, Math.round(1000 * Math.min(1, par.steps / Math.max(1, steps)) * (1 - 0.15 * extra)));
}

// ---------------------------------------------------------------- generation
// A braided maze is carved; doors are placed on choke points of the start->exit route and buttons in the
// region still reachable with the doors shut. The known solution is: one loop per button (walk there and
// stay), then a final loop to the exit, each loop the shortest path with the fewest leading waits that
// works in the real simulation. Checks: the solution passes strict validation, and no single loop can
// ever reach the exit (BFS over the player's cell, doors opened only by the player himself).
const N = 9; // grid size, maze nodes on odd coordinates

function carve(rng) {
  const g = Array.from({ length: N }, () => Array(N).fill('#'));
  const nodes = [];
  for (let y = 1; y < N; y += 2) for (let x = 1; x < N; x += 2) nodes.push([x, y]);
  const seen = new Set();
  const stack = [rng.pick(nodes)];
  seen.add(stack[0].join());
  g[stack[0][1]][stack[0][0]] = '.';
  while (stack.length) {
    const [x, y] = stack[stack.length - 1];
    const nb = [[2, 0], [-2, 0], [0, 2], [0, -2]].map(([dx, dy]) => [x + dx, y + dy]).filter(([a, b]) => a > 0 && b > 0 && a < N && b < N && !seen.has(a + ',' + b));
    if (!nb.length) { stack.pop(); continue; }
    const [a, b] = rng.pick(nb);
    g[(y + b) / 2][(x + a) / 2] = '.'; g[b][a] = '.';
    seen.add(a + ',' + b); stack.push([a, b]);
  }
  // braid: knock out a few interior walls between nodes for alternative routes
  const walls = [];
  for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) if (g[y][x] === '#' && ((x % 2 === 0 && y % 2 === 1) || (x % 2 === 1 && y % 2 === 0))) walls.push([x, y]);
  for (let i = rng.int(1, 3); i > 0 && walls.length; i--) { const [x, y] = walls.splice(rng.int(0, walls.length - 1), 1)[0]; g[y][x] = '.'; }
  // open the outer ring sometimes so the edge rows/cols are playable too
  return g;
}

function bfs(p, from, open, blocked = () => false) {
  const dist = new Map(), prev = new Map();
  const key = (x, y) => y * p.w + x;
  dist.set(key(from.x, from.y), 0);
  const q = [[from.x, from.y]];
  while (q.length) {
    const [x, y] = q.shift();
    for (const m of 'UDLR') {
      const [dx, dy] = MOVES[m]; const nx = x + dx, ny = y + dy, k = key(nx, ny);
      if (dist.has(k) || !canEnter(p, nx, ny, open) || blocked(nx, ny)) continue;
      dist.set(k, dist.get(key(x, y)) + 1); prev.set(k, [x, y, m]); q.push([nx, ny]);
    }
  }
  const path = to => {
    let k = key(to.x, to.y); if (!dist.has(k)) return null;
    let s = '';
    while (prev.has(k)) { const [x, y, m] = prev.get(k); s = m + s; k = key(x, y); }
    return s;
  };
  return { dist, path, key };
}

// Can one body alone reach the exit (doors opened only by standing on their own button)? State = cell.
export function soloReachable(p) {
  const seen = new Set([p.start.y * p.w + p.start.x]);
  const q = [[p.start.x, p.start.y]];
  while (q.length) {
    const [x, y] = q.shift();
    if (x === p.exit.x && y === p.exit.y) return true;
    const open = openDoors(p, [{ x, y }]);
    for (const m of 'UDLR') {
      const [dx, dy] = MOVES[m]; const nx = x + dx, ny = y + dy;
      if (!canEnter(p, nx, ny, open) || seen.has(ny * p.w + nx)) continue;
      seen.add(ny * p.w + nx); q.push([nx, ny]);
    }
  }
  return false;
}

function buildSolution(p, targets) {
  const loops = [];
  const openSoFar = {};
  for (let i = 0; i < targets.length; i++) {
    const T = targets[i];
    const path = bfs(p, p.start, openSoFar).path(T);
    if (path === null) return null;
    let ok = null;
    for (let w = 0; path.length + w <= p.maxSteps && !ok; w++) {
      const cand = 'W'.repeat(w) + path;
      const r = simulate(p, [...loops, cand]);
      const last = r.frames[r.frames.length - 1];
      const me = last[last.length - 1].bodies[i];
      const isLast = i === targets.length - 1;
      if (isLast ? (r.reached && r.reachedLoop === i && r.reachedStep === cand.length) : (!r.reached && me.x === T.x && me.y === T.y)) ok = cand;
    }
    if (!ok) return null;
    loops.push(ok);
    const c = cellAt(p, T.x, T.y); if (isButton(c)) openSoFar[c.toUpperCase()] = true;
  }
  return loops;
}

function attempt(rng) {
  const g = carve(rng);
  const p = { w: N, h: N, rows: null, start: null, exit: null, maxLoops: MAX_LOOPS, maxSteps: MAX_STEPS };
  const nodes = [];
  for (let y = 1; y < N; y += 2) for (let x = 1; x < N; x += 2) nodes.push({ x, y });
  const S = rng.pick(nodes);
  p.rows = g.map(r => r.join(''));
  p.start = S;
  const d0 = bfs(p, S, {});
  const far = nodes.filter(n => { const d = d0.dist.get(d0.key(n.x, n.y)); return d >= 6 && d <= 12; });
  if (!far.length) return null;
  const E = rng.pick(far); p.exit = E;
  const kind = rng.pick(['one', 'chain', 'series']);
  const adj = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y) <= 1;
  const set = (c, ch) => { g[c.y][c.x] = ch; p.rows = g.map(r => r.join('')); };
  const pathCells = (from, to, open) => {
    const s = bfs(p, from, open).path(to); if (s === null) return null;
    const cells = []; let x = from.x, y = from.y;
    for (const m of s) { x += MOVES[m][0]; y += MOVES[m][1]; cells.push({ x, y }); }
    return cells;
  };
  // Choose a choke cell on the route from->to (closing it disconnects them), away from the ends.
  const choke = (from, to, open, avoid) => {
    const cells = (pathCells(from, to, open) || []).filter(c => !adj(c, from) && !adj(c, to) && !avoid.some(a => adj(a, c)));
    const ok = cells.filter(c => { const k = c.y * N + c.x; return !bfs(p, from, open, (x, y) => y * N + x === k).dist.has(to.y * N + to.x); });
    return ok.length ? rng.pick(ok) : null;
  };
  // A button: reachable now (with `open`), not on start/exit, not next to any door, a few steps out.
  const button = (open, avoid) => {
    const d = bfs(p, S, open);
    const cands = [];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const k = d.key(x, y); const dist = d.dist.get(k);
      if (dist === undefined || dist < 2 || dist > 11 || g[y][x] !== '.') continue;
      const c = { x, y };
      if (adj(c, E) || avoid.some(a => adj(a, c))) continue;
      cands.push(c);
    }
    return cands.length ? rng.pick(cands) : null;
  };
  let targets;
  if (kind === 'one') {
    const A = choke(S, E, {}, [S]); if (!A) return null; set(A, 'A');
    const a = button({}, [A]); if (!a) return null; set(a, 'a');
    targets = [a, E];
  } else if (kind === 'chain') {
    const A = choke(S, E, {}, [S]); if (!A) return null; set(A, 'A');
    const a0 = button({}, [A]); if (!a0) return null;
    const B = choke(S, a0, {}, [A, S]); if (!B) return null; set(B, 'B');
    // a must now sit behind B (only reachable through it)
    const behind = bfs(p, S, { B: true });
    const front = bfs(p, S, {});
    const cands = [];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const k = behind.key(x, y);
      if (g[y][x] !== '.' || !behind.dist.has(k) || front.dist.has(k)) continue;
      const c = { x, y }; if (adj(c, B) || adj(c, A) || adj(c, E)) continue;
      cands.push(c);
    }
    if (!cands.length) return null;
    const a = rng.pick(cands); set(a, 'a');
    const b = button({}, [A, B]); if (!b) return null; set(b, 'b');
    targets = [b, a, E];
  } else {
    const A = choke(S, E, {}, [S]); if (!A) return null; set(A, 'A');
    const B = choke(S, E, { A: true }, [A, S]); if (!B) return null; set(B, 'B');
    const a = button({}, [A, B]); if (!a) return null; set(a, 'a');
    const b = button({}, [A, B, a]); if (!b) return null; set(b, 'b');
    targets = [a, b, E];
  }
  if (soloReachable(p)) return null;
  const sol = buildSolution(p, targets);
  if (!sol) return null;
  simulate(p, sol, true); // must pass strict rules
  return { puzzle: p, solution: sol };
}

// Hand-built fallback so generate() never fails.
function fallback() {
  const rows = ['#########', '#.......#', '#.#####.#', '#a#...#.#', '###.#.#A#', '#...#.#.#', '#.###.#.#', '#.....#.#', '#########'];
  const p = { w: N, h: N, rows, start: { x: 1, y: 1 }, exit: { x: 7, y: 7 }, maxLoops: MAX_LOOPS, maxSteps: MAX_STEPS };
  return { puzzle: p, solution: buildSolution(p, [{ x: 1, y: 3 }, p.exit]) };
}

export async function generate(ctx) {
  let got = null;
  for (let i = 0; i < 400 && !got; i++) got = attempt(ctx.rng);
  if (!got) got = fallback();
  const { puzzle, solution } = got;
  const par = { steps: solution.reduce((n, s) => n + s.length, 0), loops: solution.length };
  return { puzzle, secret: { solution, par }, par };
}

export function validate(puzzle, secret, submission) {
  const loops = checkLoops(puzzle, submission);
  simulate(puzzle, loops, true);
  const steps = loops.reduce((n, s) => n + s.length, 0);
  const par = secret.par;
  return {
    score: scoreOf(par, loops.length, steps),
    tiebreak: loops.length * 1000 + steps,
    detail: { loops: loops.length, steps, parLoops: par.loops, parSteps: par.steps },
  };
}

export function reveal(puzzle, secret) { return { solution: secret ? secret.solution : [] }; }
