// Dark Room UI: 10x10 layout (8x8 box + 32 edge launchers). Tap an edge twice (or select + Fire) to fire a ray,
// tap a box cell to mark / unmark an atom. Arrow keys move around the grid.
export const how = 'Atoms hide in the 8×8 box. Fire a ray from an edge: an atom straight ahead absorbs it (H), an atom diagonally ahead turns it 90° away, atoms on both diagonals or beside the entry send it back (R); otherwise you see where it exits (matching numbers). Mark exactly the number of atoms shown and submit. Each ray costs 15 points.';

const $ = (t, a = {}, ...k) => { const e = document.createElement(t); for (const [x, v] of Object.entries(a)) x === 'class' ? e.className = v : x === 'text' ? e.textContent = v : e.setAttribute(x, v); k.flat().forEach(c => e.append(c)); return e; };
const CSS = `
.dr{--cell:min(44px,calc((100vw - 52px)/10));max-width:calc(var(--cell)*10 + 4px)}
.dr-grid{display:grid;grid-template-columns:repeat(10,var(--cell));grid-template-rows:repeat(10,var(--cell));gap:0;user-select:none;-webkit-user-select:none;touch-action:manipulation}
.dr-grid button{font:inherit;width:var(--cell);height:var(--cell);padding:0;margin:0;color:var(--text);background:transparent;cursor:pointer;display:flex;align-items:center;justify-content:center;font-size:calc(var(--cell)*.42);line-height:1}
.dr-in{border:1px solid var(--rule);border-radius:0}
.dr-in.mark{font-weight:700}
.dr-edge{border:1px dashed transparent;border-radius:50%;color:var(--muted)!important}
.dr-edge.armed{border-color:var(--link);color:var(--link)!important;font-weight:700}
.dr-edge.done{color:var(--text)!important;font-weight:600}
.dr-edge.sel{background:color-mix(in srgb,var(--link) 14%,transparent)!important}
.dr-in.ok{background:color-mix(in srgb,var(--link) 18%,transparent)}
.dr-grid button:focus-visible{outline:2px solid var(--link);outline-offset:-2px;z-index:1}
.dr-stat{display:flex;gap:6px 16px;flex-wrap:wrap;font-size:16px;margin:12px 0 4px}
.dr-log{font-size:15px;color:var(--muted);min-height:1.4em}
.dr .g-btn{min-height:44px}
.dr-legend{font-size:14px;color:var(--muted);margin-top:6px}
`;

