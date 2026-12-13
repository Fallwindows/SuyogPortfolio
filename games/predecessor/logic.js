// Predecessor (#14): reverse Game of Life. Draw a 10x10 board whose next generation matches the
// 8x8 target in the middle. Pure, deterministic, isomorphic.
export const meta = { id: 'predecessor', hidden: false, crowd: false };

export const N = 10;      // board side
export const T = 8;       // target side (rows/cols 1..8 of the board)
export const OFF = 1;
export const PERFECT_BONUS = 50; // imperfect boards top out at 950; a perfect match scores 1000

// Board = string of N*N '0'/'1', row-major. Cells off the board are dead (no wrap-around).
export function step(board) {
  let out = '';
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
    let k = 0;
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
      if (!dr && !dc) continue;
      const rr = r + dr, cc = c + dc;
      if (rr >= 0 && rr < N && cc >= 0 && cc < N && board[rr * N + cc] === '1') k++;
    }
    const alive = board[r * N + c] === '1';
    out += (alive ? (k === 2 || k === 3) : k === 3) ? '1' : '0';
  }
  return out;
}
// Middle 8x8 of a 10x10 board, as T*T string.
export function middle(board) {
  let s = '';
  for (let r = 0; r < T; r++) s += board.slice((r + OFF) * N + OFF, (r + OFF) * N + OFF + T);
  return s;
}
export const live = s => { let k = 0; for (const ch of s) if (ch === '1') k++; return k; };
export function mismatches(board, target) {
  const m = middle(step(board));
  let k = 0;
  for (let i = 0; i < T * T; i++) if (m[i] !== target[i]) k++;
  return k;
}
export function scoreFor(miss) {
  if (miss === 0) return 1000;
  return Math.round((1000 - PERFECT_BONUS) * (1 - miss / (T * T)));
}

// Greedy shrink: drop live cells one at a time while the board stays an exact predecessor.
function shrink(board, target) {
  let b = board.split('');
  let changed = true;
  while (changed) {
    changed = false;
    for (let i = 0; i < N * N; i++) {
      if (b[i] !== '1') continue;
      b[i] = '0';
      if (mismatches(b.join(''), target) === 0) changed = true; else b[i] = '1';
    }
  }
  return b.join('');
}

export async function generate(ctx) {
  const { rng } = ctx;
  let seed = '', target = '';
  for (let tries = 0; tries < 200; tries++) {
    const density = 0.28 + rng() * 0.2;
    seed = '';
    for (let i = 0; i < N * N; i++) seed += rng() < density ? '1' : '0';
    target = middle(step(seed));
    const k = live(target);
    if (k >= 14 && k <= 34 && target !== middle(seed)) break;
  }
  const best = shrink(seed, target);
  return {
    puzzle: { n: N, t: T, target },
    secret: { board: best },
    par: { mismatches: 0, liveCells: live(best) },
  };
}

function cleanBoard(submission) {
  if (!submission || typeof submission !== 'object' || Array.isArray(submission)) throw new Error('submission must be an object');
  const b = submission.board;
  if (typeof b !== 'string' || b.length !== N * N || !/^[01]+$/.test(b)) throw new Error(`board must be ${N * N} characters of 0/1`);
  return b;
}
export function validate(puzzle, secret, submission) {
  const b = cleanBoard(submission);
  if (typeof puzzle.target !== 'string' || puzzle.target.length !== T * T) throw new Error('bad puzzle');
  const miss = mismatches(b, puzzle.target);
  const cells = live(b);
  return { score: scoreFor(miss), tiebreak: cells, detail: { mismatched: miss, liveCells: cells, perfect: miss === 0 } };
}
export function reveal(puzzle, secret) { return { board: secret.board }; }
