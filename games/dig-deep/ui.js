import { initState, tryStep, W, H } from './logic.js';

export const how = 'Move one step at a time through the cave: dirt clears as you dig, gems are collected, and you finish by stepping onto the exit before your moves run out. After every move, loose rocks and gems drop one cell (bottom row first, left to right). One that is already falling crushes you if you are underneath, but one resting on your head is safe until you step away.';

const CSS = `
.dd{max-width:520px}
.dd [hidden]{display:none!important}
.dd-board{display:grid;gap:2px;margin:10px 0;touch-action:manipulation;user-select:none}
.dd-c{aspect-ratio:1;display:flex;align-items:center;justify-content:center;border-radius:4px;font-size:clamp(16px,5vw,24px);line-height:1;position:relative;border:1px solid transparent}
.dd-c.w{background:var(--text);color:var(--bg);opacity:.85}
.dd-c.d{background:color-mix(in srgb,var(--muted) 28%,transparent);color:var(--muted)}
.dd-c.e{background:transparent;border-color:color-mix(in srgb,var(--rule) 60%,transparent)}
.dd-c.r{color:var(--text)}
.dd-c.g{color:var(--link);font-weight:700}
.dd-c.x{color:var(--link);border-color:var(--link);font-weight:700}
.dd-c.p{color:var(--bg);background:var(--link);font-weight:700}
.dd-c.p.dead{background:var(--muted)}
.dd-c.f::after{content:'↓';position:absolute;right:1px;bottom:0;font-size:10px;color:var(--muted)}
.dd-c.adj{cursor:pointer;outline:1px dashed var(--muted);outline-offset:-3px}
.dd-stat{display:flex;gap:16px;flex-wrap:wrap;font-size:16px}
.dd-stat b{font-variant-numeric:tabular-nums}
.dd-pad{display:grid;grid-template-columns:repeat(3,56px);grid-template-rows:repeat(2,56px);gap:6px;margin:8px 0}
.dd-pad .g-btn{min-width:56px;min-height:56px;font-size:22px;padding:0}
.dd-pad .u{grid-column:2;grid-row:1}.dd-pad .l{grid-column:1;grid-row:2}.dd-pad .dn{grid-column:2;grid-row:2}.dd-pad .rt{grid-column:3;grid-row:2}
.dd .g-btn{min-height:44px}
.dd-legend{font-size:14px;color:var(--muted);display:flex;gap:12px;flex-wrap:wrap;margin:4px 0 0}
`;
const GLYPH = { '#': ['w', '■', 'wall'], '.': ['d', '░', 'dirt'], ' ': ['e', '', 'empty'], o: ['r', '●', 'rock'], O: ['r f', '●', 'falling rock'], '*': ['g', '◆', 'gem'], '+': ['g f', '◆', 'falling gem'], E: ['x', '⌂', 'exit'] };
const ARROW = { U: '↑', D: '↓', L: '←', R: '→' };
const $ = (t, a = {}, ...kids) => { const e = document.createElement(t); for (const [k, v] of Object.entries(a)) k === 'class' ? e.className = v : k === 'text' ? e.textContent = v : e.setAttribute(k, v); kids.forEach(c => e.append(c)); return e; };

