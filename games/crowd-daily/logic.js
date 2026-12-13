// Crowd Daily (#20): one rule per day, rotating by date. Everyone submits once; the day is scored
// against the whole pool (players + disclosed bots) after it closes at 00:00 UTC.
export const meta = { id: 'crowd-daily', hidden: false, crowd: true };

export const RULES = {
  lun: { name: 'Lowest Unique Number', min: 1, max: 100, text: 'Pick a whole number from 1 to 100. The lowest number that exactly one entrant picked wins. Everyone else scores by how close they were to it.' },
  twothirds: { name: 'Two-Thirds', min: 0, max: 100, text: 'Guess a whole number from 0 to 100. The target is two-thirds of the average of all guesses. Closest wins; you lose 10 points per unit away.' },
  minority: { name: 'Minority Choice', text: 'Pick A or B. Whichever side fewer entrants pick wins 1000; the majority gets 300. An exact tie gives everyone 650.' },
};
const ORDER = ['lun', 'twothirds', 'minority'];
const PAIRS = [['Tea', 'Coffee'], ['Mountains', 'Sea'], ['Sunrise', 'Sunset'], ['Cats', 'Dogs'], ['Books', 'Films'], ['Summer', 'Winter'], ['City', 'Countryside'], ['Sweet', 'Salty'], ['Trains', 'Planes'], ['Rain', 'Snow']];

export const dayIndex = date => Math.floor(Date.parse(date + 'T00:00:00Z') / 864e5);
export const ruleFor = date => ORDER[((dayIndex(date) % 3) + 3) % 3];

// Disclosed bots: deterministic per date but drawn from srng so players cannot precompute their picks.
function makeBots(rule, r) {
  const n = r.int(11, 21);
  const bots = [];
  for (let i = 0; i < n; i++) {
    let pick;
    if (rule === 'lun') { const u = r(); pick = u < 0.6 ? r.int(1, 12) : u < 0.9 ? r.int(1, 30) : r.int(1, 100); }
    else if (rule === 'twothirds') { pick = r.chance(0.25) ? r.int(0, 100) : Math.max(0, Math.min(100, r.pick([50, 33, 22, 15, 10, 7, 0, 67]) + r.int(-3, 3))); }
    else pick = r.chance(0.5) ? 'A' : 'B';
    bots.push({ name: `Bot ${String(i + 1).padStart(2, '0')}`, pick });
  }
  return bots;
}

export async function generate(ctx) {
  const rule = ruleFor(ctx.date);
  const R = RULES[rule];
  const puzzle = { rule, name: R.name, text: R.text };
  if (rule === 'minority') { const [a, b] = ctx.rng.pick(PAIRS); puzzle.labels = { A: a, B: b }; }
  else { puzzle.min = R.min; puzzle.max = R.max; }
  return { puzzle, secret: { bots: makeBots(rule, ctx.srng) }, par: null };
}

function checkPick(puzzle, pick) {
  if (puzzle.rule === 'minority') { if (pick !== 'A' && pick !== 'B') throw new Error('pick must be A or B'); return; }
  if (!Number.isInteger(pick) || pick < puzzle.min || pick > puzzle.max) throw new Error(`pick must be a whole number from ${puzzle.min} to ${puzzle.max}`);
}

// Shape check only; real scores come from resolve() after the day closes.
export function validate(puzzle, secret, submission) {
  if (!submission || typeof submission !== 'object' || Array.isArray(submission)) throw new Error('submission must be an object');
  checkPick(puzzle, submission.pick);
  return { score: 0, tiebreak: 0, detail: { pick: submission.pick } };
}

