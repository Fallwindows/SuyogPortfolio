// Walkers (#6): hand out a few skills at chosen ticks and bring a stream of walkers home.
// Isomorphic, pure, deterministic. The browser UI animates by calling the SAME simulate()/Sim below,
// and the server's validate() re-runs it from the submitted script.
//
// ---------------------------------------------------------------------------------------------
// WORLD
//   Side-view grid, w x h cells, y grows DOWN. Tiles: '.' empty, '#' dirt (diggable), '=' steel.
//   Outside the grid left/right/top counts as steel. Below the bottom row is the abyss: a walker whose
//   y reaches h has fallen out and is lost.
//   Every walker is 1 cell. Walkers never collide with each other; only BLOCKERS stop other walkers.
//
// SUBMISSION
//   { script: [[tick, walkerId, skill], ...] }   skill in 'dig' | 'bridge' | 'block' | 'climb'
//   Entries must be sorted by tick (non-decreasing). Within a tick they apply in list order.
//
// ORDER OF OPERATIONS FOR ONE TICK t   (t = 0, 1, 2, ...)
//   1. ASSIGN: every script entry with tick == t, in list order. Each is checked against the state at
//      that moment (walker spawned, active, eligible for that skill, supply left) and THROWS if illegal.
//   2. SPAWN: if t % spawnEvery == 0 and fewer than `count` walkers have spawned, walker #spawned appears
//      on the hatch cell facing hatch.dir. (So walker k spawns at tick k*spawnEvery and moves that tick.)
//   3. BLOCKER SET: the cells of all active blockers are recorded now and used for the whole tick.
//   4. UPDATE: every active walker in ascending id order runs its state's rule once (see stepWalker).
//      Terrain edits (dug cells, bridge bricks) take effect immediately for later walkers this tick.
//   5. RESOLVE (per walker, right after its own update): y >= h -> lost (fell out); a landing after a
//      fall of more than maxFall cells -> lost (splat); standing on the exit cell -> saved.
//   6. t += 1. The run ends when every walker has spawned and no active walker is left except blockers,
//      or when t reaches maxTicks.
//
// WALKER RULES (one cell per tick at most)
//   walk : if nothing solid below -> fall one cell (fall counter +1). Else (fall counter reset):
//          ahead = (x+dir, y). Blocker there -> turn around. Empty -> step forward (may walk off a ledge).
//          Solid but the cell above it and above me are empty -> step up one cell. Otherwise a climber
//          starts climbing (same tick), anyone else turns around.
//   climb: (holding the wall at x+dir) if (x+dir, y) is empty -> step onto it and walk. Else if the cell
//          above is solid -> let go, turn around, walk (falls next tick). Else move up one cell.
//   dig  : if nothing solid below -> becomes a walker (falls). Steel below -> becomes a walker.
//          Dirt below -> remove it and move down one cell (fall counter stays 0).
//   bridge: up to 6 bricks. If nothing solid below -> walker. If the cell ahead is solid or a blocker,
//          or the floor ahead is already solid -> becomes a walker (that rule runs this tick).
//          Else lay a dirt brick on the floor ahead, move onto it; out of bricks -> walker.
//   block: stands still forever and turns others around. If its floor is removed it becomes a walker.
//          Blockers never count as saved.
//
// SCORE   raw = saved*8 + (saved >= need ? unusedSkills*40 : 0)
//   saved >= need: score = min(1000, round(1000 * raw / parRaw)), parRaw from the known solution.
//   saved <  need: score = floor(400 * saved / need)  (no skill bonus, so doing nothing can't win).
//   tiebreak = skillsUsed*100000 + lastAssignmentTick (lower is better).
// ---------------------------------------------------------------------------------------------

export const meta = { id: 'walkers', hidden: false, crowd: false };
export const SKILLS = ['dig', 'bridge', 'block', 'climb'];
const BRICKS = 6;
const MAX_ENTRIES = 64;
const EMPTY = 0, DIRT = 1, STEEL = 2;
const TILE = { '.': EMPTY, '#': DIRT, '=': STEEL };

