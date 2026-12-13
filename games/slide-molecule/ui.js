import { makeBoard, slideTarget, applyMove, isSolved, DIRS, DIR_NAMES, MAX_MOVES } from './logic.js';

export const how = 'Atoms slide in a straight line until they hit a wall or another atom. Rebuild the molecule on the dashed outline: tap an atom, then swipe or use the arrows. Same-letter atoms are interchangeable. Fewer moves score higher.';

const KIND = [
  { letter: 'A', shape: 'circle', color: '#c2552c' },
  { letter: 'B', shape: 'square', color: '#2f74b5' },
  { letter: 'C', shape: 'triangle', color: '#3d8a4f' },
  { letter: 'D', shape: 'diamond', color: '#8e52a8' },
];
const ARROW = ['↑', '→', '↓', '←'];
const KEYDIR = { ArrowUp: 0, ArrowRight: 1, ArrowDown: 2, ArrowLeft: 3, w: 0, d: 1, s: 2, a: 3, W: 0, D: 1, S: 2, A: 3 };

const CSS = `
.sm{outline:none}
.sm-status{display:flex;justify-content:space-between;align-items:baseline;gap:12px;flex-wrap:wrap;margin:0 0 10px}
.sm-count{font-size:22px;font-weight:600}
.sm-count small{font-size:15px;font-weight:400;color:var(--muted)}
.sm-board{position:relative;width:100%;max-width:440px;margin:0 auto;touch-action:none;user-select:none;-webkit-user-select:none;border:2px solid var(--text);border-radius:6px;overflow:hidden}
.sm-grid{display:grid}
.sm-cell{aspect-ratio:1;border:1px solid var(--rule);position:relative}
.sm-cell.wall{background:repeating-linear-gradient(45deg,var(--muted) 0 2px,var(--rule) 2px 7px);border-color:var(--muted)}
.sm-ghost{position:absolute;inset:10%;border:2px dashed var(--muted);border-radius:6px;display:flex;align-items:center;justify-content:center;font-size:clamp(12px,3.4vw,17px);color:var(--muted);font-weight:600}
.sm-bond{position:absolute;background:var(--muted);opacity:.6;pointer-events:none}
.sm-layer{position:absolute;inset:0;pointer-events:none}
.sm-atom{position:absolute;left:0;top:0;display:flex;align-items:center;justify-content:center;padding:0;border:0;background:transparent;cursor:pointer;pointer-events:auto;transition:transform .2s cubic-bezier(.3,.7,.3,1);touch-action:none}
.sm-atom:focus-visible{outline:none}
.sm-atom:focus-visible .sm-body{box-shadow:0 0 0 3px var(--bg),0 0 0 5px var(--link)}
.sm-body{width:72%;height:72%;display:flex;align-items:center;justify-content:center;color:#fff;font-weight:700;font-size:clamp(13px,3.8vw,19px);font-family:inherit;line-height:1;box-shadow:0 0 0 2px var(--bg)}
.sm-body.circle{border-radius:50%}
.sm-body.square{border-radius:3px;width:64%;height:64%}
.sm-body.diamond{width:56%;height:56%;transform:rotate(45deg);border-radius:3px}
.sm-body.diamond span{transform:rotate(-45deg)}
.sm-body.triangle{clip-path:polygon(50% 4%,98% 94%,2% 94%);align-items:flex-end;padding-bottom:10%;box-shadow:none;width:80%;height:76%}
.sm-atom.sel .sm-body{outline:3px solid var(--text);outline-offset:3px}
.sm-atom.sel .sm-body.triangle{outline:none;filter:drop-shadow(0 0 2px var(--text)) drop-shadow(0 0 2px var(--text))}
.sm-atom.home::after{content:'✓';position:absolute;right:2px;bottom:0;font-size:12px;color:var(--text);font-weight:700}
.sm-hint{position:absolute;display:flex;align-items:center;justify-content:center;color:var(--link);font-size:clamp(14px,4vw,20px);font-weight:700;pointer-events:auto;cursor:pointer;background:transparent;border:0;padding:0}
.sm-pad{display:grid;grid-template-columns:repeat(3,60px);grid-template-rows:repeat(2,52px);gap:8px;justify-content:center;margin:14px auto 6px}
.sm-pad .g-btn{font-size:24px;padding:0;min-width:44px;min-height:44px}
.sm-pad .d0{grid-column:2;grid-row:1}.sm-pad .d3{grid-column:1;grid-row:2}.sm-pad .d2{grid-column:2;grid-row:2}.sm-pad .d1{grid-column:3;grid-row:2}
.sm-actions{justify-content:center}
.sm-actions .g-btn{min-height:44px}
.sm-confirm{border:1px solid var(--link);border-radius:8px;padding:10px 12px;margin:10px 0}
.sm-done{color:var(--link);font-weight:600}
.sm-reveal{margin-top:14px;border-top:1px solid var(--rule);padding-top:12px}
.sm-legend{display:flex;gap:14px;flex-wrap:wrap;justify-content:center;margin:8px 0 0;font-size:15px;color:var(--muted)}
.sm-legend span{display:inline-flex;align-items:center;gap:6px}
.sm-legend i{display:inline-block;width:14px;height:14px}
@media (prefers-reduced-motion:reduce){.sm-atom{transition:none}}
`;

