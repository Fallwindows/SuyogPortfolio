// Secret Rule UI: example line, test plays from the hand (server-checked), five-card quiz, submit.
export const how = 'A hidden rule decides which card may follow the last accepted card. Study the line (accepted cards in a row, rejected tries beneath), test cards from your hand if you need to (each test costs efficiency), then answer the five-card quiz.';

const $ = (t, a = {}, ...k) => { const e = document.createElement(t); for (const [x, v] of Object.entries(a)) x === 'class' ? e.className = v : x === 'text' ? e.textContent = v : e.setAttribute(x, v); k.flat().forEach(c => e.append(c)); return e; };
const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const SUITS = ['♠', '♥', '♦', '♣'];
const SNAME = ['spades', 'hearts', 'diamonds', 'clubs'];
const rank = id => id % 13, suit = id => Math.floor(id / 13);
const isRed = id => suit(id) === 1 || suit(id) === 2;
const name = id => `${RANKS[rank(id)]} of ${SNAME[suit(id)]} (${isRed(id) ? 'red' : 'black'})`;
const short = id => RANKS[rank(id)] + SUITS[suit(id)];

const CSS = `
.sr{--red:#b3261e}
@media (prefers-color-scheme:dark){.sr{--red:#ff8a80}}
.sr h2{font-size:18px;margin:22px 0 6px}
.sr-card{display:inline-flex;flex-direction:column;align-items:center;justify-content:center;width:44px;height:58px;border:1px solid var(--rule);border-radius:6px;background:var(--bg);color:var(--text);font-size:17px;line-height:1.1;font-weight:600;box-sizing:border-box}
.sr-card .s{font-size:19px}
.sr-card.red{color:var(--red)}
.sr-line{display:flex;flex-wrap:wrap;gap:12px 6px;align-items:flex-start}
.sr-col{display:flex;flex-direction:column;gap:4px;align-items:center}
.sr-col .rej{opacity:.7;transform:scale(.86);transform-origin:top;border-style:dashed;position:relative}
.sr-col .rej::after{content:'✗';position:absolute;top:-6px;right:-6px;font-size:12px;color:var(--muted);background:var(--bg);border-radius:50%}
.sr-col .mine{outline:2px solid var(--link);outline-offset:1px}
.sr-hand{display:flex;flex-wrap:wrap;gap:8px}
.sr-hand button.sr-card{cursor:pointer;font:inherit;font-size:17px;font-weight:600}
.sr-hand button[aria-pressed=true]{outline:3px solid var(--link);outline-offset:2px}
.sr-hand button:disabled{opacity:.35;cursor:default}
.sr-q{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:8px 0;border-bottom:1px solid var(--rule)}
.sr-q .t{color:var(--muted);font-size:15px}
.sr-q .g-btn{min-width:64px;min-height:44px}
.sr-q .g-btn[aria-pressed=true]{background:var(--text);color:var(--bg);border-color:var(--text)}
.sr-q .res{font-size:15px;font-weight:600}
.sr .g-btn{min-height:44px}
.sr-legend{font-size:14px;color:var(--muted)}
`;

function cardEl(id, tag = 'span', cls = '') {
  const e = $(tag, { class: `sr-card ${isRed(id) ? 'red' : 'black'} ${cls}`.trim() });
  e.append($('span', { text: RANKS[rank(id)], 'aria-hidden': 'true' }), $('span', { class: 's', text: SUITS[suit(id)], 'aria-hidden': 'true' }));
  if (tag === 'span') { e.setAttribute('role', 'img'); e.setAttribute('aria-label', name(id)); }
  return e;
}

