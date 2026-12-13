import { evaluate, allSources, fmtObj, travel, COS, SIN, isqrt, STEP, N, PHASES, SCALE } from './logic.js';

export const how = 'Place up to 3 wave sources in the pond and set each one\'s phase. Make the bright targets (circles, +) ripple strongly and the quiet targets (squares, −) stay still. Score = mean bright minus mean quiet amplitude, against the best known layout.';

const $ = (t, a = {}, ...k) => { const e = document.createElement(t); for (const [x, v] of Object.entries(a)) x === 'class' ? e.className = v : x === 'text' ? e.textContent = v : e.setAttribute(x, v); k.flat().forEach(c => e.append(c)); return e; };
const CSS = `
.rp-wrap{max-width:520px}
.rp-canvas{display:block;width:100%;height:auto;aspect-ratio:1/1;border:1px solid var(--rule);border-radius:10px;touch-action:none;cursor:crosshair}
.rp-wrap .g-btn{min-height:44px;min-width:44px}
.rp-src[aria-pressed="true"]{border-color:var(--text);font-weight:600}
.rp-stat{font-size:16px;margin:8px 0}
.rp-stat b{font-size:22px}
.rp-list{font-size:15px;color:var(--muted);margin:4px 0 0 1.2em}
.rp-ph{min-width:5.5em;text-align:center;display:inline-block}
`;

