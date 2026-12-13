// King's Way (#5): 7x7 tafl puzzle against a fixed, deterministic opponent policy.
// Isomorphic ESM: the browser UI imports this engine, so on-screen replies equal the server's re-simulation.
export const meta = { id: 'kings-way', hidden: false, crowd: false };

// ---- House rules (also shown in the UI) ----------------------------------------------------------
export const RULES = [
  'Board 7×7. Squares are a1 (bottom-left) to g7. The centre d4 is the throne; the four corners are refuges.',
  'Two sides: the hunters (▲ H) and the king side (K king, ● G guards). On king days you play the king side, on hunter days the hunters. You always move first; the computer replies after each of your moves.',
  'Every piece moves like a rook: any distance in a straight line along a row or column, never jumping.',
  'Only the king may stop on the throne or a corner. Other pieces may pass over the empty throne.',
  'Capture: move a piece so that an enemy guard or hunter is sandwiched in a line between the moved piece and another of your pieces, a corner, or the empty throne. Several captures at once are allowed. Moving into a sandwich yourself is safe.',
  'The king fights: it can be one end of a sandwich.',
  'The king is captured like any piece (sandwiched by two hunters, or a hunter and a corner or the empty throne), except on or next to the throne, where hunters must surround it on all four sides (the empty throne counts as a side).',
  'The king side wins when the king reaches a corner. The hunters win when they capture the king. A side with no legal move loses.',
  'You have at most 20 turns. Running out counts as a loss.',
];
export const POLICY_TEXT = {
  hunters: 'The hunters (computer) look one move ahead. In order they prefer: capturing the king; leaving the king the fewest moves straight to a corner; capturing the most guards; leaving the king the fewest legal moves; ending closest to the king (row + column distance). Remaining ties: the piece on the first square in reading order (a7, b7 … g7, a6 … g1), then direction N, E, S, W, then the nearer target.',
  king: 'The king side (computer) looks one move ahead. In order it prefers: escaping to a corner; leaving the hunters the fewest moves that capture the king; capturing the most hunters; leaving the king the fewest moves needed to reach a corner; giving the king the most legal moves. Remaining ties: the piece on the first square in reading order (a7, b7 … g7, a6 … g1), then direction N, E, S, W, then the nearer target.',
};

export const N = 7, SQ = 49, THRONE = 24, CORNERS = [0, 6, 42, 48];
export const EMPTY = 0, ATT = 1, DEF = 2, KING = 3;
export const MAX_TURNS = 20;
const isCorner = i => i === 0 || i === 6 || i === 42 || i === 48;
const DR = [-1, 0, 1, 0], DC = [0, 1, 0, -1];
export const rowOf = i => (i / N) | 0, colOf = i => i % N;
// Square name: index 0 is the top-left = a7.
export const sqName = i => 'abcdefg'[colOf(i)] + (N - rowOf(i));
const step = (i, d) => { const r = rowOf(i) + DR[d], c = colOf(i) + DC[d]; return r < 0 || r >= N || c < 0 || c >= N ? -1 : r * N + c; };
const NB = []; for (let i = 0; i < SQ; i++) NB.push([0, 1, 2, 3].map(d => step(i, d)));
const sideOf = v => (v === ATT ? 'A' : v === DEF || v === KING ? 'D' : '');