// ---------------------------------------------------------------- simulation
export class Sim {
  constructor(p) {
    this.p = p; this.w = p.w; this.h = p.h;
    this.g = [];
    for (const row of p.rows) for (const c of row) this.g.push(TILE[c]);
    this.t = 0; this.spawned = 0; this.walkers = [];
    this.stock = { ...p.skills }; this.used = 0; this.lastTick = -1; this.events = [];
    this.blockSet = new Set();
  }
  tile(x, y) {
    if (x < 0 || x >= this.w || y < 0) return STEEL;
    if (y >= this.h) return EMPTY;
    return this.g[y * this.w + x];
  }
  solid(x, y) { return this.tile(x, y) !== EMPTY; }
  set(x, y, v) { if (x >= 0 && x < this.w && y >= 0 && y < this.h) this.g[y * this.w + x] = v; }
  rowsNow() {
    const out = [];
    for (let y = 0; y < this.h; y++) { let s = ''; for (let x = 0; x < this.w; x++) s += '.#='[this.g[y * this.w + x]]; out.push(s); }
    return out;
  }
  get done() {
    if (this.t >= this.p.maxTicks) return true;
    return this.spawned >= this.p.count && this.walkers.every(w => w.out || w.st === 'block');
  }
  // Why a skill can't be given right now ('' = it can).
  whyNot(id, skill) {
    if (!SKILLS.includes(skill)) return 'unknown skill';
    if (!(this.stock[skill] > 0)) return 'no ' + skill + ' left';
    const w = this.walkers[id];
    if (!w) return 'walker not out yet';
    if (w.out) return 'walker is ' + w.out;
    if (skill === 'climb') return w.climber ? 'already a climber' : w.st === 'block' ? 'blockers cannot climb' : '';
    if (w.st !== 'walk' || w.fall > 0 || !this.solid(w.x, w.y + 1)) return 'walker is busy or falling';
    if (skill === 'dig' && this.tile(w.x, w.y + 1) !== DIRT) return 'only dirt can be dug';
    return '';
  }
  assign(id, skill) {
    const why = this.whyNot(id, skill);
    if (why) throw new Error(`tick ${this.t}: walker ${id} ${skill}: ${why}`);
    const w = this.walkers[id];
    this.stock[skill]--; this.used++; this.lastTick = this.t;
    if (skill === 'climb') w.climber = true;
    else if (skill === 'bridge') { w.st = 'bridge'; w.bricks = BRICKS; }
    else w.st = skill;
  }
  // Steps 2-6 of the tick (assignments for this tick must already have been applied).
  tick() {
    const p = this.p;
    if (this.spawned < p.count && this.t % p.spawnEvery === 0) {
      this.walkers.push({ id: this.spawned, x: p.hatch.x, y: p.hatch.y, dir: p.hatch.dir, st: 'walk', fall: 0, climber: false, bricks: 0, out: '' });
      this.spawned++;
    }
    this.blockSet = new Set(this.walkers.filter(w => !w.out && w.st === 'block').map(w => w.y * this.w + w.x));
    for (const w of this.walkers) {
      if (w.out) continue;
      this.stepWalker(w);
      if (w.out) continue;
      if (w.x === p.exit.x && w.y === p.exit.y && w.st !== 'block') { w.out = 'saved'; this.events.push([this.t, w.id, 'saved']); }
    }
    this.t++;
  }
  blocked(x, y, self) { return this.blockSet.has(y * this.w + x) && !(self.st === 'block' && self.x === x && self.y === y); }
  lose(w, why) { w.out = 'lost'; this.events.push([this.t, w.id, why]); }
  stepWalker(w) {
    if (w.st === 'block') { if (!this.solid(w.x, w.y + 1)) w.st = 'walk'; else return; }
    if (w.st === 'dig') {
      const b = this.tile(w.x, w.y + 1);
      if (b === DIRT) { this.set(w.x, w.y + 1, EMPTY); w.y++; return; }
      w.st = 'walk';
    }
    if (w.st === 'bridge') {
      const nx = w.x + w.dir;
      if (!this.solid(w.x, w.y + 1) || this.solid(nx, w.y) || this.blocked(nx, w.y, w) || this.solid(nx, w.y + 1)) w.st = 'walk';
      else {
        this.set(nx, w.y + 1, DIRT); w.bricks--; w.x = nx;
        if (w.bricks <= 0) w.st = 'walk';
        return;
      }
    }
    if (w.st === 'climb') { this.climb(w); return; }
    // walk
    if (!this.solid(w.x, w.y + 1)) {
      w.y++; w.fall++;
      if (w.y >= this.h) { this.lose(w, 'fell'); return; }
      if (this.solid(w.x, w.y + 1)) { if (w.fall > this.p.maxFall) this.lose(w, 'splat'); else w.fall = 0; }
      return;
    }
    w.fall = 0;
    const nx = w.x + w.dir;
    if (this.blocked(nx, w.y, w)) { w.dir = -w.dir; return; }
    if (!this.solid(nx, w.y)) { w.x = nx; return; }
    if (!this.solid(nx, w.y - 1) && !this.solid(w.x, w.y - 1)) { w.x = nx; w.y--; return; }
    if (w.climber) { w.st = 'climb'; this.climb(w); return; }
    w.dir = -w.dir;
  }
  climb(w) {
    w.fall = 0;
    const nx = w.x + w.dir;
    if (!this.solid(nx, w.y)) { w.x = nx; w.st = 'walk'; return; }
    if (this.solid(w.x, w.y - 1)) { w.dir = -w.dir; w.st = 'walk'; return; }
    w.y--;
  }
  summary() {
    let saved = 0, lost = 0, blockers = 0;
    for (const w of this.walkers) { if (w.out === 'saved') saved++; else if (w.out === 'lost') lost++; else if (w.st === 'block') blockers++; }
    let unused = 0; for (const k of SKILLS) unused += this.stock[k] || 0;
    return { saved, lost, blockers, used: this.used, unused, lastTick: this.lastTick, ticks: this.t };
  }
}

