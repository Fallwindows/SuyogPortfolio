import { stepCell, openCells, runAll, distinctCount, MAX_LEN } from './logic.js';

export const how = 'The robot could be on any open cell. Build one list of moves (a move into a wall does nothing) that brings every possible robot to the flag. Fewer moves score higher.';

const ARROW = { U: '↑', D: '↓', L: '←', R: '→' };
const NAME = { U: 'Up', D: 'Down', L: 'Left', R: 'Right' };
const KEYS = { ArrowUp: 'U', ArrowDown: 'D', ArrowLeft: 'L', ArrowRight: 'R', w: 'U', s: 'D', a: 'L', d: 'R', W: 'U', S: 'D', A: 'L', D: 'R' };

const CSS = `
.hs{outline:none}
.hs-status{display:flex;justify-content:space-between;align-items:baseline;gap:12px;flex-wrap:wrap;margin:0 0 10px}
.hs-count{font-size:22px;font-weight:600}
.hs-count small{font-size:15px;font-weight:400;color:var(--muted)}
.hs-board{position:relative;width:100%;max-width:420px;margin:0 auto;touch-action:none;user-select:none;-webkit-user-select:none}
.hs-grid{display:grid;gap:0;border:2px solid var(--text);border-radius:6px;overflow:hidden}
.hs-cell{position:relative;aspect-ratio:1;border:1px solid var(--rule);display:flex;align-items:flex-end;justify-content:flex-end}
.hs-cell.wall{background:repeating-linear-gradient(45deg,var(--rule) 0 3px,transparent 3px 8px);border-color:var(--rule)}
.hs-cell.goal{box-shadow:inset 0 0 0 3px var(--link)}
.hs-flag{position:absolute;left:8%;top:4%;font-size:clamp(14px,4vw,20px);line-height:1;color:var(--link)}
.hs-n{font-size:12px;line-height:1;padding:3px 4px;color:var(--muted);font-variant-numeric:tabular-nums}
.hs-layer{position:absolute;inset:2px;pointer-events:none}
.hs-dot{position:absolute;left:0;top:0;display:flex;align-items:center;justify-content:center;transition:transform .22s cubic-bezier(.3,.7,.3,1)}
.hs-dot i{display:block;width:46%;height:46%;border-radius:50%;background:var(--link);opacity:.85;box-shadow:0 0 0 2px var(--bg)}
.hs-dot.home i{width:34%;height:34%;background:transparent;border:3px solid var(--link);box-shadow:none}
.hs-dot.bump i{animation:hs-bump .22s}
@keyframes hs-bump{50%{transform:scale(.8)}}
.hs-word{min-height:52px;margin:14px 0 6px;padding:8px 10px;border:1px solid var(--rule);border-radius:8px;display:flex;flex-wrap:wrap;gap:2px 4px;align-items:center;font-size:18px;line-height:1.3;font-variant-numeric:tabular-nums}
.hs-word .ph{color:var(--muted);font-size:15px}
.hs-word b{font-weight:600;min-width:1em;text-align:center}
.hs-pad{display:grid;grid-template-columns:repeat(3,64px);grid-template-rows:repeat(2,56px);gap:8px;justify-content:center;margin:12px auto}
.hs-pad .g-btn{font-size:24px;padding:0;min-width:44px;min-height:44px}
.hs-pad .up{grid-column:2;grid-row:1}.hs-pad .left{grid-column:1;grid-row:2}.hs-pad .down{grid-column:2;grid-row:2}.hs-pad .right{grid-column:3;grid-row:2}
.hs-actions{justify-content:center}
.hs-actions .g-btn{min-height:44px}
.hs-confirm{border:1px solid var(--link);border-radius:8px;padding:10px 12px;margin:10px 0}
.hs-done{color:var(--link);font-weight:600}
.hs-reveal{margin-top:14px;border-top:1px solid var(--rule);padding-top:12px}
`;

const el = (t, cls, text) => { const e = document.createElement(t); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };

