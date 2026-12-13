// One Room (#10): a tiny generated text adventure. Escape in the fewest commands.
// The world is generated backwards from an item dependency graph (exit needs a key, the key is in a locked
// chest, the chest's key is under a rug, a safe needs a code written on a wall in another room ...), then a
// breadth-first planner over the full game state gives par and proves there are no dead ends.
// One engine (step) is shared by the planner, server validation and the browser UI.
export const meta = { id: 'one-room', hidden: false, crowd: false };

export const VERBS = ['go', 'take', 'drop', 'open', 'look', 'use'];
export const MAX_CMDS = 300;
const MAX_STATES = 20000;   // reject worlds whose state space is larger than this (deterministic bound)
const PAR_MIN = 8, PAR_MAX = 28;

// Positions of items/codes: 0..R-1 room, R+k inside thing k (a box), -1 not yet revealed, -2 carried, -3 used up.
const HIDDEN = -1, INV = -2, USED = -3;

// ---------- flavour pools (original text) ----------
const ROOMS = ['pantry', 'boiler room', 'library', 'greenhouse', 'attic', 'cellar', 'study', 'workshop', 'chapel', 'map room',
  'laundry', 'music room', 'observatory', 'scullery', 'gallery', 'boathouse', 'clock room', 'nursery', 'wine vault', 'print shop'];
const RADJ = ['dusty', 'cramped', 'damp', 'moonlit', 'chilly', 'narrow', 'tilted', 'echoing', 'stuffy', 'flickering', 'cluttered', 'silent', 'draughty', 'low-ceilinged'];
const OPEN = ['Someone left in a hurry.', 'Nothing here has moved in years.', 'The floorboards complain at every step.', 'A single bulb sways on its cord.',
  'The air tastes of old paper.', 'Rain ticks against a boarded window.', 'Your breath hangs in the cold.', 'A clock is ticking somewhere, slightly too fast.',
  'Cobwebs drape the corners like grey lace.', 'A faint smell of oranges lingers.', 'The wallpaper is peeling in long curls.', 'Moths circle a cracked lamp.',
  'There is sawdust on everything.', 'Pipes knock and gurgle behind the walls.', 'A draught carries the smell of the sea.', 'Somebody has scrawled arrows on the skirting board.'];
const KEYS = ['brass key', 'iron key', 'silver key', 'bone-handled key', 'rusty key', 'tiny key', 'copper key', 'skeleton key', 'blue-tagged key', 'heavy key'];
const TOOLS = { crate: ['crowbar', 'pry bar'], vent: ['screwdriver', 'coin-slot driver'], trunk: ['bolt cutters', 'hacksaw'] };
const JUNK = ['wooden spoon', 'tin whistle', 'odd sock', 'chipped teacup', 'deck of cards', 'rubber duck', 'paper fan', 'snow globe', 'yo-yo', 'pine cone'];
const BOX_KEY = ['chest', 'cabinet', 'footlocker', 'writing desk', 'wardrobe', 'sea chest'];
const BOX_CODE = ['wall safe', 'lockbox', 'combination drawer', 'strongbox'];
const BOX_TOOL = { crate: ['nailed crate', 'packing crate'], vent: ['vent grille', 'access panel'], trunk: ['chained trunk', 'padlocked trunk'] };
const BOX_FREE = ['bread bin', 'sewing basket', 'hatbox', 'biscuit tin', 'toolbox', 'laundry hamper'];
const HIDE = ['rug', 'loose floorboard', 'flowerpot', 'cushion', 'coal scuttle', 'umbrella stand', 'stack of newspapers', 'birdcage'];
const SHOW = ['chalkboard', 'calendar', 'fogged mirror', 'scratched plaster', 'framed sampler', 'old ledger', 'blueprint', 'postcard'];
const DECOY = ['portrait', 'stuffed owl', 'grandfather clock', 'globe', 'dartboard', 'barometer', 'fish tank', 'bust of a stranger', 'tapestry', 'sundial'];
const DECOY_TXT = ['It stares back. Nothing useful.', 'You study it closely and learn nothing.', 'Charming, but no help at all.', 'It smells faintly of mothballs.',
  'A small brass plate on it has worn smooth.', 'You give it a tap. It sounds solid.', 'It has seen better days.', 'Lovely. Useless, but lovely.'];
