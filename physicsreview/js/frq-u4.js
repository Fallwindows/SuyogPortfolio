// FRQ practice · Unit 4: Thermodynamics. Data only; the page engine is frq-engine.js.
(function () {
  'use strict';
  const FRQ = window.PR_FRQ || (window.PR_FRQ = []);
  const { svg, lbl, line, arr, dot } = window.PRTest; // SVG helpers, see physicsreview/js/learn-test-kit.js

  // ---------- local figure helpers ----------
  const M = 'var(--muted)';
  const poly = (pts, c = 'var(--accent)', w = 2.5, dash) => `<polyline points="${pts.map((p) => p.join(',')).join(' ')}" style="fill:none;stroke:${c};stroke-width:${w}${dash ? ';stroke-dasharray:5 4' : ''}"/>`;
  const rect = (x, y, w, h, st) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" style="${st}"/>`;
  const sub = (s, i, o = {}) => `${s}<tspan font-size="${o.size || 9}" dy="3">${i}</tspan><tspan dy="-3">\u200b</tspan>`;
  // Horizontal resistor (zigzag) from (x1, y) to (x2, y).
  function resH(x1, x2, y, c = 'var(--text)') {
    const a = x1 + (x2 - x1) * 0.25, b = x1 + (x2 - x1) * 0.75, n = 6, st = (b - a) / n;
    const pts = [[x1, y], [a, y]];
    for (let i = 1; i < n; i++) pts.push([a + i * st, y + (i % 2 ? -7 : 7)]);
    pts.push([b, y], [x2, y]);
    return poly(pts, c, 2);
  }
  // A graph frame. o: { w, h, x: [x0, x1], y: [y0, y1], xt, yt (tick values), xl, yl, fx, fy (tick formatters) }
  function plot(o, body) {
    const w = o.w || 400, h = o.h || 230, L = 54, R = 18, T = 18, B = 42;
    const [x0, x1] = o.x, [y0, y1] = o.y;
    const X = (x) => L + (x - x0) / (x1 - x0) * (w - L - R);
    const Y = (y) => h - B - (y - y0) / (y1 - y0) * (h - T - B);
    const d = (v) => String(v).replace('-', '−');
    const fx = o.fx || d, fy = o.fy || d;
    let s = '';
    (o.yt || []).forEach((t) => { s += line(X(x0), Y(t), X(x1), Y(t), { c: M, w: 0.5 }) + lbl(X(x0) - 6, Y(t) + 4, fy(t), { a: 'end', size: 11, w: 500, c: M }); });
    (o.xt || []).forEach((t) => { s += line(X(t), Y(y0), X(t), Y(y1), { c: M, w: 0.5 }) + lbl(X(t), h - B + 16, fx(t), { size: 11, w: 500, c: M }); });
    const xa = x0 <= 0 && x1 >= 0 ? X(0) : X(x0);
    s += line(xa, Y(y0), xa, Y(y1)) + line(X(x0), Y(y0), X(x1), Y(y0));
    s += lbl((L + w - R) / 2, h - 6, o.xl, { size: 12 }) + `<text x="14" y="${(T + h - B) / 2}" text-anchor="middle" font-size="12" font-weight="600" transform="rotate(-90 14 ${(T + h - B) / 2})" style="fill:var(--text);font-family:Inter,system-ui,sans-serif">${o.yl}</text>`;
    return svg(w, h, s + body(X, Y));
  }
  const table = (head, rows) => `<table class="frq-data"><thead><tr>${head.map((c) => `<th>${c}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  const mid = (X, Y, a, b, c = 'var(--accent)') => { const xm = (X(a[0]) + X(b[0])) / 2, ym = (Y(a[1]) + Y(b[1])) / 2, dx = Math.sign(X(b[0]) - X(a[0])) * 7, dy = Math.sign(Y(b[1]) - Y(a[1])) * 7; return arr(xm - dx, ym - dy, xm + dx, ym + dy, c); };

  // =====================================================================
  // MR 1: a rectangular PV cycle, first law and efficiency
  // =====================================================================
  const V0 = (v) => (v === 0 ? '0' : v === 1 ? 'V₀' : v + 'V₀');
  const P0 = (p) => (p === 0 ? '0' : p === 1 ? 'P₀' : p + 'P₀');
  const cycleFig = plot({ x: [0, 4], y: [0, 2.6], xt: [0, 1, 2, 3, 4], yt: [0, 1, 2], xl: 'Volume', yl: 'Pressure', fx: V0, fy: P0 }, (X, Y) => {
    const A = [1, 2], B = [3, 2], C = [3, 1], D = [1, 1];
    return poly([A, B, C, D, A].map(([v, p]) => [X(v), Y(p)])) + mid(X, Y, A, B) + mid(X, Y, B, C) + mid(X, Y, C, D) + mid(X, Y, D, A) +
      dot(X(1), Y(2), 'A') + dot(X(3), Y(2), 'B') + `<circle cx="${X(3)}" cy="${Y(1)}" r="4" style="fill:var(--text)"/>` + lbl(X(3) + 12, Y(1) + 16, 'C') + `<circle cx="${X(1)}" cy="${Y(1)}" r="4" style="fill:var(--text)"/>` + lbl(X(1) - 12, Y(1) + 16, 'D');
  });

  FRQ.push({
    id: 'frq-u4-mr-1', unit: 4, type: 'MR', title: 'A rectangular engine cycle',
    stem: `A sample of monatomic ideal gas is taken around the cycle ABCDA shown. A→B and C→D happen at constant pressure; B→C and D→A happen at constant volume. Use \\(P_0 = 1.0\\times10^5\\ \\text{Pa}\\) and \\(V_0 = 1.0\\times10^{-3}\\ \\text{m}^3\\). For a monatomic ideal gas, \\(U = \\tfrac32 nRT = \\tfrac32 PV\\).`,
    fig: cycleFig,
    parts: [
      { label: '(a)(i)', points: 3,
        q: 'For process A→B, derive expressions in terms of \\(P_0\\) and \\(V_0\\) for the work \\(W\\) done <b>on</b> the gas, the change in internal energy \\(\\Delta U\\), and the heat \\(Q\\) added to the gas.',
        rubric: [
          { pts: 1, text: '\\(W_{AB} = -P\\Delta V = -(2P_0)(2V_0) = -4P_0V_0\\). Do not award a positive value.' },
          { pts: 1, text: '\\(\\Delta U_{AB} = \\tfrac32\\Delta(PV) = \\tfrac32(6P_0V_0 - 2P_0V_0) = 6P_0V_0\\).' },
          { pts: 1, text: '\\(Q_{AB} = \\Delta U - W = 10P_0V_0\\) (consistent with the student’s \\(W\\) and \\(\\Delta U\\)).' },
        ],
        answer: '\\[ W_{AB} = -(2P_0)(3V_0 - V_0) = -4P_0V_0 \\] \\[ \\Delta U_{AB} = \\tfrac32\\left[(2P_0)(3V_0) - (2P_0)(V_0)\\right] = 6P_0V_0 \\] \\[ Q_{AB} = \\Delta U - W = 6P_0V_0 + 4P_0V_0 = 10P_0V_0 \\]' },
      { label: '(a)(ii)', points: 1,
        q: 'Calculate \\(Q_{AB}\\).',
        rubric: [{ pts: 1, text: '\\(Q_{AB} = 1.0\\times10^3\\ \\text{J}\\) (1000 J), with units, or consistent with (a)(i).' }],
        answer: '\\(P_0V_0 = (1.0\\times10^5)(1.0\\times10^{-3}) = 100\\ \\text{J}\\), so \\(Q_{AB} = 10 P_0V_0 = 1000\\ \\text{J}\\).' },
      { label: '(b)', points: 4,
        q: 'The cycle is used as a heat engine. Calculate its efficiency, \\(e = W_{\\text{by gas, net}}/Q_{\\text{in}}\\), where \\(Q_{\\text{in}}\\) is the total heat added to the gas during the processes in which heat flows in.',
        rubric: [
          { pts: 1, text: 'Net work done by the gas equals the enclosed area: \\((P_0)(2V_0) = 2P_0V_0 = 200\\ \\text{J}\\).' },
          { pts: 1, text: 'Identifies A→B and D→A as the processes with heat in (and B→C, C→D as heat out).' },
          { pts: 1, text: '\\(Q_{DA} = \\Delta U_{DA} = 1.5P_0V_0 = 150\\ \\text{J}\\), so \\(Q_{\\text{in}} = 11.5P_0V_0 = 1150\\ \\text{J}\\).' },
          { pts: 1, text: '\\(e = 200/1150 \\approx 0.17\\) (17%), consistent with the student’s values.' },
        ],
        answer: `<p>Net work by the gas = area of the rectangle = \\((2P_0 - P_0)(3V_0 - V_0) = 2P_0V_0 = 200\\ \\text{J}\\).</p>
<p>Heat flows in when the temperature rises at constant volume or during expansion at constant pressure:</p>
<ul><li>D→A (constant V, P doubles): \\(W = 0\\), \\(Q = \\Delta U = \\tfrac32(2P_0V_0 - P_0V_0) = 1.5P_0V_0 = 150\\ \\text{J}\\).</li>
<li>A→B: \\(Q = 10P_0V_0 = 1000\\ \\text{J}\\).</li>
<li>B→C: \\(Q = \\tfrac32(3 - 6)P_0V_0 = -4.5P_0V_0\\) (out). C→D: \\(\\Delta U = -3P_0V_0\\), \\(W = +2P_0V_0\\), \\(Q = -5P_0V_0\\) (out).</li></ul>
<p>\\(Q_{\\text{in}} = 11.5P_0V_0 = 1150\\ \\text{J}\\), so \\(e = \\dfrac{200}{1150} \\approx 0.17\\). Check: heat out \\(= 9.5P_0V_0\\), and \\(11.5 - 9.5 = 2\\), the net work.</p>` },
      { label: '(c)', points: 2,
        q: 'A student claims: “The gas ends each cycle in the same state it started, so \\(\\Delta U = 0\\) for the cycle. Therefore the net heat added to the gas over one cycle must also be zero.” Is the student correct? Justify your answer.',
        rubric: [
          { pts: 1, text: 'Incorrect (agreeing that \\(\\Delta U = 0\\) is fine).' },
          { pts: 1, text: 'Justification uses \\(\\Delta U = Q + W\\): the net work done on the gas is \\(-2P_0V_0\\) (the gas does net work in a clockwise cycle), so \\(Q_{\\text{net}} = -W = +2P_0V_0 = +200\\ \\text{J}\\).' },
        ],
        answer: 'Incorrect. \\(\\Delta U = 0\\) is right, but the first law says \\(0 = Q + W\\), so \\(Q = -W\\). Around a clockwise loop the gas does net work (the enclosed area), so the work done <i>on</i> it is \\(W = -200\\ \\text{J}\\) and the net heat in is \\(+200\\ \\text{J}\\). That nonzero net heat is exactly what the engine turns into work.' },
    ],
  });

  // =====================================================================
  // TBR: piston, free-body diagram, PV diagram
  // =====================================================================
  const cylFig = svg(400, 220,
    line(120, 20, 120, 200, { w: 3 }) + line(240, 20, 240, 200, { w: 3 }) + line(120, 200, 240, 200, { w: 3 }) +
    rect(122, 96, 116, 102, 'fill:var(--accent);opacity:0.18') + rect(122, 84, 116, 12, 'fill:var(--muted)') +
    lbl(180, 152, 'gas: n, T', { size: 12 }) + lbl(180, 60, sub('P', 'atm'), { size: 13 }) + lbl(266, 80, 'piston, mass M', { size: 11, c: M, a: 'start' }) +
    line(260, 96, 260, 200, { c: M, w: 1 }) + lbl(272, 152, 'h', { size: 13, a: 'start' }) + lbl(180, 216, 'area A', { size: 11, c: M }));
  const fbdFig = svg(300, 220,
    rect(110, 95, 80, 26, 'fill:var(--muted)') +
    arr(130, 30, 130, 93, 'var(--neg)') + lbl(124, 26, sub('P', 'atm') + 'A', { a: 'end', c: 'var(--neg)' }) +
    arr(170, 121, 170, 158, 'var(--warn)') + lbl(180, 158, 'Mg', { a: 'start', c: 'var(--warn)' }) +
    arr(150, 210, 150, 123, 'var(--good)') + lbl(96, 186, 'PA (gas)', { a: 'end', c: 'var(--good)' }) +
    lbl(240, 70, 'PA = ', { size: 11, c: M }) + lbl(240, 86, sub('P', 'atm') + 'A + Mg', { size: 11, c: M }));
  const pvSketch = plot({ x: [0, 2], y: [0, 1.4], xt: [0, 1, 1.5], yt: [0, 0.667, 1], xl: 'Volume', yl: 'Pressure',
    fx: (v) => (v === 0 ? '0' : v === 1 ? 'V₁' : '1.5V₁'), fy: (p) => (p === 0 ? '0' : p === 1 ? 'P₁' : '⅔P₁') }, (X, Y) => {
    const iso = []; for (let v = 0.6; v <= 2.0001; v += 0.05) iso.push([X(v), Y(1 / v)]);
    return poly(iso, 'var(--muted)', 1.5, true) + lbl(X(1.8), Y(1 / 1.8) - 20, sub('T', '1') + ' isotherm', { size: 10, c: M }) +
      poly([[X(1), Y(1)], [X(1.5), Y(1)]]) + mid(X, Y, [1, 1], [1.5, 1]) + poly([[X(1.5), Y(1)], [X(1.5), Y(0.667)]], 'var(--neg)') + mid(X, Y, [1.5, 1], [1.5, 0.667], 'var(--neg)') +
      dot(X(1), Y(1), '1') + dot(X(1.5), Y(1), '2') + `<circle cx="${X(1.5)}" cy="${Y(0.667)}" r="4" style="fill:var(--text)"/>` + lbl(X(1.5) + 12, Y(0.667) + 4, '3');
  });

  FRQ.push({
    id: 'frq-u4-tbr-1', unit: 4, type: 'TBR', title: 'Heating gas under a free piston',
    stem: `A vertical cylinder with cross-sectional area \\(A\\) contains \\(n\\) moles of an ideal gas under a frictionless piston of mass \\(M\\). The atmosphere above the piston has pressure \\(P_{\\text{atm}}\\). Initially (state 1) the gas has temperature \\(T_1\\) and volume \\(V_1\\).<br><b>Process 1→2:</b> the gas is heated slowly, and the piston rises freely, until the temperature is \\(1.5T_1\\).<br><b>Process 2→3:</b> the piston is then clamped in place and the gas is cooled back to \\(T_1\\).`,
    fig: cylFig,
    parts: [
      { label: '(a)', points: 3,
        q: 'Sketch on paper a free-body diagram of the piston during process 1→2. Represent each force with an arrow starting on the piston, labeled with what exerts it, with relative lengths drawn correctly.',
        rubric: [
          { pts: 1, text: 'Downward gravitational force (weight \\(Mg\\)).' },
          { pts: 1, text: 'Downward force from the atmosphere (\\(P_{\\text{atm}}A\\)).' },
          { pts: 1, text: 'Upward force from the gas, drawn equal in length to the two downward forces combined. Deduct this point for any extra force (e.g. a “normal force” from the walls along the motion, or a net force arrow).' },
        ],
        answer: `<p>The piston moves slowly at (essentially) constant velocity, so the forces balance.</p>${fbdFig}` },
      { label: '(b)', points: 3,
        q: '(i) Derive an expression for the gas pressure \\(P\\) during process 1→2 in terms of \\(P_{\\text{atm}}\\), \\(M\\), \\(A\\), and \\(g\\). (ii) Derive an expression for the work \\(W\\) done <b>on</b> the gas during process 1→2 in terms of \\(n\\), \\(R\\), and \\(T_1\\).',
        rubric: [
          { pts: 1, text: '(i) Newton’s second law with zero acceleration: \\(PA = P_{\\text{atm}}A + Mg\\), so \\(P = P_{\\text{atm}} + Mg/A\\).' },
          { pts: 1, text: '(ii) Uses \\(W = -P\\Delta V\\) with constant \\(P\\) and \\(P\\Delta V = nR\\Delta T\\).' },
          { pts: 1, text: '(ii) \\(W = -0.5\\,nRT_1\\) (negative sign required).' },
        ],
        answer: '\\[ PA = P_{\\text{atm}}A + Mg \\;\\Longrightarrow\\; P = P_{\\text{atm}} + \\frac{Mg}{A} \\] \\[ W = -P\\Delta V = -nR\\Delta T = -nR(1.5T_1 - T_1) = -0.5\\,nRT_1 \\]' },
      { label: '(c)', points: 3,
        q: 'Sketch on paper a pressure-versus-volume graph of processes 1→2 and 2→3. Label states 1, 2, and 3, mark the values of volume and pressure in terms of \\(V_1\\) and \\(P_1\\), and draw arrows showing direction. Also sketch, as a dashed line, the isotherm for \\(T_1\\).',
        rubric: [
          { pts: 1, text: 'Process 1→2: horizontal line to the right from \\(V_1\\) to \\(1.5V_1\\).' },
          { pts: 1, text: 'Process 2→3: vertical line downward at \\(1.5V_1\\).' },
          { pts: 1, text: 'State 3 lies on the \\(T_1\\) isotherm (a curve through state 1 with \\(P \\propto 1/V\\)), at \\(P_3 = \\tfrac23 P_1\\).' },
        ],
        answer: `<p>Constant pressure and \\(V \\propto T\\) give \\(V_2 = 1.5V_1\\). At fixed volume \\(P \\propto T\\), so cooling from \\(1.5T_1\\) to \\(T_1\\) gives \\(P_3 = P_1/1.5 = \\tfrac23 P_1\\), which is on the same isotherm as state 1.</p>${pvSketch}` },
      { label: '(d)', points: 3,
        q: 'Explain how your free-body diagram, your equations in (b), and your PV graph are consistent with one another for both processes.',
        rubric: [
          { pts: 1, text: 'Process 1→2: none of the downward forces on the piston change and the net force is zero, so the gas force and hence the pressure stay constant, which is why the PV line is horizontal.' },
          { pts: 1, text: 'Process 2→3: the clamp can exert a force on the piston, so the gas pressure is no longer fixed by the force balance; the volume is fixed, which is why the line is vertical and the pressure can fall.' },
          { pts: 1, text: 'The area under the horizontal segment, \\(P(0.5V_1) = 0.5nRT_1\\), equals the magnitude of \\(W\\) from (b); the vertical segment has no area under it, so \\(W = 0\\) in process 2→3.' },
        ],
        answer: `<p><b>1→2:</b> the weight and the atmospheric force are constant and the piston is in equilibrium, so the gas force \\(PA\\) must stay constant. Constant pressure is a horizontal line on the PV graph, and it is the pressure in (b)(i).</p>
<p><b>2→3:</b> once clamped, the clamp supplies whatever extra force is needed, so the gas pressure can drop while the volume stays put: a vertical line.</p>
<p><b>Work:</b> the area under 1→2 is \\(P\\Delta V = nR\\Delta T = 0.5nRT_1\\), matching \\(|W|\\) from (b)(ii) (the gas expands, so \\(W\\) on the gas is negative). No volume change in 2→3 means no area and no work, so all the internal energy lost then leaves as heat.</p>` },
    ],
  });

  // =====================================================================
  // LAB: constant-volume gas thermometer, find absolute zero
  // =====================================================================
  const labT = [0, 20, 40, 60, 80], labP = [100.2, 107.1, 114.9, 121.8, 129.5];
  const labGraph = plot({ x: [-300, 100], y: [0, 140], xt: [-300, -200, -100, 0, 100], yt: [0, 40, 80, 120], xl: 'T (°C)', yl: 'P (kPa)' }, (X, Y) =>
    poly([[X(-273), Y(0)], [X(0), Y(100.04)]], 'var(--accent)', 1.5, true) + poly([[X(0), Y(100.04)], [X(95), Y(100.04 + 0.3665 * 95)]], 'var(--accent)', 2) +
    labT.map((t, i) => `<circle cx="${X(t)}" cy="${Y(labP[i])}" r="3.5" style="fill:var(--text)"/>`).join('') +
    `<circle cx="${X(-273)}" cy="${Y(0)}" r="4" style="fill:var(--warn)"/>` + lbl(X(-273) - 10, Y(0) - 40, '≈ −273 °C', { size: 11, c: 'var(--warn)', a: 'start' }));

  FRQ.push({
    id: 'frq-u4-lab-1', unit: 4, type: 'LAB', title: 'Finding absolute zero with a sealed flask',
    stem: `A student wants to determine the value of absolute zero in degrees Celsius. The student has a rigid, sealed metal flask of air connected by a short tube to a pressure gauge, a large container of water, ice, a hot plate, a thermometer, and a stirring rod.`,
    parts: [
      { label: '(a)', points: 3,
        q: 'Describe an experimental procedure the student could use to collect data to determine absolute zero. Include what is measured and with what equipment, what is varied and what is kept constant, and one way to reduce experimental error.',
        rubric: [
          { pts: 1, text: 'Places the flask fully under water, waits for thermal equilibrium, and records the water temperature (thermometer) and gas pressure (gauge).' },
          { pts: 1, text: 'Repeats for at least 5 temperatures over a wide range (ice water to near boiling) while the volume and amount of gas stay constant (rigid sealed flask).' },
          { pts: 1, text: 'A valid way to reduce error: stir the water, wait until the gauge reading is steady before recording, keep the tube short or fully submerged, or repeat the run (e.g. while cooling) and average.' },
        ],
        answer: 'Start with ice water. Submerge the whole flask, stir, and wait until the gauge reading stops changing; record the temperature and the pressure. Warm the water with the hot plate in steps of about 20 °C up to about 80 °C, repeating the measurement at each step. The flask is rigid and sealed, so the volume and the amount of gas stay fixed. To reduce error, stir so the water is uniform, wait for steady readings, keep the connecting tube short so nearly all the gas is at the bath temperature, and repeat the run while cooling and average.' },
      { label: '(b)', points: 3,
        q: `The student records the data below.<br>${table(['T (°C)', ...labT], [['P (kPa)', ...labP]])}(i) What should the student plot on each axis so that the graph can be used to find absolute zero? (ii) Plot the data on paper, draw a best-fit line, and calculate its slope.`,
        rubric: [
          { pts: 1, text: '(i) Pressure on the vertical axis versus Celsius temperature on the horizontal axis, with the horizontal axis extending to about −300 °C so the line can be extended to \\(P = 0\\).' },
          { pts: 1, text: '(ii) Points plotted correctly and a single straight best-fit line drawn (not dot to dot).' },
          { pts: 1, text: '(ii) Slope from two points on the line between 0.35 and 0.38 kPa/°C, with units.' },
        ],
        answer: `<p>At constant volume \\(P = \\dfrac{nR}{V}T_K\\), so pressure is linear in temperature and reaches zero at absolute zero. Plot \\(P\\) against \\(T\\) in °C and extend the line.</p>${labGraph}<p>Slope \\(\\approx \\dfrac{129.3 - 100.0}{80 - 0} \\approx 0.37\\ \\text{kPa/°C}\\) (least squares: 0.367 kPa/°C, intercept 100.0 kPa).</p>` },
      { label: '(c)', points: 2,
        q: 'Use your graph or your best-fit line to determine an experimental value for absolute zero in °C.',
        rubric: [
          { pts: 1, text: 'Finds the temperature where the line reaches \\(P = 0\\), by extrapolating or with \\(T_0 = -(\\text{intercept})/(\\text{slope})\\).' },
          { pts: 1, text: 'Value between −260 °C and −285 °C, consistent with the student’s slope.' },
        ],
        answer: '\\[ 0 = 100.0\\ \\text{kPa} + (0.367\\ \\text{kPa/°C})\\,T_0 \\;\\Longrightarrow\\; T_0 \\approx -273\\ \\text{°C} \\]' },
      { label: '(d)', points: 2,
        q: 'In a second run the flask has a slow leak, so a small amount of gas escapes throughout the run. The student again starts at 0 °C and warms the water in steps to 80 °C. Would the value of absolute zero found from this run be higher (less negative), lower (more negative), or the same as the value in (c)? Justify your answer.',
        rubric: [
          { pts: 1, text: 'Lower (more negative).' },
          { pts: 1, text: 'Justification: gas has been lost by the time the higher temperatures are measured, so those pressures are too low; the 0 °C point is about the same, so the line is less steep, and a shallower line through the same starting point reaches \\(P = 0\\) farther to the left.' },
        ],
        answer: 'Lower (more negative). The first reading at 0 °C is nearly unaffected, but by the time the hot readings are taken some gas has escaped, so \\(n\\) is smaller and those pressures are too low. The best-fit line is therefore less steep. Since \\(T_0 = -(\\text{intercept})/(\\text{slope})\\) with about the same intercept, a smaller slope puts \\(T_0\\) farther below zero, e.g. −300 °C instead of −273 °C.' },
    ],
  });

  // =====================================================================
  // QQT: conduction through two slabs in series
  // =====================================================================
  const slabFig = svg(380, 180,
    rect(110, 30, 80, 120, 'fill:var(--warn);opacity:0.35;stroke:var(--text);stroke-width:1.5') + rect(190, 30, 80, 120, 'fill:var(--accent);opacity:0.35;stroke:var(--text);stroke-width:1.5') +
    lbl(150, 86, 'slab 1', { size: 12 }) + lbl(150, 104, 'k', { size: 13 }) + lbl(230, 86, 'slab 2', { size: 12 }) + lbl(230, 104, '3k', { size: 13 }) +
    lbl(60, 94, sub('T', 'H', { size: 10 }), { size: 15, c: 'var(--pos)' }) + lbl(320, 94, sub('T', 'C', { size: 10 }), { size: 15, c: 'var(--neg)' }) +
    line(110, 162, 190, 162, { c: M, w: 1 }) + line(190, 162, 270, 162, { c: M, w: 1 }) + lbl(150, 176, 'L', { size: 12 }) + lbl(230, 176, 'L', { size: 12 }) +
    lbl(190, 22, 'interface', { size: 11, c: M }));
  const profile = plot({ x: [0, 2], y: [0, 1.1], xt: [0, 1, 2], yt: [0, 0.25, 1], xl: 'position through the wall', yl: 'temperature',
    fx: (x) => (x === 0 ? '0' : x === 1 ? 'L' : '2L'), fy: (t) => (t === 0 ? sub('T', 'C') : t === 1 ? sub('T', 'H') : '') }, (X, Y) =>
    poly([[X(0), Y(1)], [X(1), Y(0.25)], [X(2), Y(0)]]) + line(X(1), Y(0), X(1), Y(1.1), { c: M, w: 1, dash: 1 }) +
    lbl(X(1) + 8, Y(0.25) - 8, sub('T', 'j') + ' = (T' + '<tspan font-size="9" dy="3">H</tspan><tspan dy="-3"> + 3T</tspan><tspan font-size="9" dy="3">C</tspan><tspan dy="-3">)/4</tspan>', { size: 11, a: 'start' }) + lbl(X(0.5), Y(0.75) - 4, 'steep: ¾ of drop', { size: 10, c: M, a: 'start' }));

  FRQ.push({
    id: 'frq-u4-qqt-1', unit: 4, type: 'QQT', title: 'Heat through a two-layer wall',
    stem: `Two slabs with the same cross-sectional area \\(A\\) and the same thickness \\(L\\) are pressed together to form a wall. Slab 1 has thermal conductivity \\(k\\) and slab 2 has thermal conductivity \\(3k\\). The outer face of slab 1 is held at temperature \\(T_H\\) and the outer face of slab 2 at \\(T_C\\), where \\(T_C < T_H\\). After a long time, the temperature at every point in the wall stops changing. Heat flows only through the slabs.`,
    fig: slabFig,
    parts: [
      { label: '(a)', points: 3,
        q: 'Without using equations, explain whether the temperature of the interface between the slabs is closer to \\(T_H\\), closer to \\(T_C\\), or exactly halfway between them.',
        rubric: [
          { pts: 1, text: 'States that once temperatures stop changing, the rate of heat flow through slab 1 equals the rate through slab 2 (energy cannot build up at the interface, or its temperature would change).' },
          { pts: 1, text: 'States that the better conductor (slab 2) can carry the same rate with a smaller temperature difference across it.' },
          { pts: 1, text: 'Concludes the larger temperature drop is across slab 1, so the interface is closer to \\(T_C\\). Do not award this point without the reasoning above.' },
        ],
        answer: 'Once nothing is changing, the interface is not gaining or losing energy, so heat must leave it through slab 2 as fast as it arrives through slab 1: the two slabs carry the same rate. Slab 2 conducts three times as well, so it needs only a small temperature difference to pass that rate, while the poorer conductor, slab 1, needs a large one. Most of the total drop from \\(T_H\\) to \\(T_C\\) therefore happens across slab 1, and the interface temperature is closer to \\(T_C\\).' },
      { label: '(b)', points: 3,
        q: 'Derive expressions for the interface temperature \\(T_j\\) and for the rate of heat flow \\(Q/\\Delta t\\) through the wall, in terms of \\(T_H\\), \\(T_C\\), \\(k\\), \\(A\\), and \\(L\\).',
        rubric: [
          { pts: 1, text: 'Sets the two rates equal: \\(\\dfrac{kA(T_H - T_j)}{L} = \\dfrac{3kA(T_j - T_C)}{L}\\).' },
          { pts: 1, text: '\\(T_j = \\dfrac{T_H + 3T_C}{4}\\).' },
          { pts: 1, text: '\\(\\dfrac{Q}{\\Delta t} = \\dfrac{3kA(T_H - T_C)}{4L}\\).' },
        ],
        answer: '\\[ \\frac{kA(T_H - T_j)}{L} = \\frac{3kA(T_j - T_C)}{L} \\;\\Longrightarrow\\; T_H - T_j = 3T_j - 3T_C \\;\\Longrightarrow\\; T_j = \\frac{T_H + 3T_C}{4} \\] \\[ \\frac{Q}{\\Delta t} = \\frac{kA}{L}\\left(T_H - \\frac{T_H + 3T_C}{4}\\right) = \\frac{3kA(T_H - T_C)}{4L} \\]' },
      { label: '(c)', points: 2,
        q: 'Explain how your expression for \\(T_j\\) is consistent with your reasoning in (a).',
        rubric: [
          { pts: 1, text: 'Shows that \\(T_j - T_C = \\tfrac14(T_H - T_C)\\) and \\(T_H - T_j = \\tfrac34(T_H - T_C)\\): three quarters of the drop is across slab 1, so \\(T_j\\) is closer to \\(T_C\\), as argued in (a).' },
          { pts: 1, text: 'Links the 3:1 split to the conductivities: the drops are in the inverse ratio of the conductivities, as required for equal rates (or notes the weighting 3 on \\(T_C\\) comes from slab 2’s conductivity, and equal conductivities would give the midpoint).' },
        ],
        answer: `From the expression, \\(T_H - T_j = \\tfrac34(T_H - T_C)\\) and \\(T_j - T_C = \\tfrac14(T_H - T_C)\\). Three quarters of the drop is across the poor conductor, exactly the 3 : 1 inverse of the conductivities needed for equal rates. So \\(T_j\\) sits a quarter of the way up from \\(T_C\\), closer to \\(T_C\\) as argued. If the slabs were identical the same method would give the midpoint.${profile}` },
      { label: '(d)', points: 2,
        q: 'Slab 2 is replaced by a slab of the same material (conductivity \\(3k\\)) but with thickness \\(2L\\). The outer faces are held at the same \\(T_H\\) and \\(T_C\\). Will the new interface temperature be higher, lower, or the same as before? Justify your answer.',
        rubric: [
          { pts: 1, text: 'Higher.' },
          { pts: 1, text: 'Justification: the thicker slab 2 conducts only half as well (its \\(kA/L\\) is halved), so it needs a larger share of the temperature drop to carry the same rate as slab 1; the interface moves toward \\(T_H\\). (Quantitatively \\(T_j = (T_H + 1.5T_C)/2.5\\), so slab 2 now takes 40% of the drop instead of 25%.)' },
        ],
        answer: 'Higher. Doubling the thickness halves how well slab 2 conducts, from \\(3kA/L\\) to \\(1.5kA/L\\). It is still the better conductor, but less so, so it needs a larger share of the temperature difference to carry the same rate as slab 1: \\(kA(T_H - T_j)/L = 1.5kA(T_j - T_C)/L\\) gives \\(T_j = (T_H + 1.5T_C)/2.5\\). Slab 2 now has 40% of the drop instead of 25%, so \\(T_j\\) is higher.' },
    ],
  });

  // =====================================================================
  // MR 2 (mixed with Unit 2 circuits): an electric heater in a rigid container
  // =====================================================================
  const heaterFig = svg(420, 210,
    // battery on the left
    line(40, 40, 40, 92) + line(28, 92, 52, 92, { w: 3 }) + line(33, 102, 47, 102, { w: 3 }) + line(40, 102, 40, 175) + lbl(20, 100, 'ε', { size: 14, a: 'end' }) +
    line(40, 40, 120, 40) + resH(120, 200, 40) + lbl(160, 26, sub('R', '2') + ' (outside)', { size: 11 }) + line(200, 40, 280, 40) + line(280, 40, 280, 85) +
    line(40, 175, 340, 175) +
    rect(240, 70, 160, 90, 'fill:var(--accent);opacity:0.14;stroke:var(--text);stroke-width:2.5') +
    resH(280, 340, 110) + line(280, 85, 280, 110) + line(340, 110, 340, 175) + lbl(310, 96, sub('R', '1'), { size: 12 }) +
    lbl(290, 148, 'gas: n, T', { size: 11 }) + lbl(320, 200, 'rigid, insulated container', { size: 11, c: M }));

  FRQ.push({
    id: 'frq-u4-mr-2', unit: 4, type: 'MR', title: 'An electric heater inside a sealed gas container',
    stem: `A rigid, thermally insulated container holds \\(n = 0.50\\ \\text{mol}\\) of monatomic ideal gas, initially at \\(T_i = 300\\ \\text{K}\\). A resistor \\(R_1 = 8.0\\ \\Omega\\) inside the container is connected in series with a resistor \\(R_2 = 4.0\\ \\Omega\\) outside the container and an ideal battery of emf \\(\\varepsilon = 12\\ \\text{V}\\). The switch (not shown) is closed for \\(\\Delta t = 60\\ \\text{s}\\) and then opened. All the energy dissipated in \\(R_1\\) goes into the gas; the heat capacities of the container and resistor are negligible.`,
    fig: heaterFig,
    parts: [
      { label: '(a)', points: 3,
        q: 'Derive an expression for the change in temperature \\(\\Delta T\\) of the gas in terms of \\(\\varepsilon\\), \\(R_1\\), \\(R_2\\), \\(\\Delta t\\), \\(n\\), and \\(R\\) (the gas constant).',
        rubric: [
          { pts: 1, text: 'Power dissipated in \\(R_1\\) only: \\(P_1 = I^2R_1\\) with \\(I = \\varepsilon/(R_1 + R_2)\\). Do not award for using \\(\\varepsilon^2/R_1\\) or the total power.' },
          { pts: 1, text: 'Rigid container, so \\(W = 0\\) and \\(\\Delta U = Q = P_1\\Delta t\\), with \\(\\Delta U = \\tfrac32 nR\\Delta T\\).' },
          { pts: 1, text: '\\(\\Delta T = \\dfrac{2\\varepsilon^2R_1\\Delta t}{3nR(R_1 + R_2)^2}\\).' },
        ],
        answer: '\\[ I = \\frac{\\varepsilon}{R_1 + R_2}, \\qquad Q = I^2R_1\\,\\Delta t = \\frac{\\varepsilon^2R_1\\,\\Delta t}{(R_1 + R_2)^2} \\] \\[ W = 0 \\Rightarrow \\tfrac32 nR\\,\\Delta T = Q \\;\\Longrightarrow\\; \\Delta T = \\frac{2\\varepsilon^2R_1\\,\\Delta t}{3nR(R_1 + R_2)^2} \\]' },
      { label: '(b)', points: 2,
        q: 'Calculate the energy delivered to the gas and the final temperature of the gas.',
        rubric: [
          { pts: 1, text: '\\(I = 1.0\\ \\text{A}\\), \\(P_1 = 8.0\\ \\text{W}\\), \\(Q = 480\\ \\text{J}\\).' },
          { pts: 1, text: '\\(\\Delta T \\approx 77\\ \\text{K}\\), so \\(T_f \\approx 377\\ \\text{K}\\), with units (or consistent with an incorrect \\(Q\\)).' },
        ],
        answer: '\\(I = 12/12 = 1.0\\ \\text{A}\\), \\(P_1 = (1.0)^2(8.0) = 8.0\\ \\text{W}\\), \\(Q = 8.0 \\times 60 = 480\\ \\text{J}\\). \\[ \\Delta T = \\frac{480}{\\tfrac32(0.50)(8.31)} \\approx 77\\ \\text{K}, \\qquad T_f \\approx 377\\ \\text{K} \\]' },
      { label: '(c)', points: 3,
        q: 'Calculate the ratio of the final to the initial average translational kinetic energy of a gas molecule, and the ratio of the final to the initial rms speed. Then explain, in terms of molecular motion, why the pressure of the gas increased.',
        rubric: [
          { pts: 1, text: '\\(\\bar K_f/\\bar K_i = T_f/T_i \\approx 1.26\\) (since \\(\\bar K = \\tfrac32 k_BT\\)).' },
          { pts: 1, text: '\\(v_{\\text{rms},f}/v_{\\text{rms},i} = \\sqrt{T_f/T_i} \\approx 1.12\\).' },
          { pts: 1, text: 'Explanation mentions both: faster molecules hit the walls more often, and each collision transfers more momentum (larger force per hit), while the volume and number of molecules are unchanged.' },
        ],
        answer: '\\(\\bar K = \\tfrac32k_BT\\), so \\(\\bar K_f/\\bar K_i = 377/300 \\approx 1.26\\). \\(v_{\\text{rms}} \\propto \\sqrt T\\), so the speed ratio is \\(\\sqrt{1.26} \\approx 1.12\\). With the same number of molecules in the same volume, faster molecules strike the walls more often and each strike reverses a larger momentum, so the average force on the walls, and the pressure, goes up (by the factor 1.26).' },
      { label: '(d)', points: 2,
        q: 'The hot container is then put in contact with a large block of ice. A student claims: “Energy could flow from the ice into the gas, warming the gas further, because that would not violate conservation of energy as long as the ice loses exactly as much energy as the gas gains.” Is the student correct? Justify your answer.',
        rubric: [
          { pts: 1, text: 'Incorrect.' },
          { pts: 1, text: 'Justification cites the second law of thermodynamics: net heat flows spontaneously only from the hotter object to the colder object (here gas to ice), even though the reverse would conserve energy. Do not award for an answer based only on the first law.' },
        ],
        answer: 'Incorrect. Such a flow would conserve energy, so the first law allows it, but the second law does not: heat flows spontaneously only from a hotter object to a colder one. The gas (377 K) is hotter than the ice (273 K), so net energy flows from the gas to the ice until they reach the same temperature.' },
    ],
  });
})();
