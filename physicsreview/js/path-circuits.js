// Mastery path · Circuits: concept content. See path-engine.js for the contract.
(function () {
  'use strict';
  const C = window.PR_PATH_CONCEPTS;
  const { col, clamp, rgba, eq, call, check, arrow, text, tag, roundRect, axes, plot, stage, loop } = window.PRKit;
  const q$ = (host) => (k) => host.querySelector(`[data-k="${k}"]`);
  const still = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ===================================================================== */
  /* Number helpers                                                         */
  /* ===================================================================== */
  // Plain number with n significant figures (HTML, uses <sup> for big/small).
  function fm(x, n = 3) {
    if (!isFinite(x)) return '∞';
    if (x === 0) return '0';
    const a = Math.abs(x);
    if (a >= 1e-3 && a < 1e5) return String(Number(x.toPrecision(n))).replace('-', '−');
    let e = Math.floor(Math.log10(a));
    let m = Number((x / Math.pow(10, e)).toPrecision(n));
    if (Math.abs(m) >= 10) { m = Number((m / 10).toPrecision(n)); e += 1; }
    return `${m}×10<sup>${e}</sup>`.replace('-', '−');
  }
  // Plain-text number for canvas labels.
  const tn = (x, n = 3) => (!isFinite(x) ? '∞' : String(Number(x.toPrecision(n))));
  // Four distinct numeric options, correct one first (the engine shuffles).
  function nopts(ans, wrong, unit, n = 3) {
    const u = unit ? ' ' + unit : '';
    const out = [fm(ans, n) + u];
    const extra = [ans * 2, ans / 2, ans * 4, ans / 4, ans * 3, ans / 3, ans * 10, ans / 10, ans * 1.5, ans * 5];
    for (const x of wrong.concat(extra)) {
      if (out.length >= 4) break;
      if (!isFinite(x) || x === 0) continue;
      const s = fm(x, n) + u;
      if (!out.includes(s)) out.push(s);
    }
    return out;
  }
  const sl = (k, label, min, max, step, val) =>
    `<label>${label} <input type="range" data-k="${k}" min="${min}" max="${max}" step="${step}" value="${val}"><b data-k="${k}-v"></b></label>`;

  /* ===================================================================== */
  /* SVG schematic helpers (quiz figures + static diagrams)                 */
  /* ===================================================================== */
  const T = 'var(--text)';
  const svg = (w, h, body) =>
    `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" font-family="Inter, system-ui, sans-serif" font-size="13">${body}</svg>`;
  const ln = (x1, y1, x2, y2, c = T, w = 2) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/>`;
  const pl = (pts, c = T, w = 2, extra = '') => `<polyline points="${pts.map((p) => p.map((v) => +v.toFixed(1)).join(',')).join(' ')}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round" ${extra}/>`;
  const tx = (x, y, s, o = {}) =>
    `<text x="${+x.toFixed(1)}" y="${+y.toFixed(1)}" fill="${o.c || T}" font-size="${o.s || 13}" font-weight="${o.w || 600}" text-anchor="${o.a || 'middle'}" dominant-baseline="central">${s}</text>`;
  const dot = (x, y, c = T, r = 3.5) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
  // Arrow (line + triangular head) from (x1,y1) to (x2,y2).
  function sar(x1, y1, x2, y2, c = 'var(--accent)', w = 2.5) {
    const L = Math.hypot(x2 - x1, y2 - y1) || 1, ux = (x2 - x1) / L, uy = (y2 - y1) / L, h = 8;
    const bx = x2 - ux * h, by = y2 - uy * h;
    return ln(x1, y1, bx, by, c, w) + `<polygon points="${x2},${y2} ${+(bx - uy * 4.5).toFixed(1)},${+(by + ux * 4.5).toFixed(1)} ${+(bx + uy * 4.5).toFixed(1)},${+(by - ux * 4.5).toFixed(1)}" fill="${c}"/>`;
  }
  // One circuit element between two points, with wire leads. kinds: R bat cap bulb A V sw w
  function sc(kind, x1, y1, x2, y2, o = {}) {
    const L = Math.hypot(x2 - x1, y2 - y1) || 1, ux = (x2 - x1) / L, uy = (y2 - y1) / L, nx = -uy, ny = ux;
    const cx = (x1 + x2) / 2, cy = (y1 + y2) / 2;
    const half = { R: 18, bat: 5, cap: 5, bulb: 12, A: 11, V: 11, sw: 14 }[kind] || 0;
    const P = (t, a) => [cx + ux * t + nx * a, cy + uy * t + ny * a];
    if (!half) return ln(x1, y1, x2, y2);
    let s = ln(x1, y1, ...P(-half, 0).map((v) => +v.toFixed(1))) + ln(...P(half, 0).map((v) => +v.toFixed(1)), x2, y2);
    if (kind === 'R') {
      const pts = [];
      for (let i = 0; i <= 8; i++) pts.push(P(-half + (i * 2 * half) / 8, i === 0 || i === 8 ? 0 : i % 2 ? 6 : -6));
      s += pl(pts);
    } else if (kind === 'bat') {
      const sg = o.plus === 'b' ? -1 : 1, tp = -half * sg, ts = half * sg;
      s += pl([P(tp, -13), P(tp, 13)]) + pl([P(ts, -7), P(ts, 7)], T, 4);
      if (o.signs !== false) { const p = P(tp - sg * 7, -19); s += tx(p[0], p[1], '+', { c: 'var(--pos)', s: 13, w: 700 }); }
    } else if (kind === 'cap') {
      s += pl([P(-half, -12), P(-half, 12)], T, 2.5) + pl([P(half, -12), P(half, 12)], T, 2.5);
    } else if (kind === 'bulb') {
      s += `<circle cx="${+cx.toFixed(1)}" cy="${+cy.toFixed(1)}" r="12" fill="${o.lit ? 'var(--warn)' : 'var(--surface)'}" fill-opacity="${o.lit ? 0.45 : 1}" stroke="${T}" stroke-width="2"/>`;
      s += pl([P(-12, 0), P(-5, 0), P(-3, -6), P(0, 5), P(3, -6), P(5, 0), P(12, 0)], T, 1.5);
    } else if (kind === 'A' || kind === 'V') {
      s += `<circle cx="${+cx.toFixed(1)}" cy="${+cy.toFixed(1)}" r="11" fill="var(--surface)" stroke="${T}" stroke-width="2"/>` + tx(cx, cy + 0.5, kind, { s: 12, w: 700 });
    } else if (kind === 'sw') {
      const a = P(-half, 0), b = o.open ? P(half - 3, -11) : P(half, 0);
      s += ln(a[0], a[1], b[0], b[1], T, 2.5) + dot(+a[0].toFixed(1), +a[1].toFixed(1)) + dot(+P(half, 0)[0].toFixed(1), +P(half, 0)[1].toFixed(1));
    }
    if (o.label) { const p = P(0, o.off != null ? o.off : 24); s += tx(p[0], p[1], o.label, { s: o.ls || 13, c: o.lc }); }
    return s;
  }
  // A straight side split evenly into items ([kind, opts] or null for plain wire).
  function sSide(p1, p2, items) {
    if (!items || !items.length) return ln(p1[0], p1[1], p2[0], p2[1]);
    const n = items.length;
    let s = '';
    for (let i = 0; i < n; i++) {
      const a = [p1[0] + ((p2[0] - p1[0]) * i) / n, p1[1] + ((p2[1] - p1[1]) * i) / n];
      const b = [p1[0] + ((p2[0] - p1[0]) * (i + 1)) / n, p1[1] + ((p2[1] - p1[1]) * (i + 1)) / n];
      s += items[i] ? sc(items[i][0], a[0], a[1], b[0], b[1], items[i][1] || {}) : ln(a[0], a[1], b[0], b[1]);
    }
    return s;
  }
  // Rectangular loop. Sides run top: left→right, right: top→bottom, bottom: left→right, left: top→bottom.
  const sLoop = (x0, y0, x1, y1, o) =>
    sSide([x0, y0], [x1, y0], o.top) + sSide([x1, y0], [x1, y1], o.right) + sSide([x0, y1], [x1, y1], o.bottom) + sSide([x0, y0], [x0, y1], o.left);
  // Small labeled point marker.
  const spt = (x, y, s, dx = 10, dy = -12) => dot(x, y, 'var(--accent)', 4) + tx(x + dx, y + dy, s, { c: 'var(--accent)' });

  /* ===================================================================== */
  /* Canvas helpers                                                         */
  /* ===================================================================== */
  function bg(ctx, w, h) {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = col('--surface-2');
    ctx.fillRect(0, 0, w, h);
  }
  function wire(ctx, pts, color, lw = 2.5) {
    ctx.strokeStyle = color || col('--text'); ctx.lineWidth = lw; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.stroke();
  }
  // Canvas circuit element (same kinds as sc). o: label, off, glow (0..1 bulb), plus ('a'|'b'), q (cap charge 0..1), open (switch)
  function cc(ctx, kind, x1, y1, x2, y2, o = {}) {
    const tc = col('--text');
    const L = Math.hypot(x2 - x1, y2 - y1) || 1, ux = (x2 - x1) / L, uy = (y2 - y1) / L, nx = -uy, ny = ux;
    const cx = (x1 + x2) / 2, cy = (y1 + y2) / 2;
    const half = { R: 20, bat: 6, cap: 6, bulb: 15, A: 13, V: 13, sw: 17 }[kind] || 0;
    const P = (t, a) => [cx + ux * t + nx * a, cy + uy * t + ny * a];
    if (kind === 'bulb' && o.glow > 0.01) {
      const g = clamp(o.glow, 0, 1), r = 16 + 46 * g;
      const gr = ctx.createRadialGradient(cx, cy, 4, cx, cy, r);
      gr.addColorStop(0, rgba(col('--warn'), 0.85 * g + 0.1));
      gr.addColorStop(1, rgba(col('--warn'), 0));
      ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.fill();
    }
    wire(ctx, [[x1, y1], P(-half, 0)], o.wire);
    wire(ctx, [P(half, 0), [x2, y2]], o.wire);
    ctx.strokeStyle = tc;
    if (kind === 'R') {
      ctx.lineWidth = 2; ctx.beginPath();
      for (let i = 0; i <= 10; i++) {
        const p = P(-half + (i * 2 * half) / 10, i === 0 || i === 10 ? 0 : i % 2 ? 7 : -7);
        if (i) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]);
      }
      ctx.stroke();
    } else if (kind === 'bat') {
      const sg = o.plus === 'b' ? -1 : 1, tp = -half * sg, ts = half * sg;
      wire(ctx, [P(tp, -16), P(tp, 16)], tc, 2.5);
      wire(ctx, [P(ts, -8), P(ts, 8)], tc, 5);
      const p = P(tp - sg * 9, -22);
      text(ctx, '+', p[0], p[1], { color: col('--pos'), size: 14, weight: 700 });
    } else if (kind === 'cap') {
      wire(ctx, [P(-half, -16), P(-half, 16)], tc, 3);
      wire(ctx, [P(half, -16), P(half, 16)], tc, 3);
      const q = clamp(o.q || 0, -1, 1), n = Math.round(Math.abs(q) * 5);
      for (let i = 0; i < n; i++) {
        const a = -12 + (24 * (i + 0.5)) / n;
        const pp = P(-half - 7, a), pm = P(half + 7, a);
        text(ctx, q > 0 ? '+' : '−', pp[0], pp[1], { color: col(q > 0 ? '--pos' : '--neg'), size: 11, weight: 700 });
        text(ctx, q > 0 ? '−' : '+', pm[0], pm[1], { color: col(q > 0 ? '--neg' : '--pos'), size: 11, weight: 700 });
      }
    } else if (kind === 'bulb') {
      ctx.fillStyle = o.glow > 0.01 ? rgba(col('--warn'), 0.25 + 0.6 * clamp(o.glow, 0, 1)) : col('--surface');
      ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, cy, 15, 0, 7); ctx.fill(); ctx.stroke();
      const f = [P(-15, 0), P(-6, 0), P(-4, -7), P(0, 6), P(4, -7), P(6, 0), P(15, 0)];
      wire(ctx, f, tc, 1.6);
    } else if (kind === 'A' || kind === 'V') {
      ctx.fillStyle = col('--surface'); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(cx, cy, 13, 0, 7); ctx.fill(); ctx.stroke();
      text(ctx, kind, cx, cy + 0.5, { size: 13, weight: 700 });
    } else if (kind === 'sw') {
      const a = P(-half, 0), b = o.open ? P(half - 4, -14) : P(half, 0);
      wire(ctx, [a, b], tc, 2.5);
      ctx.fillStyle = tc;
      [a, P(half, 0)].forEach((p) => { ctx.beginPath(); ctx.arc(p[0], p[1], 3.5, 0, 7); ctx.fill(); });
    }
    if (o.label) {
      const p = P(0, o.off != null ? o.off : 30);
      text(ctx, o.label, p[0], p[1], { size: o.ls || 12, weight: 600, color: o.lc });
    }
  }
  function polyLen(pts) { let L = 0; for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return L; }
  function ptAt(pts, d) {
    for (let i = 1; i < pts.length; i++) {
      const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      if (d <= l || i === pts.length - 1) { const t = l ? clamp(d / l, 0, 1) : 0; return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t]; }
      d -= l;
    }
    return pts[0];
  }
  // Dots spaced sp apart along a polyline, shifted by phase (px). skip(x,y) hides dots (e.g. in a capacitor gap).
  function dots(ctx, pts, phase, sp, color, r = 3.2, skip) {
    const L = polyLen(pts);
    ctx.fillStyle = color;
    for (let s = ((phase % sp) + sp) % sp; s < L; s += sp) {
      const [x, y] = ptAt(pts, s);
      if (skip && skip(x, y)) continue;
      ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
    }
  }
  function ground(ctx, x, y) {
    const tc = col('--text');
    wire(ctx, [[x, y], [x, y + 10]], tc, 2);
    [[11, 10], [7, 15], [3, 20]].forEach(([hw, dy]) => wire(ctx, [[x - hw, y + dy], [x + hw, y + dy]], tc, 2));
  }

  /* ===================================================================== */
  /* 15. Current                                                            */
  /* ===================================================================== */
  // simple loop figure: battery left, bulb right, points X (top) and Y (bottom)
  const figBulbXY = svg(300, 170,
    sLoop(60, 30, 240, 140, { left: [['bat', { label: 'ε', off: 26 }]], right: [['bulb', { off: -26 }]] }) +
    spt(150, 30, 'X', 0, -14) + spt(150, 140, 'Y', 0, 14));

  C['ci-current'] = {
    id: 'ci-current',
    title: 'Current: the flow of charge',
    builds: 'A battery keeps a <b>potential difference</b> between its terminals. Join the terminals with a conducting path and that ΔV pushes charge around the loop: the flow is current.',
    big: '<b>Current</b> is the rate charge passes a point: \\(I = \\Delta Q/\\Delta t\\). It needs a <b>closed loop</b>, it points the way <b>positive charge</b> would move (+ terminal → − terminal outside the battery), and it is <b>not used up</b>: the same current leaves a bulb as enters it.',
    core: ['c-current'],
    lesson: 'u2-current',
    teach(el) {
      el.innerHTML = `
<p class="lead">The battery from the last concept is a charge elevator: it lifts each coulomb up by ΔV. Give those coulombs a closed path back to the bottom and they flow around and around. Counting how fast they go by is all that "current" means.</p>
${eq('\\[ I = \\frac{\\Delta Q}{\\Delta t} \\]', 'where \\(I\\) = current in amperes (1 A = 1 C/s), \\(\\Delta Q\\) = charge passing a point, \\(\\Delta t\\) = time it takes.')}
<ul>
<li><b>Direction.</b> Conventional current points the way <em>positive</em> charge would move: out of the + terminal, through the circuit, into the − terminal. In metal wires the movers are electrons, drifting the opposite way. Both describe the same current.</li>
<li><b>Not used up.</b> A bulb converts <em>energy</em> (each coulomb gives up ΔV joules), not charge. Every coulomb that enters the bulb leaves it, so the current is the same on both sides.</li>
<li><b>Closed loop.</b> Open the circuit anywhere and the current stops <em>everywhere</em> at once, not just past the gap.</li>
</ul>
<div class="sim">
  <canvas></canvas>
  <div class="sim-controls">
    ${sl('I', 'Current', 0.5, 3, 0.5, 1.5)}
    <label><input type="checkbox" data-k="sw" checked> Switch closed</label>
    <label>Show <select data-k="who"><option value="p">conventional (+) charge</option><option value="e">electrons (−)</option></select></label>
  </div>
  <div class="sim-readout"><span>ΔQ past A = <b data-k="qa"></b></span><span>ΔQ past B = <b data-k="qb"></b></span><span>Δt = <b data-k="t"></b></span><span>I = ΔQ/Δt = <b data-k="i"></b></span></div>
  <div class="sim-caption">Each dot stands for 1 C. Counters A (before the bulb) and B (after it) always agree: no charge is used up. The graph of charge counted versus time is a straight line whose slope is the current. Open the switch and every dot stops at once.</div>
</div>
${call('mistake', 'Common mistake', '"The bulb uses up current, so less current comes out than goes in." Charge is conserved, so the current out equals the current in. What the bulb takes is <em>energy</em>: the charges leave it at a lower potential.')}
${check('A wire carries 2 A. How much charge passes a point in 5 s?', ['0.4 C', '2.5 C', '10 C', '7 C'], 2, '\\(\\Delta Q = I\\Delta t = 2 \\times 5 = 10\\) C.')}`;
      const k = q$(el);
      const cv = el.querySelector('canvas');
      let D = 0, t = 0, hist = [[0, 0]];
      const SP = 30;
      const st = stage(cv, 0.5, (ctx, w, h) => {
        bg(ctx, w, h);
        const on = k('sw').checked, I = on ? +k('I').value : 0, elec = k('who').value === 'e';
        const x0 = w * 0.08, x1 = w * 0.56, y0 = h * 0.2, y1 = h * 0.8, xm = (x0 + x1) / 2;
        const xsw0 = x0 + (x1 - x0) * 0.12, xsw1 = x0 + (x1 - x0) * 0.42, xB = x0 + (x1 - x0) * 0.72;
        const path = [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]];
        // dots first so components draw over them
        const ph = elec ? -D : D;
        if (on || D > 0) dots(ctx, path, ph, SP, col(elec ? '--neg' : '--pos'), 4);
        cc(ctx, 'bat', x0, y0, x0, y1, { label: 'ε', off: 30 });
        wire(ctx, [[x0, y0], [x1, y0]]);
        cc(ctx, 'bulb', x1, y0, x1, y1, { glow: on ? I / 3 : 0 });
        wire(ctx, [[x0, y1], [xsw0, y1]]);
        cc(ctx, 'sw', xsw0, y1, xsw1, y1, { open: !on });
        wire(ctx, [[xsw1, y1], [x1, y1]]);
        // counters
        const gate = (x, y, s, q) => {
          ctx.setLineDash([4, 4]); wire(ctx, [[x, y - 16], [x, y + 16]], col('--accent'), 2); ctx.setLineDash([]);
          tag(ctx, `${s}: ${q.toFixed(1)} C`, x - 34, y + (y < h / 2 ? -40 : 20), { color: col('--accent') });
        };
        const Q = D / SP;
        gate(xm, y0, 'A', Q); gate(xB, y1, 'B', Q);
        arrow(ctx, x0 + 24, y0 - 14, x0 + 60, y0 - 14, col('--pos'), 2.5);
        text(ctx, 'I', x0 + 70, y0 - 14, { color: col('--pos'), weight: 700, size: 13 });
        // Q vs t graph
        const box = { x: w * 0.66, y: h * 0.12, w: w * 0.31, h: h * 0.7 };
        const ax = axes(ctx, box, { xMax: 10, yMin: 0, yMax: 30, xLabel: 't (s)', yLabel: 'Q counted (C)' });
        ctx.strokeStyle = col('--accent'); ctx.lineWidth = 2.5; ctx.beginPath();
        hist.forEach((p, i) => (i ? ctx.lineTo(ax.X(p[0]), ax.Y(p[1])) : ctx.moveTo(ax.X(p[0]), ax.Y(p[1])))); ctx.stroke();
        text(ctx, 'slope = I', box.x + box.w / 2, box.y + box.h + 14, { color: col('--muted'), size: 11 });
      });
      function readout() {
        const Q = D / SP;
        k('qa').textContent = Q.toFixed(1) + ' C'; k('qb').textContent = Q.toFixed(1) + ' C';
        k('t').textContent = t.toFixed(1) + ' s';
        k('i').textContent = (t > 0.2 ? Q / t : (k('sw').checked ? +k('I').value : 0)).toFixed(2) + ' A';
        k('I-v').textContent = (+k('I').value).toFixed(1) + ' A';
      }
      const reset = () => { D = 0; t = 0; hist = [[0, 0]]; readout(); st.request(); };
      k('I').addEventListener('input', reset);
      k('sw').addEventListener('change', () => { readout(); st.request(); });
      k('who').addEventListener('change', () => st.request());
      let stop = () => {};
      if (still()) { D = 8 * SP; t = 8 / 1.5; hist = [[0, 0], [t, 8]]; readout(); st.request(); }
      else {
        stop = loop((dt) => {
          if (!k('sw').checked) return;
          const I = +k('I').value;
          D += I * SP * dt; t += dt;
          if (t > 10 || D / SP > 30) { D = 0; t = 0; hist = [[0, 0]]; }
          hist.push([t, D / SP]);
          readout(); st.request();
        });
      }
      readout();
      return () => { stop(); st.destroy(); };
    },
    quiz: [
      { q: 'A bulb is lit by a battery. How does the current at point X (before the bulb) compare with the current at point Y (after the bulb)?', fig: figBulbXY,
        opts: ['The current is the same at X and Y', 'The current is larger at X; the bulb uses some up', 'The current is larger at Y; the bulb speeds the charges up', 'It depends on the bulb\'s resistance'], ans: 0,
        why: 'Charge is conserved and there is only one path, so every coulomb that passes X also passes Y each second. The bulb takes energy from the charges, not the charges themselves.' },
      { q: 'What does a glowing bulb actually take from the charges flowing through it?', opts: ['Energy: each coulomb leaves at a lower potential', 'Charge: fewer coulombs leave than enter', 'Current: the current after the bulb is smaller', 'Voltage is used up, so after the bulb the charges stop'], ans: 0,
        why: 'Each coulomb gives up ΔV joules in the bulb, so it exits at lower potential. The number of coulombs per second (the current) is unchanged.' },
      (rng) => { const I = rng.pick([0.5, 1.5, 2, 2.5, 3, 4]), tt = rng.pick([4, 6, 8, 12, 20, 30]), Q = I * tt;
        return { q: `A steady current of ${I} A flows in a wire. How much charge passes a cross-section in ${tt} s?`, opts: nopts(Q, [I / tt, tt / I, I + tt], 'C'), ans: 0, why: `\\(\\Delta Q = I\\Delta t = ${I} \\times ${tt} = ${fm(Q)}\\) C.` }; },
      (rng) => { const Q = rng.pick([6, 12, 18, 24, 30, 45]), tt = rng.pick([3, 4, 5, 6, 10]), I = Q / tt;
        return { q: `${Q} C of charge passes a point in a circuit in ${tt} s. What is the current?`, opts: nopts(I, [Q * tt, tt / Q], 'A'), ans: 0, why: `\\(I = \\Delta Q/\\Delta t = ${Q}/${tt} = ${fm(I)}\\) A.` }; },
      (rng) => { const ImA = rng.pick([2, 4, 5, 8, 16, 20]), tt = rng.pick([1, 2, 5, 10]), N = (ImA * 1e-3 * tt) / 1.6e-19;
        return { q: `A wire carries ${ImA} mA for ${tt} s. How many electrons pass a point? (e = 1.6×10<sup>−19</sup> C)`, opts: nopts(N, [N / 1000, ImA * 1e-3 * tt * 1.6e-19, N * 1000], '', 2), ans: 0,
          why: `\\(\\Delta Q = I\\Delta t = ${fm(ImA * 1e-3 * tt)}\\) C, and \\(N = \\Delta Q/e = ${fm(ImA * 1e-3 * tt)}/1.6\\times10^{-19}\\). Remember mA = 10<sup>−3</sup> A.` }; },
      { q: 'In the circuit outside a battery, which way does conventional current flow, and which way do the electrons in the wires move?', opts: ['Current: + terminal → − terminal; electrons: − terminal → + terminal', 'Current: − terminal → + terminal; electrons the same way', 'Current and electrons both go + → −', 'Current: − → +; electrons: + → −'], ans: 0,
        why: 'Conventional current is the direction positive charge would move: from high potential (+) to low (−) through the external circuit. Electrons are negative, so they drift the opposite way.' },
      { q: 'Two bulbs are in a single loop with a battery and a switch. The switch is opened. What happens?', fig: svg(320, 170,
          sLoop(60, 30, 260, 140, { left: [['bat', { label: 'ε', off: 26 }]], top: [['bulb', { label: 'P', off: -24 }], ['bulb', { label: 'Q', off: -24 }]], bottom: [null, ['sw', { open: true, label: 'S', off: 22 }]] })),
        opts: ['Both bulbs go out at once', 'Only Q goes out; P is before the switch', 'Only P goes out; it is after the switch', 'Both stay lit until the charge in the wires runs out'], ans: 0,
        why: 'Current needs a complete loop. With the switch open there is no closed path, so the current is zero everywhere in the loop at the same moment.' },
      { q: 'The graph shows the total charge that has passed a point in each of two wires versus time. Which statement is correct?', fig: svg(300, 180,
          ln(50, 150, 280, 150) + ln(50, 150, 50, 20) + tx(270, 166, 't', { c: 'var(--muted)' }) + tx(30, 26, 'Q', { c: 'var(--muted)' }) +
          ln(50, 150, 230, 40, 'var(--pos)', 2.5) + tx(240, 34, '1', { c: 'var(--pos)' }) + ln(50, 150, 270, 100, 'var(--neg)', 2.5) + tx(278, 92, '2', { c: 'var(--neg)' })),
        opts: ['Wire 1 carries the larger current', 'Wire 2 carries the larger current', 'They carry equal currents', 'Neither carries a current since Q keeps changing'], ans: 0,
        why: 'Current is the rate of charge flow, \\(\\Delta Q/\\Delta t\\): the slope of a Q–t graph. Line 1 is steeper, so wire 1 has more current.' },
      { q: 'Electrons drift through a wire at only about a millimeter per second, yet a lamp lights almost instantly when the switch closes. Why?', opts: ['The field that pushes charges is set up along the whole wire almost at once, so charges everywhere start moving together', 'Electrons from the battery race to the lamp at nearly the speed of light', 'The lamp contains its own stored charge', 'Current flows only through the outer surface of the wire, which is faster'], ans: 0,
        why: 'The wire is already full of mobile charges. Closing the switch establishes the electric field throughout the circuit nearly instantly, so charges in the lamp filament start moving right away.' },
    ],
  };

  /* ===================================================================== */
  /* 16. Resistance                                                         */
  /* ===================================================================== */
  const MAT = { cu: ['Copper', 1.7e-8, '--warn'], al: ['Aluminum', 2.8e-8, '--muted'], fe: ['Iron', 1.0e-7, '--neg'], ni: ['Nichrome', 1.1e-6, '--pos'] };
  // cylinder-ish wire drawing for SVG figs
  const sWire = (x, y, L, d, label) =>
    `<rect x="${x}" y="${y - d / 2}" width="${L}" height="${d}" rx="${Math.min(d / 2, 6)}" fill="var(--warn)" fill-opacity="0.35" stroke="${T}" stroke-width="1.5"/>` + tx(x - 16, y, label, { s: 14 });

  C['ci-resistance'] = {
    id: 'ci-resistance',
    title: 'Resistance: R = ρL/A',
    builds: 'Current is charge flowing around a loop. How much current a given ΔV can drive depends on the path: <b>resistance</b> measures how hard the path makes it for charge to get through.',
    big: 'A wire\'s <b>resistance</b> is \\(R = \\rho L/A\\): <b>longer</b> wires resist more (\\(R \\propto L\\)), <b>thicker</b> wires resist less (\\(R \\propto 1/A\\)), and the <b>material</b> sets the resistivity \\(\\rho\\).',
    core: ['c-res'],
    lesson: 'u2-resistance',
    teach(el) {
      el.innerHTML = `
<p class="lead">Charges pushed through a wire keep bumping into the atoms of the metal. Resistance measures how much that path holds the current back, and it depends on just three things.</p>
${eq('\\[ R = \\frac{\\rho L}{A} \\]', 'where \\(R\\) = resistance (Ω), \\(\\rho\\) = resistivity of the material (Ω·m), \\(L\\) = length (m), \\(A\\) = cross-sectional area (m²).')}
<ul>
<li><b>Length:</b> a wire twice as long is like two wires end to end, so twice the obstacles: \\(R\\) doubles.</li>
<li><b>Area:</b> a wire with twice the cross-section is like two wires side by side, twice the lanes: \\(R\\) halves. Doubling the <em>diameter</em> quadruples the area (\\(A = \\pi r^2\\)) and cuts \\(R\\) to a quarter.</li>
<li><b>Material:</b> \\(\\rho\\) is a property of the material (and its temperature), not the shape. Copper is low; nichrome, used in heaters, is about 65 times higher.</li>
</ul>
<div class="sim">
  <canvas></canvas>
  <div class="sim-controls">
    ${sl('L', 'Length L', 0.5, 5, 0.5, 2)}
    ${sl('A', 'Area A', 0.25, 4, 0.25, 1)}
    <label>Material <select data-k="m"><option value="cu">Copper</option><option value="al">Aluminum</option><option value="fe">Iron</option><option value="ni">Nichrome</option></select></label>
  </div>
  <div class="sim-readout"><span>ρ = <b data-k="rho"></b></span><span>R = ρL/A = <b data-k="R"></b></span></div>
  <div class="sim-caption">The wire is drawn to scale for L and diameter. The bar on the right is logarithmic: each tick is 10× more resistance. Double L and R doubles; double A and R halves.</div>
</div>
${call('mistake', 'Common mistake', '"Doubling the diameter halves the resistance." Resistance depends on <em>area</em>, and area goes as diameter squared, so doubling the diameter makes \\(R\\) four times <em>smaller</em>.')}
${call('ap', 'On the AP exam', 'Expect ratio questions: "same material, twice the length and half the diameter." Write \\(R_2/R_1 = (L_2/L_1)(A_1/A_2)\\) = 2 × 4 = 8.')}`;
      const k = q$(el);
      const cv = el.querySelector('canvas');
      const st = stage(cv, 0.45, (ctx, w, h) => {
        bg(ctx, w, h);
        const L = +k('L').value, A = +k('A').value, m = MAT[k('m').value];
        const R = (m[1] * L) / (A * 1e-6);
        const x0 = w * 0.06, Lpx = (L / 5) * w * 0.62, d = 70 * Math.sqrt(A / 4), yc = h * 0.48;
        const c = col(m[2]);
        // body + end ellipses
        ctx.fillStyle = rgba(c, 0.35); ctx.strokeStyle = col('--text'); ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.rect(x0, yc - d / 2, Lpx, d); ctx.fill();
        ctx.beginPath(); ctx.moveTo(x0, yc - d / 2); ctx.lineTo(x0 + Lpx, yc - d / 2); ctx.moveTo(x0, yc + d / 2); ctx.lineTo(x0 + Lpx, yc + d / 2); ctx.stroke();
        ctx.fillStyle = rgba(c, 0.6);
        ctx.beginPath(); ctx.ellipse(x0 + Lpx, yc, d * 0.18, d / 2, 0, 0, 7); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.ellipse(x0, yc, d * 0.18, d / 2, 0, Math.PI / 2, Math.PI * 1.5); ctx.stroke();
        // atoms (obstacles) inside: count grows with L and A
        ctx.fillStyle = rgba(col('--text'), 0.35);
        const nx = Math.max(2, Math.round(Lpx / 16)), ny = Math.max(1, Math.round(d / 14));
        for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
          ctx.beginPath(); ctx.arc(x0 + 8 + ((i + 0.5) * (Lpx - 12)) / nx, yc - d / 2 + ((j + 0.5) * d) / ny, 2, 0, 7); ctx.fill();
        }
        // dimension marks
        const ym = yc + d / 2 + 22;
        arrow(ctx, x0 + Lpx / 2, ym, x0, ym, col('--muted'), 1.5, 7); arrow(ctx, x0 + Lpx / 2, ym, x0 + Lpx, ym, col('--muted'), 1.5, 7);
        text(ctx, `L = ${L} m`, x0 + Lpx / 2, ym + 14, { color: col('--muted'), size: 12 });
        text(ctx, `A = ${A} mm²`, x0 + Lpx + d * 0.18 + 8, yc - d / 2 - 12, { color: col('--muted'), size: 12, align: 'left' });
        text(ctx, m[0], x0 + 4, yc - d / 2 - 12, { size: 12, align: 'left', weight: 700, color: c });
        // log bar 1e-3 .. 1e2
        const bx = w * 0.84, by0 = h * 0.1, by1 = h * 0.86, bw = 26;
        ctx.strokeStyle = col('--border'); ctx.lineWidth = 1; ctx.strokeRect(bx, by0, bw, by1 - by0);
        const f = clamp((Math.log10(R) + 3) / 5, 0, 1), yb = by1 - f * (by1 - by0);
        ctx.fillStyle = col('--accent'); ctx.fillRect(bx, yb, bw, by1 - yb);
        for (let e = -3; e <= 2; e++) {
          const y = by1 - ((e + 3) / 5) * (by1 - by0);
          wire(ctx, [[bx - 4, y], [bx, y]], col('--muted'), 1);
          text(ctx, e === 0 ? '1 Ω' : `10${['⁻³', '⁻²', '⁻¹', '', '¹', '²'][e + 3]}`, bx - 7, y, { align: 'right', size: 10, color: col('--muted') });
        }
        text(ctx, 'R', bx + bw / 2, by0 - 10, { weight: 700, size: 12 });
        text(ctx, `${tn(R)} Ω`, bx + bw / 2, by1 + 14, { weight: 700, size: 12, color: col('--accent') });
      });
      function sync() {
        const L = +k('L').value, A = +k('A').value, m = MAT[k('m').value];
        const R = (m[1] * L) / (A * 1e-6);
        k('L-v').textContent = L + ' m'; k('A-v').textContent = A + ' mm²';
        k('rho').innerHTML = fm(m[1], 2) + ' Ω·m'; k('R').innerHTML = fm(R) + ' Ω';
        st.request();
      }
      ['L', 'A', 'm'].forEach((x) => k(x).addEventListener('input', sync));
      sync();
      return () => st.destroy();
    },
    quiz: [
      { q: 'A copper wire has resistance R. It is replaced by a copper wire of the same length but <b>twice the diameter</b>. The new resistance is:', fig: svg(300, 130, sWire(40, 40, 220, 10, '1') + sWire(40, 95, 220, 20, '2')),
        opts: ['R/4', 'R/2', '2R', '4R'], ans: 0, why: 'Doubling the diameter multiplies the area by 4 (\\(A = \\pi d^2/4\\)). Since \\(R \\propto 1/A\\), the resistance becomes R/4, not R/2.' },
      { q: 'A wire is stretched uniformly to twice its original length. Its volume (and material) stays the same. By what factor does its resistance change?', opts: ['×4', '×2', '×1 (no change)', '×½'], ans: 0,
        why: 'Twice the length at constant volume means half the area. \\(R = \\rho L/A\\) gets ×2 from L and another ×2 from the halved A: ×4 total.' },
      { q: 'Three wires are made of the same metal. Rank their resistances from greatest to least.', fig: svg(320, 160,
          sWire(40, 35, 200, 10, 'X') + sWire(40, 80, 100, 10, 'Y') + sWire(40, 125, 200, 20, 'Z') + tx(300, 35, 'L, A', { s: 11, c: 'var(--muted)', a: 'end' }) + tx(300, 80, '½L, A', { s: 11, c: 'var(--muted)', a: 'end' }) + tx(300, 125, 'L, 2A', { s: 11, c: 'var(--muted)', a: 'end' })),
        opts: ['X > Y = Z', 'Z > X > Y', 'X > Z > Y', 'Y > X > Z'], ans: 0,
        why: 'With \\(R \\propto L/A\\): X has L/A, Y has ½(L/A), Z has L/(2A) = ½(L/A). So X is largest and Y and Z tie.' },
      (rng) => { const L = rng.pick([2, 5, 10, 20, 50]), Amm = rng.pick([0.5, 1, 2, 2.5]), R = (1.7e-8 * L) / (Amm * 1e-6);
        return { q: `A copper wire (ρ = 1.7×10<sup>−8</sup> Ω·m) is ${L} m long with a cross-sectional area of ${Amm} mm² (= ${fm(Amm * 1e-6)} m²). What is its resistance?`, opts: nopts(R, [R * 1e6 / 1e3, R * 1000, R / 100], 'Ω', 2), ans: 0,
          why: `\\(R = \\rho L/A = (1.7\\times10^{-8})(${L})/(${fm(Amm)}\\times10^{-6}) = ${fm(R, 2)}\\) Ω. Convert mm² to m² by multiplying by 10<sup>−6</sup>.` }; },
      (rng) => { const a = rng.pick([2, 3, 4]), b = rng.pick([2, 3]), R0 = rng.pick([6, 8, 12, 18]), R = (R0 * a) / (b * b);
        return { q: `A wire has resistance ${R0} Ω. A second wire of the same material is ${a} times as long and has ${b} times the diameter. What is its resistance?`, opts: nopts(R, [(R0 * a) / b, R0 * a * b * b, (R0 * b * b) / a], 'Ω'), ans: 0,
          why: `\\(R \\propto L/d^2\\): ${a} times the length gives ×${a}; ${b} times the diameter gives ${b * b} times the area, so ÷${b * b}. \\(${R0}\\times${a}/${b * b} = ${fm(R)}\\) Ω.` }; },
      { q: 'Resistivity ρ is best described as a property of:', opts: ['The material (and its temperature)', 'The wire\'s length and thickness', 'The battery connected to it', 'The current through the wire'], ans: 0,
        why: 'ρ depends only on what the conductor is made of and its temperature. Shape enters through L and A; R depends on all three.' },
      { q: 'Which change would <b>decrease</b> a wire\'s resistance?', opts: ['Using a wire with a larger cross-sectional area', 'Using a longer wire', 'Switching from copper to nichrome', 'Using a thinner wire of the same length'], ans: 0,
        why: 'More area means more parallel paths for charge, so R = ρL/A drops. Longer, thinner, or higher-ρ wires all raise R.' },
      { q: 'Wires of one material and one length but different cross-sectional areas are tested. Which graph shows R versus A?', fig: svg(360, 130,
          [0, 1, 2].map((i) => { const x = 20 + i * 115; return ln(x, 105, x + 95, 105) + ln(x, 105, x, 15) + tx(x + 90, 118, 'A', { s: 11, c: 'var(--muted)' }) + tx(x - 8, 20, 'R', { s: 11, c: 'var(--muted)' }) + tx(x + 50, 10, ['1', '2', '3'][i], { s: 12 }); }).join('') +
          ln(20, 100, 110, 25, 'var(--accent)', 2.5) +
          pl(Array.from({ length: 30 }, (_, j) => { const A = 0.15 + j * 0.06; return [135 + A * 50, 105 - Math.min(85, 15 / A)]; }), 'var(--accent)', 2.5) +
          ln(250, 60, 345, 60, 'var(--accent)', 2.5)),
        opts: ['Graph 2: R falls off as 1/A', 'Graph 1: R rises in proportion to A', 'Graph 3: R does not depend on A', 'None; R depends only on length'], ans: 0,
        why: '\\(R = \\rho L/A\\) is inversely proportional to A: a curve that falls steeply at small A and flattens out. A straight line through the origin is what R versus L looks like.' },
      { q: 'What are the SI units of resistivity ρ?', opts: ['Ω·m', 'Ω/m', 'Ω·m²', 'Ω'], ans: 0, why: 'Solve \\(R = \\rho L/A\\) for ρ: \\(\\rho = RA/L\\), with units Ω·m²/m = Ω·m.' },
    ],
  };

  /* ===================================================================== */
  /* 17. Ohm's law                                                          */
  /* ===================================================================== */
  // I–V graph figure helper: lines given as [slope (A per V), label, color]
  function figIV(lines, o = {}) {
    const X = (v) => 50 + v * 20, Y = (i) => 150 - i * 20; // 0..10 V, 0..6.5 A
    let s = ln(50, 150, 270, 150) + ln(50, 150, 50, 15) + tx(262, 166, o.xl || 'ΔV (V)', { s: 11, c: 'var(--muted)' }) + tx(24, 22, o.yl || 'I (A)', { s: 11, c: 'var(--muted)' });
    lines.forEach(([m, lab, c]) => {
      const vEnd = Math.min(10, 6.5 / m);
      s += ln(X(0), Y(0), X(vEnd), Y(m * vEnd), c, 2.5) + tx(X(vEnd) + 10, Y(m * vEnd) - 6, lab, { c });
    });
    return svg(300, 180, s);
  }

  C['ci-ohm'] = {
    id: 'ci-ohm',
    title: 'Ohm\'s law',
    builds: 'A potential difference pushes charge (current); resistance holds it back. Ohm\'s law puts the two together: <b>how much current a given ΔV drives through a given R</b>.',
    big: '<b>\\(\\Delta V = IR\\)</b>: the current through a resistor is proportional to the potential difference across it. On an I–ΔV graph an <b>ohmic</b> device is a straight line through the origin with slope \\(1/R\\); a <b>non-ohmic</b> device (like a bulb filament) curves because its R changes.',
    core: ['c-ohm'],
    lesson: 'u2-ohm',
    teach(el) {
      el.innerHTML = `
<p class="lead">Double the push and you double the flow. For most resistors that simple proportionality holds, and it is the single most used equation in circuits.</p>
${eq('\\[ \\Delta V = IR \\quad\\Longleftrightarrow\\quad I = \\frac{\\Delta V}{R} \\]', 'where \\(\\Delta V\\) = potential difference across the resistor (V), \\(I\\) = current through it (A), \\(R\\) = resistance (Ω). 1 Ω = 1 V/A.')}
<p>Read it as cause and effect: the battery sets ΔV, the resistor\'s geometry and material set R, and the current is the result. More ΔV, more current; more R, less current.</p>
<p><b>Graphs.</b> Plot I (vertical) against ΔV (horizontal). An <b>ohmic</b> resistor gives a straight line through the origin: R is constant, and the slope is \\(1/R\\), so a <em>steeper</em> line means a <em>smaller</em> resistance. A light bulb is <b>non-ohmic</b>: as more current heats the filament its resistance rises, so the curve bends over. Its resistance at any point is still \\(\\Delta V/I\\) at that point.</p>
<div class="sim">
  <canvas></canvas>
  <div class="sim-controls">
    ${sl('V', 'ΔV', 0, 12, 0.5, 6)}
    ${sl('R', 'R', 2, 20, 1, 4)}
    <label>Device <select data-k="d"><option value="r">Ohmic resistor</option><option value="b">Light bulb (non-ohmic)</option></select></label>
  </div>
  <div class="sim-readout"><span>I = <b data-k="I"></b></span><span>ΔV/I = <b data-k="Rn"></b></span></div>
  <div class="sim-caption">The dot is the operating point. For the resistor it slides along a straight line whose slope is 1/R. For the bulb (R listed is its hot resistance at 10 V) the curve flattens: higher ΔV heats the filament and raises its resistance.</div>
</div>
${call('mistake', 'Common mistake', '"If I raise the voltage across a resistor, its resistance goes up." For an ohmic resistor R is fixed by its material and shape; raising ΔV raises I in proportion and \\(\\Delta V/I\\) stays the same.')}
${call('ap', 'On the AP exam', 'Check which axis is which. On I versus ΔV the slope is \\(1/R\\); on ΔV versus I the slope is \\(R\\).')}`;
      const k = q$(el);
      const cv = el.querySelector('canvas');
      const cur = (V, R, bulb) => (bulb ? V / (R * (0.3 + 0.07 * V)) : V / R); // bulb: R(V) = R(0.3+0.07V), R at 10 V
      const st = stage(cv, 0.48, (ctx, w, h) => {
        bg(ctx, w, h);
        const V = +k('V').value, R = +k('R').value, bulb = k('d').value === 'b', I = cur(V, R, bulb);
        const x0 = w * 0.07, x1 = w * 0.36, y0 = h * 0.2, y1 = h * 0.82;
        cc(ctx, 'bat', x0, y0, x0, y1, { label: `${V} V`, off: 32 });
        cc(ctx, bulb ? 'bulb' : 'R', x1, y0, x1, y1, { label: bulb ? 'bulb' : `${R} Ω`, off: -34, glow: bulb ? clamp((I * V) / 40, 0, 1) : 0 });
        wire(ctx, [[x0, y0], [x1, y0]]); wire(ctx, [[x0, y1], [x1, y1]]);
        if (I > 0.005) arrow(ctx, x0 + 20, y0 - 16, x0 + 20 + clamp(I * 20, 18, 120), y0 - 16, col('--accent'), 1.5 + clamp(I, 0, 6));
        text(ctx, `I = ${tn(I)} A`, (x0 + x1) / 2, y0 - 36, { color: col('--accent'), weight: 700, size: 13 });
        const box = { x: w * 0.5, y: h * 0.08, w: w * 0.46, h: h * 0.76 };
        const ax = axes(ctx, box, { xMax: 12, yMin: 0, yMax: 6, xLabel: 'ΔV (V)', yLabel: 'I (A)' });
        for (let v = 2; v <= 12; v += 2) text(ctx, String(v), ax.X(v), box.y + box.h + 10, { size: 10, color: col('--muted') });
        for (let i = 1; i <= 6; i++) text(ctx, String(i), box.x - 8, ax.Y(i), { size: 10, color: col('--muted') });
        if (bulb) plot(ctx, ax, (v) => (v / R), 12, rgba(col('--muted'), 0.6), 1.5);
        ctx.save(); ctx.beginPath(); ctx.rect(box.x, box.y, box.w, box.h); ctx.clip();
        plot(ctx, ax, (v) => cur(v, R, bulb), 12, col('--accent'), 2.5);
        ctx.restore();
        if (I <= 6) {
          ctx.fillStyle = col('--pos'); ctx.beginPath(); ctx.arc(ax.X(V), ax.Y(I), 6, 0, 7); ctx.fill();
          ctx.setLineDash([3, 4]); wire(ctx, [[ax.X(V), ax.Y(I)], [ax.X(V), ax.Y(0)]], col('--muted'), 1); wire(ctx, [[ax.X(V), ax.Y(I)], [ax.X(0), ax.Y(I)]], col('--muted'), 1); ctx.setLineDash([]);
        }
        if (bulb) text(ctx, 'dashed: ohmic resistor of same hot R', box.x + box.w - 6, box.y + 14, { align: 'right', size: 10, color: col('--muted') });
        else text(ctx, `slope = 1/R = ${tn(1 / R)} A/V`, box.x + box.w - 6, box.y + 14, { align: 'right', size: 11, color: col('--accent') });
      });
      function sync() {
        const V = +k('V').value, R = +k('R').value, bulb = k('d').value === 'b', I = cur(V, R, bulb);
        k('V-v').textContent = V + ' V'; k('R-v').textContent = R + ' Ω';
        k('I').textContent = tn(I) + ' A'; k('Rn').textContent = V > 0 ? tn(V / I) + ' Ω' : '—';
        st.request();
      }
      ['V', 'R', 'd'].forEach((x) => k(x).addEventListener('input', sync));
      sync();
      return () => st.destroy();
    },
    quiz: [
      (rng) => { const V = rng.pick([3, 6, 9, 12, 24]), R = rng.pick([2, 3, 4, 6, 8, 12]), I = V / R;
        return { q: `A ${R} Ω resistor is connected across a ${V} V battery. What current flows through it?`, opts: nopts(I, [V * R, R / V, V + R]), ans: 0, why: `\\(I = \\Delta V/R = ${V}/${R} = ${fm(I)}\\) A.` }; },
      (rng) => { const I = rng.pick([0.25, 0.5, 1.5, 2, 3]), V = rng.pick([6, 9, 12, 18]), R = V / I;
        return { q: `A resistor carries ${I} A when ${V} V is across it. What is its resistance?`, opts: nopts(R, [V * I, I / V], 'Ω'), ans: 0, why: `\\(R = \\Delta V/I = ${V}/${I} = ${fm(R)}\\) Ω.` }; },
      { q: 'The I–ΔV graphs for two ohmic resistors are shown. Which has the larger resistance?', fig: figIV([[0.6, 'A', 'var(--pos)'], [0.25, 'B', 'var(--neg)']]),
        opts: ['B, because its line is less steep', 'A, because its line is steeper', 'They are equal; both pass through the origin', 'A, because it carries more current at every voltage so it must resist more'], ans: 0,
        why: 'On an I versus ΔV graph the slope is I/ΔV = 1/R. The shallower line (B) gets less current for the same ΔV, so it has more resistance.' },
      { q: 'A student plots ΔV (vertical axis) against I (horizontal axis) for an ohmic resistor. The slope of the line equals:', opts: ['R', '1/R', 'The power', 'The charge'], ans: 0,
        why: 'ΔV = IR, so ΔV versus I is a straight line with slope R. (Swap the axes and the slope becomes 1/R.)' },
      { q: 'The I–ΔV graph of a light bulb is shown. As ΔV increases, the bulb\'s resistance:', fig: svg(300, 180,
          ln(50, 150, 270, 150) + ln(50, 150, 50, 15) + tx(262, 166, 'ΔV', { s: 11, c: 'var(--muted)' }) + tx(30, 22, 'I', { s: 11, c: 'var(--muted)' }) +
          pl(Array.from({ length: 31 }, (_, j) => { const v = (j / 30) * 10; return [50 + v * 21, 150 - (v / (0.3 + 0.07 * v)) * 7.5]; }), 'var(--accent)', 2.5)),
        opts: ['Increases', 'Decreases', 'Stays constant', 'First decreases, then increases'], ans: 0,
        why: 'R = ΔV/I at each point. As the curve flattens, each extra volt adds less current, so ΔV/I grows: the hot filament has more resistance.' },
      { q: 'The potential difference across an ohmic resistor is doubled. What happens?', opts: ['The current doubles; R is unchanged', 'The current is unchanged; R doubles', 'The current halves', 'Both current and R double'], ans: 0,
        why: 'R depends on the resistor\'s material and shape, not on ΔV. With R fixed, \\(I = \\Delta V/R\\) doubles.' },
      { q: 'At point P on a curved (non-ohmic) I–ΔV graph, the device\'s resistance is found from:', opts: ['ΔV/I using the coordinates of P', 'The slope of the tangent line at P', '1/(slope of the tangent at P) only', 'The area under the curve up to P'], ans: 0,
        why: 'Resistance is defined as R = ΔV/I at the operating point. For a curved graph the tangent slope is not the same thing; only for a straight line through the origin do they agree.' },
      (rng) => { const R = rng.pick([2, 2.5, 4, 5]), V0 = rng.pick([4, 6, 8, 10]), I0 = V0 / R;
        return { q: 'The graph shows current versus potential difference for an ohmic resistor. What is its resistance?', fig: (function () {
          const X = (v) => 50 + v * 20, Y = (i) => 150 - i * 25;
          let s = ln(50, 150, 270, 150) + ln(50, 150, 50, 15) + tx(292, 138, 'ΔV (V)', { s: 11, c: 'var(--muted)', a: 'end' }) + tx(58, 10, 'I (A)', { s: 11, c: 'var(--muted)', a: 'start' });
          for (let v = 2; v <= 10; v += 2) s += tx(X(v), 162, String(v), { s: 10, c: 'var(--muted)', w: 500 }) + ln(X(v), 148, X(v), 152, 'var(--muted)', 1);
          for (let i = 1; i <= 5; i++) s += tx(38, Y(i), String(i), { s: 10, c: 'var(--muted)', w: 500 }) + ln(48, Y(i), 52, Y(i), 'var(--muted)', 1);
          const vE = Math.min(10, 5.2 * R);
          s += ln(X(0), Y(0), X(vE), Y(vE / R), 'var(--accent)', 2.5) + `<line x1="${X(V0)}" y1="${Y(I0)}" x2="${X(V0)}" y2="150" stroke="var(--muted)" stroke-dasharray="3 3"/><line x1="50" y1="${Y(I0)}" x2="${X(V0)}" y2="${Y(I0)}" stroke="var(--muted)" stroke-dasharray="3 3"/>` + dot(X(V0), Y(I0), 'var(--pos)', 4.5);
          return svg(300, 180, s); })(),
          opts: nopts(R, [1 / R, R * 2], 'Ω'), ans: 0, why: `Read a point: ${V0} V gives ${fm(I0)} A, so \\(R = \\Delta V/I = ${V0}/${fm(I0)} = ${fm(R)}\\) Ω. (The slope, ${fm(1 / R)} A/V, is 1/R.)` }; },
      { q: 'Two resistors have the same ΔV across them. Resistor 1 has three times the resistance of resistor 2. How do the currents compare?', opts: ['I₁ = I₂/3', 'I₁ = 3I₂', 'I₁ = I₂', 'I₁ = I₂/9'], ans: 0,
        why: 'With the same ΔV, \\(I = \\Delta V/R\\) is inversely proportional to R: three times the resistance gives one third the current.' },
    ],
  };

  /* ===================================================================== */
  /* 18. Power                                                              */
  /* ===================================================================== */
  C['ci-power'] = {
    id: 'ci-power',
    title: 'Power and brightness',
    builds: 'Ohm\'s law tells you the current a ΔV drives through R. Each coulomb of that current gives up ΔV joules (that is what potential difference means), so the <b>rate</b> energy is delivered follows directly.',
    big: '<b>Power</b> is energy per time: \\(P = I\\Delta V = I^2R = (\\Delta V)^2/R\\). A bulb\'s <b>brightness is its power</b>, and the energy used is \\(E = P\\Delta t\\).',
    core: ['c-power'],
    lesson: 'u2-power',
    teach(el) {
      el.innerHTML = `
<p class="lead">What makes one bulb brighter than another? Not "more current" by itself and not "more voltage" by itself: brightness is the rate at which the bulb turns electrical energy into light and heat.</p>
<p>Potential difference is energy per coulomb (J/C) and current is coulombs per second (C/s). Multiply them and you get joules per second:</p>
${eq('\\[ P = I\\,\\Delta V = I^2R = \\frac{(\\Delta V)^2}{R} \\]', 'where \\(P\\) = power in watts (1 W = 1 J/s). The last two forms come from substituting \\(\\Delta V = IR\\). Energy delivered: \\(E = P\\,\\Delta t\\).')}
<p>Pick the form whose other variable is held fixed. On a fixed battery (fixed ΔV), use \\((\\Delta V)^2/R\\): a <em>smaller</em> resistance draws more current and glows <em>brighter</em>. When the current is fixed (as in series, next), use \\(I^2R\\): there the larger resistance is brighter.</p>
<div class="sim">
  <canvas></canvas>
  <div class="sim-controls">
    ${sl('V', 'ΔV', 0, 12, 0.5, 9)}
    ${sl('R', 'Bulb R', 2, 24, 1, 6)}
  </div>
  <div class="sim-readout"><span>I = <b data-k="I"></b></span><span>P = IΔV = <b data-k="P1"></b></span><span>I²R = <b data-k="P2"></b></span><span>ΔV²/R = <b data-k="P3"></b></span><span>Energy in 1 min = <b data-k="E"></b></span></div>
  <div class="sim-caption">The glow tracks power. The graph is P versus R at the battery's ΔV: lowering R on a fixed battery makes the bulb brighter, because P = ΔV²/R.</div>
</div>
${call('mistake', 'Common mistake', '"\\(P = I^2R\\), so a bigger resistor on the same battery is brighter." On a fixed ΔV a bigger R draws less current, and \\(I^2\\) falls faster than R grows. Use \\((\\Delta V)^2/R\\) when ΔV is the fixed quantity.')}
${check('A bulb on a 12 V battery draws 0.5 A. How much energy does it use in 10 s?', ['60 J', '6 J', '24 J', '240 J'], 0, '\\(P = I\\Delta V = 0.5 \\times 12 = 6\\) W, and \\(E = P\\Delta t = 6 \\times 10 = 60\\) J.')}`;
      const k = q$(el);
      const cv = el.querySelector('canvas');
      const st = stage(cv, 0.46, (ctx, w, h) => {
        bg(ctx, w, h);
        const V = +k('V').value, R = +k('R').value, I = V / R, P = I * V;
        const x0 = w * 0.07, x1 = w * 0.38, y0 = h * 0.2, y1 = h * 0.82;
        cc(ctx, 'bat', x0, y0, x0, y1, { label: `${V} V`, off: 32 });
        wire(ctx, [[x0, y0], [x1, y0]]); wire(ctx, [[x0, y1], [x1, y1]]);
        cc(ctx, 'bulb', x1, y0, x1, y1, { glow: Math.sqrt(P / 72), label: `${R} Ω`, off: -34 });
        text(ctx, `P = ${tn(P)} W`, (x0 + x1) / 2, h * 0.5, { weight: 700, size: 15, color: col('--warn') });
        const box = { x: w * 0.54, y: h * 0.1, w: w * 0.42, h: h * 0.72 };
        const ax = axes(ctx, box, { xMax: 24, yMin: 0, yMax: 72, xLabel: 'R (Ω)', yLabel: 'P (W)' });
        for (let r = 4; r <= 24; r += 4) text(ctx, String(r), ax.X(r), box.y + box.h + 10, { size: 10, color: col('--muted') });
        ctx.save(); ctx.beginPath(); ctx.rect(box.x, box.y, box.w, box.h); ctx.clip();
        ctx.strokeStyle = col('--accent'); ctx.lineWidth = 2.5; ctx.beginPath();
        for (let r = 1; r <= 24; r += 0.25) { const p = (V * V) / r; if (r === 1) ctx.moveTo(ax.X(r), ax.Y(p)); else ctx.lineTo(ax.X(r), ax.Y(p)); }
        ctx.stroke(); ctx.restore();
        if (P <= 72) { ctx.fillStyle = col('--pos'); ctx.beginPath(); ctx.arc(ax.X(R), ax.Y(P), 6, 0, 7); ctx.fill(); }
        text(ctx, `P = ΔV²/R at ${V} V`, box.x + box.w - 6, box.y + 14, { align: 'right', size: 11, color: col('--accent') });
      });
      function sync() {
        const V = +k('V').value, R = +k('R').value, I = V / R, P = I * V;
        k('V-v').textContent = V + ' V'; k('R-v').textContent = R + ' Ω';
        k('I').textContent = tn(I) + ' A';
        k('P1').textContent = tn(P) + ' W'; k('P2').textContent = tn(I * I * R) + ' W'; k('P3').textContent = tn((V * V) / R) + ' W';
        k('E').textContent = tn(P * 60) + ' J';
        st.request();
      }
      ['V', 'R'].forEach((x) => k(x).addEventListener('input', sync));
      sync();
      return () => st.destroy();
    },
    quiz: [
      (rng) => { const I = rng.pick([0.5, 1.5, 2, 3, 4]), V = rng.pick([6, 9, 12, 24]), P = I * V;
        return { q: `A device draws ${I} A from a ${V} V source. What power does it use?`, opts: nopts(P, [V / I, I / V, I * I * V], 'W'), ans: 0, why: `\\(P = I\\Delta V = ${I}\\times${V} = ${fm(P)}\\) W.` }; },
      (rng) => { const V = rng.pick([6, 9, 12, 18]), R = rng.pick([2, 3, 4, 6, 9]), P = (V * V) / R;
        return { q: `A ${R} Ω resistor is connected across ${V} V. At what rate does it dissipate energy?`, opts: nopts(P, [V / R, V * R, (V * V) / (R * R)], 'W'), ans: 0, why: `With ΔV known, \\(P = (\\Delta V)^2/R = ${V * V}/${R} = ${fm(P)}\\) W.` }; },
      { q: 'A resistor connected to a fixed battery dissipates power P. It is replaced with one of twice the resistance. The new power is:', opts: ['P/2', '2P', '4P', 'P/4'], ans: 0,
        why: 'ΔV is fixed by the battery, so use \\(P = (\\Delta V)^2/R\\): doubling R halves P. (I²R would mislead you because I also changes.)' },
      { q: 'The current through a resistor is tripled (its resistance stays the same). Its power becomes:', opts: ['9 times as large', '3 times as large', 'The same', '1/3 as large'], ans: 0,
        why: '\\(P = I^2R\\) with R fixed, so tripling I multiplies P by 3² = 9.' },
      { q: 'What determines how bright an incandescent bulb is?', opts: ['The power it dissipates', 'The current through it alone', 'The voltage of the battery alone', 'The resistance of the bulb alone'], ans: 0,
        why: 'Brightness is the rate the bulb converts energy to light and heat: its power, \\(P = I\\Delta V\\). Current or voltage alone does not decide it unless the other is the same.' },
      { q: 'A 60 W bulb and a 100 W bulb are both designed for 120 V. Which has the greater resistance?', opts: ['The 60 W bulb', 'The 100 W bulb', 'They have the same resistance', 'It cannot be determined'], ans: 0,
        why: 'At the same ΔV, \\(R = (\\Delta V)^2/P\\), so the lower-power bulb has the larger resistance (240 Ω versus 144 Ω).' },
      (rng) => { const P = rng.pick([40, 60, 100, 150, 1500]), hrs = rng.pick([2, 3, 5, 8]), kWh = (P * hrs) / 1000;
        return { q: `A ${P} W appliance runs for ${hrs} hours. How much energy does it use?`, opts: nopts(kWh, [P * hrs, kWh * 3.6, P / hrs], 'kWh'), ans: 0,
          why: `\\(E = P\\Delta t = ${fm(P / 1000)}\\text{ kW}\\times ${hrs}\\text{ h} = ${fm(kWh)}\\) kWh (that is ${fm(P * hrs * 3600, 3)} J).` }; },
      { q: 'A 9 V battery drives 2 A through a bulb. How much energy does each coulomb give to the bulb?', fig: svg(280, 160,
          sLoop(60, 30, 220, 130, { left: [['bat', { label: '9 V', off: 30 }]], right: [['bulb', { lit: true }]] }) + sar(110, 18, 160, 18) + tx(135, 8, '2 A', { c: 'var(--accent)' })),
        opts: ['9 J', '18 J', '4.5 J', '2 J'], ans: 0,
        why: 'ΔV is energy per charge: each coulomb falling through 9 V gives up 9 J. With 2 C passing each second, the power is 18 W, but per coulomb it is 9 J.' },
      { q: 'Which graph shows the power dissipated in a fixed resistor R versus the current I through it?', fig: svg(360, 130,
          [0, 1, 2].map((i) => { const x = 20 + i * 115; return ln(x, 105, x + 95, 105) + ln(x, 105, x, 15) + tx(x + 90, 118, 'I', { s: 11, c: 'var(--muted)' }) + tx(x - 8, 20, 'P', { s: 11, c: 'var(--muted)' }) + tx(x + 50, 10, ['1', '2', '3'][i], { s: 12 }); }).join('') +
          ln(20, 105, 110, 25, 'var(--accent)', 2.5) +
          pl(Array.from({ length: 21 }, (_, j) => [135 + j * 4.5, 105 - 85 * (j / 20) ** 2]), 'var(--accent)', 2.5) +
          pl(Array.from({ length: 21 }, (_, j) => [250 + j * 4.5, 105 - 85 * Math.sqrt(j / 20)]), 'var(--accent)', 2.5)),
        opts: ['Graph 2: P grows as I²', 'Graph 1: P is proportional to I', 'Graph 3: P levels off', 'All three, depending on the battery'], ans: 0,
        why: 'With R fixed, \\(P = I^2R\\): a parabola opening upward. Doubling I quadruples P.' },
    ],
  };

  /* ===================================================================== */
  /* 19. Series                                                             */
  /* ===================================================================== */
  C['ci-series'] = {
    id: 'ci-series',
    title: 'Series circuits',
    builds: 'Ohm\'s law and P = I²R describe one resistor. Put several in <b>one single loop</b> and the same current must pass through each, so each one\'s ΔV = IR and brightness = I²R follow directly.',
    big: 'In <b>series</b> there is one path: every element carries the <b>same current</b>, the potential drops <b>add up</b> to the battery\'s ε, and \\(R_{eq} = R_1 + R_2 + \\dots\\). Adding a bulb in series <b>raises</b> R<sub>eq</sub>, lowers the current, and <b>dims every bulb</b>.',
    core: ['c-series'],
    lesson: 'u2-series',
    teach(el) {
      el.innerHTML = `
<p class="lead">String bulbs one after another and there is only one road around the loop. That one fact decides everything about a series circuit.</p>
<ul>
<li><b>Same current everywhere.</b> Charge can't pile up or leak out (the "current is not used up" idea), so every element carries the same I.</li>
<li><b>Drops add up.</b> Each coulomb gets ε joules from the battery and gives it all away along the loop: \\(\\varepsilon = \\Delta V_1 + \\Delta V_2 + \\Delta V_3\\), with \\(\\Delta V_i = IR_i\\). The biggest resistor gets the biggest share.</li>
<li><b>Resistances add.</b> Dividing the sum of drops by I:</li>
</ul>
${eq('\\[ R_{eq} = R_1 + R_2 + R_3 \\qquad I = \\frac{\\varepsilon}{R_{eq}} \\]', 'R<sub>eq</sub> is always larger than any single resistor in the string.')}
<div class="sim">
  <canvas></canvas>
  <div class="sim-controls">
    ${sl('E', 'ε', 0, 12, 1, 12)}
    ${sl('R1', 'R₁', 1, 12, 1, 2)}
    ${sl('R2', 'R₂', 1, 12, 1, 4)}
    ${sl('R3', 'R₃', 1, 12, 1, 6)}
    <label><input type="checkbox" data-k="on3" checked> Bulb 3 in the loop</label>
  </div>
  <div class="sim-readout"><span>R<sub>eq</sub> = <b data-k="Req"></b></span><span>I = <b data-k="I"></b></span><span>ΔV₁ + ΔV₂ + ΔV₃ = <b data-k="sum"></b></span></div>
  <div class="sim-caption">The dots move at the same speed through every bulb: one current. The bar on the right splits the battery's ε into the drops across each bulb. Take bulb 3 out (replaced by a wire) and watch bulbs 1 and 2 get brighter: less total resistance, more current.</div>
</div>
${call('mistake', 'Common mistake', '"The first bulb after the battery is brightest because it gets the current first." The current is the same through every element in series. Identical bulbs in series are equally bright; with different bulbs the one with larger R is brighter (\\(P = I^2R\\)).')}
${check('Two identical bulbs are in series with a battery. A third identical bulb is added in series. The first two bulbs:', ['Get dimmer', 'Stay the same', 'Get brighter', 'Go out'], 0, 'R<sub>eq</sub> goes from 2R to 3R, so the current drops to 2/3 of its value and each bulb\'s \\(I^2R\\) falls.')}`;
      const k = q$(el);
      const cv = el.querySelector('canvas');
      let D = 0;
      const vals = () => { const E = +k('E').value, R = [+k('R1').value, +k('R2').value, k('on3').checked ? +k('R3').value : 0]; const Req = R[0] + R[1] + R[2]; return { E, R, Req, I: E / Req }; };
      const st = stage(cv, 0.5, (ctx, w, h) => {
        bg(ctx, w, h);
        const { E, R, Req, I } = vals();
        const x0 = w * 0.08, x1 = w * 0.6, y0 = h * 0.22, y1 = h * 0.82, xm = (x0 + x1) / 2;
        const path = [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]];
        dots(ctx, path, D, 26, col('--pos'), 3.2);
        const cols = ['--pos', '--accent', '--good'];
        cc(ctx, 'bat', x0, y0, x0, y1, { label: `ε = ${E} V`, off: 34 });
        cc(ctx, 'bulb', x0, y0, xm, y0, { glow: (I * I * R[0]) / 20, label: `R₁ ${R[0]} Ω · ΔV ${tn(I * R[0])} V`, off: -32, lc: col(cols[0]) });
        cc(ctx, 'bulb', xm, y0, x1, y0, { glow: (I * I * R[1]) / 20, label: `R₂ ${R[1]} Ω · ΔV ${tn(I * R[1])} V`, off: -32, lc: col(cols[1]) });
        if (R[2]) cc(ctx, 'bulb', x1, y0, x1, y1, { glow: (I * I * R[2]) / 20, label: `R₃ · ${tn(I * R[2])} V`, off: -52, lc: col(cols[2]), ls: 11 });
        else wire(ctx, [[x1, y0], [x1, y1]]);
        wire(ctx, [[x0, y1], [x1, y1]]);
        text(ctx, `I = ${tn(I)} A (same everywhere)`, (x0 + x1) / 2, y1 + 22, { color: col('--pos'), weight: 700, size: 12 });
        // stacked drop bar
        const bx = w * 0.8, bw = 34, by1 = h * 0.86, sc = (h * 0.7) / 12;
        text(ctx, 'ε', bx - 18, by1 - E * sc, { weight: 700 });
        wire(ctx, [[bx - 8, by1 - E * sc], [bx + bw + 8, by1 - E * sc]], col('--muted'), 1);
        let yy = by1;
        R.forEach((r, i) => { if (!r) return; const hgt = I * r * sc; ctx.fillStyle = rgba(col(cols[i]), 0.75); ctx.fillRect(bx, yy - hgt, bw, hgt); if (hgt > 14) text(ctx, `ΔV${'₁₂₃'[i]}`, bx + bw / 2, yy - hgt / 2, { size: 11, weight: 700, color: col('--surface') }); yy -= hgt; });
        ctx.strokeStyle = col('--border'); ctx.strokeRect(bx, by1 - 12 * sc, bw, 12 * sc);
        text(ctx, 'drops add to ε', bx + bw / 2, by1 + 12, { size: 11, color: col('--muted') });
      });
      function sync() {
        const { E, R, Req, I } = vals();
        k('E-v').textContent = E + ' V'; ['R1', 'R2', 'R3'].forEach((x) => (k(x + '-v').textContent = k(x).value + ' Ω'));
        k('Req').textContent = Req + ' Ω'; k('I').textContent = tn(I) + ' A';
        k('sum').textContent = R.filter((r) => r).map((r) => tn(I * r)).join(' + ') + ' = ' + tn(I * Req) + ' V';
        st.request();
      }
      ['E', 'R1', 'R2', 'R3', 'on3'].forEach((x) => k(x).addEventListener('input', sync));
      sync();
      const stop = still() ? () => {} : loop((dt) => { D += vals().I * 40 * dt; st.request(); });
      return () => { stop(); st.destroy(); };
    },
    quiz: [
      (rng) => { const R = [rng.pick([1, 2, 3]), rng.pick([4, 5, 6]), rng.pick([2, 3, 4, 6])], E = rng.pick([6, 12, 18, 24]), Req = R[0] + R[1] + R[2], I = E / Req;
        return { q: `In the circuit shown, what is the current through the ${R[1]} Ω resistor?`, fig: svg(320, 170, sLoop(60, 40, 280, 140, { left: [['bat', { label: `${E} V`, off: 30 }]], top: [['R', { label: `${R[0]} Ω`, off: -20 }], ['R', { label: `${R[1]} Ω`, off: -20 }]], right: [['R', { label: `${R[2]} Ω`, off: -30 }]] })),
          opts: nopts(I, [E / R[1], E / R[0], E / (R[0] + R[1])], 'A'), ans: 0, why: `Series: \\(R_{eq} = ${R.join(' + ')} = ${Req}\\) Ω and one current flows through all of them: \\(I = ${E}/${Req} = ${fm(I)}\\) A.` }; },
      (rng) => { const R1 = rng.pick([2, 3, 4]), R2 = rng.pick([6, 8, 10, 12]), E = rng.pick([6, 9, 12, 24]), V2 = (E * R2) / (R1 + R2);
        return { q: `A ${R1} Ω resistor and a ${R2} Ω resistor are in series with a ${E} V battery. What is the potential difference across the ${R2} Ω resistor?`, opts: nopts(V2, [E - V2, E, E / 2], 'V'), ans: 0,
          why: `\\(I = ${E}/(${R1}+${R2}) = ${fm(E / (R1 + R2))}\\) A, so \\(\\Delta V = IR = ${fm(E / (R1 + R2))}\\times${R2} = ${fm(V2)}\\) V. The larger resistor takes the larger share of ε.` }; },
      { q: 'Two identical bulbs are in series with a battery. A third identical bulb is added in series. What happens to the brightness of the original bulbs and to the current from the battery?', opts: ['Both decrease', 'Brightness stays the same; current decreases', 'Both increase', 'Brightness decreases; current stays the same'], ans: 0,
        why: 'R<sub>eq</sub> rises from 2R to 3R, so I = ε/R<sub>eq</sub> falls. Each bulb also gets only ε/3 instead of ε/2, so each is dimmer.' },
      { q: 'Three bulbs are in series. Bulb 2 burns out (its filament breaks). What happens?', fig: svg(320, 160, sLoop(60, 40, 280, 130, { left: [['bat', { label: 'ε', off: 26 }]], top: [['bulb', { label: '1', off: -24 }], ['bulb', { label: '2', off: -24 }], ['bulb', { label: '3', off: -24 }]] })),
        opts: ['All three bulbs go out', 'Only bulb 2 goes out; 1 and 3 get brighter', 'Bulb 3 goes out; bulb 1 stays lit', 'Bulbs 1 and 3 stay lit at the same brightness'], ans: 0,
        why: 'A broken filament opens the only path. With no closed loop the current is zero everywhere, so every bulb goes dark.' },
      { q: 'Two identical bulbs are in series with a battery. How do their brightnesses compare?', opts: ['They are equally bright', 'The one nearer the + terminal is brighter', 'The one nearer the − terminal is brighter', 'The first is brighter because it uses some current'], ans: 0,
        why: 'Same current through both and same R, so the same power \\(I^2R\\). Current is not used up by the first bulb.' },
      { q: 'A 2 Ω bulb and a 6 Ω bulb are in series with a battery. Which is brighter?', fig: svg(300, 150, sLoop(60, 40, 240, 120, { left: [['bat', { label: 'ε', off: 26 }]], top: [['bulb', { label: '2 Ω', off: -24 }], ['bulb', { label: '6 Ω', off: -24 }]] })),
        opts: ['The 6 Ω bulb', 'The 2 Ω bulb', 'They are equally bright', 'It depends on the battery voltage'], ans: 0,
        why: 'In series the current is shared, so compare \\(P = I^2R\\): the 6 Ω bulb dissipates three times the power. (On its own across the battery, the 2 Ω bulb would be brighter; in series the logic flips.)' },
      { q: 'In a series circuit of bulbs A and B, a wire is connected directly across bulb B (shorting it). What happens to bulb A?', opts: ['A gets brighter', 'A gets dimmer', 'A stays the same', 'A goes out'], ans: 0,
        why: 'The wire bypasses B (B goes out), so R<sub>eq</sub> drops from R<sub>A</sub> + R<sub>B</sub> to R<sub>A</sub>. More current flows and all of ε is now across A.' },
      { q: 'The equivalent resistance of several resistors in series is:', opts: ['Greater than the largest individual resistance', 'Less than the smallest individual resistance', 'Equal to the average of the resistances', 'Between the smallest and the largest'], ans: 0,
        why: 'R<sub>eq</sub> = R₁ + R₂ + … and every R is positive, so the sum exceeds any single term.' },
      { q: 'In a series circuit, which quantity is the same for every resistor?', opts: ['The current', 'The potential difference', 'The power', 'All three'], ans: 0,
        why: 'One path means one current. The drops ΔV = IR and powers I²R differ unless the resistors are identical.' },
    ],
  };

  /* ===================================================================== */
  /* 20. Parallel and combinations                                          */
  /* ===================================================================== */
  const figABC = (o = {}) => svg(320, 180,
    ln(40, 30, 40, 150) + sc('bat', 40, 30, 40, 150, { label: 'ε', off: 26 }) + sc('bulb', 40, 30, 200, 30, { label: 'A', off: -24 }) + ln(200, 30, 270, 30) +
    sc('bulb', 200, 30, 200, 150, { label: 'B', off: 24 }) + (o.noC ? `<circle cx="270" cy="90" r="12" fill="none" stroke="var(--muted)" stroke-dasharray="3 3"/>` + ln(270, 30, 270, 78) + ln(270, 102, 270, 150) + tx(270, 168, 'C removed', { s: 11, c: 'var(--muted)' }) : sc('bulb', 270, 30, 270, 150, { label: 'C', off: -24 })) + ln(40, 150, 270, 150));

  C['ci-parallel'] = {
    id: 'ci-parallel',
    title: 'Parallel circuits and combinations',
    builds: 'Series puts resistors on one path and shares the current. <b>Parallel</b> gives the current several paths between the same two points, so now the <b>potential difference</b> is what is shared.',
    big: 'In <b>parallel</b> every branch has the <b>same ΔV</b>, the branch currents <b>add</b>, and \\(1/R_{eq} = 1/R_1 + 1/R_2 + \\dots\\). Adding a branch <b>lowers</b> R<sub>eq</sub> and <b>raises</b> the total current, while (with an ideal battery) the other branches are unchanged. Reduce combinations step by step.',
    core: ['c-parallel'],
    lesson: 'u2-parallel',
    teach(el) {
      el.innerHTML = `
<p class="lead">Wire bulbs side by side, each bridging the same two rails, and each bulb gets the full battery across it. That is why your home is wired in parallel.</p>
<ul>
<li><b>Same ΔV.</b> Both ends of every branch connect to the same two rails, so the potential difference across each branch is the same (here, ε).</li>
<li><b>Currents add.</b> Each branch draws \\(I_i = \\Delta V/R_i\\) on its own; the battery supplies the total.</li>
<li><b>More branches, less resistance.</b> Each new branch is another lane for charge, so the total current rises and R<sub>eq</sub> falls below the smallest branch.</li>
</ul>
${eq('\\[ \\frac{1}{R_{eq}} = \\frac{1}{R_1} + \\frac{1}{R_2} + \\dots \\qquad \\text{two resistors: } R_{eq} = \\frac{R_1R_2}{R_1+R_2} \\]', 'N identical resistors R in parallel: \\(R_{eq} = R/N\\).')}
<div class="sim">
  <canvas></canvas>
  <div class="sim-controls">
    <button class="btn small" data-k="add">Add branch</button><button class="btn small" data-k="rem">Remove branch</button>
    ${sl('E', 'ε', 1, 12, 1, 12)}
    ${sl('R', 'Each bulb', 2, 24, 1, 12)}
  </div>
  <div class="sim-readout"><span>Branches = <b data-k="N"></b></span><span>Each branch: <b data-k="Ib"></b></span><span>R<sub>eq</sub> = <b data-k="Req"></b></span><span>Battery current = <b data-k="It"></b></span></div>
  <div class="sim-caption">Arrow thickness shows current. Every bulb has the full ε across it, so adding a branch does not dim the others; it just draws more total current from the battery (the rail near the battery gets "busier").</div>
</div>
<p><b>Combination circuits.</b> Replace the innermost series or parallel group with its equivalent, redraw, repeat. Then work back out: the total current goes through the series part, and the parallel group\'s ΔV is shared by its branches.</p>
<div class="fig-row" style="grid-template-columns:1fr">${svg(420, 120,
        sc('R', 20, 60, 90, 60, { label: '4 Ω', off: -18 }) + ln(90, 60, 100, 60) + ln(100, 30, 100, 90) + sc('R', 100, 30, 160, 30, { label: '6 Ω', off: -16 }) + sc('R', 100, 90, 160, 90, { label: '12 Ω', off: 18 }) + ln(160, 30, 160, 90) + ln(160, 60, 170, 60) +
        sar(178, 60, 205, 60, 'var(--muted)', 1.5) +
        sc('R', 215, 60, 275, 60, { label: '4 Ω', off: -18 }) + sc('R', 275, 60, 335, 60, { label: '4 Ω', off: -18, lc: 'var(--accent)' }) + tx(305, 90, '6 ∥ 12', { s: 11, c: 'var(--accent)' }) +
        sar(345, 60, 365, 60, 'var(--muted)', 1.5) + tx(395, 60, '8 Ω', { s: 15, w: 700 }))}</div>
${call('mistake', 'Common mistake', '"Adding more bulbs always makes a circuit dimmer." That is true in series. Add a bulb in parallel (to an ideal battery) and the other bulbs keep the same ΔV and stay exactly as bright; the battery simply supplies more current.')}
${call('ap', 'On the AP exam', 'The classic: bulb A in series with identical bulbs B and C in parallel. A carries the whole current, B and C split it, so A is brightest and B = C. Unscrew C and R<sub>eq</sub> rises: A dims and B brightens.')}`;
      const k = q$(el);
      const cv = el.querySelector('canvas');
      let N = 2;
      const st = stage(cv, 0.5, (ctx, w, h) => {
        bg(ctx, w, h);
        const E = +k('E').value, R = +k('R').value, Ib = E / R;
        const x0 = w * 0.1, y0 = h * 0.2, y1 = h * 0.82, gap = w * 0.17;
        const xs = Array.from({ length: N }, (_, i) => x0 + gap * (i + 1));
        cc(ctx, 'bat', x0, y0, x0, y1, { label: `${E} V`, off: 32 });
        const xl = xs[N - 1];
        // rails with arrow thickness ∝ current in each segment
        for (let i = 0; i < N; i++) {
          const xa = i ? xs[i - 1] : x0, xb = xs[i], Iseg = Ib * (N - i);
          wire(ctx, [[xa, y0], [xb, y0]]); wire(ctx, [[xa, y1], [xb, y1]]);
          const lw = 1.5 + Iseg * 1.2;
          arrow(ctx, xa + 14, y0 - 16, xb - 14, y0 - 16, rgba(col('--accent'), 0.85), Math.min(lw, 12), 9 + Math.min(lw, 12) * 0.6);
          text(ctx, `${tn(Iseg)} A`, (xa + xb) / 2, y0 - 34, { size: 11, weight: 700, color: col('--accent') });
        }
        xs.forEach((x) => {
          cc(ctx, 'bulb', x, y0, x, y1, { glow: (Ib * E) / 72 + 0.15 });
          text(ctx, `${tn(Ib)} A`, x + 28, (y0 + y1) / 2 + 26, { size: 11, color: col('--muted') });
          text(ctx, `${E} V`, x + 28, (y0 + y1) / 2 - 26, { size: 11, color: col('--warn'), weight: 700 });
        });
        text(ctx, `total from battery: ${tn(Ib * N)} A`, (x0 + xl) / 2, y1 + 22, { weight: 700, size: 12, color: col('--accent') });
        if (N < 4) { ctx.setLineDash([4, 5]); wire(ctx, [[xl, y0], [xl + gap, y0], [xl + gap, y1], [xl, y1]], rgba(col('--muted'), 0.6), 1.5); ctx.setLineDash([]); text(ctx, '+ branch?', xl + gap, (y0 + y1) / 2, { size: 11, color: col('--muted') }); }
      });
      function sync() {
        const E = +k('E').value, R = +k('R').value, Ib = E / R;
        k('E-v').textContent = E + ' V'; k('R-v').textContent = R + ' Ω';
        k('N').textContent = N; k('Ib').textContent = `${tn(Ib)} A, ΔV = ${E} V`; k('Req').textContent = tn(R / N) + ' Ω'; k('It').textContent = tn(Ib * N) + ' A';
        k('add').disabled = N >= 4; k('rem').disabled = N <= 1;
        st.request();
      }
      k('add').addEventListener('click', () => { N = Math.min(4, N + 1); sync(); });
      k('rem').addEventListener('click', () => { N = Math.max(1, N - 1); sync(); });
      ['E', 'R'].forEach((x) => k(x).addEventListener('input', sync));
      sync();
      return () => st.destroy();
    },
    quiz: [
      { q: 'Two identical bulbs are in parallel across an ideal battery. A third identical bulb is added in parallel. What happens?', opts: ['The original bulbs stay equally bright; the battery current increases', 'All bulbs get dimmer; the battery current decreases', 'The original bulbs get brighter', 'The original bulbs stay the same; the battery current is unchanged'], ans: 0,
        why: 'Each branch still has the full ε across it, so each bulb\'s power is unchanged. R<sub>eq</sub> falls (R/2 → R/3), so the battery supplies more total current.' },
      (rng) => { const R1 = rng.pick([3, 4, 6, 12]), R2 = rng.pick([6, 12, 20, 24].filter((x) => x !== R1)), Req = (R1 * R2) / (R1 + R2);
        return { q: `What is the equivalent resistance of a ${R1} Ω resistor and a ${R2} Ω resistor connected in parallel?`, opts: nopts(Req, [R1 + R2, (R1 + R2) / 2, 1 / R1 + 1 / R2], 'Ω'), ans: 0,
          why: `\\(R_{eq} = R_1R_2/(R_1+R_2) = ${R1 * R2}/${R1 + R2} = ${fm(Req)}\\) Ω, less than the smaller resistor, as parallel combinations always are.` }; },
      { q: 'Bulbs A, B, C are identical. Rank their brightness.', fig: figABC(), opts: ['A > B = C', 'A = B = C', 'B = C > A', 'A < B < C'], ans: 0,
        why: 'All the current passes through A; it then splits equally between B and C. A carries twice the current of B or C, so it is brightest (P = I²R), and B and C tie.' },
      { q: 'In the same circuit, bulb C is unscrewed. What happens to bulbs A and B?', fig: figABC({ noC: true }), opts: ['A dims, B brightens', 'A brightens, B dims', 'Both brighten', 'Both stay the same'], ans: 0,
        why: 'Removing C raises R<sub>eq</sub> (R + R/2 → 2R), so the total current through A drops: A dims. Now A and B split ε equally (ε/2 each) instead of B getting only ε/3, so B brightens.' },
      (rng) => { const R1 = rng.pick([2, 4, 6]), Rp = rng.pick([6, 8, 12]), E = rng.pick([12, 18, 24]), Req = R1 + Rp / 2, I = E / Req;
        return { q: `Find the current from the battery.`, fig: svg(340, 180,
            ln(40, 30, 40, 150) + sc('bat', 40, 30, 40, 150, { label: `${E} V`, off: 22 }) + sc('R', 40, 30, 200, 30, { label: `${R1} Ω`, off: -18 }) + ln(200, 30, 290, 30) +
            sc('R', 200, 30, 200, 150, { label: `${Rp} Ω`, off: 28 }) + sc('R', 290, 30, 290, 150, { label: `${Rp} Ω`, off: -28 }) + ln(40, 150, 290, 150)),
          opts: nopts(I, [E / (R1 + 2 * Rp), E / R1, E / Rp], 'A'), ans: 0,
          why: `The two ${Rp} Ω resistors in parallel give ${fm(Rp / 2)} Ω; in series with ${R1} Ω, \\(R_{eq} = ${fm(Req)}\\) Ω. \\(I = ${E}/${fm(Req)} = ${fm(I)}\\) A.` }; },
      { q: 'A 4 Ω bulb and a 12 Ω bulb are connected in parallel across a battery. Which is brighter?', opts: ['The 4 Ω bulb', 'The 12 Ω bulb', 'They are equally bright', 'Neither lights'], ans: 0,
        why: 'In parallel both have the same ΔV, so use \\(P = (\\Delta V)^2/R\\): the smaller resistance dissipates more power (three times as much here).' },
      { q: 'The equivalent resistance of resistors in parallel is:', opts: ['Less than the smallest resistance', 'Greater than the largest resistance', 'Equal to the sum of the resistances', 'Equal to the average resistance'], ans: 0,
        why: 'Each branch adds a path, so the combination conducts better than any one branch alone: R<sub>eq</sub> is below the smallest R.' },
      (rng) => { const n = rng.pick([3, 4, 5, 6]), R = rng.pick([12, 24, 30, 60]), E = rng.pick([6, 12, 24]), It = (E * n) / R;
        return { q: `${n} identical ${R} Ω resistors are connected in parallel across an ideal ${E} V battery. What current does the battery supply?`, opts: nopts(It, [E / R, E / (n * R), (E * n * n) / R], 'A'), ans: 0,
          why: `Each branch draws \\(${E}/${R} = ${fm(E / R)}\\) A, and parallel currents add: ${n} × ${fm(E / R)} = ${fm(It)} A. (Equivalently R<sub>eq</sub> = ${R}/${n} Ω.)` }; },
      { q: 'Why are household outlets wired in parallel rather than in series?', opts: ['Each device gets the full outlet voltage and works independently of the others', 'Parallel wiring uses less total current', 'Series wiring would give each device more voltage than it can handle', 'Parallel wiring makes the total resistance larger and safer'], ans: 0,
        why: 'In parallel every branch has the same ΔV and switching one device off does not open the path for the others. In series, one switch off would cut everything, and devices would share the voltage.' },
    ],
  };

  /* ===================================================================== */
  /* 21. Junction rule                                                      */
  /* ===================================================================== */
  // junction figure: wires to the four sides with arrows (dir 'in'|'out'|null) and labels
  function figNode(arms) {
    const cx = 150, cy = 90, ends = { l: [30, 90], r: [270, 90], u: [150, 15], d: [150, 165] };
    let s = '';
    for (const key of Object.keys(arms)) {
      const [ex, ey] = ends[key], [dir, lab] = arms[key];
      s += ln(cx, cy, ex, ey, T, 2.5);
      const mx = (cx + ex) / 2, my = (cy + ey) / 2, ux = Math.sign(ex - cx), uy = Math.sign(ey - cy);
      if (dir) { const sg = dir === 'out' ? 1 : -1; s += sar(mx - sg * ux * 14, my - sg * uy * 14, mx + sg * ux * 14, my + sg * uy * 14, 'var(--accent)', 3); }
      s += tx(mx + (uy ? 30 : 0), my + (ux ? -18 : 0), lab, { c: dir ? 'var(--accent)' : T });
    }
    return svg(300, 180, s + dot(cx, cy, T, 5));
  }

  C['ci-junction'] = {
    id: 'ci-junction',
    title: 'The junction rule',
    builds: 'In parallel circuits the current splits into branches and recombines. The junction rule is the precise bookkeeping for those splits, and it is just "current is not used up" applied at a single point.',
    big: 'At any <b>junction</b>, the total current flowing <b>in</b> equals the total current flowing <b>out</b>: \\(\\sum I_{in} = \\sum I_{out}\\). It is <b>conservation of charge</b>: charge cannot pile up at, or vanish from, a point in a steady circuit.',
    core: ['c-junction'],
    lesson: 'u2-junction',
    teach(el) {
      el.innerHTML = `
<p class="lead">Where wires meet, the current divides or merges. However complicated the circuit, every coulomb arriving at a junction each second has to leave it each second.</p>
${eq('\\[ \\sum I_{\\text{in}} = \\sum I_{\\text{out}} \\]', 'Count each wire\'s current once, by its direction relative to the junction.')}
<p>Why? If more charge flowed in than out, charge would pile up at the junction, raising its potential, which would push less current in and more out until the flows balanced. In a steady circuit that balance holds at every point. It is conservation of charge, the same idea behind "a bulb does not use up current."</p>
<p>In a parallel split the current divides <b>inversely</b> to resistance (each branch has the same ΔV, so \\(I = \\Delta V/R\\)): half the resistance, twice the share. Current does not all take the easiest path; every path gets some.</p>
<div class="sim">
  <canvas></canvas>
  <div class="sim-controls">
    ${sl('i1', 'I₁ (in, left)', 0, 5, 0.5, 3)}
    ${sl('i2', 'I₂ (in, top)', 0, 5, 0.5, 2)}
    ${sl('i3', 'I₃ (out, right)', 0, 8, 0.5, 4)}
  </div>
  <div class="sim-readout"><span>Total in = <b data-k="in"></b></span><span>Total out = <b data-k="out"></b></span><span>I₄ (bottom) = <b data-k="i4"></b></span></div>
  <div class="sim-caption">Set three currents; the junction rule fixes the fourth. If the outflow you set is bigger than the inflow, I₄ reverses and flows <em>in</em>. Dot speed and arrow width show each current; the bars on the right always balance.</div>
</div>
${call('mistake', 'Common mistake', '"All the current takes the path of least resistance." Every branch with a potential difference across it carries current. The lower-resistance branch gets <em>more</em>, not all.')}
${check('At a junction, 5 A flows in on one wire and 2 A flows out on a second wire. What is the current in the third wire?', ['3 A out', '7 A out', '3 A in', '2.5 A out'], 0, 'In = out: 5 = 2 + I, so 3 A must flow out on the third wire.')}`;
      const k = q$(el);
      const cv = el.querySelector('canvas');
      const ph = [0, 0, 0, 0];
      const vals = () => { const a = +k('i1').value, b = +k('i2').value, c = +k('i3').value; return [a, b, c, a + b - c]; };
      const st = stage(cv, 0.46, (ctx, w, h) => {
        bg(ctx, w, h);
        const I = vals(), cx = w * 0.36, cy = h * 0.5;
        const ends = [[w * 0.05, cy], [cx, h * 0.06], [w * 0.68, cy], [cx, h * 0.94]];
        const dirIn = [true, true, false, I[3] < 0];
        ends.forEach((e, i) => {
          const mag = Math.abs(I[i]);
          wire(ctx, [e, [cx, cy]], col('--text'), 2.5);
          if (mag > 1e-6) {
            const pts = dirIn[i] ? [e, [cx, cy]] : [[cx, cy], e];
            dots(ctx, pts, ph[i], 22, col('--pos'), 3);
            const m = [(e[0] + cx) / 2, (e[1] + cy) / 2], ux = Math.sign(cx - e[0]) * (dirIn[i] ? 1 : -1), uy = Math.sign(cy - e[1]) * (dirIn[i] ? 1 : -1);
            const off = i % 2 ? [26, 0] : [0, -24], lw = 2 + mag * 1.4;
            arrow(ctx, m[0] + off[0] - ux * 18, m[1] + off[1] - uy * 18, m[0] + off[0] + ux * 18, m[1] + off[1] + uy * 18, col('--accent'), lw, 9 + lw * 0.6);
          }
          const lab = `I${'₁₂₃₄'[i]} = ${tn(mag)} A ${i === 3 ? (mag < 1e-6 ? '' : dirIn[i] ? '(in)' : '(out)') : ''}`;
          const lp = [[w * 0.12, cy + 22], [cx + 70, h * 0.14], [w * 0.6, cy + 22], [cx + 70, h * 0.86]][i];
          text(ctx, lab, lp[0], lp[1], { size: 12, weight: 700, color: i === 3 ? col('--pos') : col('--text') });
        });
        ctx.fillStyle = col('--text'); ctx.beginPath(); ctx.arc(cx, cy, 6, 0, 7); ctx.fill();
        // balance bars
        const tin = I[0] + I[1] + (I[3] < 0 ? -I[3] : 0), tout = I[2] + (I[3] > 0 ? I[3] : 0);
        const by1 = h * 0.86, sc = (h * 0.68) / 8, bw = 30;
        [[w * 0.78, tin, 'in'], [w * 0.88, tout, 'out']].forEach(([x, v, s]) => {
          ctx.fillStyle = rgba(col('--accent'), 0.7); ctx.fillRect(x, by1 - v * sc, bw, v * sc);
          ctx.strokeStyle = col('--border'); ctx.strokeRect(x, by1 - 8 * sc, bw, 8 * sc);
          text(ctx, s, x + bw / 2, by1 + 12, { size: 11, color: col('--muted') });
          text(ctx, `${tn(v)} A`, x + bw / 2, by1 - v * sc - 10, { size: 11, weight: 700 });
        });
      });
      function sync() {
        const I = vals();
        ['i1', 'i2', 'i3'].forEach((x) => (k(x + '-v').textContent = k(x).value + ' A'));
        const tin = I[0] + I[1] + (I[3] < 0 ? -I[3] : 0), tout = I[2] + (I[3] > 0 ? I[3] : 0);
        k('in').textContent = tn(tin) + ' A'; k('out').textContent = tn(tout) + ' A';
        k('i4').textContent = Math.abs(I[3]) < 1e-9 ? '0 A' : `${tn(Math.abs(I[3]))} A ${I[3] > 0 ? 'out' : 'in'}`;
        st.request();
      }
      ['i1', 'i2', 'i3'].forEach((x) => k(x).addEventListener('input', sync));
      sync();
      const stop = still() ? () => {} : loop((dt) => { const I = vals(); I.forEach((v, i) => (ph[i] += Math.abs(v) * 22 * dt)); st.request(); });
      return () => { stop(); st.destroy(); };
    },
    quiz: [
      (rng) => { const a = rng.int(3, 8), b = rng.int(1, a - 1), c = a - b;
        return { q: 'Currents in two of the wires meeting at the junction are shown. What is the current in the third wire?', fig: figNode({ l: ['in', `${a} A`], r: ['out', `${b} A`], d: [null, '?'] }),
          opts: [`${c} A, out of the junction`, `${c} A, into the junction`, `${a + b} A, out of the junction`, `${a + b} A, into the junction`], ans: 0,
          why: `In = out: ${a} A in must equal ${b} A + I out, so I = ${c} A flowing out.` }; },
      { q: 'The junction rule is a consequence of which conservation law?', opts: ['Conservation of charge', 'Conservation of energy', 'Conservation of momentum', 'Conservation of current density'], ans: 0,
        why: 'Charge cannot be created or destroyed or pile up at a point in a steady circuit, so the charge arriving per second equals the charge leaving per second. (The loop rule is the energy one.)' },
      (rng) => { const R = rng.pick([2, 3, 4, 6]), It = rng.pick([3, 6, 9, 12]), I1 = (It * 2) / 3, I2 = It / 3;
        return { q: `A total current of ${It} A reaches a junction and splits between a ${R} Ω branch and a ${2 * R} Ω branch in parallel. What is the current in the ${R} Ω branch?`, opts: nopts(I1, [I2, It / 2, It], 'A'), ans: 0,
          why: `Same ΔV across both, so I ∝ 1/R: the ${R} Ω branch gets twice the current of the ${2 * R} Ω branch. ${fm(I1)} + ${fm(I2)} = ${It} A, and ${fm(I1)} is the larger share.` }; },
      { q: 'Ammeter A₁ reads 5 A and ammeter A₂ reads 2 A. What does A₃ read?', fig: svg(320, 180,
          ln(40, 30, 40, 150) + sc('bat', 40, 30, 40, 150, { label: 'ε', off: 26 }) + sc('A', 40, 30, 150, 30, { label: 'A₁', off: -22 }) + ln(150, 30, 280, 30) +
          sc('R', 180, 30, 180, 100) + sc('A', 180, 100, 180, 150, { label: 'A₂', off: -26 }) + sc('R', 280, 30, 280, 100) + sc('A', 280, 100, 280, 150, { label: 'A₃', off: -26 }) + ln(40, 150, 280, 150)),
        opts: ['3 A', '7 A', '5 A', '2 A'], ans: 0,
        why: 'A₁ measures the total current entering the split; the two branches must add to it. 5 A = 2 A + I₃, so A₃ reads 3 A.' },
      { q: 'A junction joins four wires. 2 A and 4 A flow in on two of them, and 1 A flows out on the third. What is the current in the fourth wire?', opts: ['5 A out', '7 A out', '5 A in', '1 A in'], ans: 0,
        why: 'Total in = 2 + 4 = 6 A. Out so far = 1 A, so the fourth wire must carry 5 A out.' },
      { q: 'A current splits between a 2 Ω branch and a 10 Ω branch in parallel. Which statement is correct?', opts: ['Both branches carry current; the 2 Ω branch carries 5 times as much', 'All the current takes the 2 Ω branch', 'Each branch carries half the current', 'The 10 Ω branch carries more current because it needs more push'], ans: 0,
        why: 'Both branches have the same ΔV, so each gets I = ΔV/R. The 2 Ω branch gets 5 times the 10 Ω branch\'s current, but the 10 Ω branch still carries some.' },
      { q: 'Why can\'t more current flow into a junction than out of it in a steady circuit?', opts: ['Charge would accumulate there, and the resulting change in potential would immediately rebalance the flows', 'Wires have a maximum current they can carry', 'The battery forces equal currents in every wire', 'Junctions convert extra charge into energy'], ans: 0,
        why: 'Any buildup of charge at a point changes its potential, which reduces the inflow and increases the outflow. The steady state is the one where in = out.' },
      { q: 'Which statement about the currents at the junction shown is correct?', fig: figNode({ l: ['in', 'I₁'], u: ['out', 'I₂'], r: ['out', 'I₃'], d: ['in', 'I₄'] }),
        opts: ['I₁ + I₄ = I₂ + I₃', 'I₁ + I₂ = I₃ + I₄', 'I₁ = I₂ = I₃ = I₄', 'I₁ + I₂ + I₃ + I₄ = 0, where all are positive'], ans: 0,
        why: 'Add the currents pointing in (I₁, I₄) and set them equal to those pointing out (I₂, I₃).' },
    ],
  };

  /* ===================================================================== */
  /* 22. Loop rule                                                          */
  /* ===================================================================== */
  C['ci-loop'] = {
    id: 'ci-loop',
    title: 'The loop rule',
    builds: 'The junction rule tracks charge. The loop rule tracks <b>energy</b>: it is the battery-as-charge-elevator picture made exact. Potential is a property of a point, so a walk that returns to its start must have zero net change.',
    big: 'Around any closed <b>loop</b>, the potential changes <b>sum to zero</b>: \\(\\sum \\Delta V = 0\\). Rise ε crossing a battery from − to +, drop \\(IR\\) crossing a resistor with the current. It is <b>conservation of energy</b>. A <b>grounded</b> point is simply where we call V = 0.',
    core: ['c-loop', 'c-ground'],
    lesson: 'u2-loop-rule',
    teach(el) {
      el.innerHTML = `
<p class="lead">Take a walk around a circuit, keeping track of the electric potential like an altitude. Climb the battery, descend through each resistor, stroll level along the wires, and you arrive exactly where you started.</p>
${eq('\\[ \\sum_{\\text{loop}} \\Delta V = 0 \\qquad \\text{e.g. } \\varepsilon - IR_1 - IR_2 = 0 \\]', 'Battery from − to +: \\(+\\varepsilon\\). Resistor in the direction of the current: \\(-IR\\) (against the current: \\(+IR\\)). Ideal wire: no change.')}
<p>Each coulomb gains ε joules in the battery and gives the same amount away in the resistors, so the loop rule is energy conservation per unit charge. Potential only means something relative to a reference: a <b>ground</b> symbol marks the point we call 0 V, and every other point's potential is measured from it. Grounding a point does not change any current or potential <em>difference</em>.</p>
<div class="sim">
  <canvas></canvas>
  <div class="sim-controls">
    ${sl('E', 'ε', 2, 12, 1, 12)}
    ${sl('R1', 'R₁', 1, 10, 1, 2)}
    ${sl('R2', 'R₂', 1, 10, 1, 4)}
    ${sl('p', 'Walker position', 0, 100, 0.5, 30)}
    <label><input type="checkbox" data-k="auto" checked> Walk automatically</label>
  </div>
  <div class="sim-readout"><span>V at walker = <b data-k="Vp"></b></span><span>+ε − IR₁ − IR₂ = <b data-k="sum"></b></span></div>
  <div class="sim-caption">The graph is potential versus position as the walker goes once around the loop, starting at the grounded (0 V) corner: up through the battery, down through R₁ and R₂, level along the wires, and back to 0.</div>
</div>
${call('mistake', 'Common mistake', '"The potential is highest right after the battery and keeps falling along the wire." An ideal wire has no resistance, so there is no drop along it: the graph is flat on wires. The drops happen only across resistors.')}
${call('ap', 'On the AP exam', 'Potential-versus-position graphs around a loop are a favorite. Look for: a rise of ε at the battery, a drop of IR at each resistor (bigger R, bigger step), flat on wires, and the end height equal to the start.')}`;
      const k = q$(el);
      const cv = el.querySelector('canvas');
      let geo = null;
      function build(w, h) {
        const x0 = w * 0.08, x1 = w * 0.4, y0 = h * 0.18, y1 = h * 0.8;
        const path = [[x0, y1], [x0, y0], [x1, y0], [x1, y1], [x0, y1]];
        const Lv = y1 - y0, Lh = x1 - x0, Ltot = 2 * (Lv + Lh);
        // windows (start, end, kind) along the path in px
        const win = [[Lv / 2 - 6, Lv / 2 + 6, 'bat'], [Lv + Lh / 2 - 20, Lv + Lh / 2 + 20, 'R1'], [Lv + Lh + Lv / 2 - 20, Lv + Lh + Lv / 2 + 20, 'R2']];
        geo = { x0, x1, y0, y1, path, Ltot, win };
      }
      function Vat(s, E, I, R1, R2) {
        let V = 0;
        for (const [a, b, kd] of geo.win) {
          const f = clamp((s - a) / (b - a), 0, 1);
          V += kd === 'bat' ? E * f : kd === 'R1' ? -I * R1 * f : -I * R2 * f;
        }
        return V;
      }
      const st = stage(cv, 0.52, (ctx, w, h) => {
        bg(ctx, w, h); build(w, h);
        const E = +k('E').value, R1 = +k('R1').value, R2 = +k('R2').value, I = E / (R1 + R2), s = (+k('p').value / 100) * geo.Ltot;
        const { x0, x1, y0, y1, Ltot } = geo;
        cc(ctx, 'bat', x0, y0, x0, y1, { label: `${E} V`, off: 30 });
        cc(ctx, 'R', x0, y0, x1, y0, { label: `R₁ = ${R1} Ω`, off: -24 });
        cc(ctx, 'R', x1, y0, x1, y1, { label: `R₂`, off: -26 });
        wire(ctx, [[x0, y1], [x1, y1]]);
        ground(ctx, x0, y1);
        arrow(ctx, (x0 + x1) / 2 - 20, y1 - 14, (x0 + x1) / 2 + 20, y1 - 14, col('--pos'), 2);
        text(ctx, `I = ${tn(I)} A`, (x0 + x1) / 2, y1 - 30, { size: 11, color: col('--pos'), weight: 700 });
        text(ctx, '0 V', x0 + 30, y1 + 18, { size: 11, color: col('--muted') });
        const p = ptAt(geo.path, s), V = Vat(s, E, I, R1, R2);
        ctx.fillStyle = col('--accent'); ctx.beginPath(); ctx.arc(p[0], p[1], 7, 0, 7); ctx.fill();
        // graph
        const box = { x: w * 0.54, y: h * 0.1, w: w * 0.42, h: h * 0.72 };
        const ax = axes(ctx, box, { xMax: 1, yMin: 0, yMax: 15, xLabel: 'position around loop', yLabel: 'V (volts)' });
        for (let v = 2; v <= 12; v += 2) text(ctx, String(v), box.x - 8, ax.Y(v), { size: 10, color: col('--muted') });
        plot(ctx, ax, (u) => Vat(u * Ltot, E, I, R1, R2), 1, col('--accent'), 2.5, 400);
        ctx.fillStyle = col('--pos'); ctx.beginPath(); ctx.arc(ax.X(s / Ltot), ax.Y(V), 6, 0, 7); ctx.fill();
        const lab = (wi, s2, dy) => text(ctx, s2, ax.X((wi[0] + wi[1]) / 2 / Ltot), dy, { size: 11, weight: 700, color: col('--muted') });
        lab(geo.win[0], `+${E}`, ax.Y(E) - 12); lab(geo.win[1], `−${tn(I * R1)}`, ax.Y(E) - 12); lab(geo.win[2], `−${tn(I * R2)}`, ax.Y(E - I * R1) - 12);
        ['battery', 'R₁', 'R₂'].forEach((s2, i) => text(ctx, s2, ax.X((geo.win[i][0] + geo.win[i][1]) / 2 / Ltot), box.y + box.h + 12, { size: 10, color: col('--muted') }));
      });
      function sync() {
        const E = +k('E').value, R1 = +k('R1').value, R2 = +k('R2').value, I = E / (R1 + R2);
        k('E-v').textContent = E + ' V'; k('R1-v').textContent = R1 + ' Ω'; k('R2-v').textContent = R2 + ' Ω'; k('p-v').textContent = Math.round(+k('p').value) + '%';
        if (geo) k('Vp').textContent = tn(Math.abs(Vat((+k('p').value / 100) * geo.Ltot, E, I, R1, R2)) < 1e-9 ? 0 : Vat((+k('p').value / 100) * geo.Ltot, E, I, R1, R2)) + ' V';
        k('sum').textContent = `${E} − ${tn(I * R1)} − ${tn(I * R2)} = 0`;
        st.request();
      }
      ['E', 'R1', 'R2', 'p'].forEach((x) => k(x).addEventListener('input', sync));
      if (still()) k('auto').checked = false;
      st.draw(); sync();
      const stop = still() ? () => {} : loop((dt) => { if (!k('auto').checked) return; k('p').value = ((+k('p').value + dt * 9) % 100).toFixed(1); sync(); });
      return () => { stop(); st.destroy(); };
    },
    quiz: [
      (rng) => { const E = rng.pick([9, 12, 18, 24]), V1 = rng.int(2, E - 3), V2 = E - V1;
        return { q: `A ${E} V battery is in series with two resistors. The potential difference across R₁ is ${V1} V. What is the potential difference across R₂?`, fig: svg(300, 160, sLoop(60, 40, 240, 130, { left: [['bat', { label: `${E} V`, off: 30 }]], top: [['R', { label: `R₁: ${V1} V`, off: -20 }]], right: [['R', { label: 'R₂', off: -26 }]] })),
          opts: nopts(V2, [E, V1, E + V1], 'V'), ans: 0, why: `Loop rule: \\(${E} - ${V1} - \\Delta V_2 = 0\\), so \\(\\Delta V_2 = ${V2}\\) V.` }; },
      { q: 'The loop rule is a statement of which conservation law?', opts: ['Conservation of energy', 'Conservation of charge', 'Conservation of momentum', 'Conservation of current'], ans: 0,
        why: 'ΔV is energy per charge. A charge returning to its starting point must have the same potential energy, so the gains (batteries) and losses (resistors) around a loop cancel.' },
      { q: 'A battery and two resistors R₁ < R₂ are in series. Walking from the battery\'s − terminal, up through the battery, through R₁, then R₂, and back, which graph shows potential versus position?', fig: svg(380, 120,
          [0, 1, 2].map((i) => { const x = 15 + i * 125; return ln(x, 100, x + 105, 100) + ln(x, 100, x, 12) + tx(x + 8, 10, 'V', { s: 11, c: 'var(--muted)' }) + tx(x + 55, 112, ['1', '2', '3'][i], { s: 12 }); }).join('') +
          pl([[15, 100], [30, 100], [35, 20], [55, 20], [60, 45], [80, 45], [85, 100], [120, 100]], 'var(--accent)', 2.5) +
          pl([[140, 100], [155, 100], [160, 20], [180, 20], [185, 75], [205, 75], [210, 100], [245, 100]], 'var(--accent)', 2.5) +
          pl([[265, 100], [280, 100], [285, 20], [345, 100], [370, 100]], 'var(--accent)', 2.5)),
        opts: ['Graph 1: small drop at R₁, larger drop at R₂, flat on wires', 'Graph 2: larger drop at R₁', 'Graph 3: potential falls steadily along the whole wire', 'None; potential is the same everywhere in a loop'], ans: 0,
        why: 'Same current through both, so the drop IR is larger across the larger resistor R₂. Ideal wires have no drop (flat), and the walk ends back at the start.' },
      (rng) => { const R1 = rng.pick([2, 4, 6]), R2 = rng.pick([2, 3, 6, 8]), E = rng.pick([12, 24]), Vp = (E * R2) / (R1 + R2);
        return { q: `Point P is between the resistors. The negative terminal of the battery is grounded. What is the potential at P?`, fig: svg(300, 170,
            sLoop(60, 40, 240, 130, { left: [['bat', { label: `${E} V`, off: 30 }]], top: [['R', { label: `${R1} Ω`, off: -20 }]], right: [['R', { label: `${R2} Ω`, off: -28 }]] }) + spt(240, 40, 'P', 14, -10) +
            ln(60, 130, 60, 140) + ln(50, 140, 70, 140) + ln(54, 145, 66, 145) + ln(58, 150, 62, 150)),
          opts: nopts(Vp, [E - Vp, E, E / 2 === Vp ? E / 3 : E / 2], 'V'), ans: 0,
          why: `I = ${E}/(${R1}+${R2}) = ${fm(E / (R1 + R2))} A. Going from ground (0 V) up through the battery gives ${E} V, then down by IR₁ = ${fm((E * R1) / (R1 + R2))} V across the ${R1} Ω resistor, so P is at ${fm(Vp)} V. (Equivalently, P is IR₂ above ground.)` }; },
      (rng) => { const E1 = rng.pick([9, 12, 15]), E2 = rng.pick([3, 6]), R = rng.pick([2, 3, 6]), I = (E1 - E2) / R;
        return { q: `A ${E1} V battery and a ${E2} V battery are in a single loop with a ${R} Ω resistor, connected so they push current in opposite directions. What is the current?`, opts: nopts(I, [(E1 + E2) / R, E1 / R, E2 / R], 'A'), ans: 0,
          why: `Loop rule: \\(${E1} - ${E2} - I(${R}) = 0\\), so \\(I = ${E1 - E2}/${R} = ${fm(I)}\\) A. Opposing batteries subtract.` }; },
      { q: 'Walking through a resistor in the <b>same direction</b> as the current, the potential:', opts: ['Decreases by IR', 'Increases by IR', 'Does not change', 'Decreases by ε'], ans: 0,
        why: 'Conventional current flows from high to low potential through a resistor, so going with the current you step down by IR. Going against it, you step up.' },
      { q: 'A resistor and a bulb are connected in parallel across a 6 V battery. Using the loop rule, what is ΔV across the bulb?', opts: ['6 V', '3 V', 'It depends on the bulb\'s resistance', '0 V'], ans: 0,
        why: 'The loop containing just the battery and the bulb gives 6 − ΔV<sub>bulb</sub> = 0. Every parallel branch connected directly across the battery has the full 6 V.' },
      { q: 'In a circuit, point X is grounded. A wire is then moved so that the ground connects to point Y instead. What changes?', opts: ['Only the values assigned to potentials; all currents and potential differences stay the same', 'All the currents change', 'The potential difference across each resistor changes', 'The battery\'s emf changes'], ans: 0,
        why: 'A single ground just chooses which point is called 0 V (no current flows into it). Differences in potential, and therefore currents, are unchanged.' },
      (rng) => { const E = rng.pick([6, 9, 12]), R = rng.pick([1, 2, 3]), n = 3, V = E / n;
        return { q: `Three identical ${R} Ω resistors are in series with a ${E} V battery. Starting at the battery's − terminal (0 V) and walking with the current, what is the potential after passing through the battery and the first resistor?`, opts: nopts(E - V, [V, E, 0.5 * E], 'V'), ans: 0,
          why: `The battery raises V to ${E} V. Each identical resistor takes ε/3 = ${fm(V)} V, so after the first one V = ${E} − ${fm(V)} = ${fm(E - V)} V.` }; },
    ],
  };

  /* ===================================================================== */
  /* 23. Internal resistance                                                */
  /* ===================================================================== */
  // real battery: dashed box with ε and r on the left side, load R on the right
  const figReal = (E, r, R, extra = '') => svg(320, 180,
    `<rect x="22" y="28" width="58" height="124" rx="6" fill="none" stroke="var(--muted)" stroke-dasharray="4 4"/>` +
    sc('bat', 50, 40, 50, 90) + tx(96, 65, `ε${E === '' ? '' : ' = ' + E}`, { s: 12, a: 'start' }) +
    sc('R', 50, 90, 50, 140, {}) + tx(96, 115, `r${r === '' ? '' : ' = ' + r}`, { s: 12, a: 'start' }) +
    ln(50, 40, 50, 20) + ln(50, 20, 230, 20) + sc('R', 230, 20, 230, 160, { label: `R${R === '' ? '' : ' = ' + R}`, off: -44 }) + ln(50, 140, 50, 160) + ln(50, 160, 230, 160) +
    dot(50, 20, 'var(--accent)', 4) + dot(50, 160, 'var(--accent)', 4) + tx(28, 14, 'a', { c: 'var(--accent)' }) + tx(28, 168, 'b', { c: 'var(--accent)' }) + extra);

  C['ci-real-battery'] = {
    id: 'ci-real-battery',
    title: 'Real batteries: internal resistance',
    builds: 'The loop rule says the battery\'s rise ε is used up by the drops around the loop. A real battery has some resistance <b>inside</b> it, so part of ε is dropped across that internal resistance before the charge ever leaves the battery.',
    big: 'A real battery is an ideal emf \\(\\varepsilon\\) in series with an <b>internal resistance</b> \\(r\\). Its <b>terminal voltage</b> is \\(\\Delta V_{terminal} = \\varepsilon - Ir\\): equal to ε only when no current flows, and lower the more current you draw.',
    core: ['c-internal'],
    lesson: 'u2-internal-resistance',
    teach(el) {
      el.innerHTML = `
<p class="lead">A fresh 9 V battery may read 9 V on a voltmeter, yet only 8 V while it drives a motor. Nothing is broken: some of the battery's push is spent getting charge through the battery itself.</p>
<p>Model the real battery as an ideal emf ε plus a small resistor r inside the same case. Apply the loop rule to the whole circuit:</p>
${eq('\\[ \\varepsilon - Ir - IR = 0 \\;\\Rightarrow\\; I = \\frac{\\varepsilon}{R + r}, \\qquad \\Delta V_{\\text{terminal}} = \\varepsilon - Ir = IR \\]', 'where \\(r\\) = internal resistance, \\(R\\) = external (load) resistance. The energy \\(I^2r\\) heats the battery.')}
<ul>
<li><b>No current</b> (open circuit): terminal voltage = ε. That's how you measure ε.</li>
<li><b>More current</b> (smaller load R, or more parallel bulbs): the Ir loss grows and the terminal voltage sags.</li>
<li><b>Short circuit</b> (R = 0): \\(I = \\varepsilon/r\\), terminal voltage 0, and all the power heats the battery.</li>
</ul>
<div class="sim">
  <canvas></canvas>
  <div class="sim-controls">
    ${sl('E', 'ε', 6, 12, 0.5, 12)}
    ${sl('r', 'r (internal)', 0, 4, 0.5, 1)}
    ${sl('R', 'R (load)', 0, 20, 0.5, 5)}
  </div>
  <div class="sim-readout"><span>I = ε/(R+r) = <b data-k="I"></b></span><span>Lost inside, Ir = <b data-k="Ir"></b></span><span>Terminal ΔV = <b data-k="Vt"></b></span></div>
  <div class="sim-caption">The graph shows terminal voltage versus current: it starts at ε (no current) and falls with slope −r. The dot is the operating point for this load. Shrink R toward 0 to slide toward a short circuit; set r = 0 for an ideal battery (a flat line).</div>
</div>
${call('mistake', 'Common mistake', '"The battery always supplies its rated voltage." Only an ideal battery does. A real one delivers ε − Ir at its terminals, so adding parallel loads (more current) slightly dims the bulbs already connected.')}
${check('A battery with ε = 12 V and r = 1 Ω drives 2 A. What is its terminal voltage?', ['10 V', '12 V', '14 V', '2 V'], 0, '\\(\\Delta V = \\varepsilon - Ir = 12 - 2(1) = 10\\) V.')}`;
      const k = q$(el);
      const cv = el.querySelector('canvas');
      const st = stage(cv, 0.5, (ctx, w, h) => {
        bg(ctx, w, h);
        const E = +k('E').value, r = +k('r').value, R = +k('R').value, I = R + r > 0 ? E / (R + r) : 99, Vt = E - I * r;
        const x0 = w * 0.1, x1 = w * 0.4, y0 = h * 0.16, y1 = h * 0.86, ym = (y0 + y1) / 2;
        ctx.setLineDash([5, 5]); ctx.strokeStyle = col('--muted'); ctx.lineWidth = 1.5; roundRect(ctx, x0 - 36, y0 + 8, 72, y1 - y0 - 16, 8); ctx.stroke(); ctx.setLineDash([]);
        text(ctx, 'battery', x0, y1 + 6, { size: 10, color: col('--muted') });
        cc(ctx, 'bat', x0, y0 + 10, x0, ym, { label: `ε ${E} V`, off: -58, ls: 11 });
        if (r > 0) cc(ctx, 'R', x0, ym, x0, y1 - 10, { label: `r ${r} Ω`, off: -58, ls: 11 }); else wire(ctx, [[x0, ym], [x0, y1 - 10]]);
        wire(ctx, [[x0, y0 + 10], [x0, y0], [x1, y0]]); wire(ctx, [[x0, y1 - 10], [x0, y1], [x1, y1]]);
        if (R > 0) cc(ctx, 'R', x1, y0, x1, y1, { label: `R ${R} Ω`, off: -36 }); else { wire(ctx, [[x1, y0], [x1, y1]]); text(ctx, 'short!', x1 + 30, ym, { color: col('--bad'), weight: 700 }); }
        text(ctx, `terminal ΔV = ${tn(Math.max(0, Vt))} V`, (x0 + x1) / 2 + 20, y0 - 14, { weight: 700, size: 12, color: col('--accent') });
        // graph
        const box = { x: w * 0.56, y: h * 0.1, w: w * 0.4, h: h * 0.72 };
        const ax = axes(ctx, box, { xMax: 12, yMin: 0, yMax: 13, xLabel: 'I (A)', yLabel: 'terminal ΔV (V)' });
        for (let i = 2; i <= 12; i += 2) text(ctx, String(i), ax.X(i), box.y + box.h + 10, { size: 10, color: col('--muted') });
        for (let v = 3; v <= 12; v += 3) text(ctx, String(v), box.x - 8, ax.Y(v), { size: 10, color: col('--muted') });
        ctx.save(); ctx.beginPath(); ctx.rect(box.x, box.y, box.w, box.h); ctx.clip();
        plot(ctx, ax, (i) => Math.max(0, E - i * r), 12, col('--accent'), 2.5);
        ctx.restore();
        ctx.setLineDash([3, 4]); wire(ctx, [[box.x, ax.Y(E)], [box.x + box.w, ax.Y(E)]], col('--muted'), 1); ctx.setLineDash([]);
        text(ctx, 'ε', box.x + box.w - 8, ax.Y(E) - 9, { size: 12, weight: 700, color: col('--muted') });
        if (I <= 12) { ctx.fillStyle = col('--pos'); ctx.beginPath(); ctx.arc(ax.X(I), ax.Y(Vt), 6, 0, 7); ctx.fill(); }
        text(ctx, r > 0 ? `slope = −r = −${r} Ω` : 'ideal: r = 0', box.x + box.w - 6, box.y + 34, { align: 'right', size: 11, color: col('--accent') });
      });
      function sync() {
        const E = +k('E').value, r = +k('r').value, R = +k('R').value;
        k('E-v').textContent = E + ' V'; k('r-v').textContent = r + ' Ω'; k('R-v').textContent = R + ' Ω';
        if (R + r === 0) { k('I').textContent = '∞ (ideal short)'; k('Ir').textContent = '—'; k('Vt').textContent = '—'; }
        else { const I = E / (R + r); k('I').textContent = tn(I) + ' A'; k('Ir').textContent = tn(I * r) + ' V'; k('Vt').textContent = tn(E - I * r) + ' V'; }
        st.request();
      }
      ['E', 'r', 'R'].forEach((x) => k(x).addEventListener('input', sync));
      sync();
      return () => st.destroy();
    },
    quiz: [
      (rng) => { const E = rng.pick([6, 9, 12]), r = rng.pick([0.5, 1, 2]), R = rng.pick([4, 5, 7, 10]), I = E / (R + r), Vt = I * R;
        return { q: `A battery with emf ${E} V and internal resistance ${r} Ω is connected to a ${R} Ω resistor. What is the terminal voltage (between a and b)?`, fig: figReal(`${E} V`, `${r} Ω`, `${R} Ω`),
          opts: nopts(Vt, [E, I * r, E / R * R + r], 'V'), ans: 0, why: `\\(I = \\varepsilon/(R+r) = ${E}/${R + r} = ${fm(I)}\\) A. Terminal voltage \\(= \\varepsilon - Ir = ${E} - ${fm(I * r)} = ${fm(Vt)}\\) V (also \\(= IR\\)).` }; },
      (rng) => { const E = rng.pick([9, 12, 24]), I = rng.pick([1, 2, 3, 4]), r = rng.pick([0.25, 0.5, 1]), Vt = E - I * r;
        return { q: `An open-circuit voltmeter reads ${E} V across a battery. When the battery delivers ${I} A, its terminal voltage is ${fm(Vt)} V. What is its internal resistance?`, opts: nopts(r, [Vt / I, E / I, (E + Vt) / I], 'Ω'), ans: 0,
          why: `With no current the meter reads ε = ${E} V. \\(Ir = \\varepsilon - \\Delta V = ${fm(E - Vt)}\\) V, so \\(r = ${fm(E - Vt)}/${I} = ${fm(r)}\\) Ω.` }; },
      { q: 'The graph shows terminal voltage versus current for a real battery. What are its emf and internal resistance?', fig: svg(300, 180,
          ln(50, 150, 280, 150) + ln(50, 150, 50, 15) + tx(292, 138, 'I (A)', { s: 11, c: 'var(--muted)', a: 'end' }) + tx(30, 14, 'ΔV (V)', { s: 11, c: 'var(--muted)' }) +
          [0, 1, 2, 3, 4, 5, 6].map((i) => tx(50 + i * 35, 162, String(i), { s: 10, c: 'var(--muted)', w: 500 })).join('') + [3, 6, 9, 12].map((v) => tx(38, 150 - v * 10, String(v), { s: 10, c: 'var(--muted)', w: 500 })).join('') +
          ln(50, 30, 260, 90, 'var(--accent)', 2.5)),
        opts: ['ε = 12 V, r = 1 Ω', 'ε = 6 V, r = 2 Ω', 'ε = 12 V, r = 0.5 Ω', 'ε = 6 V, r = 1 Ω'], ans: 0,
        why: 'At I = 0 the terminal voltage equals ε: 12 V. The line drops 6 V over 6 A, so the slope is −1 Ω: r = 1 Ω (ΔV = ε − Ir).' },
      { q: 'A real battery lights one bulb. The load resistance is decreased (for example, more bulbs are added in parallel). The terminal voltage:', opts: ['Decreases', 'Increases', 'Stays equal to ε', 'Becomes zero'], ans: 0,
        why: 'Less total resistance means more current, so the internal drop Ir grows and \\(\\varepsilon - Ir\\) falls. That is why the bulbs already connected dim slightly.' },
      { q: 'Under what condition is a real battery\'s terminal voltage equal to its emf?', opts: ['When no current flows through it', 'When the external resistance is zero', 'When the current is at its maximum', 'Always; internal resistance only matters for heating'], ans: 0,
        why: '\\(\\Delta V = \\varepsilon - Ir\\) equals ε only if I = 0, for example when connected only to an ideal voltmeter or nothing at all.' },
      (rng) => { const E = rng.pick([1.5, 3, 6, 9]), r = rng.pick([0.1, 0.25, 0.5]), I = E / r;
        return { q: `A battery with ε = ${E} V and internal resistance ${r} Ω is short-circuited by a thick wire of negligible resistance. What current flows?`, opts: nopts(I, [E * r, E, r / E], 'A'), ans: 0,
          why: `With R = 0, the only resistance is internal: \\(I = \\varepsilon/r = ${E}/${r} = ${fm(I)}\\) A. The terminal voltage is 0 and all the power (\\(I^2r\\)) heats the battery.` }; },
      { q: 'A real battery (ε, r) is connected to a resistor. A voltmeter connected between a and b reads:', fig: figReal('', '', '', ''),
        opts: ['ε − Ir', 'ε', 'ε + Ir', 'Ir'], ans: 0,
        why: 'Points a and b are the battery\'s terminals. Inside, going from b to a you rise ε but drop Ir across the internal resistance, so the terminal voltage is ε − Ir (= IR).' },
      { q: 'Why does a battery get warm when it supplies a large current?', opts: ['Power I²r is dissipated in its internal resistance', 'The emf converts into heat whenever current flows', 'Charge builds up inside the battery', 'The external resistor heats the battery by conduction only'], ans: 0,
        why: 'The internal resistance behaves like any resistor: it dissipates \\(I^2r\\). Since this grows with I², large currents heat the battery noticeably.' },
      { q: 'A battery has ε = 6 V and r = 1 Ω. Which external resistor gives the largest terminal voltage?', opts: ['10 Ω', '5 Ω', '1 Ω', '0.5 Ω'], ans: 0,
        why: 'Terminal voltage is \\(\\varepsilon R/(R+r)\\): the larger R, the smaller the current and the internal loss Ir. 10 Ω gives 6(10/11) ≈ 5.5 V.' },
    ],
  };

  /* ===================================================================== */
  /* 24. Meters                                                             */
  /* ===================================================================== */
  C['ci-meters'] = {
    id: 'ci-meters',
    title: 'Ammeters and voltmeters',
    builds: 'Series elements share current; parallel elements share potential difference. That is exactly how you connect meters: an ammeter must <b>be in series</b> to carry the current it counts, and a voltmeter must be <b>in parallel</b> to see the same ΔV.',
    big: 'An <b>ammeter</b> goes <b>in series</b> and ideally has <b>zero resistance</b>; a <b>voltmeter</b> goes <b>in parallel</b> (across the element) and ideally has <b>infinite resistance</b>. Ideal meters measure the circuit without changing it.',
    core: ['c-meters'],
    lesson: 'u2-meters',
    teach(el) {
      el.innerHTML = `
<p class="lead">A meter is only useful if it reports the circuit as it was before you connected it. That single goal decides where each meter goes and what resistance it should have.</p>
<ul>
<li><b>Ammeter → in series.</b> To count the charge passing per second, the current must flow <em>through</em> it, so you break the circuit and insert it. Ideal resistance 0, so it adds nothing to R<sub>eq</sub>.</li>
<li><b>Voltmeter → in parallel.</b> To compare the potential at two points, touch its leads to those two points. Ideal resistance ∞, so it draws no current away from the element.</li>
</ul>
<p>Put them in the wrong place and the ideal properties become the problem: an ammeter (0 Ω) placed across a bulb is a <b>short</b> that bypasses the bulb; a voltmeter (∞ Ω) placed in series is an <b>open switch</b> that stops the current.</p>
<div class="sim">
  <canvas></canvas>
  <div class="sim-controls">
    <label>Meter <select data-k="m">
      <option value="As">Ammeter in series (correct)</option>
      <option value="Vp">Voltmeter across bulb 2 (correct)</option>
      <option value="Ap">Ammeter across bulb 2 (wrong)</option>
      <option value="Vs">Voltmeter in series (wrong)</option>
    </select></label>
    ${sl('E', 'ε', 3, 12, 1, 12)}
  </div>
  <div class="sim-readout"><span>Meter reads <b data-k="read"></b></span><span>Bulb 1: <b data-k="b1"></b></span><span>Bulb 2: <b data-k="b2"></b></span></div>
  <div class="sim-caption">Two identical 6 Ω bulbs in series. The correct placements leave the bulbs exactly as bright as without a meter. The wrong ones change the circuit: a misplaced ammeter shorts out bulb 2; a voltmeter in series stops all current and reads about ε.</div>
</div>
${call('mistake', 'Common mistake', '"Put the voltmeter in series to measure the voltage of the bulb." In series a voltmeter blocks the current (its resistance is huge), the bulbs go out, and the meter reads nearly the full battery emf.')}
${check('To measure the current through a resistor, the ammeter should be connected:', ['In series with the resistor', 'In parallel with the resistor', 'Across the battery', 'Either way works'], 0, 'The current must flow through the ammeter, so it goes in series, in the same branch as the resistor.')}`;
      const k = q$(el);
      const cv = el.querySelector('canvas');
      const R = 6;
      const solve = () => {
        const m = k('m').value, E = +k('E').value;
        if (m === 'As') { const I = E / (2 * R); return { m, E, I1: I, I2: I, read: `${tn(I)} A`, ok: true }; }
        if (m === 'Vp') { const I = E / (2 * R); return { m, E, I1: I, I2: I, read: `${tn(I * R)} V`, ok: true }; }
        if (m === 'Ap') { const I = E / R; return { m, E, I1: I, I2: 0, read: `${tn(I)} A (bulb 2 shorted)`, ok: false }; }
        return { m, E, I1: 0, I2: 0, read: `≈ ${E} V (current stopped)`, ok: false };
      };
      const st = stage(cv, 0.48, (ctx, w, h) => {
        bg(ctx, w, h);
        const s = solve(), x0 = w * 0.1, x1 = w * 0.5, y0 = h * 0.2, y1 = h * 0.8, x2 = w * 0.68;
        cc(ctx, 'bat', x0, y0, x0, y1, { label: `${s.E} V`, off: 32 });
        cc(ctx, 'bulb', x0, y0, x1, y0, { glow: (s.I1 * s.I1 * R) / 24, label: 'bulb 1', off: -30 });
        cc(ctx, 'bulb', x1, y0, x1, y1, { glow: (s.I2 * s.I2 * R) / 24, label: 'bulb 2', off: 36 });
        const xm = (x0 + x1) / 2;
        if (s.m === 'As' || s.m === 'Vs') cc(ctx, s.m[0], x0, y1, x1, y1, { label: s.m === 'As' ? 'in series' : 'in series ✗', off: 30, lc: col(s.ok ? '--good' : '--bad') });
        else {
          wire(ctx, [[x0, y1], [x1, y1]]);
          wire(ctx, [[x1, y0], [x2, y0]]); wire(ctx, [[x1, y1], [x2, y1]]);
          cc(ctx, s.m[0], x2, y0, x2, y1, { label: s.ok ? 'across bulb 2' : 'across ✗', off: -52, lc: col(s.ok ? '--good' : '--bad') });
          ctx.fillStyle = col('--text'); [[x1, y0], [x1, y1]].forEach((p) => { ctx.beginPath(); ctx.arc(p[0], p[1], 4, 0, 7); ctx.fill(); });
        }
        tag(ctx, `reads ${s.read}`, xm - 70, (y0 + y1) / 2 - 10, { color: col(s.ok ? '--good' : '--bad') });
        const verdict = { As: 'Ideal ammeter (0 Ω) in series: adds no resistance, carries the loop current.', Vp: 'Ideal voltmeter (∞ Ω) in parallel: draws no current, sees bulb 2\'s ΔV.', Ap: 'Ammeter (0 Ω) in parallel = a short: current bypasses bulb 2.', Vs: 'Voltmeter (∞ Ω) in series = an open switch: no current anywhere.' }[s.m];
        text(ctx, verdict, w * 0.5, h * 0.95, { size: 12, color: col(s.ok ? '--good' : '--bad'), weight: 600 });
      });
      function sync() {
        const s = solve();
        k('E-v').textContent = s.E + ' V';
        k('read').textContent = s.read;
        const d = (I) => (I < 1e-9 ? 'off' : `${tn(I)} A, ${tn(I * I * R)} W`);
        k('b1').textContent = d(s.I1); k('b2').textContent = d(s.I2);
        st.request();
      }
      ['m', 'E'].forEach((x) => k(x).addEventListener('input', sync));
      sync();
      return () => st.destroy();
    },
    quiz: [
      { q: 'What are the ideal resistances of an ammeter and a voltmeter?', opts: ['Ammeter: zero; voltmeter: infinite', 'Ammeter: infinite; voltmeter: zero', 'Both zero', 'Both infinite'], ans: 0,
        why: 'An ammeter sits in series, so it must add no resistance. A voltmeter sits in parallel, so it must draw no current. Either way the circuit is undisturbed.' },
      { q: 'Which meter, placed at position 1, 2, or 3, correctly measures the current through R₂?', fig: svg(380, 180,
          sc('bat', 40, 30, 40, 150, { label: 'ε', off: 26 }) + ln(40, 30, 180, 30) + sc('A', 180, 30, 220, 30, { label: '1', off: -20 }) + ln(220, 30, 340, 30) + ln(40, 150, 340, 150) +
          sc('R', 140, 30, 140, 150, { label: 'R₁', off: 22 }) + sc('R', 260, 30, 260, 95, { label: 'R₂', off: -22 }) + sc('A', 260, 95, 260, 150, { label: '2', off: 22 }) +
          sc('A', 340, 30, 340, 150, { label: '3', off: -22 }) + dot(260, 30) + dot(260, 150)),
        opts: ['Position 2, in series in R₂\'s branch', 'Position 1, on the top wire', 'Position 3, in parallel with R₂', 'Any of them, since all ammeters read the same current'], ans: 0,
        why: 'Only meter 2 is in series with R₂ alone. Meter 1 carries the current of both the R₂ and meter-3 branches, and meter 3 is a parallel path that would short out R₂.' },
      { q: 'A student mistakenly connects a voltmeter in series with a bulb and a battery. What happens?', opts: ['The bulb goes out and the voltmeter reads about the battery\'s emf', 'The bulb stays lit and the voltmeter reads the bulb\'s voltage', 'The voltmeter burns out from the large current', 'The bulb gets brighter'], ans: 0,
        why: 'The voltmeter\'s huge resistance stops the current (bulb dark). With almost no current, there is no IR drop across the bulb, so nearly all of ε appears across the voltmeter.' },
      { q: 'Two bulbs are in series with a battery. An ammeter is mistakenly connected in parallel with bulb B. What happens?', fig: svg(320, 170,
          sLoop(50, 40, 220, 140, { left: [['bat', { label: 'ε', off: 26 }]], top: [['bulb', { label: 'A', off: -24 }]], right: [['bulb', { label: 'B', off: 24 }]] }) + ln(220, 40, 285, 40) + ln(220, 140, 285, 140) + sc('A', 285, 40, 285, 140) + dot(220, 40) + dot(220, 140)),
        opts: ['B goes out and A gets brighter', 'Both bulbs go out', 'Nothing changes; it just measures current', 'A goes out and B gets brighter'], ans: 0,
        why: 'A near-zero-resistance ammeter across B is a short circuit: current bypasses B, R<sub>eq</sub> drops to just A, so more current flows through A and A brightens.' },
      (rng) => { const E = rng.pick([6, 9, 12, 18]), R1 = rng.pick([1, 2, 3]), R2 = rng.pick([3, 4, 6]), I = E / (R1 + R2), V2 = I * R2;
        return { q: 'The meters shown are ideal. What do the ammeter and the voltmeter read?', fig: svg(320, 180,
            sLoop(50, 40, 230, 150, { left: [['bat', { label: `${E} V`, off: 30 }]], top: [['R', { label: `${R1} Ω`, off: -20 }]], right: [['R', { label: `${R2} Ω`, off: 24 }]], bottom: [['A', { off: 22 }]] }) +
            ln(230, 40, 290, 40) + ln(230, 150, 290, 150) + sc('V', 290, 40, 290, 150) + dot(230, 40) + dot(230, 150)),
          opts: [`${fm(I)} A and ${fm(V2)} V`, `${fm(E / R2)} A and ${E} V`, `${fm(I)} A and ${E} V`, `${fm(E / R1)} A and ${fm(E - V2)} V`], ans: 0,
          why: `Ideal meters do not change the circuit: \\(I = ${E}/(${R1}+${R2}) = ${fm(I)}\\) A through the ammeter, and the voltmeter across the ${R2} Ω resistor reads \\(IR = ${fm(V2)}\\) V.` }; },
      { q: 'A real ammeter has a small but non-negligible resistance. Inserting it in a series circuit makes the current it reads:', opts: ['Slightly smaller than the current without the meter', 'Slightly larger than the current without the meter', 'Exactly the same as without the meter', 'Zero'], ans: 0,
        why: 'The meter\'s resistance adds to R<sub>eq</sub>, so the current drops a little. That is why ideal ammeters have zero resistance.' },
      { q: 'A voltmeter with a fairly <b>low</b> resistance is connected across one of two equal resistors in series. Compared with the true ΔV before connecting it, the reading is:', opts: ['Lower, because the meter draws current and lowers the parallel resistance', 'Higher, because the meter adds resistance', 'The same, since voltmeters never affect circuits', 'Zero'], ans: 0,
        why: 'The meter forms a parallel branch with the resistor, lowering that section\'s resistance, so it gets a smaller share of ε. Ideal voltmeters have infinite resistance to avoid this.' },
      { q: 'To measure the potential difference across a bulb, the voltmeter leads should be connected:', opts: ['To the two ends of the bulb, in parallel with it', 'In series, between the bulb and the battery', 'Across the ammeter', 'One lead to the bulb, one to ground anywhere'], ans: 0,
        why: 'A potential difference is between two points, so the voltmeter compares the potentials at the bulb\'s two terminals: a parallel connection.' },
    ],
  };

  /* ===================================================================== */
  /* 25. Capacitor combinations                                             */
  /* ===================================================================== */
  C['ci-cap-combos'] = {
    id: 'ci-cap-combos',
    title: 'Capacitors in combination',
    builds: 'You know \\(Q = C\\Delta V\\) for one capacitor, and from series and parallel resistors you know what each arrangement shares. Apply the same sharing rules to capacitors: <b>parallel shares ΔV, series shares Q</b>, and the formulas come out "flipped" compared with resistors.',
    big: '<b>Parallel</b> capacitors have the <b>same ΔV</b> and their capacitances <b>add</b>: \\(C_{eq} = C_1 + C_2\\). <b>Series</b> capacitors carry the <b>same charge</b> and combine by reciprocals: \\(1/C_{eq} = 1/C_1 + 1/C_2\\). (The reverse of resistors.)',
    core: ['c-capcombo'],
    lesson: 'u2-capacitor-combos',
    teach(el) {
      el.innerHTML = `
<p class="lead">Capacitors combine by the same sharing logic as resistors, but because capacitance measures how much charge you can store per volt, the formulas swap places.</p>
<ul>
<li><b>Parallel → same ΔV, charges add.</b> Each capacitor sits across the battery: \\(Q_{tot} = C_1\\Delta V + C_2\\Delta V\\), so \\(C_{eq} = C_1 + C_2\\). Physically, it is like one capacitor with more plate area (\\(C = \\varepsilon_0 A/d\\)).</li>
<li><b>Series → same Q, voltages add.</b> Charge pushed onto one plate induces an equal and opposite charge on the facing plate, all the way down the chain, so every capacitor holds the same Q. Then \\(\\Delta V_{tot} = Q/C_1 + Q/C_2\\):</li>
</ul>
${eq('\\[ \\text{parallel: } C_{eq} = C_1 + C_2 \\qquad \\text{series: } \\frac{1}{C_{eq}} = \\frac{1}{C_1} + \\frac{1}{C_2} \\]', 'In series the <em>smaller</em> capacitor gets the <em>larger</em> share of the voltage (ΔV = Q/C with the same Q), and C<sub>eq</sub> is less than either capacitor.')}
<div class="sim">
  <canvas></canvas>
  <div class="sim-controls">
    <label>Connection <select data-k="mode"><option value="s">Series</option><option value="p">Parallel</option></select></label>
    ${sl('C1', 'C₁', 1, 10, 1, 2)}
    ${sl('C2', 'C₂', 1, 10, 1, 6)}
    ${sl('V', 'ε', 0, 12, 1, 12)}
  </div>
  <div class="sim-readout"><span>C<sub>eq</sub> = <b data-k="Ceq"></b></span><span>Q from battery = <b data-k="Qt"></b></span><span>Capacitor 1: <b data-k="c1"></b></span><span>Capacitor 2: <b data-k="c2"></b></span></div>
  <div class="sim-caption">The + and − signs on each plate show the stored charge. In series both capacitors always hold the same charge and their voltages add to ε. Switch to parallel: now both see the full ε, and the bigger capacitor stores more charge.</div>
</div>
${call('mistake', 'Common mistake', '"Capacitors combine like resistors: series adds." It is the other way around. Series capacitors act like one capacitor with a <em>larger plate gap</em>, so C<sub>eq</sub> goes <em>down</em>; parallel acts like <em>more plate area</em>, so C<sub>eq</sub> goes up.')}
${check('A 3 µF and a 6 µF capacitor are connected in series. What is C<sub>eq</sub>?', ['2 µF', '9 µF', '4.5 µF', '18 µF'], 0, '\\(1/C_{eq} = 1/3 + 1/6 = 1/2\\), so \\(C_{eq} = 2\\) µF, smaller than either one.')}`;
      const k = q$(el);
      const cv = el.querySelector('canvas');
      const solve = () => {
        const ser = k('mode').value === 's', C1 = +k('C1').value, C2 = +k('C2').value, V = +k('V').value;
        const Ceq = ser ? (C1 * C2) / (C1 + C2) : C1 + C2;
        const Qt = Ceq * V;
        const Q1 = ser ? Qt : C1 * V, Q2 = ser ? Qt : C2 * V;
        return { ser, C1, C2, V, Ceq, Qt, Q1, Q2, V1: Q1 / C1, V2: Q2 / C2 };
      };
      const st = stage(cv, 0.48, (ctx, w, h) => {
        bg(ctx, w, h);
        const s = solve(), x0 = w * 0.1, y0 = h * 0.2, y1 = h * 0.8;
        cc(ctx, 'bat', x0, y0, x0, y1, { label: `${s.V} V`, off: 32 });
        const info = (x, y, i, align) => {
          text(ctx, `C${'₁₂'[i]} = ${i ? s.C2 : s.C1} µF`, x, y, { size: 12, weight: 700, align });
          text(ctx, `Q = ${tn(i ? s.Q2 : s.Q1)} µC`, x, y + 16, { size: 12, align, color: col('--pos') });
          text(ctx, `ΔV = ${tn(i ? s.V2 : s.V1)} V`, x, y + 32, { size: 12, align, color: col('--accent') });
        };
        if (s.ser) {
          const x1 = w * 0.5;
          cc(ctx, 'cap', x0, y0, x1, y0, { q: s.Q1 / 60 });
          cc(ctx, 'cap', x1, y0, x1, y1, { q: s.Q2 / 60 });
          wire(ctx, [[x0, y1], [x1, y1]]);
          info((x0 + x1) / 2, y0 + 36, 0, 'center'); info(x1 + 30, (y0 + y1) / 2 - 16, 1, 'left');
          text(ctx, 'same Q on each', (x0 + x1) / 2, y1 + 20, { size: 12, color: col('--muted') });
        } else {
          const xa = w * 0.34, xb = w * 0.6;
          wire(ctx, [[x0, y0], [xb, y0]]); wire(ctx, [[x0, y1], [xb, y1]]);
          cc(ctx, 'cap', xa, y0, xa, y1, { q: s.Q1 / 60 }); cc(ctx, 'cap', xb, y0, xb, y1, { q: s.Q2 / 60 });
          info(xa + 30, (y0 + y1) / 2 - 16, 0, 'left'); info(xb + 30, (y0 + y1) / 2 - 16, 1, 'left');
          text(ctx, 'same ΔV across each', (x0 + xb) / 2, y1 + 20, { size: 12, color: col('--muted') });
        }
        tag(ctx, `Ceq = ${tn(s.Ceq)} µF`, w * 0.8, h * 0.08, { color: col('--accent') });
      });
      function sync() {
        const s = solve();
        k('C1-v').textContent = s.C1 + ' µF'; k('C2-v').textContent = s.C2 + ' µF'; k('V-v').textContent = s.V + ' V';
        k('Ceq').textContent = tn(s.Ceq) + ' µF'; k('Qt').textContent = tn(s.Qt) + ' µC';
        k('c1').textContent = `${tn(s.Q1)} µC, ${tn(s.V1)} V`; k('c2').textContent = `${tn(s.Q2)} µC, ${tn(s.V2)} V`;
        st.request();
      }
      ['mode', 'C1', 'C2', 'V'].forEach((x) => k(x).addEventListener('input', sync));
      sync();
      return () => st.destroy();
    },
    quiz: [
      (rng) => { const a = rng.pick([2, 3, 4, 5]), b = rng.pick([6, 8, 10, 12]), Ce = a + b;
        return { q: `A ${a} µF and a ${b} µF capacitor are connected in parallel. What is the equivalent capacitance?`, opts: nopts(Ce, [(a * b) / (a + b), (a + b) / 2, Math.abs(b - a)], 'µF'), ans: 0, why: `Parallel capacitances add: ${a} + ${b} = ${Ce} µF (like adding plate area).` }; },
      (rng) => { const [a, b] = rng.pick([[3, 6], [4, 12], [6, 12], [2, 8], [10, 15], [12, 24]]), Ce = (a * b) / (a + b);
        return { q: `A ${a} µF and a ${b} µF capacitor are connected in series. What is the equivalent capacitance?`, opts: nopts(Ce, [a + b, (a + b) / 2, b - a], 'µF'), ans: 0, why: `\\(1/C_{eq} = 1/${a} + 1/${b}\\), so \\(C_{eq} = ${a}\\cdot${b}/(${a}+${b}) = ${fm(Ce)}\\) µF, less than the smaller one.` }; },
      { q: 'Two different capacitors are connected in series to a battery. Which quantity must be the same for both?', opts: ['The charge on each', 'The potential difference across each', 'The energy stored in each', 'All of these'], ans: 0,
        why: 'Charge placed on one plate induces equal and opposite charge on the next, down the chain, so series capacitors hold the same Q. Their ΔV = Q/C differ if C differs.' },
      { q: 'Two different capacitors are connected in parallel to a battery. Which quantity must be the same for both?', opts: ['The potential difference across each', 'The charge on each', 'The energy stored in each', 'None of these'], ans: 0,
        why: 'Both connect directly across the same two points, so they share ΔV. The one with larger C stores more charge (Q = CΔV).' },
      { q: 'A 2 µF and a 4 µF capacitor are in series with a 12 V battery. What is the potential difference across the 2 µF capacitor?', fig: svg(300, 160, sLoop(60, 40, 240, 130, { left: [['bat', { label: '12 V', off: 30 }]], top: [['cap', { label: '2 µF', off: -22 }], ['cap', { label: '4 µF', off: -22 }]] })),
        opts: ['8 V', '4 V', '6 V', '12 V'], ans: 0,
        why: 'C<sub>eq</sub> = (2·4)/(2+4) = 4/3 µF, so Q = (4/3)(12) = 16 µC on each. ΔV = Q/C = 16/2 = 8 V on the 2 µF (and 4 V on the 4 µF). The smaller capacitor takes the larger voltage.' },
      (rng) => { const [c1, c2] = rng.pick([[2, 4], [1, 5], [3, 3], [2, 10]]), c3 = c1 + c2, Ce = (c3 * c3) / (2 * c3);
        return { q: `C₁ = ${c1} µF and C₂ = ${c2} µF are in parallel, and that pair is in series with C₃ = ${c3} µF. What is the equivalent capacitance?`, fig: svg(340, 170,
            ln(40, 30, 40, 140) + sc('bat', 40, 30, 40, 140, { label: 'ε', off: 26 }) + ln(40, 30, 160, 30) + ln(160, 30, 160, 50) + ln(160, 120, 160, 140) + ln(40, 140, 160, 140) +
            ln(125, 50, 195, 50) + ln(125, 120, 195, 120) + sc('cap', 125, 50, 125, 120, { label: 'C₁', off: 24 }) + sc('cap', 195, 50, 195, 120, { label: 'C₂', off: -24 }) +
            ln(160, 30, 300, 30) + sc('cap', 300, 30, 300, 140, { label: 'C₃', off: -24 }) + ln(160, 140, 300, 140)),
          opts: nopts(Ce, [c1 + c2 + c3, (c1 * c2) / (c1 + c2) + c3, c3 * 2], 'µF'), ans: 0,
          why: `Parallel first: C₁ + C₂ = ${c3} µF. Then in series with ${c3} µF: \\(C_{eq} = ${c3}\\cdot${c3}/(${c3}+${c3}) = ${fm(Ce)}\\) µF.` }; },
      { q: 'The equivalent capacitance of several capacitors in series is:', opts: ['Less than the smallest capacitance', 'Greater than the largest capacitance', 'Equal to the sum', 'Equal to the average'], ans: 0,
        why: 'Series capacitors behave like one capacitor with a wider plate gap: \\(1/C_{eq} = \\sum 1/C_i\\) is larger than any single \\(1/C_i\\), so C<sub>eq</sub> is smaller than every one.' },
      { q: 'Why does connecting two identical capacitors in parallel double the capacitance?', opts: ['It is equivalent to one capacitor with twice the plate area', 'It halves the plate separation', 'It doubles the voltage across each', 'It doubles the dielectric constant'], ans: 0,
        why: 'C = ε₀A/d. Side by side, the two pairs of plates act as one capacitor with twice the area at the same separation and the same ΔV, so twice the charge per volt.' },
      (rng) => { const C1 = rng.pick([2, 4, 5, 10]), V = rng.pick([6, 10, 12]), U = 0.5 * 2 * C1 * V * V;
        return { q: `Two identical ${C1} µF capacitors are connected in parallel across a ${V} V battery. What is the total energy stored? (U = ½CΔV²)`, opts: nopts(U, [U / 4, U / 2, 2 * U], 'µJ'), ans: 0,
          why: `In parallel C<sub>eq</sub> = ${2 * C1} µF, and both have the full ${V} V. \\(U = \\tfrac12 (${2 * C1})(${V})^2 = ${fm(U)}\\) µJ.` }; },
    ],
  };

  /* ===================================================================== */
  /* 26. RC circuits                                                        */
  /* ===================================================================== */
  // tiny graph figure helper for RC quiz items: f maps 0..1 → 0..1
  const miniG = (fs, labels, yl) => svg(380, 125, fs.map((f, i) => {
    const x = 15 + i * (360 / fs.length);
    const W = 360 / fs.length - 25;
    return ln(x, 100, x + W, 100) + ln(x, 100, x, 12) + tx(x + W - 4, 112, 't', { s: 11, c: 'var(--muted)' }) + tx(x + 12, 10, yl, { s: 11, c: 'var(--muted)' }) + tx(x + W / 2, 116, labels[i], { s: 12 }) +
      pl(Array.from({ length: 41 }, (_, j) => [x + (j / 40) * W, 100 - 80 * f(j / 40)]), 'var(--accent)', 2.5);
  }).join(''));

  C['ci-rc'] = {
    id: 'ci-rc',
    title: 'RC circuits',
    builds: 'A capacitor stores \\(Q = C\\Delta V\\), and the loop rule fixes how the battery\'s ε is shared. Put a resistor and capacitor in series and the loop rule \\(\\varepsilon = IR + Q/C\\) tells the whole story of how it fills up.',
    big: 'An <b>uncharged</b> capacitor acts like a <b>wire</b> (ΔV<sub>C</sub> = 0, so I starts at ε/R). A <b>fully charged</b> capacitor acts like a <b>break</b> (I = 0, ΔV<sub>C</sub> = ε). In between, Q and ΔV<sub>C</sub> rise and I falls exponentially, with time constant <b>τ = RC</b>.',
    core: ['c-rc'],
    lesson: 'u2-rc',
    teach(el) {
      el.innerHTML = `
<p class="lead">Close the switch on a resistor and an empty capacitor, and the current starts large, then fades away. Everything follows from the loop rule \\(\\varepsilon = IR + Q/C\\).</p>
<ul>
<li><b>Just after closing:</b> Q = 0, so ΔV<sub>C</sub> = 0. The capacitor acts like a <b>wire</b>, all of ε is across R, and \\(I_0 = \\varepsilon/R\\).</li>
<li><b>As it fills:</b> ΔV<sub>C</sub> = Q/C grows, leaving less for R, so the current shrinks, so it fills more slowly. Fast at first, then leveling off.</li>
<li><b>Long after:</b> ΔV<sub>C</sub> = ε, no ΔV is left for R, and I = 0. The capacitor acts like a <b>break</b>, holding \\(Q_{max} = C\\varepsilon\\).</li>
<li><b>Discharging</b> through R (battery removed): Q, ΔV<sub>C</sub> and I all fade to zero, and the current flows the <em>opposite</em> way.</li>
</ul>
${eq('\\[ \\tau = RC \\]', 'After one time constant a charging capacitor reaches about 63% of its final charge; a discharging one falls to about 37%. After about 5τ it is essentially done. Bigger R (less current) or bigger C (more charge to move) means slower.')}
<div class="sim">
  <canvas></canvas>
  <div class="sim-controls">
    <button class="btn small" data-k="chg">Switch to a: charge</button><button class="btn small" data-k="dis">Switch to b: discharge</button>
    ${sl('R', 'R', 1, 10, 1, 5)}
    ${sl('C', 'C', 100, 1000, 100, 400)}
  </div>
  <div class="sim-readout"><span>τ = RC = <b data-k="tau"></b></span><span>Q = <b data-k="Q"></b></span><span>I = <b data-k="I"></b></span><span>ΔV<sub>C</sub> = <b data-k="Vc"></b></span></div>
  <div class="sim-caption">ε = 9 V. Time on the graphs is in seconds, marked in units of τ; the animation plays every run in about 6 s whatever τ is. Charging: Q and ΔV<sub>C</sub> rise toward Cε and ε while I decays from ε/R. Discharging: all three decay, and I is negative (reversed). No charge ever crosses the gap between the plates.</div>
</div>
${call('mistake', 'Common mistake', '"The current through a charging capacitor\'s branch increases as it charges." It is the other way: the current is largest at the instant the switch closes and decreases to zero as the capacitor fills.')}
${call('ap', 'On the AP exam', 'Most RC questions are about the two limits. Just after the switch: replace each uncharged capacitor with a wire. Long after: replace each charged capacitor with a gap, then solve the resistor circuit.')}`;
      const k = q$(el);
      const cv = el.querySelector('canvas');
      const E = 9;
      let mode = 'c', t = 0, q0 = 0, ph = 0;
      const tau = () => (+k('R').value * 1e3) * (+k('C').value * 1e-6);
      const Qmax = () => +k('C').value * 1e-6 * E;
      const Qf = (tt) => (mode === 'c' ? Qmax() + (q0 - Qmax()) * Math.exp(-tt / tau()) : q0 * Math.exp(-tt / tau()));
      const If = (tt) => (E * (mode === 'c' ? 1 : 0) - Qf(tt) / (+k('C').value * 1e-6)) / (+k('R').value * 1e3);
      const st = stage(cv, 0.56, (ctx, w, h) => {
        bg(ctx, w, h);
        const Rk = +k('R').value, Cu = +k('C').value, ta = tau(), Q = Qf(t), I = If(t), I0 = E / (Rk * 1e3);
        const xL = w * 0.07, xR = w * 0.4, yT = h * 0.2, yB = h * 0.84, xp = w * 0.2, d = w * 0.06;
        const a = [xp - d, yT], b = [xp - d * 0.72, yT + d * 0.72];
        // dots (current path) under components
        if (Math.abs(I) > I0 * 0.01) {
          const yc = (yT + yB) / 2, skip = (x, y) => Math.abs(x - xR) < 4 && Math.abs(y - yc) < 9;
          const pathC = [[xL, yB], [xL, yT], a, [xp, yT], [xR, yT], [xR, yB], [xL, yB]];
          const pathD = [[xR, yB], [xR, yT], [xp, yT], b, [b[0], yB], [xR, yB]];
          dots(ctx, mode === 'c' ? pathC : pathD, ph, 22, col('--pos'), 3, skip);
        }
        cc(ctx, 'bat', xL, yT, xL, yB, { label: `${E} V`, off: 30 });
        wire(ctx, [[xL, yT], a]);
        wire(ctx, [b, [b[0], yB]]);
        const blade = mode === 'c' ? a : b;
        wire(ctx, [[xp, yT], blade], col('--text'), 3);
        ctx.fillStyle = col('--text'); [a, b, [xp, yT]].forEach((p) => { ctx.beginPath(); ctx.arc(p[0], p[1], 3.5, 0, 7); ctx.fill(); });
        text(ctx, 'a', a[0] - 2, a[1] - 13, { size: 12, weight: 700, color: col('--accent') }); text(ctx, 'b', b[0] - 12, b[1] + 4, { size: 12, weight: 700, color: col('--accent') });
        cc(ctx, 'R', xp, yT, xR, yT, { label: `${Rk} kΩ`, off: -22 });
        cc(ctx, 'cap', xR, yT, xR, yB, { q: Q / (1000e-6 * E), label: `${Cu} µF`, off: -40 });
        wire(ctx, [[xL, yB], [xR, yB]]);
        // graphs
        const gx = w * 0.53, gw = w * 0.44, gh = h * 0.24, xMax = 5 * ta;
        const T = Math.min(t, xMax);
        [[0, 'Q (mC)', 0, Qmax() * 1e3, (tt) => Qf(tt) * 1e3, '--pos'], [1, 'I (mA)', -I0 * 1e3, I0 * 1e3, (tt) => If(tt) * 1e3, '--accent'], [2, 'ΔVc (V)', 0, E, (tt) => Qf(tt) / (Cu * 1e-6), '--good']].forEach(([i, lab, lo, hi, f, c]) => {
          const box = { x: gx, y: h * 0.06 + i * (gh + h * 0.07), w: gw, h: gh };
          const ax = axes(ctx, box, { xMax, yMin: lo, yMax: hi, yLabel: lab });
          for (let n = 1; n <= 5; n++) { ctx.setLineDash([2, 4]); wire(ctx, [[ax.X(n * ta), box.y], [ax.X(n * ta), box.y + box.h]], rgba(col('--muted'), 0.4), 1); ctx.setLineDash([]); }
          ctx.strokeStyle = col(c); ctx.lineWidth = 2.5; ctx.beginPath();
          for (let j = 0; j <= 80; j++) { const tt = (T * j) / 80; const px = ax.X(tt), py = ax.Y(f(tt)); if (j) ctx.lineTo(px, py); else ctx.moveTo(px, py); }
          ctx.stroke();
          if (i === 2) for (let n = 1; n <= 5; n++) text(ctx, `${n}τ`, ax.X(n * ta), box.y + box.h + 9, { size: 10, color: col('--muted') });
        });
        text(ctx, `τ = RC = ${tn(ta)} s`, gx + gw, h * 0.985, { align: 'right', size: 11, color: col('--muted') });
      });
      function sync() {
        k('R-v').textContent = k('R').value + ' kΩ'; k('C-v').textContent = k('C').value + ' µF';
        const Q = Qf(t), I = If(t);
        k('tau').textContent = tn(tau()) + ' s'; k('Q').textContent = tn(Q * 1e3) + ' mC';
        k('I').textContent = (Math.abs(I) < 1e-9 ? '0' : tn(I * 1e3)) + ' mA'; k('Vc').textContent = tn(Q / (+k('C').value * 1e-6)) + ' V';
        st.request();
      }
      const flip = (m) => { q0 = Qf(t); mode = m; t = still() ? 5 * tau() : 0; sync(); };
      k('chg').addEventListener('click', () => flip('c'));
      k('dis').addEventListener('click', () => flip('d'));
      ['R', 'C'].forEach((x) => k(x).addEventListener('input', () => { q0 = Math.min(Qf(t), Qmax()); t = still() ? 5 * tau() : 0; sync(); }));
      if (still()) t = 1.2 * tau();
      sync();
      const stop = still() ? () => {} : loop((dt) => {
        const ta = tau();
        if (t < 5 * ta) t = Math.min(5 * ta, t + (dt * ta) / 1.2);
        const I0 = E / (+k('R').value * 1e3);
        ph += (If(t) / I0) * 60 * dt;
        sync();
      });
      return () => { stop(); st.destroy(); };
    },
    quiz: [
      { q: 'An uncharged capacitor is in series with a resistor R and a battery ε. Immediately after the switch is closed, the current is:', opts: ['ε/R, as if the capacitor were a wire', 'Zero, as if the capacitor were a break', 'ε/(2R)', 'It depends on C'], ans: 0,
        why: 'With Q = 0, ΔV<sub>C</sub> = Q/C = 0, so the whole ε is across R: \\(I_0 = \\varepsilon/R\\). An empty capacitor behaves like a wire.' },
      { q: 'A long time after the switch is closed in a series RC circuit, which is true?', opts: ['The current is zero and ΔV across the capacitor equals ε', 'The current is ε/R and ΔV across the capacitor is zero', 'The current is ε/R and ΔV across the capacitor equals ε', 'The capacitor discharges back through the battery'], ans: 0,
        why: 'Charging continues until ΔV<sub>C</sub> = ε. Then nothing is left across R, so I = 0: a fully charged capacitor acts like a break.' },
      (rng) => { const R = rng.pick([2, 5, 10, 20]), Cu = rng.pick([100, 200, 500]), ta = R * 1e3 * Cu * 1e-6;
        return { q: `What is the time constant of a ${R} kΩ resistor in series with a ${Cu} µF capacitor?`, opts: nopts(ta, [ta * 1000, ta / 1000, R / Cu], 's'), ans: 0, why: `\\(\\tau = RC = (${R}\\times10^3\\ \\Omega)(${Cu}\\times10^{-6}\\ \\text{F}) = ${fm(ta)}\\) s. Watch the k and µ prefixes.` }; },
      { q: 'Which graph shows the current in a series RC circuit while the capacitor charges?', fig: miniG([(x) => 1 - Math.exp(-5 * x), (x) => Math.exp(-5 * x), (x) => x], ['1', '2', '3'], 'I'),
        opts: ['Graph 2: starts at ε/R and decays toward zero', 'Graph 1: rises from zero toward a maximum', 'Graph 3: increases steadily', 'None; the current is constant'], ans: 0,
        why: 'The current is largest when the capacitor is empty and falls as ΔV<sub>C</sub> grows, approaching zero. Graph 1 is the shape of Q or ΔV<sub>C</sub> while charging.' },
      { q: 'In the circuit shown, the capacitor is initially uncharged. What is the current from the battery just after the switch closes, and a long time later?', fig: svg(340, 180,
          ln(40, 30, 40, 150) + sc('bat', 40, 30, 40, 150, { label: 'ε', off: 26 }) + sc('R', 40, 30, 180, 30, { label: 'R₁', off: -20 }) + ln(180, 30, 280, 30) +
          sc('R', 180, 30, 180, 150, { label: 'R₂', off: 26 }) + sc('cap', 280, 30, 280, 150, { label: 'C', off: -24 }) + ln(40, 150, 280, 150)),
        opts: ['Just after: ε/R₁; long after: ε/(R₁+R₂)', 'Just after: ε/(R₁+R₂); long after: ε/R₁', 'Just after: zero; long after: ε/(R₁+R₂)', 'Just after: ε/R₁; long after: zero'], ans: 0,
        why: 'Initially the empty capacitor is a wire that shorts R₂, leaving only R₁: I = ε/R₁. Once charged it is a break, so current flows through R₁ and R₂ in series: I = ε/(R₁+R₂).' },
      { q: 'A charged capacitor is discharged through a resistor. Compared with the charging current, the discharge current:', opts: ['Flows in the opposite direction and decays exponentially', 'Flows in the same direction and increases', 'Is constant until the capacitor is empty', 'Is zero, since there is no battery'], ans: 0,
        why: 'The capacitor now acts as the source, pushing charge out of its + plate, the reverse of how it was filled. As it loses charge its voltage drops, so the current fades.' },
      { q: 'One time constant after charging begins, the charge on the capacitor is about:', opts: ['63% of its final value', '37% of its final value', '50% of its final value', '100% of its final value'], ans: 0,
        why: '\\(Q = Q_{max}(1 - e^{-t/RC})\\); at t = RC that is \\(1 - e^{-1} \\approx 0.63\\). (During discharge it falls to 37% after one τ.)' },
      { q: 'The resistance in a charging RC circuit is doubled. Which is true?', opts: ['The initial current halves, charging takes longer, and the final charge is unchanged', 'The initial current doubles and the final charge doubles', 'The final charge halves', 'Nothing changes because the capacitor is the same'], ans: 0,
        why: 'I₀ = ε/R halves; τ = RC doubles so charging is slower; but the final charge Q = Cε does not depend on R.' },
      { q: 'A bulb is in series with an uncharged capacitor and a battery. The switch is closed. What does the bulb do?', fig: svg(300, 160, sLoop(60, 40, 240, 130, { left: [['bat', { label: 'ε', off: 26 }]], top: [['bulb', { label: 'bulb', off: -24 }]], right: [['cap', { label: 'C', off: -22 }]], bottom: [['sw', { label: 'S', off: 22 }]] })),
        opts: ['Lights brightly at first, then dims and goes out', 'Stays dark, since current cannot pass through a capacitor', 'Starts dim and gets brighter', 'Lights steadily as long as the switch is closed'], ans: 0,
        why: 'The current is ε/R at first (bright), then decays to zero as the capacitor charges. Charge never crosses the gap; it piles onto one plate and leaves the other.' },
      (rng) => { const Cu = rng.pick([10, 20, 47, 100]), V = rng.pick([6, 9, 12]), Q = Cu * V;
        return { q: `A ${Cu} µF capacitor is charged through a resistor by a ${V} V battery. What is the charge on the capacitor a long time later?`, opts: nopts(Q, [Cu / V, Q / 2, Q * 0.63], 'µC'), ans: 0, why: `When fully charged, ΔV<sub>C</sub> = ε, so \\(Q = C\\varepsilon = ${Cu}\\ \\mu\\text{F}\\times${V}\\ \\text{V} = ${fm(Q)}\\) µC. R only affects how long it takes.` }; },
    ],
  };
})();
