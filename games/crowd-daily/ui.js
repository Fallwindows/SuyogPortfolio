import { api } from '../core/client.js';

export const how = 'One rule a day, one pick per player, scored against everyone playing today plus a few disclosed bots. Rules rotate: Lowest Unique Number, Two-Thirds of the average, and Minority Choice. Results at 00:00 UTC.';

const CSS = `
.cd-wrap{display:grid;gap:18px}
.cd-sec{border:1px solid var(--rule);border-radius:10px;padding:14px 16px}
.cd-sec h2{font-size:18px;font-weight:600;margin:0 0 8px}
.cd-wrap .g-btn{min-height:44px;min-width:44px}
.cd-num{font:inherit;font-size:22px;width:4.5em;min-height:44px;text-align:center;padding:6px;border:1px solid var(--rule);border-radius:8px;background:transparent;color:var(--text);font-variant-numeric:tabular-nums}
.cd-ab{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.cd-ab .g-btn{min-height:72px;font-size:18px;display:flex;flex-direction:column;align-items:center;justify-content:center}
.cd-ab .g-btn b{font-size:26px;line-height:1}
.cd-ab .g-btn[aria-pressed="true"]{background:var(--text);color:var(--bg);border-color:var(--text)}
.cd-ab .g-btn[aria-pressed="true"]::after{content:"✓ selected";font-size:13px}
.cd-bars{display:grid;gap:4px;margin-top:8px;font-variant-numeric:tabular-nums;font-size:15px}
.cd-bar{display:grid;grid-template-columns:3.2em 1fr 4.5em;gap:8px;align-items:center}
.cd-bar i{display:flex;height:14px}
.cd-bar i span{display:block;height:100%}
.cd-bar .p,.cd-key .p{background:var(--link)}
.cd-bar .b,.cd-key .b{background:repeating-linear-gradient(45deg,var(--muted) 0 3px,transparent 3px 6px);border:1px solid var(--muted)}
.cd-bar.win{font-weight:600}
.cd-key{display:flex;gap:14px;flex-wrap:wrap;font-size:14px;color:var(--muted);margin-top:6px}
.cd-key i{display:inline-block;width:14px;height:10px;margin-right:4px;vertical-align:middle}
`;

const el = (t, a = {}, ...kids) => {
  const e = document.createElement(t);
  for (const [k, v] of Object.entries(a)) k === 'class' ? (e.className = v) : k === 'text' ? (e.textContent = v) : e.setAttribute(k, v);
  kids.flat().forEach(c => e.append(c));
  return e;
};
const prevDay = d => new Date(Date.parse(d + 'T00:00:00Z') - 864e5).toISOString().slice(0, 10);
const RULE_NAMES = { lun: 'Lowest Unique Number', twothirds: 'Two-Thirds', minority: 'Minority Choice' };