// Shape/type check of a submission. THROWS on anything malformed. Returns the normalized script.
export function checkScript(puzzle, submission) {
  if (!submission || typeof submission !== 'object') throw new Error('submission must be an object');
  const s = submission.script;
  if (!Array.isArray(s)) throw new Error('script must be an array');
  if (s.length > MAX_ENTRIES) throw new Error('script too long');
  let prev = -1;
  return s.map((e, i) => {
    if (!Array.isArray(e) || e.length !== 3) throw new Error(`entry ${i} must be [tick, walker, skill]`);
    const [t, id, k] = e;
    if (!Number.isInteger(t) || t < 0 || t >= puzzle.maxTicks) throw new Error(`entry ${i}: bad tick`);
    if (!Number.isInteger(id) || id < 0 || id >= puzzle.count) throw new Error(`entry ${i}: bad walker`);
    if (typeof k !== 'string' || !SKILLS.includes(k)) throw new Error(`entry ${i}: bad skill`);
    if (t < prev) throw new Error('script must be sorted by tick');
    prev = t;
    return [t, id, k];
  });
}

// Run a whole script. onTick(sim) is called after every tick (for traces). Throws on illegal entries.
// opts.untilTick stops early (used by the UI to show the world at a given tick).
export function simulate(puzzle, script, opts = {}) {
  const sim = new Sim(puzzle);
  let i = 0;
  const stop = opts.untilTick === undefined ? Infinity : opts.untilTick;
  while (!sim.done && sim.t < stop) {
    while (i < script.length && script[i][0] === sim.t) { sim.assign(script[i][1], script[i][2]); i++; }
    if (i < script.length && script[i][0] < sim.t) throw new Error(`entry ${i}: tick ${script[i][0]} is in the past`);
    sim.tick();
    if (opts.onTick) opts.onTick(sim);
  }
  if (stop === Infinity && i < script.length) throw new Error(`entry ${i}: tick ${script[i][0]} is after the run ended (tick ${sim.t})`);
  return sim;
}