const el = (t, cls, text) => { const e = document.createElement(t); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const okMoves = v => Array.isArray(v) && v.length <= MAX_MOVES && v.every(m => Array.isArray(m) && m.length === 3 && m.every(Number.isInteger));

function atomBody(k) {
  const K = KIND[k];
  const b = el('span', 'sm-body ' + K.shape);
  b.style.background = K.color;
  b.append(el('span', '', K.letter));
  return b;
}

export async function mount(root, ctx) {
  const P = ctx.puzzle;
  const board = makeBoard(P);
  const { w, h } = P;
  const style = el('style'); style.textContent = CSS; root.append(style);

  // ---- state ----
  let moves = [], undos = 0;
  const saved = ctx.load && ctx.load();
  if (saved && okMoves(saved.moves)) {
    try { let a = P.atoms.map(q => q.slice()); for (const m of saved.moves) a = applyMove(board, a, m); moves = saved.moves; undos = Number.isInteger(saved.undos) ? saved.undos : 0; } catch { moves = []; }
  }
  const stateAt = n => { let a = P.atoms.map(q => q.slice()); for (let i = 0; i < n; i++) a = applyMove(board, a, moves[i]); return a; };
  let atoms = stateAt(moves.length);
  let sel = -1, locked = false, confirming = false, replaying = false;
  let drag = null, lastSwipe = -1e9;

  // ---- DOM ----
  const wrap = el('div', 'sm');
  const status = el('div', 'sm-status');
  const count = el('div', 'sm-count'); count.setAttribute('aria-live', 'polite');
  const info = el('div', 'g-note', `${P.atoms.length} atoms · ${w}×${h} board`);
  status.append(count, info);

  const boardEl = el('div', 'sm-board');
  boardEl.setAttribute('role', 'group');
  boardEl.setAttribute('aria-label', 'Board. Tab to an atom, press Enter to select it, then arrow keys to slide it.');
  const grid = el('div', 'sm-grid');
  grid.style.gridTemplateColumns = `repeat(${w},1fr)`;
  const targetAt = new Map(P.target.map(([x, y, k]) => [y * w + x, k]));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const c = el('div', 'sm-cell' + (P.walls[y][x] === '#' ? ' wall' : ''));
    if (targetAt.has(y * w + x)) {
      const k = targetAt.get(y * w + x);
      const g = el('span', 'sm-ghost', KIND[k].letter);
      g.style.borderColor = KIND[k].color;
      c.append(g);
    }
    grid.append(c);
  }
  boardEl.append(grid);
  // bonds between orthogonally adjacent target cells (drawn on the outline)
  const bondLayer = el('div', 'sm-layer');
  for (const [x, y] of P.target) for (const [dx, dy] of [[1, 0], [0, 1]]) {
    if (!targetAt.has((y + dy) * w + x + dx) || x + dx >= w) continue;
    const b = el('i', 'sm-bond');
    if (dx) { b.style.left = `${(x + 0.75) / w * 100}%`; b.style.width = `${0.5 / w * 100}%`; b.style.top = `calc(${(y + 0.5) / h * 100}% - 1px)`; b.style.height = '2px'; }
    else { b.style.top = `${(y + 0.75) / h * 100}%`; b.style.height = `${0.5 / h * 100}%`; b.style.left = `calc(${(x + 0.5) / w * 100}% - 1px)`; b.style.width = '2px'; }
    bondLayer.append(b);
  }
  boardEl.append(bondLayer);
  const layer = el('div', 'sm-layer');
  boardEl.append(layer);
  const hintLayer = el('div', 'sm-layer');
  boardEl.append(hintLayer);

  const atomEls = P.atoms.map((a, i) => {
    const b = el('button', 'sm-atom');
    b.type = 'button';
    b.style.width = `${100 / w}%`; b.style.height = `${100 / h}%`;
    b.append(atomBody(a[2]));
    b.addEventListener('click', () => { if (performance.now() - lastSwipe > 400) select(i === sel ? -1 : i); });
    b.addEventListener('keydown', e => {
      if (e.key in KEYDIR) { e.preventDefault(); if (sel !== i) select(i); move(KEYDIR[e.key]); }
    });
    // swipe
    b.addEventListener('pointerdown', e => { if (locked) return; drag = { i, x: e.clientX, y: e.clientY }; try { b.setPointerCapture(e.pointerId); } catch {} });
    b.addEventListener('pointerup', e => {
      if (!drag || drag.i !== i) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag = null;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 18) return;
      lastSwipe = performance.now();
      select(i);
      move(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0));
    });
    b.addEventListener('pointercancel', () => { drag = null; });
    layer.append(b);
    return b;
  });
  

  const legend = el('div', 'sm-legend');
  [...new Set(P.atoms.map(a => a[2]))].sort().forEach(k => {
    const s = el('span'); const ic = el('i'); ic.style.background = KIND[k].color;
    ic.style.borderRadius = KIND[k].shape === 'circle' ? '50%' : '2px';
    if (KIND[k].shape === 'diamond') ic.style.transform = 'rotate(45deg) scale(.8)';
    if (KIND[k].shape === 'triangle') ic.style.clipPath = 'polygon(50% 0,100% 100%,0 100%)';
    s.append(ic, document.createTextNode(`${KIND[k].letter} ${KIND[k].shape}`)); legend.append(s);
  });

  const pad = el('div', 'sm-pad');
  const padBtns = [0, 1, 2, 3].map(d => {
    const b = el('button', `g-btn d${d}`, ARROW[d]); b.type = 'button';
    b.setAttribute('aria-label', `Slide selected atom ${DIR_NAMES[d]}`);
    b.addEventListener('click', () => move(d));
    pad.append(b); return b;
  });

  const actions = el('div', 'g-row sm-actions');
  const undoBtn = el('button', 'g-btn', 'Undo'); undoBtn.type = 'button';
  const resetBtn = el('button', 'g-btn', 'Restart'); resetBtn.type = 'button';
  const submitBtn = el('button', 'g-btn primary', 'Submit'); submitBtn.type = 'button';
  actions.append(undoBtn, resetBtn, submitBtn);
  const confirmBox = el('div', 'sm-confirm'); confirmBox.hidden = true;
  const live = el('p', 'g-sr'); live.setAttribute('aria-live', 'polite');
  const msg = el('p', 'g-note');
  const reveal = el('div', 'sm-reveal'); reveal.hidden = true;

  wrap.append(status, boardEl, legend, pad, actions, confirmBox, msg, live, reveal);
  root.append(wrap);

  // ---- rendering ----
  function cellName(x, y) { return `column ${x + 1}, row ${y + 1}`; }
  function render() {
    const solved = isSolved(P, atoms);
    atoms.forEach((a, i) => {
      const b = atomEls[i];
      b.style.transform = `translate(${a[0] * 100}%, ${a[1] * 100}%)`;
      b.classList.toggle('sel', i === sel);
      const home = targetAt.get(a[1] * w + a[0]) === a[2];
      b.classList.toggle('home', home);
      b.setAttribute('aria-label', `Atom ${KIND[a[2]].letter} (${KIND[a[2]].shape}) at ${cellName(a[0], a[1])}${home ? ', on target' : ''}${i === sel ? ', selected' : ''}`);
      b.setAttribute('aria-pressed', i === sel ? 'true' : 'false');
      b.disabled = locked;
    });
    // landing hints for the selected atom
    hintLayer.replaceChildren();
    padBtns.forEach((b, d) => { b.disabled = locked || sel < 0 || !slideTarget(board, atoms, sel, d); });
    if (sel >= 0 && !locked) for (let d = 0; d < 4; d++) {
      const to = slideTarget(board, atoms, sel, d); if (!to) continue;
      const hb = el('button', 'sm-hint', ARROW[d]); hb.type = 'button'; hb.tabIndex = -1;
      hb.setAttribute('aria-label', `Slide ${DIR_NAMES[d]} to ${cellName(to[0], to[1])}`);
      hb.style.left = `${to[0] / w * 100}%`; hb.style.top = `${to[1] / h * 100}%`; hb.style.width = `${100 / w}%`; hb.style.height = `${100 / h}%`;
      hb.addEventListener('click', () => move(d));
      hintLayer.append(hb);
    }
    count.replaceChildren(document.createTextNode(`${moves.length} `), el('small', '', moves.length === 1 ? 'move' : 'moves'));
    undoBtn.disabled = locked || !moves.length;
    resetBtn.disabled = locked || !moves.length;
    submitBtn.disabled = locked;
    if (!locked) {
      msg.textContent = solved ? 'Molecule complete. Submit when ready.' : (sel < 0 ? 'Tap an atom to select it.' : 'Swipe the atom, tap an arrow on the board, or use the pad.');
      msg.className = solved ? 'sm-done' : 'g-note';
    }
  }
  function persist() { if (ctx.save) ctx.save({ moves, undos }); }
  function select(i) { if (locked) return; sel = i; render(); }
  function move(d) {
    if (locked || sel < 0 || isSolved(P, atoms)) return;
    const a = atoms[sel];
    let next;
    try { next = applyMove(board, atoms, [a[0], a[1], d]); } catch { live.textContent = 'That atom cannot move ' + DIR_NAMES[d] + '.'; return; }
    moves = [...moves, [a[0], a[1], d]];
    atoms = next;
    const b = atoms[sel];
    live.textContent = `Atom ${KIND[b[2]].letter} slid ${DIR_NAMES[d]} to ${cellName(b[0], b[1])}.`;
    persist();
    hideConfirm();
    if (isSolved(P, atoms)) { sel = -1; live.textContent += ' Molecule complete!'; render(); showConfirm(); return; }
    render();
  }
  function undo() {
    if (locked || !moves.length) return;
    moves = moves.slice(0, -1); undos++;
    atoms = stateAt(moves.length);
    persist(); hideConfirm(); render();
    live.textContent = 'Undid last move.';
  }
  undoBtn.addEventListener('click', undo);
  resetBtn.addEventListener('click', () => {
    if (locked || !moves.length) return;
    undos += moves.length; moves = []; atoms = stateAt(0); sel = -1;
    persist(); hideConfirm(); render(); live.textContent = 'Board restarted.';
  });
  wrap.addEventListener('keydown', e => {
    if ((e.key === 'z' || e.key === 'Z' || e.key === 'Backspace') && !e.metaKey && !e.ctrlKey) { e.preventDefault(); undo(); }
  });

  function hideConfirm() { confirming = false; confirmBox.hidden = true; }
  function showConfirm() {
    if (locked) return;
    confirming = true;
    const solved = isSolved(P, atoms);
    confirmBox.replaceChildren();
    confirmBox.append(el('p', '', solved
      ? `Submit ${moves.length} move${moves.length === 1 ? '' : 's'}${ctx.practice ? ' (practice, unranked)' : ' as your one ranked attempt'}?`
      : `The molecule is not complete, so this scores 0. Submit anyway${ctx.practice ? '' : ' as your one ranked attempt'}?`));
    const row = el('div', 'g-row');
    const yes = el('button', 'g-btn primary', 'Yes, submit'); yes.type = 'button';
    const no = el('button', 'g-btn', 'Keep playing'); no.type = 'button';
    row.append(yes, no); confirmBox.append(row);
    confirmBox.hidden = false;
    no.addEventListener('click', () => { hideConfirm(); submitBtn.focus(); });
    yes.addEventListener('click', async () => {
      yes.disabled = true; no.disabled = true;
      locked = true; render();
      msg.textContent = 'Submitting…'; msg.className = 'g-note';
      try { await ctx.submit({ moves, undos }); hideConfirm(); msg.textContent = 'Submitted.'; }
      catch (e) { locked = false; yes.disabled = false; no.disabled = false; msg.textContent = 'Submit failed. Try again.'; render(); }
    });
    yes.focus();
  }
  submitBtn.addEventListener('click', () => { if (confirming) hideConfirm(); else showConfirm(); });

  // ---- after submit: show the best known solution with a replay ----
  ctx.onResult = r => {
    locked = true; render();
    const sol = r && r.reveal && Array.isArray(r.reveal.solution) ? r.reveal.solution : null;
    if (!sol) return;
    reveal.hidden = false; reveal.replaceChildren();
    reveal.append(el('p', '', `Best known: ${sol.length} moves.`));
    const steps = el('p', 'g-note');
    let a = P.atoms.map(q => q.slice());
    steps.textContent = sol.map(m => { const at = a.find(q => q[0] === m[0] && q[1] === m[1]); const s = `${KIND[at[2]].letter}${ARROW[m[2]]}`; a = applyMove(board, a, m); return s; }).join('  ');
    const play = el('button', 'g-btn', 'Replay best solution'); play.type = 'button';
    const mine = el('button', 'g-btn', 'Show my final board'); mine.type = 'button';
    play.addEventListener('click', async () => {
      if (replaying) return; replaying = true; play.disabled = true;
      const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
      atoms = P.atoms.map(q => q.slice()); render();
      for (const m of sol) {
        await new Promise(res => setTimeout(res, reduced ? 350 : 450));
        atoms = applyMove(board, atoms, m); render();
      }
      replaying = false; play.disabled = false;
    });
    mine.addEventListener('click', () => { if (!replaying) { atoms = stateAt(moves.length); render(); } });
    reveal.append(steps, el('div', 'g-row', undefined));
    reveal.lastChild.append(play, mine);
  };

  render();
  if (isSolved(P, atoms) && moves.length) showConfirm();
}
