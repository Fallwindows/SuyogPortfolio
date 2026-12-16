// Mastery path · Thermodynamics: concept content. See path-engine.js for the contract.
(function () {
  'use strict';
  const C = window.PR_PATH_CONCEPTS;
  const PR = window.PR;
  const { col, clamp, rgba, eq, call, check, arrow, text, tag, roundRect, axes, plot, stage, loop, drag, sci } = window.PRKit;
  const q$ = (host) => (k) => host.querySelector(`[data-k="${k}"]`);
  const still = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- shared physics + drawing helpers ----------
  // Canvas sims work in kPa and L, so P·V comes out directly in joules (1 kPa·L = 1 J).
  const R = 8.31, KB = 1.38e-23, AMU = 1.66e-27;
  const minus = (s) => String(s).replace(/-/g, '−');
  const fmtJ = (x) => (Math.abs(x) < 0.5 ? '0' : minus(Math.round(x).toLocaleString('en-US'))) + ' J';
  const sgnJ = (x) => (x > 0.5 ? '+' : '') + fmtJ(x);
  const SUP = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };
  // plain-text number with n significant figures (unicode powers of ten for very big / small values)
  function num(x, n = 3) {
    if (x === 0) return '0';
    const ax = Math.abs(x);
    if (ax >= 1e-3 && ax < 1e6) return minus(String(PR.sig(x, n)));
    let e = Math.floor(Math.log10(ax)), m = PR.sig(x / Math.pow(10, e), n);
    if (Math.abs(m) >= 10) { m = PR.sig(m / 10, n); e += 1; }
    return `${minus(m)} × 10${String(e).split('').map((c) => SUP[c]).join('')}`;
  }
  // Options for a numeric question: correct answer first, then distinct distractors.
  function nopts(ans, cands, f) {
    const out = [f(ans)];
    cands.concat([ans * 2, ans / 2, ans * 4, ans / 4, ans * 3, ans / 3, ans * 10, -ans]).forEach((c) => {
      if (out.length < 4 && isFinite(c)) { const s = f(c); if (!out.includes(s)) out.push(s); }
    });
    const step = Math.abs(ans) * 0.25 || 100;
    for (let k = 1; out.length < 4 && k < 60; k++) { const s = f(ans + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * step); if (!out.includes(s)) out.push(s); }
    return out;
  }
  const gcd = (a, b) => (b ? gcd(b, a % b) : a);
  const frac = (a, b) => { const g = gcd(a, b); a /= g; b /= g; return b === 1 ? String(a) : `${a}/${b}`; };

  // Colour for a temperature from cold (blue) to hot (red).
  const tcol = (T, lo, hi) => { const f = clamp((T - lo) / (hi - lo), 0, 1); return `rgb(${Math.round(40 + 190 * f)},${Math.round(90 + 20 * (1 - Math.abs(f - 0.5) * 2))},${Math.round(220 - 180 * f)})`; };

  // A box of molecules. Each has a random direction and a speed factor f drawn from a
  // Maxwell distribution (rms of f is 1), so speeds really are spread out.
  function gas(n, seed) {
    let a = seed || 7;
    const rnd = () => { a = (a * 16807) % 2147483647; return a / 2147483647; };
    const g = () => Math.sqrt(-2 * Math.log(rnd() || 1e-9)) * Math.cos(2 * Math.PI * rnd());
    return Array.from({ length: n }, () => {
      const t = rnd() * Math.PI * 2, f = Math.sqrt((g() ** 2 + g() ** 2 + g() ** 2) / 3);
      return { x: rnd(), y: rnd(), dx: Math.cos(t) * f, dy: Math.sin(t) * f, f, ph: rnd() * 7, w: 3 + rnd() * 4 };
    });
  }
  function stepGas(ps, dt, speed, box, onWall) {
    if (box.w <= 0 || box.h <= 0) return;
    ps.forEach((p) => {
      p.x += (p.dx * speed * dt) / box.w; p.y += (p.dy * speed * dt) / box.h;
      if (p.x < 0) { p.x = -p.x; p.dx = Math.abs(p.dx); }
      if (p.x > 1) { p.x = 2 - p.x; p.dx = -Math.abs(p.dx); if (onWall) onWall(p); }
      if (p.y < 0) { p.y = -p.y; p.dy = Math.abs(p.dy); }
      if (p.y > 1) { p.y = 2 - p.y; p.dy = -Math.abs(p.dy); }
      p.x = clamp(p.x, 0, 1); p.y = clamp(p.y, 0, 1);
    });
  }
  function drawGas(ctx, ps, box, color, r = 4) {
    ps.forEach((p) => {
      ctx.fillStyle = typeof color === 'function' ? color(p) : color;
      ctx.beginPath(); ctx.arc(box.x + r + p.x * (box.w - 2 * r), box.y + r + p.y * (box.h - 2 * r), r, 0, 7); ctx.fill();
    });
  }
  // Signed energy bars (Q, W, ΔU …). bb leaves ~18 px below for the labels.
  function sbars(ctx, bb, vals, mx) {
    const zero = bb.y + bb.h / 2, gap = bb.w / vals.length, bw = Math.min(38, gap * 0.5);
    ctx.strokeStyle = col('--text'); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(bb.x, zero); ctx.lineTo(bb.x + bb.w, zero); ctx.stroke();
    vals.forEach(([lab, v, c], i) => {
      const x = bb.x + gap * (i + 0.5), hh = (v / mx) * (bb.h / 2 - 18);
      ctx.fillStyle = c; ctx.fillRect(x - bw / 2, hh > 0 ? zero - hh : zero, bw, Math.abs(hh));
      text(ctx, sgnJ(v), x, hh >= 0 ? zero - hh - 9 : zero - hh + 10, { size: 11, weight: 700 });
      text(ctx, lab, x, bb.y + bb.h + 10, { weight: 700, color: c });
    });
  }
  // Tick labels on axes made by axes().
  function ticks(ctx, a, box, xs, ys) {
    ctx.strokeStyle = col('--border'); ctx.lineWidth = 1;
    xs.forEach((v) => { const X = a.X(v); ctx.beginPath(); ctx.moveTo(X, box.y + box.h); ctx.lineTo(X, box.y + box.h + 4); ctx.stroke(); text(ctx, String(v), X, box.y + box.h + 12, { size: 10, color: col('--muted') }); });
    ys.forEach((v) => { const Y = a.Y(v); ctx.beginPath(); ctx.moveTo(box.x - 4, Y); ctx.lineTo(box.x, Y); ctx.stroke(); text(ctx, String(v), box.x - 6, Y, { size: 10, align: 'right', color: col('--muted') }); });
  }
  function dashed(ctx, x1, y1, x2, y2, c, lw = 1.5) {
    ctx.save(); ctx.setLineDash([5, 4]); ctx.strokeStyle = c; ctx.lineWidth = lw;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); ctx.restore();
  }
  function hbar(ctx, x, y, w, f, c, hgt = 14) {
    ctx.fillStyle = col('--surface-2'); roundRect(ctx, x, y, w, hgt, hgt / 2); ctx.fill();
    ctx.fillStyle = c; roundRect(ctx, x, y, Math.max(hgt, w * clamp(f, 0, 1)), hgt, hgt / 2); ctx.fill();
  }

  // Small styled table (the site stylesheet has no table styles).
  const TD = 'style="padding:6px 10px;border-bottom:1px solid var(--border);text-align:left;vertical-align:top"';
  const tbl = (head, rows) => `<div style="overflow-x:auto;margin:12px 0"><table style="border-collapse:collapse;width:100%;font-size:0.92em"><thead><tr>${head.map((h) => `<th ${TD}>${h}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td ${TD}>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;

  // Left-aligned canvas text where "_X" draws X as a subscript (e.g. 'Q_H = 1000 J').
  function stext(ctx, s, x, y, o = {}) {
    const size = o.size || 12, wt = o.weight || 600;
    s.split(/(_[A-Za-z]+)/).forEach((part) => {
      if (!part) return;
      const sub = part[0] === '_', str = sub ? part.slice(1) : part, fs = sub ? Math.round(size * 0.75) : size;
      text(ctx, str, x, y + (sub ? size * 0.3 : 0), Object.assign({}, o, { align: 'left', size: fs, weight: wt }));
      x += ctx.measureText(str).width + (sub ? 1 : 0);
    });
  }

  // ---------- SVG helpers for quiz figures (theme-aware through CSS variables) ----------
  const SVG = (w, h, body) => `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" font-family="Inter, system-ui, sans-serif" font-size="13" role="img">${body}</svg>`;
  const sl = (x1, y1, x2, y2, c = 'var(--text)', w = 2, ex = '') => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${c}" stroke-width="${w}" ${ex}/>`;
  const tx = (x, y, s, o = {}) => `<text x="${x}" y="${y}" fill="${o.c || 'var(--text)'}" font-size="${o.s || 13}" text-anchor="${o.a || 'middle'}"${o.w ? ` font-weight="${o.w}"` : ''}>${s}</text>`;
  function sa(x1, y1, x2, y2, c = 'var(--text)', w = 2) {
    const d = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / d, uy = (y2 - y1) / d, hh = 9;
    const bx = x2 - ux * hh, by = y2 - uy * hh, f = (v) => v.toFixed(1);
    return sl(f(x1), f(y1), f(bx), f(by), c, w) + `<polygon points="${f(x2)},${f(y2)} ${f(bx - uy * hh * 0.5)},${f(by + ux * hh * 0.5)} ${f(bx + uy * hh * 0.5)},${f(by - ux * hh * 0.5)}" fill="${c}"/>`;
  }
  const sax = (x0, y0, x1, y1, xl = 'V', yl = 'P') => sa(x0, y0, x1, y0, 'var(--text)', 1.5) + sa(x0, y0, x0, y1, 'var(--text)', 1.5) + tx(x1 - 2, y0 + 18, xl, { a: 'end' }) + tx(x0 + 8, y1 + 8, yl, { a: 'start' });
  const spath = (pts) => 'M' + pts.map((p) => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' L');
  const curve = (fn, a, b, n = 40) => spath(Array.from({ length: n + 1 }, (_, i) => { const x = a + ((b - a) * i) / n; return [x, fn(x)]; }));
  const dot = (x, y, c = 'var(--text)', r = 4) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
  const box = (x, y, w, h, c = 'var(--text)', fill = 'none', ex = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4" stroke="${c}" stroke-width="2" fill="${fill}" ${ex}/>`;

  // =====================================================================
  // 1. Temperature is molecular motion
  // =====================================================================
  C['th-temp'] = {
    id: 'th-temp',
    title: 'Temperature is molecular motion',
    big: 'Temperature measures the <b>average translational kinetic energy</b> of the molecules: \\(\\bar K = \\tfrac32 k_B T\\), with \\(T\\) in <b>kelvin</b>. Same temperature means same average kinetic energy, whatever the molecule.',
    core: ['t-temp'],
    lesson: 'u4-temperature',
    teach(el) {
      el.innerHTML = `
<p class="lead">A gas at room temperature looks still, but its molecules are flying around at hundreds of metres per second. Temperature is simply a measure of how hard they are moving.</p>
${eq('\\[ \\bar K = \\tfrac32 k_B T \\]', 'where \\(\\bar K\\) = average translational kinetic energy of one molecule (J); \\(k_B = 1.38\\times10^{-23}\\ \\text{J/K}\\); \\(T\\) = absolute temperature in kelvin (\\(T_K = T_{°C} + 273\\)).')}
<ul>
<li><b>Proportional to kelvin temperature.</b> Double \\(T\\) (in K) and the average kinetic energy doubles. At 0 K the molecular motion would stop, which is why nothing can be colder.</li>
<li><b>Speeds are spread out.</b> Temperature fixes the <em>average</em>; at any moment some molecules are slow and some very fast.</li>
<li><b>Speed goes as a square root.</b> From \\(\\tfrac12 m v_{rms}^2 = \\tfrac32 k_BT\\), \\(v_{rms} = \\sqrt{3k_BT/m}\\), so \\(v_{rms} \\propto \\sqrt{T/m}\\). Light molecules move faster at the same temperature, but carry the same average kinetic energy.</li>
</ul>
<div class="sim" data-sim="temp">
  <canvas></canvas>
  <div class="sim-controls">
    <label>Temperature <input type="range" data-k="T" min="50" max="900" step="10" value="300"> <span data-k="Tv"></span></label>
    <label>Gas <select data-k="m"><option value="4">helium (light)</option><option value="40">argon (heavy)</option></select></label>
  </div>
  <div class="sim-readout" data-k="ro"></div>
  <div class="sim-caption">Each molecule is coloured by its own speed (blue slow, red fast). The graph is the spread of speeds; the faint curve is the other gas at the same temperature. Raise T: the whole distribution slides to higher speeds and the average-KE bar grows in proportion. Switch gases: the speeds change, the average KE does not.</div>
</div>
${call('mistake', 'Common mistake', 'Using degrees Celsius. Going from 20 °C to 40 °C does <em>not</em> double the average kinetic energy: in kelvin it goes from 293 K to 313 K, only about 7% more.')}
${call('ap', 'On the AP exam', 'Be ready to compare two gases at the same temperature: same average kinetic energy per molecule, but the lighter one has the larger rms speed.')}
${check('A gas is heated from 200 K to 800 K. Its rms speed…', ['doubles', 'quadruples', 'is multiplied by √2', 'is unchanged'], 0, 'T is multiplied by 4, so v<sub>rms</sub> ∝ √T is multiplied by √4 = 2.')}`;
      const host = el.querySelector('[data-sim="temp"]'), q = q$(host), cv = host.querySelector('canvas');
      const ps = gas(44, 3);
      const vrmsOf = (T, m) => Math.sqrt((3 * KB * T) / (m * AMU));
      const pdf = (v, T, m) => { const a = (m * AMU) / (2 * KB * T); return (4 / Math.sqrt(Math.PI)) * Math.pow(a, 1.5) * v * v * Math.exp(-a * v * v); };
      const peak = (T, m) => pdf(Math.sqrt((2 * KB * T) / (m * AMU)), T, m);
      let bx = { w: 100, h: 100 };
      const st = stage(cv, 0.5, (ctx, w, h) => {
        ctx.clearRect(0, 0, w, h);
        const T = +q('T').value, m = +q('m').value, other = m === 4 ? 40 : 4;
        const name = m === 4 ? 'helium' : 'argon', oname = m === 4 ? 'argon' : 'helium';
        q('Tv').textContent = `${T} K (${T - 273} °C)`;
        const b = { x: 12, y: 12, w: w * 0.44 - 12, h: h - 24 }; bx = b;
        ctx.fillStyle = rgba(tcol(T, 50, 900), 0.1); ctx.fillRect(b.x, b.y, b.w, b.h);
        ctx.strokeStyle = col('--text'); ctx.lineWidth = 2.5; ctx.strokeRect(b.x, b.y, b.w, b.h);
        const vr = vrmsOf(T, m);
        drawGas(ctx, ps, b, (p) => tcol(p.f * vr, 0, 2400), m === 4 ? 4 : 6.5);
        // speed distribution
        const g = { x: w * 0.5 + 8, y: 12, w: w * 0.5 - 24, h: h * 0.52 };
        const vMax = 3600, yMax = 1.12 * Math.max(peak(T, m), peak(T, other));
        const a = axes(ctx, g, { xMax: vMax, yMin: 0, yMax, yLabel: 'number of molecules', xLabel: 'speed →' });
        ticks(ctx, a, g, [0, 1000, 2000, 3000], []);
        plot(ctx, a, (v) => pdf(v, T, other), vMax, rgba(col('--muted'), 0.75), 1.5);
        plot(ctx, a, (v) => pdf(v, T, m), vMax, col('--accent'), 2.5);
        if (vr < vMax) { dashed(ctx, a.X(vr), g.y + 18, a.X(vr), g.y + g.h, col('--pos')); text(ctx, 'v rms', a.X(vr) + 4, g.y + 26, { align: 'left', size: 11, color: col('--pos'), weight: 700 }); }
        text(ctx, `${name} (bold) · ${oname} (faint) · m/s`, g.x + g.w, g.y + g.h + 26, { align: 'right', size: 11, color: col('--muted') });
        // average KE bar
        const K = 1.5 * KB * T, y0 = g.y + g.h + 46;
        stext(ctx, 'Average kinetic energy per molecule, K̄ = (3/2)k_B T', g.x, y0, { size: 11, weight: 600, color: col('--muted') });
        hbar(ctx, g.x, y0 + 10, g.w, T / 900, col('--warn'));
        text(ctx, `${(K * 1e21).toFixed(2)} × 10⁻²¹ J  (same for helium and argon)`, g.x, y0 + 38, { align: 'left', size: 12, weight: 700 });
        q('ro').innerHTML = `<span>T = <b>${T} K</b></span><span>K̄ = <b>${(K * 1e21).toFixed(2)} × 10⁻²¹ J</b></span><span>v<sub>rms</sub> (${name}) = <b>${Math.round(vr)} m/s</b></span><span>v<sub>rms</sub> (${oname}) = <b>${Math.round(vrmsOf(T, other))} m/s</b></span>`;
      });
      const stop = loop((dt) => {
        if (!still()) stepGas(ps, dt, vrmsOf(+q('T').value, +q('m').value) * 0.085, bx);
        st.draw();
      });
      ['T', 'm'].forEach((k) => q(k).addEventListener('input', st.request));
      st.draw();
      return () => { stop(); st.destroy(); };
    },
    quiz: [
      { q: 'The kelvin temperature of a gas is doubled. What happens to the average translational kinetic energy of its molecules?', opts: ['It doubles', 'It is multiplied by √2', 'It quadruples', 'It is unchanged'], ans: 0, why: 'K̄ = (3/2)k<sub>B</sub>T is directly proportional to the kelvin temperature, so doubling T doubles K̄. (It is the rms <em>speed</em> that goes up by √2.)' },
      { q: 'Helium atoms (4 u) and argon atoms (40 u) are in the same room at the same temperature. Compared with an average argon atom, an average helium atom has…', opts: ['the same kinetic energy and a greater speed', 'more kinetic energy and a greater speed', 'the same speed and less kinetic energy', 'less kinetic energy and the same speed'], ans: 0, why: 'Same T means same average kinetic energy for every kind of molecule. With ½mv² the same, the lighter helium atom must move faster (√10 ≈ 3.2 times faster).' },
      { q: 'A gas is heated from 27 °C to 327 °C. The average kinetic energy of its molecules is multiplied by about…', opts: ['2', '12', '√2', '4'], ans: 0, why: 'Convert to kelvin: 300 K → 600 K, a factor of 2. Using Celsius (327/27 ≈ 12) is the classic trap.' },
      { q: 'Which statement about the molecules of a gas at a fixed temperature is correct?', opts: ['Their speeds are spread over a range; the temperature fixes the average kinetic energy', 'Every molecule moves at exactly the same speed', 'Every molecule has exactly the same kinetic energy', 'The molecules are at rest; only the gas as a whole has energy'], ans: 0, why: 'Collisions constantly redistribute energy, so molecular speeds are spread out (the speed distribution). Temperature tells you the average, not each molecule’s value.' },
      {
        q: 'The graph shows the distribution of molecular speeds for the same gas at two temperatures. Which curve is at the higher temperature?',
        fig: SVG(320, 170, sax(40, 150, 300, 14, 'speed', 'N') +
          `<path d="${curve((x) => 150 - 118 * Math.pow((x - 40) / 55, 2) * Math.exp(1 - Math.pow((x - 40) / 55, 2)), 40, 290)}" fill="none" stroke="var(--neg)" stroke-width="2.5"/>` +
          `<path d="${curve((x) => 150 - 70 * Math.pow((x - 40) / 95, 2) * Math.exp(1 - Math.pow((x - 40) / 95, 2)), 40, 290)}" fill="none" stroke="var(--pos)" stroke-width="2.5"/>` +
          tx(106, 26, '1', { c: 'var(--neg)', w: 700 }) + tx(150, 72, '2', { c: 'var(--pos)', w: 700 })),
        opts: ['Curve 2: its peak is at a higher speed and it is spread wider', 'Curve 1: its peak is taller', 'They are at the same temperature because the gas is the same', 'Cannot tell without the pressure'],
        ans: 0,
        why: 'Higher temperature means larger average kinetic energy, so the distribution shifts to higher speeds. The curve gets lower and wider because the same number of molecules is spread over more speeds.',
      },
      {
        q: 'Three sealed boxes hold gases as labelled. Rank the average kinetic energy per molecule.',
        fig: SVG(360, 120, [['X', 'helium, 300 K', 10, 4], ['Y', 'argon, 300 K', 130, 7], ['Z', 'helium, 600 K', 250, 4]].map(([L, s, x, r]) =>
          box(x, 10, 100, 70) + [[25, 30], [60, 22], [42, 55], [78, 58], [20, 64], [82, 32]].map(([a, b]) => dot(x + a, 10 + b, r === 4 ? 'var(--accent)' : 'var(--pos)', r)).join('') + tx(x + 50, 98, `${L}: ${s}`, { s: 12 })).join('')),
        opts: ['Z > X = Y', 'Z > X > Y', 'Y > Z > X', 'X = Y = Z'],
        ans: 0,
        why: 'Average kinetic energy depends only on kelvin temperature, not on the mass of the molecule. Z is at the highest T; X and Y are at the same T, so they tie.',
      },
      { q: 'Rank the rms speeds of the molecules in X (helium, 300 K), Y (argon, 300 K) and Z (helium, 600 K).', opts: ['Z > X > Y', 'X = Y < Z', 'Y > X > Z', 'Z > Y > X'], ans: 0, why: 'v<sub>rms</sub> ∝ √(T/m). Z: hot and light, fastest. X: light at 300 K. Y: heavy at 300 K, slowest. Unlike kinetic energy, speed does depend on mass.' },
      { q: 'According to the kinetic theory of gases, what is special about 0 K (−273 °C)?', opts: ['The average kinetic energy of the molecules would be zero, so no lower temperature is possible', 'It is the temperature at which water freezes', 'Molecules move at their maximum speed', 'It is the lowest temperature at which a gas can exist as a liquid'], ans: 0, why: 'K̄ = (3/2)k<sub>B</sub>T: at T = 0 the average kinetic energy is zero. Kinetic energy cannot be negative, so there is nothing colder.' },
      (rng) => {
        const Tc = rng.int(2, 40) * 10, TK = Tc + 273, K = 1.5 * KB * TK;
        const f = (x) => `${(x * 1e21).toFixed(2)} × 10⁻²¹ J`;
        return {
          q: `A sample of neon is at ${Tc} °C. What is the average translational kinetic energy of one neon atom? (k<sub>B</sub> = 1.38 × 10⁻²³ J/K)`,
          opts: nopts(K, [1.5 * KB * Tc, KB * TK, 3 * KB * TK], f), ans: 0,
          why: `Convert first: T = ${Tc} + 273 = ${TK} K. Then K̄ = (3/2)k<sub>B</sub>T = 1.5 × 1.38×10⁻²³ × ${TK} = ${f(K)}. Using ${Tc} (Celsius) or dropping the 3/2 gives the wrong choices.`,
        };
      },
      (rng) => {
        const T1 = rng.pick([100, 150, 200, 250, 300]), fct = rng.pick([4, 9, 16]), r = Math.sqrt(fct);
        return {
          q: `A gas is heated from ${T1} K to ${T1 * fct} K. The rms speed of its molecules is multiplied by…`,
          opts: [`${r}`, `${fct}`, `${fct * fct}`, `1/${r}`], ans: 0,
          why: `v<sub>rms</sub> ∝ √T. The kelvin temperature is multiplied by ${fct}, so the speed is multiplied by √${fct} = ${r}. The average kinetic energy is what goes up by ${fct}.`,
        };
      },
    ],
  };

  // =====================================================================
  // 2. Pressure comes from collisions
  // =====================================================================
  C['th-pressure'] = {
    id: 'th-pressure',
    title: 'Pressure comes from collisions',
    builds: 'Temperature sets how fast the molecules move (\\(v_{rms} \\propto \\sqrt T\\)). Moving molecules keep hitting the walls, and each hit is a small push: add up the pushes and you get pressure.',
    big: 'Gas pressure is the average <b>force per area</b> from molecules <b>colliding with the walls</b>, \\(P = F/A\\). More molecules or faster molecules mean more and harder hits, so <b>more pressure</b>.',
    core: ['t-pressure'],
    lesson: 'u4-temperature',
    teach(el) {
      el.innerHTML = `
<p class="lead">Why does a sealed can of soup bulge when you heat it? Nothing is added to the can. The molecules inside just hit the walls harder and more often.</p>
<p>When a molecule bounces straight off a wall its momentum reverses, from \\(+mv\\) to \\(-mv\\), so the wall gives it an impulse of \\(2mv\\), and by Newton’s third law the molecule pushes the wall just as hard. Billions of these tiny pushes per second blur into a steady force. Pressure is that force spread over the area:</p>
${eq('\\[ P = \\frac{F}{A} \\]', 'where \\(P\\) = pressure (Pa = N/m²); \\(F\\) = average force on the wall (N); \\(A\\) = area of the wall (m²).')}
<ul>
<li><b>Faster molecules</b> (higher T): each hit is harder (impulse \\(\\propto v\\)) <em>and</em> hits come more often (rate \\(\\propto v\\)). Together, \\(P \\propto v^2 \\propto T\\).</li>
<li><b>More molecules</b> in the same box: more hits per second, each just as hard, so \\(P \\propto N\\).</li>
</ul>
<div class="sim" data-sim="pres">
  <canvas></canvas>
  <div class="sim-controls">
    <label>Temperature <input type="range" data-k="T" min="100" max="900" step="10" value="300"> <span data-k="Tv"></span></label>
    <label>Molecules <input type="range" data-k="N" min="6" max="60" step="2" value="30"> <span data-k="Nv"></span></label>
  </div>
  <div class="sim-readout" data-k="ro"></div>
  <div class="sim-caption">Each flash on the right wall is one collision. The bars split the pressure into its two causes: how often molecules hit, and how hard each hit is. Double the molecules: only the hit rate doubles. Quadruple the kelvin temperature: rate and push each double, so the force quadruples.</div>
</div>
${call('mistake', 'Common mistake', 'Saying the molecules “expand” or “get bigger” when heated. The molecules stay the same size; they just move faster, which makes their collisions with the walls more frequent and more forceful.')}
${call('ap', 'On the AP exam', 'A “explain at the molecular level” question wants both effects: faster molecules hit the walls <b>more often</b> and with <b>more momentum change per hit</b>, so the average force (and pressure) rises.')}`;
      const host = el.querySelector('[data-sim="pres"]'), q = q$(host), cv = host.querySelector('canvas');
      const ps = gas(60, 21);
      let flashes = [], hits = 0, acc = 0, rate = 0, bx = { w: 100, h: 100 };
      const st = stage(cv, 0.5, (ctx, w, h) => {
        ctx.clearRect(0, 0, w, h);
        const T = +q('T').value, N = +q('N').value;
        q('Tv').textContent = T + ' K'; q('Nv').textContent = N;
        const b = { x: 12, y: 12, w: w * 0.5 - 12, h: h - 24 }; bx = b;
        ctx.fillStyle = rgba(tcol(T, 100, 900), 0.1); ctx.fillRect(b.x, b.y, b.w, b.h);
        ctx.strokeStyle = col('--text'); ctx.lineWidth = 2.5; ctx.strokeRect(b.x, b.y, b.w, b.h);
        flashes.forEach((f) => { ctx.strokeStyle = rgba(col('--warn'), f.a); ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(b.x + b.w, b.y + 4 + f.y * (b.h - 8) - 9); ctx.lineTo(b.x + b.w, b.y + 4 + f.y * (b.h - 8) + 9); ctx.stroke(); });
        drawGas(ctx, ps.slice(0, N), b, col('--accent'), 4);
        const gx = w * 0.55, gw = w - gx - 14, rows = [
          ['Hits per second on a wall ∝ N·√T', (N / 60) * Math.sqrt(T / 900), `×${PR.sig((N / 30) * Math.sqrt(T / 300), 3)}`],
          ['Push per hit (2mv) ∝ √T', Math.sqrt(T / 900), `×${PR.sig(Math.sqrt(T / 300), 3)}`],
          ['Force on wall = P·A ∝ N·T', (N * T) / (60 * 900), `×${PR.sig((N * T) / (30 * 300), 3)}`],
        ];
        rows.forEach(([lab, f, val], i) => {
          const y = 16 + i * ((h - 20) / 3);
          text(ctx, lab, gx, y, { align: 'left', size: 12, weight: 600, color: col('--muted') });
          hbar(ctx, gx, y + 11, gw, f, i === 2 ? col('--pos') : col('--accent'));
          text(ctx, val + ' compared with 30 molecules at 300 K', gx, y + 39, { align: 'left', size: 12, weight: 700 });
        });
        q('ro').innerHTML = `<span>Collisions counted on the right wall: <b>${Math.round(rate)} per second</b></span><span>Pressure <b>∝ N·T</b> = <b>${PR.sig((N * T) / 9000, 3)}×</b> the starting value</span>`;
      });
      const stop = loop((dt) => {
        if (!still()) {
          const T = +q('T').value, N = +q('N').value;
          stepGas(ps.slice(0, N), dt, 7 * Math.sqrt(T), bx, (p) => { hits++; flashes.push({ y: p.y, a: 1 }); });
          flashes.forEach((f) => { f.a -= dt * 4; }); flashes = flashes.filter((f) => f.a > 0);
          acc += dt; if (acc > 1) { rate = hits / acc; hits = 0; acc = 0; }
        }
        st.draw();
      });
      ['T', 'N'].forEach((k) => q(k).addEventListener('input', () => { hits = 0; acc = 0; st.request(); }));
      st.draw();
      return () => { stop(); st.destroy(); };
    },
    quiz: [
      { q: 'A sealed, rigid can of gas is heated. Which molecular explanation of the pressure increase is correct?', opts: ['The molecules move faster, so they hit the walls more often and with greater momentum change per hit', 'The molecules expand and take up more of the can', 'Heating creates more molecules inside the can', 'The molecules repel each other more strongly when hot'], ans: 0, why: 'Higher T means faster molecules. Faster molecules collide with the walls more frequently and each collision transfers more momentum, so the average force per area rises. The number and size of molecules do not change.' },
      { q: 'The number of gas molecules in a rigid container is doubled while the temperature is kept constant. The pressure…', opts: ['doubles, because there are twice as many collisions with the walls, each just as hard', 'stays the same, because the temperature is unchanged', 'quadruples', 'is multiplied by √2'], ans: 0, why: 'Same temperature means the same speeds, so each collision pushes just as hard. Twice as many molecules give twice as many collisions per second, so the force and pressure double.' },
      { q: 'The kelvin temperature of a gas in a rigid container is multiplied by 4. By what factor does the average momentum change per wall collision change?', opts: ['×2', '×4', '×16', '×1 (unchanged)'], ans: 0, why: 'Momentum change per hit is 2mv, and v ∝ √T, so it goes up by √4 = 2. The collision rate also doubles, which is why the pressure goes up by 2 × 2 = 4.' },
      {
        q: 'Box X holds helium and box Y holds argon. The boxes have the same volume, the same number of atoms and the same temperature. How do the pressures compare?',
        fig: SVG(300, 120, [['X: helium', 10, 4, 'var(--accent)'], ['Y: argon', 160, 7, 'var(--pos)']].map(([L, x, r, c]) =>
          box(x, 8, 130, 80) + [[20, 20], [60, 15], [100, 25], [35, 55], [80, 62], [115, 58], [55, 38]].map(([a, b]) => dot(x + a, 8 + b, c, r)).join('') + tx(x + 65, 108, L)).join('')),
        opts: ['The pressures are equal', 'X is higher, because helium atoms move faster', 'Y is higher, because argon atoms are heavier', 'Y is higher, because big atoms hit the walls more often'],
        ans: 0,
        why: 'Helium atoms are faster, so they hit more often, but each hit carries less momentum (smaller m). The two effects cancel exactly: the pressure depends on N and T (average kinetic energy), not on the mass.',
      },
      { q: 'A car tire is checked on a cold morning and again after a long drive on a hot day. The pressure is higher after the drive mainly because…', opts: ['the air molecules inside move faster and strike the tire walls harder and more often', 'the rubber shrinks and squeezes the air', 'the air molecules become larger', 'heat is a substance that adds its own pressure'], ans: 0, why: 'Heating raises the average kinetic energy of the air molecules. Faster molecules make more frequent and more forceful collisions with the inside of the tire, which is a higher pressure.' },
      {
        q: 'For a gas at constant volume and temperature, which graph best shows pressure P against the number of molecules N?',
        fig: SVG(400, 112, ['A', 'B', 'C', 'D'].map((L, i) => {
          const x = 10 + i * 98, o = x + 18, y = 88;
          const paths = [`M${o} ${y} L${o + 66} ${y - 66}`, `M${o} ${y - 40} L${o + 66} ${y - 40}`, `M${o + 6} ${y - 70} Q${o + 14} ${y - 12} ${o + 66} ${y - 8}`, `M${o} ${y} Q${o + 8} ${y - 58} ${o + 66} ${y - 66}`];
          return sa(o, y, o + 74, y, 'var(--text)', 1.2) + sa(o, y, o, y - 78, 'var(--text)', 1.2) + `<path d="${paths[i]}" fill="none" stroke="var(--accent)" stroke-width="2.5"/>` + tx(o - 8, y - 66, 'P', { s: 11 }) + tx(o + 72, y + 14, 'N', { s: 11 }) + tx(x + 44, 108, `(${L})`, { s: 12, w: 700 });
        }).join('')),
        opts: ['A', 'B', 'C', 'D'],
        ans: 0,
        why: 'Each molecule contributes the same average push when T is fixed, so P ∝ N: a straight line through the origin. No molecules, no collisions, no pressure.',
      },
      { q: 'A molecule moving at speed v strikes a wall head-on and bounces straight back with the same speed. Compared with a molecule that hits the wall and sticks, the bouncing molecule delivers…', opts: ['twice the impulse to the wall', 'the same impulse', 'half the impulse', 'no impulse, because its speed did not change'], ans: 0, why: 'Bouncing reverses the momentum: Δp = mv − (−mv) = 2mv. Sticking only stops it: Δp = mv. The wall receives an equal and opposite impulse, so the bounce delivers twice as much.' },
      (rng) => {
        const P = rng.int(10, 30) * 10, A = rng.pick([0.01, 0.02, 0.025, 0.04, 0.05]), F = P * 1000 * A;
        const f = (x) => num(x, 3) + ' N';
        return {
          q: `A gas at ${P} kPa pushes on a piston of area ${A} m². What force does the gas exert on the piston?`,
          opts: nopts(F, [F / 1000, (P * 1000) / A, F * 2], f), ans: 0,
          why: `F = PA = (${P} × 10³ Pa)(${A} m²) = ${f(F)}. Remember that 1 kPa = 1000 Pa.`,
        };
      },
      (rng) => {
        const a = rng.pick([2, 3]), b = rng.pick([4, 9]);
        return {
          q: `In a rigid container, the number of gas molecules is multiplied by ${a} and the kelvin temperature is multiplied by ${b}. The pressure is multiplied by…`,
          opts: [`${a * b}`, `${a * Math.sqrt(b)}`, `${PR.sig(a / b, 2)}`, `${a + b}`], ans: 0,
          why: `P ∝ N (more hits) and P ∝ T (each hit harder and more frequent: √T × √T). So P is multiplied by ${a} × ${b} = ${a * b}.`,
        };
      },
    ],
  };

  // =====================================================================
  // 3. The ideal gas law
  // =====================================================================
  C['th-ideal-gas'] = {
    id: 'th-ideal-gas',
    title: 'The ideal gas law',
    builds: 'Pressure comes from collisions: it grows with the number of molecules and with the temperature, and it falls when the same molecules are spread through a bigger volume. The ideal gas law puts all three into one equation.',
    big: '<b>\\(PV = nRT = Nk_BT\\)</b>. Hold one quantity fixed and the others are tied by simple proportions: \\(P \\propto T\\) at constant V, \\(V \\propto T\\) at constant P, \\(P \\propto 1/V\\) at constant T. Temperature is always in <b>kelvin</b>.',
    core: ['t-ideal'],
    lesson: 'u4-ideal-gas',
    teach(el) {
      el.innerHTML = `
<p class="lead">Squeeze a gas and its pressure rises; heat it and its pressure rises; let it push a free piston and it expands. One equation captures all of it.</p>
${eq('\\[ PV = nRT = Nk_BT \\]', 'where \\(P\\) in Pa; \\(V\\) in m³ (1 L = 10⁻³ m³); \\(n\\) = moles, \\(R = 8.31\\ \\text{J/(mol·K)}\\); \\(N\\) = number of molecules, \\(k_B = 1.38\\times10^{-23}\\) J/K; \\(T\\) in kelvin.')}
<p>Each piece follows from the collision picture. Smaller \\(V\\): the same molecules hit each bit of wall more often, so \\(P \\propto 1/V\\). Higher \\(T\\): harder, more frequent hits, so \\(P \\propto T\\). For a fixed amount of gas, before-and-after problems reduce to</p>
${eq('\\[ \\frac{P_1V_1}{T_1} = \\frac{P_2V_2}{T_2} \\]')}
<div class="sim" data-sim="igl">
  <canvas></canvas>
  <div class="sim-controls">
    <label>Hold fixed <select data-k="mode"><option value="T">temperature (squeeze the piston)</option><option value="V">volume (heat a rigid tank)</option><option value="P">pressure (heat with a free piston)</option></select></label>
    <label><span data-k="sn">Volume</span> <input type="range" data-k="s" min="0" max="100" value="50"> <span data-k="sv"></span></label>
  </div>
  <div class="sim-readout" data-k="ro"></div>
  <div class="sim-caption">One mole of gas. Choose which quantity is held fixed, then move the slider. The graph shows the proportion that results. For the two temperature graphs, the dashed part extends the line down to 0 K (−273 °C): pressure and volume are proportional to <em>kelvin</em> temperature, not Celsius.</div>
</div>
${call('mistake', 'Common mistake', 'The kelvin trap: “heating from 20 °C to 40 °C doubles the pressure.” It does not. In kelvin that is 293 K → 313 K, a 7% rise. Also convert litres (×10⁻³) and kPa (×10³) before using R = 8.31.')}
${check('A rigid tank of gas is heated from 300 K to 450 K. The pressure is multiplied by…', ['1.5', '2', '0.67', '2.25'], 0, 'Constant V: P ∝ T, so P is multiplied by 450/300 = 1.5.')}`;
      const host = el.querySelector('[data-sim="igl"]'), q = q$(host), cv = host.querySelector('canvas');
      const ps = gas(34, 5);
      const P0 = (R * 300) / 25; // kPa, 1 mol at 300 K in 25 L
      function state() {
        const m = q('mode').value, s = +q('s').value / 100;
        if (m === 'T') { const T = 300, V = 10 + 40 * s; return { m, T, V, P: (R * T) / V, name: 'Volume', val: V.toFixed(1) + ' L' }; }
        const T = 100 + 500 * s;
        if (m === 'V') { const V = 25; return { m, T, V, P: (R * T) / V, name: 'Temperature', val: Math.round(T) + ' K' }; }
        return { m, T, P: P0, V: (R * T) / P0, name: 'Temperature', val: Math.round(T) + ' K' };
      }
      let cyl = { w: 100, h: 100 };
      const st = stage(cv, 0.5, (ctx, w, h) => {
        ctx.clearRect(0, 0, w, h);
        const s = state();
        q('sn').textContent = s.name; q('sv').textContent = s.val;
        // cylinder with piston
        const cw = w * 0.42, x0 = 12, y0 = h * 0.22, ch = h * 0.5, len = (cw - 30) * (s.V / 52);
        ctx.fillStyle = rgba(tcol(s.T, 100, 600), 0.16); ctx.fillRect(x0, y0, len, ch);
        ctx.strokeStyle = col('--text'); ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(x0 + cw, y0); ctx.lineTo(x0, y0); ctx.lineTo(x0, y0 + ch); ctx.lineTo(x0 + cw, y0 + ch); ctx.stroke();
        ctx.fillStyle = col('--muted'); ctx.fillRect(x0 + len, y0 + 3, 10, ch - 6); ctx.fillRect(x0 + len + 10, y0 + ch / 2 - 4, Math.max(0, cw - len - 4), 8);
        cyl = { x: x0 + 4, y: y0 + 4, w: len - 8, h: ch - 8 };
        drawGas(ctx, ps, cyl, tcol(s.T, 100, 600), 3.5);
        if (s.m === 'V') { text(ctx, 'piston locked', x0 + len + 6, y0 - 12, { size: 11, color: col('--muted') }); }
        text(ctx, `P = ${Math.round(s.P)} kPa`, x0, y0 + ch + 22, { align: 'left', weight: 700, size: 13 });
        text(ctx, `V = ${s.V.toFixed(1)} L   T = ${Math.round(s.T)} K`, x0, y0 + ch + 42, { align: 'left', weight: 600, size: 12, color: col('--muted') });
        // graph
        const g = { x: w * 0.5 + 34, y: 14, w: w * 0.5 - 50, h: h - 46 };
        const acc = col('--accent');
        if (s.m === 'T') {
          const a = axes(ctx, g, { xMax: 55, yMin: 0, yMax: 260, yLabel: 'P (kPa)', xLabel: 'V (L) →' });
          ticks(ctx, a, g, [0, 25, 50], [0, 100, 200]);
          plot(ctx, { X: (t) => a.X(9.6 + t), Y: a.Y }, (t) => (R * 300) / (9.6 + t), 45, acc, 2.5);
          text(ctx, 'P ∝ 1/V', a.X(36), a.Y(110), { weight: 700, color: acc });
          ctx.fillStyle = col('--pos'); ctx.beginPath(); ctx.arc(a.X(s.V), a.Y(s.P), 6, 0, 7); ctx.fill();
        } else {
          const isV = s.m === 'V', yMax = isV ? 260 : 64;
          const a = axes(ctx, g, { xMax: 650, yMin: 0, yMax, yLabel: isV ? 'P (kPa)' : 'V (L)', xLabel: 'T (K) →' });
          ticks(ctx, a, g, [0, 273, 600], isV ? [0, 100, 200] : [0, 25, 50]);
          const k = isV ? R / 25 : R / P0;
          dashed(ctx, a.X(0), a.Y(0), a.X(100), a.Y(100 * k), col('--muted'));
          ctx.strokeStyle = acc; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(a.X(100), a.Y(100 * k)); ctx.lineTo(a.X(600), a.Y(600 * k)); ctx.stroke();
          text(ctx, isV ? 'P ∝ T' : 'V ∝ T', a.X(420), a.Y(isV ? 205 : 52), { weight: 700, color: acc });
          text(ctx, '0 °C', a.X(273), g.y + g.h - 10, { size: 10, color: col('--muted') });
          text(ctx, '0 K = −273 °C', a.X(0) + 4, a.Y(0) - 12, { size: 10, align: 'left', color: col('--muted') });
          ctx.fillStyle = col('--pos'); ctx.beginPath(); ctx.arc(a.X(s.T), a.Y(isV ? s.P : s.V), 6, 0, 7); ctx.fill();
        }
        q('ro').innerHTML = `<span>P = <b>${Math.round(s.P)} kPa</b></span><span>V = <b>${s.V.toFixed(1)} L</b></span><span>T = <b>${Math.round(s.T)} K</b> (${Math.round(s.T - 273)} °C)</span><span>PV/T = <b>${(s.P * s.V / s.T).toFixed(2)} J/K</b> = nR (constant)</span>`;
      });
      const stop = loop((dt) => {
        if (!still()) stepGas(ps, dt, 9 * Math.sqrt(state().T), cyl);
        st.draw();
      });
      q('mode').addEventListener('input', () => { q('s').value = 50; st.request(); });
      q('s').addEventListener('input', st.request);
      st.draw();
      return () => { stop(); st.destroy(); };
    },
    quiz: [
      { q: 'A rigid, sealed tank of gas is heated from 300 K to 600 K. Its pressure…', opts: ['doubles', 'halves', 'quadruples', 'stays the same'], ans: 0, why: 'Rigid means constant V (and n is fixed), so P ∝ T. Doubling the kelvin temperature doubles the pressure.' },
      { q: 'A sealed rigid container of gas is warmed from 20 °C to 40 °C. Its pressure is multiplied by about…', opts: ['1.07', '2', '0.5', '1.41'], ans: 0, why: 'Use kelvin: 313 K / 293 K ≈ 1.07. Doubling the Celsius number does not double the temperature.' },
      { q: 'A gas is slowly compressed to one third of its volume while its temperature is held constant. Its pressure…', opts: ['triples', 'is divided by 3', 'is multiplied by 9', 'stays the same'], ans: 0, why: 'At constant T, PV is constant, so P ∝ 1/V. One third the volume gives three times the pressure (the molecules hit each bit of wall three times as often).' },
      {
        q: 'The graph shows pressure against volume for the same sample of gas at two different constant temperatures, T₁ and T₂. Which is true?',
        fig: SVG(300, 170, sax(40, 150, 285, 14) +
          `<path d="${curve((x) => 150 - 2600 / (x - 20), 45, 250)}" fill="none" stroke="var(--neg)" stroke-width="2.5"/>` +
          `<path d="${curve((x) => 150 - 5200 / (x - 20), 62, 250)}" fill="none" stroke="var(--pos)" stroke-width="2.5"/>` +
          tx(256, 144, 'T₁', { c: 'var(--neg)', w: 700, a: 'start' }) + tx(256, 129, 'T₂', { c: 'var(--pos)', w: 700, a: 'start' })),
        opts: ['T₂ > T₁', 'T₁ > T₂', 'T₁ = T₂', 'Cannot tell without the number of moles'],
        ans: 0,
        why: 'Pick any volume: the T₂ curve has the higher pressure there. At the same V and n, P ∝ T, so T₂ is the higher temperature. Isotherms farther from the origin are hotter.',
      },
      {
        q: 'Volume against Celsius temperature is measured for a gas at constant pressure and the straight line is extended back until V = 0. Where does it cross the temperature axis?',
        fig: SVG(320, 150, sa(25, 125, 310, 125, 'var(--text)', 1.5) + sa(230, 140, 230, 12, 'var(--text)', 1.5) + tx(305, 143, 'T (°C)', { a: 'end' }) + tx(222, 22, 'V', { a: 'end' }) +
          sl(40, 125, 160, 92, 'var(--muted)', 2, 'stroke-dasharray="5 4"') + sl(160, 92, 300, 53, 'var(--accent)', 3) + dot(40, 125, 'var(--pos)', 5) + tx(40, 112, '?', { w: 700 }) + tx(230, 143, '0', { s: 11 })),
        opts: ['At −273 °C (0 K)', 'At 0 °C', 'At −100 °C', 'At −373 °C'],
        ans: 0,
        why: 'V ∝ T only when T is in kelvin, so the line reaches V = 0 at T = 0 K = −273 °C. This is how absolute zero was first estimated.',
      },
      { q: 'A balloon’s gas pressure is halved and its kelvin temperature is doubled, with no gas escaping. Its volume is multiplied by…', opts: ['4', '1', '2', '1/4'], ans: 0, why: 'V = nRT/P. Doubling T doubles V; halving P doubles it again. 2 × 2 = 4.' },
      { q: 'Container X holds helium and container Y holds oxygen. Both are at the same pressure, volume and temperature. Compared with X, container Y holds…', opts: ['the same number of molecules', 'more molecules, because oxygen molecules are heavier', 'fewer molecules, because oxygen molecules are bigger', 'the same mass of gas'], ans: 0, why: 'N = PV/(k<sub>B</sub>T) does not depend on what the gas is. Same P, V and T means the same number of molecules (and moles), though not the same mass.' },
      (rng) => {
        const P = rng.int(10, 30) * 10, V = rng.int(4, 20) * 2, Tc = rng.int(2, 20) * 10, TK = Tc + 273, n = (P * 1e3 * V * 1e-3) / (R * TK);
        const f = (x) => num(x, 3) + ' mol';
        return {
          q: `A tank of volume ${V} L holds gas at ${P} kPa and ${Tc} °C. How many moles of gas are in the tank? (R = 8.31 J/(mol·K))`,
          opts: nopts(n, [n * TK / Tc, n * 1000, n / 1000], f), ans: 0,
          why: `n = PV/(RT) = (${P}×10³ Pa)(${V}×10⁻³ m³) / (8.31 × ${TK} K) = ${f(n)}. Convert L → m³, kPa → Pa and °C → K first.`,
        };
      },
      (rng) => {
        const P1 = rng.int(8, 20) * 10, k = rng.pick([2, 3, 4]), m = rng.pick([1.5, 2, 3]), P2 = P1 * k * m;
        const f = (x) => num(x, 3) + ' kPa';
        return {
          q: `A fixed amount of gas at ${P1} kPa is compressed to 1/${k} of its volume while its kelvin temperature is multiplied by ${m}. What is the new pressure?`,
          opts: nopts(P2, [(P1 * m) / k, (P1 * k) / m, P1 * k], f), ans: 0,
          why: `P₂ = P₁ (V₁/V₂)(T₂/T₁) = ${P1} × ${k} × ${m} = ${f(P2)}. Smaller volume and higher temperature both raise the pressure.`,
        };
      },
    ],
  };

  // =====================================================================
  // 4. Heat flows until temperatures match
  // =====================================================================
  C['th-equilibrium'] = {
    id: 'th-equilibrium',
    title: 'Heat flows until temperatures match',
    builds: 'Temperature is the average kinetic energy of the molecules. Where a hot object touches a cold one, fast molecules collide with slow ones and, on average, pass energy to them: that transfer is heat.',
    big: '<b>Heat</b> is energy transferred because of a <b>temperature difference</b>. It flows spontaneously from <b>hot to cold</b> and stops at <b>thermal equilibrium</b>, when the temperatures are <b>equal</b> (not when the energies are equal).',
    core: ['t-equil'],
    lesson: 'u4-heat',
    teach(el) {
      el.innerHTML = `
<p class="lead">Drop a hot spoon into cold water and wait. The spoon cools, the water warms, and eventually both read the same on a thermometer. Then nothing more happens.</p>
<p>At the boundary, the fast-jiggling molecules of the hot object collide with the slower molecules of the cold object. In a typical collision the faster molecule loses energy and the slower one gains it. So energy drains from hot to cold, the hot side’s average kinetic energy falls and the cold side’s rises.</p>
<ul>
<li><b>Heat</b> \\(Q\\) is the energy that moves because of a temperature difference. Objects do not “contain heat”; they contain internal energy.</li>
<li>The flow stops when the <b>average kinetic energies match</b>, which means the <b>temperatures</b> are equal. A big cool object can hold far more total energy than a small hot one and still receive heat from it.</li>
<li><b>Zeroth law:</b> if A and B are each in equilibrium with C, they are in equilibrium with each other. That is why a thermometer (C) can compare A and B.</li>
</ul>
<div class="sim" data-sim="eq">
  <canvas></canvas>
  <div class="sim-controls">
    <label>Size of block B <input type="range" data-k="cb" min="1" max="4" step="0.5" value="1"> <span data-k="cbv"></span></label>
    <button class="btn small primary" data-k="go">Restart</button>
  </div>
  <div class="sim-readout" data-k="ro"></div>
  <div class="sim-caption">Block A starts at 80 °C, block B at 20 °C (atom jiggling exaggerated). The arrow shows the heat flow; it is biggest when the temperature difference is biggest and fades to nothing at equilibrium. Make B bigger: it ends with much more thermal energy than A, yet the flow still stops when the temperatures match.</div>
</div>
${call('mistake', 'Common mistake', 'Thinking equilibrium means equal energy, or that heat flows from the object with more energy. A bathtub of warm water has far more internal energy than a red-hot nail, yet heat flows from the nail into the water: the direction is set by temperature alone.')}
${check('A small cup of 90 °C coffee is set in a large 20 °C room. When thermal equilibrium is reached…', ['both are at the same temperature, but the room holds far more internal energy', 'both hold the same internal energy', 'the coffee is still warmer than the room', 'heat keeps flowing from the room into the coffee'], 0, 'Equilibrium means equal temperature. The room is much bigger, so at the same temperature it holds much more energy.')}`;
      const host = el.querySelector('[data-sim="eq"]'), q = q$(host), cv = host.querySelector('canvas');
      const TA0 = 80, TB0 = 20, K = 0.45, tMax = 14;
      let t = 0, ta = 0;
      const jig = Array.from({ length: 140 }, (_, i) => ({ p: (i * 2.399) % 6.28, w: 9 + ((i * 7) % 5) * 2.3 }));
      const model = () => {
        const CB = +q('cb').value, CA = 1, tau = 1 / (K * (1 / CA + 1 / CB)), Tf = (CA * TA0 + CB * TB0) / (CA + CB);
        const at = (s) => { const e = Math.exp(-s / tau); return { A: Tf + (TA0 - Tf) * e, B: Tf + (TB0 - Tf) * e }; };
        return { CA, CB, Tf, at };
      };
      function block(ctx, x, y, bw, bh, T) {
        ctx.fillStyle = tcol(T, 15, 85); roundRect(ctx, x, y, bw, bh, 8); ctx.fill();
        const amp = 0.6 + (3.6 * (T - 15)) / 70, sp = 15;
        let k = 0;
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        for (let yy = y + sp * 0.8; yy < y + bh - 6; yy += sp) for (let xx = x + sp * 0.8; xx < x + bw - 6; xx += sp) {
          const j = jig[k++ % jig.length];
          ctx.beginPath(); ctx.arc(xx + amp * Math.sin(ta * j.w + j.p), yy + amp * Math.cos(ta * j.w * 1.3 + j.p * 2), 2.6, 0, 7); ctx.fill();
        }
        text(ctx, `${T.toFixed(1)} °C`, x + bw / 2, y + bh + 14, { weight: 700, size: 13 });
      }
      const st = stage(cv, 0.52, (ctx, w, h) => {
        ctx.clearRect(0, 0, w, h);
        const M = model(), s = M.at(t);
        q('cbv').textContent = `${M.CB}× A`;
        const top = 24, bh = h * 0.3, unit = Math.min(64, (w - 120) / 5.2), aw = unit, bw = unit * M.CB;
        const total = aw + bw, x0 = (w - total) / 2;
        block(ctx, x0, top, aw, bh, s.A); block(ctx, x0 + aw, top, bw, bh, s.B);
        text(ctx, 'A', x0 + aw / 2, 12, { weight: 700 }); text(ctx, 'B', x0 + aw + bw / 2, 12, { weight: 700 });
        ctx.strokeStyle = col('--text'); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x0 + aw, top - 4); ctx.lineTo(x0 + aw, top + bh + 4); ctx.stroke();
        const dT = s.A - s.B;
        if (dT > 0.4) arrow(ctx, x0 + aw - 26, top + bh / 2, x0 + aw + 30, top + bh / 2, col('--warn'), 1.5 + dT / 8, 10 + dT / 6);
        else text(ctx, 'equilibrium', x0 + aw, top + bh / 2, { weight: 700, color: col('--good'), size: 13 });
        // graph
        const g = { x: 48, y: top + bh + 34, w: w - 64, h: h - (top + bh + 34) - 14 };
        const a = axes(ctx, g, { xMax: tMax, yMin: 0, yMax: 100, yLabel: 'T (°C)', xLabel: 'time →' });
        ticks(ctx, a, g, [], [0, 50, 100]);
        dashed(ctx, g.x, a.Y(M.Tf), g.x + g.w, a.Y(M.Tf), col('--muted'), 1);
        const tt = Math.min(t, tMax);
        [['A', col('--pos')], ['B', col('--neg')]].forEach(([k, c]) => {
          ctx.strokeStyle = c; ctx.lineWidth = 2.5; ctx.beginPath();
          for (let i = 0; i <= 80; i++) { const u = (tt * i) / 80, v = M.at(u)[k]; i ? ctx.lineTo(a.X(u), a.Y(v)) : ctx.moveTo(a.X(u), a.Y(v)); }
          ctx.stroke();
        });
        text(ctx, `final ${M.Tf.toFixed(1)} °C`, g.x + g.w - 4, a.Y(M.Tf) - 9, { align: 'right', size: 11, color: col('--muted') });
        const UA = M.CA * (s.A + 273), UB = M.CB * (s.B + 273);
        q('ro').innerHTML = `<span>T<sub>A</sub> − T<sub>B</sub> = <b>${dT.toFixed(1)} °C</b></span><span>${dT > 0.4 ? 'Heat flows <b>A → B</b> (hot to cold)' : '<b>Thermal equilibrium: no net heat flow</b>'}</span><span>Thermal energy of B ÷ A ≈ <b>${(UB / UA).toFixed(2)}</b></span>`;
      });
      const restart = () => { t = 0; st.request(); };
      const stop = loop((dt) => {
        if (still()) t = tMax; else { t = Math.min(tMax, t + Math.max(0, dt) * 1.6); ta += dt; }
        st.draw();
      });
      q('cb').addEventListener('input', restart); q('go').addEventListener('click', restart);
      st.draw();
      return () => { stop(); st.destroy(); };
    },
    quiz: [
      { q: 'A red-hot iron nail is dropped into a bathtub of warm water. The bathwater has much more internal energy than the nail. Which way does heat flow?', opts: ['From the nail to the water, because the nail is at the higher temperature', 'From the water to the nail, because the water has more internal energy', 'No heat flows because their energies balance', 'Back and forth equally until the energies are equal'], ans: 0, why: 'Heat flows from higher to lower temperature, regardless of which object has more total energy. The nail’s molecules have the larger average kinetic energy.' },
      { q: 'Two objects in contact are in thermal equilibrium. Which must be true?', opts: ['They have the same temperature', 'They have the same internal energy', 'They have the same mass', 'They have the same specific heat'], ans: 0, why: 'Equilibrium means no net heat flow, which happens exactly when the temperatures are equal. Energy, mass and material can all differ.' },
      {
        q: 'Thermometer C reads 40 °C when placed in contact with object A, and also 40 °C in contact with object B. A and B are then placed in contact. What happens?',
        fig: SVG(320, 110, box(10, 20, 80, 60, 'var(--text)', 'var(--surface-2)') + tx(50, 56, 'A', { w: 700 }) + box(230, 20, 80, 60, 'var(--text)', 'var(--surface-2)') + tx(270, 56, 'B', { w: 700 }) +
          `<rect x="150" y="10" width="20" height="78" rx="10" stroke="var(--text)" stroke-width="2" fill="none"/><rect x="156" y="40" width="8" height="40" fill="var(--pos)"/>` + tx(160, 104, 'C reads 40 °C with each') + sa(146, 50, 96, 50, 'var(--muted)', 1.5) + sa(174, 50, 224, 50, 'var(--muted)', 1.5)),
        opts: ['No net heat flows between them', 'Heat flows from A to B', 'Heat flows from B to A', 'It depends on which has more internal energy'],
        ans: 0,
        why: 'Zeroth law: A and B are each in equilibrium with C, so they are at the same temperature as each other. With no temperature difference, there is no net heat flow.',
      },
      { q: 'At the molecular level, how is energy transferred from a hot object to a cold object in contact with it?', opts: ['Faster molecules of the hot object collide with slower molecules of the cold object and, on average, give them energy', 'Heat particles travel from the hot object into the cold one', 'Cold flows from the cold object into the hot one', 'Molecules of the hot object move across into the cold object'], ans: 0, why: 'Heat is not a substance. In collisions at the boundary, the faster (higher-energy) molecules tend to lose kinetic energy to the slower ones, so energy drains from hot to cold.' },
      {
        q: 'The graph shows the temperatures of two objects in contact. At which time is the rate of heat flow between them greatest?',
        fig: SVG(320, 170, sax(40, 150, 300, 14, 'time', 'T') +
          `<path d="${curve((x) => 150 - (70 + 60 * Math.exp(-(x - 40) / 50)), 40, 290)}" fill="none" stroke="var(--pos)" stroke-width="2.5"/>` +
          `<path d="${curve((x) => 150 - (70 - 50 * Math.exp(-(x - 40) / 50)), 40, 290)}" fill="none" stroke="var(--neg)" stroke-width="2.5"/>` +
          [[55, 't₁'], [130, 't₂'], [250, 't₃']].map(([x, L]) => sl(x, 150, x, 30, 'var(--muted)', 1, 'stroke-dasharray="4 4"') + tx(x, 166, L)).join('')),
        opts: ['t₁', 't₂', 't₃', 'The rate is the same at all three'],
        ans: 0,
        why: 'Heat flows faster when the temperature difference is larger. The gap between the curves is widest at t₁; the curves are also steepest there. By t₃ the gap is almost zero, so the flow has nearly stopped.',
      },
      { q: 'Which statement uses the word “heat” correctly?', opts: ['500 J of heat flowed from the stove into the pot', 'The hot pot contains 500 J of heat', 'An ice cube contains cold that flows into a drink', 'Heat is the same thing as temperature'], ans: 0, why: 'Heat is energy <em>in transfer</em> because of a temperature difference. An object contains internal energy, not heat; and temperature measures average molecular kinetic energy, not energy transferred.' },
      { q: 'Helium gas and argon gas are mixed and reach thermal equilibrium. Compared with the argon atoms, the helium atoms have…', opts: ['the same average kinetic energy, and a higher average speed', 'more average kinetic energy', 'the same average speed', 'less average kinetic energy, because they are lighter'], ans: 0, why: 'At equilibrium the temperatures are equal, so the average kinetic energies per molecule are equal. Being lighter, helium atoms must move faster to have that same kinetic energy.' },
      { q: 'A cold metal spoon is put into hot soup. Heat flows into the spoon until…', opts: ['the spoon and the soup reach the same temperature', 'the spoon contains as much energy as the soup', 'the soup has cooled to the spoon’s original temperature', 'the spoon is hotter than the soup'], ans: 0, why: 'Heat flows while there is a temperature difference and stops when the temperatures are equal. The spoon never overshoots the soup’s temperature: heat does not flow from cold to hot on its own.' },
      (rng) => {
        const T1 = rng.int(30, 47) * 2, T2 = rng.int(3, 14) * 2, Tf = (T1 + T2) / 2;
        const f = (x) => `${x} °C`;
        return {
          q: `Two identical copper blocks, one at ${T1} °C and one at ${T2} °C, are pressed together and insulated from everything else. What is their final common temperature?`,
          opts: [f(Tf), f(T1 + T2), f((T1 - T2) / 2), f(T1)], ans: 0,
          why: `The blocks are identical, so the energy one loses per degree equals what the other gains per degree. The hot one falls as far as the cold one rises: they meet halfway, at (${T1} + ${T2})/2 = ${Tf} °C.`,
        };
      },
    ],
  };

  // =====================================================================
  // 5. Specific heat
  // =====================================================================
  const MATS = { water: 4186, aluminum: 900, iron: 450, copper: 385 };
  C['th-specific-heat'] = {
    id: 'th-specific-heat',
    title: 'Specific heat: how much energy per degree',
    builds: 'Heat flows until the temperatures match, but how far each object’s temperature moves depends on how much energy it takes to change that object by one degree. That is specific heat.',
    big: 'Heat needed to change temperature: <b>\\(Q = mc\\Delta T\\)</b>. A material with a <b>high specific heat</b> \\(c\\) absorbs a lot of energy for a small temperature change, so it <b>heats and cools slowly</b>.',
    core: [],
    lesson: 'u4-heat',
    teach(el) {
      el.innerHTML = `
<p class="lead">On a sunny beach the sand burns your feet while the sea stays cool. Both get the same sunlight. The difference is how much energy each needs per degree.</p>
${eq('\\[ Q = mc\\,\\Delta T \\]', 'where \\(Q\\) = heat added (J); \\(m\\) = mass (kg); \\(c\\) = specific heat (J/(kg·K)); \\(\\Delta T\\) = temperature change (K or °C, the size of a degree is the same).')}
<p>Water has \\(c \\approx 4186\\) J/(kg·K), about 4.6 times aluminum’s 900 J/(kg·K). Give equal masses the same heat and the aluminum’s temperature rises 4.6 times as much.</p>
<p><b>Mixing problems.</b> When a hot and a cold object reach equilibrium in isolation, the heat lost by one equals the heat gained by the other:
\\(m_1c_1(T_1 - T_f) = m_2c_2(T_f - T_2)\\). The final temperature ends up closer to the starting temperature of the object with the larger \\(mc\\).</p>
<div class="sim" data-sim="sh">
  <canvas></canvas>
  <div class="sim-controls">
    <label>Sample 1 <select data-k="a"><option value="water">water</option><option value="aluminum">aluminum</option><option value="iron">iron</option><option value="copper">copper</option></select></label>
    <label>Sample 2 <select data-k="b"><option value="water">water</option><option value="aluminum" selected>aluminum</option><option value="iron">iron</option><option value="copper">copper</option></select></label>
    <label>Heater power <input type="range" data-k="P" min="200" max="2000" step="100" value="1000"> <span data-k="Pv"></span></label>
    <button class="btn small primary" data-k="go">Restart</button>
  </div>
  <div class="sim-readout" data-k="ro"></div>
  <div class="sim-caption">Two 1 kg samples start at 20 °C on identical heaters, so each receives the same energy every second. The slope of each line is P/(mc): the material with the larger specific heat warms more slowly.</div>
</div>
${call('mistake', 'Common mistake', 'Thinking the object that heats up faster “absorbs more heat”. With identical heaters both receive the same Q; the low-c one simply needs less energy per degree.')}
${check('Equal masses of water and copper receive equal amounts of heat. Which has the larger temperature rise?', ['Copper', 'Water', 'They rise equally', 'It depends on the starting temperature'], 0, 'ΔT = Q/(mc). Copper’s c (385) is much smaller than water’s (4186), so its temperature rises about 11 times as much.')}`;
      const host = el.querySelector('[data-sim="sh"]'), q = q$(host), cv = host.querySelector('canvas');
      const tMax = 120;
      let t = 0;
      const st = stage(cv, 0.5, (ctx, w, h) => {
        ctx.clearRect(0, 0, w, h);
        const P = +q('P').value, A = q('a').value, B = q('b').value, cA = MATS[A], cB = MATS[B];
        q('Pv').textContent = P + ' W';
        const T = (c, s) => 20 + (P * s) / c;
        const cols = [col('--pos'), col('--accent')];
        // samples
        const bw = Math.min(90, w * 0.13), sx = 16;
        [[A, cA, 0], [B, cB, 1]].forEach(([nm, c, i]) => {
          const y = 16 + i * (h / 2 - 6), bh = h / 2 - 50, Tn = Math.min(T(c, t), 999);
          ctx.fillStyle = tcol(Tn, 20, 150); roundRect(ctx, sx, y, bw, bh, 8); ctx.fill();
          ctx.strokeStyle = cols[i]; ctx.lineWidth = 3; roundRect(ctx, sx, y, bw, bh, 8); ctx.stroke();
          text(ctx, `${Math.round(Tn)} °C`, sx + bw / 2, y + bh / 2, { weight: 700, color: '#fff', size: 14 });
          text(ctx, `${nm}, c = ${c}`, sx, y + bh + 14, { align: 'left', size: 11, weight: 600, color: cols[i] });
          ctx.fillStyle = col('--warn'); ctx.fillRect(sx + 8, y + bh + 24, bw - 16, 5);
        });
        // graph
        const g = { x: sx + bw + 58, y: 14, w: w - (sx + bw + 58) - 14, h: h - 44 };
        const a = axes(ctx, g, { xMax: tMax, yMin: 0, yMax: 160, yLabel: 'T (°C)', xLabel: 'time (s) →' });
        ticks(ctx, a, g, [0, 30, 60, 90, 120], [0, 50, 100, 150]);
        ctx.save(); ctx.beginPath(); ctx.rect(g.x, g.y, g.w, g.h); ctx.clip();
        [[cA, 0], [cB, 1]].forEach(([c, i]) => {
          ctx.strokeStyle = cols[i]; ctx.lineWidth = i ? 2.5 : 3.5; ctx.setLineDash(i ? [7, 4] : []);
          ctx.beginPath(); ctx.moveTo(a.X(0), a.Y(20)); ctx.lineTo(a.X(t), a.Y(T(c, t))); ctx.stroke();
        });
        ctx.restore(); ctx.setLineDash([]);
        q('ro').innerHTML = `<span>Energy delivered to each: <b>${Math.round(P * t).toLocaleString('en-US')} J</b></span><span>${A}: rises <b>${PR.sig((P / cA) * 60, 3)} °C per minute</b></span><span>${B}: rises <b>${PR.sig((P / cB) * 60, 3)} °C per minute</b></span>`;
      });
      const stop = loop((dt) => { t = still() ? tMax : Math.min(tMax, t + Math.max(0, dt) * 16); st.draw(); });
      const restart = () => { t = 0; st.request(); };
      ['a', 'b', 'P'].forEach((k) => q(k).addEventListener('input', restart)); q('go').addEventListener('click', restart);
      st.draw();
      return () => { stop(); st.destroy(); };
    },
    quiz: [
      { q: 'Equal masses of water (c = 4186 J/(kg·K)) and aluminum (c = 900 J/(kg·K)) absorb the same amount of heat. Compared with the water, the aluminum’s temperature change is…', opts: ['about 4.6 times larger', 'about 4.6 times smaller', 'the same', 'zero'], ans: 0, why: 'ΔT = Q/(mc). Same Q and m, so ΔT ∝ 1/c. Aluminum’s c is 4186/900 ≈ 4.6 times smaller, so its ΔT is 4.6 times larger.' },
      {
        q: 'Equal masses of two substances, X and Y, are heated on identical heaters. Their temperatures are graphed against time. Which has the larger specific heat?',
        fig: SVG(300, 170, sax(40, 150, 285, 14, 'time', 'T') + sl(40, 130, 260, 30, 'var(--pos)', 3) + sl(40, 130, 270, 92, 'var(--accent)', 3, 'stroke-dasharray="7 4"') + tx(250, 26, 'X', { c: 'var(--pos)', w: 700 }) + tx(278, 90, 'Y', { c: 'var(--accent)', w: 700 })),
        opts: ['Y, because its temperature rises more slowly for the same heat input', 'X, because its temperature rises faster', 'They are equal, since the heaters are identical', 'Cannot tell without knowing the final temperatures'],
        ans: 0,
        why: 'The slope is ΔT/Δt = P/(mc). Same P and m, so the smaller slope means the larger c. Y needs more energy per degree.',
      },
      { q: 'Coastal cities have milder summers and winters than inland cities at the same latitude. The main reason is that water…', opts: ['has a high specific heat, so the ocean’s temperature changes little as it absorbs or releases energy', 'has a low specific heat, so it warms quickly', 'is a good conductor of heat', 'reflects all sunlight'], ans: 0, why: 'Large mass and high c means the ocean absorbs and releases huge amounts of energy with only a small temperature change, which keeps nearby air temperatures moderate.' },
      { q: 'A hot 1 kg iron block (c = 450) is dropped into 1 kg of cold water (c = 4186) in an insulated container. The final temperature will be…', opts: ['much closer to the water’s starting temperature', 'much closer to the iron’s starting temperature', 'exactly halfway between the two', 'equal to the iron’s starting temperature'], ans: 0, why: 'Heat lost by iron = heat gained by water, so 450·ΔT<sub>iron</sub> = 4186·ΔT<sub>water</sub>. The iron’s temperature changes about 9 times as much as the water’s, so they meet near the water’s temperature.' },
      { q: 'The same amount of heat is added to two blocks of the same material. Block 2 has twice the mass of block 1. The temperature change of block 2 is…', opts: ['half that of block 1', 'twice that of block 1', 'the same as block 1', 'four times that of block 1'], ans: 0, why: 'ΔT = Q/(mc). Doubling m with the same Q and c halves ΔT: the energy is shared among twice as many molecules.' },
      {
        q: '2 kg of water at 80 °C is mixed with 2 kg of water at 20 °C in an insulated container. Then 4 kg of water at 20 °C is mixed with 2 kg at 80 °C instead. Which is true?',
        fig: SVG(360, 100, [['2 kg, 80 °C', 10, 50, 'var(--pos)'], ['2 kg, 20 °C', 100, 50, 'var(--neg)'], ['2 kg, 80 °C', 200, 50, 'var(--pos)'], ['4 kg, 20 °C', 280, 70, 'var(--neg)']].map(([L, x, ww, c]) =>
          `<path d="M${x} 20 L${x} 70 L${x + ww} 70 L${x + ww} 20" fill="none" stroke="var(--text)" stroke-width="2"/><rect x="${x + 2}" y="${ww > 60 ? 32 : 42}" width="${ww - 4}" height="${ww > 60 ? 36 : 26}" fill="${c}" opacity="0.45"/>` + tx(x + ww / 2, 88, L, { s: 11 })).join('') + tx(80, 14, 'Mix 1', { w: 700 }) + tx(275, 14, 'Mix 2', { w: 700 }) + sl(180, 10, 180, 95, 'var(--border)', 1)),
        opts: ['Mix 1 ends at 50 °C; mix 2 ends at 40 °C', 'Both end at 50 °C', 'Mix 1 ends at 50 °C; mix 2 ends at 60 °C', 'Mix 1 ends at 40 °C; mix 2 ends at 50 °C'],
        ans: 0,
        why: 'Equal masses of the same liquid meet halfway: 50 °C. In mix 2 the cold water has twice the mass, so it changes half as much: 2(80 − T) = 4(T − 20) gives T = 40 °C.',
      },
      { q: 'Block A has mass m and specific heat c. Block B has mass 2m and specific heat c/2. Each absorbs the same heat Q. How do their temperature changes compare?', opts: ['They are equal', 'A changes twice as much as B', 'B changes twice as much as A', 'B changes four times as much as A'], ans: 0, why: 'What matters is the product mc (energy per degree for the whole object). For B it is 2m × c/2 = mc, the same as A, so ΔT = Q/(mc) is the same.' },
      (rng) => {
        const m = rng.pick([0.2, 0.25, 0.4, 0.5, 0.8, 1.5, 2]), dT = rng.int(3, 16) * 5, Q = m * 4186 * dT;
        const f = (x) => num(x, 3) + ' J';
        return {
          q: `How much heat is needed to raise the temperature of ${m} kg of water by ${dT} °C? (c<sub>water</sub> = 4186 J/(kg·K))`,
          opts: nopts(Q, [Q * 1000, Q / dT, m * 4186 * (dT + 273)], f), ans: 0,
          why: `Q = mcΔT = ${m} × 4186 × ${dT} = ${f(Q)}. A temperature <em>change</em> of ${dT} °C is the same as ${dT} K, so no 273 is needed here.`,
        };
      },
      (rng) => {
        const P = rng.pick([500, 800, 1000, 1200, 1500]), t = rng.int(2, 6) * 30, m = rng.pick([0.5, 1, 2]), mat = rng.pick(['aluminum', 'iron', 'copper']), c = MATS[mat], dT = (P * t) / (m * c);
        const f = (x) => num(x, 3) + ' °C';
        return {
          q: `A ${P} W heater delivers all its energy to a ${m} kg block of ${mat} (c = ${c} J/(kg·K)) for ${t} s. By how much does the block’s temperature rise?`,
          opts: nopts(dT, [(P * t) / c, (P * m) / c, (P * t * m) / c], f), ans: 0,
          why: `Q = Pt = ${P} × ${t} = ${(P * t).toLocaleString('en-US')} J. Then ΔT = Q/(mc) = ${(P * t).toLocaleString('en-US')} / (${m} × ${c}) = ${f(dT)}.`,
        };
      },
      (rng) => {
        const m1 = rng.pick([1, 2, 3]), m2 = rng.pick([1, 2, 3, 4]), T1 = rng.int(6, 9) * 10, T2 = rng.int(1, 3) * 10, Tf = (m1 * T1 + m2 * T2) / (m1 + m2);
        const f = (x) => num(x, 3) + ' °C';
        return {
          q: `${m1} kg of water at ${T1} °C is mixed with ${m2} kg of water at ${T2} °C in an insulated container. What is the final temperature?`,
          opts: nopts(Tf, [(T1 + T2) / 2, (m2 * T1 + m1 * T2) / (m1 + m2), T1 - T2], f), ans: 0,
          why: `Heat lost = heat gained: ${m1}c(${T1} − T) = ${m2}c(T − ${T2}). The c cancels, giving T = (${m1}·${T1} + ${m2}·${T2})/(${m1 + m2}) = ${f(Tf)}.`,
        };
      },
    ],
  };

  // =====================================================================
  // 6. Conduction
  // =====================================================================
  const KMAT = { copper: [400, 1.6], aluminum: [240, 1.35], steel: [50, 1], glass: [0.8, 0.35], wood: [0.12, 0.18] };
  C['th-conduction'] = {
    id: 'th-conduction',
    title: 'How fast heat flows: conduction',
    builds: 'Heat flows from hot to cold because of a temperature difference. Conduction tells you how <em>fast</em> it flows through a solid: a bigger temperature difference drives a bigger flow, the same way it did as the blocks approached equilibrium.',
    big: 'The rate of heat conduction through a slab is <b>\\(\\dfrac{Q}{\\Delta t} = \\dfrac{kA\\,\\Delta T}{L}\\)</b>: <b>faster</b> for a good conductor (large k), a <b>large area</b> and a <b>large temperature difference</b>; <b>slower</b> through a <b>thicker</b> slab.',
    core: ['t-conduct'],
    lesson: 'u4-heat',
    teach(el) {
      el.innerHTML = `
<p class="lead">A metal bench feels colder than a wooden one on the same cold morning, even though both are at the same temperature. Metal simply drains energy from your skin faster.</p>
${eq('\\[ \\frac{Q}{\\Delta t} = \\frac{kA\\,\\Delta T}{L} \\]', 'where \\(Q/\\Delta t\\) = heat-flow rate (W = J/s); \\(k\\) = thermal conductivity of the material (W/(m·K)); \\(A\\) = cross-sectional area (m²); \\(\\Delta T\\) = temperature difference across the slab; \\(L\\) = its thickness (m).')}
<p>In conduction, energy is passed molecule to molecule through the material by collisions; nothing moves along. Wider slabs give more parallel paths (\\(\\propto A\\)); thicker slabs give a gentler temperature drop per metre (\\(\\propto 1/L\\)).</p>
<p>Two other ways heat moves: <b>convection</b>, where a warm fluid physically flows and carries its energy (a radiator warming a room), and <b>radiation</b>, electromagnetic waves that need no material at all (sunlight crossing space).</p>
<div class="sim" data-sim="cond">
  <canvas></canvas>
  <div class="sim-controls">
    <label>Material <select data-k="m"><option value="copper">copper (k = 400)</option><option value="aluminum">aluminum (k = 240)</option><option value="steel" selected>steel (k = 50)</option><option value="glass">glass (k = 0.8)</option><option value="wood">wood (k = 0.12)</option></select></label>
    <label>Area <input type="range" data-k="A" min="100" max="500" step="50" value="300"> <span data-k="Av"></span></label>
    <label>Thickness <input type="range" data-k="L" min="1" max="5" step="0.5" value="3"> <span data-k="Lv"></span></label>
    <label>ΔT <input type="range" data-k="dT" min="10" max="100" step="10" value="50"> <span data-k="dTv"></span></label>
  </div>
  <div class="sim-readout" data-k="ro"></div>
  <div class="sim-caption">A slab between a hot and a cold reservoir. Each moving dot is a packet of energy crossing the slab, and the packet rate is proportional to A·ΔT/L (materials are shown on a compressed scale; the readout gives the true rate). Double the thickness and the stream halves.</div>
</div>
${call('mistake', 'Common mistake', 'Saying the metal bench is “colder” than the wooden one. Both are at air temperature. Metal’s large k makes heat flow out of your hand faster, and that is what your skin senses.')}
${call('ap', 'On the AP exam', 'Ratio questions are common: “the wall is made twice as thick and the area is doubled.” Work through the formula factor by factor rather than plugging numbers.')}`;
      const host = el.querySelector('[data-sim="cond"]'), q = q$(host), cv = host.querySelector('canvas');
      let pk = [], accum = 0;
      const vals = () => { const m = q('m').value; return { m, k: KMAT[m][0], mf: KMAT[m][1], A: +q('A').value, L: +q('L').value, dT: +q('dT').value }; };
      const st = stage(cv, 0.45, (ctx, w, h) => {
        ctx.clearRect(0, 0, w, h);
        const v = vals();
        q('Av').textContent = v.A + ' cm²'; q('Lv').textContent = v.L + ' cm'; q('dTv').textContent = v.dT + ' K';
        const rate = (v.k * (v.A * 1e-4) * v.dT) / (v.L * 1e-2);
        const cy = h / 2, rw = Math.min(110, w * 0.18), sw = (w - 2 * rw - 60) * (v.L / 5), sh = (h - 40) * (v.A / 500);
        const sx = w / 2 - sw / 2, hx = sx - rw, cx = sx + sw;
        ctx.fillStyle = tcol(20 + v.dT, 0, 120); roundRect(ctx, hx - 4, 16, rw, h - 32, 8); ctx.fill();
        ctx.fillStyle = tcol(20, 0, 120); roundRect(ctx, cx + 4, 16, rw, h - 32, 8); ctx.fill();
        text(ctx, 'HOT', hx + rw / 2 - 4, 32, { weight: 700, color: '#fff' }); text(ctx, `${20 + v.dT} °C`, hx + rw / 2 - 4, h - 32, { weight: 700, color: '#fff' });
        text(ctx, 'COLD', cx + rw / 2 + 4, 32, { weight: 700, color: '#fff' }); text(ctx, '20 °C', cx + rw / 2 + 4, h - 32, { weight: 700, color: '#fff' });
        const gr = ctx.createLinearGradient(sx, 0, sx + sw, 0); gr.addColorStop(0, tcol(20 + v.dT, 0, 120)); gr.addColorStop(1, tcol(20, 0, 120));
        ctx.globalAlpha = 0.55; ctx.fillStyle = gr; ctx.fillRect(sx, cy - sh / 2, sw, sh); ctx.globalAlpha = 1;
        ctx.strokeStyle = col('--text'); ctx.lineWidth = 2; ctx.strokeRect(sx, cy - sh / 2, sw, sh);
        ctx.fillStyle = col('--warn');
        pk.forEach((p) => { ctx.beginPath(); ctx.arc(sx + p.x * sw, cy - sh / 2 + 5 + p.y * (sh - 10), 3.5, 0, 7); ctx.fill(); });
        text(ctx, `L = ${v.L} cm`, sx + sw / 2, cy + sh / 2 + 12, { size: 11, color: col('--muted'), weight: 600 });
        q('ro').innerHTML = `<span>${v.m}: k = <b>${v.k} W/(m·K)</b></span><span>Q/Δt = kAΔT/L = <b>${sci(rate, 3)} W</b></span><span>Energy through in 1 minute: <b>${sci(rate * 60, 3)} J</b></span>`;
        st.rate = (12 * (v.A / 300) * (v.dT / 50) * (3 / v.L)) * v.mf;
      });
      const stop = loop((dt) => {
        if (still()) {
          if (!pk.length || pk.n !== st.rate) { const n = Math.round(st.rate * 1.6 || 0); pk = Array.from({ length: n }, (_, i) => ({ x: (i + 0.5) / n, y: (i * 0.618) % 1 })); pk.n = st.rate; }
        } else {
          accum += Math.max(0, dt) * (st.rate || 0);
          while (accum > 1) { accum -= 1; pk.push({ x: 0, y: Math.random() }); }
          pk.forEach((p) => { p.x += dt * 0.6; }); pk = pk.filter((p) => p.x <= 1);
        }
        st.draw();
      });
      ['m', 'A', 'L', 'dT'].forEach((k) => q(k).addEventListener('input', st.request));
      st.draw();
      return () => { stop(); st.destroy(); };
    },
    quiz: [
      { q: 'A single-pane window is replaced by a pane of the same glass that is twice as thick. With the same inside and outside temperatures, the rate of heat loss through it…', opts: ['halves', 'doubles', 'stays the same', 'quarters'], ans: 0, why: 'Q/Δt = kAΔT/L, so the rate ∝ 1/L. Twice the thickness, half the rate.' },
      { q: 'The area of a slab is doubled and the temperature difference across it is doubled. The rate of conduction is multiplied by…', opts: ['4', '2', '1', '8'], ans: 0, why: 'Rate ∝ A·ΔT, so 2 × 2 = 4.' },
      { q: 'On a cold day a metal railing feels much colder to the touch than a wooden bench, though both have been outside all night. Why?', opts: ['Metal has a much higher thermal conductivity, so energy leaves your hand faster', 'The metal is at a lower temperature than the wood', 'Wood produces its own heat', 'Metal has a higher specific heat, so it contains more cold'], ans: 0, why: 'Both are at air temperature (thermal equilibrium with the air). Your skin senses the rate of heat loss, and metal’s large k makes that rate much larger.' },
      {
        q: 'Slabs X and Y are made of the same material and have the same temperature difference across them. Y has twice the area and twice the thickness of X. Compare the heat-flow rates.',
        fig: SVG(320, 130, box(60, 40, 30, 50, 'var(--text)', 'var(--surface-2)') + tx(75, 112, 'X: area A, thickness L', { s: 11 }) + sa(65, 25, 90, 25, 'var(--muted)', 1.5) +
          box(200, 15, 60, 100, 'var(--text)', 'var(--surface-2)') + tx(230, 128, 'Y: area 2A, thickness 2L', { s: 11 }) + sa(210, 8, 250, 8, 'var(--muted)', 1.5)),
        opts: ['Equal', 'Y is twice X', 'X is twice Y', 'Y is four times X'],
        ans: 0,
        why: 'Rate ∝ A/L. For Y, (2A)/(2L) = A/L, the same as X. Doubling area helps exactly as much as doubling thickness hurts.',
      },
      {
        q: 'Three rods of the same metal connect the same hot and cold reservoirs. Rank the rate of heat flow through them.',
        fig: SVG(360, 130, [['1', 'A, L', 20, 40, 14], ['2', '2A, L', 20, 85, 28], ['3', 'A, 2L', 20, 125, 14]].map(([n, s, x, y, th], i) => {
          const len = i === 2 ? 200 : 100;
          return `<rect x="${70}" y="${y - th / 2 - 8}" width="${len}" height="${th}" fill="var(--muted)" opacity="0.6" stroke="var(--text)" stroke-width="1.5"/>` + tx(40, y - 4, `Rod ${n}`, { s: 12, w: 700 }) + tx(80 + len + 30, y - 4, s, { s: 12 });
        }).join('')),
        opts: ['2 > 1 > 3', '3 > 1 > 2', '1 = 2 = 3', '2 > 3 > 1'],
        ans: 0,
        why: 'Rate ∝ A/L. Rod 2: 2A/L (largest). Rod 1: A/L. Rod 3: A/(2L) (smallest).',
      },
      { q: 'Energy from the Sun reaches Earth across nearly empty space. By what process?', opts: ['Radiation', 'Conduction', 'Convection', 'Specific heat'], ans: 0, why: 'Conduction needs touching material and convection needs a moving fluid. Radiation (electromagnetic waves) is the only one that works through a vacuum.' },
      { q: 'A hot cup of tea cools in a room. As the tea’s temperature gets closer to room temperature, the rate at which it loses heat…', opts: ['decreases, because ΔT gets smaller', 'increases, because the tea has less energy left', 'stays constant', 'drops to zero immediately'], ans: 0, why: 'Rate ∝ ΔT. As the temperatures approach each other the driving difference shrinks, so cooling slows down. That is why temperature curves level off near equilibrium.' },
      { q: 'Air in a room above a radiator warms, rises and is replaced by cooler air, which is then warmed in turn. This mainly transfers heat by…', opts: ['convection', 'conduction', 'radiation', 'insulation'], ans: 0, why: 'In convection the warm fluid itself moves and carries its energy with it. (The radiator warms the nearest air layer by conduction first, but the room is heated by the circulating air.)' },
      (rng) => {
        const A = rng.pick([0.5, 1.0, 1.2, 1.5, 2.0]), dT = rng.int(1, 5) * 5, Lmm = rng.pick([3, 4, 5, 6, 8]), k = 0.8, P = (k * A * dT) / (Lmm / 1000);
        const f = (x) => num(x, 3) + ' W';
        return {
          q: `A glass window (k = 0.80 W/(m·K)) has area ${A} m² and thickness ${Lmm} mm. The inside is ${dT} °C warmer than the outside. At what rate does heat conduct through it?`,
          opts: nopts(P, [P / 1000, (k * dT) / (Lmm / 1000), k * A * dT * (Lmm / 1000)], f), ans: 0,
          why: `Q/Δt = kAΔT/L = 0.80 × ${A} × ${dT} / ${Lmm / 1000} m = ${f(P)}. Convert mm to m (÷1000) before dividing.`,
        };
      },
      (rng) => {
        const a = rng.pick([2, 3, 4]), b = rng.pick([2, 3, 4].filter((x) => x !== a));
        return {
          q: `A slab is replaced by one of the same material that is ${a} times as thick and has ${b} times the area. With the same ΔT, the conduction rate is multiplied by…`,
          opts: [frac(b, a), frac(a, b), String(a * b), String(a + b)], ans: 0,
          why: `Rate ∝ A/L, so the factor is ${b}/${a}${frac(b, a).includes('/') ? '' : ' = ' + frac(b, a)}. Area helps in proportion; thickness hurts in inverse proportion.`,
        };
      },
    ],
  };

  // Shared PV-plane setup for the canvas sims: V in litres, P in kPa (so P·V is in joules).
  function pvPlane(ctx, g, vMax = 52, pMax = 300) {
    const a = axes(ctx, g, { xMax: vMax, yMin: 0, yMax: pMax, yLabel: 'P (kPa)', xLabel: 'V (L) →' });
    ticks(ctx, a, g, [0, 10, 20, 30, 40, 50].filter((v) => v <= vMax), [0, 100, 200, 300].filter((p) => p <= pMax));
    return a;
  }
  const inv = (a, g, vMax, pMax) => ({ V: (x) => clamp(((x - g.x) / g.w) * vMax, 0, vMax), P: (y) => clamp(((g.y + g.h - y) / g.h) * pMax, 0, pMax) });

  // =====================================================================
  // 7. Internal energy depends only on temperature
  // =====================================================================
  C['th-internal-energy'] = {
    id: 'th-internal-energy',
    title: 'Internal energy depends only on temperature',
    builds: 'Each molecule carries an average kinetic energy of \\(\\tfrac32 k_BT\\). Add that up over all N molecules of an ideal gas and you get its total internal energy, so it too is set by the temperature.',
    big: 'For a monatomic ideal gas, <b>\\(U = \\tfrac32 nRT = \\tfrac32 Nk_BT\\)</b>. Internal energy depends <b>only on temperature</b> (for a given amount of gas): same T, same U, and \\(\\Delta U \\propto \\Delta T\\), <b>whatever path</b> the gas took.',
    core: ['t-U'],
    lesson: 'u4-first-law',
    teach(el) {
      el.innerHTML = `
<p class="lead">A gas stores energy as the motion of its molecules. Count it all up and a surprisingly simple result appears: you only need the thermometer reading.</p>
${eq('\\[ U = N\\cdot\\tfrac32 k_BT = \\tfrac32 nRT \\]', 'where \\(U\\) = internal energy of a monatomic ideal gas (J); \\(N k_B = nR\\). Since \\(PV = nRT\\), also \\(U = \\tfrac32 PV\\).')}
<ul>
<li>An ideal gas has no forces between molecules, so there is no potential energy to store: all of U is molecular kinetic energy.</li>
<li><b>Same T, same U</b> (for the same gas sample), even if P and V are completely different.</li>
<li>\\(\\Delta U = \\tfrac32 nR\\,\\Delta T\\): if T goes up, U goes up; if T is unchanged, \\(\\Delta U = 0\\). The path between two states does not matter, only where it starts and ends. U is a <b>state function</b>.</li>
</ul>
<div class="sim" data-sim="U">
  <canvas></canvas>
  <div class="sim-readout" data-k="ro"></div>
  <div class="sim-caption">One mole of monatomic gas. Drag state A and state B anywhere on the PV diagram. The curves are isotherms (constant T): every point on one has the same U. The two dashed routes from A to B are very different, yet both give the same ΔU. Put A and B on the same isotherm and ΔU = 0.</div>
</div>
${call('mistake', 'Common mistake', 'Thinking a gas at higher pressure must have more internal energy. A high-pressure, small-volume state and a low-pressure, large-volume state on the same isotherm have exactly the same U.')}
${check('One mole of an ideal gas is taken from state A to state B by two different paths. Which is the same for both paths?', ['ΔU', 'The heat added', 'The work done on the gas', 'All three'], 0, 'U depends only on the state (on T), so ΔU depends only on the endpoints. Heat and work do depend on the path.')}`;
      const host = el.querySelector('[data-sim="U"]'), q = q$(host), cv = host.querySelector('canvas');
      const VM = 52, PM = 300, pts = { A: { V: 12, P: 240 }, B: { V: 36, P: 80 } };
      let g = { x: 0, y: 0, w: 1, h: 1 }, a = null;
      const st = stage(cv, 0.5, (ctx, w, h) => {
        ctx.clearRect(0, 0, w, h);
        g = { x: 50, y: 14, w: w * 0.66 - 50, h: h - 44 };
        a = pvPlane(ctx, g, VM, PM);
        ctx.save(); ctx.beginPath(); ctx.rect(g.x, g.y, g.w, g.h); ctx.clip();
        [500, 1000, 2000, 3000, 4500, 6500, 9000, 12000].forEach((pv) => {
          plot(ctx, { X: (t) => a.X(1 + t), Y: (p) => a.Y(Math.min(p, PM * 1.02)) }, (t) => pv / (1 + t), VM - 1, rgba(tcol(pv / R, 0, 1500), 0.35), 1, 80);
        });
        const A = pts.A, B = pts.B;
        [[A, col('--pos')], [B, col('--accent')]].forEach(([s, c]) => plot(ctx, { X: (t) => a.X(1 + t), Y: (p) => a.Y(Math.min(p, PM * 1.05)) }, (t) => (s.P * s.V) / (1 + t), VM - 1, c, 2, 100));
        ctx.restore();
        ctx.save(); ctx.setLineDash([6, 5]); ctx.lineWidth = 2;
        ctx.strokeStyle = col('--warn'); ctx.beginPath(); ctx.moveTo(a.X(A.V), a.Y(A.P)); ctx.lineTo(a.X(B.V), a.Y(A.P)); ctx.lineTo(a.X(B.V), a.Y(B.P)); ctx.stroke();
        ctx.strokeStyle = col('--good'); ctx.beginPath(); ctx.moveTo(a.X(A.V), a.Y(A.P)); ctx.lineTo(a.X(A.V), a.Y(B.P)); ctx.lineTo(a.X(B.V), a.Y(B.P)); ctx.stroke();
        ctx.restore();
        [['A', A, col('--pos')], ['B', B, col('--accent')]].forEach(([L, s, c]) => {
          ctx.fillStyle = c; ctx.beginPath(); ctx.arc(a.X(s.V), a.Y(s.P), 8, 0, 7); ctx.fill();
          ctx.strokeStyle = col('--surface'); ctx.lineWidth = 2; ctx.stroke();
          text(ctx, L, a.X(s.V) + 12, a.Y(s.P) - 12, { weight: 700, color: c });
        });
        // U bars
        const UA = 1.5 * A.P * A.V, UB = 1.5 * B.P * B.V, TA = (A.P * A.V) / R, TB = (B.P * B.V) / R, mx = 1.5 * PM * VM * 0.75;
        const bx = w * 0.7, bw = w - bx - 12, base = h - 40, top = 40, hh = base - top;
        text(ctx, 'Internal energy U', bx + bw / 2, 16, { weight: 700, size: 12, color: col('--muted') });
        [['A', UA, TA, col('--pos')], ['B', UB, TB, col('--accent')]].forEach(([L, U, T, c], i) => {
          const x = bx + bw * (0.27 + 0.46 * i), bh = clamp(U / mx, 0, 1) * hh;
          ctx.fillStyle = c; ctx.fillRect(x - 18, base - bh, 36, bh);
          text(ctx, `${(U / 1000).toFixed(2)} kJ`, x, base - bh - 10, { size: 11, weight: 700 });
          text(ctx, `${L}: ${Math.round(T)} K`, x, base + 14, { size: 12, weight: 700, color: c });
        });
        ctx.strokeStyle = col('--text'); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(bx, base); ctx.lineTo(bx + bw, base); ctx.stroke();
        const dU = UB - UA;
        q('ro').innerHTML = `<span>T<sub>A</sub> = <b>${Math.round(TA)} K</b>, T<sub>B</sub> = <b>${Math.round(TB)} K</b></span><span>ΔU = (3/2)nRΔT = <b>${sgnJ(dU)}</b></span><span>${Math.abs(TB - TA) < 8 ? '<b>Same isotherm: ΔU ≈ 0</b>' : 'Same ΔU along <b>either</b> dashed path'}</span>`;
      });
      drag(cv, (x, y) => {
        if (!a) return null;
        let best = null, bd = 20;
        ['A', 'B'].forEach((k) => { const d = Math.hypot(x - a.X(pts[k].V), y - a.Y(pts[k].P)); if (d < bd) { bd = d; best = k; } });
        return best;
      }, (k, x, y) => { const m = inv(a, g, VM, PM); pts[k].V = clamp(m.V(x), 3, VM - 2); pts[k].P = clamp(m.P(y), 15, PM - 5); st.request(); });
      st.draw();
      return () => st.destroy();
    },
    quiz: [
      { q: 'What does the internal energy of a fixed amount of monatomic ideal gas depend on?', opts: ['Only its temperature', 'Only its pressure', 'Only its volume', 'Its pressure and volume separately, whatever the temperature'], ans: 0, why: 'U = (3/2)nRT: all of the energy is molecular kinetic energy, and the average of that is set by T. Different P and V combinations with the same PV (same T) have the same U.' },
      { q: 'Two samples each contain 1 mol of helium at 300 K. Sample 1 is at 100 kPa; sample 2 is at 300 kPa. Compare their internal energies.', opts: ['They are equal', 'Sample 2 has three times as much', 'Sample 1 has three times as much', 'Sample 2 has √3 times as much'], ans: 0, why: 'Same n and same T, so U = (3/2)nRT is the same. Sample 2 is simply squeezed into a third of the volume.' },
      {
        q: 'A gas goes from state A to state B along the path shown. The dashed curve is an isotherm through A and B. What is ΔU for the process?',
        fig: SVG(300, 170, sax(40, 150, 285, 14) + `<path d="${curve((x) => 150 - 3600 / (x - 10), 50, 270)}" fill="none" stroke="var(--muted)" stroke-width="1.5" stroke-dasharray="5 4"/>` +
          sa(70, 150 - 3600 / 60, 70, 140, 'var(--accent)', 2.5) + sa(70, 140, 240, 140, 'var(--accent)', 2.5) + sa(240, 140, 240, 150 - 3600 / 230 + 2, 'var(--accent)', 2.5) +
          dot(70, 150 - 3600 / 60, 'var(--pos)', 5) + tx(62, 150 - 3600 / 60 - 4, 'A', { w: 700, a: 'end' }) + dot(240, 150 - 3600 / 230, 'var(--pos)', 5) + tx(252, 150 - 3600 / 230 - 8, 'B', { w: 700 })),
        opts: ['Zero', 'Positive', 'Negative', 'Cannot tell without the work done'],
        ans: 0,
        why: 'A and B lie on the same isotherm, so T<sub>A</sub> = T<sub>B</sub> and U<sub>A</sub> = U<sub>B</sub>. The roundabout path does not matter: ΔU = 0.',
      },
      {
        q: 'Three states of the same sample of ideal gas are marked on the PV diagram. Rank their internal energies.',
        fig: SVG(300, 170, sax(40, 150, 285, 14) + [80, 120, 160, 200, 240].map((x) => sl(x, 150, x, 146, 'var(--text)', 1)).join('') + [40, 80, 120].map((y) => sl(40, y, 44, y, 'var(--text)', 1)).join('') +
          dot(80, 40, 'var(--accent)', 6) + tx(92, 36, 'X', { w: 700, a: 'start' }) + dot(160, 80, 'var(--accent)', 6) + tx(172, 76, 'Y', { w: 700, a: 'start' }) + dot(240, 120, 'var(--accent)', 6) + tx(252, 116, 'Z', { w: 700, a: 'start' }) +
          tx(150, 166, 'X: (V, 3P)   Y: (3V, 2P)   Z: (5V, P)', { s: 11, c: 'var(--muted)' })),
        opts: ['Y > Z > X', 'X > Y > Z', 'X = Y = Z', 'Z > Y > X'],
        ans: 0,
        why: 'U ∝ T ∝ PV. X: 1×3 = 3. Y: 3×2 = 6. Z: 5×1 = 5. So Y > Z > X. Neither the highest pressure nor the largest volume alone decides it.',
      },
      { q: 'At the same temperature, container 2 holds twice as many moles of the same ideal gas as container 1. Compared with container 1, the internal energy of container 2 is…', opts: ['twice as large', 'the same, because the temperature is the same', 'half as large', 'four times as large'], ans: 0, why: 'Same T means the same average kinetic energy per molecule; twice as many molecules means twice the total. U = (3/2)nRT ∝ n.' },
      { q: 'An ideal gas is compressed at constant pressure to half its original volume. Its internal energy…', opts: ['halves', 'doubles', 'stays the same', 'quarters'], ans: 0, why: 'At constant P, T ∝ V, so halving V halves T. U ∝ T, so U halves. (Equivalently U = (3/2)PV.)' },
      { q: 'The internal energy of an ideal gas is doubled. By what factor does the rms speed of its molecules change?', opts: ['√2', '2', '4', '1/√2'], ans: 0, why: 'Doubling U (same gas) means doubling T. Average kinetic energy doubles, so v<sub>rms</sub> ∝ √T goes up by √2.' },
      (rng) => {
        const n = rng.pick([0.5, 1, 2, 3, 4]), T = rng.int(25, 60) * 10, U = 1.5 * n * R * T;
        const f = (x) => num(x, 3) + ' J';
        return {
          q: `What is the internal energy of ${n} mol of a monatomic ideal gas at ${T} K? (R = 8.31 J/(mol·K))`,
          opts: nopts(U, [n * R * T, 3 * n * R * T, 1.5 * n * R * (T - 273)], f), ans: 0,
          why: `U = (3/2)nRT = 1.5 × ${n} × 8.31 × ${T} = ${f(U)}. Forgetting the 3/2 gives nRT, which is PV, not U.`,
        };
      },
      (rng) => {
        const n = rng.pick([1, 2, 3]), T1 = rng.int(20, 40) * 10, dT = rng.pick([-1, 1]) * rng.int(5, 20) * 10, dU = 1.5 * n * R * dT;
        const f = (x) => (x > 0 ? '+' : '') + num(x, 3) + ' J';
        return {
          q: `${n} mol of a monatomic ideal gas goes from ${T1} K to ${T1 + dT} K by some process. What is the change in its internal energy?`,
          opts: nopts(dU, [-dU, n * R * dT, 1.5 * n * R * (T1 + dT)], f), ans: 0,
          why: `ΔU = (3/2)nRΔT = 1.5 × ${n} × 8.31 × (${dT}) = ${f(dU)}. Only the temperature change matters, not the process.`,
        };
      },
    ],
  };

  // =====================================================================
  // 8. Work on a gas and area on a PV diagram
  // =====================================================================
  C['th-work'] = {
    id: 'th-work',
    title: 'Work on a gas and area on a PV diagram',
    builds: 'Pressure is the force per area the molecules exert on a wall. If that wall is a piston and it moves, force acts through a distance, and energy is transferred as work.',
    big: 'The work done <b>on</b> a gas is <b>\\(W = -P\\Delta V\\)</b> (constant P). <b>Compression</b> (\\(\\Delta V < 0\\)) gives \\(W > 0\\); <b>expansion</b> gives \\(W < 0\\). On a PV diagram, \\(|W|\\) is the <b>area under the path</b>.',
    core: ['t-area'],
    lesson: 'u4-first-law',
    teach(el) {
      el.innerHTML = `
<p class="lead">Push a piston into a gas and you hand the gas energy. Let the gas push the piston out and the gas hands energy to the piston. Either way, the energy transferred is work.</p>
<p>The gas pushes on a piston of area \\(A\\) with force \\(F = PA\\). If the piston moves a distance \\(d\\), the volume changes by \\(\\Delta V = Ad\\) and the work the gas does is \\(Fd = PA\\,d = P\\Delta V\\). The work done <em>on</em> the gas is the opposite:</p>
${eq('\\[ W = -P\\,\\Delta V \\]', 'where \\(W\\) = work done <b>on</b> the gas (J); \\(P\\) in Pa; \\(\\Delta V = V_f - V_i\\) in m³. Handy shortcut: 1 kPa × 1 L = 1 J.')}
<p>When the pressure changes during the process, the work is still the <b>area under the curve</b> on a PV diagram. The sign comes from the direction: moving <b>left</b> (compression) means positive work on the gas, moving <b>right</b> (expansion) means negative. A vertical path (constant V) has no area, so \\(W = 0\\).</p>
<div class="sim" data-sim="W">
  <canvas></canvas>
  <div class="sim-readout" data-k="ro"></div>
  <div class="sim-caption">Start state A is fixed. Drag the end state B. The shaded area under the straight path is |W|; it turns orange when the gas expands (gas does work, W on gas &lt; 0) and blue when it is compressed (W on gas &gt; 0). The piston on the right replays the process.</div>
</div>
${call('mistake', 'Common mistake', 'Getting the sign backwards. On the AP exam W is work done <b>on</b> the gas: an expanding gas does positive work on its surroundings, so W (on the gas) is negative.')}
${check('A gas expands from 2.0 L to 5.0 L at a constant 100 kPa. The work done on the gas is…', ['−300 J', '+300 J', '−500 J', '+30 000 J'], 0, 'W = −PΔV = −(100 kPa)(3.0 L) = −300 J (kPa·L = J). Expansion, so negative.')}`;
      const host = el.querySelector('[data-sim="W"]'), q = q$(host), cv = host.querySelector('canvas');
      const VM = 52, PM = 300, A = { V: 15, P: 200 }, B = { V: 40, P: 120 };
      let g = { x: 0, y: 0, w: 1, h: 1 }, a = null, ph = 0;
      const st = stage(cv, 0.5, (ctx, w, h) => {
        ctx.clearRect(0, 0, w, h);
        g = { x: 50, y: 14, w: w * 0.66 - 50, h: h - 44 };
        a = pvPlane(ctx, g, VM, PM);
        const W = -0.5 * (A.P + B.P) * (B.V - A.V), exp = B.V > A.V, c = Math.abs(B.V - A.V) < 0.3 ? col('--muted') : exp ? col('--warn') : col('--neg');
        ctx.fillStyle = rgba(c, 0.28); ctx.beginPath(); ctx.moveTo(a.X(A.V), a.Y(0)); ctx.lineTo(a.X(A.V), a.Y(A.P)); ctx.lineTo(a.X(B.V), a.Y(B.P)); ctx.lineTo(a.X(B.V), a.Y(0)); ctx.closePath(); ctx.fill();
        { const x1 = a.X(A.V), y1 = a.Y(A.P), x2 = a.X(B.V), y2 = a.Y(B.P), d = Math.hypot(x2 - x1, y2 - y1);
          if (d > 24) arrow(ctx, x1, y1, x2 - ((x2 - x1) / d) * 10, y2 - ((y2 - y1) / d) * 10, col('--pos'), 3, 11); }
        if (Math.abs(B.V - A.V) > 4) text(ctx, `|W| = area = ${fmtJ(Math.abs(W))}`, a.X((A.V + B.V) / 2), a.Y(Math.min(A.P, B.P) / 2), { weight: 700, size: 12 });
        ctx.fillStyle = col('--text'); ctx.beginPath(); ctx.arc(a.X(A.V), a.Y(A.P), 6, 0, 7); ctx.fill(); text(ctx, 'A', a.X(A.V) - 12, a.Y(A.P) - 10, { weight: 700 });
        ctx.fillStyle = col('--pos'); ctx.beginPath(); ctx.arc(a.X(B.V), a.Y(B.P), 8, 0, 7); ctx.fill(); ctx.strokeStyle = col('--surface'); ctx.lineWidth = 2; ctx.stroke();
        text(ctx, 'B (drag)', a.X(B.V) + 12, a.Y(B.P) - 12, { weight: 700, align: 'left', color: col('--pos') });
        // piston replay
        const f = still() ? 1 : (1 - Math.cos(ph)) / 2, V = A.V + (B.V - A.V) * f, P = A.P + (B.P - A.P) * f;
        const cx = w * 0.72, cw = Math.min(120, w * 0.2), base = h - 26, ht = (h - 70) * (V / VM);
        ctx.fillStyle = rgba(tcol((P * V) / R, 100, 1600), 0.25); ctx.fillRect(cx, base - ht, cw, ht);
        ctx.strokeStyle = col('--text'); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(cx, 24); ctx.lineTo(cx, base); ctx.lineTo(cx + cw, base); ctx.lineTo(cx + cw, 24); ctx.stroke();
        ctx.fillStyle = col('--muted'); ctx.fillRect(cx + 3, base - ht - 10, cw - 6, 10); ctx.fillRect(cx + cw / 2 - 4, 14, 8, base - ht - 24);
        const goingUp = (B.V > A.V) === (Math.sin(ph) > 0 || still());
        if (Math.abs(B.V - A.V) > 1) arrow(ctx, cx + cw + 16, base - ht + (goingUp ? 14 : -14), cx + cw + 16, base - ht + (goingUp ? -14 : 14), goingUp ? col('--warn') : col('--neg'), 3, 9);
        text(ctx, `${V.toFixed(1)} L`, cx + cw / 2, base - ht / 2, { weight: 700 });
        text(ctx, goingUp ? 'gas pushes piston out' : 'piston pushes gas in', cx + cw / 2, base + 14, { size: 11, color: col('--muted') });
        q('ro').innerHTML = `<span>ΔV = <b>${minus((B.V - A.V).toFixed(1))} L</b></span><span>average P = <b>${Math.round((A.P + B.P) / 2)} kPa</b></span><span>W on gas = <b>${sgnJ(W)}</b> (|W| = area)</span><span>${Math.abs(B.V - A.V) < 0.3 ? 'No volume change: <b>W = 0</b>' : exp ? 'Expansion: gas does work, <b>W &lt; 0</b>' : 'Compression: work done on gas, <b>W &gt; 0</b>'}</span>`;
      });
      drag(cv, (x, y) => (a && Math.hypot(x - a.X(B.V), y - a.Y(B.P)) < 22 ? 'B' : null),
        (k, x, y) => { const m = inv(a, g, VM, PM); B.V = clamp(m.V(x), 3, VM - 2); B.P = clamp(m.P(y), 15, PM - 5); st.request(); });
      const stop = loop((dt) => { if (!still()) ph += Math.max(0, dt) * 1.8; st.draw(); });
      st.draw();
      return () => { stop(); st.destroy(); };
    },
    quiz: [
      { q: 'A gas expands and pushes a piston outward. Using the AP convention (W = work done on the gas), W is…', opts: ['negative', 'positive', 'zero', 'positive or negative depending on the temperature'], ans: 0, why: 'The gas pushes the piston through a distance, so the gas does positive work on the surroundings and the surroundings do negative work on the gas: W = −PΔV < 0 when ΔV > 0.' },
      { q: 'A gas is heated in a rigid, sealed container so that its pressure triples. How much work is done on the gas?', opts: ['Zero', 'Positive, because the pressure rose', 'Negative, because the gas got hotter', '−PΔV with ΔV = 3V'], ans: 0, why: 'Work needs the boundary to move: W = −PΔV and ΔV = 0. On a PV diagram the path is vertical, with zero area under it.' },
      {
        q: 'The gas follows the path from A to B shown. How much work is done on the gas?',
        fig: SVG(320, 170, sax(40, 150, 305, 14, 'V (m³)', 'P (kPa)') + sl(40, 60, 46, 60) + tx(34, 64, '200', { a: 'end', s: 11 }) +
          [[80, '0.010'], [230, '0.040']].map(([x, s]) => sl(x, 150, x, 146) + tx(x, 166, s, { s: 11 })).join('') +
          `<rect x="80" y="60" width="150" height="90" fill="var(--warn)" opacity="0.25"/>` + sa(80, 60, 230, 60, 'var(--pos)', 3) + dot(80, 60) + tx(80, 50, 'A', { w: 700 }) + dot(230, 60) + tx(232, 50, 'B', { w: 700 })),
        opts: ['−6000 J', '+6000 J', '−8000 J', '−6 J'],
        ans: 0,
        why: 'W = −PΔV = −(200 × 10³ Pa)(0.040 − 0.010 m³) = −6000 J. The gas expands, so the work done on it is negative; its magnitude is the shaded area.',
      },
      {
        q: 'A gas is taken from state A to state B along path 1 or along path 2. Along which path does the gas do more work on its surroundings?',
        fig: SVG(300, 170, sax(40, 150, 285, 14) + sa(70, 40, 240, 40, 'var(--pos)', 2.5) + sa(240, 40, 240, 116, 'var(--pos)', 2.5) + sa(70, 40, 70, 120, 'var(--accent)', 2.5) + sa(70, 120, 233, 120, 'var(--accent)', 2.5) +
          dot(70, 40) + tx(60, 36, 'A', { w: 700, a: 'end' }) + dot(240, 120) + tx(250, 126, 'B', { w: 700, a: 'start' }) + tx(155, 32, '1', { c: 'var(--pos)', w: 700 }) + tx(155, 136, '2', { c: 'var(--accent)', w: 700 })),
        opts: ['Path 1, because it expands at higher pressure, so the area under it is larger', 'Path 2, because it ends at lower pressure', 'The same, because both start at A and end at B', 'Neither: the vertical segments cancel'],
        ans: 0,
        why: 'Work depends on the path. Both expand by the same ΔV, but path 1 does it at the high pressure, so the area under path 1 is larger. (ΔU is the same for both; W is not.)',
      },
      { q: 'A gas expands at a constant pressure of 150 kPa from 2.0 L to 6.0 L. The work done on the gas is…', opts: ['−600 J', '+600 J', '−600 000 J', '−0.6 J'], ans: 0, why: 'kPa × L = J, so W = −PΔV = −150 × 4.0 = −600 J. In SI: −(1.5 × 10⁵ Pa)(4.0 × 10⁻³ m³) = −600 J.' },
      { q: 'Why does pushing a piston into a gas increase the energy of the gas, in terms of molecules?', opts: ['Molecules bounce off the inward-moving piston faster than they arrived, gaining kinetic energy', 'The piston adds new molecules to the gas', 'The molecules are squeezed and get bigger', 'The gas loses energy because its volume decreases'], ans: 0, why: 'Like a ball hit by a moving bat, a molecule rebounding from a piston moving toward it leaves faster. Summed over all collisions, that is the positive work done on the gas.' },
      {
        q: 'A gas goes from A to B and then back to A along the same straight line. What is the total work done on the gas?',
        fig: SVG(300, 160, sax(40, 140, 285, 14) + sa(80, 50, 232, 108, 'var(--pos)', 2.5) + sa(232, 116, 80, 58, 'var(--accent)', 2.5) + dot(76, 52) + tx(66, 48, 'A', { w: 700, a: 'end' }) + dot(240, 114) + tx(250, 118, 'B', { w: 700, a: 'start' })),
        opts: ['Zero', 'Twice the area under AB', 'The area under AB', 'Negative, because the gas expanded first'],
        ans: 0,
        why: 'Going out, W = −(area under AB). Coming back, W = +(the same area). They cancel. A path that encloses no area does no net work.',
      },
      (rng) => {
        const P = rng.int(5, 30) * 10, V1 = rng.int(2, 12), dV = rng.pick([-1, 1]) * rng.int(2, 8), V2 = V1 + dV + (V1 + dV <= 0 ? 10 : 0), W = -P * (V2 - V1);
        const f = (x) => (x > 0 ? '+' : '') + num(x, 3) + ' J';
        return {
          q: `A gas at a constant pressure of ${P} kPa goes from ${V1}.0 L to ${V2}.0 L. How much work is done on the gas?`,
          opts: nopts(W, [-W, W * 1000, P * V2 * (W < 0 ? -1 : 1)], f), ans: 0,
          why: `W = −PΔV = −(${P} kPa)(${V2 - V1} L) = ${f(W)} (1 kPa·L = 1 J). ${V2 > V1 ? 'Expansion, so W on the gas is negative.' : 'Compression, so W on the gas is positive.'}`,
        };
      },
      (rng) => {
        const P1 = rng.int(15, 30) * 10, P2 = rng.int(4, 12) * 10, V1 = rng.int(2, 5) * 2, V2 = V1 + rng.int(3, 8) * 2, W = -0.5 * (P1 + P2) * (V2 - V1);
        const f = (x) => (x > 0 ? '+' : '') + num(x, 3) + ' J';
        return {
          q: `A gas expands along a straight-line path on a PV diagram from (${V1} L, ${P1} kPa) to (${V2} L, ${P2} kPa). How much work is done on the gas?`,
          fig: SVG(300, 170, sax(40, 150, 285, 14, 'V', 'P') + `<polygon points="80,${150 - P1 / 3} 240,${150 - P2 / 3} 240,150 80,150" fill="var(--warn)" opacity="0.25"/>` + sa(80, 150 - P1 / 3, 240, 150 - P2 / 3, 'var(--pos)', 2.5) +
            tx(84, 150 - P1 / 3 - 8, `(${V1} L, ${P1} kPa)`, { s: 11, a: 'start' }) + tx(236, 150 - P2 / 3 + 22, `(${V2} L, ${P2} kPa)`, { s: 11, a: 'end' })),
          opts: nopts(W, [-W, -P1 * (V2 - V1), -P2 * (V2 - V1)], f), ans: 0,
          why: `|W| is the trapezoid area: ½(${P1} + ${P2}) kPa × ${V2 - V1} L = ${num(-W)} J. The gas expands, so W on the gas = ${f(W)}.`,
        };
      },
    ],
  };

  // =====================================================================
  // 9. The first law
  // =====================================================================
  C['th-first-law'] = {
    id: 'th-first-law',
    title: 'The first law: ΔU = Q + W',
    builds: 'You now know two ways to change a gas’s energy: heat \\(Q\\) flowing in because of a temperature difference, and work \\(W\\) done on it by a moving piston. The internal energy U (set by T) changes by exactly their sum.',
    big: '<b>\\(\\Delta U = Q + W\\)</b>: energy conservation for a gas. \\(Q\\) = heat added <b>to</b> the gas, \\(W\\) = work done <b>on</b> the gas. Each can be positive or negative, and only their <b>sum</b> sets ΔU (and so the change in temperature).',
    core: ['t-first'],
    lesson: 'u4-first-law',
    teach(el) {
      el.innerHTML = `
<p class="lead">Energy cannot appear from nowhere. Every joule that enters a gas, by heating or by squeezing, ends up as internal energy unless it leaves again.</p>
${eq('\\[ \\Delta U = Q + W \\]', 'where \\(\\Delta U\\) = change in internal energy (\\(= \\tfrac32 nR\\Delta T\\) for a monatomic ideal gas); \\(Q > 0\\) when heat flows <b>into</b> the gas; \\(W > 0\\) when work is done <b>on</b> the gas (compression).')}
${tbl(['', 'positive', 'negative'], [['\\(Q\\)', 'heat flows into the gas', 'heat flows out of the gas'], ['\\(W\\)', 'gas is compressed', 'gas expands'], ['\\(\\Delta U\\)', 'T rises', 'T falls']])}
<p>A consequence: a rising temperature does <em>not</em> prove heat was added. Squeeze a gas quickly with no heat flow and W alone raises U. And a gas can absorb heat yet cool down, if it does even more work as it expands.</p>
<div class="sim" data-sim="fl">
  <canvas></canvas>
  <div class="sim-controls">
    <label>Heat into gas Q <input type="range" data-k="Q" min="-600" max="600" step="20" value="400"> <span data-k="Qv"></span></label>
    <label>Work on gas W <input type="range" data-k="W" min="-600" max="600" step="20" value="-150"> <span data-k="Wv"></span></label>
  </div>
  <div class="sim-readout" data-k="ro"></div>
  <div class="sim-caption">One mole of monatomic gas starting at 300 K. The flame/ice arrow is Q, the piston arrow is W, and the colour of the gas shows its final temperature. The bars always obey ΔU = Q + W. Try Q = +400 J with W = −400 J: heat goes in, yet the temperature does not change.</div>
</div>
${call('mistake', 'Common mistake', 'Using the “work done by the gas” sign by accident. Some textbooks write ΔU = Q − W<sub>by</sub>. The AP exam uses ΔU = Q + W with W done <b>on</b> the gas; the two agree because W<sub>on</sub> = −W<sub>by</sub>.')}
${check('A gas absorbs 500 J of heat and does 200 J of work on its surroundings. ΔU =', ['+300 J', '+700 J', '−300 J', '−700 J'], 0, 'Q = +500 J; the gas does work, so W on gas = −200 J. ΔU = 500 + (−200) = +300 J.')}`;
      const host = el.querySelector('[data-sim="fl"]'), q = q$(host), cv = host.querySelector('canvas');
      const ps = gas(26, 9);
      let cyl = { w: 100, h: 100 };
      const st = stage(cv, 0.5, (ctx, w, h) => {
        ctx.clearRect(0, 0, w, h);
        const Q = +q('Q').value, W = +q('W').value, dU = Q + W, T = 300 + dU / (1.5 * R);
        q('Qv').textContent = sgnJ(Q); q('Wv').textContent = sgnJ(W);
        // cylinder
        const cx = Math.max(70, w * 0.16), cw = Math.min(130, w * 0.2), base = h - 52, ht = (h - 120) * (0.62 - W / 2400);
        ctx.fillStyle = rgba(tcol(T, 200, 400), 0.4); ctx.fillRect(cx, base - ht, cw, ht);
        ctx.strokeStyle = col('--text'); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(cx, 16); ctx.lineTo(cx, base); ctx.lineTo(cx + cw, base); ctx.lineTo(cx + cw, 16); ctx.stroke();
        ctx.fillStyle = col('--muted'); ctx.fillRect(cx + 3, base - ht - 10, cw - 6, 10);
        cyl = { x: cx + 4, y: base - ht + 4, w: cw - 8, h: ht - 8 };
        drawGas(ctx, ps, cyl, tcol(T, 200, 400), 3.5);
        text(ctx, `${Math.round(T)} K`, cx + cw / 2, base - ht / 2, { weight: 700, size: 14 });
        // W arrow at piston
        if (Math.abs(W) >= 20) {
          const L = 12 + Math.abs(W) / 18, y = base - ht - 12;
          if (W > 0) arrow(ctx, cx + cw / 2, y - L - 6, cx + cw / 2, y - 4, col('--accent'), 4, 11); else arrow(ctx, cx + cw / 2, y - 4, cx + cw / 2, y - L - 6, col('--accent'), 4, 11);
          text(ctx, W > 0 ? 'W > 0' : 'W < 0', cx + cw + 8, y - L / 2 - 4, { align: 'left', size: 11, weight: 700, color: col('--accent') });
        }
        // Q arrow at the bottom
        if (Math.abs(Q) >= 20) {
          const L = 8 + Math.abs(Q) / 22, y1 = base + 6, x = cx + cw / 2;
          if (Q > 0) arrow(ctx, x, y1 + L + 4, x, y1, col('--pos'), 4, 11); else arrow(ctx, x, y1, x, y1 + L + 4, col('--neg'), 4, 11);
          text(ctx, Q > 0 ? 'Q > 0' : 'Q < 0', x + 14, y1 + 18, { align: 'left', size: 11, weight: 700, color: Q > 0 ? col('--pos') : col('--neg') });
        }
        // bars
        const bb = { x: w * 0.48, y: 12, w: w * 0.5 - 12, h: h - 40 };
        sbars(ctx, bb, [['Q', Q, col('--pos')], ['W', W, col('--accent')], ['ΔU = Q + W', dU, col('--good')]], 1200);
        q('ro').innerHTML = `<span>ΔU = Q + W = ${sgnJ(Q)} + (${sgnJ(W)}) = <b>${sgnJ(dU)}</b></span><span>ΔT = ΔU / (1.5 nR) = <b>${minus((dU / (1.5 * R)).toFixed(1))} K</b></span><span>${Math.abs(dU) < 1 ? '<b>Temperature unchanged</b>' : dU > 0 ? 'Gas <b>warms</b>' : 'Gas <b>cools</b>'}</span>`;
      });
      const stop = loop((dt) => {
        const T = 300 + (+q('Q').value + +q('W').value) / (1.5 * R);
        if (!still()) stepGas(ps, dt, 6 * Math.sqrt(Math.max(T, 20)), cyl);
        st.draw();
      });
      ['Q', 'W'].forEach((k) => q(k).addEventListener('input', st.request));
      st.draw();
      return () => { stop(); st.destroy(); };
    },
    quiz: [
      { q: 'A gas is compressed quickly in an insulated cylinder, so no heat flows (Q = 0). Its temperature…', opts: ['rises, because W > 0 and so ΔU > 0', 'stays the same, because no heat was added', 'falls, because the volume decreased', 'rises, because heat flows in from the piston'], ans: 0, why: 'ΔU = Q + W = 0 + W. Compression means positive work on the gas, so U and T rise with no heat at all. (This is why a bicycle pump gets warm.)' },
      { q: 'The temperature of a gas sample increased. Which conclusion is justified?', opts: ['Q + W was positive', 'Heat must have been added to the gas', 'Work must have been done on the gas', 'Both Q and W were positive'], ans: 0, why: 'A higher T means ΔU > 0, and ΔU = Q + W. Only the sum is known to be positive; either term alone could be zero or even negative.' },
      { q: 'A physics textbook writes the first law as ΔU = Q − W. In that book, W must stand for…', opts: ['work done by the gas', 'work done on the gas', 'the weight of the piston', 'heat lost by the gas'], ans: 0, why: 'Work done by the gas is the negative of work done on it (W<sub>by</sub> = −W<sub>on</sub>), so ΔU = Q + W<sub>on</sub> = Q − W<sub>by</sub>. The AP exam uses W done on the gas.' },
      {
        q: 'The energy bar chart shows Q and W for a process. What must the ΔU bar be?',
        fig: SVG(300, 170, sl(20, 85, 280, 85, 'var(--text)', 1.5) + `<rect x="50" y="35" width="40" height="50" fill="var(--pos)"/><rect x="130" y="85" width="40" height="20" fill="var(--accent)"/><rect x="210" y="35" width="40" height="50" fill="none" stroke="var(--muted)" stroke-width="2" stroke-dasharray="5 4"/>` +
          tx(70, 28, '+400 J', { s: 12, w: 700 }) + tx(150, 120, '−150 J', { s: 12, w: 700 }) + tx(230, 66, '?', { s: 16, w: 700 }) + tx(70, 160, 'Q', { w: 700 }) + tx(150, 160, 'W', { w: 700 }) + tx(230, 160, 'ΔU', { w: 700 })),
        opts: ['+250 J', '+550 J', '−250 J', '−550 J'],
        ans: 0,
        why: 'ΔU = Q + W = (+400 J) + (−150 J) = +250 J. The gas took in 400 J as heat and gave 150 J back as work while expanding.',
      },
      {
        q: 'A flame heats a gas in a cylinder while the gas pushes a frictionless piston upward. Which signs are correct?',
        fig: SVG(300, 170, `<path d="M90 20 L90 120 L170 120 L170 20" fill="none" stroke="var(--text)" stroke-width="3"/><rect x="93" y="60" width="74" height="58" fill="var(--pos)" opacity="0.25"/><rect x="93" y="50" width="74" height="10" fill="var(--muted)"/>` +
          sa(185, 60, 185, 24, 'var(--accent)', 3) + tx(195, 44, 'piston rises', { a: 'start', s: 12 }) + `<path d="M118 160 Q112 145 124 132 Q126 146 132 140 Q140 150 130 160 Z" fill="var(--warn)"/>` + sa(160, 158, 160, 126, 'var(--pos)', 3) + tx(170, 150, 'heat', { a: 'start', s: 12 })),
        opts: ['Q > 0 and W < 0', 'Q > 0 and W > 0', 'Q < 0 and W < 0', 'Q < 0 and W > 0'],
        ans: 0,
        why: 'Heat flows in from the flame, so Q > 0. The gas expands and does work on the piston, so the work done on the gas is negative: W < 0.',
      },
      { q: 'A gas expands slowly while its temperature is held constant. Which statement is true?', opts: ['Heat flows into the gas, equal in size to the work the gas does', 'No heat flows, because the temperature is constant', 'Heat flows out of the gas', 'The internal energy increases'], ans: 0, why: 'Constant T means ΔU = 0, so Q = −W. Expanding means W < 0, so Q > 0: every joule of work the gas does is replaced by heat flowing in.' },
      { q: 'A gas loses 300 J of heat while 300 J of work is done on it. What happens to its temperature?', opts: ['It stays the same', 'It rises', 'It falls', 'It doubles'], ans: 0, why: 'ΔU = Q + W = −300 + 300 = 0. No change in internal energy means no change in temperature for an ideal gas.' },
      (rng) => {
        const Qm = rng.int(2, 15) * 50, Wm = rng.int(1, 12) * 50, qin = rng.pick([true, false]), won = rng.pick([true, false]);
        const Q = qin ? Qm : -Qm, W = won ? Wm : -Wm, dU = Q + W;
        const f = (x) => (x > 0 ? '+' : '') + num(x, 3) + ' J';
        return {
          q: `A gas ${qin ? 'absorbs' : 'gives off'} ${Qm} J of heat while ${won ? `${Wm} J of work is done on it` : `it does ${Wm} J of work on its surroundings`}. What is the change in its internal energy?`,
          opts: nopts(dU, [Q - W, -Q - W, -dU, Qm + Wm], f), ans: 0,
          why: `Q = ${f(Q)} (${qin ? 'in' : 'out'}); W on the gas = ${f(W)} (${won ? 'work done on it' : 'it does work, so negative'}). ΔU = Q + W = ${f(dU)}.`,
        };
      },
      (rng) => {
        const n = rng.pick([1, 2]), dT = rng.int(2, 8) * 10, dU = 1.5 * n * R * dT, Wm = rng.int(2, 8) * 100, W = -Wm, Q = dU - W;
        const f = (x) => (x > 0 ? '+' : '') + num(x, 3) + ' J';
        return {
          q: `${n} mol of a monatomic ideal gas warms by ${dT} K while doing ${Wm} J of work on its surroundings. How much heat was added to the gas? (R = 8.31 J/(mol·K))`,
          opts: nopts(Q, [dU + W, dU, n * R * dT + Wm], f), ans: 0,
          why: `ΔU = (3/2)nRΔT = 1.5 × ${n} × 8.31 × ${dT} = ${num(dU)} J. W on the gas = −${Wm} J. Q = ΔU − W = ${num(dU)} + ${Wm} = ${f(Q)}.`,
        };
      },
    ],
  };

  // =====================================================================
  // 10. Special processes
  // =====================================================================
  C['th-processes'] = {
    id: 'th-processes',
    title: 'Isochoric, isobaric, isothermal, adiabatic',
    builds: 'The first law \\(\\Delta U = Q + W\\) holds for every process. In four special processes one quantity is held fixed, which makes one term zero (or simple) and lets you find the signs of the others immediately.',
    big: '<b>Isochoric</b> (constant V): \\(W = 0\\), so \\(\\Delta U = Q\\). <b>Isobaric</b> (constant P): \\(W = -P\\Delta V\\). <b>Isothermal</b> (constant T): \\(\\Delta U = 0\\), so \\(Q = -W\\). <b>Adiabatic</b> (no heat): \\(Q = 0\\), so \\(\\Delta U = W\\).',
    core: ['t-process'],
    lesson: 'u4-first-law',
    teach(el) {
      el.innerHTML = `
<p class="lead">Each special process freezes one thing. Spot what is frozen, set that term to zero, and the first law hands you the rest.</p>
${tbl(['Process', 'Held fixed', 'PV path', 'What is zero', 'First law becomes'], [['Isochoric', 'V', 'vertical line', 'W = 0', 'ΔU = Q'], ['Isobaric', 'P', 'horizontal line', 'nothing', 'W = −PΔV, ΔU = Q + W'], ['Isothermal', 'T', 'hyperbola PV = const', 'ΔU = 0', 'Q = −W'], ['Adiabatic', 'no heat flow', 'curve steeper than an isotherm', 'Q = 0', 'ΔU = W']])}
<p>The adiabat is steeper because, with no heat flowing in, an expanding gas pays for its work out of its own internal energy and cools, so its pressure falls faster than at constant temperature. Compress it adiabatically and it heats up.</p>
<div class="sim" data-sim="proc">
  <canvas></canvas>
  <div class="sim-controls">
    <label>Process <select data-k="p"><option value="isobaric">isobaric (constant P)</option><option value="isochoric">isochoric (constant V)</option><option value="isothermal">isothermal (constant T)</option><option value="adiabatic">adiabatic (Q = 0)</option></select></label>
    <label><span data-k="sn">Final volume</span> <input type="range" data-k="s" min="0" max="100" value="75"> <span data-k="sv"></span></label>
  </div>
  <div class="sim-readout" data-k="ro"></div>
  <div class="sim-caption">One mole of monatomic gas starting at 100 kPa and 25 L (about 301 K). The faint curve is the isotherm through the start. Shaded area = |W|. Predict the signs of Q, W and ΔU before you move the slider, then check the bars. Compare an isothermal and an adiabatic expansion to the same volume: the adiabat ends lower, and colder.</div>
</div>
${call('mistake', 'Common mistake', 'Mixing up isothermal and adiabatic. Isothermal means <em>no temperature change</em> (heat does flow, Q = −W). Adiabatic means <em>no heat flow</em> (the temperature does change, ΔU = W).')}
${call('ap', 'On the AP exam', 'A common task is filling a table with +, − or 0 for Q, W and ΔU for each leg of a process. Find W from the direction of the volume change and ΔU from the temperature (PV) change, then get Q = ΔU − W.')}`;
      const host = el.querySelector('[data-sim="proc"]'), q = q$(host), cv = host.querySelector('canvas');
      const P0 = 100, V0 = 25, T0 = (P0 * V0) / R;
      function state() {
        const p = q('p').value, t = +q('s').value / 100;
        if (p === 'isochoric') { const P1 = 40 + t * 200, dU = 1.5 * V0 * (P1 - P0); return { p, path: [[V0, P0], [V0, P1]], W: 0, Q: dU, dU, T: (P1 * V0) / R, name: 'Final pressure', val: Math.round(P1) + ' kPa', zero: 'W = 0' }; }
        const V1 = 10 + t * 40, path = [];
        for (let i = 0; i <= 60; i++) { const v = V0 + ((V1 - V0) * i) / 60; path.push([v, p === 'isobaric' ? P0 : p === 'isothermal' ? (P0 * V0) / v : P0 * Math.pow(V0 / v, 5 / 3)]); }
        let W, dU, T, zero;
        if (p === 'isobaric') { W = -P0 * (V1 - V0); T = (P0 * V1) / R; dU = 1.5 * R * (T - T0); zero = 'none (P constant)'; }
        else if (p === 'isothermal') { W = -P0 * V0 * Math.log(V1 / V0); T = T0; dU = 0; zero = 'ΔU = 0'; }
        else { const P1 = P0 * Math.pow(V0 / V1, 5 / 3); T = (P1 * V1) / R; dU = 1.5 * R * (T - T0); W = dU; zero = 'Q = 0'; }
        return { p, path, W, Q: dU - W, dU, T, name: 'Final volume', val: V1.toFixed(1) + ' L', zero };
      }
      const sg = (x) => (Math.abs(x) < 0.5 ? '0' : x > 0 ? '+' : '−');
      const st = stage(cv, 0.52, (ctx, w, h) => {
        ctx.clearRect(0, 0, w, h);
        const s = state();
        q('sn').textContent = s.name; q('sv').textContent = s.val;
        const g = { x: 50, y: 14, w: w * 0.58 - 50, h: h - 44 };
        const a = pvPlane(ctx, g, 55, 260);
        ctx.save(); ctx.beginPath(); ctx.rect(g.x, g.y, g.w, g.h); ctx.clip();
        plot(ctx, { X: (t) => a.X(5 + t), Y: a.Y }, (t) => (P0 * V0) / (5 + t), 50, rgba(col('--muted'), 0.6), 1, 100);
        if (s.p !== 'isochoric') {
          ctx.fillStyle = rgba(s.W < 0 ? col('--warn') : col('--neg'), 0.22); ctx.beginPath(); ctx.moveTo(a.X(s.path[0][0]), a.Y(0));
          s.path.forEach(([v, p]) => ctx.lineTo(a.X(v), a.Y(p))); ctx.lineTo(a.X(s.path[s.path.length - 1][0]), a.Y(0)); ctx.fill();
        }
        ctx.strokeStyle = col('--pos'); ctx.lineWidth = 3; ctx.beginPath(); s.path.forEach(([v, p], i) => (i ? ctx.lineTo(a.X(v), a.Y(p)) : ctx.moveTo(a.X(v), a.Y(p)))); ctx.stroke();
        ctx.restore();
        const e = s.path[s.path.length - 1], b = s.path[s.path.length - 2] || s.path[0];
        if (Math.hypot(a.X(e[0]) - a.X(V0), a.Y(e[1]) - a.Y(P0)) > 10) arrow(ctx, a.X(b[0]), a.Y(b[1]), a.X(e[0]), a.Y(clamp(e[1], 0, 260)), col('--pos'), 3, 11);
        ctx.fillStyle = col('--text'); ctx.beginPath(); ctx.arc(a.X(V0), a.Y(P0), 5, 0, 7); ctx.fill();
        text(ctx, 'start', a.X(V0) - 8, a.Y(P0) + 14, { size: 11, align: 'right', color: col('--muted') });
        const bb = { x: w * 0.62, y: 12, w: w * 0.36, h: h - 40 };
        sbars(ctx, bb, [['Q', s.Q, col('--pos')], ['W', s.W, col('--accent')], ['ΔU', s.dU, col('--good')]], Math.max(800, Math.abs(s.Q), Math.abs(s.W), Math.abs(s.dU)));
        q('ro').innerHTML = `<span>Zero here: <b>${s.zero}</b></span><span>Signs: Q <b>${sg(s.Q)}</b>, W <b>${sg(s.W)}</b>, ΔU <b>${sg(s.dU)}</b></span><span>W = <b>${sgnJ(s.W)}</b>, Q = <b>${sgnJ(s.Q)}</b>, ΔU = <b>${sgnJ(s.dU)}</b></span><span>Final T <b>${Math.round(s.T)} K</b></span>`;
      });
      ['p', 's'].forEach((k) => q(k).addEventListener('input', st.request));
      st.draw();
      return () => st.destroy();
    },
    quiz: [
      { q: 'Gas in a rigid container is heated. Which is true for this isochoric process?', opts: ['W = 0 and ΔU = Q > 0', 'Q = 0 and ΔU = W', 'ΔU = 0 and Q = −W', 'W > 0 because the pressure rises'], ans: 0, why: 'Constant volume means no work (W = −PΔV = 0). All the heat added goes into internal energy: ΔU = Q > 0, and T rises.' },
      { q: 'An ideal gas expands isothermally. Which set of signs is correct?', opts: ['Q +, W −, ΔU 0', 'Q 0, W −, ΔU −', 'Q −, W +, ΔU 0', 'Q +, W 0, ΔU +'], ans: 0, why: 'Isothermal: T constant, so ΔU = 0. Expansion: W < 0. Then Q = −W > 0: heat flows in to replace the energy the gas spends as work.' },
      { q: 'A gas is compressed adiabatically. Its temperature…', opts: ['increases', 'decreases', 'stays the same', 'cannot be predicted'], ans: 0, why: 'Adiabatic: Q = 0, so ΔU = W. Compression gives W > 0, so ΔU > 0 and T rises. Diesel engines ignite fuel this way, with no spark.' },
      {
        q: 'Four processes start at state A on the PV diagram. Which curve is the adiabatic expansion?',
        fig: SVG(320, 180, sax(40, 160, 305, 14) + dot(80, 50, 'var(--text)', 5) + tx(70, 46, 'A', { w: 700, a: 'end' }) +
          sa(80, 50, 280, 50, 'var(--muted)', 2) + tx(290, 54, '1', { w: 700 }) +
          sa(80, 50, 80, 140, 'var(--muted)', 2) + tx(92, 146, '2', { w: 700 }) +
          `<path d="${curve((x) => 160 - 110 * 40 / (x - 40), 80, 280)}" fill="none" stroke="var(--accent)" stroke-width="2.5"/>` + tx(205, 124, '3', { w: 700, c: 'var(--accent)' }) +
          `<path d="${curve((x) => 160 - 110 * Math.pow(40 / (x - 40), 5 / 3), 80, 280)}" fill="none" stroke="var(--pos)" stroke-width="2.5"/>` + tx(140, 154, '4', { w: 700, c: 'var(--pos)' })),
        opts: ['4', '3', '1', '2'],
        ans: 0,
        why: 'Curve 1 is isobaric, 2 is isochoric and 3 is the isotherm (P ∝ 1/V). The adiabat is steeper than the isotherm because the gas cools as it expands with no heat coming in, so its pressure drops faster.',
      },
      {
        q: 'A gas follows the vertical path from A to B shown. Which signs are correct for this process?',
        fig: SVG(260, 170, sax(40, 150, 245, 14) + sa(130, 120, 130, 44, 'var(--pos)', 3) + dot(130, 120) + tx(142, 124, 'A', { w: 700, a: 'start' }) + dot(130, 40) + tx(142, 44, 'B', { w: 700, a: 'start' })),
        opts: ['Q +, W 0, ΔU +', 'Q 0, W +, ΔU +', 'Q +, W −, ΔU 0', 'Q −, W 0, ΔU −'],
        ans: 0,
        why: 'Vertical means constant V, so W = 0. P rises at constant V, so T (∝ PV) and U rise: ΔU > 0. Then Q = ΔU > 0.',
      },
      { q: 'A gas expands at constant pressure. Compare the heat Q added with the work the gas does on its surroundings.', opts: ['Q is larger than the work done by the gas', 'Q equals the work done by the gas', 'Q is smaller than the work done by the gas', 'Q is zero'], ans: 0, why: 'At constant P, expanding raises T (∝ PV), so ΔU > 0. Q = ΔU − W = ΔU + W<sub>by</sub>: the heat must supply the work and the extra internal energy.' },
      { q: 'Pumping up a bicycle tire quickly makes the pump barrel warm. The best explanation is that the compression is nearly…', opts: ['adiabatic: work done on the air raises its internal energy with little time for heat to escape', 'isothermal: the temperature stays constant', 'isochoric: the volume of air does not change', 'isobaric: the pressure stays constant'], ans: 0, why: 'A fast compression leaves little time for heat flow (Q ≈ 0), so ΔU ≈ W > 0 and the air heats up, warming the barrel.' },
      (rng) => {
        const P = rng.int(10, 30) * 10, V1 = rng.int(2, 6) * 2, V2 = V1 + rng.int(2, 6) * 2, dV = V2 - V1, W = -P * dV, dU = 1.5 * P * dV, Q = 2.5 * P * dV;
        const f = (x) => (x > 0 ? '+' : '') + num(x, 3) + ' J';
        return {
          q: `A monatomic ideal gas expands at a constant ${P} kPa from ${V1} L to ${V2} L. How much heat is added to the gas? (For this gas ΔU = (3/2)PΔV at constant P.)`,
          opts: nopts(Q, [dU, -W, dU + W], f), ans: 0,
          why: `W = −PΔV = −${P} × ${dV} = ${f(W)}. ΔU = (3/2)PΔV = ${f(dU)}. Q = ΔU − W = ${num(dU)} + ${num(-W)} = ${f(Q)}.`,
        };
      },
      (rng) => {
        const X = rng.int(2, 15) * 50, exp = rng.pick([true, false]);
        const f = (x) => (x > 0 ? '+' : '') + num(x, 3) + ' J';
        const Q = exp ? X : -X;
        return {
          q: `An ideal gas is ${exp ? 'expanded' : 'compressed'} isothermally. During the process ${exp ? `the gas does ${X} J of work on its surroundings` : `${X} J of work is done on the gas`}. How much heat is added to the gas?`,
          opts: [f(Q), f(-Q), '0 J', f(2 * Q)], ans: 0,
          why: `Isothermal means ΔU = 0, so Q = −W. W on the gas = ${f(-Q)}, so Q = ${f(Q)}. ${exp ? 'Heat flows in to pay for the work.' : 'Heat flows out, carrying away the energy the piston put in.'}`,
        };
      },
    ],
  };

  // =====================================================================
  // 11. Cycles
  // =====================================================================
  C['th-cycles'] = {
    id: 'th-cycles',
    title: 'Cycles: net work is the enclosed area',
    builds: 'A cycle is just several processes joined end to end so the gas returns to its starting state. Work on each leg is the signed area under it, so around the loop those areas partly cancel.',
    big: 'Around a closed cycle the gas returns to the same state, so <b>\\(\\Delta U = 0\\)</b> and <b>\\(Q_{net} = -W_{net}\\)</b>. The <b>area enclosed</b> by the loop is \\(|W_{net}|\\). <b>Clockwise</b>: the gas does net work (an engine), \\(W_{net} < 0\\), \\(Q_{net} > 0\\).',
    core: ['t-area'],
    lesson: 'u4-cycles',
    teach(el) {
      el.innerHTML = `
<p class="lead">An engine cannot keep expanding forever. To work again and again, its gas must come back to where it started: it runs in a loop on the PV diagram.</p>
<ul>
<li><b>ΔU = 0 per cycle.</b> Same state means same T means same U. So the first law gives \\(Q_{net} + W_{net} = 0\\).</li>
<li><b>Net work = enclosed area.</b> Expanding along the top (high P) the gas does a lot of work; compressing along the bottom (low P) the surroundings do less work on it. The difference is the area between the paths.</li>
<li><b>Direction sets the sign.</b> Clockwise: net work done <em>by</em> the gas, so \\(W_{net} < 0\\) and net heat flows in: a heat engine. Counter-clockwise: net work done <em>on</em> the gas, net heat flows out: a refrigerator or heat pump.</li>
</ul>
<div class="sim" data-sim="cyc">
  <canvas></canvas>
  <div class="sim-controls">
    <label>Direction <select data-k="dir"><option value="cw">clockwise (engine)</option><option value="ccw">counter-clockwise (refrigerator)</option></select></label>
    <label>High P <input type="range" data-k="ph" min="100" max="260" step="10" value="200"> <span data-k="phv"></span></label>
    <label>Low P <input type="range" data-k="pl" min="40" max="150" step="10" value="80"> <span data-k="plv"></span></label>
    <label>Max V <input type="range" data-k="vh" min="26" max="50" step="2" value="40"> <span data-k="vhv"></span></label>
  </div>
  <div class="sim-readout" data-k="ro"></div>
  <div class="sim-caption">The dot carries the gas around the loop. Legs drawn red take heat in; blue legs give heat out. The running total shows the work done on the gas so far this lap: it swings with each leg, and after a full lap it equals minus (clockwise) or plus (counter-clockwise) the shaded area. ΔU over the lap is always zero.</div>
</div>
${call('mistake', 'Common mistake', 'Taking the area <em>under</em> the top leg as the net work. That is only the work for that leg. Net work for the cycle is the area <em>inside</em> the loop.')}
${check('A gas completes one counter-clockwise cycle on a PV diagram. Over the cycle…', ['W > 0 and Q < 0', 'W < 0 and Q > 0', 'W = 0 and Q = 0', 'ΔU > 0'], 0, 'Counter-clockwise: the compression happens at higher pressure than the expansion, so net work is done on the gas (W > 0). ΔU = 0, so Q = −W < 0.')}`;
      const host = el.querySelector('[data-sim="cyc"]'), q = q$(host), cv = host.querySelector('canvas');
      let ph = 0;
      function legs() {
        const PH = +q('ph').value; let PL = +q('pl').value; if (PL >= PH) PL = PH - 10;
        const v1 = 16, v2 = +q('vh').value;
        const A = [v1, PH], B = [v2, PH], Cc = [v2, PL], D = [v1, PL];
        const order = q('dir').value === 'cw' ? [A, B, Cc, D] : [A, D, Cc, B];
        const L = order.map((p, i) => {
          const n = order[(i + 1) % 4], W = -0.5 * (p[1] + n[1]) * (n[0] - p[0]), dU = 1.5 * (n[0] * n[1] - p[0] * p[1]);
          return { a: p, b: n, W, Q: dU - W };
        });
        return { PH, PL, v1, v2, L, area: (PH - PL) * (v2 - v1), cw: q('dir').value === 'cw' };
      }
      const st = stage(cv, 0.52, (ctx, w, h) => {
        ctx.clearRect(0, 0, w, h);
        const c = legs();
        q('phv').textContent = c.PH + ' kPa'; q('plv').textContent = c.PL + ' kPa'; q('vhv').textContent = c.v2 + ' L';
        const g = { x: 50, y: 14, w: w * 0.6 - 50, h: h - 44 };
        const a = pvPlane(ctx, g, 55, 280);
        ctx.fillStyle = rgba(c.cw ? col('--warn') : col('--neg'), 0.22);
        ctx.fillRect(a.X(c.v1), a.Y(c.PH), a.X(c.v2) - a.X(c.v1), a.Y(c.PL) - a.Y(c.PH));
        text(ctx, `area = ${fmtJ(c.area)}`, a.X((c.v1 + c.v2) / 2), a.Y((c.PH + c.PL) / 2), { weight: 700, size: 12 });
        c.L.forEach((l) => arrow(ctx, a.X(l.a[0]), a.Y(l.a[1]), a.X(l.b[0]), a.Y(l.b[1]), l.Q > 0 ? col('--pos') : col('--neg'), 3, 11));
        const seg = ((Math.floor(ph) % 4) + 4) % 4, f = clamp(ph - Math.floor(ph), 0, 1), l = c.L[seg];
        const x = l.a[0] + (l.b[0] - l.a[0]) * f, y = l.a[1] + (l.b[1] - l.a[1]) * f;
        let Wsofar = 0; for (let i = 0; i < seg; i++) Wsofar += c.L[i].W;
        Wsofar += -0.5 * (l.a[1] + y) * (x - l.a[0]);
        ctx.fillStyle = col('--text'); ctx.beginPath(); ctx.arc(a.X(x), a.Y(y), 7, 0, 7); ctx.fill();
        const Wnet = c.L.reduce((s, k) => s + k.W, 0), Qin = c.L.filter((k) => k.Q > 0).reduce((s, k) => s + k.Q, 0);
        const bb = { x: w * 0.64, y: 30, w: w * 0.34, h: h - 58 };
        text(ctx, 'One full cycle', bb.x + bb.w / 2, 12, { weight: 700, size: 12, color: col('--muted') });
        sbars(ctx, bb, [['Q net', -Wnet, col('--pos')], ['W net', Wnet, col('--accent')], ['ΔU', 0, col('--good')]], Math.max(1500, Math.abs(Wnet)));
        q('ro').innerHTML = `<span>Work on gas so far this lap: <b>${sgnJ(Wsofar)}</b></span><span>W<sub>net</sub> = <b>${sgnJ(Wnet)}</b> (${c.cw ? 'gas does net work' : 'net work done on gas'})</span><span>Q<sub>net</sub> = −W<sub>net</sub> = <b>${sgnJ(-Wnet)}</b></span><span>Heat taken in on red legs: <b>${fmtJ(Qin)}</b></span>`;
      });
      const stop = loop((dt) => { if (!still()) ph = (ph + Math.max(0, dt) * 0.45) % 4; else ph = 0; st.draw(); });
      ['dir', 'ph', 'pl', 'vh'].forEach((k) => q(k).addEventListener('input', st.request));
      st.draw();
      return () => { stop(); st.destroy(); };
    },
    quiz: [
      { q: 'A gas is taken once around a closed cycle and returns to its initial state. Which quantity must be zero for the cycle?', opts: ['ΔU', 'Q', 'W', 'All three'], ans: 0, why: 'The gas ends at the same P, V and T it started with, so U is unchanged: ΔU = 0. Q and W are generally not zero; they are equal and opposite.' },
      {
        q: 'An ideal gas goes around the clockwise cycle shown. What is the net work done by the gas in one cycle?',
        fig: SVG(340, 180, sax(40, 160, 330, 14, 'V (L)', 'P (kPa)') + `<rect x="90" y="40" width="170" height="80" fill="var(--warn)" opacity="0.22"/>` +
          sa(90, 40, 260, 40, 'var(--pos)', 2.5) + sa(260, 40, 260, 120, 'var(--neg)', 2.5) + sa(260, 120, 90, 120, 'var(--neg)', 2.5) + sa(90, 120, 90, 40, 'var(--pos)', 2.5) +
          tx(34, 44, '300', { a: 'end', s: 11 }) + tx(34, 124, '100', { a: 'end', s: 11 }) + tx(90, 176, '2.0', { s: 11 }) + tx(260, 176, '6.0', { s: 11 }) + sl(90, 160, 90, 156) + sl(260, 160, 260, 156)),
        opts: ['800 J', '1200 J', '400 J', '0 J'],
        ans: 0,
        why: 'Net work = enclosed area = (300 − 100) kPa × (6.0 − 2.0) L = 800 J (kPa·L = J). Clockwise, so the gas does +800 J of net work and W on the gas is −800 J. 1200 J is only the area under the top leg.',
      },
      {
        q: 'A gas goes around the counter-clockwise triangular cycle shown. Over one cycle, which is true?',
        fig: SVG(300, 170, sax(40, 150, 285, 14) + `<polygon points="80,120 240,120 80,40" fill="var(--neg)" opacity="0.18"/>` + sa(80, 40, 80, 114, 'var(--accent)', 2.5) + sa(80, 120, 234, 120, 'var(--accent)', 2.5) + sa(240, 120, 86, 43, 'var(--accent)', 2.5) +
          tx(70, 40, 'A', { w: 700, a: 'end' }) + tx(70, 126, 'B', { w: 700, a: 'end' }) + tx(250, 126, 'C', { w: 700, a: 'start' })),
        opts: ['Net work is done on the gas, and net heat flows out of it', 'The gas does net work, and net heat flows into it', 'No net work is done because the gas returns to its start', 'ΔU is positive'],
        ans: 0,
        why: 'Counter-clockwise: the gas expands at low pressure (B → C) and is compressed at higher pressure (C → A), so W<sub>net</sub> on the gas > 0. With ΔU = 0, Q<sub>net</sub> = −W<sub>net</sub> < 0: heat is expelled. That is how a refrigerator works.',
      },
      { q: 'In which direction must a cycle run on a PV diagram for the gas to act as a heat engine (doing net work on its surroundings)?', opts: ['Clockwise', 'Counter-clockwise', 'Either; only the area matters', 'It must not be a closed loop'], ans: 0, why: 'Clockwise means the expansion happens along the upper (high-pressure) part of the loop, so the gas does more work expanding than is done on it during compression.' },
      { q: 'For one complete cycle, the net work done on a gas is W<sub>net</sub>. The net heat added to the gas is…', opts: ['−W<sub>net</sub>', '+W<sub>net</sub>', 'zero', '2W<sub>net</sub>'], ans: 0, why: 'ΔU = Q<sub>net</sub> + W<sub>net</sub> = 0 for a full cycle, so Q<sub>net</sub> = −W<sub>net</sub>.' },
      {
        q: 'For the clockwise rectangular cycle shown, on which leg does the gas do positive work on its surroundings?',
        fig: SVG(300, 170, sax(40, 150, 285, 14) + sa(80, 40, 240, 40, 'var(--text)', 2.5) + sa(240, 40, 240, 120, 'var(--text)', 2.5) + sa(240, 120, 80, 120, 'var(--text)', 2.5) + sa(80, 120, 80, 40, 'var(--text)', 2.5) +
          tx(70, 38, 'A', { w: 700, a: 'end' }) + tx(250, 38, 'B', { w: 700, a: 'start' }) + tx(250, 128, 'C', { w: 700, a: 'start' }) + tx(70, 128, 'D', { w: 700, a: 'end' })),
        opts: ['A → B only', 'C → D only', 'B → C and D → A', 'All four legs'],
        ans: 0,
        why: 'The gas does positive work only while it expands (volume increasing), which happens only on A → B. B → C and D → A are at constant volume (no work); on C → D the gas is compressed, so work is done on it.',
      },
      { q: 'Two clockwise cycles start at the same point. Loop 1 is tall and thin; loop 2 is short and wide. Both enclose the same area. Compare the net work done by the gas per cycle.', opts: ['Equal', 'Loop 1 does more, because it reaches a higher pressure', 'Loop 2 does more, because it reaches a larger volume', 'Cannot compare different shapes'], ans: 0, why: 'Net work for a cycle equals the enclosed area, whatever the shape. Equal areas, equal net work.' },
      (rng) => {
        const PH = rng.int(15, 40) * 10, PL = rng.int(3, 12) * 10, V1 = rng.int(1, 4), V2 = V1 + rng.int(2, 6), area = (PH - PL) * (V2 - V1), cw = rng.pick([true, false]), W = cw ? -area : area;
        const f = (x) => (x > 0 ? '+' : '') + num(x, 3) + ' J';
        return {
          q: `A gas goes ${cw ? 'clockwise' : 'counter-clockwise'} around a rectangle on a PV diagram with pressures ${PL} kPa and ${PH} kPa and volumes ${V1}.0 L and ${V2}.0 L. What is the net work done <b>on</b> the gas per cycle?`,
          opts: nopts(W, [-W, (cw ? -1 : 1) * PH * (V2 - V1), (cw ? -1 : 1) * (PH + PL) * (V2 - V1)], f), ans: 0,
          why: `Enclosed area = (${PH} − ${PL}) kPa × (${V2} − ${V1}) L = ${num(area)} J. ${cw ? 'Clockwise: the gas does net work, so W on the gas is negative' : 'Counter-clockwise: net work is done on the gas, so W is positive'}: ${f(W)}.`,
        };
      },
      (rng) => {
        const Qin = rng.int(6, 20) * 50, Qout = rng.int(2, Qin / 50 - 2) * 50, Wby = Qin - Qout;
        const f = (x) => (x > 0 ? '+' : '') + num(x, 3) + ' J';
        return {
          q: `During one full cycle a gas absorbs ${Qin} J of heat and expels ${Qout} J of heat. What is the net work done <b>on</b> the gas?`,
          opts: nopts(-Wby, [Wby, -(Qin + Qout), Qin + Qout], f), ans: 0,
          why: `Q<sub>net</sub> = ${Qin} − ${Qout} = ${Wby} J. ΔU = 0 for a cycle, so W<sub>net</sub> = −Q<sub>net</sub> = ${f(-Wby)}: the gas does ${Wby} J of work on its surroundings.`,
        };
      },
    ],
  };

  // =====================================================================
  // 12. Engines and the second law
  // =====================================================================
  C['th-second-law'] = {
    id: 'th-second-law',
    title: 'Engines, efficiency and the second law',
    builds: 'A clockwise cycle takes in net heat and turns it into net work. But the heat in on some legs is never all converted: some heat always leaves on others. The second law says that leak can never be closed.',
    big: 'A heat engine takes in \\(Q_H\\) from a hot reservoir, does work \\(W\\), and exhausts \\(Q_C\\) to a cold one: <b>\\(Q_H = W + Q_C\\)</b> and <b>\\(e = W/Q_H\\)</b>. The <b>second law</b>: the <b>entropy</b> of an isolated system never decreases, so heat never flows cold → hot on its own and <b>no engine is 100% efficient</b> (\\(Q_C > 0\\)).',
    core: ['t-second'],
    lesson: 'u4-cycles',
    teach(el) {
      el.innerHTML = `
<p class="lead">A car engine burns fuel at over 2000 °C, yet most of that energy leaves through the radiator and exhaust instead of turning the wheels. That is not bad engineering: it is a law of nature.</p>
${eq('\\[ Q_H = W + Q_C, \\qquad e = \\frac{W}{Q_H} = 1 - \\frac{Q_C}{Q_H} \\]', 'where \\(Q_H\\) = heat taken in from the hot reservoir each cycle; \\(W\\) = work output; \\(Q_C\\) = heat exhausted to the cold reservoir (all as magnitudes). The first equation is the first law with ΔU = 0 per cycle.')}
<p><b>The second law of thermodynamics.</b> The total <b>entropy</b> (a measure of how spread out or disordered the energy is) of an isolated system never decreases. Two everyday faces of it:</p>
<ul>
<li>Heat flows spontaneously from hot to cold, <b>never cold to hot on its own</b>. A refrigerator can move heat “uphill” only by using work, and it dumps even more heat into the kitchen.</li>
<li><b>No engine can convert heat entirely into work.</b> Some heat \\(Q_C\\) must always be exhausted to a colder reservoir, so \\(e < 1\\).</li>
</ul>
<div class="sim" data-sim="eng">
  <canvas></canvas>
  <div class="sim-controls">
    <label>Heat in <input type="range" data-k="QH" min="200" max="2000" step="100" value="1000"> <span data-k="QHv"></span></label>
    <label>Efficiency <input type="range" data-k="e" min="0" max="100" step="5" value="30"> <span data-k="ev"></span></label>
  </div>
  <div class="sim-readout" data-k="ro"></div>
  <div class="sim-caption">Energy-flow diagram for one cycle; arrow widths are to scale. Energy is always conserved: the W and Q<sub>C</sub> arrows add up to the Q<sub>H</sub> arrow. Push the efficiency to 100% and the second law steps in: an engine with no exhaust is impossible.</div>
</div>
${call('mistake', 'Common mistake', 'Thinking a perfect, frictionless engine could reach 100% efficiency. Friction makes things worse, but even an ideal engine must exhaust heat to a cold reservoir. The first law allows e = 1; the second law forbids it.')}
${check('An engine takes in 800 J of heat per cycle and exhausts 600 J. Its efficiency is…', ['25%', '75%', '33%', '133%'], 0, 'W = Q<sub>H</sub> − Q<sub>C</sub> = 200 J, so e = 200/800 = 0.25.')}`;
      const host = el.querySelector('[data-sim="eng"]'), q = q$(host), cv = host.querySelector('canvas');
      let ph = 0;
      const st = stage(cv, 0.5, (ctx, w, h) => {
        ctx.clearRect(0, 0, w, h);
        const QH = +q('QH').value, e = +q('e').value / 100, W = QH * e, QC = QH - W, bad = e >= 0.999;
        q('QHv').textContent = QH + ' J'; q('ev').textContent = Math.round(e * 100) + '%';
        const cx = w * 0.36, rh = 40, top = 12, bot = h - 12 - rh, ey = (top + rh + bot) / 2, er = Math.min(36, h * 0.12);
        const sc = (x) => 3 + (x / 2000) * 34;
        ctx.fillStyle = col('--pos'); roundRect(ctx, cx - w * 0.2, top, w * 0.4, rh, 8); ctx.fill();
        text(ctx, 'Hot reservoir', cx, top + rh / 2, { weight: 700, color: '#fff' });
        ctx.fillStyle = col('--neg'); roundRect(ctx, cx - w * 0.2, bot, w * 0.4, rh, 8); ctx.fill();
        text(ctx, 'Cold reservoir', cx, bot + rh / 2, { weight: 700, color: '#fff' });
        const flow = (x1, y1, x2, y2, v, c) => {
          if (v < 1) return;
          const lw = sc(v); arrow(ctx, x1, y1, x2, y2, rgba(c, 0.85), lw, lw + 10);
          if (still()) return;
          const n = Math.max(1, Math.round(v / 250)), len = Math.hypot(x2 - x1, y2 - y1);
          ctx.fillStyle = col('--surface');
          for (let i = 0; i < n; i++) { const f = ((ph * 60) / len + i / n) % 1 * 0.8; ctx.beginPath(); ctx.arc(x1 + (x2 - x1) * f, y1 + (y2 - y1) * f, 2.5, 0, 7); ctx.fill(); }
        };
        flow(cx, top + rh + 2, cx, ey - er - 2, QH, col('--pos'));
        flow(cx + er + 2, ey, w * 0.7, ey, W, col('--good'));
        flow(cx, ey + er + 2, cx, bot - 2, QC, col('--neg'));
        ctx.fillStyle = col('--surface-2'); ctx.strokeStyle = col('--text'); ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(cx, ey, er, 0, 7); ctx.fill(); ctx.stroke();
        text(ctx, 'engine', cx, ey, { weight: 700, size: 12 });
        stext(ctx, `Q_H = ${QH} J`, cx + sc(QH) / 2 + 10, (top + rh + ey - er) / 2, { weight: 700 });
        stext(ctx, `Q_C = ${Math.round(QC)} J`, cx + sc(QC) / 2 + 10, (ey + er + bot) / 2, { weight: 700, color: bad ? col('--bad') : col('--text') });
        if (W >= 1) text(ctx, `W = ${Math.round(W)} J`, w * 0.7 + 8, ey, { align: 'left', weight: 700 });
        const bx = w * 0.72, by = 18;
        stext(ctx, `e = W / Q_H = ${Math.round(e * 100)}%`, bx, by, { weight: 700, size: 14 });
        hbar(ctx, bx, by + 14, w - bx - 14, e, bad ? col('--bad') : col('--good'));
        if (bad) {
          ctx.fillStyle = rgba(col('--bad'), 0.12); roundRect(ctx, w * 0.6, bot - 8, w * 0.38, rh + 16, 8); ctx.fill();
          text(ctx, 'Impossible: violates', w * 0.79, bot + 10, { weight: 700, color: col('--bad') });
          text(ctx, 'the second law', w * 0.79, bot + 28, { weight: 700, color: col('--bad') });
        }
        q('ro').innerHTML = `<span>Q<sub>H</sub> = W + Q<sub>C</sub>: <b>${QH} = ${Math.round(W)} + ${Math.round(QC)}</b></span><span>e = <b>${Math.round(e * 100)}%</b></span><span>${bad ? '<b>Forbidden</b>: all heat turned into work, nothing exhausted' : 'Allowed by both laws (Q<sub>C</sub> &gt; 0)'}</span>`;
      });
      const stop = loop((dt) => { if (!still()) ph += Math.max(0, dt); st.draw(); });
      ['QH', 'e'].forEach((k) => q(k).addEventListener('input', st.request));
      st.draw();
      return () => { stop(); st.destroy(); };
    },
    quiz: [
      { q: 'An inventor claims an engine that takes in heat from a hot source and converts all of it into work, exhausting nothing. This claim violates…', opts: ['the second law of thermodynamics', 'the first law of thermodynamics', 'the zeroth law of thermodynamics', 'no law; it is just very hard to build'], ans: 0, why: 'Energy would be conserved (W = Q<sub>H</sub>), so the first law is fine. The second law says no cyclic engine can turn heat entirely into work: some heat must be exhausted to a colder reservoir.' },
      { q: 'Which process, happening on its own in an isolated system, would violate the second law?', opts: ['Heat flowing from a cold object to a hot object', 'Heat flowing from a hot object to a cold object', 'A hot drink cooling to room temperature', 'A gas expanding to fill an empty container'], ans: 0, why: 'Spontaneous heat flow from cold to hot would decrease the total entropy. Refrigerators do move heat from cold to hot, but only with work input, not on their own.' },
      { q: 'What does the second law say about the total entropy of an isolated system?', opts: ['It never decreases', 'It never increases', 'It is always zero', 'It always equals the internal energy'], ans: 0, why: 'In any real process the total entropy of an isolated system increases (or, in an ideal reversible limit, stays the same). It never decreases.' },
      {
        q: 'The energy-flow diagram shows one cycle of a heat engine. What is its efficiency?',
        fig: SVG(300, 180, `<rect x="40" y="8" width="160" height="30" rx="6" fill="var(--pos)"/><rect x="40" y="142" width="160" height="30" rx="6" fill="var(--neg)"/><circle cx="120" cy="90" r="24" fill="var(--surface-2)" stroke="var(--text)" stroke-width="2"/>` +
          tx(120, 28, 'Hot', { c: '#fff', w: 700 }) + tx(120, 162, 'Cold', { c: '#fff', w: 700 }) + tx(120, 94, 'engine', { s: 11 }) +
          sa(120, 40, 120, 64, 'var(--pos)', 5) + sa(120, 116, 120, 140, 'var(--neg)', 4) + sa(146, 90, 220, 90, 'var(--good)', 3) +
          tx(130, 56, 'Q_H = 1000 J', { a: 'start', s: 12 }) + tx(130, 132, 'Q_C = 700 J', { a: 'start', s: 12 }) + tx(226, 94, 'W = ?', { a: 'start', s: 12 })),
        opts: ['30%', '70%', '43%', '100%'],
        ans: 0,
        why: 'W = Q<sub>H</sub> − Q<sub>C</sub> = 1000 − 700 = 300 J, so e = W/Q<sub>H</sub> = 300/1000 = 30%. (70% is the fraction wasted.)',
      },
      {
        q: 'Four proposed engines are described by (Q<sub>H</sub>, W, Q<sub>C</sub>) per cycle, in joules. Which one could actually exist?',
        fig: SVG(400, 120, [['1', 100, 100, 0], ['2', 100, 40, 60], ['3', 100, 60, 60], ['4', 100, 30, 60]].map(([n, a, b, c], i) => {
          const x = 10 + i * 98;
          return `<rect x="${x}" y="8" width="80" height="18" rx="4" fill="var(--pos)"/><rect x="${x}" y="88" width="80" height="18" rx="4" fill="var(--neg)"/><circle cx="${x + 40}" cy="56" r="13" fill="var(--surface-2)" stroke="var(--text)" stroke-width="1.5"/>` +
            sl(x + 40, 26, x + 40, 43, 'var(--pos)', 3) + sl(x + 40, 69, x + 40, 88, 'var(--neg)', c ? 3 : 0.01) + sl(x + 53, 56, x + 76, 56, 'var(--good)', 3) +
            tx(x + 40, 21, `${a}`, { s: 11, c: '#fff', w: 700 }) + tx(x + 40, 101, `${c}`, { s: 11, c: '#fff', w: 700 }) + tx(x + 80, 50, `${b}`, { s: 11, w: 700 }) + tx(x + 40, 60, n, { s: 11, w: 700 });
        }).join('') + tx(200, 118, 'top: Q_H · right: W · bottom: Q_C', { s: 10, c: 'var(--muted)' })),
        opts: ['Engine 2', 'Engine 1', 'Engine 3', 'Engine 4'],
        ans: 0,
        why: 'Engine 1 has Q<sub>C</sub> = 0 (violates the second law). Engines 3 and 4 do not conserve energy (60 + 60 ≠ 100 and 30 + 60 ≠ 100; first law). Engine 2 conserves energy and exhausts some heat.',
      },
      { q: 'A refrigerator makes ice, lowering the entropy of the water inside. Why does this not violate the second law?', opts: ['The refrigerator dumps heat into the room, increasing the room’s entropy by more than the water’s entropy decreases', 'The second law only applies to gases', 'Ice has more entropy than liquid water', 'The refrigerator destroys entropy using electricity'], ans: 0, why: 'The water is not an isolated system. Counting the room too, the refrigerator exhausts Q<sub>C</sub> + W of heat to it, and the total entropy still increases.' },
      { q: 'Over one complete cycle of a heat engine, why is the work output equal to Q<sub>H</sub> − Q<sub>C</sub>?', opts: ['The working gas returns to its starting state, so ΔU = 0 and the net heat in equals the work out', 'Because the efficiency is always 50%', 'Because the second law requires Q<sub>C</sub> = 0', 'Because heat and work are the same thing'], ans: 0, why: 'For a full cycle ΔU = 0, so by the first law the net heat in (Q<sub>H</sub> − Q<sub>C</sub>) equals the net work done by the gas.' },
      (rng) => {
        const QH = rng.int(4, 20) * 100, e = rng.pick([0.15, 0.2, 0.25, 0.3, 0.35, 0.4]), W = QH * e, QC = QH - W;
        const f = (x) => `${Math.round(x * 100)}%`;
        return {
          q: `A heat engine takes in ${QH} J of heat and exhausts ${Math.round(QC)} J to the cold reservoir each cycle. What is its efficiency?`,
          opts: nopts(e, [1 - e, QC / QH === e ? 0.5 : W / QC, 1], f), ans: 0,
          why: `W = Q<sub>H</sub> − Q<sub>C</sub> = ${QH} − ${Math.round(QC)} = ${Math.round(W)} J. e = W/Q<sub>H</sub> = ${Math.round(W)}/${QH} = ${f(e)}.`,
        };
      },
      (rng) => {
        const e = rng.pick([0.2, 0.25, 0.4, 0.5]), W = rng.int(2, 12) * 100, QH = W / e, QC = QH - W;
        const f = (x) => num(x, 3) + ' J';
        return {
          q: `An engine with efficiency ${Math.round(e * 100)}% does ${W} J of work per cycle. How much heat does it exhaust to the cold reservoir per cycle?`,
          opts: nopts(QC, [QH, W * e, W * (1 - e)], f), ans: 0,
          why: `Q<sub>H</sub> = W/e = ${W}/${e} = ${num(QH)} J. Then Q<sub>C</sub> = Q<sub>H</sub> − W = ${num(QH)} − ${W} = ${f(QC)}.`,
        };
      },
    ],
  };
})();
