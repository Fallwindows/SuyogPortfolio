// Goal Line (#4): paper-soccer path puzzle against a fixed, deterministic opponent.
// Isomorphic ESM: the browser UI imports this same engine, so the opponent replies shown on screen are
// exactly the replies validate() re-simulates on the server.
import { mulberry32 } from '../core/prng.js';

export const meta = { id: 'goal-line', hidden: false, crowd: false };

// ---- Board -------------------------------------------------------------------------------------
// Dots: x 0..W-1, rows r 0..R-1. Row 0 = YOUR goal (north), row R-1 = opponent's goal (south).
// Field rows 1..H. Goal rows contain only the 3 mouth dots x = C-1..C+1.
export const W = 9, H = 11, R = H + 2, C = 4, NDOTS = W * R, NEDGES = NDOTS * 4;
export const MAX_TURNS = 15;            // your turn cap; reaching it without a goal is a loss
export const MAX_STEPS = 400;           // payload guard
export const DX = [0, 1, 1, 1, 0, -1, -1, -1];
export const DY = [-1, -1, 0, 1, 1, 1, 0, -1];
export const DIR_NAMES = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
export const xOf = p => p % W;
export const rOf = p => (p / W) | 0;
export const KICKOFF = ((H + 1) / 2) * W + C;
const inMouth = x => x >= C - 1 && x <= C + 1;
export function validDot(x, r) {
  if (x < 0 || x >= W || r < 0 || r >= R) return false;
  if (r === 0 || r === R - 1) return inMouth(x);
  return true;
}
export function neighbor(p, k) {
  const x = xOf(p) + DX[k], r = rOf(p) + DY[k];
  if (!validDot(x, r)) return -1;
  if ((r === 0 || r === R - 1) && !inMouth(xOf(p))) return -1; // a goal is entered only from between the posts
  return r * W + x;
}
export const edgeId = (p, k, q) => (k < 4 ? p * 4 + k : q * 4 + (k - 4));
export const isGoalN = p => rOf(p) === 0;
export const isGoalS = p => rOf(p) === R - 1;
export const isBorder = p => { const x = xOf(p), r = rOf(p); return r >= 1 && r <= H && (x === 0 || x === W - 1 || r === 1 || r === H); };
// Chebyshev distance to the nearest dot of a goal mouth.
export function distTo(p, goalRow) { const dx = Math.max(0, Math.abs(xOf(p) - C) - 1); return Math.max(dx, Math.abs(rOf(p) - goalRow)); }
export const distN = p => distTo(p, 0);
export const distS = p => distTo(p, R - 1);

// Border segments are pre-drawn (unusable).
const BLOCKED = new Uint8Array(NEDGES);
for (let p = 0; p < NDOTS; p++) {
  if (!validDot(xOf(p), rOf(p))) continue;
  for (let k = 0; k < 4; k++) {
    const q = neighbor(p, k); if (q < 0) continue;
    const xp = xOf(p), xq = xOf(q), rp = rOf(p), rq = rOf(q);
    const field = rp >= 1 && rp <= H && rq >= 1 && rq <= H;
    if (field && ((xp === 0 && xq === 0) || (xp === W - 1 && xq === W - 1) || (rp === 1 && rq === 1) || (rp === H && rq === H))) BLOCKED[edgeId(p, k, q)] = 1;
  }
}
// Zobrist keys from a fixed seed (deterministic everywhere).
const zr = mulberry32(0x60a11e);
const Z1 = new Uint32Array(NEDGES), Z2 = new Uint32Array(NEDGES);
for (let i = 0; i < NEDGES; i++) { Z1[i] = (zr() * 4294967296) >>> 0; Z2[i] = (zr() * 4294967296) >>> 0; }

