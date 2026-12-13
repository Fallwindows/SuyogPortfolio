import { initState, step, describe, nameOf, MAX_CMDS } from './logic.js';

export const how = 'Escape the house in as few commands as you can. Pick a verb, then a noun. Every command counts, and commands that change nothing cost an extra 20 points.';

const CSS = `
.or .g-btn{min-height:44px}
.or [hidden]{display:none!important}
.or-card{border:1px solid var(--rule);border-radius:10px;padding:12px 14px;margin:8px 0}
.or-card h3{margin:0 0 4px;font-size:20px;text-transform:capitalize}
.or-card p{margin:4px 0}
.or-list{margin:4px 0;padding-left:20px}
.or-verbs .g-btn[aria-pressed=true]{background:var(--text);color:var(--bg);border-color:var(--text)}
.or-label{font-size:14px;color:var(--muted);margin:10px 0 0}
.or-log{list-style:none;padding:0;margin:8px 0;max-height:300px;overflow:auto;font-size:16px;display:flex;flex-direction:column-reverse}
.or-log li{padding:6px 0;border-bottom:1px solid var(--rule)}
.or-log b{font-weight:600}
.or-log .waste{color:var(--muted)}
.or-tag{font-size:13px;border:1px solid var(--rule);border-radius:4px;padding:0 4px;margin-left:6px;color:var(--muted)}
.or-count{font-variant-numeric:tabular-nums}
.or-win{font-weight:600;color:var(--link)}
`;
const $ = (t, a = {}, ...k) => { const e = document.createElement(t); for (const [x, v] of Object.entries(a)) x === 'class' ? e.className = v : x === 'text' ? e.textContent = v : e.setAttribute(x, v); k.flat().forEach(c => e.append(c)); return e; };
const VLABEL = { go: 'Go', take: 'Take', drop: 'Drop', open: 'Open', look: 'Look', use: 'Use…' };

