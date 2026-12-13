import { RULES, POLICY_TEXT, MAX_TURNS, SQ, N, THRONE, CORNERS, ATT, DEF, KING, initState, playTurn, movesFrom, sqName, rowOf, colOf } from './logic.js';

export const how = 'A 7×7 hunt. On king days, slip your king to a corner; on hunter days, trap the king. Pieces move like rooks and capture by sandwiching. The computer answers every move by fixed, published habits. Win in as few moves as you can.';

const CSS = `
.kw{max-width:460px;margin:0 auto}
.kw-role{font-weight:600;margin:4px 0 8px}
.kw-board{display:grid;grid-template-columns:18px repeat(7,1fr);gap:2px;align-items:center;user-select:none}
.kw-board .lab{font-size:12px;color:var(--muted);text-align:center}
.kw-sq{position:relative;aspect-ratio:1;min-width:40px;min-height:40px;border:1px solid var(--rule);border-radius:4px;background:transparent;color:var(--text);font:inherit;font-weight:600;font-size:16px;padding:0;cursor:pointer;display:flex;align-items:center;justify-content:center}
.kw-sq.sp{background:repeating-linear-gradient(45deg,transparent 0 5px,var(--rule) 5px 6px)}
.kw-sq.last{box-shadow:inset 0 0 0 2px var(--muted)}
.kw-sq.sel{box-shadow:inset 0 0 0 3px var(--link)}
.kw-sq .pc{width:78%;height:78%;display:flex;align-items:center;justify-content:center;line-height:1}
.kw-sq .A{border:2px solid var(--link);color:var(--link);clip-path:polygon(50% 0,100% 100%,0 100%);border:none;background:var(--link);color:var(--bg);padding-top:28%;font-size:13px}
.kw-sq .D{border:2px solid var(--text);border-radius:50%;font-size:14px}
.kw-sq .K{border:3px double var(--text);border-radius:50%;background:var(--text);color:var(--bg);font-size:16px}
.kw-sq .tg{width:12px;height:12px;border-radius:50%;border:2px solid var(--link)}
.kw-sq .tg.x{width:70%;height:70%;border-radius:50%}
.kw-status{min-height:3em;margin:8px 0}
.kw-log{font-size:15px;color:var(--muted);margin:6px 0 0 1.4em}
.kw-rules li{font-size:15px;margin:4px 0}
@media (min-width:480px){.kw-sq{font-size:18px}}
`;
const el = (t, a = {}, ...kids) => { const e = document.createElement(t); for (const [k, v] of Object.entries(a)) { if (k === 'class') e.className = v; else if (k === 'text') e.textContent = v; else e.setAttribute(k, v); } kids.flat().forEach(k => e.append(k)); return e; };
const NAME = { [ATT]: 'hunter', [DEF]: 'guard', [KING]: 'king' };
const LETTER = { [ATT]: 'H', [DEF]: 'G', [KING]: 'K' };
const CLS = { [ATT]: 'A', [DEF]: 'D', [KING]: 'K' };
const mine = (role, v) => (role === 'A' ? v === ATT : v === DEF || v === KING);