// ---- Opponent policies (fully specified; shown verbatim in the UI) --------------------------------
// The opponent decides ONE STEP AT A TIME (also during its own bounces). Among its legal steps it picks
// the lexicographically smallest key; the last key component is the direction index (0=N, clockwise).
//  1. a step into YOUR goal mouth (its score) first;
//  2. never a step into ITS OWN goal mouth (the north goal) unless nothing else is legal;
//  3. avoid a step that leaves it stuck (a bounce dot with no free segment), unless forced;
//  then by policy:
//   rusher: smallest distance to your goal (south), then lowest direction index.
//   sweeper: largest distance from its own goal (north), then lowest direction index.
//   closer: prefer a step that ends its turn (lands on a fresh dot), then smallest distance to your goal,
//           then lowest direction index.
export const POLICIES = ['rusher', 'sweeper', 'closer'];
export const POLICY_TEXT = {
  rusher: 'Rusher: each step it takes the line that ends nearest your goal (south). Ties: N, NE, E, SE, S, SW, W, NW order.',
  sweeper: 'Sweeper: each step it takes the line that ends farthest from its own goal (north). Ties: N, NE, E, SE, S, SW, W, NW order.',
  closer: 'Closer: each step it prefers a line that ends its turn (a fresh dot), then the one nearest your goal (south). Ties: N, NE, E, SE, S, SW, W, NW order.',
};
export const POLICY_COMMON = 'Every step it scores if it can, never puts the ball in its own goal (north) and avoids getting stuck, unless it has no other choice.';

// ---- State -------------------------------------------------------------------------------------
// turn: 0 = you, 1 = opponent. winner: 0 you, 1 opponent, -1 none. endReason: 'goal'|'own-goal'|'stuck'|'cap'|'resign'.
export function initState(puzzle) {
  const used = BLOCKED.slice(), visited = new Uint8Array(NDOTS);
  for (let p = 0; p < NDOTS; p++) if (isBorder(p)) visited[p] = 1;
  let h1 = 0, h2 = 0;
  for (const [a, b] of puzzle.lines) {
    const k = dirBetween(a, b); if (k < 0) throw new Error('bad line');
    const e = edgeId(a, k, b); if (!used[e]) { used[e] = 1; h1 ^= Z1[e]; h2 ^= Z2[e]; }
    visited[a] = 1; visited[b] = 1;
  }
  visited[puzzle.ball] = 1;
  return { ball: puzzle.ball, used, visited, turn: 0, over: false, winner: -1, endReason: '', h1, h2, pTurns: 1, pSegs: 0, log: null };
}
export function dirBetween(a, b) { for (let k = 0; k < 8; k++) if (neighbor(a, k) === b) return k; return -1; }
export function clone(s) {
  return { ball: s.ball, used: s.used.slice(), visited: s.visited.slice(), turn: s.turn, over: s.over, winner: s.winner, endReason: s.endReason, h1: s.h1, h2: s.h2, pTurns: s.pTurns, pSegs: s.pSegs, log: s.log ? s.log.slice() : null };
}
export function target(s, k) {
  const q = neighbor(s.ball, k); if (q < 0) return -1;
  return s.used[edgeId(s.ball, k, q)] ? -1 : q;
}
export function legalDirs(s) { const o = []; for (let k = 0; k < 8; k++) if (target(s, k) >= 0) o.push(k); return o; }
function hasLegal(s) { for (let k = 0; k < 8; k++) if (target(s, k) >= 0) return true; return false; }

// One step by the side to move. Throws if illegal.
export function doStep(s, k) {
  if (s.over) throw new Error('game is over');
  const q = target(s, k); if (q < 0) throw new Error('illegal step');
  const e = edgeId(s.ball, k, q);
  s.used[e] = 1; s.h1 ^= Z1[e]; s.h2 ^= Z2[e];
  const bounce = s.visited[q]; s.visited[q] = 1;
  if (s.log) s.log.push([s.ball, q, s.turn]);
  if (s.turn === 0) s.pSegs++;
  s.ball = q;
  if (isGoalN(q)) { s.over = true; s.winner = 0; s.endReason = s.turn === 0 ? 'goal' : 'own-goal'; return; }
  if (isGoalS(q)) { s.over = true; s.winner = 1; s.endReason = s.turn === 1 ? 'goal' : 'own-goal'; return; }
  if (!bounce) { s.turn ^= 1; if (s.turn === 0) s.pTurns++; }
  if (!hasLegal(s)) { s.over = true; s.winner = s.turn ^ 1; s.endReason = 'stuck'; return; }
  if (s.turn === 0 && s.pTurns > MAX_TURNS) { s.over = true; s.winner = 1; s.endReason = 'cap'; }
}