const DOORS = ['oak door', 'iron gate', 'green door', 'sliding door', 'arched door', 'glass door', 'red door', 'swing door'];
const CHUTES = ['laundry chute', 'coal chute', 'steep slide', 'trapdoor'];
const OUTS = ['front door', 'storm hatch', 'garden gate', 'fire escape', 'cellar hatch', 'service door'];
const CODE_LOCK = ['keypad door', 'dial door', 'cipher gate'];

// ---------- engine ----------
export function initState(P) {
  const pos = P.things.map(t => (t.kind === 'item' || t.kind === 'code') ? t.pos0 : 0);
  const flag = P.things.map(t => t.kind === 'box' ? (t.lock === null ? 1 : 0) : 0); // box: bit1 unlocked, bit2 open
  return { room: P.start, pos, flag, ex: P.exits.map(e => e.lock === null ? 1 : 0), out: false };
}
const clone = S => ({ room: S.room, pos: S.pos.slice(), flag: S.flag.slice(), ex: S.ex.slice(), out: S.out });
export const stateKey = S => S.room + '|' + S.pos.join(',') + '|' + S.flag.join('') + '|' + S.ex.join('') + (S.out ? '!' : '');

const R = P => P.rooms.length;
export function visible(P, S, i) {
  const t = P.things[i];
  if (t.kind === 'box' || t.kind === 'fixture') return t.room === S.room;
  const p = S.pos[i];
  if (p === S.room) return true;
  if (p >= R(P)) { const b = p - R(P); return P.things[b].room === S.room && (S.flag[b] & 2) !== 0; }
  return false;
}
export const exitHere = (P, S, j) => { const e = P.exits[j]; return e.a === S.room || (e.b === S.room && !e.oneway); };
const dest = (P, S, j) => { const e = P.exits[j]; return e.a === S.room ? e.b : e.a; };
function invCount(P, S) { let n = 0; P.things.forEach((t, i) => { if (t.kind === 'item' && S.pos[i] === INV) n++; }); return n; }

export function nameOf(P, id) {
  if (id[0] === 'x') { const e = P.exits[+id.slice(1)]; return e.name; }
  const t = P.things[+id.slice(1)]; return t.kind === 'code' ? 'code ' + t.code.split('').join('-') : t.name;
}
function parseId(P, id) {
  if (typeof id !== 'string' || !/^[tx]\d{1,3}$/.test(id)) throw new Error('bad noun ' + String(id).slice(0, 10));
  const n = +id.slice(1);
  if (id[0] === 't' ? n >= P.things.length : n >= P.exits.length) throw new Error('unknown noun ' + id);
  return { x: id[0] === 'x', n };
}