export function rawPoints(s, need) { return s.saved * 8 + (s.saved >= need ? s.unused * 40 : 0); }
export function scoreOf(puzzle, parRaw, s) {
  if (s.saved < puzzle.need) return Math.floor(400 * s.saved / puzzle.need);
  return Math.min(1000, Math.round(1000 * rawPoints(s, puzzle.need) / parRaw));
}

// ---------------------------------------------------------------- generation
// Levels are laid out from obstacle segments, each with a known fix (a trigger cell + skill). The known
// solution script is produced by running the real sim and, whenever the lowest-id eligible walker stands
// on a trigger cell, assigning that skill at that tick. That script, replayed strictly, gives par.
const W = 24, H = 12, YU = 3, YL = 6;

function layout(rng) {
  const g = Array.from({ length: H }, () => Array(W).fill('.'));
  const fill = (x0, x1, y0, y1, c) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (x >= 0 && x < W && y >= 0 && y < H) g[y][x] = c; };
  const triggers = [];
  const turn = rng.chance(0.3);
  let upperPit = rng.chance(0.5);
  const dig = rng.chance(0.7);
  const lower = dig ? rng.pick(['none', 'pit', 'block']) : 'none';
  if (!dig && !upperPit && !turn) upperPit = true;
  const hx = rng.int(3, 5);
  const hatch = { x: hx, y: YU, dir: turn ? -1 : 1 };
  fill(0, W - 1, YU + 1, H - 1, '=');                       // solid underground
  if (turn) { fill(0, hx - 2, YU + 1, H - 1, '.'); triggers.push({ x: hx - 1, y: YU, skill: 'block' }); }
  let cur = hx + rng.int(3, 5);
  if (upperPit) {
    const gw = rng.int(2, 4);
    fill(cur, cur + gw - 1, YU + 1, H - 1, '.');
    triggers.push({ x: cur - 1, y: YU, skill: 'bridge' });
    cur += gw + rng.int(2, 3);
  }
  let exit;
  if (dig) {
    const xe = Math.min(W - 6, cur + rng.int(6, 8));        // upper wall column
    const l0 = cur;                                          // lower corridor starts under here
    if (xe - l0 < 3) return null;
    if (lower === 'block' && l0 + 9 > W - 2) return null;
    if (lower === 'pit' && xe + 1 > W - 6) return null;
    fill(xe, xe, 0, YU, '=');
    fill(l0, xe - 1, YU + 1, YU + 2, '#');                  // diggable floor over the corridor
    fill(l0, W - 2, YL, YL, '.');                            // lower corridor
    if (lower === 'block') {
      const xd = l0 + rng.int(2, 3);
      triggers.push({ x: xd, y: YU, skill: 'dig' });
      const xb = xd + rng.int(1, 2);
      triggers.push({ x: xb, y: YL, skill: 'block' });
      fill(xb + 2, xb + 4, YL + 1, H - 1, '.');               // lethal pit beyond the blocker
      exit = { x: l0, y: YL };
    } else {
      const xd = rng.int(l0 + 1, xe - 1);
      triggers.push({ x: xd, y: YU, skill: 'dig' });
      if (lower === 'pit') {
        const q = rng.int(xe + 1, W - 6), gw = rng.int(2, 3);
        fill(q, q + gw - 1, YL + 1, H - 1, '.');
        triggers.push({ x: q - 1, y: YL, skill: 'bridge' });
      }
      exit = { x: W - 2, y: YL };
    }
  } else {
    exit = { x: W - 2, y: YU };
  }
  return { rows: g.map(r => r.join('')), hatch, exit, triggers, turn, lower, dig };
}

