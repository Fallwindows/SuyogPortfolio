import { N, T, OFF, step, middle, live, scoreFor } from './logic.js';

export const how = 'The target is one tick of the Game of Life after some unknown pattern. Fill cells on the 10×10 board so that its next generation matches the 8×8 target in the outlined middle. ' +
  'A live cell survives with 2 or 3 live neighbours; an empty cell comes alive with exactly 3.';

const CSS = `
.pd{max-width:720px}
.pd h2{font-size:17px;font-weight:600;margin:14px 0 6px}
.pd-panels{display:flex;flex-wrap:wrap;gap:12px 28px;align-items:flex-start}
.pd-grid{display:grid;gap:2px;width:min(100%,var(--w));user-select:none;-webkit-user-select:none}
.pd-c{aspect-ratio:1;min-width:0;padding:0;border:1px solid var(--rule);border-radius:3px;background:transparent;color:var(--text);font:inherit;font-size:clamp(12px,3.4vw,20px);line-height:1;display:flex;align-items:center;justify-content:center;position:relative}
button.pd-c{cursor:pointer}
.pd-c.on{background:var(--text);color:var(--bg);border-color:var(--text)}
.pd-c.mid{box-shadow:inset 0 0 0 1px var(--muted)}
.pd-c.edge{opacity:.8;border-style:dashed}
.pd-c.bad{outline:2px solid var(--link);outline-offset:-2px}
.pd-c.bad::after{content:'×';position:absolute;top:-1px;right:1px;font-size:10px;color:var(--link)}
.pd-c.on.bad::after{color:var(--bg)}
.pd-stat{font-size:16px;min-height:1.6em}
@media (prefers-reduced-motion:no-preference){.pd-c{transition:background-color .08s}}
`;
const el = (t, a = {}, ...kids) => {
  const e = document.createElement(t);
  for (const [k, v] of Object.entries(a)) k === 'class' ? (e.className = v) : k === 'text' ? (e.textContent = v) : e.setAttribute(k, v);
  kids.flat().forEach(c => e.append(c));
  return e;
};
const LIVE = '●';

