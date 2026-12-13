import { W, H, R, C, DIR_NAMES, MAX_TURNS, POLICY_TEXT, POLICY_COMMON, xOf, rOf, distN, initState, doStep, oppTurn, target } from './logic.js';

export const how = 'Move the ball one dot at a time along an unused line (8 directions). Land on a dot that already has a line, or on the edge, and you move again; land on a fresh dot and your turn ends and the opponent moves by its fixed habits. Score in the north goal in as few turns as you can.';

const SVGNS = 'http://www.w3.org/2000/svg';
const S = 40, M = 30;
const px = p => M + xOf(p) * S, py = p => M + rOf(p) * S;
const LONG = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
const ARROWS = ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖'];
const KEYS = { ArrowUp: 0, ArrowRight: 2, ArrowDown: 4, ArrowLeft: 6, w: 0, e: 1, d: 2, c: 3, x: 4, s: 4, z: 5, a: 6, q: 7, 8: 0, 9: 1, 6: 2, 3: 3, 2: 4, 1: 5, 4: 6, 7: 7 };
const PAD = [7, 0, 1, 6, -1, 2, 5, 4, 3]; // 3x3 layout

const CSS = `
.gl{max-width:460px;margin:0 auto}
.gl svg{width:100%;height:auto;display:block;touch-action:manipulation;user-select:none}
.gl .fld{fill:none;stroke:var(--muted);stroke-width:2}
.gl .dot{fill:var(--rule)}
.gl .pre{stroke:var(--muted);stroke-width:2;opacity:.7}
.gl .me{stroke:var(--text);stroke-width:3.5;stroke-linecap:round}
.gl .op{stroke:var(--link);stroke-width:3.5;stroke-dasharray:6 5;stroke-linecap:round}
.gl .ball{fill:var(--text);stroke:var(--bg);stroke-width:3}
.gl .tgt{fill:transparent;stroke:var(--link);stroke-width:2;cursor:pointer}
.gl .tgt.b{stroke-dasharray:3 3}
.gl .hit{fill:transparent;cursor:pointer}
.gl text{fill:var(--muted);font-size:12px;font-family:inherit}
.gl-status{min-height:3em;margin:8px 0}
.gl-pad{display:grid;grid-template-columns:repeat(3,56px);gap:6px;justify-content:center;margin:10px 0}
.gl-pad button{width:56px;height:56px;font-size:24px;padding:0}
.gl-pad .mid{display:flex;align-items:center;justify-content:center;font-size:13px;color:var(--muted);text-align:center;line-height:1.1}
.gl-log{font-size:15px;color:var(--muted);margin:6px 0 0 1.2em}
.gl-log li{margin:2px 0}
.gl-key{font-size:14px;color:var(--muted)}
.gl-key b{color:var(--text)}
`;

const el = (t, a = {}, ...kids) => { const e = document.createElement(t); for (const [k, v] of Object.entries(a)) { if (k === 'class') e.className = v; else if (k === 'text') e.textContent = v; else e.setAttribute(k, v); } kids.flat().forEach(k => e.append(k)); return e; };
const sv = (t, a = {}) => { const e = document.createElementNS(SVGNS, t); for (const [k, v] of Object.entries(a)) e.setAttribute(k, v); return e; };

