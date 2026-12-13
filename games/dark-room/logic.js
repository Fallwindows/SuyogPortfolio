// Dark Room (#2): fire rays into a sealed 8x8 box and deduce where the hidden atoms are.
//
// Hidden state: the atom layout is drawn with ctx.srng (server-secret seeded) and lives only in `secret`.
// The public puzzle holds the board size and the atom count (the count comes from the public rng, so the
// puzzle is byte-identical whatever the server secret is).
//
// ---------------------------------------------------------------------------------------------------------
// RAY RULES (implemented by `fire`, unit-tested in logic.test.js)
//
// Edges are numbered 0..31:
//   0..7   top edge,    column 0..7, ray travels DOWN
//   8..15  right edge,  row 0..7,    ray travels LEFT
//   16..23 bottom edge, column 0..7, ray travels UP
//   24..31 left edge,   row 0..7,    ray travels RIGHT
// A ray starts just outside the box at its edge cell and repeats, at its current position, looking at the
// cell directly ahead (F) and the two cells diagonally ahead (front-left FL, front-right FR):
//   1. HIT        - an atom on F absorbs the ray. Result 'H'. (Checked first, so it beats deflection.)
//   2. REFLECTION - atoms on BOTH FL and FR turn the ray straight back (180 degrees).
//   3. DEFLECTION - an atom on exactly one of FL / FR turns the ray 90 degrees AWAY from that atom.
//      The ray does not move on the step it turns; it re-checks from the same position in its new direction,
//      so chains of deflections resolve correctly.
//   4. otherwise the ray moves one cell forward. If the cell ahead is outside the box, the ray exits there.
// Entry edge cases:
//   - An atom in the very first cell -> 'H' (rule 1).
//   - An atom diagonally ahead of the entry point (i.e. on the edge row/column next to the entry cell)
//     while the ray is still outside the box -> 'R': the ray is reflected without entering (rules 2/3 at entry).
//   - A ray that comes back out of the same edge cell it entered (e.g. after a mid-box reflection) -> 'R'.
// Otherwise the result is the exit edge number (0..31).
// ---------------------------------------------------------------------------------------------------------

export const meta = { id: 'dark-room', hidden: true, crowd: false };
export const N = 8;
export const EDGES = 4 * N;
const CELLS = N * N;

// Starting position (outside the box) and direction for an edge.
export function entry(e) {
  const s = Math.floor(e / N), i = e % N;
  if (s === 0) return [-1, i, 1, 0];
  if (s === 1) return [i, N, 0, -1];
  if (s === 2) return [N, i, -1, 0];
  return [i, -1, 0, 1];
}
function exitEdge(nr, nc) {
  if (nr < 0) return nc;
  if (nc >= N) return N + nr;
  if (nr >= N) return 2 * N + nc;
  return 3 * N + nr;
}
const inside = (r, c) => r >= 0 && r < N && c >= 0 && c < N;

// Generic ray tracer. `at(r,c)` returns true / false, or null if unknown (used by the uniqueness solver).
// Returns 'H', 'R', an exit edge number, or null if the path touched an unknown cell.
function trace(at, e) {
  let [r, c, dr, dc] = entry(e);
  let outside = true;
  for (let step = 0; step < 4 * CELLS + 8; step++) {
    const nr = r + dr, nc = c + dc;
    if (!inside(nr, nc)) { const x = exitEdge(nr, nc); return x === e ? 'R' : x; }
    const f = at(nr, nc); if (f === null) return null;
    if (f) return 'H';
    const a = inside(nr + dc, nc + dr) ? at(nr + dc, nc + dr) : false;
    const b = inside(nr - dc, nc - dr) ? at(nr - dc, nc - dr) : false;
    if (a === null || b === null) return null;
    if (a || b) {
      if (outside) return 'R';
      if (a && b) { dr = -dr; dc = -dc; }
      else if (a) { const t = dr; dr = -dc; dc = -t; }
      else { const t = dr; dr = dc; dc = t; }
      continue;
    }
    r = nr; c = nc; outside = false;
  }
  throw new Error('ray did not terminate');
}

// Fire edge e into a layout given as a list of cell indices (r*8+c).
export function fire(atoms, e) {
  const set = new Uint8Array(CELLS); for (const a of atoms) set[a] = 1;
  return trace((r, c) => set[r * N + c] === 1, e);
}
export const fireAll = atoms => Array.from({ length: EDGES }, (_, e) => fire(atoms, e));