// Moves for one side, in a fixed order: from-square ascending, then direction N,E,S,W, then distance ascending.
export function movesFrom(b, from) {
  const out = []; const v = b[from]; const king = v === KING;
  for (let d = 0; d < 4; d++) {
    let t = NB[from][d];
    while (t >= 0 && b[t] === EMPTY) {
      if (king || (t !== THRONE && !isCorner(t))) out.push(t);
      t = NB[t][d];
    }
  }
  return out;
}
export function legalMoves(b, side) {
  const out = [];
  for (let i = 0; i < SQ; i++) if (b[i] && sideOf(b[i]) === side) for (const t of movesFrom(b, i)) out.push([i, t]);
  return out;
}
function hasMove(b, side) {
  for (let i = 0; i < SQ; i++) if (b[i] && sideOf(b[i]) === side) {
    const king = b[i] === KING;
    for (let d = 0; d < 4; d++) { let t = NB[i][d]; while (t >= 0 && b[t] === EMPTY) { if (king || (t !== THRONE && !isCorner(t))) return true; t = NB[t][d]; } }
  }
  return false;
}
// Is square s hostile to a piece of side `side`?
function hostile(b, s, side) {
  if (s < 0) return false;
  const v = b[s];
  if (v === EMPTY) return isCorner(s) || s === THRONE;
  return sideOf(v) !== side;
}
const nearThrone = k => k === THRONE || NB[THRONE].includes(k);
function kingCapturedAt(b, k, mover) {
  // `mover` = square of the hunter that just moved (must be adjacent to the king).
  if (nearThrone(k)) {
    for (const n of NB[k]) { if (n < 0) return false; if (!(b[n] === ATT || (n === THRONE && b[n] === EMPTY))) return false; }
    return true;
  }
  const d = NB[k].indexOf(mover); if (d < 0) return false;
  const opp = NB[k][(d + 2) % 4];
  return opp >= 0 && (b[opp] === ATT || (b[opp] === EMPTY && (isCorner(opp) || opp === THRONE)));
}
// Apply a move in place. Returns { captured, kingCaptured, escaped }.
export function apply(b, from, to) {
  const v = b[from]; b[from] = EMPTY; b[to] = v;
  const side = sideOf(v); let captured = 0, kingCaptured = false;
  for (let d = 0; d < 4; d++) {
    const n = NB[to][d]; if (n < 0) continue;
    const w = b[n]; if (!w || sideOf(w) === side) continue;
    if (w === KING) { if (kingCapturedAt(b, n, to)) { b[n] = EMPTY; kingCaptured = true; } continue; }
    const beyond = NB[n][d];
    if (hostile(b, beyond, sideOf(w))) { b[n] = EMPTY; captured++; }
  }
  return { captured, kingCaptured, escaped: v === KING && isCorner(to) };
}
const kingPos = b => b.indexOf(KING);
function kingCornerMoves(b) { const k = kingPos(b); if (k < 0) return 0; let n = 0; for (const t of movesFrom(b, k)) if (isCorner(t)) n++; return n; }
function kingMobility(b) { const k = kingPos(b); return k < 0 ? 0 : movesFrom(b, k).length; }
// Number of hunter moves that would capture the king right now. Only a hunter landing next to the king can
// capture it, so count (hunter, landing square) pairs over the king's empty neighbours. Equivalent to trying
// every hunter move (the vacated square is never one the capture test looks at).
function kingCaptureThreats(b) {
  const k = kingPos(b); if (k < 0) return 0;
  let n = 0;
  for (const s of NB[k]) {
    if (s < 0 || b[s] !== EMPTY || s === THRONE || isCorner(s)) continue;
    b[s] = ATT; const cap = kingCapturedAt(b, k, s); b[s] = EMPTY;
    if (!cap) continue;
    for (let d = 0; d < 4; d++) { let t = NB[s][d]; while (t >= 0 && b[t] === EMPTY) t = NB[t][d]; if (t >= 0 && b[t] === ATT) n++; }
  }
  return n;
}
// King's rook-move distance to the nearest corner (other pieces fixed), capped at 5.
function kingCornerDist(b) {
  const k = kingPos(b); if (k < 0) return 5;
  const dist = new Int8Array(SQ).fill(-1); dist[k] = 0; const q = [k];
  const c = b.slice(); c[k] = EMPTY;
  for (let h = 0; h < q.length; h++) {
    const p = q[h]; if (isCorner(p)) return dist[p]; if (dist[p] >= 5) break;
    for (let d = 0; d < 4; d++) { let t = NB[p][d]; while (t >= 0 && c[t] === EMPTY) { if (dist[t] < 0) { dist[t] = dist[p] + 1; q.push(t); } t = NB[t][d]; } }
  }
  return 5;
}
// The computer's move for `side` (fully specified one-ply policy, see POLICY_TEXT): the candidate with the
// lexicographically smallest key wins; ties keep the earliest move in legalMoves() order. Key components are
// computed lazily (a candidate stops as soon as it is provably worse), which does not change the choice.
// `work` (optional array) accumulates an iteration count for the solver's deterministic cap.
const ATT_KEYS = [
  (c, r) => (r.kingCaptured ? 0 : 1),
  c => kingCornerMoves(c),
  (c, r) => -r.captured,
  c => kingMobility(c),
  (c, r, t) => { const k = kingPos(c); return Math.abs(rowOf(t) - rowOf(k)) + Math.abs(colOf(t) - colOf(k)); },
];
const DEF_KEYS = [
  (c, r) => (r.escaped ? 0 : 1),
  c => kingCaptureThreats(c),
  (c, r) => -r.captured,
  c => kingCornerDist(c),
  c => -kingMobility(c),
];
export function aiMove(b, side, work) {
  const K = side === 'A' ? ATT_KEYS : DEF_KEYS;
  let best = null, bk = null;
  const moves = legalMoves(b, side);
  if (work) work[0] += moves.length;
  for (const [f, t] of moves) {
    const c = b.slice(); const r = apply(c, f, t);
    const key = []; let better = bk === null, worse = false;
    for (let i = 0; i < K.length; i++) {
      const v = key[0] === 0 ? 0 : K[i](c, r, t); // a winning move: every later component is 0
      key.push(v);
      if (!better) { if (v > bk[i]) { worse = true; break; } if (v < bk[i]) better = true; }
    }
    if (better && !worse) { bk = key; best = [f, t]; }
  }
  return best;
}