// Apply one command. Returns { S, msg, changed }. Throws only on malformed input.
export function step(P, S0, cmd) {
  if (!Array.isArray(cmd) || cmd.length < 2 || cmd.length > 3) throw new Error('bad command');
  const [v, a, b] = cmd;
  if (!VERBS.includes(v)) throw new Error('bad verb');
  if ((v === 'use') !== (cmd.length === 3)) throw new Error('use needs a target; other verbs take one noun');
  const A = parseId(P, a); const B = v === 'use' ? parseId(P, b) : null;
  if (S0.out) throw new Error('already escaped');
  const S = clone(S0); const nm = id => nameOf(P, id);
  const fail = msg => ({ S: S0, msg, changed: false });
  const ok = msg => ({ S, msg, changed: true });
  const T = A.x ? null : P.things[A.n];
  switch (v) {
    case 'go': {
      if (!A.x || !exitHere(P, S, A.n)) return fail("You can't go that way from here.");
      const e = P.exits[A.n];
      if (!S.ex[A.n]) return fail(`The ${e.name} is locked.`);
      const d = dest(P, S, A.n);
      if (d < 0) { S.out = true; return ok(`You step through the ${e.name} into fresh air. You're out!`); }
      S.room = d; return ok(e.oneway ? `You slide down the ${e.name}. No climbing back up that.` : `You go through the ${e.name}.`);
    }
    case 'take': {
      if (A.x) return fail("You can't carry a doorway.");
      if (T.kind === 'code') return fail('That is in your head, not your hands.');
      if (S.pos[A.n] === INV) return fail('You already have it.');
      if (!visible(P, S, A.n)) return fail("You don't see that here.");
      if (T.kind !== 'item') return fail(`The ${T.name} won't budge.`);
      if (P.cap && invCount(P, S) >= P.cap) return fail(`Your hands are full (you can carry ${P.cap}). Drop something first.`);
      S.pos[A.n] = INV; return ok(`Taken: ${T.name}.`);
    }
    case 'drop': {
      if (A.x || T.kind !== 'item' || S.pos[A.n] !== INV) return fail("You aren't carrying that.");
      S.pos[A.n] = S.room; return ok(`Dropped: ${T.name}.`);
    }
    case 'open': {
      if (A.x) {
        if (!exitHere(P, S, A.n)) return fail("You don't see that here.");
        return fail(S.ex[A.n] ? `The ${P.exits[A.n].name} is already open.` : `The ${P.exits[A.n].name} is locked. ${lockHint(P, P.exits[A.n].lock)}`);
      }
      if (!visible(P, S, A.n)) return fail("You don't see that here.");
      if (T.kind !== 'box') return fail("That doesn't open.");
      if (S.flag[A.n] & 2) return fail(`The ${T.name} is already open.`);
      if (!(S.flag[A.n] & 1)) return fail(`The ${T.name} is locked. ${lockHint(P, T.lock)}`);
      S.flag[A.n] |= 2; return ok(`You open the ${T.name}. ${contents(P, S, A.n)}`);
    }
    case 'look': {
      if (A.x) return fail(exitHere(P, S, A.n) ? P.exits[A.n].desc : "You don't see that here.");
      if (T.kind === 'code') return fail(S.pos[A.n] === INV ? `You remember it: ${nm(a)}.` : "You don't know that yet.");
      if (!visible(P, S, A.n) && S.pos[A.n] !== INV) return fail("You don't see that here.");
      if (T.kind === 'fixture' && T.reveals !== null && S.pos[T.reveals] === HIDDEN) {
        const r = P.things[T.reveals];
        if (r.kind === 'code') { S.pos[T.reveals] = INV; return ok(`${T.text} You memorise the code ${r.code.split('').join('-')}.`); }
        S.pos[T.reveals] = S.room; return ok(`${T.text} You find a ${r.name}!`);
      }
      if (T.kind === 'box') return fail(`${T.desc} ${S.flag[A.n] & 2 ? contents(P, S, A.n) : (S.flag[A.n] & 1 ? 'It is shut.' : lockHint(P, T.lock))}`);
      return fail(T.desc || T.text);
    }
    case 'use': {
      if (A.x || P.things[A.n].kind === 'box' || P.things[A.n].kind === 'fixture') return fail("You can't use that on anything.");
      if (S.pos[A.n] !== INV) return fail(T.kind === 'code' ? "You don't know that code." : "You aren't carrying that.");
      let lock, unlocked, label;
      if (B.x) { if (!exitHere(P, S, B.n)) return fail("You don't see that here."); lock = P.exits[B.n].lock; unlocked = S.ex[B.n]; label = P.exits[B.n].name; }
      else {
        const U = P.things[B.n]; if (!visible(P, S, B.n)) return fail("You don't see that here.");
        if (U.kind !== 'box') return fail(`Using the ${nm(a)} on the ${U.name} does nothing.`);
        lock = U.lock; unlocked = S.flag[B.n] & 1; label = U.name;
      }
      if (unlocked) return fail(`The ${label} is already unlocked.`);
      if (!lock || lock.by !== A.n) return fail(`The ${nm(a)} doesn't work on the ${label}.`);
      if (T.kind === 'code' || T.sub === 'key') S.pos[A.n] = USED;
      if (B.x) { S.ex[B.n] = 1; return ok(`${verbFor(T)} The ${label} swings open.`); }
      S.flag[B.n] |= 3; return ok(`${verbFor(T)} The ${label} opens. ${contents(P, S, B.n)}`);
    }
  }
  return fail('Nothing happens.');
}
const verbFor = T => T.kind === 'code' ? 'You enter the code. Click.' : T.sub === 'key' ? 'The key turns with a clunk and stays stuck in the lock.' : `You put the ${T.name} to work.`;
function lockHint(P, lock) {
  if (!lock) return '';
  const T = P.things[lock.by];
  return T.kind === 'code' ? 'It wants a number code.' : T.sub === 'key' ? 'There is a keyhole.' : T.sub === 'tool' ? 'You will need a tool.' : '';
}
function contents(P, S, b) {
  const inside = P.things.map((t, i) => i).filter(i => S.pos[i] === R(P) + b && (P.things[i].kind === 'item'));
  return inside.length ? 'Inside: ' + inside.map(i => P.things[i].name).join(', ') + '.' : 'It is empty.';
}

