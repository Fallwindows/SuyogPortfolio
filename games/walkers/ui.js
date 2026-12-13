// Walkers UI. All world state comes from the shared Sim in logic.js: the view at tick t is produced by
// re-running the script from tick 0 up to t, exactly as the server will.
import { Sim, SKILLS } from './logic.js';

export const how = 'Walkers drop from the hatch and march on. Pause at any tick, pick a walker and hand it a skill: Dig (down through dirt), Bridge (lay 6 bricks ahead), Block (turns others back), Climb (scales walls). Get at least the target home; spare skills earn bonus points.';

const NAMES = { dig: 'Dig', bridge: 'Bridge', block: 'Block', climb: 'Climb' };
const GLYPH = { dig: 'D', bridge: 'B', block: 'X', climb: 'C' };
const KEYS = { '1': 'dig', '2': 'bridge', '3': 'block', '4': 'climb' };

const el = (t, a = {}, ...kids) => {
  const e = document.createElement(t);
  for (const [k, v] of Object.entries(a)) {
    if (k === 'class') e.className = v; else if (k === 'text') e.textContent = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v);
  }
  kids.flat().forEach(c => c != null && e.append(c));
  return e;
};

const CSS = `
.wk{--cell:14px}
.wk-stage{position:relative;outline:none;border:1px solid var(--rule);border-radius:10px;padding:6px;touch-action:manipulation}
.wk-stage:focus-visible{outline:2px solid var(--link);outline-offset:2px}
.wk canvas{display:block;width:100%;height:auto;image-rendering:pixelated;cursor:pointer}
.wk-stat{font-variant-numeric:tabular-nums;font-size:16px;margin:8px 0 0}
.wk .g-btn{min-height:44px;min-width:44px}
.wk-skills .g-btn{min-width:84px}
.wk-skills .g-btn b{font-family:ui-monospace,monospace;margin-right:4px}
.wk-sel{flex:1;min-width:150px;text-align:center;font-size:15px}
.wk-script{list-style:none;padding:0;margin:6px 0;display:flex;flex-wrap:wrap;gap:6px}
.wk-script li{border:1px solid var(--rule);border-radius:8px;padding:2px 4px 2px 10px;font-size:14px;display:flex;align-items:center;gap:4px}
.wk-script li button{min-height:36px;min-width:36px;border:0;background:transparent;color:var(--muted);font:inherit;cursor:pointer}
.wk-legend{font-size:14px;color:var(--muted);margin:4px 0}
.wk-legend span{margin-right:12px;white-space:nowrap}
`;