export async function mount(root, ctx) {
  const P = ctx.puzzle;
  root.append($('style', { text: CSS }));
  const box = $('div', { class: 'or' }); root.append(box);

  // Saved state is just the command list; the world is rebuilt by replaying it.
  const saved = ctx.load();
  let cmds = saved && Array.isArray(saved.cmds) ? saved.cmds : [];
  let submitted = !!(saved && saved.submitted);
  let S = initState(P); const log = [];
  try { for (const c of cmds) { const r = step(P, S, c); log.push({ c, msg: r.msg, waste: !r.changed }); S = r.S; } }
  catch { cmds = []; S = initState(P); log.length = 0; }
  let verb = null, item = null;
  const save = () => ctx.save({ cmds, submitted });

  const counter = $('p', { class: 'g-note or-count', 'aria-live': 'polite' });
  const card = $('div', { class: 'or-card' });
  const verbsRow = $('div', { class: 'g-row or-verbs', role: 'group', 'aria-label': 'Verbs' });
  const pickLabel = $('p', { class: 'or-label' });
  const nounsRow = $('div', { class: 'g-row', role: 'group', 'aria-label': 'Nouns' });
  const last = $('p', { 'aria-live': 'polite' });
  const subRow = $('div', { class: 'g-row' });
  const logH = $('p', { class: 'or-label', text: 'Command log (newest first)' });
  const logUl = $('ol', { class: 'or-log', 'aria-label': 'Command log' });
  box.append(counter, card, last, verbsRow, pickLabel, nounsRow, subRow, logH, logUl);

  for (const v of Object.keys(VLABEL)) {
    const b = $('button', { class: 'g-btn', type: 'button', 'aria-pressed': 'false', 'data-v': v, text: VLABEL[v] });
    b.addEventListener('click', () => { verb = verb === v ? null : v; item = null; draw(); });
    verbsRow.append(b);
  }

  function run(c) {
    if (S.out || cmds.length >= MAX_CMDS) return;
    const r = step(P, S, c);
    cmds.push(c); log.push({ c, msg: r.msg, waste: !r.changed }); S = r.S;
    verb = null; item = null; save(); draw();
  }
  const cmdText = c => c[0] + ' ' + nameOf(P, c[1]) + (c[2] ? ' on ' + nameOf(P, c[2]) : '');

  function nounBtn(label, onClick, aria) {
    const b = $('button', { class: 'g-btn', type: 'button', text: label, 'aria-label': aria || label });
    b.addEventListener('click', onClick); nounsRow.append(b);
  }
  function draw() {
    const D = describe(P, S);
    const waste = log.filter(l => l.waste).length;
    counter.textContent = `Commands: ${cmds.length} · Wasted: ${waste}` + (D.cap ? ` · You can carry ${D.cap} things` : '');
    card.replaceChildren($('h3', { text: D.out ? 'Outside' : D.room }), $('p', { text: D.out ? 'You made it out. Fresh air at last.' : D.desc }));
    if (!D.out) {
      const seen = D.things.map(t => t.name + (t.kind === 'box' ? (t.open ? ' (open)' : ' (shut)') : '') + (t.inBox ? ` (in the ${t.inBox})` : ''));
      card.append($('p', { text: 'You see: ' + (seen.length ? seen.join(', ') : 'nothing much') + '.' }));
      card.append($('p', { text: 'Ways out: ' + D.exits.map(e => `${e.name} → ${e.to}${e.locked ? ' [locked]' : ''}${e.oneway ? ' [one way]' : ''}`).join('; ') + '.' }));
      card.append($('p', { text: 'Carrying: ' + (D.inv.length ? D.inv.map(t => t.name).join(', ') : 'nothing') + '.' }));
    }
    const lastLog = log[log.length - 1];
    last.className = D.out ? 'or-win' : '';
    last.textContent = lastLog ? (lastLog.waste ? '✗ ' : '✓ ') + lastLog.msg : 'Choose a verb to begin.';
    for (const b of verbsRow.children) { b.setAttribute('aria-pressed', String(b.dataset.v === verb)); b.disabled = D.out || cmds.length >= MAX_CMDS; }
    nounsRow.replaceChildren(); pickLabel.textContent = '';
    if (verb && !D.out) {
      const items = D.things.filter(t => t.kind === 'item');
      const boxes = D.things.filter(t => t.kind === 'box');
      if (verb === 'go') { pickLabel.textContent = 'Go where?'; D.exits.forEach(e => nounBtn(`${e.to} (${e.name})${e.locked ? ' [locked]' : ''}`, () => run(['go', e.id]), `Go to ${e.to} through the ${e.name}${e.locked ? ', locked' : ''}`)); }
      else if (verb === 'take') { pickLabel.textContent = 'Take what?'; items.forEach(t => nounBtn(t.name, () => run(['take', t.id]))); }
      else if (verb === 'drop') { pickLabel.textContent = 'Drop what?'; D.inv.filter(t => t.kind === 'item').forEach(t => nounBtn(t.name, () => run(['drop', t.id]))); }
      else if (verb === 'open') { pickLabel.textContent = 'Open what?'; boxes.forEach(t => nounBtn(t.name, () => run(['open', t.id]))); D.exits.forEach(e => nounBtn(e.name, () => run(['open', e.id]), 'Open the ' + e.name)); }
      else if (verb === 'look') { pickLabel.textContent = 'Look at what?'; D.things.forEach(t => nounBtn(t.name, () => run(['look', t.id]), 'Look at the ' + t.name)); D.inv.forEach(t => nounBtn(t.name + ' (carried)', () => run(['look', t.id]), 'Look at the ' + t.name + ', carried')); }
      else if (verb === 'use' && !item) { pickLabel.textContent = 'Use what?'; D.inv.forEach(t => nounBtn(t.name, () => { item = t.id; draw(); }, 'Use the ' + t.name)); }
      else if (verb === 'use') {
        pickLabel.textContent = `Use the ${nameOf(P, item)} on what?`;
        boxes.forEach(t => nounBtn(t.name, () => run(['use', item, t.id]), `Use on the ${t.name}`));
        D.exits.forEach(e => nounBtn(e.name, () => run(['use', item, e.id]), `Use on the ${e.name}`));
      }
      if (!nounsRow.children.length) pickLabel.textContent += ' Nothing here for that.';
    }
    logUl.replaceChildren();
    log.forEach((l, i) => logUl.append($('li', { class: l.waste ? 'waste' : '' }, $('b', { text: `${i + 1}. ${cmdText(l.c)}` }), l.waste ? $('span', { class: 'or-tag', text: 'wasted' }) : '', $('br'), document.createTextNode(l.msg))));
    logH.hidden = !log.length;
    drawSubmit(D);
  }

  function drawSubmit(D) {
    subRow.replaceChildren();
    if (submitted) return;
    if (!D.out) { subRow.append($('span', { class: 'g-note', text: 'Find the way out to submit.' })); return; }
    const sub = $('button', { class: 'g-btn primary', type: 'button', text: 'Submit…' });
    sub.addEventListener('click', () => {
      subRow.replaceChildren();
      const yes = $('button', { class: 'g-btn primary', type: 'button', text: `Confirm submit: ${cmds.length} commands (one ranked attempt)` });
      const no = $('button', { class: 'g-btn', type: 'button', text: 'Cancel' });
      no.addEventListener('click', () => drawSubmit(D));
      yes.addEventListener('click', async () => {
        yes.disabled = true; no.disabled = true;
        try { await ctx.submit({ cmds }); submitted = true; save(); subRow.replaceChildren(); }
        catch { drawSubmit(D); }
      });
      subRow.append(yes, no); yes.focus();
    });
    subRow.append(sub);
  }

  ctx.onResult = r => {
    if (!r || !r.reveal || !r.reveal.plan) return;
    const ol = $('ol', { class: 'or-list', 'aria-label': 'A shortest escape' });
    r.reveal.plan.forEach(t => ol.append($('li', { text: t })));
    box.append($('p', { class: 'or-label', text: `A shortest escape (${r.reveal.plan.length} commands):` }), ol);
  };
  draw();
}