export async function mount(root, ctx) {
  const P = ctx.puzzle;
  const reduced = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const style = el('style'); style.textContent = CSS; root.append(style);
  const starts = openCells(P);
  const N = starts.length;

  const saved = ctx.load && ctx.load();
  let moves = saved && typeof saved.moves === 'string' && /^[UDLR]*$/.test(saved.moves) ? saved.moves.slice(0, MAX_LEN) : '';
  let locked = false, confirming = false;

  const wrap = el('div', 'hs'); wrap.tabIndex = 0;
  wrap.setAttribute('aria-label', 'Homing Sequence board. Use arrow keys or WASD to add moves, Backspace to undo.');

  // Status
  const status = el('div', 'hs-status');
  const count = el('div', 'hs-count'); count.setAttribute('aria-live', 'polite');
  const lenEl = el('div', 'g-note');
  status.append(count, lenEl);

  // Board
  const board = el('div', 'hs-board');
  const grid = el('div', 'hs-grid'); grid.style.gridTemplateColumns = `repeat(${P.w},1fr)`;
  grid.setAttribute('role', 'img');
  const cellEls = {};
  for (let r = 0; r < P.h; r++) for (let c = 0; c < P.w; c++) {
    const open = P.grid[r][c] === '.';
    const cell = el('div', 'hs-cell' + (open ? '' : ' wall'));
    if (r === P.goal[0] && c === P.goal[1]) { cell.classList.add('goal'); const f = el('span', 'hs-flag', '⚑'); f.setAttribute('aria-hidden', 'true'); cell.append(f); }
    const nEl = el('span', 'hs-n'); nEl.setAttribute('aria-hidden', 'true'); cell.append(nEl);
    cellEls[r * 64 + c] = nEl;
    grid.append(cell);
  }
  const layer = el('div', 'hs-layer'); layer.setAttribute('aria-hidden', 'true');
  const dots = starts.map(() => {
    const d = el('div', 'hs-dot'); d.style.width = (100 / P.w) + '%'; d.style.height = (100 / P.h) + '%';
    d.append(el('i')); layer.append(d); return d;
  });
  board.append(grid, layer);

  // Command word
  const word = el('div', 'hs-word'); word.setAttribute('aria-label', 'Your command list');

  // D-pad
  const pad = el('div', 'hs-pad');
  const dirBtn = {};
  for (const [d, cls] of [['U', 'up'], ['L', 'left'], ['D', 'down'], ['R', 'right']]) {
    const b = el('button', 'g-btn ' + cls, ARROW[d]); b.type = 'button';
    b.setAttribute('aria-label', 'Add move ' + NAME[d]);
    b.addEventListener('click', () => add(d));
    pad.append(b); dirBtn[d] = b;
  }

  // Actions
  const actions = el('div', 'g-row hs-actions');
  const undoB = el('button', 'g-btn', 'Undo'); undoB.type = 'button'; undoB.setAttribute('aria-label', 'Undo last move');
  const resetB = el('button', 'g-btn', 'Clear'); resetB.type = 'button'; resetB.setAttribute('aria-label', 'Clear all moves');
  const submitB = el('button', 'g-btn primary', 'Submit'); submitB.type = 'button';
  actions.append(undoB, resetB, submitB);
  const confirmBox = el('div', 'hs-confirm'); confirmBox.hidden = true;
  const confirmText = el('p');
  const yesB = el('button', 'g-btn primary', 'Yes, submit'); yesB.type = 'button';
  const noB = el('button', 'g-btn', 'Keep playing'); noB.type = 'button';
  const cRow = el('div', 'g-row'); cRow.append(yesB, noB);
  confirmBox.append(confirmText, cRow);
  const note = el('p', 'g-note'); note.setAttribute('aria-live', 'polite');
  const revealBox = el('div', 'hs-reveal'); revealBox.hidden = true;

  wrap.append(status, board, word, pad, actions, confirmBox, note, revealBox);
  root.append(wrap);

  // ---- rendering ----
  function place(pos, bumpedIdx) {
    const occ = new Map();
    pos.forEach(([r, c], i) => {
      const k = r * 64 + c; occ.set(k, (occ.get(k) || 0) + 1);
      const d = dots[i];
      d.style.transform = `translate(${c * 100}%,${r * 100}%)`;
      d.classList.toggle('home', r === P.goal[0] && c === P.goal[1]);
      if (bumpedIdx && bumpedIdx.has(i) && !reduced) { d.classList.remove('bump'); void d.offsetWidth; d.classList.add('bump'); }
    });
    for (const [k, nEl] of Object.entries(cellEls)) { const v = occ.get(+k) || 0; nEl.textContent = v > 1 ? '×' + v : ''; }
    return occ;
  }

  function render(lastDir) {
    let bumped = null;
    if (lastDir) {
      const before = runAll(P, moves.slice(0, -1));
      bumped = new Set();
      before.forEach(([r, c], i) => { const [a, b] = stepCell(P, r, c, lastDir); if (a === r && b === c) bumped.add(i); });
    }
    const pos = runAll(P, moves);
    const occ = place(pos, bumped);
    const k = occ.size;
    const solved = k === 1 && pos[0][0] === P.goal[0] && pos[0][1] === P.goal[1];
    count.replaceChildren();
    if (solved) { count.append(el('span', 'hs-done', 'All robots home')); }
    else { count.append(document.createTextNode(String(k)), el('small', null, ` possible position${k === 1 ? '' : 's'} of ${N}`)); }
    lenEl.textContent = `${moves.length} move${moves.length === 1 ? '' : 's'}`;
    grid.setAttribute('aria-label', `Maze ${P.w} by ${P.h}. Flag at row ${P.goal[0] + 1}, column ${P.goal[1] + 1}. ${solved ? 'Every robot is on the flag.' : k + ' cells may hold the robot.'}`);
    word.replaceChildren();
    if (!moves.length) word.append(el('span', 'ph', 'Your moves appear here. Try pushing everything into a corner first.'));
    else for (const m of moves) { const b = el('b', null, ARROW[m]); b.title = NAME[m]; word.append(b); }
    word.setAttribute('aria-label', moves.length ? 'Your command list: ' + [...moves].map(m => NAME[m]).join(', ') : 'Your command list is empty');
    const full = moves.length >= MAX_LEN;
    for (const b of Object.values(dirBtn)) b.disabled = locked || full;
    undoB.disabled = locked || !moves.length;
    resetB.disabled = locked || !moves.length;
    submitB.disabled = locked || !solved;
    submitB.textContent = solved ? `Submit ${moves.length} moves` : 'Submit';
    if (!locked) note.textContent = solved ? 'Every robot reaches the flag. Shorter lists score higher; submit or keep trimming.' : full ? `Limit of ${MAX_LEN} moves reached.` : '';
    return solved;
  }

  function persist() { if (ctx.save) ctx.save({ moves }); }
  function add(d) {
    if (locked || moves.length >= MAX_LEN) return;
    hideConfirm(); moves += d; persist(); render(d);
  }
  function undo() { if (locked || !moves.length) return; hideConfirm(); moves = moves.slice(0, -1); persist(); render(); }
  function clear() { if (locked || !moves.length) return; hideConfirm(); moves = ''; persist(); render(); }
  function hideConfirm() { confirming = false; confirmBox.hidden = true; }

  undoB.addEventListener('click', undo);
  resetB.addEventListener('click', clear);
  submitB.addEventListener('click', () => {
    if (submitB.disabled) return;
    confirming = true; confirmBox.hidden = false;
    confirmText.textContent = ctx.practice
      ? `Submit ${moves.length} moves for an unranked practice score?`
      : `Submit ${moves.length} moves? This is your one ranked attempt for today.`;
    yesB.focus();
  });
  noB.addEventListener('click', () => { hideConfirm(); submitB.focus(); });
  yesB.addEventListener('click', async () => {
    if (!confirming || locked) return;
    yesB.disabled = true; noB.disabled = true; note.textContent = 'Submitting...';
    try {
      const r = await ctx.submit({ moves });
      if (r) { locked = true; hideConfirm(); note.textContent = 'Submitted.'; render(); }
      else { note.textContent = ''; }
    } catch (e) {
      note.textContent = 'Submit failed. You can try again.';
    } finally { yesB.disabled = false; noB.disabled = false; }
  });

  // Keyboard: only while focus is inside the game.
  wrap.addEventListener('keydown', e => {
    if (e.target.tagName === 'INPUT' || e.metaKey || e.ctrlKey || e.altKey) return;
    if (KEYS[e.key] && !(e.target.tagName === 'BUTTON' && (e.key === ' ' || e.key === 'Enter'))) { e.preventDefault(); add(KEYS[e.key]); }
    else if (e.key === 'Backspace' || e.key === 'z' || e.key === 'Z') { e.preventDefault(); undo(); }
  });

  // Swipe on the board (one-handed play).
  let sx = null, sy = null;
  board.addEventListener('pointerdown', e => { sx = e.clientX; sy = e.clientY; });
  board.addEventListener('pointerup', e => {
    if (sx === null) return;
    const dx = e.clientX - sx, dy = e.clientY - sy; sx = sy = null;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
    add(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'R' : 'L') : (dy > 0 ? 'D' : 'U'));
  });
  board.addEventListener('pointercancel', () => { sx = sy = null; });

  // After submit: show the shortest known list and let the player replay it.
  ctx.onResult = r => {
    locked = true; render();
    const sol = r && r.reveal && r.reveal.solution;
    if (!sol) return;
    revealBox.hidden = false; revealBox.replaceChildren();
    revealBox.append(el('p', null, `Shortest known list (${sol.length} moves): `));
    const w = el('div', 'hs-word'); for (const m of sol) w.append(el('b', null, ARROW[m]));
    w.setAttribute('aria-label', 'Shortest list: ' + [...sol].map(m => NAME[m]).join(', '));
    const row = el('div', 'g-row');
    const play = el('button', 'g-btn', 'Replay shortest'); play.type = 'button';
    const mine = el('button', 'g-btn', 'Show mine'); mine.type = 'button';
    row.append(play, mine);
    revealBox.append(w, row);
    let timer = null;
    const stop = () => { if (timer) clearInterval(timer); timer = null; };
    play.addEventListener('click', () => {
      stop(); let i = 0; place(runAll(P, ''));
      timer = setInterval(() => {
        i++; place(runAll(P, sol.slice(0, i)));
        [...w.children].forEach((b, j) => { b.style.color = j < i ? 'var(--link)' : ''; });
        if (i >= sol.length) stop();
      }, reduced ? 500 : 320);
    });
    mine.addEventListener('click', () => { stop(); [...w.children].forEach(b => { b.style.color = ''; }); render(); });
  };

  render();
}
