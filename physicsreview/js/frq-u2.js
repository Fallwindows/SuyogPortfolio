// FRQ practice · Unit 2: Circuits. Data only; the page engine is frq-engine.js.
(function () {
  'use strict';
  const FRQ = window.PR_FRQ || (window.PR_FRQ = []);
  const { num, svg, lbl, chg, line, arr, dot } = window.PRTest; // SVG helpers, see learn-test-kit.js

  // ---------- local circuit and graph helpers ----------
  const W = (x1, y1, x2, y2) => line(x1, y1, x2, y2);
  const sub = (a, b) => `${a}<tspan baseline-shift="sub" font-size="9">${b}</tspan>`;
  const pts = (P) => P.map((p) => p.map((v) => v.toFixed(1)).join(',')).join(' ');
  const pl = (P, c = 'var(--text)', w = 2) => `<polyline points="${pts(P)}" style="fill:none;stroke:${c};stroke-width:${w};stroke-linejoin:round"/>`;
  // Zigzag resistor from (x1,y1) to (x2,y2).
  function res(x1, y1, x2, y2) {
    const L = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / L, uy = (y2 - y1) / L, nx = -uy, ny = ux, P = [[x1, y1]];
    for (let i = 0; i < 6; i++) { const t = (i + 0.5) / 6 * L, s = i % 2 ? -7 : 7; P.push([x1 + ux * t + nx * s, y1 + uy * t + ny * s]); }
    P.push([x2, y2]);
    return pl(P);
  }
  // Battery in a vertical wire at (x, y), + (long plate) on top. Leads end at y−4 and y+4.
  const battV = (x, y) => line(x - 16, y - 4, x + 16, y - 4) + line(x - 8, y + 4, x + 8, y + 4, { w: 4 }) + lbl(x + 20, y - 6, '+', { a: 'start', size: 12 });
  // Capacitor in a vertical wire at (x, y): plates at y−5 and y+5.
  const capV = (x, y) => line(x - 16, y - 5, x + 16, y - 5, { w: 3 }) + line(x - 16, y + 5, x + 16, y + 5, { w: 3 });
  // Meter (A or V) centered at (x, y), r = 11.
  const meter = (x, y, s) => `<circle cx="${x}" cy="${y}" r="11" style="fill:var(--surface-2);stroke:var(--text);stroke-width:2"/>` + lbl(x, y + 5, s, { size: 13, w: 700 });
  // Bulb centered at (x, y), r = 12.
  const bulb = (x, y) => `<circle cx="${x}" cy="${y}" r="12" style="fill:var(--surface-2);stroke:var(--warn);stroke-width:2"/>` +
    line(x - 8, y - 8, x + 8, y + 8, { c: 'var(--warn)' }) + line(x - 8, y + 8, x + 8, y - 8, { c: 'var(--warn)' });
  const node = (x, y) => `<circle cx="${x}" cy="${y}" r="3.5" style="fill:var(--text)"/>`;
  function axes(x0, y0, w, h, xl, yl) {
    return arr(x0, y0, x0 + w, y0) + arr(x0, y0, x0, y0 - h) +
      lbl(x0 + w - 4, y0 - 8, xl, { a: 'end', size: 12 }) + lbl(x0 - 6, y0 - h + 4, yl, { a: 'end', size: 12 });
  }

  // =====================================================================
  // MR 1 · Two batteries, three branches (Kirchhoff)
  // =====================================================================
  const kFig = svg(420, 230,
    W(60, 30, 360, 30) + W(60, 200, 360, 200) + node(210, 30) + node(210, 200) +
    // left branch: ε1 then R1
    W(60, 30, 60, 66) + battV(60, 70) + W(60, 74, 60, 110) + res(60, 110, 60, 170) + W(60, 170, 60, 200) +
    lbl(84, 82, `${sub('ε', '1')} = 12 V`, { a: 'start', size: 12 }) + lbl(76, 145, `${sub('R', '1')} = 2.0 Ω`, { a: 'start', size: 12 }) +
    // middle: R3
    W(210, 30, 210, 85) + res(210, 85, 210, 145) + W(210, 145, 210, 200) + lbl(226, 120, `${sub('R', '3')} = 4.0 Ω`, { a: 'start', size: 12 }) +
    // right branch: ε2 then R2
    W(360, 30, 360, 66) + battV(360, 70) + W(360, 74, 360, 110) + res(360, 110, 360, 170) + W(360, 170, 360, 200) +
    lbl(338, 82, `${sub('ε', '2')} = 6.0 V`, { a: 'end', size: 12 }) + lbl(344, 145, `${sub('R', '2')} = 2.0 Ω`, { a: 'end', size: 12 }) +
    // assumed current directions
    arr(40, 120, 40, 90, 'var(--accent)') + lbl(36, 110, sub('I', '1'), { a: 'end', size: 12, c: 'var(--accent)' }) +
    arr(196, 160, 196, 190, 'var(--accent)') + lbl(190, 182, sub('I', '3'), { a: 'end', size: 12, c: 'var(--accent)' }) +
    arr(380, 120, 380, 90, 'var(--accent)') + lbl(386, 110, sub('I', '2'), { a: 'start', size: 12, c: 'var(--accent)' }) +
    lbl(210, 20, 'X', { size: 11, w: 500 }) + lbl(210, 222, 'Y', { size: 11, w: 500 }));
  FRQ.push({
    id: 'frq-u2-mr-1', unit: 2, type: 'MR', title: 'Two batteries fighting: Kirchhoff’s rules',
    stem: `In the circuit shown, the batteries are ideal and the currents \\(I_1\\), \\(I_2\\), and \\(I_3\\) are defined with the directions shown by the arrows (a negative answer means the current actually flows opposite the arrow). Points X and Y are the top and bottom junctions.`,
    fig: kFig,
    parts: [
      { label: '(a)', points: 3,
        q: `Write, but do not solve, a set of equations that could be solved for \\(I_1\\), \\(I_2\\), and \\(I_3\\). Use symbols (\\(\\varepsilon_1, \\varepsilon_2, R_1, R_2, R_3\\)), not numbers.`,
        rubric: [
          { pts: 1, text: 'Correct junction equation at X: \\(I_1 + I_2 = I_3\\).' },
          { pts: 1, text: 'Correct loop equation for the left loop: \\(\\varepsilon_1 - I_1R_1 - I_3R_3 = 0\\) (signs consistent with the arrows).' },
          { pts: 1, text: 'A second, independent correct loop equation, e.g. right loop \\(\\varepsilon_2 - I_2R_2 - I_3R_3 = 0\\), or outer loop \\(\\varepsilon_1 - I_1R_1 + I_2R_2 - \\varepsilon_2 = 0\\).' },
        ],
        answer: `\\[ I_1 + I_2 = I_3 \\]
\\[ \\text{left loop: } \\varepsilon_1 - I_1R_1 - I_3R_3 = 0 \\qquad \\text{right loop: } \\varepsilon_2 - I_2R_2 - I_3R_3 = 0 \\]
<p>Going around a loop, the potential rises by \\(\\varepsilon\\) across a battery from − to +, and drops by \\(IR\\) across a resistor when moving in the direction of the current.</p>` },
      { label: '(b)', points: 3,
        q: `Calculate \\(I_1\\), \\(I_2\\), and \\(I_3\\), including signs.`,
        rubric: [
          { pts: 1, text: '\\(I_1 = 2.4\\ \\text{A}\\).' },
          { pts: 1, text: '\\(I_2 = -0.6\\ \\text{A}\\) (or “0.6 A, downward through battery 2”). Do not award for \\(+0.6\\ \\text{A}\\) with no direction stated.' },
          { pts: 1, text: '\\(I_3 = 1.8\\ \\text{A}\\), and the three values satisfy the junction rule.' },
        ],
        answer: `<p>Let the potential of X relative to Y be \\(V_X\\). Then \\(I_1 = (12 - V_X)/2\\), \\(I_2 = (6 - V_X)/2\\), \\(I_3 = V_X/4\\), and the junction rule gives</p>
\\[ \\frac{12 - V_X}{2} + \\frac{6 - V_X}{2} = \\frac{V_X}{4} \\;\\Rightarrow\\; 18 - V_X = \\frac{V_X}{4} \\;\\Rightarrow\\; V_X = 7.2\\ \\text{V} \\]
\\[ I_1 = \\frac{12 - 7.2}{2} = 2.4\\ \\text{A}, \\quad I_2 = \\frac{6 - 7.2}{2} = -0.6\\ \\text{A}, \\quad I_3 = \\frac{7.2}{4} = 1.8\\ \\text{A} \\]
<p>Check: \\(2.4 + (-0.6) = 1.8\\). ✓</p>` },
      { label: '(c)', points: 2,
        q: `A student claims: “Every battery in a circuit supplies energy to the circuit, so battery 2 is supplying energy.” Is the student correct? Justify your answer using your results from part (b).`,
        rubric: [
          { pts: 1, text: 'States the student is incorrect: battery 2 absorbs energy (it is being charged), at a rate of \\(|I_2|\\varepsilon_2 = 3.6\\ \\text{W}\\) if a value is given.' },
          { pts: 1, text: 'Justification: the current in battery 2 is negative, so charge goes through it from its + terminal to its − terminal; charges lose electric potential energy crossing it, so energy is transferred into the battery.' },
        ],
        answer: `<p>No. Because \\(I_2 < 0\\), the current in battery 2 flows downward: in at its + terminal and out at its − terminal. Charge crossing it drops in potential by \\(6\\ \\text{V}\\), so it loses energy to the battery. Battery 2 is being charged, absorbing \\((0.6\\ \\text{A})(6.0\\ \\text{V}) = 3.6\\ \\text{W}\\). Battery 1 delivers \\((2.4)(12) = 28.8\\ \\text{W}\\), which goes to the resistors (\\(11.52 + 0.72 + 12.96 = 25.2\\ \\text{W}\\)) and battery 2 (\\(3.6\\ \\text{W}\\)).</p>` },
      { label: '(d)', points: 2,
        q: `\\(R_3\\) is replaced with a resistor of larger resistance. Does the magnitude of the current in battery 2 increase, decrease, or stay the same? Justify your answer without fully re-solving the circuit.`,
        rubric: [
          { pts: 1, text: 'States the magnitude of the current in battery 2 increases.' },
          { pts: 1, text: 'Justification: with less current able to leave X through the middle branch, the potential of X rises (toward the 9 V it would have with the middle branch removed); since battery 2’s branch has \\(\\varepsilon_2 = 6\\ \\text{V} < V_X\\), a larger \\(V_X - \\varepsilon_2\\) drives more current backward through \\(R_2\\) and battery 2.' },
        ],
        answer: `<p>It increases. A larger \\(R_3\\) lets less current drain from X to Y through the middle, so the potential at X rises. (With the middle branch gone entirely, the two batteries would just be in a loop and \\(V_X = 9\\ \\text{V}\\).) The current backward through battery 2 is \\((V_X - \\varepsilon_2)/R_2\\), which grows as \\(V_X\\) grows. For example, with \\(R_3 = 8\\ \\Omega\\): \\(V_X = 8.0\\ \\text{V}\\) and \\(|I_2| = 1.0\\ \\text{A}\\).</p>` },
    ],
  });

  // =====================================================================
  // TBR 1 · Capacitor charging through a resistor network
  // =====================================================================
  const rcCircuit = svg(440, 200,
    W(40, 40, 79, 40) + meter(90, 40, 'A') + W(101, 40, 140, 40) + node(140, 40) + line(140, 40, 170, 24) + node(172, 40) + lbl(156, 18, 'S', { size: 12 }) +
    W(172, 40, 200, 40) + res(200, 40, 260, 40) + lbl(230, 28, sub('R', '1'), { size: 12 }) + W(260, 40, 420, 40) +
    W(40, 40, 40, 106) + battV(40, 110) + W(40, 114, 40, 180) + lbl(16, 128, 'ε', { size: 14 }) +
    W(40, 180, 420, 180) + node(300, 40) + node(300, 180) + node(370, 40) + node(370, 180) +
    W(300, 40, 300, 80) + res(300, 80, 300, 140) + W(300, 140, 300, 180) + lbl(288, 115, sub('R', '2'), { a: 'end', size: 12 }) +
    W(370, 40, 370, 105) + capV(370, 110) + W(370, 115, 370, 180) + lbl(352, 115, 'C', { a: 'end', size: 12 }) +
    W(420, 40, 420, 99) + meter(420, 110, 'V') + W(420, 121, 420, 180));
  const tauI = (x0, y0, w, yA, yB) => Array.from({ length: 41 }, (_, i) => [x0 + (w * i) / 40, yB + (yA - yB) * Math.exp(-i / 9)]);
  const rcGraphs = svg(440, 190,
    axes(40, 160, 175, 140, 't', 'I') + line(36, 40, 210, 40, { c: 'var(--muted)', dash: true }) + line(36, 100, 210, 100, { c: 'var(--muted)', dash: true }) +
    pl(tauI(40, 160, 165, 40, 100), 'var(--accent)', 2.5) + lbl(34, 44, 'ε/R', { a: 'end', size: 11 }) + lbl(34, 104, 'ε/2R', { a: 'end', size: 11 }) +
    axes(262, 160, 175, 140, 't', sub('V', 'C')) + line(258, 70, 432, 70, { c: 'var(--muted)', dash: true }) +
    pl(tauI(262, 160, 165, 160, 70), 'var(--accent)', 2.5) + lbl(256, 74, 'ε/2', { a: 'end', size: 11 }) + lbl(262, 176, '0', { size: 11 }));
  FRQ.push({
    id: 'frq-u2-tbr-1', unit: 2, type: 'TBR', title: 'Charging a capacitor that shares a branch with a resistor',
    stem: `An ideal battery of emf \\(\\varepsilon\\) is connected in series with an open switch S and a resistor \\(R_1 = R\\). The other end of \\(R_1\\) connects to a resistor \\(R_2 = R\\) and an initially uncharged capacitor of capacitance \\(C\\), which are connected in parallel with each other; the parallel pair connects back to the battery. The switch is closed at time \\(t = 0\\).`,
    parts: [
      { label: '(a)', points: 3,
        q: `Sketch on paper a circuit diagram of this arrangement using standard symbols. Include an ammeter placed to measure the current in the battery and a voltmeter placed to measure the potential difference across the capacitor.`,
        rubric: [
          { pts: 1, text: 'Battery, switch, and \\(R_1\\) in a single series path, leading to \\(R_2\\) and \\(C\\) connected in parallel with each other.' },
          { pts: 1, text: 'Ammeter in series with the battery (in the unbranched part of the circuit).' },
          { pts: 1, text: 'Voltmeter connected in parallel directly across the capacitor (connecting it across \\(R_2\\) is equivalent and earns the point). Do not award if the voltmeter is in series.' },
        ],
        answer: rcCircuit },
      { label: '(b)', points: 3,
        q: `Derive expressions, in terms of \\(\\varepsilon\\), \\(R\\), and \\(C\\), for (i) the current in the battery immediately after the switch is closed, (ii) the current in the battery a long time later, and (iii) the charge on the capacitor a long time later.`,
        rubric: [
          { pts: 1, text: '(i) \\(I_0 = \\varepsilon/R\\), with reasoning that the uncharged capacitor has zero potential difference, so \\(R_2\\) (in parallel with it) has none either and carries no current.' },
          { pts: 1, text: '(ii) \\(I_\\infty = \\varepsilon/(2R)\\), with reasoning that a fully charged capacitor carries no current, so \\(R_1\\) and \\(R_2\\) are in series.' },
          { pts: 1, text: '(iii) \\(Q = C\\varepsilon/2\\), using \\(V_C = V_{R_2} = I_\\infty R = \\varepsilon/2\\).' },
        ],
        answer: `<p>(i) At \\(t = 0\\) the capacitor is uncharged, so \\(V_C = 0\\). \\(R_2\\) is in parallel with it, so \\(V_{R_2} = 0\\) and \\(I_{R_2} = 0\\). All of \\(\\varepsilon\\) is across \\(R_1\\): \\(I_0 = \\varepsilon/R\\).</p>
<p>(ii) Long after, the capacitor is full and carries no current, so the circuit is \\(R_1\\) and \\(R_2\\) in series: \\(I_\\infty = \\dfrac{\\varepsilon}{2R}\\).</p>
<p>(iii) \\(V_C = V_{R_2} = \\dfrac{\\varepsilon}{2R}\\cdot R = \\dfrac{\\varepsilon}{2}\\), so \\(Q = \\dfrac{C\\varepsilon}{2}\\).</p>` },
      { label: '(c)', points: 3,
        q: `On separate axes, sketch (i) the current \\(I\\) in the battery and (ii) the potential difference \\(V_C\\) across the capacitor, each as a function of time \\(t\\) after the switch is closed. Label the starting and long-time values.`,
        rubric: [
          { pts: 1, text: 'Current graph starts at \\(\\varepsilon/R\\) and decreases, with decreasing steepness (concave up).' },
          { pts: 1, text: 'Current graph levels off at a nonzero value labeled \\(\\varepsilon/(2R)\\). Do not award if it goes to zero.' },
          { pts: 1, text: '\\(V_C\\) graph starts at 0, increases with decreasing steepness, and levels off at \\(\\varepsilon/2\\).' },
        ],
        answer: rcGraphs },
      { label: '(d)', points: 3,
        q: `Write the loop equation for the loop containing the battery, \\(R_1\\), and the capacitor. Use it to explain why the shapes of your two graphs in part (c) are consistent with each other, at \\(t = 0\\), at long times, and in between.`,
        rubric: [
          { pts: 1, text: 'Correct loop equation \\(\\varepsilon - IR - V_C = 0\\) (i.e. \\(I = (\\varepsilon - V_C)/R\\)).' },
          { pts: 1, text: 'Checks both endpoints against the graphs: \\(V_C = 0 \\Rightarrow I = \\varepsilon/R\\), and \\(V_C = \\varepsilon/2 \\Rightarrow I = \\varepsilon/(2R)\\).' },
          { pts: 1, text: 'Explains the in-between behavior: as \\(V_C\\) increases, \\(I\\) must decrease by \\(1/R\\) times the same amount, so the current graph is an upside-down, scaled copy of the \\(V_C\\) graph (both change quickly at first and then level off at the same time).' },
        ],
        answer: `\\[ \\varepsilon - IR - V_C = 0 \\;\\Rightarrow\\; I = \\frac{\\varepsilon - V_C}{R} \\]
<p>At \\(t = 0\\), \\(V_C = 0\\), so \\(I = \\varepsilon/R\\): the start of both graphs agrees. At long times \\(V_C = \\varepsilon/2\\), so \\(I = \\varepsilon/(2R)\\): both graphs level off at the labeled values. In between, every rise in \\(V_C\\) lowers \\(I\\) by that rise divided by \\(R\\), so the current graph is the \\(V_C\\) graph flipped upside down and scaled. They change fastest at the start and flatten together, at the same times.</p>` },
    ],
  });

  // =====================================================================
  // LAB 1 · emf and internal resistance of a battery
  // =====================================================================
  const LI = [2.14, 1.26, 0.88, 0.68, 0.56], LV = [4.30, 4.98, 5.30, 5.44, 5.56];
  const labCircuit = svg(420, 180,
    `<rect x="26" y="44" width="78" height="114" rx="6" style="fill:none;stroke:var(--muted);stroke-width:1.5;stroke-dasharray:5 4"/>` + lbl(65, 172, 'battery', { size: 11, w: 500, c: 'var(--muted)' }) +
    W(65, 30, 380, 30) + W(65, 30, 65, 66) + battV(65, 70) + W(65, 74, 65, 100) + res(65, 100, 65, 140) + W(65, 140, 65, 160) + W(65, 160, 380, 160) +
    lbl(42, 76, 'ε', { size: 13 }) + lbl(46, 124, 'r', { size: 13 }) +
    node(160, 30) + node(160, 160) + W(160, 30, 160, 84) + meter(160, 95, 'V') + W(160, 106, 160, 160) +
    `<rect x="240" y="20" width="24" height="20" style="fill:var(--surface-2)"/>` + meter(252, 30, 'A') +
    W(380, 30, 380, 65) + res(380, 65, 380, 125) + W(380, 125, 380, 160) + arr(362, 118, 400, 72, 'var(--accent)') + lbl(372, 150, 'variable R', { a: 'end', size: 11, w: 500 }));
  const labGraph = (() => {
    const X = (i) => 60 + i * 140, Y = (v) => 170 - (v - 4) * 62;
    let s = axes(60, 170, 370, 150, 'I (A)', 'V (V)');
    [0.5, 1.0, 1.5, 2.0, 2.5].forEach((v) => { s += line(X(v), 167, X(v), 173) + lbl(X(v), 186, v.toFixed(1), { size: 10, w: 500 }); });
    [4.5, 5.0, 5.5, 6.0].forEach((v) => { s += line(57, Y(v), 63, Y(v)) + lbl(54, Y(v) + 4, v.toFixed(1), { a: 'end', size: 10, w: 500 }); });
    s += lbl(54, 174, '4.0', { a: 'end', size: 10, w: 500 });
    s += line(X(0), Y(5.99), X(2.3), Y(5.99 - 0.79 * 2.3), { c: 'var(--accent)' });
    LI.forEach((i, k) => { s += `<circle cx="${X(i)}" cy="${Y(LV[k])}" r="4" style="fill:var(--warn)"/>`; });
    return svg(440, 200, s);
  })();
  FRQ.push({
    id: 'frq-u2-lab-1', unit: 2, type: 'LAB', title: 'Finding a battery’s emf and internal resistance',
    stem: `A student wants to determine the emf \\(\\varepsilon\\) and internal resistance \\(r\\) of a battery. The available equipment is the battery, a variable resistor (rheostat), an ammeter, a voltmeter, a switch, and connecting wires. Both meters may be treated as ideal unless stated otherwise.`,
    parts: [
      { label: '(a)', points: 3,
        q: `Describe a procedure for collecting data that could be used to determine \\(\\varepsilon\\) and \\(r\\). Include where each meter is connected (a sketch of the circuit may help), what is varied, and one step that reduces experimental uncertainty.`,
        rubric: [
          { pts: 1, text: 'Circuit: battery, switch, ammeter, and variable resistor all in series; voltmeter connected directly across the battery’s terminals.' },
          { pts: 1, text: 'Varies the variable resistor to get at least 5 different currents, recording the current \\(I\\) and terminal voltage \\(V\\) for each setting.' },
          { pts: 1, text: 'A valid uncertainty-reducing step, e.g. close the switch only while reading (so the battery doesn’t warm up or run down), repeat readings and average, spread the currents over a wide range.' },
        ],
        answer: labCircuit + `<p>Connect the battery, switch, ammeter, and rheostat in series, and the voltmeter across the battery terminals. Set the rheostat, close the switch, read \\(I\\) and \\(V\\), then open the switch. Repeat for at least five settings spread over a wide range of currents. Closing the switch only briefly keeps the battery from heating or running down, which would change \\(\\varepsilon\\) and \\(r\\) during the experiment.</p>` },
      { label: '(b)', points: 2,
        q: `The student records the data below.
<table class="frq-table"><tr><th>\\(I\\) (A)</th>${LI.map((v) => `<td>${v.toFixed(2)}</td>`).join('')}</tr><tr><th>\\(V\\) (V)</th>${LV.map((v) => `<td>${v.toFixed(2)}</td>`).join('')}</tr></table>
Indicate what should be graphed to produce a straight line from which \\(\\varepsilon\\) and \\(r\\) can be found, and justify your choice. On paper, plot the data and draw a best-fit line.`,
        rubric: [
          { pts: 1, text: 'Graphs \\(V\\) vs. \\(I\\), justified by \\(V = \\varepsilon - Ir\\) (slope \\(-r\\), vertical intercept \\(\\varepsilon\\)).' },
          { pts: 1, text: 'Data plotted correctly on labeled, scaled axes with a single straight best-fit line extended to \\(I = 0\\).' },
        ],
        answer: `<p>Terminal voltage is \\(V = \\varepsilon - Ir\\), which has the form \\(y = b + mx\\) with \\(y = V\\), \\(x = I\\): a straight line with slope \\(-r\\) and vertical intercept \\(\\varepsilon\\). (The vertical axis below starts at 4.0 V.)</p>` + labGraph },
      { label: '(c)', points: 3,
        q: `Using your best-fit line, determine the internal resistance \\(r\\) and the emf \\(\\varepsilon\\) of the battery.`,
        rubric: [
          { pts: 1, text: 'Calculates the slope from two points on the best-fit line, about \\(-0.79\\ \\text{V/A}\\) (accept \\(-0.70\\) to \\(-0.90\\)).' },
          { pts: 1, text: '\\(r\\) = magnitude of the slope, about \\(0.8\\ \\Omega\\), with units.' },
          { pts: 1, text: '\\(\\varepsilon\\) = vertical intercept, about \\(6.0\\ \\text{V}\\) (accept 5.9–6.1 V).' },
        ],
        answer: `<p>Least-squares fit: slope \\(\\approx -0.79\\ \\text{V/A}\\), intercept \\(\\approx 5.99\\ \\text{V}\\). For example, the line passes through about \\((0.50\\ \\text{A},\\ 5.60\\ \\text{V})\\) and \\((2.00\\ \\text{A},\\ 4.41\\ \\text{V})\\):</p>
\\[ \\text{slope} = \\frac{4.41 - 5.60}{2.00 - 0.50} = -0.79\\ \\Omega \\;\\Rightarrow\\; r \\approx 0.79\\ \\Omega, \\qquad \\varepsilon \\approx 6.0\\ \\text{V} \\]` },
      { label: '(d)', points: 2,
        q: `A second student repeats the experiment with an ammeter that has a resistance of \\(0.50\\ \\Omega\\) (not ideal) and connects the voltmeter across the variable resistor only, instead of across the battery. How would this student’s values of \\(r\\) and \\(\\varepsilon\\) compare with the first student’s? Justify your answer.`,
        rubric: [
          { pts: 1, text: 'States the second student’s \\(r\\) is too large, by about \\(0.50\\ \\Omega\\) (measured slope magnitude ≈ 1.3 Ω), because the ammeter’s potential drop is now outside the measured voltage: \\(V = \\varepsilon - I(r + R_A)\\).' },
          { pts: 1, text: 'States the intercept, and so \\(\\varepsilon\\), is unchanged, because at \\(I = 0\\) there is no drop across either \\(r\\) or the ammeter.' },
        ],
        answer: `<p>The voltmeter now reads \\(V = \\varepsilon - I(r + R_A)\\): the battery’s internal resistance and the ammeter act together like one bigger internal resistance. The slope magnitude becomes \\(r + R_A \\approx 1.3\\ \\Omega\\), so this student overestimates \\(r\\) by \\(0.50\\ \\Omega\\). At \\(I = 0\\) both drops vanish, so the intercept is still \\(\\varepsilon \\approx 6.0\\ \\text{V}\\).</p>` },
    ],
  });

  // =====================================================================
  // QQT 1 · Bulb brightness when a branch is opened
  // =====================================================================
  const bulbFig = svg(420, 220,
    W(50, 40, 138, 40) + bulb(150, 40) + lbl(150, 22, 'A', { size: 13 }) + W(162, 40, 360, 40) + node(240, 40) + node(240, 190) +
    W(50, 40, 50, 106) + battV(50, 110) + W(50, 114, 50, 190) + lbl(26, 128, 'ε', { size: 14 }) + W(50, 190, 360, 190) +
    W(240, 40, 240, 103) + bulb(240, 115) + lbl(260, 120, 'B', { a: 'start', size: 13 }) + W(240, 127, 240, 190) +
    W(360, 40, 360, 70) + node(360, 70) + line(360, 70, 360, 100, { c: 'var(--accent)', w: 2.5 }) + node(360, 100) + lbl(350, 90, 'S (closed)', { a: 'end', size: 11, w: 500 }) +
    W(360, 100, 360, 128) + bulb(360, 140) + lbl(380, 145, 'C', { a: 'start', size: 13 }) + W(360, 152, 360, 190));
  FRQ.push({
    id: 'frq-u2-qqt-1', unit: 2, type: 'QQT', title: 'What happens to the bulbs when one branch is opened',
    stem: `Three identical light bulbs A, B, and C are connected to an ideal battery of emf \\(\\varepsilon\\) as shown. Each bulb has constant resistance \\(R\\). Switch S is initially closed. The brightness of a bulb increases with the power it dissipates.`,
    fig: bulbFig,
    parts: [
      { label: '(a)', points: 4,
        q: `Switch S is opened. Without using equations, explain how the brightness of bulb A and the brightness of bulb B change. Your explanation should be a coherent, paragraph-length line of reasoning.`,
        rubric: [
          { pts: 1, text: 'States that opening S removes one of the parallel paths, so the resistance of the B–C section increases and the total resistance of the circuit increases.' },
          { pts: 1, text: 'Concludes that the current from the battery decreases, and since all of it goes through A, bulb A gets dimmer.' },
          { pts: 1, text: 'Argues that the potential difference across A decreases, so the potential difference left for B (the battery’s emf minus A’s share) increases. (Alternative accepted: B now carries the whole battery current, which is more than the half it used to carry.)' },
          { pts: 1, text: 'Concludes that bulb B gets brighter, with no contradictions in the reasoning (e.g. does not say the battery current “is used up” in A).' },
        ],
        answer: `<p>Bulbs B and C are in parallel, so they offer two paths for the current. Opening S removes one path, which makes it harder for current to get through that section: its resistance goes up, and so does the total resistance of the circuit. The battery’s emf has not changed, so less current leaves the battery. All of that current passes through A, so A gets dimmer. Because A now has less current, it takes a smaller share of the battery’s potential difference. The rest of the battery’s potential difference is across B, so B’s share grows. With a larger potential difference across the same bulb, B carries more current and gets brighter. (A and B are now simply in series, so they end up equally bright.)</p>` },
      { label: '(b)', points: 3,
        q: `Derive expressions for the power dissipated by bulb A and by bulb B, both before and after the switch is opened, in terms of \\(\\varepsilon\\) and \\(R\\).`,
        rubric: [
          { pts: 1, text: 'Before: \\(R_{eq} = 3R/2\\), battery current \\(2\\varepsilon/(3R)\\), so \\(P_A = \\dfrac{4\\varepsilon^2}{9R}\\).' },
          { pts: 1, text: 'Before: B carries half the current, \\(\\varepsilon/(3R)\\), so \\(P_B = \\dfrac{\\varepsilon^2}{9R}\\).' },
          { pts: 1, text: 'After: \\(R_{eq} = 2R\\), current \\(\\varepsilon/(2R)\\), so \\(P_A = P_B = \\dfrac{\\varepsilon^2}{4R}\\).' },
        ],
        answer: `<p>Before: \\(R_{eq} = R + \\dfrac{R}{2} = \\dfrac{3R}{2}\\), so \\(I = \\dfrac{2\\varepsilon}{3R}\\), and B and C split it equally.</p>
\\[ P_A = I^2R = \\frac{4\\varepsilon^2}{9R}, \\qquad P_B = \\left(\\frac{I}{2}\\right)^2R = \\frac{\\varepsilon^2}{9R} \\]
<p>After: A and B in series, \\(I = \\dfrac{\\varepsilon}{2R}\\).</p>
\\[ P_A = P_B = \\frac{\\varepsilon^2}{4R} \\]` },
      { label: '(c)', points: 2,
        q: `Explain how your expressions from part (b) are consistent with your reasoning in part (a).`,
        rubric: [
          { pts: 1, text: 'Compares A’s power: \\(\\tfrac{4}{9} \\approx 0.44\\) falls to \\(\\tfrac14 = 0.25\\) (in units of \\(\\varepsilon^2/R\\)), matching “A gets dimmer” because the battery current fell from \\(2\\varepsilon/3R\\) to \\(\\varepsilon/2R\\).' },
          { pts: 1, text: 'Compares B’s power: \\(\\tfrac19 \\approx 0.11\\) rises to \\(\\tfrac14 = 0.25\\), matching “B gets brighter” because B’s potential difference rose from \\(\\varepsilon/3\\) to \\(\\varepsilon/2\\).' },
        ],
        answer: `<p>In units of \\(\\varepsilon^2/R\\): A goes from \\(0.44\\) to \\(0.25\\) (dimmer), because the total current drops from \\(2\\varepsilon/3R\\) to \\(\\varepsilon/2R\\), as argued from the larger total resistance. B goes from \\(0.11\\) to \\(0.25\\) (brighter), because its potential difference rises from \\(\\varepsilon/3\\) to \\(\\varepsilon/2\\), as argued from A taking a smaller share.</p>` },
      { label: '(d)', points: 1,
        q: `Predict whether the total power delivered by the battery increases, decreases, or stays the same when S is opened, and give the ratio \\(P_{after}/P_{before}\\).`,
        rubric: [
          { pts: 1, text: 'Decreases, with ratio \\(\\tfrac34\\) (\\(P\\) goes from \\(2\\varepsilon^2/(3R)\\) to \\(\\varepsilon^2/(2R)\\); equivalently \\(P = \\varepsilon^2/R_{eq}\\) and \\(R_{eq}\\) rises from \\(1.5R\\) to \\(2R\\)).' },
        ],
        answer: `<p>\\(P = \\varepsilon^2/R_{eq}\\): before \\(\\dfrac{2\\varepsilon^2}{3R}\\), after \\(\\dfrac{\\varepsilon^2}{2R}\\). It decreases, to \\(\\tfrac34\\) of the original.</p>` },
    ],
  });

  // =====================================================================
  // MR 2 · Parallel-plate capacitor in a circuit (circuits + electrostatics)
  // =====================================================================
  const capFig = svg(380, 170,
    W(50, 30, 120, 30) + res(120, 30, 190, 30) + lbl(155, 18, 'R', { size: 12 }) + W(190, 30, 300, 30) +
    W(50, 30, 50, 81) + battV(50, 85) + W(50, 89, 50, 150) + lbl(26, 100, 'ε', { size: 14 }) + W(50, 150, 300, 150) +
    W(300, 30, 300, 78) + `<rect x="262" y="78" width="76" height="5" style="fill:var(--pos)"/><rect x="262" y="99" width="76" height="5" style="fill:var(--neg)"/>` + W(300, 104, 300, 150) +
    line(348, 83, 348, 99, { c: 'var(--muted)' }) + lbl(354, 96, 'd', { a: 'start', size: 12 }) + lbl(300, 70, 'area A', { size: 11, w: 500 }));
  FRQ.push({
    id: 'frq-u2-mr-2', unit: 2, type: 'MR', title: 'Pulling apart a capacitor’s plates',
    stem: `A parallel-plate capacitor with plate area \\(A = 0.020\\ \\text{m}^2\\) and plate separation \\(d = 1.0\\ \\text{mm}\\) (air between the plates) is connected in series with a resistor and an ideal battery of emf \\(\\varepsilon = 12\\ \\text{V}\\), as shown. The circuit has been connected for a long time.`,
    fig: capFig,
    parts: [
      { label: '(a)', points: 3,
        q: `Derive expressions for the charge \\(Q_0\\) on the capacitor and the energy \\(U_0\\) stored in it, in terms of \\(A\\), \\(d\\), \\(\\varepsilon\\), and physical constants. Then calculate \\(Q_0\\).`,
        rubric: [
          { pts: 1, text: 'Uses \\(C = \\varepsilon_0A/d\\) and the fact that, with no current in the resistor, the capacitor’s potential difference equals \\(\\varepsilon\\): \\(Q_0 = \\varepsilon_0A\\varepsilon/d\\).' },
          { pts: 1, text: '\\(U_0 = \\tfrac12 C\\varepsilon^2 = \\dfrac{\\varepsilon_0A\\varepsilon^2}{2d}\\) (or equivalent).' },
          { pts: 1, text: '\\(Q_0 \\approx 2.1\\times10^{-9}\\ \\text{C}\\) with units.' },
        ],
        answer: `<p>After a long time no current flows, so there is no potential difference across \\(R\\) and \\(V_C = \\varepsilon\\).</p>
\\[ C = \\frac{\\varepsilon_0 A}{d}, \\quad Q_0 = C\\varepsilon = \\frac{\\varepsilon_0 A\\varepsilon}{d}, \\quad U_0 = \\tfrac12 C\\varepsilon^2 = \\frac{\\varepsilon_0 A\\varepsilon^2}{2d} \\]
\\[ Q_0 = \\frac{(8.85\\times10^{-12})(0.020)(12)}{1.0\\times10^{-3}} \\approx 2.1\\times10^{-9}\\ \\text{C} \\quad (C = 1.77\\times10^{-10}\\ \\text{F},\\ U_0 \\approx 1.3\\times10^{-8}\\ \\text{J}) \\]` },
      { label: '(b)', points: 2,
        q: `With the battery still connected, the plates are slowly pulled apart to separation \\(2d\\). By what factor does the charge on the capacitor change, and by what factor does the stored energy change? Justify your answer.`,
        rubric: [
          { pts: 1, text: 'States that the potential difference stays \\(\\varepsilon\\) (the battery stays connected) while \\(C\\) halves.' },
          { pts: 1, text: 'Concludes both \\(Q\\) and \\(U\\) are halved (from \\(Q = CV\\), \\(U = \\tfrac12CV^2\\)).' },
        ],
        answer: `<p>The battery fixes \\(V = \\varepsilon\\). Doubling \\(d\\) halves \\(C\\), so \\(Q = C\\varepsilon\\) halves (charge flows back through the resistor into the battery) and \\(U = \\tfrac12C\\varepsilon^2\\) halves.</p>` },
      { label: '(c)', points: 3,
        q: `Instead, starting again from the original situation, the capacitor is first disconnected from the circuit and then its plates are slowly pulled apart to separation \\(2d\\). Determine how the charge, the electric field between the plates, the potential difference, and the stored energy change. Explain where any change in stored energy comes from.`,
        rubric: [
          { pts: 1, text: 'Charge stays \\(Q_0\\) (isolated plates) and the field between the plates stays the same (it depends on charge per area, which is unchanged).' },
          { pts: 1, text: 'Potential difference doubles (\\(V = Ed\\) with \\(d\\) doubled, or \\(V = Q/C\\) with \\(C\\) halved) and stored energy doubles (\\(U = Q^2/2C\\)).' },
          { pts: 1, text: 'Energy comes from the positive work done by whoever pulls the plates apart against their mutual (attractive) electric force.' },
        ],
        answer: `<p>The plates are isolated, so \\(Q = Q_0\\) stays fixed. The field between large plates depends only on the charge per area, \\(E = Q/(\\varepsilon_0A)\\), so \\(E\\) is unchanged. With the same field over twice the distance, \\(V = Ed\\) doubles to \\(24\\ \\text{V}\\). Since \\(C\\) halves, \\(U = Q^2/(2C)\\) doubles to about \\(2.5\\times10^{-8}\\ \\text{J}\\). The plates have opposite charges and attract each other, so pulling them apart takes positive work; that work becomes the extra stored energy.</p>` },
      { label: '(d)', points: 2,
        q: `The capacitor from part (c), now at separation \\(2d\\), is connected across a \\(50\\ \\text{k}\\Omega\\) resistor. Calculate the initial current in the resistor and the total energy dissipated in the resistor as the capacitor discharges.`,
        rubric: [
          { pts: 1, text: 'Initial current \\(I_0 = (24\\ \\text{V})/(50\\,000\\ \\Omega) = 4.8\\times10^{-4}\\ \\text{A}\\), using the doubled potential difference from part (c).' },
          { pts: 1, text: 'Total energy dissipated equals the energy stored in part (c), \\(\\approx 2.5\\times10^{-8}\\ \\text{J}\\) (consistent with their (a) and (c)).' },
        ],
        answer: `\\[ I_0 = \\frac{V}{R} = \\frac{24}{5.0\\times10^{4}} = 4.8\\times10^{-4}\\ \\text{A} \\]
<p>All of the stored energy ends up as thermal energy in the resistor: \\(U = \\tfrac12 (8.85\\times10^{-11})(24)^2 \\approx 2.5\\times10^{-8}\\ \\text{J}\\), twice the original \\(U_0\\).</p>` },
    ],
  });
})();