// ---- Game state ---------------------------------------------------------------------------------
// player: 'D' (king days) or 'A' (hunter days). State: { b, turns, over, winner:'P'|'O'|'', reason, lost, took, log }
export function initState(puzzle) {
  if (!Array.isArray(puzzle.board) || puzzle.board.length !== SQ) throw new Error('bad board');
  return { b: Int8Array.from(puzzle.board), turns: 0, over: false, winner: '', reason: '', lost: 0, took: 0, log: [] };
}
const other = s => (s === 'A' ? 'D' : 'A');
function finish(st, winnerIsPlayer, reason) { st.over = true; st.winner = winnerIsPlayer ? 'P' : 'O'; st.reason = reason; }
// Player move then the computer's reply. Throws on illegal input.
export function playTurn(st, puzzle, from, to) {
  if (st.over) throw new Error('moves after the game ended');
  if (!Number.isInteger(from) || !Number.isInteger(to) || from < 0 || from >= SQ || to < 0 || to >= SQ) throw new Error('bad square');
  const me = puzzle.role, ai = other(me);
  if (!st.b[from] || sideOf(st.b[from]) !== me) throw new Error('not your piece');
  if (!movesFrom(st.b, from).includes(to)) throw new Error('illegal move');
  st.turns++;
  const r = apply(st.b, from, to); st.took += r.captured; st.log.push({ by: 'P', from, to, cap: r.captured });
  if (r.escaped) return finish(st, me === 'D', 'escape');
  if (r.kingCaptured) return finish(st, me === 'A', 'king-captured');
  if (!hasMove(st.b, ai)) return finish(st, true, 'opponent-blocked');
  const m = aiMove(st.b, ai);
  const r2 = apply(st.b, m[0], m[1]); st.lost += r2.captured; st.log.push({ by: 'O', from: m[0], to: m[1], cap: r2.captured });
  if (r2.escaped) return finish(st, ai === 'D', 'escape');
  if (r2.kingCaptured) return finish(st, ai === 'A', 'king-captured');
  if (!hasMove(st.b, me)) return finish(st, false, 'no-moves');
  if (st.turns >= MAX_TURNS) return finish(st, false, 'turn-limit');
}
export function replay(puzzle, submission) {
  if (!Array.isArray(submission)) throw new Error('submission must be an array of [from, to] moves');
  if (submission.length > MAX_TURNS) throw new Error('too many moves');
  const st = initState(puzzle);
  for (const m of submission) {
    if (!Array.isArray(m) || m.length !== 2) throw new Error('each move must be [from, to]');
    playTurn(st, puzzle, m[0], m[1]);
  }
  return st;
}

// ---- Solver -------------------------------------------------------------------------------------
// The computer is deterministic, so the search is single-agent: iterative deepening over YOUR moves, each
// followed by the computer's one reply, with a transposition table (board + remaining depth). Par is the
// smallest depth with a forced win; it is returned only if all shallower depths were fully searched
// within the deterministic node cap (else par 0 and the generator rejects the position).
const keyOf = b => String.fromCharCode(...b);
export function solve(puzzle, maxDepth = 3, cap = 40000) {
  let nodes = 0; let capped = false;
  const me = puzzle.role, ai = other(me);
  function search(b, depth, tt) {
    const k = keyOf(b) + depth; if (tt.has(k)) return null; tt.add(k);
    for (const [f, t] of legalMoves(b, me)) {
      if (++nodes > cap) { capped = true; return null; }
      const c = b.slice(); const r = apply(c, f, t);
      if ((r.escaped && me === 'D') || (r.kingCaptured && me === 'A')) return [[f, t]];
      if (!hasMove(c, ai)) return [[f, t]];
      if (depth === 1) continue;
      const w = [0]; const m = aiMove(c, ai, w); nodes += w[0];
      const r2 = apply(c, m[0], m[1]);
      if (r2.escaped || r2.kingCaptured || !hasMove(c, me)) continue; // computer won
      const sub = search(c, depth - 1, tt);
      if (capped) return null;
      if (sub) return [[f, t], ...sub];
    }
    return null;
  }
  const b0 = Int8Array.from(puzzle.board);
  for (let d = 1; d <= maxDepth; d++) {
    const line = search(b0, d, new Set());
    if (capped) return { par: 0, nodes, capped: true };
    if (line) return { par: d, solution: line, nodes };
  }
  return { par: 0, nodes };
}