// Everything the UI needs to draw the current situation.
export function describe(P, S) {
  const room = P.rooms[S.room];
  const things = []; P.things.forEach((t, i) => { if (t.kind !== 'code' && visible(P, S, i)) things.push({ id: 't' + i, name: t.name, kind: t.kind, open: t.kind === 'box' ? !!(S.flag[i] & 2) : undefined, inBox: S.pos[i] >= R(P) && t.kind === 'item' ? P.things[S.pos[i] - R(P)].name : null }); });
  const inv = []; P.things.forEach((t, i) => { if (S.pos[i] === INV) inv.push({ id: 't' + i, name: nameOf(P, 't' + i), kind: t.kind }); });
  const exits = []; P.exits.forEach((e, j) => { if (exitHere(P, S, j)) { const d = dest(P, S, j); exits.push({ id: 'x' + j, name: e.name, to: d < 0 ? 'outside' : P.rooms[d].name, locked: !S.ex[j], oneway: e.oneway }); } });
  return { room: room.name, desc: room.desc, things, inv, exits, out: S.out, cap: P.cap };
}

// Commands worth trying from S (in-scope nouns only). Used by the planner.
function candidates(P, S) {
  const out = []; const here = []; const inv = [];
  P.things.forEach((t, i) => { if (S.pos[i] === INV) inv.push(i); else if (t.kind !== 'code' && visible(P, S, i)) here.push(i); });
  P.exits.forEach((e, j) => { if (exitHere(P, S, j)) { out.push(['go', 'x' + j]); for (const i of inv) out.push(['use', 't' + i, 'x' + j]); } });
  for (const i of here) {
    const k = P.things[i].kind;
    if (k === 'item') out.push(['take', 't' + i]);
    else if (k === 'box') { out.push(['open', 't' + i]); for (const u of inv) out.push(['use', 't' + u, 't' + i]); }
    else if (k === 'fixture') out.push(['look', 't' + i]);
  }
  for (const i of inv) if (P.things[i].kind === 'item') out.push(['drop', 't' + i]);
  return out;
}

// BFS over all reachable states. Returns { par, plan, states, deadEnds } or null if the state space exceeds the cap.
export function plan(P) {
  const S0 = initState(P); const k0 = stateKey(S0);
  const idx = new Map([[k0, 0]]); const states = [S0]; const prev = [-1]; const via = [null]; const rev = [[]];
  let goal = -1;
  for (let h = 0; h < states.length; h++) {
    const S = states[h]; if (S.out) { if (goal < 0) goal = h; continue; }
    for (const c of candidates(P, S)) {
      const r = step(P, S, c); if (!r.changed) continue;
      const k = stateKey(r.S); let j = idx.get(k);
      if (j === undefined) {
        j = states.length; if (j >= MAX_STATES) return null;
        idx.set(k, j); states.push(r.S); prev.push(h); via.push(c); rev.push([]);
      }
      rev[j].push(h);
    }
  }
  if (goal < 0) return { par: Infinity, plan: null, states: states.length, deadEnds: states.length };
  // Dead ends: reachable states from which no escape is reachable (backward search from every escaped state).
  const good = new Uint8Array(states.length); const q = [];
  states.forEach((S, i) => { if (S.out) { good[i] = 1; q.push(i); } });
  for (let h = 0; h < q.length; h++) for (const p of rev[q[h]]) if (!good[p]) { good[p] = 1; q.push(p); }
  let deadEnds = 0; for (let i = 0; i < states.length; i++) if (!good[i]) deadEnds++;
  const cmds = []; for (let j = goal; j > 0; j = prev[j]) cmds.push(via[j]);
  cmds.reverse();
  return { par: cmds.length, plan: cmds, states: states.length, deadEnds };
}

