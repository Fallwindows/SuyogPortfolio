// Secret Rule (#9): a hidden rule decides which card may be played next. Work it out from an example line,
// test cards from your hand, then answer a five-card quiz.
//
// Hidden state: the rule and the quiz answers are chosen with ctx.srng and live only in `secret`.
// The public puzzle holds the example line (accepted cards, with rejected attempts listed beneath the card
// they were tried after), the player's hand, and the quiz questions ("after card P, is card C legal?").
//
// Rule grammar: a rule is one ATOM, or two atoms joined by AND / OR. Atoms look at the candidate card C and
// (for relational atoms) the previous accepted card P. A card id is 0..51: rank = id % 13 + 1 (A=1 .. K=13),
// suit = floor(id / 13): 0 spades (black), 1 hearts (red), 2 diamonds (red), 3 clubs (black).
//
// Generation:
//  1. pick a target rule from a curated list (sensible, legal for 25-75% of all (P, C) pairs);
//  2. build the example line card by card, mostly choosing the card that rules out the most competing
//     hypotheses in the whole grammar, until the target is the only rule of its complexity or lower that
//     fits every example (so it is inferable, preferring the simplest explanation);
//  3. choose five quiz questions that separate the target from its near-miss rules (the hypotheses whose
//     truth tables are closest to it, plus any more complex rule that still fits the line). Boards that
//     can't separate every near miss are rejected.

export const meta = { id: 'secret-rule', hidden: true, crowd: false };
export const HAND = 6;
export const QUIZ = 5;

export const rank = id => id % 13 + 1;
export const suit = id => Math.floor(id / 13);
export const red = id => suit(id) === 1 || suit(id) === 2;
const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const SUITS = ['spades', 'hearts', 'diamonds', 'clubs'];
export const cardName = id => `${RANKS[rank(id) - 1]} of ${SUITS[suit(id)]}`;

// [key, description, (p, c) => bool]
const ATOMS = [
  ['red', 'the card is red', (p, c) => red(c)],
  ['black', 'the card is black', (p, c) => !red(c)],
  ['s0', 'the card is a spade', (p, c) => suit(c) === 0],
  ['s1', 'the card is a heart', (p, c) => suit(c) === 1],
  ['s2', 'the card is a diamond', (p, c) => suit(c) === 2],
  ['s3', 'the card is a club', (p, c) => suit(c) === 3],
  ['even', 'the rank is even', (p, c) => rank(c) % 2 === 0],
  ['odd', 'the rank is odd', (p, c) => rank(c) % 2 === 1],
  ['le6', 'the rank is 6 or lower', (p, c) => rank(c) <= 6],
  ['le7', 'the rank is 7 or lower', (p, c) => rank(c) <= 7],
  ['le8', 'the rank is 8 or lower', (p, c) => rank(c) <= 8],
  ['ge6', 'the rank is 6 or higher', (p, c) => rank(c) >= 6],
  ['ge7', 'the rank is 7 or higher', (p, c) => rank(c) >= 7],
  ['ge8', 'the rank is 8 or higher', (p, c) => rank(c) >= 8],
  ['face', 'the card is a face card (J, Q, K)', (p, c) => rank(c) >= 11],
  ['nonface', 'the card is not a face card', (p, c) => rank(c) <= 10],
  ['sameColor', 'it is the same colour as the previous card', (p, c) => red(p) === red(c)],
  ['diffColor', 'it is a different colour from the previous card', (p, c) => red(p) !== red(c)],
  ['sameSuit', 'it is the same suit as the previous card', (p, c) => suit(p) === suit(c)],
  ['diffSuit', 'it is a different suit from the previous card', (p, c) => suit(p) !== suit(c)],
  ['sameRank', 'it is the same rank as the previous card', (p, c) => rank(p) === rank(c)],
  ['sameParity', 'its rank has the same parity (odd/even) as the previous card', (p, c) => rank(p) % 2 === rank(c) % 2],
  ['diffParity', 'its rank switches between odd and even from the previous card', (p, c) => rank(p) % 2 !== rank(c) % 2],
  ['higher', 'it ranks higher than the previous card', (p, c) => rank(c) > rank(p)],
  ['lower', 'it ranks lower than the previous card', (p, c) => rank(c) < rank(p)],
  ['sum13', 'its rank plus the previous rank is 13 or less', (p, c) => rank(p) + rank(c) <= 13],
  ['sum14', 'its rank plus the previous rank is 14 or less', (p, c) => rank(p) + rank(c) <= 14],
  ['sum15', 'its rank plus the previous rank is 15 or less', (p, c) => rank(p) + rank(c) <= 15],
  ['sum16', 'its rank plus the previous rank is 16 or less', (p, c) => rank(p) + rank(c) <= 16],
  ['near2', 'its rank is within 2 of the previous rank', (p, c) => Math.abs(rank(p) - rank(c)) <= 2],
  ['near3', 'its rank is within 3 of the previous rank', (p, c) => Math.abs(rank(p) - rank(c)) <= 3],
  ['near4', 'its rank is within 4 of the previous rank', (p, c) => Math.abs(rank(p) - rank(c)) <= 4],
];
const ATOM = Object.fromEntries(ATOMS.map(([k, d, f]) => [k, { d, f }]));

