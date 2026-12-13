import { initState, applyMove, legalMoves, DIRS, MAX_MOVES } from './logic.js';

export const how = 'Each move adds one dot and draws a line through five dots in a row (across, down or diagonal) that includes it. Parallel lines may not overlap. Tap a marked spot, pick a line, and keep going until no moves remain. More lines score higher.';

const NS = 'http://www.w3.org/2000/svg';
const DIR_LABEL = ['across ↔', 'down ↕', 'diagonal ↘', 'diagonal ↗'];
const U = 10; // svg units per grid step

const CSS = `
.jf{outline:none}
.jf-status{display:flex;justify-content:space-between;align-items:baseline;gap:12px;flex-wrap:wrap;margin:0 0 10px}
.jf-count{font-size:22px;font-weight:600}
.jf-count small{font-size:15px;font-weight:400;color:var(--muted)}
.jf-board{width:100%;max-width:560px;margin:0 auto;display:block;touch-action:manipulation;user-select:none;-webkit-user-select:none;border:2px solid var(--text);border-radius:6px;cursor:pointer}
.jf-board:focus-visible{outline:2px solid var(--link);outline-offset:2px}
.jf-grid line{stroke:var(--rule);stroke-width:.6}
.jf-line{stroke:var(--text);stroke-width:1.6;stroke-linecap:round}
.jf-line.last{stroke:var(--link);stroke-width:2.2}
.jf-dot{fill:var(--text)}
.jf-new{fill:var(--bg);stroke:var(--text);stroke-width:1.3}
.jf-new.last{stroke:var(--link)}
.jf-spot{fill:none;stroke:var(--link);stroke-width:1;stroke-dasharray:2 1.6;opacity:.9}
.jf-sel{fill:none;stroke:var(--link);stroke-width:1.8}
.jf-cursor{fill:none;stroke:var(--muted);stroke-width:1.2}
.jf-prev{stroke:var(--link);stroke-width:2.6;stroke-dasharray:3 2;stroke-linecap:round;opacity:.9}
.jf-panel{min-height:52px;margin:12px 0 4px;display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:center}
.jf-panel .g-btn{min-height:44px}
.jf-panel .g-btn.on{border-color:var(--link);color:var(--link)}
.jf-actions{justify-content:center}
.jf-actions .g-btn{min-height:44px}
.jf-confirm{border:1px solid var(--link);border-radius:8px;padding:10px 12px;margin:10px 0}
.jf-done{color:var(--link);font-weight:600}
.jf-reveal{margin-top:14px;border-top:1px solid var(--rule);padding-top:12px}
.jf-key{font-size:15px;color:var(--muted);text-align:center;margin:6px 0 0}
`;