export async function mount(root, ctx) {
  const P = ctx.puzzle;
  const style = document.createElement('style'); style.textContent = CSS; document.head.append(style);
  const saved = ctx.load();
  let turns = saved && Array.isArray(saved.turns) ? saved.turns : []; // array of your turns (last may be in progress)
  let locked = false, sim = null;

  function simulate(ts) {
    const s = initState(P); s.log = [];
    const done = [];
    for (let t = 0; t < ts.length; t++) {
      for (const k of ts[t]) doStep(s, k);
      if (!s.over && s.turn === 1) oppTurn(s, P.policy);
      done.push(ts[t]);
    }
    return s;
  }
  try { sim = simulate(turns); } catch { turns = []; sim = simulate(turns); }

  const wrap = el('div', { class: 'gl' });
  const habits = el('details', {}, el('summary', { text: 'Opponent habits (exact rules)' }),
    el('p', { class: 'g-note', text: POLICY_TEXT[P.policy] }), el('p', { class: 'g-note', text: POLICY_COMMON }),
    el('p', { class: 'g-note', text: `If the side to move has no free line it loses. You have ${MAX_TURNS} turns.` }));
  const key = el('p', { class: 'gl-key' }, 'Lines: ', el('b', { text: '━ yours' }), ' · ', el('b', { text: '┅ opponent (dashed)' }), ' · thin = drawn before today. Dashed ring = landing there bounces (you move again).');
  const svg = sv('svg', { viewBox: `0 0 ${2 * M + (W - 1) * S} ${2 * M + (R - 1) * S}`, role: 'img' });
  const status = el('p', { class: 'gl-status', 'aria-live': 'polite' });
  const pad = el('div', { class: 'gl-pad', role: 'group', 'aria-label': 'Move the ball' });
  const padBtns = [];
  for (const k of PAD) {
    if (k < 0) { pad.append(el('div', { class: 'mid', 'aria-hidden': 'true', text: 'ball' })); continue; }
    const b = el('button', { class: 'g-btn', type: 'button', 'aria-label': `Move ${LONG[k]} (${DIR_NAMES[k]})`, text: ARROWS[k] });
    b.addEventListener('click', () => move(k));
    padBtns[k] = b; pad.append(b);
  }
  const undoB = el('button', { class: 'g-btn', type: 'button', text: 'Undo step' });
  const resetB = el('button', { class: 'g-btn', type: 'button', text: 'Restart' });
  const submitB = el('button', { class: 'g-btn primary', type: 'button', text: 'Submit' });
  const confirmRow = el('div', { class: 'g-row', hidden: '' });
  const yesB = el('button', { class: 'g-btn primary', type: 'button', text: 'Yes, submit' });
  const noB = el('button', { class: 'g-btn', type: 'button', text: 'Keep playing' });
  const confirmMsg = el('span', { class: 'g-note' });
  confirmRow.append(confirmMsg, yesB, noB);
  const logList = el('ol', { class: 'gl-log', 'aria-label': 'Move log' });
  const revealBox = el('div');
  wrap.append(habits, key, svg, status, pad, el('div', { class: 'g-row' }, undoB, resetB, submitB), confirmRow, el('h3', { class: 'g-note', text: 'Log' }), logList, revealBox);
  root.append(wrap);

  function move(k) {
    if (locked || sim.over || sim.turn !== 0 || target(sim, k) < 0) return;
    const ts = turns.map(t => t.slice());
    const mid = ts.length && isOpen(ts);
    if (mid) ts[ts.length - 1].push(k); else ts.push([k]);
    turns = ts; sim = simulate(turns); save(); render();
  }
  // Is the last turn still in progress (you bounced and must keep moving)?
  function isOpen(ts) { const s = simulate(ts); return !s.over && s.turn === 0 && ts.length > 0 && s.pTurns === ts.length; }
  function save() { ctx.save({ turns }); }
  undoB.addEventListener('click', () => {
    if (locked || !turns.length) return;
    const ts = turns.map(t => t.slice()); ts[ts.length - 1].pop(); if (!ts[ts.length - 1].length) ts.pop();
    turns = ts; sim = simulate(turns); save(); render();
  });
  resetB.addEventListener('click', () => { if (locked) return; turns = []; sim = simulate(turns); save(); render(); });
  submitB.addEventListener('click', () => {
    if (locked) return;
    confirmMsg.textContent = sim.over ? 'Submit this game? This is your one ranked try.' : 'The game is not finished: submitting now counts as a loss. Submit anyway?';
    confirmRow.hidden = false; yesB.focus();
  });
  noB.addEventListener('click', () => { confirmRow.hidden = true; submitB.focus(); });
  yesB.addEventListener('click', async () => {
    confirmRow.hidden = true; locked = true; render();
    const sub = turns.map(t => t.slice());
    if (sub.length && isOpen(sub)) sub.pop(); // drop an unfinished turn
    try { await ctx.submit(sub); } catch { locked = false; render(); }
  });
  ctx.onResult = r => {
    locked = true; render();
    revealBox.replaceChildren();
    const sol = r && r.reveal && r.reveal.solution;
    if (sol) {
      const b = el('button', { class: 'g-btn', type: 'button', text: `Show a best line (${sol.length} turn${sol.length === 1 ? '' : 's'})` });
      b.addEventListener('click', () => { turns = sol.map(t => t.slice()); sim = simulate(turns); render(); status.textContent = 'Showing a best line: ' + sol.map((t, i) => `turn ${i + 1}: ${t.map(k => DIR_NAMES[k]).join(' ')}`).join('; ') + '.'; });
      revealBox.append(el('div', { class: 'g-row' }, b));
    }
  };
  document.addEventListener('keydown', e => {
    if (!root.isConnected || e.target.closest && e.target.closest('input,textarea,select')) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = KEYS[e.key.length === 1 ? e.key.toLowerCase() : e.key];
    if (k === undefined) return;
    if (e.key.startsWith('Arrow') && !wrap.contains(document.activeElement) && document.activeElement !== document.body) return;
    e.preventDefault(); move(k);
  });

  function render() {
    svg.replaceChildren();
    // field + goals
    const f = (x, r) => [M + x * S, M + r * S];
    const [x0, y0] = f(0, 1), [x1, y1] = f(W - 1, H);
    svg.append(sv('rect', { class: 'fld', x: x0, y: y0, width: x1 - x0, height: y1 - y0 }));
    const [gx0] = f(C - 1, 0), [gx1] = f(C + 1, 0);
    svg.append(sv('path', { class: 'fld', d: `M${gx0} ${y0}V${M}H${gx1}V${y0}` }));
    svg.append(sv('path', { class: 'fld', d: `M${gx0} ${y1}V${M + (R - 1) * S}H${gx1}V${y1}` }));
    const t1 = sv('text', { x: gx1 + 8, y: M + 4 }); t1.textContent = 'YOUR GOAL ▲'; svg.append(t1);
    const t2 = sv('text', { x: gx1 + 8, y: M + (R - 1) * S + 4 }); t2.textContent = 'their goal ▼'; svg.append(t2);
    for (let r = 0; r < R; r++) for (let x = 0; x < W; x++) {
      if ((r === 0 || r === R - 1) && (x < C - 1 || x > C + 1)) continue;
      svg.append(sv('circle', { class: 'dot', cx: M + x * S, cy: M + r * S, r: 2.5 }));
    }
    for (const [a, b] of P.lines) svg.append(sv('line', { class: 'pre', x1: px(a), y1: py(a), x2: px(b), y2: py(b) }));
    for (const [a, b, who] of sim.log) svg.append(sv('line', { class: who === 0 ? 'me' : 'op', x1: px(a), y1: py(a), x2: px(b), y2: py(b) }));
    // targets
    const canMove = !locked && !sim.over && sim.turn === 0;
    for (let k = 0; k < 8; k++) {
      const q = canMove ? target(sim, k) : -1;
      padBtns[k].disabled = q < 0;
      if (q < 0) continue;
      const bounce = sim.visited[q] && rOf(q) !== 0 && rOf(q) !== R - 1;
      svg.append(sv('circle', { class: 'tgt' + (bounce ? ' b' : ''), cx: px(q), cy: py(q), r: 9 }));
      const hit = sv('circle', { class: 'hit', cx: px(q), cy: py(q), r: 19 });
      hit.addEventListener('click', () => move(k));
      svg.append(hit);
    }
    svg.append(sv('circle', { class: 'ball', cx: px(sim.ball), cy: py(sim.ball), r: 9 }));
    svg.setAttribute('aria-label', `Board. Ball at column ${xOf(sim.ball) + 1}, row ${rOf(sim.ball)} from your goal (distance ${distN(sim.ball)}).`);
    // status
    const open = turns.length && isOpen(turns);
    let msg;
    if (sim.over) {
      const why = { goal: sim.winner === 0 ? 'You scored!' : 'The opponent scored.', 'own-goal': sim.winner === 0 ? 'The opponent knocked it into its own goal. You win!' : 'Own goal. You lose.', stuck: sim.winner === 0 ? 'The opponent is stuck with no free line. You win!' : 'You are stuck with no free line. You lose.', cap: `Out of turns (${MAX_TURNS}). You lose.` }[sim.endReason];
      msg = `${why} ${sim.winner === 0 ? `Won in ${sim.pTurns} turn${sim.pTurns === 1 ? '' : 's'}.` : ''} ${locked ? '' : 'Submit when ready, or undo to try again.'}`;
    } else msg = `Turn ${sim.pTurns} of ${MAX_TURNS}. ${open ? 'Bounce! Move again.' : 'Your move.'} Ball is ${distN(sim.ball)} from your goal.`;
    status.textContent = msg;
    undoB.disabled = locked || !turns.length; resetB.disabled = locked || !turns.length; submitB.disabled = locked;
    // log
    logList.replaceChildren();
    const groups = []; let cur = null;
    for (const [a, b, who] of sim.log) {
      const k = DIR_NAMES[dirOf(a, b)];
      if (!cur || cur.who !== who) { cur = { who, ks: [] }; groups.push(cur); }
      cur.ks.push(k);
    }
    for (const g of groups) logList.append(el('li', { text: `${g.who === 0 ? 'You' : 'Opponent'}: ${g.ks.join(' ')}` }));
  }
  function dirOf(a, b) { const dx = xOf(b) - xOf(a), dy = rOf(b) - rOf(a); return [[7, 0, 1], [6, -1, 2], [5, 4, 3]][dy + 1][dx + 1]; }
  render();
}