// Rule spec: 'atom' | 'atom&atom' | 'atom|atom'.
export function ruleFn(spec) {
  const m = /^(\w+)([&|])(\w+)$/.exec(spec);
  if (!m) { const a = ATOM[spec]; if (!a) throw new Error('bad rule'); return a.f; }
  const a = ATOM[m[1]].f, b = ATOM[m[3]].f;
  return m[2] === '&' ? (p, c) => a(p, c) && b(p, c) : (p, c) => a(p, c) || b(p, c);
}
export function ruleText(spec) {
  const m = /^(\w+)([&|])(\w+)$/.exec(spec);
  if (!m) return `A card is legal if ${ATOM[spec].d}.`;
  return `A card is legal if ${ATOM[m[1]].d} ${m[2] === '&' ? 'AND' : 'OR'} ${ATOM[m[3]].d}.`;
}
const complexity = spec => (/[&|]/.test(spec) ? 2 : 1);

// Curated targets: readable rules a person can plausibly find.
export const TARGETS = [
  'diffColor', 'sameColor', 'diffParity', 'sum15', 'sum14', 'near3', 'even', 'red', 'le7', 'diffSuit',
  'sameSuit|sameRank', 'red|face', 'sameColor|higher', 'even|sameSuit', 'diffColor&sum16', 'diffColor&nonface',
  'odd|face', 'black|sameRank', 'diffParity&near4', 'higher|s1', 'diffSuit&le8', 'lower|sameColor',
];

// Truth tables over all 52*52 (P, C) pairs, P != C, built once per process.
const PAIRS = []; for (let p = 0; p < 52; p++) for (let c = 0; c < 52; c++) if (p !== c) PAIRS.push([p, c]);
let HYP = null;
function hypotheses() {
  if (HYP) return HYP;
  const specs = ATOMS.map(a => a[0]);
  for (let i = 0; i < ATOMS.length; i++) for (let j = i + 1; j < ATOMS.length; j++) {
    specs.push(ATOMS[i][0] + '&' + ATOMS[j][0], ATOMS[i][0] + '|' + ATOMS[j][0]);
  }
  for (const t of TARGETS) if (!specs.includes(t)) specs.push(t);
  const seen = new Map(); const out = [];
  for (const spec of specs) {
    const f = ruleFn(spec); const tab = new Uint8Array(PAIRS.length);
    for (let k = 0; k < PAIRS.length; k++) tab[k] = f(PAIRS[k][0], PAIRS[k][1]) ? 1 : 0;
    let ones = 0; for (const v of tab) ones += v;
    if (ones === 0 || ones === tab.length) continue; // constant rules are not hypotheses
    const key = tab.join('');
    const prev = seen.get(key);
    if (prev) { if (complexity(spec) < prev.cx) { prev.spec = spec; prev.cx = complexity(spec); } continue; }
    const h = { spec, cx: complexity(spec), tab, ones };
    seen.set(key, h); out.push(h);
  }
  HYP = out; return HYP;
}
const pairIndex = (p, c) => p * 51 + (c > p ? c - 1 : c);
const hypFor = spec => { const f = ruleFn(spec); return hypotheses().find(h => PAIRS.every(([p, c], k) => h.tab[k] === (f(p, c) ? 1 : 0))); };

