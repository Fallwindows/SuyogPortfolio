import { W, H, normalize, rotate, flip, evaluate, applyPlacements } from './logic.js';

export const how = 'Place the wall pieces (tap a cell or use the arrow pad to preview, tap again or press Place; rotate and flip freely, any order, skipping is fine) to seal castles off from the map edge. A castle counts when no up/down/left/right path of open ground or water leads from it to the edge; diagonal gaps do not leak. Score is the towers you seal; fewer pieces breaks ties.';

const CSS = `
.wb{max-width:560px}
.wb [hidden]{display:none!important}
.wb-board{display:grid;gap:2px;margin:10px 0;touch-action:manipulation;user-select:none}
.wb-c{aspect-ratio:1;display:flex;align-items:center;justify-content:center;border-radius:3px;font-size:clamp(12px,3.6vw,18px);line-height:1;border:1px solid color-mix(in srgb,var(--rule) 70%,transparent);background:transparent;color:var(--text);padding:0;font:inherit;cursor:pointer;position:relative}
.wb-c.in{background:color-mix(in srgb,var(--link) 14%,transparent)}
.wb-c.water{color:var(--muted);background:color-mix(in srgb,var(--muted) 16%,transparent)}
.wb-c.crag{background:color-mix(in srgb,var(--text) 55%,transparent);color:var(--bg)}
.wb-c.castle{font-weight:700}
.wb-c.castle.sealed{color:var(--link);border-color:var(--link)}
.wb-c.wall{background:var(--text);color:var(--bg);font-size:11px}
.wb-c.ghost{outline:2px solid var(--link);outline-offset:-2px}
.wb-c.ghost.bad{outline:2px dashed var(--muted)}
.wb-c.cur{box-shadow:inset 0 0 0 2px var(--muted)}
.wb-c.best{background:color-mix(in srgb,var(--link) 55%,transparent);color:var(--bg)}
.wb-tray{display:flex;flex-wrap:wrap;gap:8px;margin:8px 0}
.wb-p{min-width:56px;min-height:56px;padding:6px;border-radius:8px;border:1px solid var(--rule);background:transparent;color:var(--text);cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:4px;font:inherit;font-size:12px}
.wb-p[aria-pressed=true]{border-color:var(--link);box-shadow:0 0 0 2px var(--link)}
.wb-p:disabled{opacity:.3;cursor:default}
.wb-mini{display:grid;gap:1px}
.wb-mini i{width:9px;height:9px;display:block}
.wb-mini i.on{background:var(--text)}
.wb-stat{display:flex;gap:16px;flex-wrap:wrap;font-size:16px}
.wb .g-btn{min-height:44px}
.wb-pad{display:flex;gap:6px;flex-wrap:wrap;align-items:center}
.wb-pad .g-btn{min-width:48px;min-height:48px;padding:0 10px;font-size:18px}
.wb-legend{font-size:14px;color:var(--muted);margin:4px 0}
`;
const $ = (t, a = {}, ...kids) => { const e = document.createElement(t); for (const [k, v] of Object.entries(a)) k === 'class' ? e.className = v : k === 'text' ? e.textContent = v : e.setAttribute(k, v); kids.forEach(c => e.append(c)); return e; };
const K = (x, y) => y * W + x;

function mini(shape) {
  const w = Math.max(...shape.map(c => c[0])) + 1, h = Math.max(...shape.map(c => c[1])) + 1;
  const g = $('span', { class: 'wb-mini', 'aria-hidden': 'true' }); g.style.gridTemplateColumns = `repeat(${w},9px)`;
  const on = new Set(shape.map(([x, y]) => K(x, y)));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) g.append($('i', { class: on.has(K(x, y)) ? 'on' : '' }));
  return g;
}
// Anchor: the piece cell nearest the centre of its bounding box, so the preview sits under the finger.
function anchored(shape, cx, cy) {
  const w = Math.max(...shape.map(c => c[0])), h = Math.max(...shape.map(c => c[1]));
  let a = shape[0], bd = 1e9;
  for (const c of shape) { const d = (c[0] - w / 2) ** 2 + (c[1] - h / 2) ** 2; if (d < bd - 1e-9) { bd = d; a = c; } }
  return shape.map(([x, y]) => [x - a[0] + cx, y - a[1] + cy]);
}