export function oppChoose(s, policy) {
  let best = -1, bk = null;
  for (let k = 0; k < 8; k++) {
    const q = target(s, k); if (q < 0) continue;
    const scores = isGoalS(q) ? 0 : 1, concede = isGoalN(q) ? 1 : 0;
    let stuck = 0, ends = 0;
    if (!scores && !concede) {
      if (s.visited[q]) {
        const e = edgeId(s.ball, k, q); s.used[e] = 1;
        let free = false; for (let j = 0; j < 8 && !free; j++) { const t = neighbor(q, j); if (t >= 0 && !s.used[edgeId(q, j, t)]) free = true; }
        s.used[e] = 0; stuck = free ? 0 : 1;
      } else ends = 1;
    }
    const key = policy === 'sweeper' ? [scores, concede, stuck, -distN(q)]
      : policy === 'closer' ? [scores, concede, stuck, 1 - ends, distS(q)]
        : [scores, concede, stuck, distS(q)];
    if (bk === null || less(key, bk)) { bk = key; best = k; }
  }
  return best;
}
function less(a, b) { for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] < b[i]; return false; }
export function oppTurn(s, policy) { let g = 0; while (!s.over && s.turn === 1) { if (++g > NEDGES) throw new Error('loop'); doStep(s, oppChoose(s, policy)); } }

// ---- Replay a submission ------------------------------------------------------------------------
// submission: array of turns, each a non-empty array of direction indices (0..7). Turn boundaries must
// match the rules exactly (a turn continues while you bounce). A submission that stops before the game
// ends counts as resigning (a loss).
export function replay(puzzle, submission, withLog = false) {
  if (!Array.isArray(submission)) throw new Error('submission must be an array of turns');
  if (submission.length > MAX_TURNS) throw new Error('too many turns');
  let n = 0;
  const s = initState(puzzle); if (withLog) s.log = [];
  for (let t = 0; t < submission.length; t++) {
    const turn = submission[t];
    if (!Array.isArray(turn) || turn.length === 0) throw new Error('each turn must be a non-empty array');
    if (s.over) throw new Error('moves after the game ended');
    for (let i = 0; i < turn.length; i++) {
      const k = turn[i];
      if (!Number.isInteger(k) || k < 0 || k > 7) throw new Error('bad direction');
      if (++n > MAX_STEPS) throw new Error('too many steps');
      if (s.over) throw new Error('moves after the game ended');
      if (s.turn !== 0) throw new Error('turn already ended');
      doStep(s, k);
    }
    if (!s.over && s.turn === 0) throw new Error('turn not finished (you must keep moving after a bounce)');
    oppTurn(s, puzzle.policy);
  }
  return s;
}
export function lossScore(ball) { return Math.round(150 * (1 - Math.min(distN(ball), R - 1) / (R - 1))); }