export async function mount(root, ctx) {
  const P = ctx.puzzle, G = P.G;
  const maxPlayer = P.maxSources - (P.fixed ? 1 : 0);
  root.append($('style', { text: CSS }));
  const saved = ctx.load();
  let srcs = (saved && Array.isArray(saved.sources)) ? saved.sources.filter(s => s && Number.isInteger(s.x)).slice(0, maxPlayer) : [];
  let sel = (saved && Number.isInteger(saved.sel)) ? saved.sel : 0;
  let locked = false, showBest = null, confirming = false;

  const wrap = $('div', { class: 'rp-wrap' });
  const canvas = $('canvas', { class: 'rp-canvas', tabindex: '0', role: 'img',
    'aria-label': 'Pond heat map. Tap a spot to put the selected source there. With the map focused: arrow keys move the selected source, Q and E change its phase, 1 to 3 pick a source, Delete removes it.' });
  const stat = $('p', { class: 'rp-stat', 'aria-live': 'polite' });
  const list = $('ul', { class: 'rp-list' });
  const srcRow = $('div', { class: 'g-row', role: 'group', 'aria-label': 'Sources' });
  const phRow = $('div', { class: 'g-row' });
  const phMinus = $('button', { class: 'g-btn', type: 'button', 'aria-label': 'Phase minus 15 degrees', text: '−15°' });
  const phPlus = $('button', { class: 'g-btn', type: 'button', 'aria-label': 'Phase plus 15 degrees', text: '+15°' });
  const phLabel = $('span', { class: 'rp-ph', 'aria-live': 'polite' });
  const rmBtn = $('button', { class: 'g-btn', type: 'button', text: 'Remove' });
  phRow.append(phMinus, phLabel, phPlus, rmBtn);
  const subRow = $('div', { class: 'g-row' });
  const subBtn = $('button', { class: 'g-btn primary', type: 'button', text: 'Submit' });
  const cancelBtn = $('button', { class: 'g-btn', type: 'button', text: 'Cancel' }); cancelBtn.hidden = true;
  const subNote = $('span', { class: 'g-note' });
  subRow.append(subBtn, cancelBtn, subNote);
  const info = $('p', { class: 'g-note', text: `Wavelength ${P.lambda} grid steps · ${P.bright.length} bright, ${P.quiet.length} quiet targets` + (P.fixed ? ' · one source (F) is fixed in place today' : '') + '.' });
  wrap.append(canvas, stat, srcRow, phRow, subRow, info, $('p', { class: 'g-note', text: 'Targets:' }), list);
  root.append(wrap);

  const css = () => { const s = getComputedStyle(document.documentElement); const g = n => s.getPropertyValue(n).trim() || '#888'; return { bg: g('--bg'), text: g('--text'), muted: g('--muted'), rule: g('--rule'), link: g('--link') }; };
  const rgb = c => { const d = document.createElement('canvas').getContext('2d'); d.fillStyle = c; const h = d.fillStyle; if (h[0] === '#') return [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); const m = h.match(/\d+/g); return m ? m.slice(0, 3).map(Number) : [128, 128, 128]; };

  // Sub-grid heat map (visual only; target numbers come from the exact scorer).
  const SUB = 4, HW = G * SUB + 1;
  const heat = document.createElement('canvas'); heat.width = HW; heat.height = HW;
  function drawHeat(list) {
    const hx = heat.getContext('2d'); const img = hx.createImageData(HW, HW);
    const C = css(), a = rgb(C.bg), b = rgb(C.link), n = list.length;
    for (let j = 0; j < HW; j++) for (let i = 0; i < HW; i++) {
      let c = 0, s = 0;
      for (const q of list) {
        const dx = i - q.x * SUB, dy = j - q.y * SUB;
        const k = (travel(dx * dx + dy * dy, P.lambda * SUB) + q.p * STEP) % N; c += COS[k]; s += SIN[k];
      }
      const t = n ? Math.min(1, isqrt(c * c + s * s) / (n * SCALE)) : 0, o = (j * HW + i) * 4;
      for (let z = 0; z < 3; z++) img.data[o + z] = Math.round(a[z] + (b[z] - a[z]) * t * 0.85);
      img.data[o + 3] = 255;
    }
    hx.putImageData(img, 0, 0);
  }

  let px = 0, pad = 0, cell = 0;
  function layout() {
    const w = Math.max(240, Math.round(canvas.getBoundingClientRect().width || 480)), dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(w * dpr); px = dpr;
    pad = w * 0.06; cell = (w - 2 * pad) / G;
  }
  const toXY = (gx, gy) => [pad + gx * cell, pad + gy * cell];

  function draw() {
    const list = showBest ? allSources(P, showBest) : allSources(P, srcs);
    drawHeat(list);
    const g = canvas.getContext('2d'), C = css();
    g.setTransform(px, 0, 0, px, 0, 0);
    const w = canvas.width / px;
    g.fillStyle = C.bg; g.fillRect(0, 0, w, w);
    g.imageSmoothingEnabled = true; g.drawImage(heat, pad, pad, w - 2 * pad, w - 2 * pad);
    g.fillStyle = C.rule; for (let y = 0; y <= G; y++) for (let x = 0; x <= G; x++) { const [a, b] = toXY(x, y); g.fillRect(a - 1, b - 1, 2, 2); }
    const r = Math.max(7, cell * 0.38);
    g.lineWidth = 2; g.font = `600 ${Math.round(r * 1.1)}px system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    P.bright.forEach(([x, y]) => { const [a, b] = toXY(x, y); g.fillStyle = C.bg; g.strokeStyle = C.text; g.beginPath(); g.arc(a, b, r, 0, 7); g.fill(); g.stroke(); g.fillStyle = C.text; g.fillText('+', a, b + 1); });
    P.quiet.forEach(([x, y]) => { const [a, b] = toXY(x, y); g.fillStyle = C.bg; g.strokeStyle = C.text; g.fillRect(a - r, b - r, 2 * r, 2 * r); g.strokeRect(a - r, b - r, 2 * r, 2 * r); g.fillStyle = C.text; g.fillText('−', a, b + 1); });
    const tri = (q, label, on, ghost) => {
      const [a, b] = toXY(q.x, q.y); const R = r * 1.25;
      g.beginPath(); g.moveTo(a, b - R); g.lineTo(a + R * 0.95, b + R * 0.7); g.lineTo(a - R * 0.95, b + R * 0.7); g.closePath();
      g.fillStyle = ghost ? C.bg : C.text; g.fill(); g.strokeStyle = on ? C.link : C.text; g.lineWidth = on ? 3 : 2; if (ghost) g.setLineDash([4, 3]); g.stroke(); g.setLineDash([]);
      g.fillStyle = ghost ? C.text : C.bg; g.fillText(label, a, b + R * 0.2);
      // phase tick
      const ang = q.p * Math.PI / 12; g.strokeStyle = C.link; g.lineWidth = 2; g.beginPath(); g.moveTo(a, b + R * 0.2); g.lineTo(a + Math.cos(ang) * R * 1.5, b + R * 0.2 - Math.sin(ang) * R * 1.5); g.stroke();
    };
    if (P.fixed) tri(P.fixed, 'F', false, false);
    (showBest || srcs).forEach((q, i) => tri(q, String(i + 1), !showBest && i === sel && !locked, !!showBest));
  }

  function summary() {
    const all = allSources(P, showBest || srcs);
    const ev = all.length ? evaluate(P, all) : null;
    const mean = a => fmtObj(a.reduce((x, y) => x + y, 0) / a.length / 1000);
    stat.replaceChildren();
    if (!ev) stat.append('Place a source: tap the pond.');
    else stat.append(showBest ? 'Best known layout · objective ' : 'Objective ', $('b', { text: fmtObj(ev.objective) }), ` (mean bright ${mean(ev.bright)} − mean quiet ${mean(ev.quiet)})`);
    const ul = [];
    const at = (x, y) => `column ${x + 1}, row ${y + 1}`;
    P.bright.forEach(([x, y], i) => ul.push($('li', { text: `Bright ${i + 1} (circle +) at ${at(x, y)}: ${ev ? fmtObj(ev.bright[i] / 1000) : '—'}` })));
    P.quiet.forEach(([x, y], i) => ul.push($('li', { text: `Quiet ${i + 1} (square −) at ${at(x, y)}: ${ev ? fmtObj(ev.quiet[i] / 1000) : '—'}` })));
    (showBest || srcs).forEach((q, i) => ul.push($('li', { text: `${showBest ? 'Best-known' : 'Your'} source ${i + 1} at ${at(q.x, q.y)}, phase ${q.p * 15}°` })));
    if (P.fixed) ul.push($('li', { text: `Fixed source F at ${at(P.fixed.x, P.fixed.y)}, phase 0°` }));
    list.replaceChildren(...ul);
  }

  function controls() {
    srcRow.replaceChildren();
    for (let i = 0; i < maxPlayer; i++) {
      const has = i < srcs.length;
      const b = $('button', { class: 'g-btn rp-src', type: 'button', 'aria-pressed': String(i === sel), text: has ? `▲ ${i + 1}` : `+ ${i + 1}`, 'aria-label': has ? `Select source ${i + 1}` : `Add source ${i + 1}` });
      b.disabled = locked || i > srcs.length;
      b.addEventListener('click', () => { sel = i; if (i === srcs.length) addAt(firstFree()); else refresh(); });
      srcRow.append(b);
    }
    const cur = srcs[sel];
    phLabel.textContent = cur ? `phase ${cur.p * 15}°` : 'no source';
    for (const b of [phMinus, phPlus, rmBtn]) b.disabled = locked || !cur;
    subBtn.disabled = locked || srcs.length < 1;
    subBtn.textContent = confirming ? 'Confirm submit' : 'Submit';
    cancelBtn.hidden = !confirming;
    subNote.textContent = confirming ? (ctx.practice ? 'Practice: scored, not ranked.' : 'One ranked attempt. Sure?') : '';
  }
  const occupied = (x, y, skip) => (P.fixed && P.fixed.x === x && P.fixed.y === y) || srcs.some((s, i) => i !== skip && s.x === x && s.y === y);
  function firstFree() { const c = Math.floor(G / 2); for (let r = 0; r <= G; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { const x = c + dx, y = c + dy; if (x >= 0 && y >= 0 && x <= G && y <= G && !occupied(x, y, -1)) return [x, y]; } return [0, 0]; }
  function addAt([x, y]) { if (srcs.length >= maxPlayer) return; srcs.push({ x, y, p: 0 }); sel = srcs.length - 1; refresh(); }
  function refresh() { confirming = false; ctx.save({ sources: srcs, sel }); controls(); summary(); draw(); }

  function placeAt(x, y) {
    if (locked) return;
    x = Math.max(0, Math.min(G, x)); y = Math.max(0, Math.min(G, y));
    const hit = srcs.findIndex(s => s.x === x && s.y === y);
    if (hit >= 0) { sel = hit; return refresh(); }
    if (P.fixed && P.fixed.x === x && P.fixed.y === y) return;
    if (sel >= srcs.length) return addAt([x, y]);
    srcs[sel] = { ...srcs[sel], x, y }; refresh();
  }
  canvas.addEventListener('pointerdown', e => {
    const r = canvas.getBoundingClientRect(); const sc = (canvas.width / px) / r.width;
    placeAt(Math.round(((e.clientX - r.left) * sc - pad) / cell), Math.round(((e.clientY - r.top) * sc - pad) / cell));
  });
  canvas.addEventListener('keydown', e => {
    if (locked) return;
    const cur = srcs[sel]; const mv = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (mv && cur) { e.preventDefault(); const x = cur.x + mv[0], y = cur.y + mv[1]; if (x >= 0 && y >= 0 && x <= G && y <= G && !occupied(x, y, sel)) { srcs[sel] = { ...cur, x, y }; refresh(); } }
    else if (mv && !cur) { e.preventDefault(); addAt(firstFree()); }
    else if ((e.key === 'q' || e.key === 'Q') && cur) { cur.p = (cur.p + PHASES - 1) % PHASES; refresh(); }
    else if ((e.key === 'e' || e.key === 'E') && cur) { cur.p = (cur.p + 1) % PHASES; refresh(); }
    else if (/^[1-3]$/.test(e.key) && +e.key <= maxPlayer) { const i = +e.key - 1; if (i < srcs.length) { sel = i; refresh(); } else if (i === srcs.length) addAt(firstFree()); }
    else if ((e.key === 'Delete' || e.key === 'Backspace') && cur) { e.preventDefault(); rmBtn.click(); }
  });
  phMinus.addEventListener('click', () => { const c = srcs[sel]; if (c) { c.p = (c.p + PHASES - 1) % PHASES; refresh(); } });
  phPlus.addEventListener('click', () => { const c = srcs[sel]; if (c) { c.p = (c.p + 1) % PHASES; refresh(); } });
  rmBtn.addEventListener('click', () => { if (!srcs[sel]) return; srcs.splice(sel, 1); sel = Math.max(0, Math.min(sel, srcs.length - 1)); refresh(); });
  cancelBtn.addEventListener('click', () => { confirming = false; controls(); });
  subBtn.addEventListener('click', async () => {
    if (!confirming) { confirming = true; controls(); return; }
    locked = true; confirming = false; controls(); draw();
    try { await ctx.submit({ sources: srcs.map(({ x, y, p }) => ({ x, y, p })) }); }
    catch { locked = false; controls(); draw(); }
  });
  ctx.onResult = r => {
    if (!r || !r.reveal || !r.reveal.sources) return;
    const b = $('button', { class: 'g-btn', type: 'button', 'aria-pressed': 'false', text: 'Show best-known layout' });
    b.addEventListener('click', () => { showBest = showBest ? null : r.reveal.sources; b.setAttribute('aria-pressed', String(!!showBest)); b.textContent = showBest ? 'Show my layout' : 'Show best-known layout'; summary(); draw(); });
    subRow.append(b);
  };
  layout();
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(() => { layout(); draw(); }).observe(canvas);
  if (window.matchMedia) window.matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', () => draw());
  if (sel > srcs.length) sel = srcs.length;
  controls(); summary(); draw();
}