function solveByTriggers(puzzle, triggers) {
  const sim = new Sim(puzzle);
  const script = [];
  const fired = triggers.map(() => false);
  while (!sim.done) {
    triggers.forEach((tr, k) => {
      if (fired[k]) return;
      const w = sim.walkers.find(w => !w.out && w.x === tr.x && w.y === tr.y && !sim.whyNot(w.id, tr.skill));
      if (w) { sim.assign(w.id, tr.skill); script.push([sim.t, w.id, tr.skill]); fired[k] = true; }
    });
    sim.tick();
  }
  return { script, ok: fired.every(Boolean) };
}

function attempt(rng) {
  const L = layout(rng);
  if (!L || L.triggers.length < 2) return null;            // at least two skills needed every day
  const count = rng.int(8, 14), spawnEvery = rng.int(2, 4);
  const need0 = {};
  for (const k of SKILLS) need0[k] = 0;
  for (const t of L.triggers) need0[t.skill]++;
  const noBlock = need0.block === 0 && rng.chance(0.5);
  const pool = SKILLS.filter(k => !(noBlock && k === 'block'));
  const skills = { ...need0 };
  for (let i = rng.int(0, 2); i > 0; i--) skills[rng.pick(pool)]++;
  const puzzle = {
    w: W, h: H, rows: L.rows, hatch: L.hatch, exit: L.exit, count, spawnEvery,
    maxFall: 4, maxTicks: 400, need: 1, skills, mods: noBlock ? ['no blockers today'] : [],
  };
  const sol = solveByTriggers(puzzle, L.triggers);
  if (!sol.ok) return null;
  const s = simulate(puzzle, sol.script).summary();
  const blockers = need0.block;
  if (s.saved < count - blockers - 1 || s.saved < 4) return null;
  puzzle.maxTicks = Math.max(200, Math.ceil((s.ticks + 80) / 10) * 10);
  puzzle.need = Math.max(1, s.saved - rng.int(0, 2));
  const none = simulate(puzzle, []).summary();
  if (none.saved >= puzzle.need) return null;
  const fin = simulate(puzzle, sol.script).summary();
  return { puzzle, solution: sol.script, fin };
}

// Hand-built fallback (never expected to be needed; keeps generate() total).
function fallback() {
  const rows = [];
  for (let y = 0; y < H; y++) rows.push(y <= YU ? '.'.repeat(W) : '='.repeat(10) + '...' + '='.repeat(W - 13));
  const puzzle = { w: W, h: H, rows, hatch: { x: 3, y: YU, dir: 1 }, exit: { x: W - 2, y: YU }, count: 10, spawnEvery: 3, maxFall: 4, maxTicks: 200, need: 8, skills: { dig: 0, bridge: 1, block: 0, climb: 1 }, mods: [] };
  const sol = solveByTriggers(puzzle, [{ x: 9, y: YU, skill: 'bridge' }]);
  return { puzzle, solution: sol.script, fin: simulate(puzzle, sol.script).summary() };
}

export async function generate(ctx) {
  let got = null;
  for (let i = 0; i < 60 && !got; i++) got = attempt(ctx.rng);
  if (!got) got = fallback();
  const { puzzle, solution, fin } = got;
  const parRaw = rawPoints(fin, puzzle.need);
  return {
    puzzle,
    secret: { solution, parRaw },
    par: { saved: fin.saved, skills: fin.used, points: parRaw },
  };
}

export function validate(puzzle, secret, submission) {
  const script = checkScript(puzzle, submission);
  const s = simulate(puzzle, script).summary();
  const parRaw = (secret && secret.parRaw) || rawPoints(simulate(puzzle, secret.solution).summary(), puzzle.need);
  return {
    score: scoreOf(puzzle, parRaw, s),
    tiebreak: s.used * 100000 + Math.max(0, s.lastTick),
    detail: { saved: s.saved, need: puzzle.need, skills: s.used, unused: s.unused, lost: s.lost, ticks: s.ticks },
  };
}

export function reveal(puzzle, secret) { return { solution: secret ? secret.solution : [] }; }
