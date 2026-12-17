// FRQ practice · Unit 3: Magnetism and electromagnetic induction. Data only; the page engine is frq-engine.js.
(function () {
  'use strict';
  const FRQ = window.PR_FRQ || (window.PR_FRQ = []);
  const { svg, lbl, line, arr, dot } = window.PRTest; // SVG helpers, see physicsreview/js/learn-test-kit.js

  // ---------- local figure helpers ----------
  const M = 'var(--muted)';
  // Into-page (⊗) and out-of-page (⊙) field symbols.
  const xin = (x, y, r = 5, c = M) => line(x - r, y - r, x + r, y + r, { c, w: 1.5 }) + line(x - r, y + r, x + r, y - r, { c, w: 1.5 });
  const dout = (x, y, c = M) => `<circle cx="${x}" cy="${y}" r="6" style="fill:none;stroke:${c};stroke-width:1.5"/><circle cx="${x}" cy="${y}" r="1.8" style="fill:${c}"/>`;
  const grid = (x0, x1, dx, y0, y1, dy, f) => { let s = ''; for (let x = x0; x <= x1 + 0.1; x += dx) for (let y = y0; y <= y1 + 0.1; y += dy) s += f(x, y); return s; };
  const poly = (pts, c = 'var(--accent)', w = 2.5, dash) => `<polyline points="${pts.map((p) => p.join(',')).join(' ')}" style="fill:none;stroke:${c};stroke-width:${w}${dash ? ';stroke-dasharray:5 4' : ''}"/>`;
  const rect = (x, y, w, h, st) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" style="${st}"/>`;
  // Vertical resistor (zigzag) from (x, y1) down to (x, y2).
  function resV(x, y1, y2, c = 'var(--text)') {
    const a = y1 + (y2 - y1) * 0.25, b = y1 + (y2 - y1) * 0.75, n = 6, st = (b - a) / n;
    const pts = [[x, y1], [x, a]];
    for (let i = 1; i < n; i++) pts.push([x + (i % 2 ? 7 : -7), a + i * st]);
    pts.push([x, b], [x, y2]);
    return poly(pts, c, 2);
  }
  // A graph frame. o: { w, h, x: [x0, x1], y: [y0, y1], xt, yt (tick values), xl, yl (axis titles), fmt? }
  // body(X, Y) draws the content with the coordinate maps.
  function plot(o, body) {
    const w = o.w || 400, h = o.h || 230, L = 54, R = 18, T = 18, B = 42;
    const [x0, x1] = o.x, [y0, y1] = o.y;
    const X = (x) => L + (x - x0) / (x1 - x0) * (w - L - R);
    const Y = (y) => h - B - (y - y0) / (y1 - y0) * (h - T - B);
    const ya = y0 <= 0 && y1 >= 0 ? Y(0) : Y(y0);
    const f = o.fmt || ((v) => String(v).replace('-', '−'));
    let s = '';
    (o.yt || []).forEach((t) => { s += line(X(x0), Y(t), X(x1), Y(t), { c: 'var(--muted)', w: 0.5 }) + lbl(X(x0) - 6, Y(t) + 4, f(t), { a: 'end', size: 11, w: 500, c: M }); });
    (o.xt || []).forEach((t) => { s += line(X(t), Y(y0), X(t), Y(y1), { c: 'var(--muted)', w: 0.5 }) + lbl(X(t), h - B + 16, f(t), { size: 11, w: 500, c: M }); });
    s += line(X(x0), Y(y0), X(x0), Y(y1)) + line(X(x0), ya, X(x1), ya);
    s += lbl((L + w - R) / 2, h - 6, o.xl, { size: 12 }) + `<text x="14" y="${(T + h - B) / 2}" text-anchor="middle" font-size="12" font-weight="600" transform="rotate(-90 14 ${(T + h - B) / 2})" style="fill:var(--text);font-family:Inter,system-ui,sans-serif">${o.yl}</text>`;
    return svg(w, h, s + body(X, Y));
  }
  const table = (head, rows) => `<table class="frq-data"><thead><tr>${head.map((c) => `<th>${c}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table>`;

  // =====================================================================
  // MR 1: velocity selector, then circular motion
  // =====================================================================
  const selFig = (withForces) => svg(430, 200,
    rect(40, 34, 190, 7, 'fill:var(--pos)') + rect(40, 149, 190, 7, 'fill:var(--neg)') +
    lbl(135, 26, 'top plate: higher potential', { size: 11, c: M }) + lbl(135, 174, 'bottom plate', { size: 11, c: M }) +
    line(240, 20, 240, 186, { c: M, dash: 1 }) +
    grid(62, 212, 30, 60, 135, 25, (x, y) => (x > 110 && x < 165 && (withForces || Math.abs(y - 110) < 2) ? '' : xin(x, y))) +
    grid(262, 412, 30, 30, 155, 25, (x, y) => xin(x, y)) +
    `<circle cx="20" cy="98" r="8" style="fill:var(--pos)"/>` + lbl(20, 102, '+', { c: '#fff', size: 12, w: 700 }) + arr(30, 98, 56, 98, 'var(--accent)') + lbl(43, 90, 'v', { c: 'var(--accent)' }) +
    line(14, 41, 14, 149, { c: M, w: 1 }) + lbl(8, 70, 'd', { size: 12, c: M }) +
    lbl(330, 186, 'Region 2: B only (into page)', { size: 11, c: M }) +
    (withForces
      ? `<circle cx="130" cy="98" r="8" style="fill:var(--pos)"/>` + arr(130, 106, 130, 140, 'var(--neg)') + lbl(150, 132, 'F<tspan font-size="9" dy="3">E</tspan>', { c: 'var(--neg)' }) + arr(130, 90, 130, 56, 'var(--good)') + lbl(150, 66, 'F<tspan font-size="9" dy="3">B</tspan>', { c: 'var(--good)' })
      : lbl(135, 112, 'Region 1', { size: 11, c: M })));

  FRQ.push({
    id: 'frq-u3-mr-1', unit: 3, type: 'MR', title: 'A velocity selector feeding a magnetic field',
    stem: `Two long parallel plates are a distance \\(d\\) apart with a potential difference \\(\\Delta V\\) between them; the top plate is at the higher potential. In Region 1, between the plates, there is also a uniform magnetic field of magnitude \\(B\\) directed into the page. Region 2, to the right of the plates, has the same magnetic field but no electric field. A proton (charge \\(+e\\), mass \\(m_p\\)) enters Region 1 moving to the right and travels straight through it without being deflected. Gravity is negligible.`,
    fig: selFig(false),
    parts: [
      { label: '(a)(i)', points: 2,
        q: 'Sketch on paper the proton while it is in Region 1 and draw arrows for the electric force and the magnetic force on it. Justify the direction of the magnetic force.',
        rubric: [
          { pts: 1, text: 'Electric force drawn toward the bottom plate and magnetic force drawn toward the top plate, with arrows of equal length.' },
          { pts: 1, text: 'Justification uses the right-hand rule with \\(\\vec v\\) to the right and \\(\\vec B\\) into the page (for a positive charge), <i>or</i> argues that the forces must balance because the path is straight. Do not award for direction with no reason.' },
        ],
        answer: `<p>The field between the plates points from high to low potential (down), so the electric force on the positive proton is down. Right-hand rule: fingers along \\(\\vec v\\) (right), curl into the page, thumb points up. The two forces are equal and opposite because the proton is not deflected.</p>${selFig(true)}` },
      { label: '(a)(ii)', points: 2,
        q: 'Derive an expression for the speed \\(v\\) of the proton in terms of \\(\\Delta V\\), \\(d\\), \\(B\\), and fundamental constants, as appropriate.',
        rubric: [
          { pts: 1, text: 'Sets the forces equal: \\(eE = evB\\), with \\(E = \\Delta V/d\\).' },
          { pts: 1, text: 'Correct answer \\(v = \\dfrac{\\Delta V}{Bd}\\).' },
        ],
        answer: '\\[ eE = evB, \\quad E = \\frac{\\Delta V}{d} \\;\\Longrightarrow\\; v = \\frac{E}{B} = \\frac{\\Delta V}{Bd} \\]' },
      { label: '(b)', points: 3,
        q: 'In Region 2 the proton moves in a circular arc. Derive an expression for the radius \\(r\\) of the arc in terms of \\(\\Delta V\\), \\(d\\), \\(B\\), \\(m_p\\), and \\(e\\). Then calculate \\(r\\) for \\(\\Delta V = 500\\ \\text{V}\\), \\(d = 1.0\\ \\text{cm}\\), and \\(B = 0.25\\ \\text{T}\\), and state whether the proton curves toward the top or the bottom of the page.',
        rubric: [
          { pts: 1, text: 'Uses the magnetic force as the centripetal force, \\(evB = m_p v^2/r\\), and substitutes the speed from (a)(ii): \\(r = \\dfrac{m_p \\Delta V}{e B^2 d}\\).' },
          { pts: 1, text: '\\(r \\approx 8.4\\times10^{-3}\\ \\text{m}\\) (8.4 mm), with units. Award if the value is consistent with an incorrect speed from (a)(ii).' },
          { pts: 1, text: 'States that the proton curves toward the top of the page (counterclockwise), because the magnetic force at entry points up.' },
        ],
        answer: `<p>\\[ evB = \\frac{m_p v^2}{r} \\;\\Longrightarrow\\; r = \\frac{m_p v}{eB} = \\frac{m_p\\,\\Delta V}{e B^2 d} \\]</p>
<p>\\(v = \\dfrac{500}{(0.25)(0.010)} = 2.0\\times10^5\\ \\text{m/s}\\), so \\(r = \\dfrac{(1.67\\times10^{-27})(2.0\\times10^5)}{(1.6\\times10^{-19})(0.25)} \\approx 8.4\\times10^{-3}\\ \\text{m}\\).</p>
<p>With no electric force in Region 2, only the upward magnetic force acts at entry, so the proton curves toward the top of the page (counterclockwise).</p>` },
      { label: '(c)', points: 3,
        q: 'An alpha particle (charge \\(+2e\\), mass \\(4m_p\\)) enters Region 1 with the same speed as the proton. A student claims: “The alpha particle will also go straight through Region 1. In Region 2 it will move on a circle with the same radius as the proton, because its larger charge and larger mass cancel out.” Evaluate each part of the student’s claim.',
        rubric: [
          { pts: 1, text: 'States that the student is correct about Region 1, and justifies it: both \\(qE\\) and \\(qvB\\) are proportional to \\(q\\), so the balance condition \\(v = E/B\\) does not depend on charge or mass.' },
          { pts: 1, text: 'States that the student is incorrect about Region 2, because \\(r = mv/(qB)\\) depends on the ratio \\(m/q\\), which is twice as large for the alpha particle.' },
          { pts: 1, text: 'Gives \\(r_\\alpha = 2r_p\\) (about 1.7 cm).' },
        ],
        answer: `<p><b>Region 1, correct.</b> The electric force \\(qE\\) and the magnetic force \\(qvB\\) both double when the charge doubles, so they still balance at \\(v = E/B\\). The selector picks a speed, not a charge or mass.</p>
<p><b>Region 2, incorrect.</b> \\(r = \\dfrac{mv}{qB}\\). The mass goes up by 4 and the charge by only 2, so \\(m/q\\) doubles and \\(r_\\alpha = 2r_p \\approx 1.7\\ \\text{cm}\\). The two do not cancel.</p>` },
    ],
  });

  // =====================================================================
  // TBR: Faraday's law from a B(t) graph
  // =====================================================================
  const bGraph = plot({ x: [0, 6], y: [0, 0.5], xt: [0, 1, 2, 3, 4, 5, 6], yt: [0, 0.1, 0.2, 0.3, 0.4, 0.5], xl: 't (s)', yl: 'B (T)' },
    (X, Y) => poly([[X(0), Y(0)], [X(2), Y(0.4)], [X(4), Y(0.4)], [X(5), Y(0)], [X(6), Y(0)]]));
  const loopFig = (() => {
    let s = grid(40, 280, 40, 30, 190, 40, (x, y) => (x > 50 && x < 270 && y > 20 && y < 200 ? '' : dout(x, y)));
    s += rect(90, 50, 140, 120, 'fill:none;stroke:var(--accent);stroke-width:3');
    // clockwise current arrows on each side
    s += arr(140, 42, 180, 42, 'var(--text)') + arr(238, 90, 238, 130, 'var(--text)') + arr(180, 178, 140, 178, 'var(--text)') + arr(82, 130, 82, 90, 'var(--text)');
    // inward forces
    s += arr(160, 58, 160, 88, 'var(--warn)') + arr(222, 110, 192, 110, 'var(--warn)') + arr(160, 162, 160, 132, 'var(--warn)') + arr(98, 110, 128, 110, 'var(--warn)');
    s += lbl(160, 108, 'F', { c: 'var(--warn)', size: 12 }) + dout(115, 75) + dout(205, 75) + dout(115, 145) + dout(205, 145);
    s += lbl(370, 70, '⊙ B out of page,', { size: 11, c: M }) + lbl(370, 86, 'increasing', { size: 11, c: M }) + lbl(370, 104, 'I: clockwise', { size: 11 }) + lbl(370, 130, 'forces all point', { size: 11, c: 'var(--warn)' }) + lbl(370, 146, 'inward', { size: 11, c: 'var(--warn)' });
    return svg(440, 220, s);
  })();
  const iGraph = plot({ x: [0, 6], y: [-10, 6], xt: [0, 1, 2, 3, 4, 5, 6], yt: [-8, -4, 0, 4], xl: 't (s)', yl: 'I (mA), clockwise +' },
    (X, Y) => poly([[X(0), Y(4)], [X(2), Y(4)], [X(2), Y(0)], [X(4), Y(0)], [X(4), Y(-8)], [X(5), Y(-8)], [X(5), Y(0)], [X(6), Y(0)]]));

  FRQ.push({
    id: 'frq-u3-tbr-1', unit: 3, type: 'TBR', title: 'A loop in a changing field: graph to current',
    stem: `A single square loop of wire with side length \\(s = 0.10\\ \\text{m}\\) and resistance \\(R = 0.50\\ \\Omega\\) lies flat in the plane of the page. A uniform magnetic field perpendicular to the page fills the whole region. The graph shows the field \\(B\\) as a function of time \\(t\\); positive \\(B\\) means the field points out of the page.`,
    fig: bGraph,
    parts: [
      { label: '(a)', points: 3,
        q: 'Sketch on paper the loop as seen looking at the page during the interval \\(0 < t < 2\\ \\text{s}\\). (i) Indicate the direction of the induced current. (ii) On each of the four sides, draw an arrow for the magnetic force exerted on that side.',
        rubric: [
          { pts: 1, text: 'Current drawn clockwise.' },
          { pts: 1, text: 'Force on every side points toward the center of the loop, perpendicular to that side.' },
          { pts: 1, text: 'The four force arrows are drawn with equal lengths (no net force on the loop), and there are no extra forces.' },
        ],
        answer: `<p>Out-of-page flux is increasing, so the induced current makes an into-page field inside the loop: clockwise. On the right side the current runs down the page; \\(\\vec F = I\\vec L\\times\\vec B\\) with \\(\\vec B\\) out of the page points left, toward the center. The same holds on each side, so the loop is squeezed, which resists the growing flux.</p>${loopFig}` },
      { label: '(b)', points: 3,
        q: 'Derive an expression for the magnitude of the induced current in terms of \\(s\\), \\(R\\), and the rate of change of the field \\(\\Delta B/\\Delta t\\). Use it to calculate the magnitude of the current during \\(0 < t < 2\\ \\text{s}\\) and during \\(4\\ \\text{s} < t < 5\\ \\text{s}\\).',
        rubric: [
          { pts: 1, text: 'Uses Faraday’s law with \\(\\Phi = Bs^2\\) and Ohm’s law: \\(I = \\dfrac{s^2}{R}\\left|\\dfrac{\\Delta B}{\\Delta t}\\right|\\).' },
          { pts: 1, text: '\\(I = 4.0\\times10^{-3}\\ \\text{A}\\) (4.0 mA) for \\(0 < t < 2\\ \\text{s}\\).' },
          { pts: 1, text: '\\(I = 8.0\\times10^{-3}\\ \\text{A}\\) (8.0 mA) for \\(4 < t < 5\\ \\text{s}\\).' },
        ],
        answer: `<p>\\[ |\\varepsilon| = \\frac{\\Delta \\Phi}{\\Delta t} = s^2\\frac{\\Delta B}{\\Delta t}, \\qquad I = \\frac{|\\varepsilon|}{R} = \\frac{s^2}{R}\\left|\\frac{\\Delta B}{\\Delta t}\\right| \\]</p>
<p>0 to 2 s: slope \\(0.40/2 = 0.20\\ \\text{T/s}\\), so \\(I = \\dfrac{0.010 \\times 0.20}{0.50} = 4.0\\ \\text{mA}\\).</p>
<p>4 to 5 s: slope magnitude \\(0.40\\ \\text{T/s}\\), so \\(I = 8.0\\ \\text{mA}\\).</p>` },
      { label: '(c)', points: 3,
        q: 'Taking clockwise as positive, sketch on paper a graph of the induced current \\(I\\) as a function of time from \\(t = 0\\) to \\(t = 6\\ \\text{s}\\). Label the values on the vertical axis.',
        rubric: [
          { pts: 1, text: 'Constant positive current (+4 mA, or consistent with (b)) from 0 to 2 s.' },
          { pts: 1, text: 'Zero current from 2 s to 4 s and from 5 s to 6 s.' },
          { pts: 1, text: 'Constant negative current from 4 s to 5 s with twice the magnitude of the first segment (−8 mA).' },
        ],
        answer: `<p>Each straight piece of the \\(B\\)–\\(t\\) graph has a constant slope, so each gives a constant current.</p>${iGraph}` },
      { label: '(d)', points: 3,
        q: 'A student says: “Between \\(t = 2\\ \\text{s}\\) and \\(t = 4\\ \\text{s}\\) the field through the loop is at its largest, so the induced current must be largest then.” Using your diagram, your equation, and your graph, explain why the student is wrong and how the three representations agree with one another.',
        rubric: [
          { pts: 1, text: 'States that the induced emf depends on the rate of change of flux, not on the flux itself; the equation in (b) gives \\(I = 0\\) when \\(\\Delta B/\\Delta t = 0\\), which matches the zero segment of the graph.' },
          { pts: 1, text: 'Explains the sign change: from 4 to 5 s the outward flux is decreasing, so the induced current is counterclockwise, opposite to the diagram in (a), matching the negative segment of the graph.' },
          { pts: 1, text: 'Explains the magnitude: the slope from 4 to 5 s is twice the slope from 0 to 2 s, so the equation predicts twice the current, matching the graph.' },
        ],
        answer: `<p>Faraday’s law says the emf comes from <b>changing</b> flux. From 2 to 4 s the field is large but constant, so \\(\\Delta B/\\Delta t = 0\\), the equation gives zero current, and the graph is zero there.</p>
<p>From 4 to 5 s the outward flux shrinks, so the induced current now tries to <i>add</i> outward field: counterclockwise, the opposite of the clockwise current drawn in (a). That is why the graph is negative there.</p>
<p>The slope from 4 to 5 s (0.40 T/s) is twice the slope from 0 to 2 s (0.20 T/s), so the equation gives twice the current, 8 mA versus 4 mA, as the graph shows.</p>` },
    ],
  });

  // =====================================================================
  // LAB: field of a long straight wire, find μ0
  // =====================================================================
  const wireFig = svg(420, 170,
    line(70, 10, 70, 160, { c: 'var(--warn)', w: 4 }) + arr(56, 120, 56, 50, 'var(--warn)') + lbl(42, 90, 'I', { c: 'var(--warn)' }) +
    rect(170, 72, 60, 16, 'fill:var(--surface-2);stroke:var(--accent);stroke-width:2') + line(230, 80, 300, 80, { c: 'var(--accent)' }) + lbl(200, 66, 'probe', { size: 11, c: 'var(--accent)' }) +
    line(72, 80, 170, 80, { c: M, w: 1, dash: 1 }) + lbl(120, 72, 'r', { size: 13 }) +
    rect(300, 62, 100, 36, 'fill:none;stroke:var(--text);stroke-width:1.5') + lbl(350, 85, 'field meter', { size: 11 }) +
    lbl(210, 156, 'long straight wire, power supply and ammeter not shown', { size: 10, c: M }));
  const labRows = [[1.0, 196], [2.0, 103], [3.0, 65], [4.0, 51], [5.0, 39]];
  const labGraph = plot({ x: [0, 110], y: [0, 220], xt: [0, 20, 40, 60, 80, 100], yt: [0, 50, 100, 150, 200], xl: '1/r (m⁻¹)', yl: 'B (μT)' },
    (X, Y) => labRows.map(([r, b]) => `<circle cx="${X(100 / r)}" cy="${Y(b)}" r="4" style="fill:var(--text)"/>`).join('') +
      poly([[X(0), Y(1.4)], [X(108), Y(1.4 + 1.9575 * 108)]], 'var(--accent)', 2));

  FRQ.push({
    id: 'frq-u3-lab-1', unit: 3, type: 'LAB', title: 'Measuring μ₀ with a long straight wire',
    stem: `A student wants to test the claim that the magnetic field near a long straight wire is inversely proportional to the distance \\(r\\) from the wire, and to use the measurements to find \\(\\mu_0\\). Available equipment: a long straight wire, a variable DC power supply, an ammeter, a magnetic field probe connected to a meter that reads the field component along the probe’s axis, a meterstick, and a clamp stand.`,
    fig: wireFig,
    parts: [
      { label: '(a)', points: 3,
        q: 'Describe an experimental procedure the student could use to collect the data. Include what is measured, what equipment is used for each measurement, what is varied and what is kept constant, and at least one way to reduce experimental error.',
        rubric: [
          { pts: 1, text: 'Measures the distance \\(r\\) from the wire to the probe with the meterstick and the field \\(B\\) with the probe, for several (at least 5) values of \\(r\\).' },
          { pts: 1, text: 'Keeps the current constant (checked with the ammeter) and orients the probe along the direction of the wire’s field (tangent to a circle around the wire, perpendicular to \\(r\\)).' },
          { pts: 1, text: 'A valid way to reduce error: zero the probe with the current off (removes Earth’s and other background fields), repeat and average readings, or keep the rest of the circuit’s wires far from the probe.' },
        ],
        answer: `<p>Set the current to a fixed value (say 10.0 A) and keep it constant, checking the ammeter. Clamp the probe at a measured distance \\(r\\) from the center of the wire, oriented tangent to a circle around the wire (perpendicular to both the wire and \\(r\\)), and record \\(B\\). Repeat for at least five distances, e.g. 1 cm to 5 cm.</p>
<p>To reduce error: zero the meter with the current switched off so Earth’s field is not included, keep the return wire of the circuit far away, and take several readings at each \\(r\\) (or reverse the current and average the magnitudes).</p>` },
      { label: '(b)', points: 1,
        q: `The student sets \\(I = 10.0\\ \\text{A}\\), zeroes the probe, and records the data below.<br>${table(['r (cm)', '1.0', '2.0', '3.0', '4.0', '5.0'], [['B (μT)', ...labRows.map((r) => r[1])]])}What quantities should the student graph to produce a straight line whose slope can be used to determine \\(\\mu_0\\)?`,
        rubric: [
          { pts: 1, text: 'Graph \\(B\\) on the vertical axis against \\(1/r\\) on the horizontal axis (or \\(1/B\\) against \\(r\\), with a correspondingly correct use of the slope later).' },
        ],
        answer: 'Since \\(B = \\dfrac{\\mu_0 I}{2\\pi}\\cdot\\dfrac{1}{r}\\), plot \\(B\\) versus \\(1/r\\). The line should pass through the origin with slope \\(\\mu_0 I/(2\\pi)\\).' },
      { label: '(c)', points: 2,
        q: 'Plot the data on paper using the axes you chose in (b), draw a best-fit line, and calculate its slope.',
        rubric: [
          { pts: 1, text: 'Correct linearized values (1/r = 100, 50, 33, 25, 20 m⁻¹), points plotted correctly, and a straight best-fit line (not dot to dot).' },
          { pts: 1, text: 'Slope from points on the line (not data points unless they lie on the line) between \\(1.85\\times10^{-6}\\) and \\(2.05\\times10^{-6}\\ \\text{T·m}\\) (equivalently 1.85 to 2.05 μT·m), with units.' },
        ],
        answer: `${labGraph}<p>Using two points on the line, e.g. (0, 1.4 μT) and (100 m⁻¹, 197 μT): slope \\(\\approx \\dfrac{197 - 1.4}{100}\\ \\mu\\text{T·m} \\approx 1.96\\times10^{-6}\\ \\text{T·m}\\).</p>` },
      { label: '(d)', points: 2,
        q: 'Use your slope to calculate an experimental value of \\(\\mu_0\\).',
        rubric: [
          { pts: 1, text: 'Relates the slope to the physics: slope \\(= \\mu_0 I/(2\\pi)\\), so \\(\\mu_0 = 2\\pi(\\text{slope})/I\\).' },
          { pts: 1, text: 'Value between \\(1.16\\times10^{-6}\\) and \\(1.29\\times10^{-6}\\ \\text{T·m/A}\\) (consistent with the slope in (c)), with units.' },
        ],
        answer: '\\[ \\mu_0 = \\frac{2\\pi(\\text{slope})}{I} = \\frac{2\\pi(1.96\\times10^{-6})}{10.0} \\approx 1.23\\times10^{-6}\\ \\text{T·m/A} \\]<p>This is within about 2% of the accepted \\(4\\pi\\times10^{-7} = 1.26\\times10^{-6}\\ \\text{T·m/A}\\).</p>' },
      { label: '(e)', points: 2,
        q: 'A second student repeats the experiment but forgets to zero the probe. With the probe in the same orientation at every position, Earth’s field adds a constant 20 μT to every reading. How would this affect the graph and the value of \\(\\mu_0\\) obtained from the slope? Justify your answer.',
        rubric: [
          { pts: 1, text: 'States the line is shifted up by 20 μT (nonzero vertical intercept) with the same slope.' },
          { pts: 1, text: 'Concludes the value of \\(\\mu_0\\) is unaffected because it is found from the slope, and a constant added to every point does not change the slope.' },
        ],
        answer: 'Every point moves up by the same 20 μT, so the best-fit line is parallel to the first one but has a vertical intercept of about 20 μT instead of about zero. The slope is unchanged, so \\(\\mu_0 = 2\\pi(\\text{slope})/I\\) comes out the same. (This is one reason to use the slope rather than a single data point.)' },
    ],
  });

  // =====================================================================
  // QQT: a loop falling out of a field reaches terminal speed
  // =====================================================================
  const fallFig = (withI) => svg(380, 234,
    grid(40, 340, 30, 24, 114, 30, (x, y) => (x > 110 && x < 330 && y > 60 ? '' : xin(x, y))) +
    line(20, 130, 360, 130, { c: M, dash: 1 }) + lbl(318, 148, 'field ends here', { size: 11, c: M }) + lbl(60, 148, 'no field', { size: 11, c: M }) +
    rect(120, 70, 140, 140, 'fill:none;stroke:var(--accent);stroke-width:3') + line(120, 214, 260, 214, { c: M, w: 1 }) + lbl(190, 228, 'w', { size: 12 }) +
    lbl(320, 190, 'mass m', { size: 11, c: M }) + lbl(320, 206, 'resistance R', { size: 11, c: M }) +
    (withI
      ? arr(160, 70, 200, 70, 'var(--warn)') + lbl(180, 62, 'I', { c: 'var(--warn)' }) + arr(190, 104, 190, 80, 'var(--good)') + lbl(210, 98, 'F', { c: 'var(--good)' }) + arr(260, 150, 260, 180, 'var(--warn)') + arr(120, 180, 120, 150, 'var(--warn)')
      : arr(300, 80, 300, 120, 'var(--text)') + lbl(316, 104, 'v', {})));

  FRQ.push({
    id: 'frq-u3-qqt-1', unit: 3, type: 'QQT', title: 'A loop falling out of a magnetic field',
    stem: `A rectangular loop of wire with width \\(w\\), mass \\(m\\), and resistance \\(R\\) hangs in a vertical plane. Its top edge is inside a region of uniform horizontal magnetic field \\(B\\) directed into the page; its bottom edge is below the region, where there is no field. The loop is released from rest and falls. It is tall enough that the top edge stays in the field for the whole time considered. Air resistance is negligible.`,
    fig: fallFig(false),
    parts: [
      { label: '(a)', points: 3,
        q: 'Without using equations, explain why the loop’s speed approaches a constant value instead of increasing the whole time. Your explanation should identify the direction of the induced current in the loop.',
        rubric: [
          { pts: 1, text: 'As the loop falls, less of it is in the field, so the into-page flux decreases; the induced current is clockwise, to make an into-page field that opposes the decrease.' },
          { pts: 1, text: 'The current in the top edge (the only horizontal side in the field) experiences an upward magnetic force; the forces on the two vertical sides are horizontal and cancel.' },
          { pts: 1, text: 'Faster falling means faster flux change, larger current, and larger upward force; the force grows until it equals the weight, so the net force becomes zero and the speed stops changing.' },
        ],
        answer: `<p>As the loop drops, the area inside the field shrinks, so the into-page flux decreases. By Lenz’s law the induced current flows clockwise to replace the lost into-page flux. In the top edge that current runs to the right, and the magnetic force on it is upward, opposing the fall. The vertical sides carry opposite currents, so their sideways forces cancel.</p>
<p>The faster the loop falls, the faster the flux changes, so the induced current and the upward force are bigger. The loop speeds up until the upward magnetic force equals its weight. Then the net force is zero and the speed stays constant: terminal speed.</p>${fallFig(true)}` },
      { label: '(b)', points: 3,
        q: 'Derive an expression for the terminal speed \\(v_T\\) of the loop in terms of \\(m\\), \\(R\\), \\(B\\), \\(w\\), and physical constants, as appropriate.',
        rubric: [
          { pts: 1, text: 'Induced emf \\(\\varepsilon = Bwv\\) (from the motional emf of the top edge, or from \\(\\Delta\\Phi/\\Delta t = Bw\\,\\Delta y/\\Delta t\\)).' },
          { pts: 1, text: 'Current \\(I = Bwv/R\\) and magnetic force \\(F = IwB = B^2w^2v/R\\).' },
          { pts: 1, text: 'Sets \\(F = mg\\) and solves: \\(v_T = \\dfrac{mgR}{B^2w^2}\\).' },
        ],
        answer: '\\[ \\varepsilon = Bwv, \\quad I = \\frac{Bwv}{R}, \\quad F = IwB = \\frac{B^2w^2v}{R} \\] \\[ \\frac{B^2w^2v_T}{R} = mg \\;\\Longrightarrow\\; v_T = \\frac{mgR}{B^2w^2} \\]' },
      { label: '(c)', points: 2,
        q: 'Explain how your expression in (b) is consistent with your reasoning in (a).',
        rubric: [
          { pts: 1, text: 'Links \\(v_T \\propto m\\) to (a): a heavier loop needs a larger upward magnetic force, which it only gets by falling faster.' },
          { pts: 1, text: 'Links \\(R\\) or \\(B\\) to (a): larger \\(R\\) means less current at a given speed, so the loop must fall faster (\\(v_T \\propto R\\)); <i>or</i> a stronger field gives more emf and more force per unit speed, so the loop balances at a lower speed (\\(v_T \\propto 1/B^2\\)).' },
        ],
        answer: 'In (a) the loop stops speeding up when the magnetic force, which grows with speed, reaches the weight. A larger \\(m\\) means a larger weight to match, so a higher speed is needed: \\(v_T \\propto m\\). A larger \\(R\\) gives less current for the same speed, so again the loop must fall faster: \\(v_T \\propto R\\). A stronger field helps twice (more emf, and more force per amp), so \\(v_T \\propto 1/B^2\\).' },
      { label: '(d)', points: 2,
        q: 'A second loop has the same dimensions and is made of the same metal, but its wire has twice the cross-sectional area. Is the second loop’s terminal speed greater than, less than, or equal to that of the first loop? Justify your answer.',
        rubric: [
          { pts: 1, text: 'Equal terminal speed.' },
          { pts: 1, text: 'Justification: doubling the cross-sectional area doubles the mass and halves the resistance, so the product \\(mR\\) in \\(v_T = mgR/(B^2w^2)\\) is unchanged. Do not award the first point without this reasoning.' },
        ],
        answer: 'Equal. The thicker wire has twice the mass (twice the volume of metal) and half the resistance (\\(R = \\rho\\ell/A\\)). In \\(v_T = mgR/(B^2w^2)\\) the product \\(mR\\) stays the same, so \\(v_T\\) is unchanged: the bigger weight is matched exactly by the bigger current.' },
    ],
  });

  // =====================================================================
  // MR 2 (mixed with Unit 2 circuits): rod on rails driving parallel resistors
  // =====================================================================
  const railFig = (withI) => svg(430, 200,
    grid(135, 405, 30, 44, 156, 28, (x, y) => (x > 305 && x < 335 || (Math.abs(y - 100) < 2 && x > 330 && x < 385) ? '' : xin(x, y))) +
    line(30, 30, 420, 30, { w: 3 }) + line(30, 170, 420, 170, { w: 3 }) +
    resV(40, 30, 170) + resV(85, 30, 170) +
    lbl(26, 104, 'R₁', { size: 12, a: 'end' }) + lbl(100, 104, 'R₂', { size: 12, a: 'start' }) +
    rect(316, 22, 8, 156, 'fill:var(--accent)') + arr(330, 100, 375, 100, 'var(--text)') + lbl(352, 92, 'v', {}) +
    lbl(260, 190, 'L between rails', { size: 11, c: M }) +
    (withI ? arr(320, 140, 320, 60, 'var(--warn)') + lbl(306, 54, 'I', { c: 'var(--warn)', a: 'end' }) + arr(52, 60, 52, 90, 'var(--warn)') + arr(97, 60, 97, 90, 'var(--warn)') : ''));

  FRQ.push({
    id: 'frq-u3-mr-2', unit: 3, type: 'MR', title: 'A sliding rod powering a parallel circuit',
    stem: `Two horizontal conducting rails, \\(L = 0.50\\ \\text{m}\\) apart, are connected at their left ends by two resistors in parallel: \\(R_1 = R = 6.0\\ \\Omega\\) and \\(R_2 = 2R = 12\\ \\Omega\\). A conducting rod of negligible resistance lies across the rails and is pulled to the right at a constant speed \\(v = 3.0\\ \\text{m/s}\\) by an external force. A uniform magnetic field \\(B = 0.40\\ \\text{T}\\) points into the page everywhere. The rails have negligible resistance and there is no friction.`,
    fig: railFig(false),
    parts: [
      { label: '(a)(i)', points: 2,
        q: 'Derive an expression for the current in the rod in terms of \\(B\\), \\(L\\), \\(v\\), and \\(R\\).',
        rubric: [
          { pts: 1, text: 'Motional emf \\(\\varepsilon = BLv\\) and equivalent resistance \\(R_{eq} = \\dfrac{R(2R)}{R + 2R} = \\dfrac{2R}{3}\\).' },
          { pts: 1, text: '\\(I = \\dfrac{3BLv}{2R}\\).' },
        ],
        answer: '\\[ \\varepsilon = BLv, \\quad R_{eq} = \\frac{R\\cdot 2R}{3R} = \\frac{2R}{3}, \\quad I = \\frac{\\varepsilon}{R_{eq}} = \\frac{3BLv}{2R} \\]' },
      { label: '(a)(ii)', points: 1,
        q: 'Calculate the current in the rod.',
        rubric: [{ pts: 1, text: '\\(I = 0.15\\ \\text{A}\\), with units (or consistent with an incorrect expression in (a)(i)).' }],
        answer: '\\(\\varepsilon = (0.40)(0.50)(3.0) = 0.60\\ \\text{V}\\), \\(R_{eq} = 4.0\\ \\Omega\\), so \\(I = 0.15\\ \\text{A}\\).' },
      { label: '(b)', points: 2,
        q: 'Is the current in \\(R_1\\) directed from the top rail to the bottom rail, or from the bottom rail to the top rail? Justify your answer.',
        rubric: [
          { pts: 1, text: 'From the top rail to the bottom rail (down through \\(R_1\\)).' },
          { pts: 1, text: 'Justification: the into-page flux through the circuit increases as the area grows, so the induced current is counterclockwise; <i>or</i> the magnetic force \\(q\\vec v\\times\\vec B\\) on positive charges in the rod points up the rod, so current goes up the rod and back down through the resistors.' },
        ],
        answer: `<p>Top to bottom. As the rod moves right the enclosed area and the into-page flux increase, so the induced current makes out-of-page field inside: counterclockwise. That is up through the rod and down through each resistor. (Check: for a positive charge in the rod, \\(\\vec v\\) right and \\(\\vec B\\) into the page give a force up the rod.)</p>${railFig(true)}` },
      { label: '(c)', points: 3,
        q: 'Calculate the external force needed to keep the rod moving at constant speed. Then show that the rate at which the external force does work equals the total power dissipated in the two resistors.',
        rubric: [
          { pts: 1, text: '\\(F = ILB = (0.15)(0.50)(0.40) = 0.030\\ \\text{N}\\), directed to the right (equal and opposite to the magnetic force on the rod).' },
          { pts: 1, text: 'Power delivered: \\(P = Fv = 0.090\\ \\text{W}\\).' },
          { pts: 1, text: 'Power dissipated: \\(I_1 = 0.10\\ \\text{A}\\), \\(I_2 = 0.050\\ \\text{A}\\); \\(I_1^2R_1 + I_2^2R_2 = 0.060 + 0.030 = 0.090\\ \\text{W}\\) (or \\(I^2R_{eq}\\) or \\(\\varepsilon I\\)), equal to \\(Fv\\).' },
        ],
        answer: `<p>At constant speed the external force balances the magnetic force on the rod: \\(F = ILB = (0.15)(0.50)(0.40) = 0.030\\ \\text{N}\\), to the right.</p>
<p>Rate of work: \\(Fv = (0.030)(3.0) = 0.090\\ \\text{W}\\).</p>
<p>Each resistor has the full 0.60 V across it: \\(I_1 = 0.10\\ \\text{A}\\), \\(I_2 = 0.050\\ \\text{A}\\). \\(P = (0.10)^2(6.0) + (0.050)^2(12) = 0.060 + 0.030 = 0.090\\ \\text{W}\\). Energy is conserved: the work done by the pulling agent all becomes thermal energy in the resistors.</p>` },
      { label: '(d)', points: 2,
        q: 'Resistor \\(R_2\\) is removed, leaving only \\(R_1\\). A student claims: “Now the rod will be harder to pull at 3.0 m/s, because the current has fewer paths to take.” Is the student correct? Justify your answer.',
        rubric: [
          { pts: 1, text: 'Incorrect: the rod becomes easier to pull (less force needed).' },
          { pts: 1, text: 'Justification: the emf \\(BLv\\) is unchanged, the resistance rises from 4.0 Ω to 6.0 Ω, so the current falls (to 0.10 A) and the magnetic force \\(ILB\\) that the pull must balance falls (to 0.020 N).' },
        ],
        answer: 'Incorrect. The emf is still \\(BLv = 0.60\\ \\text{V}\\), but the circuit resistance rises from 4.0 Ω to 6.0 Ω, so the current drops to 0.10 A. The retarding force \\(ILB\\) drops to 0.020 N, so less pull is needed. (Fewer paths means more resistance, not more opposition to the motion.)' },
    ],
  });
})();