export async function mount(root, ctx) {
  const P = ctx.puzzle; const NQ = P.quiz.length; const NH = P.hand.length;
  root.append($('style', { text: CSS }));
  const st = Object.assign({ plays: [], resp: [], answers: Array(NQ).fill(null), done: false }, ctx.load() || {});
  const save = () => ctx.save(st);
  let sel = null, busy = false, revealData = null;

  const wrap = $('div', { class: 'sr' });
  const lineBox = $('div', { class: 'sr-line', role: 'list', 'aria-label': 'Card line' });
  const hint = P.hint ? $('p', { class: 'g-note', text: P.hint }) : null;
  const handBox = $('div', { class: 'sr-hand' });
  const playBtn = $('button', { class: 'g-btn', type: 'button', text: 'Test selected card' });
  const status = $('p', { class: 'g-note', 'aria-live': 'polite' });
  const quizBox = $('div');
  const submitBtn = $('button', { class: 'g-btn primary', type: 'button', text: 'Submit' });
  const ruleBox = $('p', { 'aria-live': 'polite' });
  wrap.append(
    $('h2', { text: 'The line' }),
    $('p', { class: 'sr-legend', text: 'Accepted cards run left to right. Dashed cards with ✗ were rejected after the card above them. Cards you test are outlined.' }),
    lineBox, hint || '',
    $('h2', { text: 'Your hand' }),
    $('p', { class: 'sr-legend', text: `Optional: test a card against the end of the line. Each test lowers the efficiency bonus (200 points shared over ${NH} cards).` }),
    handBox, $('div', { class: 'g-row' }, playBtn), status,
    $('h2', { text: 'Quiz' }),
    $('p', { class: 'sr-legend', text: 'Would each card be legal straight after the card shown?' }),
    quizBox, $('div', { class: 'g-row' }, submitBtn), ruleBox,
  );
  root.append(wrap);

  // Quiz rows (built once).
  const qBtns = P.quiz.map((q, i) => {
    const yes = $('button', { class: 'g-btn', type: 'button', text: 'Yes ✓', 'aria-label': `Quiz ${i + 1}: yes, legal` });
    const no = $('button', { class: 'g-btn', type: 'button', text: 'No ✗', 'aria-label': `Quiz ${i + 1}: no, not legal` });
    const res = $('span', { class: 'res' });
    yes.addEventListener('click', () => answer(i, true)); no.addEventListener('click', () => answer(i, false));
    quizBox.append($('div', { class: 'sr-q', role: 'group', 'aria-label': `Quiz ${i + 1}: after ${name(q.prev)}, is ${name(q.card)} legal?` },
      $('span', { class: 't', text: `${i + 1}. After` }), cardEl(q.prev), $('span', { class: 't', text: 'is' }), cardEl(q.card), $('span', { class: 't', text: 'legal?' }), yes, no, res));
    return { yes, no, res };
  });
  // Hand buttons (built once).
  const hBtns = P.hand.map((c, i) => {
    const b = cardEl(c, 'button');
    b.type = 'button';
    b.addEventListener('click', () => { if (st.done || busy || st.plays.includes(i)) return; sel = sel === i ? null : i; render(); });
    b.addEventListener('dblclick', () => { sel = i; play(); });
    handBox.append(b); return b;
  });

  function render() {
    // Line: example + the player's tests.
    lineBox.replaceChildren();
    const cols = P.line.map(x => ({ c: x.c, rej: x.rej.map(r => ({ c: r })), mine: false }));
    st.resp.forEach(r => { if (r.accepted) cols.push({ c: r.card, rej: [], mine: true }); else cols[cols.length - 1].rej.push({ c: r.card, mine: true }); });
    cols.forEach((col, k) => {
      const box = $('div', { class: 'sr-col', role: 'listitem', 'aria-label': `Position ${k + 1}: ${name(col.c)} accepted${col.rej.length ? '; then rejected: ' + col.rej.map(r => name(r.c)).join(', ') : ''}` });
      box.append(cardEl(col.c, 'span', col.mine ? 'mine' : ''));
      col.rej.forEach(r => box.append(cardEl(r.c, 'span', 'rej' + (r.mine ? ' mine' : ''))));
      lineBox.append(box);
    });
    const lock = st.done || busy;
    hBtns.forEach((b, i) => {
      const used = st.plays.includes(i);
      b.disabled = lock || used;
      b.setAttribute('aria-pressed', String(sel === i));
      const r = st.resp.find(x => x.i === i);
      b.setAttribute('aria-label', `${name(P.hand[i])}${used ? (r && r.accepted ? ', tested: accepted' : ', tested: rejected') : ''}`);
    });
    playBtn.disabled = lock || sel === null;
    playBtn.textContent = sel === null ? 'Test selected card' : `Test ${short(P.hand[sel])}`;
    qBtns.forEach(({ yes, no, res }, i) => {
      yes.setAttribute('aria-pressed', String(st.answers[i] === true));
      no.setAttribute('aria-pressed', String(st.answers[i] === false));
      yes.disabled = no.disabled = lock;
      if (revealData) {
        const ok = revealData.answers[i] === st.answers[i];
        res.textContent = `${ok ? '✓ right' : '✗ wrong'} (${revealData.answers[i] ? 'legal' : 'not legal'})`;
      }
    });
    const left = st.answers.filter(a => a === null).length;
    submitBtn.disabled = lock || left > 0;
    submitBtn.textContent = st.done ? 'Submitted' : left ? `Answer ${left} more` : 'Submit';
    if (!status.textContent) status.textContent = `Cards tested: ${st.plays.length} / ${NH}`;
  }
  function answer(i, v) { if (st.done || busy) return; st.answers[i] = v; save(); render(); }
  async function play() {
    if (sel === null || busy || st.done) return;
    const i = sel; busy = true; render();
    try {
      const r = await ctx.act([...st.plays, i]);
      st.plays.push(i); st.resp.push({ i, card: r.card, accepted: !!r.accepted }); sel = null; save();
      status.textContent = `${name(r.card)}: ${r.accepted ? 'accepted ✓' : 'rejected ✗'}. Cards tested: ${st.plays.length} / ${NH}`;
    } catch (e) { status.textContent = 'Could not test card: ' + e.message; }
    busy = false; render();
  }
  playBtn.addEventListener('click', play);
  submitBtn.addEventListener('click', async () => {
    if (st.done || st.answers.some(a => a === null)) return;
    if (!confirm(`Submit your quiz answers (${st.plays.length} card${st.plays.length === 1 ? '' : 's'} tested)? This is your one ranked attempt.`)) return;
    busy = true; render();
    try { await ctx.submit({ plays: st.plays.slice(), answers: st.answers.slice() }); st.done = true; save(); }
    catch { /* shell shows the error */ }
    busy = false; render();
  });
  ctx.onResult = r => {
    if (r && r.reveal) { revealData = r.reveal; st.done = true; save(); ruleBox.textContent = 'The rule: ' + r.reveal.rule; }
    render();
  };
  render();
}