// Pure rule scoring over all picks (players and bots). Returns { scores:[...], target, ... }.
export function scoreRule(puzzle, picks) {
  if (puzzle.rule === 'lun') {
    const count = new Map(); for (const p of picks) count.set(p, (count.get(p) || 0) + 1);
    const uniques = [...count].filter(([, c]) => c === 1).map(([v]) => v).sort((a, b) => a - b);
    if (uniques.length) {
      const W = uniques[0];
      return { target: W, unique: true, scores: picks.map(p => Math.max(0, 1000 - 10 * Math.abs(p - W))) };
    }
    // Nobody unique: no winner. Target is the lowest of the least-picked numbers; best possible is 900.
    const minC = Math.min(...count.values());
    const W = Math.min(...[...count].filter(([, c]) => c === minC).map(([v]) => v));
    return { target: W, unique: false, scores: picks.map(p => Math.max(0, 900 - 10 * Math.abs(p - W))) };
  }
  if (puzzle.rule === 'twothirds') {
    const mean = picks.reduce((s, p) => s + p, 0) / picks.length;
    const target = Math.round((2 / 3) * mean * 100) / 100;
    return { target, mean: Math.round(mean * 100) / 100, scores: picks.map(p => Math.max(0, Math.round(1000 - 10 * Math.abs(p - target)))) };
  }
  const a = picks.filter(p => p === 'A').length, b = picks.length - a;
  const target = a === b ? 'tie' : a < b ? 'A' : 'B';
  return { target, counts: { A: a, B: b }, scores: picks.map(p => (target === 'tie' ? 650 : p === target ? 1000 : 300)) };
}

// entries: [{device, name, submission, t}] (players only). Never throws: malformed entries are skipped.
export function resolve(puzzle, secret, entries) {
  const valid = [];
  for (const e of Array.isArray(entries) ? entries : []) {
    try { if (!e || typeof e.device !== 'string') continue; checkPick(puzzle, e.submission && e.submission.pick); valid.push(e); } catch { /* skip */ }
  }
  // Tiebreak: earlier submission (order index; ties in t broken by device id).
  valid.sort((x, y) => (+x.t || Infinity) - (+y.t || Infinity) || (x.device < y.device ? -1 : x.device > y.device ? 1 : 0));
  const bots = (secret && Array.isArray(secret.bots)) ? secret.bots : [];
  const pool = [
    ...valid.map(e => ({ name: String(e.name || 'player'), bot: false, pick: e.submission.pick })),
    ...bots.map(b => ({ name: b.name, bot: true, pick: b.pick })),
  ];
  const results = [];
  const summary = { rule: puzzle.rule, name: puzzle.name, players: valid.length, bots: bots.length };
  if (!pool.length) return { results, summary: { ...summary, target: null, winner: null, distribution: [], botPicks: [] } };
  const s = scoreRule(puzzle, pool.map(p => p.pick));
  valid.forEach((e, i) => results.push({ device: e.device, score: s.scores[i], tiebreak: i }));
  // Winner: highest score (players before bots, earlier first); only a true win counts.
  let wi = -1; pool.forEach((p, i) => { if (wi < 0 || s.scores[i] > s.scores[wi]) wi = i; });
  const realWin = puzzle.rule === 'lun' ? s.unique : puzzle.rule === 'minority' ? s.target !== 'tie' : true;
  const dist = new Map();
  pool.forEach(p => { const d = dist.get(p.pick) || { players: 0, bots: 0 }; d[p.bot ? 'bots' : 'players']++; dist.set(p.pick, d); });
  const keys = puzzle.rule === 'minority' ? ['A', 'B'] : [...dist.keys()].sort((a, b) => a - b);
  Object.assign(summary, {
    target: s.target,
    ...(s.mean !== undefined ? { mean: s.mean } : {}),
    ...(puzzle.labels ? { labels: puzzle.labels } : {}),
    winner: realWin && puzzle.rule !== 'minority' ? { name: pool[wi].name, bot: pool[wi].bot, pick: pool[wi].pick } : null,
    distribution: keys.map(k => ({ pick: k, players: (dist.get(k) || {}).players || 0, bots: (dist.get(k) || {}).bots || 0 })),
    botPicks: pool.filter(p => p.bot).map((p, i) => ({ name: p.name + ' (bot)', pick: p.pick, score: s.scores[valid.length + i] })),
  });
  return { results, summary };
}