// Renders a resolved day's summary: target, winner, and the pick distribution (players vs bots).
function summaryView(s, date) {
  const box = el('div');
  if (!s) { box.append(el('p', { class: 'g-note', text: `No results stored for ${date}.` })); return box; }
  const lab = v => (s.labels && s.labels[v] ? `${v} · ${s.labels[v]}` : String(v));
  box.append(el('p', { text: `${s.name || RULE_NAMES[s.rule]} · ${s.players} player${s.players === 1 ? '' : 's'} + ${s.bots} disclosed bot${s.bots === 1 ? '' : 's'}` }));
  let line;
  if (s.rule === 'lun') line = s.winner ? `Lowest unique number: ${s.target}, picked by ${s.winner.name}${s.winner.bot ? ' (bot)' : ''}.` : `No number was picked exactly once. Closest to ${s.target} scored best.`;
  else if (s.rule === 'twothirds') line = `Average ${s.mean}, so the target was ${s.target}.` + (s.winner ? ` Closest: ${s.winner.name}${s.winner.bot ? ' (bot)' : ''} with ${s.winner.pick}.` : '');
  else line = s.target === 'tie' ? 'Exact tie: everyone scores 650.' : `Minority side: ${lab(s.target)}.`;
  box.append(el('p', { text: line }));
  const dist = s.distribution || [];
  const max = Math.max(1, ...dist.map(d => d.players + d.bots));
  const bars = el('div', { class: 'cd-bars', role: 'list', 'aria-label': 'Distribution of picks' });
  for (const d of dist) {
    const isWin = d.pick === s.target;
    const row = el('div', { class: 'cd-bar' + (isWin ? ' win' : ''), role: 'listitem', 'aria-label': `${lab(d.pick)}: ${d.players} player${d.players === 1 ? '' : 's'}, ${d.bots} bot${d.bots === 1 ? '' : 's'}${isWin ? ', target' : ''}` });
    const bar = el('i', { 'aria-hidden': 'true' });
    const p = el('span', { class: 'p' }); p.style.width = (100 * d.players / max) + '%';
    const b = el('span', { class: 'b' }); b.style.width = (100 * d.bots / max) + '%';
    bar.append(p, b);
    row.append(el('span', { text: (isWin ? '★ ' : '') + (s.labels ? d.pick : String(d.pick)) }), bar, el('span', { text: `${d.players}+${d.bots}` }));
    bars.append(row);
  }
  box.append(bars, el('div', { class: 'cd-key', 'aria-hidden': 'true' },
    el('span', {}, el('i', { class: 'p' }), 'players'),
    el('span', {}, el('i', { class: 'b' }), 'bots'),
    el('span', { text: '★ target' })));
  if (Array.isArray(s.botPicks) && s.botPicks.length) {
    const det = el('details', {}, el('summary', { class: 'g-note', text: 'Bot picks (disclosed)' }));
    det.append(el('p', { class: 'g-note', text: s.botPicks.map(b => `${b.name}: ${b.pick}`).join(' · ') }));
    box.append(det);
  }
  return box;
}

async function loadResults(target, date, heading) {
  target.replaceChildren(el('h2', { text: heading }), el('p', { class: 'g-note', text: 'Loading…' }));
  try {
    const b = await api.board('crowd-daily', date);
    target.replaceChildren(el('h2', { text: heading }));
    if (b.pending) { target.append(el('p', { class: 'g-note', text: b.message || 'Results at 00:00 UTC.' })); return; }
    if (b.me) target.append(el('p', { text: `Your result: ${b.me.score} / 1000 · rank #${b.me.rank} of ${b.total}` }));
    target.append(summaryView(b.summary, date));
  } catch (e) {
    target.replaceChildren(el('h2', { text: heading }), el('p', { class: 'g-note', text: 'Could not load results.' }));
  }
}