// ---- Solver: BFS over YOUR turns (opponent is deterministic, so this is single-agent search) ----------
// Each layer = one more of your turns. Inside a turn every bounce chain is enumerated (DFS) and states are
// deduped by Zobrist key. Par is returned only if every shallower layer was searched completely within the
// deterministic step cap; otherwise par 0 (the generator then rejects the position).
export function solve(puzzle, maxDepth = 3, cap = 120000) {
  let budget = 0;
  const seen = new Set();
  let layer = [{ s: initState(puzzle), path: [] }];
  for (let depth = 1; depth <= maxDepth; depth++) {
    const next = [];
    for (const { s, path } of layer) {
      const stack = [{ s, cur: [] }];
      while (stack.length) {
        const { s: st, cur } = stack.pop();
        const dirs = legalDirs(st);
        for (let i = dirs.length - 1; i >= 0; i--) { // reversed push => explored in ascending direction order
          const k = dirs[i];
          if (++budget > cap) return { par: 0, budget, capped: true };
          const c = clone(st); doStep(c, k);
          const cur2 = cur.concat(k);
          if (c.over) { if (c.winner === 0) return { par: depth, solution: path.concat([cur2]), budget }; continue; }
          if (c.turn === 0) {
            const key = 'm' + c.ball + ',' + c.h1 + ',' + c.h2;
            if (seen.has(key)) continue; seen.add(key);
            stack.push({ s: c, cur: cur2 });
            continue;
          }
          const before = c.pTurns;
          oppTurn(c, puzzle.policy); budget += 2;
          if (c.over) { if (c.winner === 0) return { par: depth, solution: path.concat([cur2]), budget }; continue; }
          void before;
          const key = c.ball + ',' + c.h1 + ',' + c.h2;
          if (seen.has(key)) continue; seen.add(key);
          next.push({ s: c, path: path.concat([cur2]) });
        }
      }
    }
    layer = next;
    if (!layer.length) return { par: 0, budget };
  }
  return { par: 0, budget };
}
// Note on the DFS order: the stack makes the first-found winning line deterministic, and because a whole
// layer (depth d) is finished before layer d+1 starts, the first win found has the minimum number of turns.

// ---- Generation ---------------------------------------------------------------------------------
function randomPosition(rng) {
  const s = initState({ ball: KICKOFF, lines: [] });
  const lines = [];
  const n = rng.int(10, 26);
  for (let i = 0; i < n; i++) {
    const opts = [];
    for (let k = 0; k < 8; k++) {
      const q = target(s, k); if (q < 0 || rOf(q) === 0 || rOf(q) === R - 1) continue;
      opts.push(k);
    }
    if (!opts.length) break;
    const k = rng.pick(opts); const q = target(s, k);
    const e = edgeId(s.ball, k, q); s.used[e] = 1; s.visited[q] = 1;
    lines.push([s.ball, q]); s.ball = q;
  }
  return { ball: s.ball, lines };
}
const FALLBACK = { ball: 4 * W + C, lines: [[(5) * W + C, 4 * W + C]] };
// Deterministic rejection loop: keep the best position found (par 3 or more preferred, never par 1 if a
// par-2+ exists) within a fixed number of attempts and a fixed total solver-step budget.
export async function generate(ctx) {
  const { rng } = ctx;
  const policy = rng.pick(POLICIES);
  let best = null, spent = 0;
  for (let attempt = 0; attempt < 40 && spent < 300000; attempt++) {
    const pos = randomPosition(rng);
    const puzzle = { W, H, policy, ball: pos.ball, lines: pos.lines, maxTurns: MAX_TURNS };
    const st = initState(puzzle); if (!hasLegal(st)) continue;
    const res = solve(puzzle, 4, 60000);
    spent += res.budget;
    if (!res.par) continue;
    if (!best || res.par > best.par) best = { puzzle, secret: { solution: res.solution }, par: res.par };
    if (best.par >= 3) break;
  }
  if (best) return best;
  const puzzle = { W, H, policy, ball: FALLBACK.ball, lines: FALLBACK.lines, maxTurns: MAX_TURNS };
  const res = solve(puzzle, 6, 2000000);
  if (!res.par) throw new Error('no solvable fallback');
  return { puzzle, secret: { solution: res.solution }, par: res.par };
}

export function validate(puzzle, secret, submission) {
  const s = replay(puzzle, submission);
  const par = secret && secret.solution ? secret.solution.length : 1;
  if (s.over && s.winner === 0) {
    const turns = s.pTurns;
    // Wins always outrank losses (a loss is at most 150).
    const score = Math.max(151, Math.min(1000, Math.round(1000 * par / turns)));
    return { score, tiebreak: s.pSegs, detail: { result: 'win', how: s.endReason, turns, segments: s.pSegs } };
  }
  const reason = s.over ? s.endReason : 'resign';
  const score = s.over && s.winner === 1 && isGoalS(s.ball) ? 0 : lossScore(s.ball);
  return { score, tiebreak: s.pSegs, detail: { result: 'loss', how: reason, distance: distN(s.ball), segments: s.pSegs } };
}
export function reveal(puzzle, secret) { return { solution: secret ? secret.solution : null }; }
