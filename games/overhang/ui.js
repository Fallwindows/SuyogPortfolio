import { shapes, analyse, XLIM } from './logic.js';

export const how = 'Stack the day\'s blocks, in order, out past the table edge. Slide, mirror or flip each one; every block and everything above it must balance on the block below (centre of mass inside the contact). Reach as far right as you can.';

const $ = (t, a = {}, ...k) => { const e = document.createElement(t); for (const [x, v] of Object.entries(a)) x === 'class' ? e.className = v : x === 'text' ? e.textContent = v : e.setAttribute(x, v); k.flat().forEach(c => e.append(c)); return e; };
const CSS = `
.oh-wrap{max-width:620px}
.oh-canvas{display:block;width:100%;border:1px solid var(--rule);border-radius:10px;touch-action:none;cursor:grab}
.oh-wrap .g-btn{min-height:44px;min-width:44px}
.oh-stat{font-size:16px;margin:8px 0}.oh-stat b{font-size:22px}
.oh-list{font-size:15px;color:var(--muted);margin:4px 0 0 1.2em}
.oh-list .bad{color:var(--link);font-weight:600}
`;
const fmt = v => (Math.round(v * 10) / 10).toString();

export async function mount(root, ctx) {
  const P = ctx.puzzle, SH = shapes(P), NB = P.blocks.length, m = P.wind || 0;
  const Htot = SH.reduce((a, s) => a + s[0].h, 0), maxW = Math.max(...SH.map(s => s[0].W));
  root.append($('style', { text: CSS }));
  const saved = ctx.load();
  let stack = (saved && Array.isArray(saved.stack)) ? saved.stack.filter(b => b && Number.isInteger(b.o) && Number.isInteger(b.x)).slice(0, NB) : [];
  let sel = Math.min(saved && Number.isInteger(saved.sel) ? saved.sel : 0, Math.max(0, stack.length - 1));
  let locked = false, confirming = false, showBest = null;

  const wrap = $('div', { class: 'oh-wrap' });
  const canvas = $('canvas', { class: 'oh-canvas', tabindex: '0', role: 'img',
    'aria-label': 'Side view of the stack and table edge. Drag a block sideways, or with the view focused use left and right arrows to move the selected block (Shift for 5), up and down to select, M to mirror, F to flip, A to add the next block.' });
  const stat = $('p', { class: 'oh-stat', 'aria-live': 'polite' });
  const list = $('ul', { class: 'oh-list' });
  const btn = (text, label) => $('button', { class: 'g-btn', type: 'button', text, 'aria-label': label || text });
  const l5 = btn('◀◀', 'Move selected block left 5'), l1 = btn('◀', 'Move selected block left 1'), r1 = btn('▶', 'Move selected block right 1'), r5 = btn('▶▶', 'Move selected block right 5');
  const mir = btn('Mirror', 'Mirror selected block left to right'), flip = btn('Flip', 'Flip selected block upside down');
  const dn = btn('▼ Select', 'Select the block below'), up = btn('▲ Select', 'Select the block above');
  const add = btn('Add next'), rem = btn('Remove top');
  const subBtn = $('button', { class: 'g-btn primary', type: 'button', text: 'Submit' });
  const cancelBtn = btn('Cancel'); cancelBtn.hidden = true;
  const subNote = $('span', { class: 'g-note' });
  const subRow = $('div', { class: 'g-row' }, subBtn, cancelBtn, subNote);
  const info = $('p', { class: 'g-note', text: `${NB} blocks today. Shading and the ×1/×2/×3 label show density (heavier blocks make good counterweights).` + (m ? ` Wind: each centre of mass must stay at least ${m} unit${m > 1 ? 's' : ''} inside its contact.` : '') });
  wrap.append(canvas, stat,
    $('div', { class: 'g-row', role: 'group', 'aria-label': 'Move selected block' }, l5, l1, r1, r5, mir, flip),
    $('div', { class: 'g-row', role: 'group', 'aria-label': 'Stack' }, dn, up, add, rem),
    subRow, info, list);
  root.append(wrap);

  const css = () => { const s = getComputedStyle(document.documentElement); const g = n => s.getPropertyValue(n).trim() || '#888'; return { bg: g('--bg'), text: g('--text'), muted: g('--muted'), rule: g('--rule'), link: g('--link') }; };
  const cur = () => showBest || stack;

  let view = null, dpr = 1;
  function computeView() {
    const st = cur();
    let lo = -1.6 * maxW, hi = 1.6 * maxW;
    st.forEach((b, i) => { const s = SH[i][b.o]; lo = Math.min(lo, b.x - 6); hi = Math.max(hi, s.W + b.x + 6); });
    const w = Math.max(260, Math.round(canvas.getBoundingClientRect().width || 560));
    const pad = 12, depth = 10;
    const sc = (w - 2 * pad) / (hi - lo);
    const h = Math.round((Htot + depth + 8) * sc + 2 * pad);
    dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); canvas.style.height = h + 'px';
    view = { lo, sc, pad, h, w, depth };
  }
  const X = x => view.pad + (x - view.lo) * view.sc;
  const Y = y => view.h - view.pad - (y + view.depth) * view.sc;

  function draw() {
    computeView();
    const g = canvas.getContext('2d'), C = css(), st = cur();
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = C.bg; g.fillRect(0, 0, view.w, view.h);
    // table: hatched slab for x <= 0
    g.fillStyle = C.rule; g.fillRect(0, Y(0), X(0), Y(-view.depth) - Y(0));
    g.strokeStyle = C.text; g.lineWidth = 2; g.beginPath(); g.moveTo(0, Y(0)); g.lineTo(X(0), Y(0)); g.lineTo(X(0), view.h); g.stroke();
    g.fillStyle = C.muted; g.font = '13px system-ui, sans-serif'; g.textAlign = 'right'; g.fillText('table edge', X(0) - 4, Y(-view.depth / 2) + 4);
    const a = st.length ? analyse(P, st, SH) : null;
    if (a && a.overhang > 0) {
      g.setLineDash([4, 4]); g.strokeStyle = C.link; g.lineWidth = 1.5; g.beginPath(); g.moveTo(X(a.overhang), Y(0) + 4); g.lineTo(X(a.overhang), view.pad); g.stroke(); g.setLineDash([]);
      g.fillStyle = C.link; g.textAlign = 'left'; g.fillText(`${a.overhang}`, Math.min(X(a.overhang) + 4, view.w - 30), Y(-view.depth / 2) + 4);
    }
    st.forEach((b, i) => {
      const s = SH[i][b.o], y0 = a.levels[i].y, rho = P.blocks[i].rho;
      const poly = () => { g.beginPath(); s.v.forEach(([vx, vy], k) => (k ? g.lineTo : g.moveTo).call(g, X(vx + b.x), Y(vy + y0))); g.closePath(); };
      poly();
      g.fillStyle = rho === 1 ? C.bg : rho === 2 ? C.rule : C.muted; g.globalAlpha = rho === 3 ? 0.55 : 1; g.fill(); g.globalAlpha = 1;
      if (rho >= 2) { // hatching so density is not colour-only
        g.save(); g.clip(); g.strokeStyle = C.text; g.globalAlpha = 0.35; g.lineWidth = 1;
        const x0 = X(b.x), x1 = X(b.x + s.W), yA = Y(y0 + s.h), yB = Y(y0);
        for (let t = x0 - (yB - yA); t < x1; t += 7) { g.beginPath(); g.moveTo(t, yB); g.lineTo(t + (yB - yA), yA); g.stroke(); if (rho === 3) { g.beginPath(); g.moveTo(t, yA); g.lineTo(t + (yB - yA), yB); g.stroke(); } }
        g.restore();
      }
      const bad = !a.levels[i].ok;
      g.strokeStyle = (!showBest && i === sel && !locked) ? C.link : C.text; g.lineWidth = (!showBest && i === sel && !locked) ? 3 : 1.5;
      poly(); if (bad) g.setLineDash([5, 3]); g.stroke(); g.setLineDash([]);
      g.fillStyle = C.text; g.textAlign = 'center'; g.font = '600 12px system-ui, sans-serif';
      const cx = X(b.x + (s.bl + s.br + s.tl + s.tr) / 4), cy = Y(y0 + s.h / 2) + 4;
      g.fillText(`${i + 1} ×${rho}${bad ? ' !' : ''}`, cx, cy);
      // support interval and centre of mass of everything above it
      const L = a.levels[i];
      if (L.lo < L.hi) { g.strokeStyle = bad ? C.link : C.muted; g.lineWidth = 3; g.beginPath(); g.moveTo(X(L.lo), Y(y0) + 1); g.lineTo(X(L.hi), Y(y0) + 1); g.stroke(); }
      const cxm = X(L.com), cym = Y(y0) + 1; g.fillStyle = bad ? C.link : C.text;
      g.beginPath(); g.moveTo(cxm, cym - 5); g.lineTo(cxm + 4, cym); g.lineTo(cxm, cym + 5); g.lineTo(cxm - 4, cym); g.closePath(); g.fill();
    });
    if (!st.length) { g.fillStyle = C.muted; g.textAlign = 'center'; g.font = '15px system-ui, sans-serif'; g.fillText('Press "Add next" to place block 1', view.w / 2, view.pad + 20); }
  }

  function summary() {
    const st = cur(); stat.replaceChildren(); const items = [];
    if (!st.length) { stat.append('No blocks placed yet.'); list.replaceChildren(); return; }
    const a = analyse(P, st, SH);
    stat.append(showBest ? 'Best known · overhang ' : 'Overhang ', $('b', { text: String(a.overhang) }), a.stable ? ` units · stable · ${st.length} block${st.length > 1 ? 's' : ''}` : ' units · NOT stable');
    for (let i = st.length - 1; i >= 0; i--) {
      const L = a.levels[i], b = st[i], s = SH[i][b.o];
      const txt = `Block ${i + 1} (weight ${Math.round(s.M / 2)}, ${['upright', 'mirrored', 'flipped', 'mirrored + flipped'][b.o]}) from x ${b.x} to ${b.x + s.W}: centre of mass above it ${fmt(L.com)}, contact ${L.lo < L.hi ? fmt(L.lo) + ' to ' + fmt(L.hi) : 'none'}${L.ok ? ' — holds' : ' — ' + L.why}`;
      items.push($('li', { class: L.ok ? '' : 'bad', text: (L.ok ? '✓ ' : '✗ ') + txt }));
    }
    list.replaceChildren(...items);
  }

  function controls() {
    const has = stack.length > 0 && !locked;
    for (const b of [l5, l1, r1, r5, mir, flip]) b.disabled = !has;
    dn.disabled = !has || sel <= 0; up.disabled = !has || sel >= stack.length - 1;
    add.disabled = locked || stack.length >= NB;
    add.textContent = stack.length < NB ? `Add block ${stack.length + 1}` : 'All placed';
    add.setAttribute('aria-label', add.textContent);
    rem.disabled = locked || !stack.length;
    const a = stack.length ? analyse(P, stack, SH) : null;
    subBtn.disabled = locked || !a || !a.stable || a.overhang <= 0;
    subBtn.textContent = confirming ? 'Confirm submit' : 'Submit';
    cancelBtn.hidden = !confirming;
    subNote.textContent = confirming ? (ctx.practice ? 'Practice: scored, not ranked.' : 'One ranked attempt. Sure?') : (a && !a.stable ? 'The stack must balance before you can submit.' : '');
  }
  function refresh() { confirming = false; ctx.save({ stack, sel }); controls(); summary(); draw(); }
  const clampX = x => Math.max(-XLIM, Math.min(XLIM, x));
  const move = d => { if (!stack[sel] || locked) return; stack[sel].x = clampX(stack[sel].x + d); refresh(); };
  const orient = bit => { const b = stack[sel]; if (!b || locked) return; const s0 = SH[sel][b.o]; const c0 = b.x + s0.W / 2; b.o ^= bit; b.x = clampX(Math.round(c0 - SH[sel][b.o].W / 2)); refresh(); };
  function addNext() {
    if (locked || stack.length >= NB) return;
    const i = stack.length, s = SH[i][0];
    let x;
    if (i === 0) x = -s.br;
    else { const u = SH[i - 1][stack[i - 1].o], ux = stack[i - 1].x; x = Math.round(ux + (u.tl + u.tr) / 2 - (s.bl + s.br) / 2); }
    stack.push({ o: 0, x: clampX(x) }); sel = i; refresh();
  }
  l5.addEventListener('click', () => move(-5)); l1.addEventListener('click', () => move(-1));
  r1.addEventListener('click', () => move(1)); r5.addEventListener('click', () => move(5));
  mir.addEventListener('click', () => orient(1)); flip.addEventListener('click', () => orient(2));
  dn.addEventListener('click', () => { if (sel > 0) { sel--; refresh(); } });
  up.addEventListener('click', () => { if (sel < stack.length - 1) { sel++; refresh(); } });
  add.addEventListener('click', addNext);
  rem.addEventListener('click', () => { if (locked || !stack.length) return; stack.pop(); sel = Math.max(0, Math.min(sel, stack.length - 1)); refresh(); });
  canvas.addEventListener('keydown', e => {
    if (locked) return;
    const k = e.key;
    if (k === 'ArrowLeft' || k === 'ArrowRight') { e.preventDefault(); move((k === 'ArrowLeft' ? -1 : 1) * (e.shiftKey ? 5 : 1)); }
    else if (k === 'ArrowUp') { e.preventDefault(); up.click(); }
    else if (k === 'ArrowDown') { e.preventDefault(); dn.click(); }
    else if (k === 'm' || k === 'M') orient(1);
    else if (k === 'f' || k === 'F') orient(2);
    else if (k === 'a' || k === 'A') addNext();
  });
  // Drag: grab a block, slide it sideways in whole units.
  let drag = null;
  const worldX = e => { const r = canvas.getBoundingClientRect(); return (e.clientX - r.left - view.pad) / view.sc + view.lo; };
  const worldY = e => { const r = canvas.getBoundingClientRect(); return (view.h - view.pad - (e.clientY - r.top)) / view.sc - view.depth; };
  function inside(v, px, py) { for (let k = 0; k < v.length; k++) { const [ax, ay] = v[k], [bx, by] = v[(k + 1) % v.length]; if ((bx - ax) * (py - ay) - (by - ay) * (px - ax) < 0) return false; } return true; }
  canvas.addEventListener('pointerdown', e => {
    if (locked || showBest || !stack.length) return;
    const wx = worldX(e), wy = worldY(e); const a = analyse(P, stack, SH);
    for (let i = stack.length - 1; i >= 0; i--) {
      const b = stack[i], s = SH[i][b.o];
      if (inside(s.v, wx - b.x, wy - a.levels[i].y)) { sel = i; drag = { id: e.pointerId, x0: wx, bx: b.x, vx: view.lo, sc: view.sc }; canvas.setPointerCapture(e.pointerId); refresh(); return; }
    }
  });
  canvas.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const r = canvas.getBoundingClientRect(); const wx = (e.clientX - r.left - view.pad) / drag.sc + drag.vx; // frozen view while dragging
    const nx = clampX(drag.bx + Math.round(wx - drag.x0));
    if (nx !== stack[sel].x) { stack[sel].x = nx; confirming = false; controls(); summary(); draw(); }
  });
  const endDrag = e => { if (drag && e.pointerId === drag.id) { drag = null; refresh(); } };
  canvas.addEventListener('pointerup', endDrag); canvas.addEventListener('pointercancel', endDrag);

  cancelBtn.addEventListener('click', () => { confirming = false; controls(); });
  subBtn.addEventListener('click', async () => {
    if (!confirming) { confirming = true; controls(); return; }
    locked = true; confirming = false; controls(); draw();
    try { await ctx.submit({ blocks: stack.map(({ o, x }) => ({ o, x })) }); }
    catch { locked = false; controls(); draw(); }
  });
  ctx.onResult = r => {
    if (!r || !r.reveal || !r.reveal.blocks) return;
    const b = $('button', { class: 'g-btn', type: 'button', 'aria-pressed': 'false', text: 'Show best-known stack' });
    b.addEventListener('click', () => { showBest = showBest ? null : r.reveal.blocks; b.setAttribute('aria-pressed', String(!!showBest)); b.textContent = showBest ? 'Show my stack' : 'Show best-known stack'; summary(); draw(); });
    subRow.append(b);
  };
  if (typeof ResizeObserver !== 'undefined') { let lw = 0; new ResizeObserver(() => { const w = Math.round(canvas.getBoundingClientRect().width); if (w !== lw) { lw = w; draw(); } }).observe(canvas); }
  if (window.matchMedia) window.matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', () => draw());
  controls(); summary(); draw();
}