// ---------- generator ----------
function buildWorld(rng) {
  const nR = rng.int(2, 4);
  const pools = { room: rng.shuffle(ROOMS), radj: rng.shuffle(RADJ), open: rng.shuffle(OPEN), key: rng.shuffle(KEYS), junk: rng.shuffle(JUNK),
    bkey: rng.shuffle(BOX_KEY), bcode: rng.shuffle(BOX_CODE), bfree: rng.shuffle(BOX_FREE), hide: rng.shuffle(HIDE), show: rng.shuffle(SHOW),
    decoy: rng.shuffle(DECOY), dtxt: rng.shuffle(DECOY_TXT), door: rng.shuffle(DOORS), chute: rng.shuffle(CHUTES), clock: rng.shuffle(CODE_LOCK) };
  const take = k => pools[k].pop();
  const rooms = []; for (let i = 0; i < nR; i++) { const n = take('room'); rooms.push({ name: `${take('radj')} ${n}`, desc: `This was once ${article(n)} ${n}. ${take('open')}` }); }
  const things = []; const exits = [];
  const usedTools = new Set();
  for (let i = 1; i < nR; i++) {
    const p = rng.int(0, i - 1); const oneway = nR >= 3 && rng.chance(0.25);
    exits.push(oneway ? { name: take('chute'), a: p, b: i, oneway: true, lock: null, desc: 'It only goes one way: down.' }
      : { name: take('door'), a: p, b: i, oneway: false, lock: null, desc: 'An ordinary door, if a little scuffed.' });
  }
  const exitRoom = rng.int(nR > 2 ? 1 : 0, nR - 1);
  const outName = rng.pick(OUTS);
  exits.push({ name: outName, a: exitRoom, b: -1, oneway: false, lock: null, desc: 'Daylight leaks around its edges. This is the way out.' });
  const outIdx = exits.length - 1;

  const add = t => { things.push(t); return things.length - 1; };
  const roomIn = () => rng.int(0, nR - 1);
  function lockWith(target, isExit, depth, style) {
    // style: 'key' | 'code' | crate/vent/trunk (tool)
    let by;
    if (style === 'code') {
      const code = String(rng.int(100, 9999)).padStart(3, '0');
      by = add({ kind: 'code', name: 'code', code, pos0: HIDDEN });
      const fx = take('show');
      add({ kind: 'fixture', name: fx, room: roomIn(), reveals: by, text: `Scrawled on the ${fx}, half rubbed out: ${code.split('').join('-')}.`, desc: '' });
    } else if (style === 'key') {
      by = add({ kind: 'item', sub: 'key', name: take('key'), pos0: HIDDEN, desc: 'A key. It must fit something.' });
      hide(by, depth);
    } else {
      const tool = TOOLS[style][usedTools.has(style) ? 1 : 0]; usedTools.add(style);
      by = add({ kind: 'item', sub: 'tool', name: tool, pos0: HIDDEN, desc: `A sturdy ${tool}.` });
      hide(by, depth);
    }
    if (isExit) exits[target].lock = { by }; else things[target].lock = { by };
  }
  function hide(item, depth) {
    const room = roomIn();
    const mode = rng.pick(depth > 0 ? ['loose', 'under', 'box', 'box', 'box'] : ['loose', 'under', 'under']);
    if (mode === 'loose') { things[item].pos0 = room; return; }
    if (mode === 'under') {
      const fx = take('hide');
      add({ kind: 'fixture', name: fx, room, reveals: item, text: `You look under the ${fx}.`, desc: '' });
      things[item].pos0 = HIDDEN; return;
    }
    let style = depth > 0 && rng.chance(0.75) ? rng.pick(['key', 'key', 'code', 'crate', 'vent', 'trunk']) : 'free';
    if (TOOLS[style] && usedTools.has(style)) style = 'key';
    const name = style === 'key' ? take('bkey') : style === 'code' ? take('bcode') : style === 'free' ? take('bfree') : BOX_TOOL[style][rng.int(0, 1)];
    if (things.some(t => t.name === name)) { things[item].pos0 = room; return; }
    const b = add({ kind: 'box', name, room, lock: null, desc: `A ${name}.` });
    things[item].pos0 = nR + b;
    if (style !== 'free') lockWith(b, false, depth - 1, style);
  }
  const depth = rng.int(2, 4);
  lockWith(outIdx, true, depth, rng.chance(0.3) ? 'code' : 'key');
  exits.forEach((e, j) => { if (j !== outIdx && !e.oneway && rng.chance(0.3)) lockWith(j, true, rng.int(0, 1), rng.chance(0.25) ? 'code' : 'key'); });
  exits.forEach(e => { if (e.lock && things[e.lock.by].kind === 'code' && e.b >= 0) e.name = take('clock'); });
  // Red herrings: decoy fixtures, maybe an empty box and a junk item.
  for (let k = rng.int(1, 2); k > 0; k--) add({ kind: 'fixture', name: take('decoy'), room: roomIn(), reveals: null, text: take('dtxt'), desc: '' });
  if (rng.chance(0.5)) add({ kind: 'box', name: take('bfree'), room: roomIn(), lock: null, desc: 'Worth a look, maybe.' });
  for (let k = rng.int(0, 2); k > 0; k--) add({ kind: 'item', sub: 'junk', name: take('junk'), pos0: roomIn(), desc: 'It is of no obvious use.' });
  // fill descs
  for (const t of things) {
    if (t.kind === 'fixture' && !t.desc) t.desc = t.reveals === null ? t.text : `A ${t.name}. Worth a closer look?`;
    if (t.kind === 'item' && !t.desc) t.desc = `A ${t.name}.`;
  }
  // Deterministic, unordered-looking ids: shuffle things? Keep order (ids are opaque to players).
  const cap = rng.chance(0.25) ? 2 : null;
  return { rooms, exits, things: things.map(t => ({ ...t, room: t.room === undefined ? null : t.room, lock: t.lock === undefined ? null : t.lock, reveals: t.reveals === undefined ? null : t.reveals })), start: 0, cap };
}
const article = n => (/^[aeiou]/.test(n) ? 'an' : 'a');