export async function mount(root, ctx) {
  const P = ctx.puzzle; const map = P.map;
  root.append($('style', { text: CSS }));
  const saved = ctx.load() || {};
  let placements = Array.isArray(saved.placements) ? saved.placements : [];
  try { applyPlacements(P, placements); } catch { placements = []; }
  let done = !!saved.submitted;
  let sel = -1, orient = null, cursor = K(Math.floor(W / 2), Math.floor(H / 2)), best = null;
  const usedSet = () => new Set(placements.map(p => p.piece));
  const firstFree = () => { const u = usedSet(); return P.pieces.findIndex((_, i) => !u.has(i)); };

  const wrap = $('div', { class: 'wb' });
  const stat = $('div', { class: 'wb-stat', 'aria-live': 'polite' });
  const tray = $('div', { class: 'wb-tray', role: 'group', 'aria-label': 'Wall pieces' });
  const trayBtns = P.pieces.map((p, i) => {
    const b = $('button', { class: 'wb-p', 'aria-pressed': 'false', 'aria-label': `Piece ${i + 1}, ${p.length} cell${p.length > 1 ? 's' : ''}` }, mini(p), $('span', { text: String(i + 1) }));
    b.addEventListener('click', () => select(i)); tray.append(b); return b;
  });
  const rot = $('button', { class: 'g-btn', text: '↻ Rotate', 'aria-label': 'Rotate piece (R)' });
  const flp = $('button', { class: 'g-btn', text: '⇋ Flip', 'aria-label': 'Flip piece (F)' });
  const board = $('div', { class: 'wb-board', role: 'grid', 'aria-label': 'Map. Arrow keys move the cursor, Enter places, R rotates, F flips.' });
  board.style.gridTemplateColumns = `repeat(${W},1fr)`;
  const cells = [];
  for (let y = 0; y < H; y++) {
    const row = $('div', { role: 'row', style: 'display:contents' });
    for (let x = 0; x < W; x++) {
      const k = K(x, y); const c = $('button', { class: 'wb-c', role: 'gridcell', tabindex: '-1' });
      c.addEventListener('click', () => { if (cursor === k && ghost().ok) place(); else { cursor = k; render(); } });
      c.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse' && sel >= 0 && !done) { cursor = k; render(); } });
      c.addEventListener('keydown', onKey);
      cells.push(c); row.append(c);
    }
    board.append(row);
  }
  const legend = $('p', { class: 'wb-legend', 'aria-hidden': 'true', text: '♜n castle with n towers · ▲ crag (natural wall) · ≈ water (open) · ▇ your wall · tinted = sealed in · ✓ castle sealed' });
  const pad = $('div', { class: 'wb-pad g-row', role: 'group', 'aria-label': 'Move the placement cursor' });
  const nudge = (dx, dy, t, l) => { const b = $('button', { class: 'g-btn', text: t, 'aria-label': l }); b.addEventListener('click', () => { const nx = Math.min(W - 1, Math.max(0, cursor % W + dx)), ny = Math.min(H - 1, Math.max(0, ((cursor / W) | 0) + dy)); cursor = K(nx, ny); render(); }); pad.append(b); return b; };
  const padBtns = [nudge(-1, 0, '←', 'Cursor left'), nudge(0, -1, '↑', 'Cursor up'), nudge(0, 1, '↓', 'Cursor down'), nudge(1, 0, '→', 'Cursor right')];
  const placeBtn = $('button', { class: 'g-btn primary', text: 'Place', 'aria-label': 'Place piece at cursor' });
  placeBtn.addEventListener('click', () => place()); pad.append(placeBtn);
  const undo = $('button', { class: 'g-btn', text: 'Undo', 'aria-label': 'Undo last piece' });
  const reset = $('button', { class: 'g-btn', text: 'Clear', 'aria-label': 'Remove all pieces' });
  const submit = $('button', { class: 'g-btn primary', text: 'Submit' });
  const confirmRow = $('div', { class: 'g-row', hidden: '' });
  const yes = $('button', { class: 'g-btn primary', text: 'Yes, submit' }); const no = $('button', { class: 'g-btn', text: 'Keep building' });
  confirmRow.append($('span', { text: ctx.practice ? 'Submit this layout?' : 'Submit this layout? You only get one ranked submit today.' }), yes, no);
  const msg = $('p', { class: 'g-note', 'aria-live': 'polite' });
  const after = $('div');
  wrap.append(stat, tray, $('div', { class: 'g-row' }, rot, flp), board, pad, legend, $('div', { class: 'g-row' }, undo, reset, submit), confirmRow, msg, after);
  root.append(wrap);

  function select(i) { if (done || usedSet().has(i)) return; sel = i; orient = normalize(P.pieces[i]); render(); }
  function ghost() {
    if (sel < 0 || done) return { cells: [], ok: false };
    const cs = anchored(orient, cursor % W, (cursor / W) | 0);
    const taken = new Set(placements.flatMap(p => p.cells.map(([x, y]) => K(x, y))));
    const ok = cs.every(([x, y]) => x >= 0 && y >= 0 && x < W && y < H && map[K(x, y)] === '.' && !taken.has(K(x, y)));
    return { cells: cs, ok };
  }
  function place() {
    const g = ghost(); if (!g.ok) { msg.textContent = 'That spot is blocked: walls go on open grass only.'; return; }
    placements = [...placements, { piece: sel, cells: g.cells }];
    ctx.save({ placements }); sel = firstFree(); if (sel >= 0) orient = normalize(P.pieces[sel]);
    msg.textContent = ''; render();
  }
  function onKey(e) {
    const x = cursor % W, y = (cursor / W) | 0; const mv = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key];
    if (mv) { e.preventDefault(); const nx = Math.min(W - 1, Math.max(0, x + mv[0])), ny = Math.min(H - 1, Math.max(0, y + mv[1])); cursor = K(nx, ny); render(); cells[cursor].focus(); }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (!done) place(); cells[cursor].focus(); }
  }
  document.addEventListener('keydown', e => {
    if (done || (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'r' || e.key === 'R') rot.click();
    else if (e.key === 'f' || e.key === 'F') flp.click();
    else if (/^[1-9]$/.test(e.key) && +e.key <= P.pieces.length) select(+e.key - 1);
    else if ((e.key === 'z' || e.key === 'u' || e.key === 'Backspace') && placements.length) { e.preventDefault(); undo.click(); }
  });
  rot.addEventListener('click', () => { if (sel >= 0) { orient = rotate(orient); render(); } });
  flp.addEventListener('click', () => { if (sel >= 0) { orient = flip(orient); render(); } });
  undo.addEventListener('click', () => { const last = placements[placements.length - 1]; placements = placements.slice(0, -1); ctx.save({ placements }); if (last) select(last.piece); else render(); });
  reset.addEventListener('click', () => { placements = []; ctx.save({ placements }); sel = 0; orient = normalize(P.pieces[0]); render(); });
  submit.addEventListener('click', () => { confirmRow.hidden = false; yes.focus(); });
  no.addEventListener('click', () => { confirmRow.hidden = true; submit.focus(); });
  yes.addEventListener('click', async () => {
    yes.disabled = true;
    try { await ctx.submit({ placements }); done = true; sel = -1; ctx.save({ placements, submitted: true }); confirmRow.hidden = true; msg.textContent = 'Submitted.'; }
    catch { yes.disabled = false; }
    render();
  });

  function render() {
    const shown = best || placements;
    const wallOf = new Map(); shown.forEach(p => p.cells.forEach(([x, y]) => wallOf.set(K(x, y), p.piece)));
    const ev = evaluate(map, [...wallOf.keys()]);
    const g = ghost(); const gset = new Set(g.cells.filter(([x, y]) => x >= 0 && y >= 0 && x < W && y < H).map(([x, y]) => K(x, y)));
    let total = 0;
    for (let k = 0; k < W * H; k++) {
      const c = cells[k]; const m = map[k]; const inside = !ev.outside[k];
      let cls = 'wb-c', txt = '', label;
      if (wallOf.has(k)) { cls += best ? ' best' : ' wall'; txt = '▇'; label = `wall, piece ${wallOf.get(k) + 1}`; }
      else if (m === '^') { cls += ' crag'; txt = '▲'; label = 'crag'; }
      else if (m === '~') { cls += ' water' + (inside ? ' in' : ''); txt = '≈'; label = 'water'; }
      else if (/[1-9]/.test(m)) { total += +m; cls += ' castle' + (inside ? ' sealed in' : ''); txt = '♜' + m + (inside ? '✓' : ''); label = `castle, ${m} tower${m > 1 ? 's' : ''}${inside ? ', sealed' : ''}`; }
      else { if (inside) cls += ' in'; label = inside ? 'grass, sealed' : 'grass'; }
      if (gset.has(k)) cls += ' ghost' + (g.ok ? '' : ' bad');
      if (k === cursor && !done) cls += ' cur';
      c.className = cls; c.textContent = txt;
      c.setAttribute('aria-label', `${label}, row ${((k / W) | 0) + 1} column ${(k % W) + 1}`);
      c.tabIndex = k === cursor ? 0 : -1;
      c.disabled = done && !best ? true : false;
    }
    const u = usedSet();
    trayBtns.forEach((b, i) => { b.disabled = done || u.has(i); b.setAttribute('aria-pressed', String(i === sel)); });
    rot.disabled = flp.disabled = done || sel < 0;
    padBtns.forEach(b => { b.disabled = done; }); placeBtn.disabled = done || !g.ok;
    undo.disabled = reset.disabled = done || !placements.length;
    submit.disabled = done;
    stat.replaceChildren($('span', { text: `${best ? 'Best layout: ' : ''}Towers sealed ${ev.value} of ${total}` }), $('span', { text: `Pieces used ${shown.length}/${P.pieces.length}` }));
  }
  ctx.onResult = r => {
    after.replaceChildren();
    const pl = r && r.reveal && r.reveal.placements; if (!Array.isArray(pl)) return;
    const t = $('button', { class: 'g-btn', 'aria-pressed': 'false', text: 'Show best known layout' });
    t.addEventListener('click', () => { best = best ? null : pl; t.setAttribute('aria-pressed', String(!!best)); t.textContent = best ? 'Show my layout' : 'Show best known layout'; render(); });
    after.append(t);
  };
  if (!done) { sel = firstFree(); if (sel >= 0) orient = normalize(P.pieces[sel]); }
  render();
}
