// AP Physics 2 · Unit 4 — Thermodynamics.
// Visual, first-principles lessons. Pushes lesson objects onto window.LESSONS.
(function () {
  'use strict';
  const LESSONS = window.LESSONS || (window.LESSONS = []);
  const { col, clamp, rgba, eq, call, check, arrow, text, roundRect, axes, plot, stage, loop } = window.PRKit;
  const R = 8.314, KB = 1.38e-23;
  const q$ = (host) => (k) => host.querySelector(`[data-k="${k}"]`);
  const still = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fmtJ = (x) => (Math.abs(x) < 0.5 ? '0' : Math.round(x).toLocaleString('en-US')) + ' J';

  // A box of bouncing molecules. speed() gives the current typical speed in px/s.
  function gas(n, seed) {
    let a = seed || 7;
    const rnd = () => { a = (a * 16807) % 2147483647; return a / 2147483647; };
    return Array.from({ length: n }, () => {
      const t = rnd() * Math.PI * 2, f = 0.4 + rnd() * 1.2;
      return { x: rnd(), y: rnd(), dx: Math.cos(t) * f, dy: Math.sin(t) * f };
    });
  }
  function stepGas(ps, dt, speed, box, onWall) {
    ps.forEach((p) => {
      p.x += (p.dx * speed * dt) / box.w; p.y += (p.dy * speed * dt) / box.h;
      if (p.x < 0) { p.x = -p.x; p.dx = Math.abs(p.dx); onWall && onWall(p); }
      if (p.x > 1) { p.x = 2 - p.x; p.dx = -Math.abs(p.dx); onWall && onWall(p, 'right'); }
      if (p.y < 0) { p.y = -p.y; p.dy = Math.abs(p.dy); onWall && onWall(p); }
      if (p.y > 1) { p.y = 2 - p.y; p.dy = -Math.abs(p.dy); onWall && onWall(p); }
    });
  }
  function drawGas(ctx, ps, box, color, r = 4) {
    ctx.fillStyle = color;
    ps.forEach((p) => { ctx.beginPath(); ctx.arc(box.x + p.x * box.w, box.y + p.y * box.h, r, 0, 7); ctx.fill(); });
  }
  // Colour for a temperature from cold (blue) to hot (red).
  const tcol = (T, lo, hi) => { const f = clamp((T - lo) / (hi - lo), 0, 1); return `rgb(${Math.round(40 + 190 * f)},${Math.round(90 + 20 * (1 - Math.abs(f - 0.5) * 2))},${Math.round(220 - 180 * f)})`; };

  // =====================================================================
  // 1. Temperature and the kinetic theory of gases
  // =====================================================================
  LESSONS.push({
    unit: 4, order: 1, id: 'u4-temperature', title: 'Temperature, molecules, and pressure',
    render(el) {
      el.innerHTML = `
<p class="lead">A gas looks calm, but inside it trillions of molecules are flying around at hundreds of metres per second and slamming into the walls. Temperature and pressure are just two ways of summarising that chaos.</p>

<h2>Temperature is average kinetic energy</h2>
${eq('\\[ \\bar K = \\tfrac32 k_B T \\]', 'where \\(\\bar K\\) = average translational kinetic energy of one molecule (J); \\(k_B = 1.38\\times10^{-23}\\ \\text{J/K}\\); \\(T\\) = absolute temperature in <b>kelvin</b> (K = °C + 273).')}
<p>Double the kelvin temperature and the average kinetic energy doubles. Speed goes as the square root: \\(v_{rms} \\propto \\sqrt{T/m}\\). At the same temperature, heavy molecules move <b>slower</b> but have the <b>same average kinetic energy</b> as light ones.</p>

<h2>Pressure is collisions with the walls</h2>
<p>Every time a molecule bounces off a wall, it pushes on it. <b>Pressure</b> is the total force per area from all those collisions: \\(P = F/A\\), in pascals. Faster molecules hit harder and more often, so a hotter gas in the same box pushes harder.</p>

<div class="sim" data-sim="kin">
  <canvas></canvas>
  <div class="sim-controls">
    <label>Temperature <input type="range" data-k="T" min="100" max="800" step="10" value="300"> <span data-k="Tv"></span></label>
    <label>Molecules <select data-k="m"><option value="4">light (helium)</option><option value="40">heavy (argon)</option></select></label>
  </div>
  <div class="sim-readout" data-k="ro"></div>
  <div class="sim-caption">The wall flashes each time a molecule hits it. Raise the temperature: molecules speed up and hit the walls harder and more often, so the pressure goes up. Switch to heavy molecules at the same temperature: they move slower, but the average kinetic energy is unchanged.</div>
</div>

${call('idea', 'The big idea', 'Temperature measures the <b>average kinetic energy</b> of the molecules. Pressure comes from molecules <b>colliding with the walls</b>.')}
${call('mistake', 'Common mistakes', '<ul><li>Using °C in gas formulas. Always convert to kelvin.</li><li>Thinking all molecules move at the same speed. Temperature fixes the <em>average</em>; individual speeds spread out widely.</li></ul>')}
${call('ap', 'On the AP exam', 'Expect to explain a macroscopic change (pressure rising when a sealed can is heated) in terms of molecules: faster molecules, more frequent and harder collisions with the walls.')}
${check('The kelvin temperature of a gas is doubled. The rms speed of its molecules…', ['doubles', 'is multiplied by √2', 'is multiplied by 4', 'is unchanged'], 1, 'K̄ ∝ T doubles, and K = ½mv², so v is multiplied by √2.')}
${check('Helium and argon are at the same temperature. Compared with argon atoms, helium atoms have…', ['the same average kinetic energy and higher average speed', 'more average kinetic energy', 'the same average speed', 'less average kinetic energy'], 0, 'Same T means same K̄. Helium is lighter, so it must move faster to have the same ½mv².')}
`;
      const host = el.querySelector('[data-sim="kin"]'), q = q$(host), cv = host.querySelector('canvas');
      const ps = gas(36, 11);
      let hits = 0, flash = 0, rate = 0, acc = 0, mom = 0, momRate = 0;
      const st = stage(cv, 0.5, (ctx, w, h) => {
        ctx.clearRect(0, 0, w, h);
        const T = +q('T').value, m = +q('m').value;
        q('Tv').textContent = T + ' K';
        const box = { x: 20, y: 16, w: w * 0.62 - 20, h: h - 32 };
        ctx.fillStyle = rgba(tcol(T, 100, 800), 0.1); ctx.fillRect(box.x, box.y, box.w, box.h);
        ctx.strokeStyle = col('--text'); ctx.lineWidth = 3; ctx.strokeRect(box.x, box.y, box.w, box.h);
        ctx.strokeStyle = rgba(col('--warn'), flash); ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(box.x + box.w, box.y); ctx.lineTo(box.x + box.w, box.y + box.h); ctx.stroke();
        drawGas(ctx, ps, box, m === 4 ? col('--accent') : col('--pos'), m === 4 ? 3.5 : 6);
        // readings
        const gx = w * 0.66, gw = w - gx - 14;
        const Kbar = 1.5 * KB * T, vrms = Math.sqrt((3 * KB * T) / (m * 1.66e-27));
        [['Average kinetic energy', Kbar / (1.5 * KB * 800), `${(Kbar * 1e21).toFixed(2)} × 10⁻²¹ J`], ['Typical speed', vrms / 2300, `${Math.round(vrms)} m/s`], ['Pressure (relative)', T / 800, `${Math.round((T / 300) * 100)}% of 300 K value`]]
          .forEach(([lab, f, val], i) => {
            const y = 26 + i * ((h - 30) / 3);
            text(ctx, lab, gx, y, { align: 'left', color: col('--muted'), weight: 600 });
            ctx.fillStyle = col('--surface-2'); roundRect(ctx, gx, y + 12, gw, 14, 7); ctx.fill();
            ctx.fillStyle = col('--accent'); roundRect(ctx, gx, y + 12, Math.max(14, gw * clamp(f, 0, 1)), 14, 7); ctx.fill();
            text(ctx, val, gx, y + 42, { align: 'left', weight: 700 });
          });
        q('ro').innerHTML = `<span>Wall hits per second on the right wall <b>${Math.round(rate)}</b></span><span>Average kinetic energy <b>∝ T</b>, speed <b>∝ √(T/m)</b></span>`;
      });
      const stop = loop((dt) => {
        if (still()) { st.draw(); return; }
        const T = +q('T').value, m = +q('m').value;
        const speed = 40 * Math.sqrt(T / m) * Math.sqrt(4) ;
        const box = { w: st.w * 0.62 - 20, h: st.h - 32 };
        stepGas(ps, dt, speed, box, (p, side) => { if (side === 'right') { hits++; flash = 1; } });
        flash = Math.max(0, flash - dt * 5); acc += dt;
        if (acc > 1) { rate = hits / acc; hits = 0; acc = 0; }
        st.draw();
      });
      q('T').addEventListener('input', st.request); q('m').addEventListener('input', st.request);
      st.draw();
      return () => { stop(); st.destroy(); };
    },
  });

  // =====================================================================
  // 2. The ideal gas law
  // =====================================================================
  LESSONS.push({
    unit: 4, order: 2, id: 'u4-ideal-gas', title: 'The ideal gas law: PV = nRT',
    render(el) {
      el.innerHTML = `
<p class="lead">Pressure, volume and temperature of a gas are tied together by one equation. Change any one and at least one of the others has to move.</p>
${eq('\\[ PV = nRT = Nk_BT \\]', 'where \\(P\\) = pressure (Pa); \\(V\\) = volume (m³); \\(n\\) = moles; \\(R = 8.31\\ \\text{J/(mol·K)}\\); \\(N\\) = number of molecules; \\(T\\) in kelvin.')}
<ul>
<li><b>Squeeze it</b> (smaller V) at constant T: molecules hit the walls more often, so P rises. \\(P \\propto 1/V\\).</li>
<li><b>Heat it</b> at constant V: molecules hit harder and more often, so P rises. \\(P \\propto T\\).</li>
<li><b>Heat it</b> at constant P (a free piston): the gas expands. \\(V \\propto T\\).</li>
</ul>
<p>For a fixed amount of gas, \\(\\dfrac{P_1V_1}{T_1} = \\dfrac{P_2V_2}{T_2}\\): a quick way to solve before-and-after problems.</p>

<div class="sim" data-sim="pv">
  <canvas></canvas>
  <div class="sim-controls">
    <label>Volume <input type="range" data-k="V" min="10" max="50" step="1" value="25"> <span data-k="Vv"></span></label>
    <label>Temperature <input type="range" data-k="T" min="150" max="600" step="10" value="300"> <span data-k="Tv"></span></label>
  </div>
  <div class="sim-readout" data-k="ro"></div>
  <div class="sim-caption">One mole of gas in a cylinder. Move the piston (volume) or heat the gas (temperature); the gauge shows the pressure from PV = nRT.</div>
</div>

${call('idea', 'The big idea', '<b>PV = nRT</b>, always in kelvin. The gas law is just molecules hitting walls, counted carefully.')}
${call('mistake', 'Common mistake', 'Plugging litres or °C straight in. 1 L = 10⁻³ m³, and T must be in kelvin.')}
${check('A sealed rigid tank of gas is heated from 300 K to 600 K. Its pressure…', ['halves', 'stays the same', 'doubles', 'quadruples'], 2, 'Rigid means constant V, so P ∝ T: doubling T doubles P.')}
${check('A gas is compressed to half its volume while its temperature is kept constant. Its pressure…', ['halves', 'doubles', 'quadruples', 'stays the same'], 1, 'PV = constant at constant T, so halving V doubles P.')}
`;
      const host = el.querySelector('[data-sim="pv"]'), q = q$(host), cv = host.querySelector('canvas');
      const ps = gas(30, 5);
      const st = stage(cv, 0.5, (ctx, w, h) => {
        ctx.clearRect(0, 0, w, h);
        const V = +q('V').value / 1000, T = +q('T').value, P = (R * T) / V;
        q('Vv').textContent = q('V').value + ' L'; q('Tv').textContent = T + ' K';
        const cylW = w * 0.62, x0 = 20, y0 = h * 0.2, ch = h * 0.6, len = (cylW - 40) * (V / 0.05);
        ctx.fillStyle = rgba(tcol(T, 150, 600), 0.14); ctx.fillRect(x0, y0, len, ch);
        ctx.strokeStyle = col('--text'); ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(x0 + cylW - 20, y0); ctx.lineTo(x0, y0); ctx.lineTo(x0, y0 + ch); ctx.lineTo(x0 + cylW - 20, y0 + ch); ctx.stroke();
        ctx.fillStyle = col('--muted'); ctx.fillRect(x0 + len, y0 + 3, 12, ch - 6); ctx.fillRect(x0 + len + 12, y0 + ch / 2 - 5, cylW - len - 20, 10);
        drawGas(ctx, ps, { x: x0 + 6, y: y0 + 6, w: len - 12, h: ch - 12 }, tcol(T, 150, 600), 4);
        // gauge
        const gx = w * 0.82, gy = h * 0.45, gr = Math.min(w * 0.14, h * 0.32);
        ctx.fillStyle = col('--surface'); ctx.strokeStyle = col('--text'); ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(gx, gy, gr, 0, 7); ctx.fill(); ctx.stroke();
        const f = clamp(P / 500000, 0, 1), a = Math.PI * (0.75 + 1.5 * f);
        for (let i = 0; i <= 5; i++) { const t = Math.PI * (0.75 + 0.3 * i); ctx.beginPath(); ctx.moveTo(gx + Math.cos(t) * gr * 0.8, gy + Math.sin(t) * gr * 0.8); ctx.lineTo(gx + Math.cos(t) * gr * 0.95, gy + Math.sin(t) * gr * 0.95); ctx.stroke(); }
        arrow(ctx, gx, gy, gx + Math.cos(a) * gr * 0.78, gy + Math.sin(a) * gr * 0.78, col('--pos'), 3, 9);
        text(ctx, `${Math.round(P / 1000)} kPa`, gx, gy + gr + 18, { weight: 700, size: 14 });
        q('ro').innerHTML = `<span>P = nRT/V = <b>${Math.round(P / 1000)} kPa</b></span><span>PV = <b>${Math.round(P * V)} J</b></span><span>nRT = <b>${Math.round(R * T)} J</b></span>`;
      });
      const stop = loop((dt) => {
        if (still()) { st.draw(); return; }
        const T = +q('T').value, len = (st.w * 0.62 - 40) * (+q('V').value / 50);
        stepGas(ps, dt, 16 * Math.sqrt(T), { w: len - 12, h: st.h * 0.6 - 12 });
        st.draw();
      });
      ['V', 'T'].forEach((k) => q(k).addEventListener('input', st.request));
      st.draw();
      return () => { stop(); st.destroy(); };
    },
  });

  // =====================================================================
  // 3. Heat transfer and thermal equilibrium
  // =====================================================================
  LESSONS.push({
    unit: 4, order: 3, id: 'u4-heat', title: 'Heat flow, thermal equilibrium, and conduction',
    render(el) {
      el.innerHTML = `
<p class="lead">Put a hot object against a cold one and energy flows from hot to cold, never the other way on its own, until both reach the same temperature. That flow of energy driven by a temperature difference is called <b>heat</b>.</p>
<h2>Thermal equilibrium</h2>
<p>Heat stops flowing when the two objects have the <b>same temperature</b>, not the same energy. A bathtub of warm water holds far more internal energy than a red-hot nail, yet heat flows from the nail into the bath. (If A and B are each in equilibrium with C, they are in equilibrium with each other: that is why thermometers work.)</p>
<h2>Conduction</h2>
${eq('\\[ \\frac{Q}{\\Delta t} = \\frac{kA\\,\\Delta T}{L} \\]', 'where \\(Q/\\Delta t\\) = rate of heat flow (W); \\(k\\) = thermal conductivity of the material; \\(A\\) = cross-sectional area; \\(\\Delta T\\) = temperature difference across it; \\(L\\) = its length or thickness.')}
<p>Big area, big temperature difference, good conductor: fast flow. Thick or long barrier: slow flow. Heat also moves by <b>convection</b> (warm fluid carrying energy as it moves) and <b>radiation</b> (electromagnetic waves, which need no medium).</p>

<div class="sim" data-sim="heat">
  <canvas></canvas>
  <div class="sim-controls">
    <label>Bar material <select data-k="k"><option value="400">copper</option><option value="50">steel</option><option value="1">glass</option></select></label>
    <label>Bar length <input type="range" data-k="L" min="0.1" max="0.5" step="0.05" value="0.2"> <span data-k="Lv"></span></label>
    <label>Bar thickness <input type="range" data-k="A" min="1" max="4" step="1" value="2"> <span data-k="Av"></span></label>
    <button class="btn small primary" data-k="go">Restart</button>
  </div>
  <div class="sim-readout" data-k="ro"></div>
  <div class="sim-caption">Two identical blocks, one hot and one cold, joined by a bar. The arrow's thickness is the heat-flow rate. The graph tracks both temperatures: they meet in the middle and the flow stops. A longer or thinner bar, or glass instead of copper, slows everything down.</div>
</div>

${call('idea', 'The big idea', 'Heat flows spontaneously from <b>hot to cold</b> until the temperatures are <b>equal</b>. Conduction rate Q/Δt = kAΔT/L.')}
${call('mistake', 'Common mistakes', '<ul><li>Saying an object "contains heat". Heat is energy <em>in transit</em>; what an object contains is internal energy.</li><li>Thinking equilibrium means equal energy. It means equal temperature.</li></ul>')}
${check('A window pane is replaced with glass twice as thick. The rate of heat loss through it…', ['doubles', 'stays the same', 'halves', 'quarters'], 2, 'Q/Δt ∝ 1/L.')}
`;
      const host = el.querySelector('[data-sim="heat"]'), q = q$(host), cv = host.querySelector('canvas');
      const s = { TA: 90, TB: 10, t: 0, hist: [] };
      const restart = () => { s.TA = 90; s.TB = 10; s.t = 0; s.hist = []; };
      const rateOf = () => { const k = +q('k').value, A = +q('A').value * 1e-4, L = +q('L').value; return (k * A * (s.TA - s.TB)) / L; };
      const st = stage(cv, 0.55, (ctx, w, h) => {
        ctx.clearRect(0, 0, w, h);
        q('Lv').textContent = (+q('L').value * 100).toFixed(0) + ' cm'; q('Av').textContent = q('A').value + ' cm²';
        const top = h * 0.42, bw = Math.min(110, w * 0.2), bh = top - 30;
        const barL = (w - 2 * bw - 60) * (+q('L').value / 0.5), cx = w / 2;
        const ax = cx - barL / 2 - bw, bx = cx + barL / 2;
        ctx.fillStyle = tcol(s.TA, 0, 100); roundRect(ctx, ax, 14, bw, bh, 8); ctx.fill();
        ctx.fillStyle = tcol(s.TB, 0, 100); roundRect(ctx, bx, 14, bw, bh, 8); ctx.fill();
        text(ctx, `A: ${s.TA.toFixed(1)} °C`, ax + bw / 2, 14 + bh / 2, { color: '#fff', weight: 700, size: 14 });
        text(ctx, `B: ${s.TB.toFixed(1)} °C`, bx + bw / 2, 14 + bh / 2, { color: '#fff', weight: 700, size: 14 });
        const th = 4 + +q('A').value * 4, grad = ctx.createLinearGradient(ax + bw, 0, bx, 0);
        grad.addColorStop(0, tcol(s.TA, 0, 100)); grad.addColorStop(1, tcol(s.TB, 0, 100));
        ctx.fillStyle = grad; ctx.fillRect(ax + bw, 14 + bh / 2 - th / 2, barL, th);
        const r = rateOf();
        if (Math.abs(s.TA - s.TB) > 0.3) arrow(ctx, cx - barL * 0.3, 14 + bh / 2 - th - 12, cx + barL * 0.3, 14 + bh / 2 - th - 12, col('--warn'), clamp(1.5 + Math.log10(1 + Math.abs(r)) * 2.2, 1.5, 9), 12);
        const box = { x: 46, y: top + 16, w: w - 60, h: h - top - 26 };
        const tMax = Math.max(60, s.t);
        const a = axes(ctx, box, { xMax: tMax, yMin: 0, yMax: 100, yLabel: 'T (°C)', xLabel: 'time →' });
        const H = s.hist;
        if (H.length > 1) {
          [['TA', col('--pos')], ['TB', col('--neg')]].forEach(([k, c]) => {
            ctx.strokeStyle = c; ctx.lineWidth = 2.5; ctx.beginPath();
            H.forEach((p, i) => { const X = a.X(p.t), Y = a.Y(p[k]); if (i) ctx.lineTo(X, Y); else ctx.moveTo(X, Y); }); ctx.stroke();
          });
        }
        q('ro').innerHTML = `<span>ΔT = <b>${(s.TA - s.TB).toFixed(1)} °C</b></span><span>Heat flow rate kAΔT/L = <b>${r.toFixed(2)} W</b></span><span>${Math.abs(s.TA - s.TB) < 0.5 ? '<b>Thermal equilibrium: no more net flow</b>' : 'Heat flows from A (hot) to B (cold)'}</span>`;
      });
      const stop = loop((dt) => {
        const C = 40; // heat capacity of each block, J/°C (small so the sim moves)
        const step = still() ? 0 : Math.max(0, dt) * 6;
        for (let i = 0; i < 4; i++) { const r = rateOf(); s.TA -= (r * step) / 4 / C; s.TB += (r * step) / 4 / C; }
        s.t += step; if (step && (!s.hist.length || s.t - s.hist[s.hist.length - 1].t > 0.25)) s.hist.push({ t: s.t, TA: s.TA, TB: s.TB });
        if (s.hist.length > 600) s.hist.shift();
        st.draw();
      });
      ['k', 'L', 'A'].forEach((k) => q(k).addEventListener('input', restart));
      q('go').addEventListener('click', restart);
      st.draw();
      return () => { stop(); st.destroy(); };
    },
  });

  // =====================================================================
  // 4. The first law of thermodynamics
  // =====================================================================
  LESSONS.push({
    unit: 4, order: 4, id: 'u4-first-law', title: 'The first law: ΔU = Q + W',
    render(el) {
      el.innerHTML = `
<p class="lead">A gas can gain energy in two ways: heat can flow in, or something can do work on it by squeezing it. Energy conservation for a gas says the change in its internal energy is the sum of the two.</p>
${eq('\\[ \\Delta U = Q + W, \\qquad W = -P\\,\\Delta V \\]', 'where \\(\\Delta U\\) = change in internal energy; \\(Q\\) = heat added <b>to</b> the gas; \\(W\\) = work done <b>on</b> the gas (AP sign convention). Expanding gas: \\(\\Delta V > 0\\), so \\(W < 0\\).')}
<p>For an ideal gas the internal energy depends <b>only on temperature</b>: for a monatomic gas \\(U = \\tfrac32 nRT\\). Same temperature, same U, whatever path got it there.</p>

<h2>Four special processes</h2>
<ul>
<li><b>Constant volume (isochoric):</b> \\(W = 0\\), so \\(\\Delta U = Q\\).</li>
<li><b>Constant pressure (isobaric):</b> \\(W = -P\\Delta V\\).</li>
<li><b>Constant temperature (isothermal):</b> \\(\\Delta U = 0\\), so \\(Q = -W\\).</li>
<li><b>No heat (adiabatic):</b> \\(Q = 0\\), so \\(\\Delta U = W\\). Squeeze it fast and it heats up.</li>
</ul>

<div class="sim" data-sim="fl">
  <canvas></canvas>
  <div class="sim-controls">
    <label>Process <select data-k="p"><option value="isobaric">constant pressure</option><option value="isochoric">constant volume</option><option value="isothermal">constant temperature</option><option value="adiabatic">adiabatic (Q = 0)</option></select></label>
    <label><span data-k="sn">Final volume</span> <input type="range" data-k="s" min="0" max="100" value="75"> <span data-k="sv"></span></label>
  </div>
  <div class="sim-readout" data-k="ro"></div>
  <div class="sim-caption">One mole of monatomic gas starting at 100 kPa and 0.025 m³. Left: the path on a PV diagram; the shaded area is |W|. Right: energy bars for Q, W and ΔU, which always satisfy ΔU = Q + W. Predict the signs before you move the slider.</div>
</div>

${call('idea', 'The big idea', '<b>ΔU = Q + W</b>, with W done <b>on</b> the gas. Internal energy of an ideal gas depends only on T.')}
${call('mistake', 'Common mistakes', '<ul><li>Mixing sign conventions. On the AP exam W is work done <em>on</em> the gas.</li><li>Saying heat was added because the temperature rose. In an adiabatic compression T rises with Q = 0.</li></ul>')}
${check('A gas expands slowly at constant temperature. Which is true?', ['Q = 0 and W < 0', 'Q > 0, W < 0, ΔU = 0', 'Q < 0, W > 0, ΔU = 0', 'Q > 0, W = 0'], 1, 'Constant T: ΔU = 0. Expanding: W < 0. So Q = −W > 0.')}
${check('A gas expands at a constant 200 kPa from 0.010 m³ to 0.030 m³. The work done on the gas is…', ['+4000 J', '−4000 J', '−6000 J', '+2000 J'], 1, 'W = −PΔV = −(2.0×10⁵)(0.020) = −4000 J.')}
`;
      const host = el.querySelector('[data-sim="fl"]'), q = q$(host), cv = host.querySelector('canvas');
      const P0 = 100e3, V0 = 0.025, T0 = (P0 * V0) / R;
      function state() {
        const p = q('p').value, t = +q('s').value / 100;
        if (p === 'isochoric') { const P1 = 40e3 + t * 160e3, dU = 1.5 * V0 * (P1 - P0); return { path: [[V0, P0], [V0, P1]], W: 0, Q: dU, dU, T: (P1 * V0) / R, name: 'Final pressure', val: Math.round(P1 / 1000) + ' kPa' }; }
        const V1 = 0.01 + t * 0.04, path = [];
        for (let i = 0; i <= 60; i++) { const v = V0 + ((V1 - V0) * i) / 60; path.push([v, p === 'isobaric' ? P0 : p === 'isothermal' ? (P0 * V0) / v : P0 * Math.pow(V0 / v, 5 / 3)]); }
        let W, dU, T;
        if (p === 'isobaric') { W = -P0 * (V1 - V0); T = (P0 * V1) / R; dU = 1.5 * R * (T - T0); }
        else if (p === 'isothermal') { W = -R * T0 * Math.log(V1 / V0); T = T0; dU = 0; }
        else { const P1 = P0 * Math.pow(V0 / V1, 5 / 3); T = (P1 * V1) / R; dU = 1.5 * R * (T - T0); W = dU; }
        return { path, W, Q: dU - W, dU, T, name: 'Final volume', val: V1.toFixed(3) + ' m³' };
      }
      const st = stage(cv, 0.55, (ctx, w, h) => {
        ctx.clearRect(0, 0, w, h);
        const s = state();
        q('sn').textContent = s.name; q('sv').textContent = s.val;
        const narrow = w < 560;
        const box = narrow ? { x: 46, y: 12, w: w - 58, h: h * 0.55 } : { x: 50, y: 14, w: w * 0.58 - 50, h: h - 40 };
        const a = axes(ctx, box, { xMax: 0.055, yMin: 0, yMax: 320e3, yLabel: 'P', xLabel: 'V →' });
        plot(ctx, a, (v) => (v < 0.008 ? 320e3 : Math.min(320e3, (P0 * V0) / v)), 0.055, rgba(col('--muted'), 0.6), 1, 100);
        if (q('p').value !== 'isochoric') {
          ctx.fillStyle = rgba(col('--warn'), 0.2); ctx.beginPath(); ctx.moveTo(a.X(s.path[0][0]), a.Y(0));
          s.path.forEach(([v, p]) => ctx.lineTo(a.X(v), a.Y(p))); ctx.lineTo(a.X(s.path[s.path.length - 1][0]), a.Y(0)); ctx.fill();
        }
        ctx.strokeStyle = col('--pos'); ctx.lineWidth = 3; ctx.beginPath(); s.path.forEach(([v, p], i) => (i ? ctx.lineTo(a.X(v), a.Y(p)) : ctx.moveTo(a.X(v), a.Y(p)))); ctx.stroke();
        const e = s.path[s.path.length - 1], b = s.path[s.path.length - 2] || s.path[0];
        if (Math.hypot(a.X(e[0]) - a.X(V0), a.Y(e[1]) - a.Y(P0)) > 8) arrow(ctx, a.X(b[0]), a.Y(b[1]), a.X(e[0]), a.Y(e[1]), col('--pos'), 3, 11);
        ctx.fillStyle = col('--text'); ctx.beginPath(); ctx.arc(a.X(V0), a.Y(P0), 5, 0, 7); ctx.fill();
        // energy bars
        const bb = narrow ? { x: 20, y: h * 0.62, w: w - 40, h: h * 0.36 } : { x: w * 0.62, y: 14, w: w * 0.36, h: h - 30 };
        const vals = [['Q', s.Q, col('--pos')], ['W', s.W, col('--accent')], ['ΔU', s.dU, col('--good')]];
        const mx = Math.max(800, ...vals.map((v) => Math.abs(v[1]))), zero = bb.y + bb.h / 2, gap = bb.w / 3;
        ctx.strokeStyle = col('--text'); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(bb.x, zero); ctx.lineTo(bb.x + bb.w, zero); ctx.stroke();
        vals.forEach(([lab, v, c], i) => {
          const x = bb.x + gap * (i + 0.5), hh = (v / mx) * (bb.h / 2 - 36);
          ctx.fillStyle = c; ctx.fillRect(x - 16, hh > 0 ? zero - hh : zero, 32, Math.abs(hh));
          text(ctx, lab, x, bb.y + 8, { weight: 700 });
          text(ctx, fmtJ(v), x, hh >= 0 ? zero - hh - 10 : zero - hh + 12, { size: 11, weight: 600 });
        });
        q('ro').innerHTML = `<span>W on gas <b>${fmtJ(s.W)}</b></span><span>Q into gas <b>${fmtJ(s.Q)}</b></span><span>ΔU <b>${fmtJ(s.dU)}</b></span><span>Final T <b>${Math.round(s.T)} K</b></span>`;
      });
      ['p', 's'].forEach((k) => q(k).addEventListener('input', st.request));
      st.draw();
      return () => st.destroy();
    },
  });

  // =====================================================================
  // 5. PV cycles, engines, and the second law
  // =====================================================================
  LESSONS.push({
    unit: 4, order: 5, id: 'u4-cycles', title: 'PV cycles, heat engines, and the second law',
    render(el) {
      el.innerHTML = `
<p class="lead">A heat engine takes a gas around a closed loop on a PV diagram, again and again. Each lap it soaks up heat, turns some of it into work, and dumps the rest. The loop's shape tells you everything.</p>
<h2>Reading a cycle</h2>
<ul>
<li>The gas ends where it started, so over one full cycle <b>ΔU = 0</b>.</li>
<li>The <b>area enclosed</b> by the loop is the net work. Going <b>clockwise</b>, the gas does net work on its surroundings (an engine), so \\(W_{\\text{on gas}} < 0\\) and \\(Q_{\\text{net}} = -W > 0\\).</li>
<li>Counter-clockwise is a refrigerator or heat pump: work is put in to move heat.</li>
</ul>
${eq('\\[ e = \\frac{W_{\\text{out}}}{Q_{\\text{in}}} \\]', 'Efficiency: the fraction of the heat taken in that comes out as work.')}

<div class="sim" data-sim="cyc">
  <canvas></canvas>
  <div class="sim-controls">
    <label>High P <input type="range" data-k="ph" min="80" max="300" step="10" value="200"> <span data-k="phv"></span></label>
    <label>Low P <input type="range" data-k="pl" min="40" max="150" step="10" value="100"> <span data-k="plv"></span></label>
    <label>Max V <input type="range" data-k="vh" min="30" max="60" step="2" value="40"> <span data-k="vhv"></span></label>
  </div>
  <div class="sim-readout" data-k="ro"></div>
  <div class="sim-caption">A rectangular cycle A → B → C → D for one mole of monatomic gas, starting at A = (high P, 20 L). Heat enters on the red sides and leaves on the blue sides. The shaded area is the net work out per cycle. Notice that the efficiency never gets anywhere near 100%.</div>
</div>

<h2>The second law</h2>
<p>The <b>entropy</b> of an isolated system never decreases. One consequence: heat does not flow from cold to hot on its own. Another: <b>no heat engine can turn all of its heat into work</b>. Some heat must always be dumped to a colder place, so every engine has \\(e < 1\\).</p>

${call('idea', 'The big idea', 'Around a cycle ΔU = 0 and the <b>enclosed area is the net work</b>. The second law says no engine is 100% efficient.')}
${call('mistake', 'Common mistake', 'Using the area <em>under</em> one side of the loop as the net work. Net work is the area <em>inside</em> the loop: work out along the top minus work in along the bottom.')}
${check('A gas is taken once around a clockwise loop on a PV diagram. Over the cycle…', ['ΔU = 0 and net heat flows into the gas', 'ΔU = 0 and net heat flows out', 'ΔU > 0', 'ΔU = 0 and no heat flows'], 0, 'Back to the start, so ΔU = 0. Clockwise: the gas does net work, so Q = −W > 0.')}
`;
      const host = el.querySelector('[data-sim="cyc"]'), q = q$(host), cv = host.querySelector('canvas');
      let phase = 0;
      function corners() {
        let ph = +q('ph').value * 1e3, pl = +q('pl').value * 1e3; if (pl >= ph) pl = ph - 10e3;
        const v1 = 0.02, v2 = +q('vh').value / 1000;
        return { A: [v1, ph], B: [v2, ph], C: [v2, pl], D: [v1, pl], ph, pl, v1, v2 };
      }
      const st = stage(cv, 0.55, (ctx, w, h) => {
        ctx.clearRect(0, 0, w, h);
        const c = corners();
        q('phv').textContent = q('ph').value + ' kPa'; q('plv').textContent = Math.round(c.pl / 1000) + ' kPa'; q('vhv').textContent = q('vh').value + ' L';
        const box = { x: 54, y: 14, w: w - 70, h: h - 40 };
        const a = axes(ctx, box, { xMax: 0.065, yMin: 0, yMax: 320e3, yLabel: 'P', xLabel: 'V →' });
        ctx.fillStyle = rgba(col('--warn'), 0.22); ctx.fillRect(a.X(c.v1), a.Y(c.ph), a.X(c.v2) - a.X(c.v1), a.Y(c.pl) - a.Y(c.ph));
        const sides = [['A', 'B', col('--pos')], ['B', 'C', col('--neg')], ['C', 'D', col('--neg')], ['D', 'A', col('--pos')]];
        sides.forEach(([p1, p2, cc]) => { const P1 = c[p1], P2 = c[p2]; arrow(ctx, a.X(P1[0]), a.Y(P1[1]), a.X(P2[0]), a.Y(P2[1]), cc, 3, 11); });
        ['A', 'B', 'C', 'D'].forEach((k) => text(ctx, k, a.X(c[k][0]) + (k === 'A' || k === 'D' ? -12 : 12), a.Y(c[k][1]) + (k === 'A' || k === 'B' ? -10 : 12), { weight: 700 }));
        // moving dot
        const seg = ((Math.floor(phase) % 4) + 4) % 4, f = phase - Math.floor(phase), from = c['ABCD'[seg]], to = c['ABCD'[(seg + 1) % 4]];
        ctx.fillStyle = col('--text'); ctx.beginPath(); ctx.arc(a.X(from[0] + (to[0] - from[0]) * f), a.Y(from[1] + (to[1] - from[1]) * f), 6, 0, 7); ctx.fill();
        const Wnet = (c.ph - c.pl) * (c.v2 - c.v1);
        const Qab = 2.5 * c.ph * (c.v2 - c.v1), Qda = 1.5 * c.v1 * (c.ph - c.pl), Qin = Qab + Qda;
        q('ro').innerHTML = `<span>Net work out = area <b>${fmtJ(Wnet)}</b></span><span>Heat in (A→B and D→A) <b>${fmtJ(Qin)}</b></span><span>Heat out <b>${fmtJ(Qin - Wnet)}</b></span><span>Efficiency <b>${((Wnet / Qin) * 100).toFixed(1)}%</b></span>`;
      });
      ['ph', 'pl', 'vh'].forEach((k) => q(k).addEventListener('input', st.request));
      const stop = loop((dt) => { if (!still() && dt > 0) phase += dt * 0.5; st.draw(); });
      st.draw();
      return () => { stop(); st.destroy(); };
    },
  });
})();