export async function mount(root, ctx) {
  const P = ctx.puzzle;
  const style = document.createElement('style'); style.textContent = CSS; root.append(style);
  const saved = ctx.load();
  let moves = saved && typeof saved.moves === 'string' ? saved.moves : '';
  let done = !!(saved && saved.submitted); let showing = null;

  const wrap = $('div', { class: 'dd' });
  const stat = $('div', { class: 'dd-stat', 'aria-live': 'polite' });
  const board = $('div', { class: 'dd-board', role: 'grid', tabindex: '0', 'aria-label': 'Cave. Use arrow keys or WASD to move.' });
  board.style.gridTemplateColumns = `repeat(${W},1fr)`;
  const cells = [];
  for (let y = 0; y < H; y++) { const row = $('div', { role: 'row', style: 'display:contents' }); for (let x = 0; x < W; x++) { const c = $('div', { role: 'gridcell' }); cells.push(c); row.append(c); c.addEventListener('click', () => tapCell(y * W + x)); } board.append(row); }
  const legend = $('p', { class: 'dd-legend', 'aria-hidden': 'true', text: '☻ you · ░ dirt · ● rock · ◆ gem · ⌂ exit · ■ wall · ↓ falling' });
  const pad = $('div', { class: 'dd-pad' });
  const mk = (d, cls, label) => { const b = $('button', { class: 'g-btn ' + cls, 'aria-label': label, text: ARROW[d] }); b.addEventListener('click', () => move(d)); pad.append(b); return b; };
  const padBtns = [mk('U', 'u', 'Move up'), mk('L', 'l', 'Move left'), mk('D', 'dn', 'Move down'), mk('R', 'rt', 'Move right')];
  const undo = $('button', { class: 'g-btn', text: 'Undo', 'aria-label': 'Undo last move' });
  const reset = $('button', { class: 'g-btn', text: 'Restart', 'aria-label': 'Restart from the beginning' });
  const submit = $('button', { class: 'g-btn primary', text: 'Submit' });
  const confirmRow = $('div', { class: 'g-row', hidden: '' });
  const yes = $('button', { class: 'g-btn primary', text: 'Yes, submit' }); const no = $('button', { class: 'g-btn', text: 'Keep playing' });
  confirmRow.append($('span', { text: ctx.practice ? 'Submit this run?' : 'Submit this run? You only get one ranked submit today.' }), yes, no);
  const msg = $('p', { class: 'g-note', 'aria-live': 'polite' });
  const after = $('div');
  wrap.append(stat, board, legend, pad, $('div', { class: 'g-row' }, undo, reset, submit), confirmRow, msg, after);
  root.append(wrap);

  const state = m => { let s = initState(P); for (const d of m) { const n = tryStep(s, d, P.budget); if (typeof n === 'string') break; s = n; } return s; };
  function render() {
    const s = showing || state(moves);
    for (let i = 0; i < W * H; i++) {
      const [cls, g, name] = GLYPH[s.g[i]] || GLYPH[' '];
      const c = cells[i]; c.className = 'dd-c ' + cls; c.textContent = g;
      let label = name;
      if (i === s.p) { c.className = 'dd-c p' + (s.end === 'crushed' ? ' dead' : ''); c.textContent = s.end === 'crushed' ? '✕' : '☻'; label = s.end === 'crushed' ? 'you, crushed' : 'you'; }
      else if (!s.end && !done && !showing && [-W, W, -1, 1].includes(i - s.p) && Math.abs((i % W) - (s.p % W)) <= 1) c.classList.add('adj');
      c.setAttribute('aria-label', `${label}, row ${((i / W) | 0) + 1} column ${(i % W) + 1}`);
    }
    stat.replaceChildren(
      $('span', {}, 'Moves ', $('b', { text: `${s.moves}/${P.budget}` })),
      $('span', {}, 'Gems ', $('b', { text: `${s.gems}` }), ` of ${P.gems}`),
      $('span', { text: s.end === 'exit' ? 'Escaped!' : s.end === 'crushed' ? 'Crushed' : s.end === 'out' ? 'Out of moves' : '' }));
    const over = !!s.end || done;
    padBtns.forEach(b => { b.disabled = over || !!showing; });
    undo.disabled = done || !moves.length; reset.disabled = done || !moves.length; submit.disabled = done;
    if (!done && !showing) msg.textContent = s.end === 'exit' ? 'You reached the exit. Submit when ready, or undo to try a better route.' : s.end === 'crushed' ? 'A falling object got you. Undo and try another way.' : s.end === 'out' ? 'No moves left. Undo, or submit (runs that miss the exit score half).' : '';
  }
  function move(d) {
    if (done || showing) return;
    const n = tryStep(state(moves), d, P.budget);
    if (typeof n === 'string') { msg.textContent = n === 'blocked' ? 'Blocked: walls and rocks cannot be dug.' : ''; return; }
    moves += d; ctx.save({ moves }); render();
  }
  function tapCell(i) {
    const s = state(moves); const dx = (i % W) - (s.p % W), dy = ((i / W) | 0) - ((s.p / W) | 0);
    if (Math.abs(dx) + Math.abs(dy) !== 1) return;
    move(dx === 1 ? 'R' : dx === -1 ? 'L' : dy === 1 ? 'D' : 'U');
  }
  const KEYS = { ArrowUp: 'U', ArrowDown: 'D', ArrowLeft: 'L', ArrowRight: 'R', w: 'U', s: 'D', a: 'L', d: 'R', W: 'U', S: 'D', A: 'L', D: 'R' };
  document.addEventListener('keydown', e => {
    if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (KEYS[e.key]) { if (done) return; e.preventDefault(); move(KEYS[e.key]); }
    else if ((e.key === 'z' || e.key === 'u' || e.key === 'Backspace') && !done && moves) { e.preventDefault(); undo.click(); }
  });
  undo.addEventListener('click', () => { moves = moves.slice(0, -1); ctx.save({ moves }); render(); });
  reset.addEventListener('click', () => { moves = ''; ctx.save({ moves }); render(); });
  submit.addEventListener('click', () => { confirmRow.hidden = false; yes.focus(); });
  no.addEventListener('click', () => { confirmRow.hidden = true; submit.focus(); });
  yes.addEventListener('click', async () => {
    yes.disabled = true;
    try { await ctx.submit({ moves }); done = true; ctx.save({ moves, submitted: true }); confirmRow.hidden = true; msg.textContent = 'Submitted.'; }
    catch { yes.disabled = false; }
    render();
  });
  ctx.onResult = r => {
    after.replaceChildren();
    const path = r && r.reveal && r.reveal.path;
    if (typeof path !== 'string') return;
    const watch = $('button', { class: 'g-btn', text: 'Watch the best route' });
    after.append($('p', { class: 'g-note', text: `Best route (${path.length} moves): ${[...path].map(d => ARROW[d]).join(' ')}` }), watch);
    watch.addEventListener('click', () => {
      const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
      let k = reduce ? path.length : 0;
      const show = () => { showing = state(path.slice(0, k)); render(); };
      show(); if (reduce) return;
      watch.disabled = true;
      const t = setInterval(() => { k++; show(); if (k >= path.length) { clearInterval(t); watch.disabled = false; } }, 350);
    });
  };
  render();
}
