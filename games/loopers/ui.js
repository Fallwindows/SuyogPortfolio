// Loopers UI. Every position shown comes from simulate() in logic.js (the same code the server runs):
// the board is the last frame of simulate(puzzle, [...recordedLoops, currentLoop]).
import { simulate, cellAt } from './logic.js';

export const how = 'Walk to the exit. Doors open only while someone stands on the matching button. Each loop records up to 15 moves; when you end a loop you start again and your past selves replay as ghosts beside you. Fewest total steps wins.';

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
.lp-board{display:grid;gap:2px;margin:8px auto;max-width:440px;outline:none;border-radius:10px;padding:4px;border:1px solid var(--rule);touch-action:manipulation}
.lp-board:focus-visible{outline:2px solid var(--link);outline-offset:2px}
.lp-c{aspect-ratio:1;display:flex;align-items:center;justify-content:center;position:relative;border-radius:4px;font:600 13px/1 ui-monospace,monospace;color:var(--text);background:transparent;border:1px solid var(--rule);overflow:hidden}
.lp-c.wall{background:var(--muted);border-color:var(--muted)}
.lp-c.door{background:var(--text);color:var(--bg);border-color:var(--text)}
.lp-c.door.open{background:transparent;color:var(--text);border:2px dashed var(--muted)}
.lp-c.btn .lp-k{width:70%;height:70%;border-radius:50%;border:2px solid var(--muted);display:flex;align-items:center;justify-content:center;color:var(--muted)}
.lp-c.btn.on .lp-k{background:var(--rule);border-color:var(--text);color:var(--text)}
.lp-c.exit{border:2px solid var(--link);color:var(--link)}
.lp-c.start{border-style:dotted}
.lp-tag{position:absolute;top:1px;left:2px;font-size:9px;color:var(--muted)}
.lp-who{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;gap:1px;flex-wrap:wrap}
.lp-me,.lp-gh{display:inline-flex;align-items:center;justify-content:center;width:62%;height:62%;border-radius:50%;font-size:12px}
.lp-me{background:var(--link);color:var(--bg)}
.lp-gh{border:2px dashed var(--text);background:var(--bg);color:var(--text);width:44%;height:44%;font-size:10px}
.lp-pad{display:grid;grid-template-columns:repeat(3,56px);grid-template-rows:repeat(3,52px);gap:6px;justify-content:center;margin:10px auto}
.lp-pad .g-btn{min-width:44px;min-height:44px;padding:0;font-size:20px}
.lp .g-btn{min-height:44px}
.lp-stat{font-variant-numeric:tabular-nums;margin:6px 0}
.lp-loops{font:14px/1.5 ui-monospace,monospace;margin:4px 0;word-break:break-all}
`;

export async function mount(root, ctx) {
  const P = ctx.puzzle;
  root.append(el('style', { text: CSS }));
  const reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const okLoop = s => typeof s === 'string' && s.length <= P.maxSteps && /^[UDLRW]*$/.test(s);
  const st = ctx.load();
  let loops = st && Array.isArray(st.loops) && st.loops.length < P.maxLoops && st.loops.every(okLoop) ? st.loops.slice() : [];
  let cur = st && okLoop(st.cur) ? st.cur : '';
  let note = '', submitted = false;
  let watch = null; // { plan, frames:[{k,s,f}], i, timer }

  // ---- DOM
  const stat = el('p', { class: 'lp-stat', 'aria-live': 'polite' });
  const board = el('div', { class: 'lp-board', tabindex: '0', role: 'grid', 'aria-label': 'Loopers board. Arrow keys or W A S D move, Space or period waits, Backspace undoes, Enter ends the loop.' });
  board.style.gridTemplateColumns = `repeat(${P.w}, 1fr)`;
  const cells = [];
  for (let y = 0; y < P.h; y++) {
    const row = el('div', { role: 'row', style: 'display:contents' });
    for (let x = 0; x < P.w; x++) { const c = el('div', { class: 'lp-c', role: 'gridcell' }); cells.push(c); row.append(c); }
    board.append(row);
  }
  const btn = (text, label, fn, cls = 'g-btn') => el('button', { class: cls, type: 'button', text, 'aria-label': label, onclick: fn });
  const pad = el('div', { class: 'lp-pad', role: 'group', 'aria-label': 'Moves' },
    el('span'), btn('▲', 'Move up', () => move('U')), el('span'),
    btn('◀', 'Move left', () => move('L')), btn('⏸', 'Wait one step', () => move('W')), btn('▶', 'Move right', () => move('R')),
    el('span'), btn('▼', 'Move down', () => move('D')), el('span'));
  const bUndo = btn('↶ Undo', 'Undo last move', undo);
  const bEnd = btn('⟳ End loop', 'End this loop and start the next with a new ghost', endLoop);
  const bRestart = btn('Restart loop', 'Clear the moves of this loop', () => { cur = ''; note = ''; render(); });
  const bResetAll = btn('Reset all', 'Clear every loop', () => { loops = []; cur = ''; note = 'All loops cleared.'; render(); });
  const editRow = el('div', { class: 'g-row' }, bUndo, bEnd, bRestart, bResetAll);
  const loopsP = el('div', { class: 'lp-loops', 'aria-label': 'Recorded loops' });
  const noteP = el('p', { class: 'g-note', 'aria-live': 'polite' });
  const bWatch = btn('▶ Watch all loops', 'Replay every loop from the start', () => startWatch([...loops, cur]));
  const wRun = btn('▶ Run', 'Run the replay', () => watch && (watch.timer ? pauseWatch() : runWatch()));
  const wStep = btn('▶|', 'Step the replay', () => { pauseWatch(); stepWatch(); });
  const wReset = btn('⏮ Reset', 'Back to the start of the replay', () => { pauseWatch(); if (watch) { watch.i = 0; render(); } });
  const wDone = btn('Back to playing', 'Leave the replay', () => { pauseWatch(); watch = null; render(); });
  const watchRow = el('div', { class: 'g-row' }, wRun, wStep, wReset, wDone);
  const bSubmit = el('button', { class: 'g-btn primary', type: 'button', text: 'Submit' });
  const bCancel = el('button', { class: 'g-btn', type: 'button', text: 'Cancel', hidden: '' });
  const submitRow = el('div', { class: 'g-row' }, bSubmit, bCancel);
  const extra = el('div');
  const legend = el('p', { class: 'g-note', text: 'Legend: ● you · dashed circle with a number = ghost of that loop · lowercase in a ring = button · solid capital = closed door, dashed capital = open door · E = exit · S = start.' });
  root.append(el('div', { class: 'lp' }, stat, board, pad, editRow, el('div', { class: 'g-row' }, bWatch), watchRow, loopsP, noteP, submitRow, legend, extra));

  // ---- logic
  const plan = () => [...loops, cur];
  const result = () => simulate(P, plan());
  function move(m) {
    if (watch || submitted) return;
    const r = result();
    if (r.reached) { note = 'You are on the exit. Submit, or undo to try another way.'; return render(); }
    if (cur.length >= P.maxSteps) { note = `This loop is full (${P.maxSteps} moves). End the loop or undo.`; return render(); }
    cur += m; note = ''; render();
  }
  function undo() {
    if (watch || submitted) return;
    if (cur.length) cur = cur.slice(0, -1);
    else if (loops.length) { cur = loops.pop(); note = 'Back into the previous loop.'; }
    render();
  }
  function endLoop() {
    if (watch || submitted) return;
    if (result().reached) { note = 'You already reached the exit.'; return render(); }
    if (loops.length + 1 >= P.maxLoops) { note = `This is your last loop (max ${P.maxLoops}).`; return render(); }
    loops.push(cur); cur = ''; note = `Loop ${loops.length} recorded. It now replays as ghost ${loops.length}.`; render();
  }
  function startWatch(pl) {
    const r = simulate(P, pl);
    const frames = [];
    r.frames.forEach((fr, k) => fr.forEach((f, s) => frames.push({ k, s, f })));
    watch = { pl, frames, i: 0, timer: null };
    render(); runWatch();
  }
  function runWatch() {
    if (!watch) return;
    if (watch.i >= watch.frames.length - 1) watch.i = 0;
    wRun.textContent = '⏸ Pause';
    watch.timer = setInterval(() => { if (watch.i >= watch.frames.length - 1) pauseWatch(); else stepWatch(); }, reduce ? 600 : 300);
  }
  function pauseWatch() { if (watch && watch.timer) clearInterval(watch.timer); if (watch) watch.timer = null; wRun.textContent = '▶ Run'; }
  function stepWatch() { if (watch && watch.i < watch.frames.length - 1) { watch.i++; render(); } }

  board.addEventListener('keydown', ev => {
    const k = ev.key; const map = { ArrowUp: 'U', ArrowDown: 'D', ArrowLeft: 'L', ArrowRight: 'R', w: 'U', s: 'D', a: 'L', d: 'R', W: 'U', S: 'D', A: 'L', D: 'R', ' ': 'W', '.': 'W' };
    if (watch) { if (k === ' ') { watch.timer ? pauseWatch() : runWatch(); ev.preventDefault(); } else if (k === 'ArrowRight') { pauseWatch(); stepWatch(); ev.preventDefault(); } return; }
    if (map[k]) { move(map[k]); ev.preventDefault(); }
    else if (k === 'Backspace' || k === 'z') { undo(); ev.preventDefault(); }
    else if (k === 'Enter') { endLoop(); ev.preventDefault(); }
  });

  let armed = false;
  bSubmit.addEventListener('click', async () => {
    if (!armed) { armed = true; bSubmit.textContent = `Confirm: submit ${plan().length} loop(s), ${plan().join('').length} steps (one try)`; bCancel.hidden = false; return; }
    bSubmit.disabled = true; bCancel.hidden = true;
    try { await ctx.submit({ loops: plan() }); submitted = true; bSubmit.textContent = 'Submitted'; render(); }
    catch (e) { armed = false; bSubmit.disabled = false; bSubmit.textContent = 'Submit'; }
  });
  bCancel.addEventListener('click', () => { armed = false; bSubmit.textContent = 'Submit'; bCancel.hidden = true; });
  ctx.onResult = r => {
    const sol = r && r.reveal && r.reveal.solution;
    if (!Array.isArray(sol)) return;
    extra.replaceChildren(el('div', { class: 'g-row' },
      btn('Watch the known solution', 'Replay the known solution', () => startWatch(sol)),
      btn('Watch my run', 'Replay your submitted run', () => startWatch(plan()))),
      el('p', { class: 'lp-loops', text: 'Known solution: ' + sol.map((s, i) => `loop ${i + 1}: ${s || '(stay)'}`).join(' · ') }));
  };

  // ---- drawing
  const name = (x, y) => `row ${y + 1}, column ${x + 1}`;
  function draw(frame, liveIdx) {
    const who = new Map();
    frame.bodies.forEach((b, i) => { const k = b.y * P.w + b.x; if (!who.has(k)) who.set(k, []); who.get(k).push(i); });
    for (let y = 0; y < P.h; y++) for (let x = 0; x < P.w; x++) {
      const c = cells[y * P.w + x], ch = cellAt(P, x, y);
      c.className = 'lp-c'; c.replaceChildren();
      let label = name(x, y) + ': ';
      if (ch === '#') { c.classList.add('wall'); label += 'wall'; }
      else if (ch >= 'A' && ch <= 'C') {
        const open = !!frame.open[ch]; c.classList.add('door'); if (open) c.classList.add('open');
        c.append(ch); label += `door ${ch} ${open ? 'open' : 'closed'}`;
      } else if (ch >= 'a' && ch <= 'c') {
        const on = who.has(y * P.w + x); c.classList.add('btn'); if (on) c.classList.add('on');
        c.append(el('span', { class: 'lp-k', text: ch })); label += `button ${ch}${on ? ' pressed' : ''}`;
      } else label += 'floor';
      if (x === P.exit.x && y === P.exit.y) { c.classList.add('exit'); c.append(el('span', { class: 'lp-tag', text: 'E' })); label += ', exit'; }
      if (x === P.start.x && y === P.start.y) { c.classList.add('start'); c.append(el('span', { class: 'lp-tag', text: 'S' })); label += ', start'; }
      const here = who.get(y * P.w + x);
      if (here) {
        const box = el('span', { class: 'lp-who' });
        for (const i of here) box.append(i === liveIdx ? el('span', { class: 'lp-me', text: '●' }) : el('span', { class: 'lp-gh', text: String(i + 1) }));
        c.append(box);
        label += ', ' + here.map(i => i === liveIdx ? 'you' : `ghost ${i + 1}`).join(' and ');
      }
      c.setAttribute('aria-label', label);
    }
  }
  function render() {
    const pl = plan();
    const r = simulate(P, pl);
    const total = pl.join('').length;
    if (watch) {
      const { k, s, f } = watch.frames[watch.i];
      draw(f, k);
      stat.textContent = `Replay · loop ${k + 1} · step ${s}/${watch.pl[k].length}`;
    } else {
      const fr = r.frames[r.frames.length - 1];
      draw(fr[fr.length - 1], loops.length);
      stat.textContent = `Loop ${loops.length + 1} of ${P.maxLoops} · step ${cur.length}/${P.maxSteps} · total steps ${total}` + (r.reached ? ' · on the exit ✓' : '');
    }
    loopsP.replaceChildren(...pl.map((s, i) => el('div', { text: `${i === loops.length ? 'now' : 'ghost ' + (i + 1)}: ${s || '(no moves yet)'}` })));
    noteP.textContent = note;
    const busy = !!watch || submitted;
    pad.querySelectorAll('button').forEach(b => { b.disabled = busy || r.reached; });
    bUndo.disabled = busy || (!cur.length && !loops.length);
    bEnd.disabled = busy || r.reached || loops.length + 1 >= P.maxLoops;
    bRestart.disabled = busy || !cur.length; bResetAll.disabled = busy || (!cur.length && !loops.length);
    bWatch.disabled = !!watch || !total;
    watchRow.hidden = !watch;
    bSubmit.hidden = !r.reached && !armed; bSubmit.disabled = submitted || !r.reached;
    if (!submitted) ctx.save({ loops, cur });
  }
  render();
}