export async function mount(root, ctx) {
  const target = ctx.puzzle.target;
  root.append(el('style', { text: CSS }));
  const saved = ctx.load() || {};
  let board = typeof saved.board === 'string' && /^[01]{100}$/.test(saved.board) ? saved.board : '0'.repeat(N * N);
  let preview = saved.preview !== false; // preview shown by default
  const undo = [];
  let done = false, focus = 0;

  const wrap = el('div', { class: 'pd' });
  // --- your board (interactive grid, roving tabindex) ---
  const bGrid = el('div', { class: 'pd-grid', role: 'grid', 'aria-label': 'Your board, 10 by 10. Arrow keys move, Space toggles.' });
  bGrid.style.setProperty('--w', '440px'); bGrid.style.gridTemplateColumns = `repeat(${N},1fr)`;
  const cells = [];
  for (let r = 0; r < N; r++) {
    const row = el('div', { role: 'row', style: 'display:contents' });
    for (let c = 0; c < N; c++) {
      const i = r * N + c;
      const inMid = r >= OFF && r < OFF + T && c >= OFF && c < OFF + T;
      const b = el('button', { class: 'pd-c' + (inMid ? ' mid' : ' edge'), type: 'button', role: 'gridcell', tabindex: i === 0 ? '0' : '-1' });
      b.addEventListener('click', () => { focus = i; toggle(i); });
      b.addEventListener('keydown', e => key(e, i));
      cells.push(b); row.append(b);
    }
    bGrid.append(row);
  }
  // --- target and preview (read-only) ---
  const mkView = (label) => {
    const g = el('div', { class: 'pd-grid', role: 'grid', 'aria-readonly': 'true', 'aria-label': label });
    g.style.setProperty('--w', '352px'); g.style.gridTemplateColumns = `repeat(${T},1fr)`;
    const cs = [];
    for (let r = 0; r < T; r++) {
      const row = el('div', { role: 'row', style: 'display:contents' });
      for (let c = 0; c < T; c++) { const s = el('span', { class: 'pd-c', role: 'gridcell' }); cs.push(s); row.append(s); }
      g.append(row);
    }
    return { g, cs };
  };
  const tView = mkView('Target, 8 by 8');
  target.split('').forEach((v, i) => paintView(tView.cs[i], v === '1', false, i));
  const pView = mkView('Preview: next generation of your board\'s middle, 8 by 8');

  const stat = el('p', { class: 'pd-stat', 'aria-live': 'polite' });
  const pBtn = el('button', { class: 'g-btn', type: 'button' });
  const undoBtn = el('button', { class: 'g-btn', type: 'button', text: 'Undo', 'aria-label': 'Undo last change' });
  const clearBtn = el('button', { class: 'g-btn', type: 'button', text: 'Clear', 'aria-label': 'Clear the board' });
  const submitBtn = el('button', { class: 'g-btn primary', type: 'button', text: 'Submit' });
  const pBox = el('div', {}, el('h2', { text: 'Next generation (preview)' }), pView.g);
  const revealBox = el('div');

  wrap.append(
    el('div', { class: 'pd-panels' },
      el('div', { style: 'flex:1 1 300px;max-width:440px' }, el('h2', { text: 'Your board' }), bGrid),
      el('div', { style: 'flex:1 1 220px;max-width:352px' }, el('h2', { text: 'Target' }), tView.g, pBox)),
    stat,
    el('div', { class: 'g-row' }, pBtn, undoBtn, clearBtn),
    el('div', { class: 'g-row' }, submitBtn, el('span', { class: 'g-note', text: 'One ranked submit. Fewer live cells breaks ties.' })),
    el('p', { class: 'g-note', text: `${LIVE} = live cell. × with an outline marks a preview cell that differs from the target. Dashed cells are the outer ring: they affect the middle but are not scored.` }),
    revealBox);
  root.append(wrap);

  function paintView(s, on, bad, i) {
    s.classList.toggle('on', on); s.classList.toggle('bad', bad);
    s.textContent = on ? LIVE : '';
    s.setAttribute('aria-label', `Row ${Math.floor(i / T) + 1}, column ${(i % T) + 1}: ${on ? 'live' : 'empty'}${bad ? ', differs from target' : ''}`);
  }
  function render() {
    const next = middle(step(board));
    let miss = 0;
    for (let i = 0; i < T * T; i++) { const bad = next[i] !== target[i]; if (bad) miss++; paintView(pView.cs[i], next[i] === '1', bad, i); }
    cells.forEach((b, i) => {
      const on = board[i] === '1';
      b.classList.toggle('on', on); b.textContent = on ? LIVE : '';
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      b.setAttribute('aria-label', `Row ${Math.floor(i / N) + 1}, column ${(i % N) + 1}${(i % N === 0 || i % N === N - 1 || i < N || i >= N * (N - 1)) ? ' (outer ring)' : ''}`);
      b.disabled = done;
    });
    pBox.hidden = !preview;
    pBtn.textContent = preview ? 'Hide preview' : 'Preview next generation';
    pBtn.setAttribute('aria-pressed', preview ? 'true' : 'false');
    const n = live(board);
    stat.textContent = preview
      ? (miss === 0 ? `Perfect match! ${n} live cells. Score 1000.` : `${miss} of 64 cells differ · ${n} live cells · would score ${scoreFor(miss)}`)
      : `${n} live cells · preview hidden`;
    undoBtn.disabled = done || !undo.length; clearBtn.disabled = done; submitBtn.disabled = done;
    ctx.save({ board, preview });
  }
  function toggle(i) {
    if (done) return;
    undo.push(board);
    board = board.slice(0, i) + (board[i] === '1' ? '0' : '1') + board.slice(i + 1);
    render();
  }
  function key(e, i) {
    const r = Math.floor(i / N), c = i % N;
    const mv = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[e.key];
    if (mv) {
      e.preventDefault();
      const rr = Math.min(N - 1, Math.max(0, r + mv[0])), cc = Math.min(N - 1, Math.max(0, c + mv[1]));
      moveFocus(rr * N + cc);
    } else if (e.key === 'Home') { e.preventDefault(); moveFocus(r * N); }
    else if (e.key === 'End') { e.preventDefault(); moveFocus(r * N + N - 1); }
  }
  function moveFocus(j) { cells[focus].tabIndex = -1; focus = j; cells[j].tabIndex = 0; cells[j].focus(); }

  pBtn.addEventListener('click', () => { preview = !preview; render(); });
  undoBtn.addEventListener('click', () => { if (undo.length) { board = undo.pop(); render(); } });
  clearBtn.addEventListener('click', () => { if (live(board)) { undo.push(board); board = '0'.repeat(N * N); render(); } });
  submitBtn.addEventListener('click', async () => {
    const miss = [...middle(step(board))].filter((v, i) => v !== target[i]).length;
    if (!window.confirm(`Submit this board (${miss} cell${miss === 1 ? '' : 's'} off, ${live(board)} live)? ${ctx.practice ? 'Practice: not ranked.' : 'You get one ranked submit today.'}`)) return;
    submitBtn.disabled = true;
    try {
      const r = await ctx.submit({ board });
      if (r) { done = true; render(); } else submitBtn.disabled = false;
    } catch { submitBtn.disabled = false; }
  });
  ctx.onResult = r => {
    revealBox.replaceChildren();
    const b = r && r.reveal && r.reveal.board;
    if (typeof b !== 'string' || b.length !== N * N) return;
    const g = el('div', { class: 'pd-grid', role: 'grid', 'aria-readonly': 'true', 'aria-label': 'A known exact predecessor' });
    g.style.setProperty('--w', '300px'); g.style.gridTemplateColumns = `repeat(${N},1fr)`;
    for (let i = 0; i < N * N; i++) {
      const s = el('span', { class: 'pd-c' + (b[i] === '1' ? ' on' : ''), role: 'gridcell', 'aria-label': `Row ${Math.floor(i / N) + 1}, column ${(i % N) + 1}: ${b[i] === '1' ? 'live' : 'empty'}`, text: b[i] === '1' ? LIVE : '' });
      g.append(s);
    }
    revealBox.append(el('h2', { text: `A known answer (${live(b)} live cells)` }), g);
  };
  render();
}