const el = (t, cls, text) => { const e = document.createElement(t); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const sv = (t, attrs, cls) => { const e = document.createElementNS(NS, t); for (const k in attrs) e.setAttribute(k, attrs[k]); if (cls) e.setAttribute('class', cls); return e; };
const okMoves = v => Array.isArray(v) && v.length <= MAX_MOVES && v.every(m => Array.isArray(m) && m.length === 4 && m.every(Number.isInteger));

export async function mount(root, ctx) {
  const P = ctx.puzzle;
  const N = P.size;
  const style = el('style'); style.textContent = CSS; root.append(style);

  // ---- state ----
  let moves = [], undos = 0;
  const build = ms => { const s = initState(P); for (const m of ms) applyMove(s, m); return s; };
  const saved = ctx.load && ctx.load();
  if (saved && okMoves(saved.moves)) { try { build(saved.moves); moves = saved.moves; undos = Number.isInteger(saved.undos) ? saved.undos : 0; } catch { moves = []; } }
  let S = build(moves);
  let legal = legalMoves(S);
  let sel = null; // { x, y, opts: [move], idx }
  let cursor = { x: Math.floor(N / 2), y: Math.floor(N / 2) };
  let locked = false, confirming = false, replaying = false;

  // ---- DOM ----
  const wrap = el('div', 'jf');
  const status = el('div', 'jf-status');
  const count = el('div', 'jf-count'); count.setAttribute('aria-live', 'polite');
  const info = el('div', 'g-note');
  status.append(count, info);

  const svg = sv('svg', { viewBox: `${-U / 2} ${-U / 2} ${N * U} ${N * U}`, role: 'application', tabindex: '0' }, 'jf-board');
  svg.setAttribute('aria-label', `Join Five board, ${N} by ${N}. Arrow keys move the cursor, Enter picks a spot or draws the previewed line, 1 to 4 choose a line, Backspace undoes.`);
  const gGrid = sv('g', {}, 'jf-grid');
  for (let i = 0; i < N; i++) {
    gGrid.append(sv('line', { x1: 0, y1: i * U, x2: (N - 1) * U, y2: i * U }));
    gGrid.append(sv('line', { x1: i * U, y1: 0, x2: i * U, y2: (N - 1) * U }));
  }
  const gLines = sv('g'), gPrev = sv('g'), gDots = sv('g'), gSpots = sv('g'), gUi = sv('g');
  svg.append(gGrid, gSpots, gLines, gPrev, gDots, gUi);

  const panel = el('div', 'jf-panel');
  const keyNote = el('p', 'jf-key', 'Solid dots: start. Hollow dots: added by you. Dashed rings: spots where a line can be drawn.');
  const actions = el('div', 'g-row jf-actions');
  const undoBtn = el('button', 'g-btn', 'Undo'); undoBtn.type = 'button';
  const resetBtn = el('button', 'g-btn', 'Restart'); resetBtn.type = 'button';
  const submitBtn = el('button', 'g-btn primary', 'Submit'); submitBtn.type = 'button';
  actions.append(undoBtn, resetBtn, submitBtn);
  const confirmBox = el('div', 'jf-confirm'); confirmBox.hidden = true;
  const msg = el('p', 'g-note');
  const live = el('p', 'g-sr'); live.setAttribute('aria-live', 'polite');
  const reveal = el('div', 'jf-reveal'); reveal.hidden = true;
  wrap.append(status, svg, keyNote, panel, actions, confirmBox, msg, live, reveal);
  root.append(wrap);

  // ---- helpers ----
  const lineEnds = m => { const [x, y, d, o] = m; const [dx, dy] = DIRS[d]; const sx = x - dx * o, sy = y - dy * o; return [sx, sy, sx + dx * 4, sy + dy * 4]; };
  const optsAt = (x, y) => legal.filter(m => m[0] === x && m[1] === y);
  const spotSet = () => { const m = new Map(); for (const mv of legal) m.set(mv[1] * N + mv[0], true); return m; };
  const where = (x, y) => `column ${x + 1}, row ${y + 1}`;

  function render() {
    const lastE = S.lines.length ? S.lines[S.lines.length - 1][3] : -1;
    gLines.replaceChildren(); gDots.replaceChildren(); gSpots.replaceChildren(); gPrev.replaceChildren(); gUi.replaceChildren();
    S.lines.forEach(([sx, sy, d, e], i) => {
      const [dx, dy] = DIRS[d];
      gLines.append(sv('line', { x1: sx * U, y1: sy * U, x2: (sx + 4 * dx) * U, y2: (sy + 4 * dy) * U }, 'jf-line' + (i === S.lines.length - 1 ? ' last' : '')));
    });
    const start = new Set(P.dots.map(([x, y]) => y * N + x));
    for (let p = 0; p < N * N; p++) {
      if (!S.dots[p]) continue;
      const x = p % N, y = (p / N) | 0;
      if (start.has(p)) gDots.append(sv('circle', { cx: x * U, cy: y * U, r: 2.3 }, 'jf-dot'));
      else gDots.append(sv('circle', { cx: x * U, cy: y * U, r: 2.2 }, 'jf-new' + (p === lastE ? ' last' : '')));
    }
    if (!locked) for (const p of spotSet().keys()) gSpots.append(sv('circle', { cx: (p % N) * U, cy: ((p / N) | 0) * U, r: 3.4 }, 'jf-spot'));
    if (sel) {
      const m = sel.opts[sel.idx]; const [x1, y1, x2, y2] = lineEnds(m);
      gPrev.append(sv('line', { x1: x1 * U, y1: y1 * U, x2: x2 * U, y2: y2 * U }, 'jf-prev'));
      gUi.append(sv('circle', { cx: sel.x * U, cy: sel.y * U, r: 3.8 }, 'jf-sel'));
    }
    if (!locked && document.activeElement === svg) gUi.append(sv('rect', { x: cursor.x * U - 4.5, y: cursor.y * U - 4.5, width: 9, height: 9, rx: 1.5 }, 'jf-cursor'));

    count.replaceChildren(document.createTextNode(`${moves.length} `), el('small', '', moves.length === 1 ? 'line' : 'lines'));
    info.textContent = `${legal.length} possible move${legal.length === 1 ? '' : 's'} · rule: ${P.rule === 'D' ? 'parallel lines may not touch' : 'parallel lines may touch at an end'}`;
    undoBtn.disabled = locked || !moves.length;
    resetBtn.disabled = locked || !moves.length;
    submitBtn.disabled = locked;
    renderPanel();
    if (!locked) {
      if (!legal.length) { msg.textContent = 'No moves left. Submit your result.'; msg.className = 'jf-done'; }
      else { msg.textContent = sel ? 'Tap the spot again or press Draw to add this line.' : 'Tap a dashed ring to add a dot there.'; msg.className = 'g-note'; }
    }
  }
  function renderPanel() {
    panel.replaceChildren();
    if (!sel || locked) return;
    sel.opts.forEach((m, i) => {
      const b = el('button', 'g-btn' + (i === sel.idx ? ' on' : ''), (sel.opts.length > 1 ? `${i + 1}. ` : '') + DIR_LABEL[m[2]]);
      b.type = 'button';
      b.setAttribute('aria-pressed', i === sel.idx ? 'true' : 'false');
      b.addEventListener('click', () => { if (sel.idx === i) draw(); else { sel.idx = i; render(); } });
      panel.append(b);
    });
    const go = el('button', 'g-btn primary', 'Draw'); go.type = 'button';
    go.addEventListener('click', draw);
    const cancel = el('button', 'g-btn', 'Cancel'); cancel.type = 'button';
    cancel.addEventListener('click', () => { sel = null; render(); });
    panel.append(go, cancel);
  }
  function persist() { if (ctx.save) ctx.save({ moves, undos }); }
  function pick(x, y) {
    if (locked) return;
    if (sel && sel.x === x && sel.y === y) { draw(); return; }
    const o = optsAt(x, y);
    if (!o.length) { sel = null; live.textContent = `No line can be drawn at ${where(x, y)}.`; render(); return; }
    sel = { x, y, opts: o, idx: 0 };
    live.textContent = `${o.length} line${o.length > 1 ? 's' : ''} possible at ${where(x, y)}. Previewing ${DIR_LABEL[o[0][2]]}.`;
    render();
  }
  function draw() {
    if (!sel || locked) return;
    const m = sel.opts[sel.idx];
    try { applyMove(S, m); } catch { sel = null; render(); return; }
    moves = [...moves, m]; sel = null;
    legal = legalMoves(S);
    persist(); hideConfirm();
    live.textContent = `Line ${moves.length} drawn ${DIR_LABEL[m[2]]} through ${where(m[0], m[1])}. ${legal.length} moves possible.`;
    render();
    if (!legal.length) showConfirm();
  }
  function rebuild() { S = build(moves); legal = legalMoves(S); sel = null; }
  function undo() {
    if (locked || !moves.length) return;
    moves = moves.slice(0, -1); undos++; rebuild(); persist(); hideConfirm(); render();
    live.textContent = 'Undid last line.';
  }
  undoBtn.addEventListener('click', undo);
  resetBtn.addEventListener('click', () => {
    if (locked || !moves.length) return;
    undos += moves.length; moves = []; rebuild(); persist(); hideConfirm(); render(); live.textContent = 'Board restarted.';
  });

  // pointer: snap to the nearest playable spot within reach, else the nearest grid point
  svg.addEventListener('click', e => {
    if (locked) return;
    const r = svg.getBoundingClientRect();
    const gx = (e.clientX - r.left) / r.width * N - 0.5, gy = (e.clientY - r.top) / r.height * N - 0.5;
    let best = null, bd = 1.3 * 1.3;
    for (const p of spotSet().keys()) { const x = p % N, y = (p / N) | 0; const d2 = (x - gx) ** 2 + (y - gy) ** 2; if (d2 < bd) { bd = d2; best = [x, y]; } }
    if (!best) best = [Math.max(0, Math.min(N - 1, Math.round(gx))), Math.max(0, Math.min(N - 1, Math.round(gy)))];
    cursor = { x: best[0], y: best[1] };
    pick(best[0], best[1]);
  });
  svg.addEventListener('focus', render);
  svg.addEventListener('blur', render);
  svg.addEventListener('keydown', e => {
    if (locked) return;
    const mv = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key];
    if (mv) { e.preventDefault(); cursor = { x: Math.max(0, Math.min(N - 1, cursor.x + mv[0])), y: Math.max(0, Math.min(N - 1, cursor.y + mv[1])) }; const o = optsAt(cursor.x, cursor.y); live.textContent = `${where(cursor.x, cursor.y)}${S.dots[cursor.y * N + cursor.x] ? ', dot' : ''}${o.length ? `, ${o.length} line${o.length > 1 ? 's' : ''} possible` : ''}`; render(); return; }
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(cursor.x, cursor.y); return; }
    if (/^[1-4]$/.test(e.key) && sel && sel.opts[+e.key - 1]) { e.preventDefault(); sel.idx = +e.key - 1; render(); return; }
    if (e.key === 'Escape') { sel = null; render(); return; }
    if (e.key === 'Backspace' || e.key === 'z' || e.key === 'Z') { e.preventDefault(); undo(); }
  });

  function hideConfirm() { confirming = false; confirmBox.hidden = true; }
  function showConfirm() {
    if (locked) return;
    confirming = true;
    confirmBox.replaceChildren();
    confirmBox.append(el('p', '', `Submit ${moves.length} line${moves.length === 1 ? '' : 's'}${ctx.practice ? ' (practice, unranked)' : ' as your one ranked attempt'}?${legal.length ? ` You still have ${legal.length} possible move${legal.length === 1 ? '' : 's'}.` : ''}`));
    const row = el('div', 'g-row');
    const yes = el('button', 'g-btn primary', 'Yes, submit'); yes.type = 'button';
    const no = el('button', 'g-btn', 'Keep playing'); no.type = 'button';
    row.append(yes, no); confirmBox.append(row); confirmBox.hidden = false;
    no.addEventListener('click', () => { hideConfirm(); submitBtn.focus(); });
    yes.addEventListener('click', async () => {
      yes.disabled = true; no.disabled = true; locked = true; sel = null; render();
      msg.textContent = 'Submitting…'; msg.className = 'g-note';
      try { await ctx.submit({ moves, undos }); hideConfirm(); msg.textContent = 'Submitted.'; }
      catch { locked = false; yes.disabled = false; no.disabled = false; msg.textContent = 'Submit failed. Try again.'; render(); }
    });
    yes.focus();
  }
  submitBtn.addEventListener('click', () => { if (confirming) hideConfirm(); else showConfirm(); });

  ctx.onResult = r => {
    locked = true; sel = null; render();
    const sol = r && r.reveal && Array.isArray(r.reveal.solution) ? r.reveal.solution : null;
    if (!sol) return;
    reveal.hidden = false; reveal.replaceChildren();
    reveal.append(el('p', '', `Best known: ${sol.length} lines. You drew ${moves.length}.`));
    const row = el('div', 'g-row');
    const play = el('button', 'g-btn', 'Replay best game'); play.type = 'button';
    const mine = el('button', 'g-btn', 'Show my board'); mine.type = 'button';
    play.addEventListener('click', async () => {
      if (replaying) return; replaying = true; play.disabled = true;
      const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
      S = initState(P); render();
      for (const m of sol) { await new Promise(res => setTimeout(res, reduced ? 120 : 180)); applyMove(S, m); render(); }
      replaying = false; play.disabled = false;
    });
    mine.addEventListener('click', () => { if (!replaying) { S = build(moves); render(); } });
    row.append(play, mine); reveal.append(row);
  };

  render();
  if (!legal.length && moves.length) showConfirm();
}