export async function mount(root, ctx) {
  const P = ctx.puzzle; const K = P.atoms; const N = P.size;
  root.append($('style', { text: CSS }));
  const st = Object.assign({ rays: [], results: {}, marks: [], done: false }, ctx.load() || {});
  const save = () => ctx.save(st);
  let armed = null, busy = false, revealData = null;

  const wrap = $('div', { class: 'dr' });
  const stat = $('div', { class: 'dr-stat' });
  const raysT = $('span'), marksT = $('span');
  stat.append(raysT, marksT);
  const grid = $('div', { class: 'dr-grid', role: 'grid', 'aria-label': `Dark room: 8 by 8 box with ${K} hidden atoms and 32 edge launchers` });
  const log = $('p', { class: 'dr-log', 'aria-live': 'polite' });
  const fireBtn = $('button', { class: 'g-btn', type: 'button', text: 'Fire ray', disabled: '' });
  const submitBtn = $('button', { class: 'g-btn primary', type: 'button', text: 'Submit' });
  const legend = $('p', { class: 'dr-legend', text: '● = your atom mark · H = absorbed · R = reflected · numbers pair entry and exit. Tap an edge arrow twice to fire.' });
  wrap.append(stat, grid, log, $('div', { class: 'g-row' }, fireBtn, submitBtn), legend);
  root.append(wrap);

  // Edge numbering matches logic.js: 0-7 top, 8-15 right, 16-23 bottom, 24-31 left.
  const sideName = ['top', 'right', 'bottom', 'left'];
  const arrow = ['↓', '←', '↑', '→'];
  const edgeName = e => `${sideName[Math.floor(e / N)]} ${Math.floor(e / N) % 2 ? 'row' : 'column'} ${e % N + 1}`;
  const posOf = []; // [row][col] -> button
  const edgeBtn = [], cellBtn = [];
  for (let gr = 0; gr < N + 2; gr++) {
    posOf.push([]);
    for (let gc = 0; gc < N + 2; gc++) {
      const corner = (gr === 0 || gr === N + 1) && (gc === 0 || gc === N + 1);
      if (corner) { const s = $('span', { 'aria-hidden': 'true' }); grid.append(s); posOf[gr].push(null); continue; }
      let b;
      if (gr === 0 || gr === N + 1 || gc === 0 || gc === N + 1) {
        const e = gr === 0 ? gc - 1 : gc === N + 1 ? N + gr - 1 : gr === N + 1 ? 2 * N + gc - 1 : 3 * N + gr - 1;
        b = $('button', { type: 'button', class: 'dr-edge', tabindex: '-1' });
        b.dataset.edge = e; edgeBtn[e] = b;
        b.addEventListener('click', () => onEdge(e));
      } else {
        const i = (gr - 1) * N + (gc - 1);
        b = $('button', { type: 'button', class: 'dr-in', tabindex: '-1' });
        b.dataset.cell = i; cellBtn[i] = b;
        b.addEventListener('click', () => onCell(i));
      }
      b.dataset.r = gr; b.dataset.c = gc;
      b.addEventListener('focus', () => { for (const x of grid.querySelectorAll('button')) x.tabIndex = -1; b.tabIndex = 0; });
      posOf[gr].push(b); grid.append(b);
    }
  }
  posOf[1][1].tabIndex = 0;
  grid.addEventListener('keydown', ev => {
    const t = ev.target; if (!t.dataset || t.dataset.r === undefined) return;
    const d = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[ev.key];
    if (!d) return;
    ev.preventDefault();
    let r = +t.dataset.r, c = +t.dataset.c;
    for (let s = 0; s < 3; s++) {
      r += d[0]; c += d[1];
      if (r < 0 || c < 0 || r > N + 1 || c > N + 1) return;
      if (posOf[r][c]) { posOf[r][c].focus(); return; }
    }
  });

  function labels() {
    const pair = {}; let n = 0;
    for (const e of st.rays) { const v = st.results[e]; if (typeof v === 'number' && pair[e] === undefined) { n++; pair[e] = n; pair[v] = n; } }
    return pair;
  }
  function describe(e) {
    const v = st.results[e];
    if (v === 'H') return `${edgeName(e)}: absorbed (hit)`;
    if (v === 'R') return `${edgeName(e)}: reflected back`;
    return `${edgeName(e)}: exits ${edgeName(v)}`;
  }
  function render() {
    const pair = labels();
    const lock = st.done || busy;
    for (let e = 0; e < 4 * N; e++) {
      const b = edgeBtn[e]; const v = st.results[e];
      const fired = st.rays.includes(e) || pair[e] !== undefined;
      let txt = arrow[Math.floor(e / N)], lab = `Fire a ray from ${edgeName(e)}`;
      if (st.rays.includes(e)) { txt = v === 'H' || v === 'R' ? v : String(pair[e]); lab = describe(e); }
      else if (pair[e] !== undefined) { txt = String(pair[e]); lab = `${edgeName(e)}: exit of ray ${pair[e]}`; }
      b.textContent = txt; b.setAttribute('aria-label', lab + (armed === e ? '. Armed: activate again to fire.' : ''));
      b.classList.toggle('done', fired); b.classList.toggle('armed', armed === e);
      b.disabled = false; b.setAttribute('aria-disabled', String(lock || fired));
    }
    const truth = revealData ? new Set(revealData.atoms) : null;
    for (let i = 0; i < N * N; i++) {
      const b = cellBtn[i]; const m = st.marks.includes(i);
      const r = Math.floor(i / N) + 1, c = i % N + 1;
      let txt = m ? '●' : '', lab = `Row ${r} column ${c}: ${m ? 'marked as atom' : 'empty'}`;
      b.classList.remove('ok');
      if (truth) {
        const a = truth.has(i);
        if (a && m) { txt = '✓'; lab = `Row ${r} column ${c}: atom, you found it`; b.classList.add('ok'); }
        else if (a) { txt = '◯'; lab = `Row ${r} column ${c}: atom you missed`; }
        else if (m) { txt = '✗'; lab = `Row ${r} column ${c}: wrong mark`; }
      }
      b.textContent = txt; b.setAttribute('aria-label', lab); b.setAttribute('aria-pressed', String(m));
      b.classList.toggle('mark', m);
    }
    raysT.textContent = `Rays fired: ${st.rays.length} (−${15 * st.rays.length})`;
    marksT.textContent = `Atoms marked: ${st.marks.length} / ${K}`;
    fireBtn.disabled = lock || armed === null;
    fireBtn.textContent = armed === null ? 'Fire ray' : `Fire from ${edgeName(armed)}`;
    submitBtn.disabled = lock || st.marks.length !== K;
    submitBtn.textContent = st.done ? 'Submitted' : st.marks.length === K ? 'Submit' : `Mark ${K - st.marks.length > 0 ? K - st.marks.length + ' more' : st.marks.length - K + ' fewer'}`;
  }

  function onEdge(e) {
    if (st.done || busy) return;
    if (st.rays.includes(e)) { log.textContent = describe(e); return; }
    if (labels()[e] !== undefined) { log.textContent = `${edgeName(e)} is already known from an earlier ray.`; return; }
    if (armed === e) { fire(); return; }
    armed = e; log.textContent = `Armed ${edgeName(e)}. Tap it again or press Fire (costs 15 points).`; render();
  }
  async function fire() {
    if (armed === null || busy || st.done) return;
    const e = armed; busy = true; render();
    try {
      const r = await ctx.act([...st.rays, e]);
      st.rays.push(e); st.results[e] = r.result; armed = null; save();
      log.textContent = describe(e);
    } catch (err) { log.textContent = 'Could not fire: ' + err.message; }
    busy = false; render();
    edgeBtn[e].focus();
  }
  function onCell(i) {
    if (st.done || busy) return;
    const k = st.marks.indexOf(i);
    if (k >= 0) st.marks.splice(k, 1);
    else if (st.marks.length >= K) { log.textContent = `You can mark only ${K} atoms. Unmark one first.`; return; }
    else st.marks.push(i);
    armed = null; save(); render();
  }
  fireBtn.addEventListener('click', fire);
  submitBtn.addEventListener('click', async () => {
    if (st.marks.length !== K || st.done) return;
    if (!confirm(`Submit your ${K} atom marks after ${st.rays.length} ray${st.rays.length === 1 ? '' : 's'}? This is your one ranked attempt.`)) return;
    busy = true; render();
    try { await ctx.submit({ rays: st.rays.slice(), atoms: st.marks.slice().sort((a, b) => a - b) }); st.done = true; save(); }
    catch { /* shell shows the error */ }
    busy = false; render();
  });
  ctx.onResult = r => {
    if (r && r.reveal && r.reveal.atoms) {
      revealData = r.reveal; st.done = true; save();
      log.textContent = 'Revealed: ✓ found, ◯ missed, ✗ wrong mark.';
    }
    render();
  };
  render();
}