export async function mount(root, ctx) {
  const P = ctx.puzzle;
  const style = document.createElement('style'); style.textContent = CSS; document.head.append(style);
  const saved = ctx.load();
  let moves = saved && Array.isArray(saved.moves) ? saved.moves : [];
  let st, sel = -1, focus = 24, locked = false;
  function sim(ms) { const s = initState(P); for (const [f, t] of ms) playTurn(s, P, f, t); return s; }
  try { st = sim(moves); } catch { moves = []; st = sim(moves); }

  const wrap = el('div', { class: 'kw' });
  const kingDay = P.role === 'D';
  const roleP = el('p', { class: 'kw-role', text: kingDay ? 'King day: you play the king (K) and guards (G). Get the king to any corner.' : 'Hunter day: you play the hunters (H, triangles). Capture the king.' });
  const rules = el('details', {}, el('summary', { text: 'House rules and the computer’s habits' }),
    el('ol', { class: 'kw-rules' }, RULES.map(r => el('li', { text: r }))),
    el('p', { class: 'g-note', text: kingDay ? POLICY_TEXT.hunters : POLICY_TEXT.king }));
  const board = el('div', { class: 'kw-board', role: 'grid', 'aria-label': 'Board, 7 by 7. Arrow keys move, Enter selects.' });
  const status = el('p', { class: 'kw-status', 'aria-live': 'polite' });
  const undoB = el('button', { class: 'g-btn', type: 'button', text: 'Undo move' });
  const resetB = el('button', { class: 'g-btn', type: 'button', text: 'Restart' });
  const submitB = el('button', { class: 'g-btn primary', type: 'button', text: 'Submit' });
  const confirmRow = el('div', { class: 'g-row', hidden: '' });
  const confirmMsg = el('span', { class: 'g-note' });
  const yesB = el('button', { class: 'g-btn primary', type: 'button', text: 'Yes, submit' });
  const noB = el('button', { class: 'g-btn', type: 'button', text: 'Keep playing' });
  confirmRow.append(confirmMsg, yesB, noB);
  const log = el('ol', { class: 'kw-log', 'aria-label': 'Move log' });
  const revealBox = el('div');
  wrap.append(roleP, rules, board, status, el('div', { class: 'g-row' }, undoB, resetB, submitB), confirmRow, el('h3', { class: 'g-note', text: 'Log' }), log, revealBox);
  root.append(wrap);

  // Build the grid once (rows top = 7 to bottom = 1, column letters underneath).
  const cells = [];
  for (let r = 0; r < N; r++) {
    const row = el('div', { role: 'row', style: 'display:contents' });
    row.append(el('span', { class: 'lab', 'aria-hidden': 'true', text: String(N - r) }));
    for (let c = 0; c < N; c++) {
      const i = r * N + c;
      const b = el('button', { class: 'kw-sq', type: 'button', role: 'gridcell', tabindex: '-1' });
      if (i === THRONE || CORNERS.includes(i)) b.classList.add('sp');
      b.addEventListener('click', () => { focus = i; tap(i); });
      b.addEventListener('keydown', e => onKey(e, i));
      cells.push(b); row.append(b);
    }
    board.append(row);
  }
  board.append(el('span'));
  for (let c = 0; c < N; c++) board.append(el('span', { class: 'lab', 'aria-hidden': 'true', text: 'abcdefg'[c] }));

  function onKey(e, i) {
    const d = { ArrowUp: -N, ArrowDown: N, ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (d === undefined) { if (e.key === 'Escape') { sel = -1; render(); } return; }
    e.preventDefault();
    const r = rowOf(i), c = colOf(i);
    if ((d === -1 && c === 0) || (d === 1 && c === N - 1) || (d === -N && r === 0) || (d === N && r === N - 1)) return;
    focus = i + d; render(); cells[focus].focus();
  }
  function tap(i) {
    if (locked || st.over) return;
    const v = st.b[i];
    if (sel >= 0 && movesFrom(st.b, sel).includes(i)) {
      moves = moves.concat([[sel, i]]); sel = -1;
      st = sim(moves); ctx.save({ moves }); render(); return;
    }
    sel = v && mine(P.role, v) && movesFrom(st.b, i).length ? (sel === i ? -1 : i) : -1;
    render();
  }
  undoB.addEventListener('click', () => { if (locked || !moves.length) return; moves = moves.slice(0, -1); sel = -1; st = sim(moves); ctx.save({ moves }); render(); });
  resetB.addEventListener('click', () => { if (locked) return; moves = []; sel = -1; st = sim(moves); ctx.save({ moves }); render(); });
  submitB.addEventListener('click', () => {
    if (locked) return;
    confirmMsg.textContent = st.over ? 'Submit this game? This is your one ranked try.' : 'The game is not finished: submitting now counts as a loss. Submit anyway?';
    confirmRow.hidden = false; yesB.focus();
  });
  noB.addEventListener('click', () => { confirmRow.hidden = true; submitB.focus(); });
  yesB.addEventListener('click', async () => {
    confirmRow.hidden = true; locked = true; render();
    try { await ctx.submit(moves.map(m => m.slice())); } catch { locked = false; render(); }
  });
  ctx.onResult = r => {
    locked = true; sel = -1; render();
    const sol = r && r.reveal && r.reveal.solution;
    revealBox.replaceChildren();
    if (sol) {
      const b = el('button', { class: 'g-btn', type: 'button', text: `Show a best line (${sol.length} move${sol.length === 1 ? '' : 's'})` });
      b.addEventListener('click', () => { moves = sol.map(m => m.slice()); st = sim(moves); render(); status.textContent = 'Best line: ' + sol.map(([f, t]) => `${sqName(f)}–${sqName(t)}`).join(', ') + '.'; });
      revealBox.append(el('div', { class: 'g-row' }, b));
    }
  };

  function render() {
    const targets = sel >= 0 && !locked && !st.over ? movesFrom(st.b, sel) : [];
    const last = st.log.length ? st.log[st.log.length - 1] : null;
    for (let i = 0; i < SQ; i++) {
      const b = cells[i], v = st.b[i];
      b.replaceChildren();
      b.classList.toggle('sel', i === sel);
      b.classList.toggle('last', !!last && (i === last.from || i === last.to));
      const isT = targets.includes(i);
      if (v) b.append(el('span', { class: 'pc ' + CLS[v], 'aria-hidden': 'true', text: LETTER[v] }));
      else if (isT) b.append(el('span', { class: 'tg', 'aria-hidden': 'true' }));
      const spot = i === THRONE ? ' throne' : CORNERS.includes(i) ? ' corner' : '';
      let label = `${sqName(i)}${spot}: ${v ? (mine(P.role, v) ? 'your ' : 'enemy ') + NAME[v] : 'empty'}`;
      if (i === sel) label += ', selected';
      if (isT) label += ', move here';
      if (last && i === last.to) label += ', last move';
      b.setAttribute('aria-label', label);
      b.tabIndex = i === focus ? 0 : -1;
      b.disabled = false;
    }
    let msg;
    if (st.over) {
      const why = { escape: 'The king reached a corner.', 'king-captured': 'The king was captured.', 'opponent-blocked': 'The computer has no legal move.', 'no-moves': 'You have no legal move.', 'turn-limit': `Out of moves (${MAX_TURNS}).` }[st.reason];
      msg = `${why} ${st.winner === 'P' ? `You win in ${st.turns} move${st.turns === 1 ? '' : 's'}!` : 'You lose.'} ${locked ? '' : 'Submit when ready, or undo to try again.'}`;
    } else if (sel >= 0) msg = `Selected ${NAME[st.b[sel]]} on ${sqName(sel)}. Choose a marked square (${targets.length} option${targets.length === 1 ? '' : 's'}).`;
    else msg = `Move ${st.turns + 1} of ${MAX_TURNS}. Select one of your pieces.`;
    status.textContent = msg;
    undoB.disabled = locked || !moves.length; resetB.disabled = locked || !moves.length; submitB.disabled = locked;
    log.replaceChildren();
    for (let i = 0; i < st.log.length; i += 2) {
      const a = st.log[i], o = st.log[i + 1];
      const t = `You ${sqName(a.from)}–${sqName(a.to)}${a.cap ? ` (took ${a.cap})` : ''}` + (o ? ` · Computer ${sqName(o.from)}–${sqName(o.to)}${o.cap ? ` (took ${o.cap})` : ''}` : '');
      log.append(el('li', { text: t }));
    }
  }
  render();
}