function buildDay(srng, spec) {
  const H = hypotheses(); const target = hypFor(spec); const f = ruleFn(spec);
  const deck = srng.shuffle([...Array(52).keys()]);
  const start = deck.pop();
  const line = [{ c: start, rej: [] }];
  let last = start;
  let alive = H.filter(h => h !== target);
  const rival = () => alive.filter(h => h.cx <= target.cx);
  let plays = 0, acc = 0, rej = 0;
  while (plays < 26) {
    if (rival().length === 0 && plays >= (target.cx === 1 ? 10 : 15)) break;
    if (deck.length < HAND + QUIZ + 2) return null;
    let pickIdx;
    if (srng.chance(0.3)) pickIdx = deck.length - 1;
    else {
      let best = -1;
      for (let i = deck.length - 1; i >= 0; i--) {
        const k = pairIndex(last, deck[i]); const t = target.tab[k];
        let s = 0; for (const h of alive) if (h.tab[k] !== t) s += h.cx <= target.cx ? 4 : 1;
        // keep accepted/rejected roughly balanced
        if (t ? acc > rej + 3 : rej > acc + 1) s *= 0.5;
        if (s > best) { best = s; pickIdx = i; }
      }
    }
    const c = deck.splice(pickIdx, 1)[0];
    const k = pairIndex(last, c); const ok = f(last, c);
    alive = alive.filter(h => h.tab[k] === (ok ? 1 : 0));
    if (ok) { line.push({ c, rej: [] }); last = c; acc++; } else { line[line.length - 1].rej.push(c); rej++; }
    plays++;
  }
  if (rival().length) return null;
  if (acc < 4 || rej < 3) return null;
  const hand = deck.splice(deck.length - HAND, HAND);
  // Near misses: closest truth tables, plus every surviving (more complex) hypothesis.
  const dist = h => { let d = 0; for (let k = 0; k < h.tab.length; k++) d += h.tab[k] !== target.tab[k]; return d; };
  const scored = H.filter(h => h !== target).map(h => ({ h, d: dist(h) })).sort((a, b) => a.d - b.d || (a.h.spec < b.h.spec ? -1 : 1));
  const near = new Set(scored.slice(0, 10).map(x => x.h));
  for (const h of alive) near.add(h);
  const nearArr = [...near];
  const used = new Set(line.flatMap(x => [x.c, ...x.rej]).concat(hand));
  const pool = deck.filter(c => !used.has(c));
  // Candidate questions: (P, C) with P any card and C from the unused pool.
  const cands = [];
  for (let n = 0; n < 500; n++) {
    const p = srng.int(0, 51), c = srng.pick(pool);
    if (p === c) continue;
    const k = pairIndex(p, c);
    cands.push({ p, c, k, ans: target.tab[k] === 1 });
  }
  const quiz = []; const covered = new Set();
  for (let q = 0; q < QUIZ; q++) {
    const yes = quiz.filter(x => x.ans).length, no = quiz.length - yes;
    let best = null, bs = -1;
    for (const x of cands) {
      if (quiz.some(y => y.c === x.c)) continue;
      if ((x.ans && yes >= 3) || (!x.ans && no >= 3)) continue;
      let s = 0; for (const h of nearArr) if (!covered.has(h) && h.tab[x.k] !== target.tab[x.k]) s++;
      if (s > bs) { bs = s; best = x; }
    }
    if (!best) return null;
    quiz.push(best);
    for (const h of nearArr) if (h.tab[best.k] !== target.tab[best.k]) covered.add(h);
  }
  if (covered.size < nearArr.length) return null;
  return { line, hand, quiz, start };
}

export async function generate(ctx) {
  const { srng } = ctx;
  const H = hypotheses();
  const targets = TARGETS.filter(t => { const h = hypFor(t); return h && h.ones / PAIRS.length >= 0.25 && h.ones / PAIRS.length <= 0.75; });
  for (let attempt = 0; attempt < 60; attempt++) {
    const spec = srng.pick(targets);
    const day = buildDay(srng, spec);
    if (!day) continue;
    const easy = complexity(spec) === 1;
    const relational = /same|diff|higher|lower|sum|near/.test(spec);
    return {
      puzzle: {
        line: day.line, hand: day.hand,
        quiz: day.quiz.map(x => ({ prev: x.p, card: x.c })),
        hint: easy ? (relational ? 'Hint: the rule compares each card with the previous one.' : 'Hint: the rule looks only at the card being played.') : null,
      },
      secret: { rule: spec, answers: day.quiz.map(x => x.ans) },
      par: { quiz: `${QUIZ}/${QUIZ}`, plays: 0, score: 1000 },
    };
  }
  throw new Error('no inferable rule found');
}

// Replay the player's test plays (hand indices) against the line end.
function checkPlays(puzzle, plays) {
  if (!Array.isArray(plays) || plays.length > puzzle.hand.length) throw new Error(`at most ${puzzle.hand.length} plays`);
  const seen = new Set();
  for (const i of plays) {
    if (!Number.isInteger(i) || i < 0 || i >= puzzle.hand.length) throw new Error('bad hand index');
    if (seen.has(i)) throw new Error('card played twice');
    seen.add(i);
  }
}
function replay(puzzle, secret, plays) {
  const f = ruleFn(secret.rule);
  let last = puzzle.line[puzzle.line.length - 1].c;
  return plays.map(i => { const c = puzzle.hand[i]; const ok = f(last, c); if (ok) last = c; return { i, card: c, accepted: ok }; });
}

export function respond(puzzle, secret, actions) {
  try { checkPlays(puzzle, actions); } catch (e) { return { error: e.message }; }
  if (!actions.length) return { error: 'no play' };
  const r = replay(puzzle, secret, actions);
  return { ...r[r.length - 1], n: actions.length };
}

export function validate(puzzle, secret, submission, ctx = {}) {
  if (!submission || typeof submission !== 'object') throw new Error('bad submission');
  const { plays, answers } = submission;
  checkPlays(puzzle, plays);
  if (!Array.isArray(answers) || answers.length !== QUIZ || !answers.every(a => typeof a === 'boolean')) throw new Error('answer all five quiz cards (true/false)');
  const correct = answers.filter((a, i) => a === secret.answers[i]).length;
  const nPlays = Math.min(HAND, Math.max(plays.length, ctx.actCount || 0)); // server-observed plays win
  const eff = Math.max(0, 1 - nPlays / HAND);
  const score = Math.round(800 * correct / QUIZ + 200 * eff);
  return { score, tiebreak: nPlays, detail: { quiz: `${correct}/${QUIZ}`, tested: nPlays } };
}

export function reveal(puzzle, secret) {
  return { rule: ruleText(secret.rule), answers: secret.answers };
}