// Count k-atom layouts consistent with `results` on the rays in `mask` (array of edge numbers), up to `limit`.
// Depth-first over increasing cell indices; a ray is checked as soon as its path is fully decided.
export function countLayouts(k, results, mask = [...Array(EDGES).keys()], limit = 2, budget = 2e6) {
  const set = new Uint8Array(CELLS);
  let found = 0, nodes = 0;
  function rec(next, left, pending) {
    if (++nodes > budget) throw new Error('search budget exceeded');
    const frontier = next; // cells < frontier are decided
    const at = (r, c) => { const i = r * N + c; return i < frontier ? set[i] === 1 : (left === 0 ? false : null); };
    const still = [];
    for (const e of pending) {
      const v = trace(at, e);
      if (v === null) still.push(e);
      else if (v !== results[e]) return;
    }
    if (left === 0) { found++; return; }
    for (let i = next; i <= CELLS - left; i++) {
      set[i] = 1; rec(i + 1, left - 1, still); set[i] = 0;
      if (found >= limit) return;
    }
  }
  rec(0, k, mask);
  return found;
}

const DAY_BUDGET = 400000; // deterministic node cap for each uniqueness check

export async function generate(ctx) {
  const k = ctx.rng.int(3, 5);
  for (let attempt = 0; attempt < 200; attempt++) {
    const atoms = ctx.srng.shuffle([...Array(CELLS).keys()]).slice(0, k).sort((a, b) => a - b);
    const results = fireAll(atoms);
    let n;
    try { n = countLayouts(k, results, undefined, 2, DAY_BUDGET); } catch { continue; }
    if (n !== 1) continue;
    // Par: drop rays greedily (fixed order) while the remaining set still pins the layout down.
    let keep = [...Array(EDGES).keys()];
    for (const e of ctx.srng.shuffle([...Array(EDGES).keys()])) {
      const trial = keep.filter(x => x !== e);
      let m; try { m = countLayouts(k, results, trial, 2, 20000); } catch { m = 2; }
      if (m === 1) keep = trial;
    }
    return {
      puzzle: { size: N, atoms: k, maxRays: EDGES },
      secret: { atoms, results },
      par: { rays: keep.length, score: Math.max(0, 1000 - 15 * keep.length) },
    };
  }
  throw new Error('no unique layout found');
}

const isInt = (x, lo, hi) => Number.isInteger(x) && x >= lo && x <= hi;
function checkRays(rays) {
  if (!Array.isArray(rays) || rays.length > EDGES) throw new Error('rays must be an array of at most 32 edges');
  const seen = new Set();
  for (const e of rays) {
    if (!isInt(e, 0, EDGES - 1)) throw new Error('bad edge');
    if (seen.has(e)) throw new Error('edge fired twice');
    seen.add(e);
  }
}

// /api/act: the client sends every ray fired so far; answer the last one.
export function respond(puzzle, secret, actions) {
  try { checkRays(actions); } catch (e) { return { error: e.message }; }
  if (!actions.length) return { error: 'no ray' };
  const e = actions[actions.length - 1];
  return { edge: e, result: secret.results[e], n: actions.length };
}

export function validate(puzzle, secret, submission, ctx = {}) {
  if (!submission || typeof submission !== 'object') throw new Error('bad submission');
  const { rays, atoms } = submission;
  checkRays(rays);
  if (!Array.isArray(atoms) || atoms.length !== puzzle.atoms) throw new Error(`mark exactly ${puzzle.atoms} atoms`);
  const seen = new Set();
  for (const a of atoms) { if (!isInt(a, 0, CELLS - 1) || seen.has(a)) throw new Error('bad atom cell'); seen.add(a); }
  const nRays = Math.max(rays.length, ctx.actCount || 0); // server-observed ray count wins
  const truth = new Set(secret.atoms);
  const correct = atoms.filter(a => truth.has(a)).length;
  const wrong = atoms.length - correct;
  const score = Math.max(0, Math.min(1000, Math.round(1000 * correct / puzzle.atoms - 20 * wrong - 15 * nRays)));
  return { score, tiebreak: nRays, detail: { found: `${correct}/${puzzle.atoms}`, wrong, rays: nRays } };
}

export function reveal(puzzle, secret, submission) {
  return { atoms: secret.atoms, results: secret.results };
}
