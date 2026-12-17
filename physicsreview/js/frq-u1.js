// FRQ practice · Unit 1: Electrostatics. Data only; the page engine is frq-engine.js.
(function () {
  'use strict';
  const FRQ = window.PR_FRQ || (window.PR_FRQ = []);
  const { num, svg, lbl, chg, line, arr, dot } = window.PRTest; // SVG helpers, see learn-test-kit.js

  // ---------- local figure helpers ----------
  // Axes with origin (x0, y0), width w, height h; xl / yl axis labels.
  function axes(x0, y0, w, h, xl, yl) {
    return arr(x0, y0, x0 + w, y0) + arr(x0, y0, x0, y0 - h) +
      lbl(x0 + w - 4, y0 - 8, xl, { a: 'end', size: 12 }) + lbl(x0 - 6, y0 - h + 4, yl, { a: 'end', size: 12 });
  }
  const pts = (P) => P.map((p) => p.map((v) => v.toFixed(1)).join(',')).join(' ');
  const poly = (P, c = 'var(--accent)', w = 2.5) => `<polyline points="${pts(P)}" style="fill:none;stroke:${c};stroke-width:${w}"/>`;
  const sub = (a, b) => `${a}<tspan baseline-shift="sub" font-size="9">${b}</tspan>`;
  const circ = (x, y, r, c = 'var(--text)', fill = 'none') => `<circle cx="${x}" cy="${y}" r="${r}" style="fill:${fill};stroke:${c};stroke-width:2"/>`;

  // =====================================================================
  // MR 1 · Two point charges: zero field, nonzero potential, work
  // =====================================================================
  FRQ.push({
    id: 'frq-u1-mr-1', unit: 1, type: 'MR', title: 'Where the field vanishes (and the potential does not)',
    stem: `A particle with charge \\(+4q\\) is fixed at \\(x = 0\\) and a particle with charge \\(-q\\) is fixed at \\(x = d\\), as shown. Point P (not shown) is the one location on the \\(x\\)-axis, other than infinitely far away, where the net electric field is zero. Use \\(k\\) for Coulomb's constant and take the electric potential to be zero infinitely far from both charges.`,
    fig: svg(420, 110, line(20, 60, 400, 60, { c: 'var(--muted)' }) + chg(90, 60, 1, '+4q') + chg(230, 60, -1, '−q') +
      lbl(90, 30, 'x = 0', { size: 12, w: 500 }) + lbl(230, 30, 'x = d', { size: 12, w: 500 }) + lbl(404, 64, 'x', { a: 'start', size: 13 })),
    parts: [
      { label: '(a)', points: 3,
        q: `In which region of the \\(x\\)-axis (\\(x < 0\\), \\(0 < x < d\\), or \\(x > d\\)) is point P? Briefly justify your choice, then derive an expression for the position \\(x_P\\) in terms of \\(d\\).`,
        rubric: [
          { pts: 1, text: 'States that P is in the region \\(x > d\\) (to the right of the \\(-q\\) charge), with a justification that mentions both: between the charges the two fields point the same way (both toward \\(-q\\)), and P must be closer to the smaller-magnitude charge so its weaker field can be cancelled.' },
          { pts: 1, text: 'Sets the two field magnitudes equal using the correct distances: \\(\\dfrac{k(4q)}{x^2} = \\dfrac{kq}{(x-d)^2}\\) (or equivalent).' },
          { pts: 1, text: 'Correct result \\(x_P = 2d\\). Do not award if the extraneous root \\(x = 2d/3\\) is also given as an answer without being rejected.' },
        ],
        answer: `<p>Between the charges, the field of \\(+4q\\) points right (away from it) and the field of \\(-q\\) also points right (toward it), so they add and cannot cancel. To the left of \\(+4q\\), every point is closer to the larger charge, so its field always wins. So P is to the right of \\(-q\\) (\\(x > d\\)), where the fields point in opposite directions and P can be close enough to the smaller charge for the fields to balance.</p>
\\[ \\frac{k(4q)}{x^2} = \\frac{kq}{(x-d)^2} \\;\\Rightarrow\\; 2(x-d) = x \\;\\Rightarrow\\; x_P = 2d \\]
<p>(The other root, \\(x = 2d/3\\), lies between the charges, where the fields add; it is rejected.)</p>` },
      { label: '(b)', points: 3,
        q: `Derive an expression for the electric potential at point P in terms of \\(q\\), \\(d\\), and \\(k\\). Then calculate its value if \\(q = 2.0\\ \\text{nC}\\) and \\(d = 0.10\\ \\text{m}\\).`,
        rubric: [
          { pts: 1, text: 'Adds the potentials of the two charges as scalars with the correct signs and distances: \\(V = \\dfrac{k(4q)}{2d} + \\dfrac{k(-q)}{d}\\).' },
          { pts: 1, text: 'Simplifies to \\(V_P = \\dfrac{kq}{d}\\) (consistent with their \\(x_P\\) from part (a)).' },
          { pts: 1, text: 'Numerical answer of \\(180\\ \\text{V}\\) (with units).' },
        ],
        answer: `\\[ V_P = \\frac{k(4q)}{2d} + \\frac{k(-q)}{d} = \\frac{2kq}{d} - \\frac{kq}{d} = \\frac{kq}{d} \\]
\\[ V_P = \\frac{(9.0\\times10^9)(2.0\\times10^{-9})}{0.10} = 180\\ \\text{V} \\]` },
      { label: '(c)', points: 2,
        q: `A small particle with charge \\(+3.0\\ \\text{nC}\\) is moved slowly from very far away to point P. Calculate the work done on the particle by the external force that moves it.`,
        rubric: [
          { pts: 1, text: 'Uses \\(W_{ext} = q\\,\\Delta V = q(V_P - 0)\\) with the potential from part (b).' },
          { pts: 1, text: 'Answer of \\(5.4\\times10^{-7}\\ \\text{J}\\) (positive), or a value consistent with an incorrect part (b).' },
        ],
        answer: `<p>Moving slowly means no change in kinetic energy, so the external work equals the change in electric potential energy:</p>
\\[ W_{ext} = q_0(V_P - V_\\infty) = (3.0\\times10^{-9})(180 - 0) = 5.4\\times10^{-7}\\ \\text{J} \\]` },
      { label: '(d)', points: 2,
        q: `A student claims: “Because the electric field at P is zero, the electric potential at P must also be zero.” Is the student correct? Justify your answer.`,
        rubric: [
          { pts: 1, text: 'States the student is incorrect (consistent with \\(V_P = kq/d \\neq 0\\) from part (b)).' },
          { pts: 1, text: 'Justification says the field is related to how the potential <em>changes</em> with position (the slope of \\(V\\) vs. \\(x\\)), not to the value of \\(V\\) itself; zero field means \\(V\\) is at a local maximum/minimum or flat there, not that it is zero.' },
        ],
        answer: `<p>No. The electric field tells you how fast the potential changes with position, \\(E_x = -\\Delta V/\\Delta x\\). At P the slope of the \\(V\\)-vs-\\(x\\) graph is zero, so \\(V\\) has a local minimum there, but its value is \\(kq/d\\), which is positive. Zero field and zero potential are different conditions: for example, halfway between two equal positive charges \\(E = 0\\) but \\(V > 0\\).</p>` },
    ],
  });

  // =====================================================================
  // TBR 1 · Oil drop between plates
  // =====================================================================
  const plates = (x1, x2, top, bot) =>
    `<rect x="${x1}" y="${top - 6}" width="${x2 - x1}" height="6" style="fill:var(--pos)"/><rect x="${x1}" y="${bot}" width="${x2 - x1}" height="6" style="fill:var(--muted)"/>`;
  FRQ.push({
    id: 'frq-u1-tbr-1', unit: 1, type: 'TBR', title: 'A charged drop held between two plates',
    stem: `Two large, parallel, horizontal metal plates are separated by a distance \\(d\\). The top plate is held at potential \\(+V_0\\) and the bottom plate is grounded (\\(V = 0\\)). A small oil drop of mass \\(m\\) carrying a negative charge of magnitude \\(q\\) floats at rest halfway between the plates. Let \\(y\\) be the height above the bottom plate. Ignore air resistance and buoyancy.`,
    fig: svg(400, 180, plates(50, 330, 36, 146) + lbl(190, 24, 'top plate: +V₀', { size: 12 }) + lbl(190, 172, 'bottom plate: 0 V (grounded)', { size: 12 }) +
      chg(190, 91, -1, '', 9) + lbl(206, 95, 'drop (m, −q)', { a: 'start', size: 12, w: 500 }) +
      line(350, 36, 350, 146, { c: 'var(--muted)' }) + line(343, 36, 357, 36, { c: 'var(--muted)' }) + line(343, 146, 357, 146, { c: 'var(--muted)' }) + lbl(364, 96, 'd', { a: 'start' })),
    parts: [
      { label: '(a)', points: 4,
        q: `Sketch on paper (i) at least three equipotential lines between the plates, labeled with their potentials, and electric field lines with arrows showing direction; and (ii) a free-body diagram of the drop, with each force labeled and arrows drawn to the correct relative lengths.`,
        rubric: [
          { pts: 1, text: 'Equipotentials drawn as evenly spaced horizontal lines (parallel to the plates).' },
          { pts: 1, text: 'Field lines vertical, evenly spaced, perpendicular to the equipotentials, and pointing downward (from the high-potential top plate to the low-potential bottom plate).' },
          { pts: 1, text: 'Free-body diagram shows exactly two forces: gravitational force \\(mg\\) downward and electric force upward. Do not award if any extra force (e.g. a “normal” force or the field itself) is drawn.' },
          { pts: 1, text: 'The two force arrows are drawn with equal lengths (the drop is in equilibrium).' },
        ],
        answer: `<p>Equipotentials are horizontal and evenly spaced (uniform field); the field points down, from \\(+V_0\\) toward \\(0\\). The drop is negative, so the electric force on it is opposite the field: upward. It is at rest, so the two forces are equal in size.</p>` +
          svg(440, 190, plates(20, 280, 36, 156) +
            [66, 96, 126].map((y, i) => line(20, y, 280, y, { c: 'var(--accent)', dash: true }) + lbl(284, y + 4, ['3V₀/4', 'V₀/2', 'V₀/4'][i], { a: 'start', size: 11, c: 'var(--accent)' })).join('') +
            [55, 115, 185, 245].map((x) => arr(x, 40, x, 152, 'var(--warn)')).join('') +
            lbl(150, 24, '+V₀', { size: 12 }) + lbl(150, 182, '0 V', { size: 12 }) +
            `<circle cx="385" cy="96" r="5" style="fill:var(--text)"/>` + arr(385, 96, 385, 41, 'var(--pos)') + arr(385, 96, 385, 151, 'var(--neg)') +
            lbl(392, 52, sub('F', 'E') + ' = qE', { a: 'start', size: 11 }) + lbl(392, 150, sub('F', 'g') + ' = mg', { a: 'start', size: 11 }) + lbl(385, 180, 'FBD of drop', { size: 11, w: 500 })) },
      { label: '(b)', points: 3,
        q: `Derive an expression for the magnitude of the charge \\(q\\) on the drop in terms of \\(m\\), \\(d\\), \\(V_0\\), and physical constants, as appropriate.`,
        rubric: [
          { pts: 1, text: 'Uses the uniform-field relation \\(E = V_0/d\\).' },
          { pts: 1, text: 'Applies Newton’s second law for equilibrium consistent with the FBD: \\(qE = mg\\).' },
          { pts: 1, text: 'Correct result \\(q = \\dfrac{mgd}{V_0}\\).' },
        ],
        answer: `\\[ E = \\frac{V_0}{d}, \\qquad qE = mg \\;\\Rightarrow\\; \\frac{qV_0}{d} = mg \\;\\Rightarrow\\; q = \\frac{mgd}{V_0} \\]` },
      { label: '(c)', points: 3,
        q: `On separate axes, sketch (i) the electric potential \\(V\\) as a function of \\(y\\) from \\(y = 0\\) to \\(y = d\\), and (ii) the magnitude of the electric field \\(E\\) as a function of \\(y\\) over the same range. Label the values \\(V_0\\) and \\(V_0/d\\) where appropriate.`,
        rubric: [
          { pts: 1, text: '\\(V\\)-vs-\\(y\\) graph is a straight line through the origin.' },
          { pts: 1, text: '\\(V\\) graph ends at \\(V_0\\) at \\(y = d\\) (increasing with height).' },
          { pts: 1, text: '\\(E\\)-vs-\\(y\\) graph is a nonzero horizontal line labeled \\(V_0/d\\).' },
        ],
        answer: `<p>The potential rises linearly from 0 at the bottom plate to \\(V_0\\) at the top. The field is uniform, so its magnitude is the constant \\(V_0/d\\).</p>` +
          svg(440, 180, axes(40, 150, 170, 130, 'y', 'V') + line(40, 150, 190, 40, { c: 'var(--accent)', w: 2.5 }) + line(36, 40, 190, 40, { c: 'var(--muted)', dash: true }) +
            lbl(34, 44, 'V₀', { a: 'end', size: 11 }) + lbl(190, 166, 'd', { size: 11 }) + line(190, 146, 190, 154) +
            axes(260, 150, 170, 130, 'y', 'E') + line(260, 80, 410, 80, { c: 'var(--accent)', w: 2.5 }) + lbl(254, 84, 'V₀/d', { a: 'end', size: 11 }) +
            lbl(410, 166, 'd', { size: 11 }) + line(410, 146, 410, 154)) },
      { label: '(d)', points: 2,
        q: `The plates are now moved apart to a separation of \\(2d\\) while the potential difference stays \\(V_0\\). The drop is again placed halfway between them. Using both your graph in part (c) and your equation in part (b), explain whether the drop stays at rest, accelerates upward, or accelerates downward.`,
        rubric: [
          { pts: 1, text: 'States the drop accelerates downward.' },
          { pts: 1, text: 'Explanation links the representations: the \\(V\\)-vs-\\(y\\) line is less steep (same \\(V_0\\) over twice the distance), so \\(E\\) is halved; then \\(qE\\) is now only \\(mg/2\\), less than \\(mg\\) (equivalently, \\(q = mgd/V_0\\) would now require twice the charge to balance).' },
        ],
        answer: `<p>The drop accelerates downward. On the \\(V\\)-vs-\\(y\\) graph the same rise \\(V_0\\) now happens over \\(2d\\), so the slope, which is the field magnitude, is halved: \\(E = V_0/(2d)\\). The electric force \\(qE\\) drops to \\(mg/2\\) while gravity is unchanged, so the net force is \\(mg/2\\) downward. Equivalently, the equation from (b) with \\(2d\\) in place of \\(d\\) says a drop would need twice as much charge to float.</p>` },
    ],
  });

  // =====================================================================
  // LAB 1 · Measuring ε0 with a parallel-plate capacitor
  // =====================================================================
  const LAB_D = [1.0, 2.0, 3.0, 4.0, 5.0], LAB_C = [368, 188, 131, 100, 84]; // mm, pF
  const labFig = (() => {
    const X = (inv) => 60 + inv * 0.34, Y = (c) => 170 - c * 0.37; // 1/d in m⁻¹, C in pF
    let s = axes(60, 170, 370, 160, '1/d (m⁻¹)', 'C (pF)');
    [250, 500, 750, 1000].forEach((v) => { s += line(X(v), 167, X(v), 173) + lbl(X(v), 186, v, { size: 10, w: 500 }); });
    [100, 200, 300, 400].forEach((v) => { s += line(57, Y(v), 63, Y(v)) + lbl(54, Y(v) + 4, v, { a: 'end', size: 10, w: 500 }); });
    s += line(X(0), Y(11.8), X(1070), Y(11.8 + 0.3557 * 1070), { c: 'var(--accent)' });
    LAB_D.forEach((d, i) => { s += `<circle cx="${X(1000 / d)}" cy="${Y(LAB_C[i])}" r="4" style="fill:var(--warn)"/>`; });
    return svg(440, 200, s);
  })();
  FRQ.push({
    id: 'frq-u1-lab-1', unit: 1, type: 'LAB', title: 'Measuring the permittivity of free space',
    stem: `A student wants to determine the value of \\(\\varepsilon_0\\) experimentally. The student has two flat, square aluminum plates each \\(20\\ \\text{cm}\\) on a side, a set of thin insulating spacers of different thicknesses, a digital capacitance meter, a micrometer, and connecting wires.`,
    parts: [
      { label: '(a)', points: 3,
        q: `Describe a procedure the student could use to collect data to determine \\(\\varepsilon_0\\). State what is measured and with which equipment, which quantity is varied, and what is done to reduce experimental uncertainty.`,
        rubric: [
          { pts: 1, text: 'Measures the plate separation \\(d\\) (spacer thickness) with the micrometer and the capacitance \\(C\\) with the meter connected across the two plates.' },
          { pts: 1, text: 'Varies \\(d\\) over several (at least 4–5) values while keeping the plate area and the alignment of the plates the same.' },
          { pts: 1, text: 'Describes a valid way to reduce uncertainty: repeat each measurement and average, measure spacer thickness at several spots, keep the plates parallel and fully overlapping, keep hands/other objects away from the plates while reading.' },
        ],
        answer: `<ol><li>Measure the side length of the plates with a ruler and compute the area \\(A\\) (\\(0.040\\ \\text{m}^2\\)).</li>
<li>Place one spacer between the plates so they are parallel and fully overlap. Measure the spacer thickness \\(d\\) with the micrometer at several spots and average.</li>
<li>Connect the capacitance meter across the two plates and record \\(C\\). Keep hands and other conductors away from the plates while reading.</li>
<li>Repeat with different spacers (or stacks of spacers) for at least five separations, keeping the same plates and alignment. Repeat each reading three times and average.</li></ol>` },
      { label: '(b)', points: 3,
        q: `The student collects the data below.
<table class="frq-table"><tr><th>\\(d\\) (mm)</th>${LAB_D.map((d) => `<td>${d.toFixed(1)}</td>`).join('')}</tr><tr><th>\\(C\\) (pF)</th>${LAB_C.map((c) => `<td>${c}</td>`).join('')}</tr></table>
(i) Indicate quantities that could be graphed to produce a straight line that could be used to determine \\(\\varepsilon_0\\). (ii) On paper, plot the data, using additional rows of the table if needed, and draw a best-fit line.`,
        rubric: [
          { pts: 1, text: 'Chooses \\(C\\) vs. \\(1/d\\) (or \\(1/C\\) vs. \\(d\\)), justified by \\(C = \\varepsilon_0 A/d\\).' },
          { pts: 1, text: 'Plots the transformed data correctly (\\(1/d\\) = 1000, 500, 333, 250, 200 m⁻¹ or equivalent) on labeled, scaled axes with units.' },
          { pts: 1, text: 'Draws a single straight best-fit line (not connect-the-dots, not forced through the origin).' },
        ],
        answer: `<p>Since \\(C = \\varepsilon_0 A \\cdot \\dfrac{1}{d}\\), a graph of \\(C\\) vs. \\(1/d\\) should be a straight line of slope \\(\\varepsilon_0 A\\).</p>
<table class="frq-table"><tr><th>\\(1/d\\) (m⁻¹)</th><td>1000</td><td>500</td><td>333</td><td>250</td><td>200</td></tr><tr><th>\\(C\\) (pF)</th>${LAB_C.map((c) => `<td>${c}</td>`).join('')}</tr></table>` + labFig },
      { label: '(c)', points: 2,
        q: `Using your best-fit line, calculate an experimental value for \\(\\varepsilon_0\\).`,
        rubric: [
          { pts: 1, text: 'Calculates the slope from two points on the best-fit line (not two data points, unless they lie on the line), about \\(3.6\\times10^{-13}\\ \\text{F·m}\\) (\\(0.36\\ \\text{pF·m}\\)); accept roughly \\(3.4\\)–\\(3.7\\times10^{-13}\\).' },
          { pts: 1, text: 'Divides the slope by \\(A = 0.040\\ \\text{m}^2\\) to get \\(\\varepsilon_0 \\approx 8.9\\times10^{-12}\\ \\text{C}^2/(\\text{N·m}^2)\\) (accept \\(8.5\\)–\\(9.3\\times10^{-12}\\)) with units.' },
        ],
        answer: `<p>Best-fit slope (least squares) \\(\\approx 0.356\\ \\text{pF·m} = 3.56\\times10^{-13}\\ \\text{F·m}\\).</p>
\\[ \\varepsilon_0 = \\frac{\\text{slope}}{A} = \\frac{3.56\\times10^{-13}}{0.040} \\approx 8.9\\times10^{-12}\\ \\text{C}^2/(\\text{N·m}^2) \\]` },
      { label: '(d)', points: 2,
        q: `The best-fit line does not pass through the origin; it has a vertical intercept of about \\(12\\ \\text{pF}\\). Give a physical explanation for the intercept, and state whether it affects the value of \\(\\varepsilon_0\\) found from the slope.`,
        rubric: [
          { pts: 1, text: 'Identifies a constant extra capacitance that does not depend on \\(d\\): the meter’s leads/wires, the meter input, or fringe/stray capacitance to nearby objects, adding in parallel with the plates.' },
          { pts: 1, text: 'States that a constant offset shifts the line up but does not change the slope, so \\(\\varepsilon_0\\) from the slope is unaffected.' },
        ],
        answer: `<p>The leads and the meter itself have some capacitance (and the plates have stray capacitance to the bench and surroundings). This adds in parallel with the plate capacitance, so every reading is about \\(12\\ \\text{pF}\\) too high regardless of \\(d\\). A constant offset moves the whole line up without changing its slope, which is why graphing and using the slope gives a better \\(\\varepsilon_0\\) than computing \\(Cd/A\\) from a single data point.</p>` },
    ],
  });

  // =====================================================================
  // QQT 1 · Two connected conducting spheres
  // =====================================================================
  FRQ.push({
    id: 'frq-u1-qqt-1', unit: 1, type: 'QQT', title: 'Sharing charge between a small and a large sphere',
    stem: `Two solid metal spheres are far apart. Sphere A has radius \\(R\\) and sphere B has radius \\(2R\\). They are connected by a long, thin conducting wire, and a total positive charge \\(Q\\) is placed on the system. Ignore any charge on the wire, and treat each sphere as if the other were very far away.`,
    fig: svg(420, 140, circ(90, 80, 22, 'var(--text)', 'var(--surface-2)') + circ(320, 72, 44, 'var(--text)', 'var(--surface-2)') +
      `<path d="M 104 63 C 150 10, 240 10, 290 40" style="fill:none;stroke:var(--muted);stroke-width:2"/>` +
      lbl(90, 84, 'A', { size: 14 }) + lbl(320, 76, 'B', { size: 14 }) + lbl(90, 125, 'radius R', { size: 12, w: 500 }) + lbl(320, 135, 'radius 2R', { size: 12, w: 500 }) +
      lbl(200, 34, 'conducting wire', { size: 11, w: 500, c: 'var(--muted)' })),
    parts: [
      { label: '(a)', points: 4,
        q: `Without using equations, explain (i) which sphere ends up with more charge and (ii) at which sphere’s surface the electric field is stronger. Your explanation should be a coherent, paragraph-length line of reasoning.`,
        rubric: [
          { pts: 1, text: 'States that the connected spheres are one conductor in equilibrium, so they reach the same electric potential (charge flows until there is no potential difference along the wire).' },
          { pts: 1, text: 'Argues that a larger sphere needs more charge to reach the same potential (its charge is spread farther from its center / it has more room), so B has more charge.' },
          { pts: 1, text: 'Argues that A’s charge, though smaller, is packed onto a much smaller surface area, so its surface charge is more concentrated (greater charge per area).' },
          { pts: 1, text: 'Concludes the field is stronger at A’s surface, with the reasoning following logically from the previous points (no contradictions).' },
        ],
        answer: `<p>The wire makes the two spheres a single conductor. Charge moves along the wire until there is no potential difference between the spheres, so in equilibrium both are at the same potential. A sphere’s potential grows as you add charge, but the bigger the sphere, the farther its charge sits from its center, so a big sphere needs more charge to reach a given potential. Sphere B therefore ends up with more of the charge. Sphere A has less charge, but that charge is crowded onto a much smaller surface (one-quarter of B’s area), so the charge per unit area on A is greater. The field just outside a conductor is set by how concentrated the surface charge is, so the field is stronger at the surface of the small sphere A. (This is why charge leaks off sharp points.)</p>` },
      { label: '(b)', points: 3,
        q: `Derive expressions for the charges \\(q_A\\) and \\(q_B\\) on the spheres, and for the ratio \\(E_A/E_B\\) of the electric field magnitudes just outside their surfaces, in terms of \\(Q\\) and \\(R\\) as appropriate.`,
        rubric: [
          { pts: 1, text: 'Sets the potentials equal: \\(\\dfrac{kq_A}{R} = \\dfrac{kq_B}{2R}\\), so \\(q_B = 2q_A\\).' },
          { pts: 1, text: 'Uses \\(q_A + q_B = Q\\) to get \\(q_A = Q/3\\) and \\(q_B = 2Q/3\\).' },
          { pts: 1, text: 'Uses \\(E = kq/r^2\\) at each surface to get \\(E_A/E_B = 2\\).' },
        ],
        answer: `\\[ \\frac{kq_A}{R} = \\frac{kq_B}{2R} \\Rightarrow q_B = 2q_A, \\quad q_A + q_B = Q \\Rightarrow q_A = \\frac{Q}{3},\\; q_B = \\frac{2Q}{3} \\]
\\[ E_A = \\frac{kQ/3}{R^2} = \\frac{kQ}{3R^2}, \\quad E_B = \\frac{k(2Q/3)}{(2R)^2} = \\frac{kQ}{6R^2}, \\quad \\frac{E_A}{E_B} = 2 \\]` },
      { label: '(c)', points: 2,
        q: `Explain how your expressions in part (b) are consistent with your reasoning in part (a).`,
        rubric: [
          { pts: 1, text: 'Connects \\(q_B = 2q_A\\) (charge proportional to radius at equal potential) to the claim that the larger sphere holds more charge.' },
          { pts: 1, text: 'Connects \\(E_A/E_B = 2\\) to the claim about concentration: B has twice the charge but four times the area (\\(r^2\\) in the denominator), so A’s surface field is larger.' },
        ],
        answer: `<p>At equal potential, \\(q \\propto r\\), so the sphere with twice the radius holds twice the charge, matching “the larger sphere needs more charge.” The field depends on \\(q/r^2\\): B has 2 times the charge but its surface is 4 times the area (\\(r^2\\)), so its charge is half as concentrated and \\(E_A = 2E_B\\), matching “the smaller sphere has the stronger surface field.”</p>` },
      { label: '(d)', points: 1,
        q: `Sphere B is replaced by a sphere of radius \\(5R\\), and the system again holds total charge \\(Q\\). Predict the fraction of the total charge now on sphere A.`,
        rubric: [
          { pts: 1, text: 'Fraction \\(1/6\\) (i.e. \\(q_A = Q/6\\)), from \\(q \\propto r\\): \\(R/(R + 5R)\\).' },
        ],
        answer: `<p>With \\(q \\propto r\\), \\(q_A : q_B = R : 5R = 1 : 5\\), so \\(q_A = Q/6\\): one-sixth of the charge.</p>` },
    ],
  });

  // =====================================================================
  // MR 2 · Charged pendulums (electrostatics + forces and energy)
  // =====================================================================
  const th = (15 * Math.PI) / 180, PL = 140, px = 220, py = 22;
  const sx = PL * Math.sin(th), sy = py + PL * Math.cos(th);
  FRQ.push({
    id: 'frq-u1-mr-2', unit: 1, type: 'MR', title: 'Two charged spheres on threads',
    stem: `Two identical small spheres, each of mass \\(m\\) and charge \\(+q\\), hang from insulating threads of length \\(L\\) attached to the same point. In equilibrium each thread makes an angle \\(\\theta\\) with the vertical, as shown (angle exaggerated).`,
    fig: svg(440, 200, line(160, py, 280, py, { c: 'var(--muted)', w: 3 }) + line(px, py, px - sx, sy) + line(px, py, px + sx, sy) +
      line(px, py, px, sy + 10, { c: 'var(--muted)', dash: true }) + lbl(px - 12, py + 50, 'θ', { size: 13 }) + lbl(px + 12, py + 50, 'θ', { size: 13 }) +
      lbl(px + sx / 2 + 12, py + 75, 'L', { a: 'start', size: 13 }) + chg(px - sx, sy, 1, 'm, +q', 11) + chg(px + sx, sy, 1, 'm, +q', 11)),
    parts: [
      { label: '(a)', points: 4,
        q: `(i) Draw a free-body diagram of the sphere on the right. (ii) Derive an expression for \\(q\\) in terms of \\(m\\), \\(L\\), \\(\\theta\\), and physical constants, as appropriate.`,
        rubric: [
          { pts: 1, text: 'FBD shows exactly three forces: tension along the thread (up and toward the pivot), gravitational force \\(mg\\) down, and the electric force horizontally away from the other sphere.' },
          { pts: 1, text: 'Uses the separation \\(r = 2L\\sin\\theta\\) in Coulomb’s law, \\(F_E = \\dfrac{kq^2}{(2L\\sin\\theta)^2}\\).' },
          { pts: 1, text: 'Writes both equilibrium components: \\(T\\cos\\theta = mg\\) and \\(T\\sin\\theta = F_E\\) (or directly \\(F_E = mg\\tan\\theta\\)).' },
          { pts: 1, text: 'Correct result \\(q = 2L\\sin\\theta\\sqrt{\\dfrac{mg\\tan\\theta}{k}}\\) (or equivalent).' },
        ],
        answer: svg(260, 170, `<circle cx="120" cy="95" r="5" style="fill:var(--text)"/>` + arr(120, 95, 98, 15, 'var(--accent)') + arr(120, 95, 120, 160, 'var(--neg)') + arr(120, 95, 200, 95, 'var(--pos)') +
            lbl(88, 18, 'T', { a: 'end' }) + lbl(128, 160, 'mg', { a: 'start' }) + lbl(204, 99, sub('F', 'E'), { a: 'start' })) +
          `\\[ T\\cos\\theta = mg, \\quad T\\sin\\theta = F_E \\;\\Rightarrow\\; F_E = mg\\tan\\theta \\]
\\[ \\frac{kq^2}{(2L\\sin\\theta)^2} = mg\\tan\\theta \\;\\Rightarrow\\; q = 2L\\sin\\theta\\,\\sqrt{\\frac{mg\\tan\\theta}{k}} \\]` },
      { label: '(b)', points: 2,
        q: `Calculate \\(q\\) if \\(m = 2.0\\ \\text{g}\\), \\(L = 0.50\\ \\text{m}\\), and \\(\\theta = 10^\\circ\\).`,
        rubric: [
          { pts: 1, text: 'Correct substitution consistent with part (a), with mass converted to \\(0.0020\\ \\text{kg}\\) (separation \\(0.174\\ \\text{m}\\), electric force \\(3.5\\times10^{-3}\\ \\text{N}\\)).' },
          { pts: 1, text: 'Answer \\(q \\approx 1.1\\times10^{-7}\\ \\text{C}\\) with units.' },
        ],
        answer: `\\[ r = 2(0.50)\\sin10^\\circ = 0.174\\ \\text{m}, \\quad F_E = (0.0020)(9.8)\\tan10^\\circ = 3.46\\times10^{-3}\\ \\text{N} \\]
\\[ q = r\\sqrt{\\frac{F_E}{k}} = 0.174\\sqrt{\\frac{3.46\\times10^{-3}}{9.0\\times10^{9}}} \\approx 1.1\\times10^{-7}\\ \\text{C} \\]` },
      { label: '(c)', points: 2,
        q: `The charge on the left sphere is doubled while the right sphere keeps charge \\(+q\\). A student claims: “Only the left sphere’s thread will swing out to a larger angle, because only that sphere got more charge.” Is the student correct? Justify your answer.`,
        rubric: [
          { pts: 1, text: 'States the student is incorrect: both threads move to the same, larger angle.' },
          { pts: 1, text: 'Justification uses Newton’s third law (the spheres exert equal-magnitude electric forces on each other) and that both spheres have the same mass, so the force diagrams are mirror images.' },
        ],
        answer: `<p>No. The electric forces the spheres exert on each other form a Newton’s third-law pair, so they are always equal in magnitude. Doubling one charge doubles the force on <em>both</em> spheres (\\(F = k(2q)(q)/r^2\\)). Since the masses are equal, each sphere’s force diagram is the mirror image of the other’s, and both threads settle at the same new, larger angle.</p>` },
      { label: '(d)', points: 2,
        q: `Return to the original charges. The left sphere is now held fixed and the right sphere is placed on a frictionless horizontal insulating surface at the original separation \\(r_0 = 2L\\sin\\theta\\), with no thread, and released from rest. Using the values from part (b), calculate its speed when it is very far away.`,
        rubric: [
          { pts: 1, text: 'Uses energy conservation: \\(\\dfrac{kq^2}{r_0} = \\dfrac{1}{2}mv^2\\) (initial electric potential energy becomes kinetic energy).' },
          { pts: 1, text: 'Answer \\(v \\approx 0.77\\ \\text{m/s}\\) (accept 0.75–0.80), or a value consistent with their \\(q\\).' },
        ],
        answer: `<p>All the initial electric potential energy becomes kinetic energy:</p>
\\[ \\frac{kq^2}{r_0} = \\tfrac12 mv^2 \\;\\Rightarrow\\; v = \\sqrt{\\frac{2kq^2}{mr_0}} = \\sqrt{\\frac{2F_E r_0}{m}} = \\sqrt{\\frac{2(3.46\\times10^{-3})(0.174)}{0.0020}} \\approx 0.77\\ \\text{m/s} \\]
<p>(Using \\(kq^2/r_0^2 = F_E\\) avoids re-rounding \\(q\\).)</p>` },
    ],
  });
})();