export async function mount(root, ctx) {
  const P = ctx.puzzle;
  root.append(el('style', { text: CSS }));
  const saved = ctx.load() || {};
  const st = { pick: saved.pick ?? null, done: !!saved.done };
  const persist = () => ctx.save(st);

  const wrap = el('div', { class: 'cd-wrap' });
  root.append(wrap);
  const play = el('section', { class: 'cd-sec', 'aria-label': "Today's rule" }, el('h2', { text: `Today: ${P.name}` }), el('p', { text: P.text }));
  wrap.append(play);

  const control = el('div');
  let setControlsDisabled = () => {};
  if (P.rule === 'minority') {
    const btns = ['A', 'B'].map(k => {
      const b = el('button', { class: 'g-btn', type: 'button', 'aria-pressed': String(st.pick === k), 'aria-label': `Option ${k}: ${P.labels[k]}` }, el('b', { text: k }), el('span', { text: P.labels[k] }));
      b.addEventListener('click', () => { st.pick = k; persist(); btns.forEach(x => x.setAttribute('aria-pressed', String(x === b))); refresh(); });
      return b;
    });
    control.append(el('div', { class: 'cd-ab', role: 'group', 'aria-label': 'Choose A or B' }, btns));
    setControlsDisabled = d => btns.forEach(b => { b.disabled = d; });
  } else {
    const start = Number.isInteger(st.pick) ? st.pick : (P.rule === 'lun' ? P.min : 50);
    const num = el('input', { class: 'cd-num', type: 'number', inputmode: 'numeric', min: P.min, max: P.max, step: 1, value: String(start), 'aria-label': `Your number, ${P.min} to ${P.max}` });
    const clampSet = v => { const n = Math.max(P.min, Math.min(P.max, v)); num.value = String(n); st.pick = n; persist(); refresh(); };
    const dec = el('button', { class: 'g-btn', type: 'button', text: '−', 'aria-label': 'Decrease by one' });
    const inc = el('button', { class: 'g-btn', type: 'button', text: '+', 'aria-label': 'Increase by one' });
    dec.addEventListener('click', () => clampSet((parseInt(num.value, 10) || P.min) - 1));
    inc.addEventListener('click', () => clampSet((parseInt(num.value, 10) || P.min) + 1));
    num.addEventListener('input', () => { const v = num.value.trim(); st.pick = /^\d+$/.test(v) && +v >= P.min && +v <= P.max ? +v : null; persist(); refresh(); });
    if (!Number.isInteger(st.pick)) st.pick = start;
    control.append(el('div', { class: 'g-row' }, dec, num, inc), el('p', { class: 'g-note', text: `Whole numbers from ${P.min} to ${P.max}.` }));
    setControlsDisabled = d => { num.disabled = d; dec.disabled = d; inc.disabled = d; };
  }
  play.append(control);

  const sub = el('button', { class: 'g-btn primary', type: 'button', text: 'Submit pick' });
  const cancel = el('button', { class: 'g-btn', type: 'button', text: 'Cancel' }); cancel.hidden = true;
  const note = el('p', { class: 'g-note', 'aria-live': 'polite' });
  play.append(el('div', { class: 'g-row' }, sub, cancel), note);

  const after = el('section', { class: 'cd-sec', 'aria-live': 'polite' }); after.hidden = true;
  wrap.append(after);
  const prev = el('section', { class: 'cd-sec', 'aria-label': 'Previous day results' });
  wrap.append(prev);

  const pickText = () => (P.rule === 'minority' ? `${st.pick} · ${P.labels[st.pick]}` : String(st.pick));
  const valid = () => (P.rule === 'minority' ? st.pick === 'A' || st.pick === 'B' : Number.isInteger(st.pick) && st.pick >= P.min && st.pick <= P.max);
  let armed = false, busy = false;
  function refresh() {
    setControlsDisabled(st.done || busy);
    sub.disabled = st.done || busy || !valid();
    if (st.done) { sub.textContent = 'Submitted'; cancel.hidden = true; }
    else if (!valid()) note.textContent = P.rule === 'minority' ? 'Choose A or B.' : `Enter a whole number from ${P.min} to ${P.max}.`;
    else if (!armed) note.textContent = '';
  }
  function showLocked() {
    after.hidden = false;
    if (ctx.practice) {
      after.replaceChildren(el('h2', { text: `Your pick: ${pickText()}` }),
        el('p', { class: 'g-note', text: 'Archive practice: crowd games can only be scored against the real pool, so this pick is not scored (0 / 1000 above). Here is how that day actually turned out:' }));
      const res = el('div'); after.append(res); loadResults(res, ctx.date, `Results for ${ctx.date}`);
    } else {
      after.replaceChildren(el('h2', { text: `Locked in: ${pickText()}` }),
        el('p', { text: 'Results at 00:00 UTC. Come back tomorrow to see the winner, your score and the full spread of picks.' }));
    }
  }
  const disarm = () => { armed = false; sub.textContent = 'Submit pick'; cancel.hidden = true; note.textContent = ''; };
  cancel.addEventListener('click', () => { disarm(); refresh(); sub.focus(); });
  sub.addEventListener('click', async () => {
    if (!valid() || st.done) return;
    if (!armed) { armed = true; sub.textContent = 'Confirm submit'; cancel.hidden = false; note.textContent = `Lock in ${pickText()}? One pick per day, no changes.`; return; }
    busy = true; refresh();
    try { await ctx.submit({ pick: st.pick }); st.done = true; persist(); note.textContent = ''; showLocked(); }
    catch (e) { disarm(); note.textContent = 'Submit failed, try again.'; }
    busy = false; refresh();
  });
  ctx.onResult = () => {};

  if (st.done) showLocked();
  refresh();
  // Show the previous day's resolved results (resolves it lazily on the server).
  const y = prevDay(ctx.date);
  loadResults(prev, y, `Yesterday (${y})`);
}