// ---- Generation ---------------------------------------------------------------------------------
// Role by date: even day number since 1970-01-01 (UTC) = king day, odd = hunter day.
export function roleFor(date) { const n = Math.round(Date.parse(date + 'T00:00:00Z') / 86400000); return n % 2 === 0 ? 'D' : 'A'; }
const RING = [17, 23, 25, 31]; // squares next to the throne
const GUARD = [1, 7, 5, 13, 35, 43, 41, 47]; // squares next to the corners
const cheb = (a, b) => Math.max(Math.abs(rowOf(a) - rowOf(b)), Math.abs(colOf(a) - colOf(b)));
function randomBoard(rng, role) {
  const b = new Int8Array(SQ);
  const empty = () => { const o = []; for (let i = 0; i < SQ; i++) if (!b[i] && !isCorner(i) && i !== THRONE) o.push(i); return o; };
  if (role === 'D') {
    // King days: king inside the outer ring (an edge king is usually a one-move escape), hunters anywhere.
    b[rng.pick(empty().filter(i => rowOf(i) > 0 && rowOf(i) < 6 && colOf(i) > 0 && colOf(i) < 6))] = KING;
    const nd = rng.int(1, 3), na = rng.int(5, 8);
    for (let i = 0; i < nd; i++) b[rng.pick(empty())] = DEF;
    for (let i = 0; i < na; i++) b[rng.pick(empty())] = ATT;
  } else {
    // Hunter days: king away from the throne, hunters partly crowding it and partly guarding corners.
    const k = rng.pick(empty().filter(i => !RING.includes(i))); b[k] = KING;
    const na = rng.int(4, 6), nd = rng.int(0, 1);
    for (let i = 0; i < na; i++) {
      let o = empty();
      if (rng.chance(0.6)) { const o2 = o.filter(x => cheb(x, k) <= 2); if (o2.length) o = o2; }
      else if (rng.chance(0.5)) { const o2 = o.filter(x => GUARD.includes(x)); if (o2.length) o = o2; }
      b[rng.pick(o)] = ATT;
    }
    for (let i = 0; i < nd; i++) b[rng.pick(empty())] = DEF;
  }
  return b;
}
export async function generate(ctx) {
  const role = roleFor(ctx.date);
  const { rng } = ctx;
  let best = null, spent = 0;
  for (let attempt = 0; attempt < 150 && spent < 300000; attempt++) {
    const b = randomBoard(rng, role);
    const puzzle = { role, board: Array.from(b), maxTurns: MAX_TURNS };
    if (!hasMove(b, role) || !hasMove(b, other(role))) continue;
    const res = solve(puzzle, 3, 8000);
    spent += res.nodes;
    if (!res.par || res.par < 2) continue;
    if (!best || res.par > best.par) best = { puzzle, secret: { solution: res.solution }, par: res.par };
    if (best.par >= 3) break;
  }
  if (best) return best;
  // Fallback: only if every attempt was rejected. Fixed boards whose par is re-proved here (2 king side, 3 hunters).
  const board = role === 'D' ? FALLBACK_D : FALLBACK_A;
  const puzzle = { role, board: board.slice(), maxTurns: MAX_TURNS };
  const res = solve(puzzle, 3, 200000);
  if (!res.par) throw new Error('no solvable fallback');
  return { puzzle, secret: { solution: res.solution }, par: res.par, fallback: true };
}
const FALLBACK_D = (() => { const b = new Array(SQ).fill(0); b[16] = KING; b[18] = ATT; b[30] = ATT; b[10] = ATT; b[40] = DEF; return b; })();
const FALLBACK_A = [0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,1,0,0,0,0,0,3,0,0,0,0,0,0,0,0,1,0,0,0,0,1,0,0,0,0,0,1,0,0,0,0,0,1,0];

export function validate(puzzle, secret, submission) {
  const st = replay(puzzle, submission);
  const par = secret && secret.solution ? secret.solution.length : 1;
  if (st.over && st.winner === 'P') {
    return { score: Math.min(1000, Math.round(1000 * par / st.turns)), tiebreak: st.lost, detail: { result: 'win', how: st.reason, turns: st.turns, piecesLost: st.lost } };
  }
  return { score: 0, tiebreak: st.lost, detail: { result: 'loss', how: st.over ? st.reason : 'resigned', turns: st.turns, piecesLost: st.lost } };
}
export function reveal(puzzle, secret) { return { solution: secret ? secret.solution : null }; }