export async function mount(root, ctx) {
  const P = ctx.puzzle;
  root.append(el('style', { text: CSS }));
  const reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---- state
  const saved = ctx.load();
  let script = Array.isArray(saved && saved.script) ? saved.script.filter(e => Array.isArray(e) && e.length === 3) : [];
  let t = saved && Number.isInteger(saved.t) ? saved.t : 0;
  let selected = saved && Number.isInteger(saved.sel) ? saved.sel : 0;
  let playing = null, viewOnly = false, note = '';
  let sim = null, endSim = null;

  // Run the shared sim from 0 to tick `upto`, applying script entries leniently; entries that have
  // become illegal (because an earlier edit changed history) are pruned so the script always validates.
  function runTo(upto) {
    const s = new Sim(P); const keep = []; let i = 0, pruned = 0;
    while (!s.done && s.t < upto) {
      while (i < script.length && script[i][0] === s.t) {
        const [, id, k] = script[i++];
        if (s.whyNot(id, k)) pruned++; else { s.assign(id, k); keep.push(script[i - 1]); }
      }
      s.tick();
    }
    // Show this tick's own assignments too (they apply at the start of tick `upto`).
    while (upto !== Infinity && !s.done && i < script.length && script[i][0] === s.t) {
      const [, id, k] = script[i++];
      if (s.whyNot(id, k)) pruned++; else { s.assign(id, k); keep.push(script[i - 1]); }
    }
    return { s, keep, rest: script.slice(i), pruned };
  }
  function recompute() {
    const full = runTo(Infinity);
    if (full.pruned || full.rest.length) {
      if (!viewOnly) { script = full.keep; note = 'Some later skills no longer fit the new timeline and were removed.'; }
    }
    endSim = runTo(Infinity).s;
    if (t > endSim.t) t = endSim.t;
    sim = runTo(t).s;
  }
  const persist = () => { if (!viewOnly) ctx.save({ script, t, sel: selected }); };

  // ---- DOM
  const canvas = el('canvas', { 'aria-hidden': 'true' });
  const live = el('p', { class: 'g-sr', 'aria-live': 'polite' });
  const stage = el('div', { class: 'wk-stage', tabindex: '0', role: 'group', 'aria-label': 'Walkers level. Keys: Space play or pause, Right arrow step, Left arrow back one tick, Home reset, End jump to the end, Up and Down choose a walker, 1 to 4 give Dig, Bridge, Block, Climb.' }, canvas);
  const stat = el('p', { class: 'wk-stat' });
  const btn = (text, label, fn) => el('button', { class: 'g-btn', type: 'button', 'aria-label': label, text, onclick: fn });
  const bReset = btn('⏮ Reset', 'Reset to tick 0', () => { stop(); t = 0; update(); });
  const bBack = btn('◀', 'Back one tick', () => { stop(); if (t > 0) t--; update(); });
  const bPlay = btn('▶ Run', 'Run', () => playing ? stop() : play());
  const bStep = btn('▶|', 'Step one tick', () => { stop(); step(); });
  const bEnd = btn('⏭ End', 'Jump to the end of the run', () => { stop(); t = endSim.t; update(); });
  const transport = el('div', { class: 'g-row' }, bReset, bBack, bPlay, bStep, bEnd);
  const selLabel = el('span', { class: 'wk-sel', 'aria-live': 'polite' });
  const bPrev = btn('▲ Prev', 'Previous walker', () => pick(-1));
  const bNext = btn('Next ▼', 'Next walker', () => pick(1));
  const selRow = el('div', { class: 'g-row' }, bPrev, selLabel, bNext);
  const skillBtns = {};
  const skillsRow = el('div', { class: 'g-row wk-skills' });
  for (const k of SKILLS) {
    if (!(P.skills[k] > 0)) continue;
    const b = el('button', { class: 'g-btn', type: 'button', onclick: () => give(k) });
    skillBtns[k] = b; skillsRow.append(b);
  }
  const noteP = el('p', { class: 'g-note', 'aria-live': 'polite' });
  const list = el('ul', { class: 'wk-script', 'aria-label': 'Your skill script' });
  const legend = el('p', { class: 'wk-legend' },
    el('span', { text: '▤ dirt (diggable)' }), el('span', { text: '■ steel' }), el('span', { text: '⌂ hatch' }), el('span', { text: '⛩ exit (marked E)' }),
    el('span', { text: 'Letters on walkers: D dig, B bridge, X block, C climber' }));
  const bSubmit = el('button', { class: 'g-btn primary', type: 'button', text: 'Submit', 'aria-label': 'Submit your script' });
  const bCancel = el('button', { class: 'g-btn', type: 'button', text: 'Cancel', hidden: '' });
  const submitRow = el('div', { class: 'g-row' }, bSubmit, bCancel);
  const extra = el('div');
  const wrap = el('div', { class: 'wk' }, stage, stat, transport, selRow, skillsRow, noteP, el('p', { class: 'g-note', text: 'Script (tap × to remove):' }), list, legend, submitRow, extra, live);
  if (P.mods && P.mods.length) wrap.prepend(el('p', { class: 'g-note', text: 'Today: ' + P.mods.join(', ') }));
  root.append(wrap);

  // ---- drawing
  const colors = () => { const cs = getComputedStyle(document.documentElement); const g = n => (cs.getPropertyValue(n) || '').trim(); return { bg: g('--bg') || '#fff', text: g('--text') || '#222', muted: g('--muted') || '#666', rule: g('--rule') || '#ccc', link: g('--link') || '#a40' }; };
  function draw() {
    const C = colors();
    const cssW = Math.min(stage.clientWidth - 14 || 340, 760);
    const cell = Math.max(8, Math.floor(cssW / P.w));
    const dpr = (typeof devicePixelRatio === 'number' ? devicePixelRatio : 1) || 1;
    canvas.width = P.w * cell * dpr; canvas.height = P.h * cell * dpr;
    canvas.style.maxWidth = (P.w * cell) + 'px';
    const g = canvas.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = C.bg; g.fillRect(0, 0, P.w * cell, P.h * cell);
    for (let y = 0; y < P.h; y++) for (let x = 0; x < P.w; x++) {
      const v = sim.tile(x, y), X = x * cell, Y = y * cell;
      if (v === 2) { g.fillStyle = C.muted; g.fillRect(X, Y, cell, cell); g.strokeStyle = C.bg; g.lineWidth = 1; g.strokeRect(X + .5, Y + .5, cell - 1, cell - 1); }
      else if (v === 1) {
        g.fillStyle = C.rule; g.fillRect(X, Y, cell, cell);
        g.fillStyle = C.muted; const d = Math.max(1, cell / 7);
        g.fillRect(X + cell * .2, Y + cell * .3, d, d); g.fillRect(X + cell * .65, Y + cell * .6, d, d); g.fillRect(X + cell * .4, Y + cell * .8, d, d);
      }
    }
    // hatch: open box above the spawn cell
    const hx = P.hatch.x * cell, hy = P.hatch.y * cell;
    g.strokeStyle = C.text; g.lineWidth = 2;
    g.strokeRect(hx + 1, hy - cell + 1, cell - 2, cell * .7);
    g.beginPath(); g.moveTo(hx + cell / 2 + P.hatch.dir * cell * .3, hy - cell * .6); g.lineTo(hx + cell / 2 - P.hatch.dir * cell * .2, hy - cell * .8); g.lineTo(hx + cell / 2 - P.hatch.dir * cell * .2, hy - cell * .4); g.closePath(); g.fillStyle = C.text; g.fill();
    // exit: arch with E
    const ex = P.exit.x * cell, ey = P.exit.y * cell;
    g.strokeStyle = C.link; g.lineWidth = 2;
    g.beginPath(); g.moveTo(ex + 2, ey + cell); g.lineTo(ex + 2, ey - cell * .3); g.arc(ex + cell / 2, ey - cell * .3, cell / 2 - 2, Math.PI, 0); g.lineTo(ex + cell - 2, ey + cell); g.stroke();
    g.fillStyle = C.link; g.font = `bold ${Math.floor(cell * .7)}px ui-monospace,monospace`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('E', ex + cell / 2, ey + cell / 2);
    // walkers
    for (const w of sim.walkers) {
      if (w.out) continue;
      const X = w.x * cell, Y = w.y * cell, cx = X + cell / 2;
      if (w.id === selected) { g.strokeStyle = C.link; g.lineWidth = 2; g.strokeRect(X - 1, Y - cell * .55, cell + 2, cell * 1.55); }
      g.fillStyle = C.text;
      g.beginPath(); g.arc(cx, Y + cell * .22, cell * .18, 0, Math.PI * 2); g.fill();          // head
      g.fillRect(cx - cell * .15, Y + cell * .38, cell * .3, cell * .42);                       // body
      g.fillRect(cx + w.dir * cell * .12 - cell * .05, Y + cell * .78, cell * .1, cell * .22);  // stride leg
      if (w.st === 'block') g.fillRect(X + 1, Y + cell * .45, cell - 2, cell * .12);            // arms out
      const tag = w.st !== 'walk' ? GLYPH[w.st] || '' : w.climber ? 'C' : '';
      if (tag) { g.fillStyle = C.link; g.font = `bold ${Math.floor(cell * .55)}px ui-monospace,monospace`; g.fillText(tag, cx, Y - cell * .25); }
    }
  }

  // ---- interactions
  const active = () => sim.walkers.filter(w => !w.out);
  function pick(d) {
    const a = active(); if (!a.length) return;
    let i = a.findIndex(w => w.id === selected);
    i = i < 0 ? 0 : (i + d + a.length) % a.length;
    selected = a[i].id; update(false);
  }
  function give(k) {
    if (viewOnly) return;
    const why = sim.whyNot(selected, k);
    if (why) { note = `Can't: ${why}.`; update(false); return; }
    stop();
    // Insert at the current tick after any entries already at this tick; later entries are re-checked.
    let i = 0; while (i < script.length && script[i][0] <= t) i++;
    script.splice(i, 0, [t, selected, k]);
    note = `Walker ${selected} gets ${NAMES[k]} at tick ${t}.`;
    recompute(); update();
  }
  function remove(i) {
    if (viewOnly) return;
    const [tt, id, k] = script[i];
    script.splice(i, 1); note = `Removed ${NAMES[k]} for walker ${id} at tick ${tt}.`;
    recompute(); update();
  }
  function step() { if (t < endSim.t) { t++; update(); } }
  function play() {
    if (t >= endSim.t) t = 0;
    bPlay.textContent = '⏸ Pause'; bPlay.setAttribute('aria-label', 'Pause');
    playing = setInterval(() => { if (t >= endSim.t) stop(); else { t++; update(true, true); } }, reduce ? 350 : 140);
  }
  function stop() { if (playing) clearInterval(playing); playing = null; bPlay.textContent = '▶ Run'; bPlay.setAttribute('aria-label', 'Run'); }
  canvas.addEventListener('click', ev => {
    const r = canvas.getBoundingClientRect(); const cell = r.width / P.w;
    const x = (ev.clientX - r.left) / cell, y = (ev.clientY - r.top) / cell;
    let best = null, bd = 3;
    for (const w of active()) { const d = Math.hypot(w.x + .5 - x, w.y + .5 - y); if (d < bd) { bd = d; best = w; } }
    if (best) { selected = best.id; update(false); }
    stage.focus();
  });
  stage.addEventListener('keydown', ev => {
    const k = ev.key; let used = true;
    if (k === ' ' || k === 'Spacebar') playing ? stop() : play();
    else if (k === 'ArrowRight') { stop(); step(); }
    else if (k === 'ArrowLeft') { stop(); if (t > 0) t--; update(); }
    else if (k === 'Home') { stop(); t = 0; update(); }
    else if (k === 'End') { stop(); t = endSim.t; update(); }
    else if (k === 'ArrowUp') pick(-1);
    else if (k === 'ArrowDown') pick(1);
    else if (KEYS[k] && skillBtns[KEYS[k]]) give(KEYS[k]);
    else used = false;
    if (used) ev.preventDefault();
  });
  let armed = false;
  bSubmit.addEventListener('click', async () => {
    if (!armed) { armed = true; bSubmit.textContent = 'Confirm: submit this script (one try)'; bCancel.hidden = false; return; }
    stop(); bSubmit.disabled = true; bCancel.hidden = true;
    try { await ctx.submit({ script }); bSubmit.textContent = 'Submitted'; viewOnly = true; update(false); }
    catch (e) { bSubmit.disabled = false; armed = false; bSubmit.textContent = 'Submit'; }
  });
  bCancel.addEventListener('click', () => { armed = false; bSubmit.textContent = 'Submit'; bCancel.hidden = true; });
  ctx.onResult = r => {
    const sol = r && r.reveal && r.reveal.solution;
    if (!Array.isArray(sol)) return;
    const mine = script.slice();
    const show = el('button', { class: 'g-btn', type: 'button', text: 'Watch the known solution' });
    const back = el('button', { class: 'g-btn', type: 'button', text: 'Back to my run' });
    show.addEventListener('click', () => { stop(); viewOnly = true; script = sol.map(e => e.slice()); t = 0; recompute(); update(); note = 'Showing the known solution. Press Run.'; update(false); });
    back.addEventListener('click', () => { stop(); script = mine; t = 0; recompute(); note = 'Your run.'; update(); });
    extra.replaceChildren(el('div', { class: 'g-row' }, show, back),
      el('p', { class: 'g-note', text: 'Known solution: ' + sol.map(([tt, id, k]) => `t${tt} W${id} ${NAMES[k]}`).join(', ') }));
  };

  function update(save = true, quiet = false) {
    sim = runTo(t).s;
    const sm = sim.summary(), fin = endSim.summary();
    const outNow = sim.spawned;
    stat.textContent = `Tick ${t}/${endSim.t} · out ${outNow}/${P.count} · home ${sm.saved} · need ${P.need} · lost ${sm.lost}` +
      ` · final: ${fin.saved} home${fin.saved >= P.need ? ' ✓' : ''}`;
    const w = sim.walkers[selected];
    if (!w || w.out) {
      const a = active(); if (a.length && (!w || w.out)) selected = a[0].id;
    }
    const s = sim.walkers[selected];
    selLabel.textContent = s && !s.out ? `Walker ${s.id} · ${s.st === 'walk' ? (s.fall ? 'falling' : 'walking') : { dig: 'digging', bridge: 'bridging', block: 'blocking', climb: 'climbing' }[s.st]}${s.climber ? ' · climber' : ''} · ${s.dir > 0 ? '→' : '←'}` : 'No walker out';
    for (const k in skillBtns) {
      const b = skillBtns[k]; b.replaceChildren(el('b', { text: GLYPH[k] }), `${NAMES[k]} ×${sim.stock[k]}`);
      const why = viewOnly ? 'viewing' : sim.whyNot(selected, k);
      b.disabled = !!why;
      b.setAttribute('aria-label', `Give ${NAMES[k]} to walker ${selected} at tick ${t}. ${sim.stock[k]} left.${why ? ' Unavailable: ' + why : ''}`);
      b.title = why || `Press ${Object.keys(KEYS).find(x => KEYS[x] === k)}`;
    }
    bBack.disabled = t === 0; bStep.disabled = bEnd.disabled = t >= endSim.t;
    noteP.textContent = note;
    list.replaceChildren(...script.map((e, i) => el('li', {}, `t${e[0]} · W${e[1]} · ${NAMES[e[2]]}`,
      viewOnly ? null : el('button', { type: 'button', text: '×', 'aria-label': `Remove ${NAMES[e[2]]} for walker ${e[1]} at tick ${e[0]}`, onclick: () => remove(i) }))));
    if (!script.length) list.append(el('li', { text: 'empty' }));
    bSubmit.disabled = viewOnly;
    if (!quiet) live.textContent = `Tick ${t}. ${sm.saved} home. ${selLabel.textContent}.`;
    draw();
    if (save) persist();
  }

  recompute();
  update(false);
  if (typeof ResizeObserver === 'function') new ResizeObserver(() => draw()).observe(stage);
}