export async function generate(ctx) {
  const { rng } = ctx;
  for (let attempt = 0; attempt < 200; attempt++) {
    const P = buildWorld(rng);
    const res = plan(P);
    if (!res || !res.plan || res.deadEnds > 0) continue; // unsolvable, too big, or has dead ends: reject
    if (res.par < PAR_MIN || res.par > PAR_MAX) continue;
    return { puzzle: P, secret: { plan: res.plan }, par: res.par };
  }
  throw new Error('one-room: no world found');
}

function replay(P, cmds) {
  if (!Array.isArray(cmds) || cmds.length < 1 || cmds.length > MAX_CMDS) throw new Error('cmds must be a list of 1..' + MAX_CMDS + ' commands');
  let S = initState(P); let useless = 0; const visited = new Set([S.room]);
  for (const c of cmds) {
    const r = step(P, S, c); // throws on malformed commands or commands after escaping
    if (!r.changed) useless++;
    S = r.S; visited.add(S.room);
  }
  return { S, useless, visited: visited.size };
}

export function validate(P, secret, submission) {
  if (!submission || typeof submission !== 'object') throw new Error('submission must be an object');
  const { S, useless, visited } = replay(P, submission.cmds);
  const n = submission.cmds.length; const par = secret.plan.length;
  const score = S.out ? Math.max(0, Math.min(1000, Math.round(1000 * par / n) - 20 * useless)) : 0;
  return { score, tiebreak: visited, detail: { escaped: S.out ? 'yes' : 'no', commands: n, useless, rooms: visited } };
}

export function reveal(P, secret) {
  return { plan: secret.plan.map(c => c[0] + ' ' + nameOf(P, c[1]) + (c[2] ? ' on ' + nameOf(P, c[2]) : '')) };
}
