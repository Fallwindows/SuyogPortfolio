// AP Physics 2 · Circuits — Test yourself. Question banks; the engine is learn-test-kit.js.
(function () {
  'use strict';
  const LESSONS = window.LESSONS || (window.LESSONS = []);
  const { num, svg, lbl, line, arr, dot } = window.PRTest;
  const E = 1.6e-19;

  // ---------- circuit-diagram helpers (theme-aware). Draw the wires first, then the parts on top:
  // each part masks the wire under it with the figure background. ----------
  const ST = 'fill:none;stroke:var(--text);stroke-width:2;stroke-linejoin:round';
  function W(...p) { let s = ''; for (let i = 0; i < p.length; i += 2) s += `${p[i]},${p[i + 1]} `; return `<polyline points="${s.trim()}" style="${ST}"/>`; }
  const box = (x1, y1, x2, y2) => W(x1, y1, x2, y1, x2, y2, x1, y2, x1, y1);
  const M = (x, y, w, h) => `<rect x="${x - w / 2}" y="${y - h / 2}" width="${w}" height="${h}" style="fill:var(--surface-2)"/>`;
  const node = (x, y) => `<circle cx="${x}" cy="${y}" r="3.5" style="fill:var(--text)"/>`;
  // side label for a part: h → above ('t') or below ('b'); v → right ('r') or left ('l')
  function side(x, y, o, s, lab, off) {
    if (!lab) return '';
    if (o === 'h') return lbl(x, s === 'b' ? y + off + 12 : y - off, lab);
    return lbl(s === 'l' ? x - off : x + off, y + 5, lab, { a: s === 'l' ? 'end' : 'start' });
  }
  function res(x, y, o, lab, s) {
    const z = [[-20, 0], [-16, -7], [-8, 7], [0, -7], [8, 7], [16, -7], [20, 0]];
    const pts = z.map(([a, b]) => (o === 'h' ? `${x + a},${y + b}` : `${x + b},${y + a}`)).join(' ');
    return (o === 'h' ? M(x, y, 40, 20) : M(x, y, 20, 40)) + `<polyline points="${pts}" style="${ST}"/>` + side(x, y, o, s, lab, 14);
  }
  // battery: long thin plate = + terminal. plus = −1 puts + on the left (h) or top (v).
  function batt(x, y, o, lab, s, plus = -1) {
    let t;
    if (o === 'h') {
      const xl = x + 4 * plus, xs = x - 4 * plus;
      t = M(x, y, 8, 34) + line(xl, y - 14, xl, y + 14) + line(xs, y - 7, xs, y + 7, { w: 4 }) + lbl(xl + 8 * plus, y - 14, '+', { size: 11 });
    } else {
      const yl = y + 4 * plus, ys = y - 4 * plus;
      t = M(x, y, 34, 8) + line(x - 14, yl, x + 14, yl) + line(x - 7, ys, x + 7, ys, { w: 4 }) + lbl(s === 'l' ? x + 20 : x - 20, yl + 4 * plus + 4, '+', { size: 11 });
    }
    return t + side(x, y, o, s, lab, 22);
  }
  function cap(x, y, o, lab, s) {
    const t = o === 'h'
      ? M(x, y, 8, 30) + line(x - 4, y - 13, x - 4, y + 13) + line(x + 4, y - 13, x + 4, y + 13)
      : M(x, y, 30, 8) + line(x - 13, y - 4, x + 13, y - 4) + line(x - 13, y + 4, x + 13, y + 4);
    return t + side(x, y, o, s, lab, 20);
  }
  function bulb(x, y, lab, lx = 0, ly = -20) {
    const d = 8;
    return `<circle cx="${x}" cy="${y}" r="13" style="fill:var(--surface-2);stroke:var(--text);stroke-width:2"/>` +
      line(x - d, y - d, x + d, y + d, { w: 1.5 }) + line(x - d, y + d, x + d, y - d, { w: 1.5 }) + (lab ? lbl(x + lx, y + ly + 5, lab) : '');
  }
  const meter = (x, y, ch) => `<circle cx="${x}" cy="${y}" r="12" style="fill:var(--surface-2);stroke:var(--text);stroke-width:2"/>` + lbl(x, y + 5, ch, { size: 13, w: 700 });
  function sw(x, y, o, closed, lab = 'S') {
    if (o === 'h') {
      return M(x, y, 28, 10) + node(x - 14, y) + node(x + 14, y) + line(x - 14, y, closed ? x + 14 : x + 10, closed ? y : y - 14) + lbl(x, y - (closed ? 10 : 20), lab, { size: 12 });
    }
    return M(x, y, 10, 28) + node(x, y - 14) + node(x, y + 14) + line(x, y + 14, closed ? x : x + 14, closed ? y - 14 : y - 10) + lbl(x + 26, y + 5, lab, { size: 12 });
  }
  const gnd = (x, y) => line(x, y, x, y + 10) + line(x - 10, y + 10, x + 10, y + 10) + line(x - 6, y + 14, x + 6, y + 14) + line(x - 2, y + 18, x + 2, y + 18);
  function axes(x0, y0, x1, y1, xl, yl) {
    return arr(x0, y0, x1, y0, 'var(--muted)') + arr(x0, y0, x0, y1, 'var(--muted)') + lbl(x1 - 4, y0 + 18, xl, { size: 12, a: 'end' }) + lbl(x0 - 8, y1 + 6, yl, { size: 12, a: 'end' });
  }

  // ---------- shared figures ----------
  // Bulb A in series with the battery, then B ∥ C (∥ D)
  function abcFig(withD) {
    const xr = withD ? 380 : 300;
    return svg(withD ? 420 : 340, 180, W(40, 30, xr, 30) + W(40, 150, xr, 150) + W(40, 30, 40, 150) + W(200, 30, 200, 150) + W(300, 30, 300, 150) + (withD ? W(380, 30, 380, 150) : '') +
      batt(40, 90, 'v', 'ε', 'r') + bulb(120, 30, 'A', 0, 28) + bulb(200, 90, 'B', 24, 0) + bulb(300, 90, 'C', 24, 0) + (withD ? bulb(380, 90, 'D', 24, 0) : '') +
      node(200, 30) + node(200, 150) + node(300, 30) + node(300, 150));
  }
  const FIG_ABC = abcFig(false), FIG_ABCD = abcFig(true);
  // A on top, B ∥ C, switch S open on the bottom wire. Variant with resistors.
  function rcFig(bulbs) {
    return svg(380, 185, W(40, 30, 310, 30) + W(40, 150, 310, 150) + W(40, 30, 40, 150) + W(220, 30, 220, 150) + W(310, 30, 310, 150) +
      batt(40, 90, 'v', 'ε', 'r') + (bulbs ? bulb(130, 30, 'A', 0, 28) + bulb(220, 90, 'B', 24, 0) : res(130, 30, 'h', 'R') + res(220, 90, 'v', '2R', 'r')) +
      cap(310, 90, 'v', 'C', 'r') + sw(130, 150, 'h', bulbs ? false : true) + node(220, 30) + node(220, 150));
  }
  const FIG_RC_BULBS = rcFig(true), FIG_RC_RES = rcFig(false);
  function curve(x0, y0, f) { let s = ''; for (let i = 0; i <= 30; i++) { const t = i / 30; s += `${(x0 + 80 * t).toFixed(1)},${(y0 - 62 * f(t)).toFixed(1)} `; } return `<polyline points="${s.trim()}" style="fill:none;stroke:var(--accent);stroke-width:2.5"/>`; }
  const FIG_GRAPHS = svg(420, 135, [[1, (t) => 1 - Math.exp(-4 * t)], [2, (t) => Math.exp(-4 * t)], [3, (t) => 1 - t], [4, (t) => t]].map(([n, f], i) => {
    const x0 = 18 + 102 * i, y0 = 95;
    return axes(x0, y0, x0 + 88, 22, 't', '') + curve(x0, y0 - 1, f) + lbl(x0 + 44, 124, `Graph ${n}`, { size: 12 });
  }).join(''));
  const FIG_MULTI = (e1, e2, r1, r2, r3, cur) => svg(390, 200, W(50, 30, 330, 30) + W(50, 170, 330, 170) + W(50, 30, 50, 170) + W(190, 30, 190, 170) + W(330, 30, 330, 170) +
    res(50, 68, 'v', r1, 'l') + batt(50, 128, 'v', e1, 'l') + res(190, 95, 'v', r3, 'r') + res(330, 68, 'v', r2, 'r') + batt(330, 128, 'v', e2, 'r') + node(190, 30) + node(190, 170) +
    (cur ? arr(78, 30, 118, 30, 'var(--accent)') + lbl(98, 22, 'I₁', { size: 12, c: 'var(--accent)' }) + arr(302, 30, 262, 30, 'var(--accent)') + lbl(282, 22, 'I₂', { size: 12, c: 'var(--accent)' }) +
      arr(190, 128, 190, 160, 'var(--accent)') + lbl(202, 150, 'I₃', { size: 12, c: 'var(--accent)', a: 'start' }) : ''));

  // =====================================================================
  // No-calculator bank: conceptual and proportional reasoning (AP style)
  // =====================================================================
  const NOCALC = [
    { kind: 'Conceptual', topic: 'Current', lesson: 'u2-current',
      fig: svg(360, 165, box(50, 45, 310, 140) + batt(50, 92, 'v', 'ε', 'r') + bulb(140, 45, 'A', 0, 28) + bulb(230, 45, 'B', 0, 28) + dot(95, 45, 'P') + dot(185, 45, 'Q') + dot(275, 45, 'R')),
      q: 'Two different bulbs, A and B, are connected in series with a battery. Conventional current flows clockwise. How do the currents at points P, Q and R compare?',
      opts: ['I_P = I_Q = I_R', 'I_P > I_Q > I_R', 'I_P < I_Q < I_R', 'I_P > I_Q = I_R'], ans: 0,
      why: 'Charge is conserved and a series circuit has only one path, so the same current passes every point. Bulbs transfer energy from the charges; they do not use up charge.' },
    { kind: 'Proportional', topic: 'Current', lesson: 'u2-current',
      q: 'A steady current I carries charge Q past a point in a wire in time t. If the current is tripled, how much charge passes the point in time t/2?',
      opts: ['3Q/2', '6Q', '2Q/3', 'Q/6'], ans: 0,
      why: 'Q = IΔt. Three times the current for half the time gives 3 × ½ = 3/2 as much charge.' },
    { kind: 'Conceptual', topic: 'Emf', lesson: 'u2-emf',
      q: 'A battery has an emf of 9 V. Which statement correctly describes what this means?',
      opts: ['The battery does 9 J of work on each coulomb of charge that passes through it.', 'The battery pushes 9 C of charge through the circuit every second.', 'The battery always delivers a current of 9 A, whatever is connected to it.', 'The battery stores a total of 9 J of energy.'], ans: 0,
      why: 'Emf is energy per charge: 9 V = 9 J/C. The current depends on the resistance connected, and the total stored energy depends on how much charge the battery can move before it runs down.' },
    { kind: 'Proportional', topic: 'Resistance', lesson: 'u2-resistance',
      q: 'Wire Y is made of the same material as wire X, but has twice the length and twice the diameter. How does the resistance of Y compare with that of X?',
      opts: ['R_Y = R_X/2', 'R_Y = R_X', 'R_Y = 2R_X', 'R_Y = R_X/4'], ans: 0,
      why: 'R = ρL/A. Doubling the diameter quadruples the area (A = πd²/4). Twice the length over four times the area gives 2/4 = 1/2.' },
    { kind: 'Proportional', topic: 'Resistance', lesson: 'u2-resistance',
      q: 'A metal wire of resistance R is stretched uniformly until its length doubles. Its volume does not change. What is its new resistance?',
      opts: ['4R', '2R', 'R', '8R'], ans: 0,
      why: 'Same volume with twice the length means half the cross-sectional area. R = ρL/A gets a factor 2 from L and another 2 from A: 4R.' },
    { kind: 'Conceptual', topic: 'Ohm\'s law', lesson: 'u2-ohm',
      fig: svg(310, 190, axes(45, 160, 285, 20, 'ΔV', 'I') + `<line x1="45" y1="160" x2="255" y2="42" style="stroke:var(--accent);stroke-width:2.5"/><path d="M 45 160 Q 105 72 255 74" style="fill:none;stroke:var(--warn);stroke-width:2.5"/>` + lbl(263, 42, 'X', { a: 'start' }) + lbl(263, 78, 'Y', { a: 'start' })),
      q: 'The graph shows current versus potential difference for two devices, X and Y. Which claim is correct?',
      opts: ['X is ohmic, and the resistance of Y increases as ΔV increases.', 'Both are ohmic, because the current increases with ΔV for both.', 'X is ohmic, and the resistance of Y decreases as ΔV increases.', 'Y is ohmic, and X\'s resistance increases because its current keeps rising.'], ans: 0,
      why: 'X is a straight line through the origin, so ΔV/I is constant: ohmic. For Y the current grows more and more slowly, so R = ΔV/I gets larger, like a bulb filament heating up.' },
    { kind: 'Proportional', topic: 'Ohm\'s law', lesson: 'u2-ohm',
      q: 'On a graph of potential difference ΔV (vertical) versus current I (horizontal), the line for resistor 1 is twice as steep as the line for resistor 2. The two resistors are connected in parallel across a battery. How do the powers they dissipate compare?',
      opts: ['P₁ = P₂/2', 'P₁ = 2P₂', 'P₁ = 4P₂', 'P₁ = P₂'], ans: 0,
      why: 'The slope of ΔV vs I is R, so R₁ = 2R₂. In parallel both have the same ΔV, and P = ΔV²/R, so the larger resistor dissipates half as much.' },
    { kind: 'Conceptual', topic: 'Power', lesson: 'u2-power',
      q: 'A 60 W bulb and a 100 W bulb (both rated for 120 V) are connected in series to a 120 V outlet. Which bulb is brighter?',
      opts: ['The 60 W bulb, because it has more resistance and the same current', 'The 100 W bulb, because it has the higher power rating', 'They are equally bright, because they carry the same current', 'The 100 W bulb, because it has more resistance'], ans: 0,
      why: 'From R = ΔV²/P at the rated voltage, the 60 W bulb has the larger resistance. In series both carry the same current, so P = I²R is larger for the 60 W bulb. The ratings only apply when each bulb gets the full 120 V.' },
    { kind: 'Proportional', topic: 'Power', lesson: 'u2-power',
      q: 'A resistor dissipates power P when connected to an ideal battery. It is moved to an ideal battery with twice the emf. It now dissipates…',
      opts: ['4P', '2P', 'P', 'P/2'], ans: 0,
      why: 'P = ΔV²/R. The resistance is unchanged, so doubling ΔV gives 2² = 4 times the power (the current doubles and so does the voltage).' },
    { kind: 'Proportional', topic: 'Power', lesson: 'u2-power',
      q: 'A heater coil dissipates power P when plugged into an outlet with a fixed potential difference. The coil is cut into two equal halves, and the halves are connected in parallel to the same outlet. The total power is now…',
      opts: ['4P', 'P', '2P', 'P/4'], ans: 0,
      why: 'Each half has R/2; two in parallel give R/4. With ΔV fixed, P = ΔV²/R, so a quarter of the resistance gives four times the power.' },
    { kind: 'Proportional', topic: 'Power', lesson: 'u2-power',
      q: 'Three identical bulbs are used with two identical ideal batteries. Bulb X alone is connected to one battery. Bulbs Y and Z are connected in series to the other. What is the ratio P_X / P_Y?',
      opts: ['4', '2', '1', '1/2'], ans: 0,
      why: 'Y gets half the battery voltage. P = ΔV²/R, so Y dissipates (½)² = ¼ of what X does. P_X/P_Y = 4.' },
    { kind: 'Conceptual', topic: 'Series', lesson: 'u2-series',
      q: 'Three identical bulbs are in series with an ideal battery. A fourth identical bulb is added in series. What happens to the original three bulbs?',
      opts: ['Each gets dimmer, because the equivalent resistance increases and the current decreases.', 'They stay equally bright, because each still gets the full battery voltage.', 'Each gets brighter, because the battery now delivers more power.', 'Only the bulb next to the new one gets dimmer.'], ans: 0,
      why: 'In series the resistances add, so R_eq goes from 3R to 4R and the current drops to 3/4 of its value. Each bulb\'s power I²R falls, and all of them change together.' },
    { kind: 'Proportional', topic: 'Series', lesson: 'u2-series',
      q: 'Resistors of R, 2R and 3R are connected in series to a battery. What fraction of the battery\'s potential difference is across the 2R resistor?',
      opts: ['1/3', '1/2', '2/3', '1/6'], ans: 0,
      why: 'Same current through each, so ΔV ∝ R. The 2R resistor has 2 parts out of 1 + 2 + 3 = 6: 2/6 = 1/3.' },
    { kind: 'Conceptual', topic: 'Parallel', lesson: 'u2-parallel',
      fig: svg(340, 175, W(40, 30, 300, 30) + W(40, 150, 300, 150) + W(40, 30, 40, 150) + W(170, 30, 170, 150) + W(300, 30, 300, 150) +
        batt(40, 90, 'v', 'ε', 'r') + bulb(170, 90, 'A', 24, 0) + bulb(300, 90, 'B', 24, 0) + sw(235, 30, 'h', true) + node(170, 30) + node(170, 150)),
      q: 'Identical bulbs A and B are connected to an ideal battery as shown, with switch S closed. What happens when S is opened?',
      opts: ['A stays equally bright, and the current from the battery decreases.', 'A gets brighter, because it now receives all of the current.', 'A gets dimmer, and the current from the battery decreases.', 'A stays equally bright, and the current from the battery is unchanged.'], ans: 0,
      why: 'A is connected directly across the ideal battery either way, so its ΔV, current and brightness do not change. The battery no longer supplies B\'s branch, so its total current drops by half.' },
    { kind: 'Proportional', topic: 'Parallel', lesson: 'u2-parallel',
      q: 'Resistors R and 2R are connected in parallel to a battery. What is the ratio of the power in R to the power in 2R?',
      opts: ['2', '1/2', '4', '1'], ans: 0,
      why: 'Parallel branches have the same ΔV. P = ΔV²/R, so the smaller resistance dissipates more: twice as much.' },
    { kind: 'Conceptual', topic: 'Brightness', lesson: 'u2-brightness', fig: FIG_ABC,
      q: 'Three identical bulbs are connected to an ideal battery as shown. Rank the brightness of the bulbs.',
      opts: ['A > B = C', 'A = B = C', 'B = C > A', 'A < B < C'], ans: 0,
      why: 'All of the battery current goes through A, then splits equally between the identical bulbs B and C. A carries twice the current of B or C, so it is brightest.' },
    { kind: 'Conceptual', topic: 'Brightness', lesson: 'u2-brightness', fig: FIG_ABC,
      q: 'In the circuit shown, bulb C is unscrewed (removed). What happens to the brightness of A and B?',
      opts: ['A gets dimmer and B gets brighter.', 'A gets brighter and B gets dimmer.', 'Both get brighter.', 'A stays the same and B gets brighter.'], ans: 0,
      why: 'Removing C raises R_eq (from 1.5R to 2R), so the battery current through A drops: A dims. ΔV_A falls from 2ε/3 to ε/2, so by the loop rule ΔV_B rises from ε/3 to ε/2: B brightens.' },
    { kind: 'Conceptual', topic: 'Brightness', lesson: 'u2-brightness', fig: FIG_ABCD,
      q: 'Four identical bulbs are connected to an ideal battery as shown. Bulb D is now added in parallel with B and C (as drawn), compared with the circuit that had only B and C. What happens to A and B?',
      opts: ['A gets brighter and B gets dimmer.', 'A gets dimmer and B gets brighter.', 'A gets brighter and B stays the same.', 'Both stay the same, because D is in parallel.'], ans: 0,
      why: 'Another parallel branch lowers R_eq (from 3R/2 to 4R/3), so the battery current through A rises: A brightens. A then takes more of the battery voltage (3ε/4 instead of 2ε/3), leaving less for the parallel group (ε/4 instead of ε/3): B dims.' },
    { kind: 'Proportional', topic: 'Combination circuits', lesson: 'u2-combination',
      fig: svg(360, 165, W(30, 85, 110, 85) + W(110, 85, 110, 45, 290, 45, 290, 85) + W(110, 85, 110, 128, 290, 128, 290, 85) + W(290, 85, 330, 85) +
        res(68, 85, 'h', 'R') + res(165, 45, 'h', 'R') + res(235, 45, 'h', 'R') + res(200, 128, 'h', 'R', 'b') + node(110, 85) + node(290, 85) + dot(30, 85, 'a') + dot(330, 85, 'b')),
      q: 'Four identical resistors R are connected as shown. What is the equivalent resistance between a and b?',
      opts: ['5R/3', '4R', '2R/3', '3R/4'], ans: 0,
      why: 'The top branch is 2R, in parallel with R: (2R·R)/(3R) = 2R/3. Add the R in series: 2R/3 + R = 5R/3.' },
    { kind: 'Conceptual', topic: 'Combination circuits', lesson: 'u2-combination',
      fig: svg(360, 175, box(40, 30, 240, 150) + W(240, 30, 320, 30, 320, 150, 240, 150) + batt(40, 90, 'v', 'ε', 'r') + bulb(140, 30, 'A', 0, 28) + bulb(240, 90, 'B', -24, 0) + sw(320, 90, 'v', false) + node(240, 30) + node(240, 150)),
      q: 'Identical bulbs A and B are connected to an ideal battery. A switch S is connected in parallel with B, as shown. What happens when S is closed?',
      opts: ['B goes out and A gets brighter.', 'Both bulbs go out, because the switch creates a short circuit.', 'B goes out and A stays the same brightness.', 'Both bulbs stay the same, because the switch has no resistance.'], ans: 0,
      why: 'The closed switch is a zero-resistance path around B, so ΔV_B = 0 and B goes out. The circuit is now just A across the battery: A gets the full ε instead of ε/2, so it is four times as bright.' },
    { kind: 'Conceptual', topic: 'Junction rule', lesson: 'u2-junction',
      fig: svg(320, 175, W(40, 85, 280, 85) + W(160, 15, 160, 160) + node(160, 85) + arr(62, 85, 108, 85, 'var(--accent)') + lbl(85, 76, '3 A', { size: 12 }) + arr(160, 22, 160, 62, 'var(--accent)') + lbl(172, 46, '4 A', { size: 12, a: 'start' }) +
        arr(160, 108, 160, 150, 'var(--accent)') + lbl(172, 134, '2 A', { size: 12, a: 'start' }) + arr(262, 85, 214, 85, 'var(--accent)') + lbl(238, 76, 'I', { size: 13 })),
      q: 'Four wires meet at a junction. A student draws the unknown current I pointing into the junction, as shown, and the junction rule gives I = −5 A. What does this mean?',
      opts: ['A current of 5 A flows out of the junction to the right.', 'A current of 5 A flows into the junction from the right.', 'The junction rule has been violated, so a current must be wrong.', 'A current of 9 A flows out of the junction to the right.'], ans: 0,
      why: 'Charge is conserved: in = out. 3 + 4 + I = 2 gives I = −5 A. A negative answer just means the guessed direction was backwards: 5 A actually leaves to the right (in: 7 A, out: 2 + 5 = 7 A).' },
    { kind: 'Conceptual', topic: 'Loop rule', lesson: 'u2-loop-rule',
      q: 'Kirchhoff\'s loop rule says the potential differences around any closed loop add to zero. Which principle does this rule express?',
      opts: ['Conservation of energy: a charge that returns to its starting point has the same electric potential energy it started with.', 'Conservation of charge: the current into any point equals the current out.', 'Ohm\'s law: the potential difference across every component is proportional to its current.', 'Newton\'s third law: the battery pushes on the charges as hard as they push back.'], ans: 0,
      why: 'Potential is a property of position. Go around a loop and you are back at the same point, at the same V, so the gains (batteries) and drops must cancel. The junction rule is the one that comes from charge conservation.' },
    { kind: 'Conceptual', topic: 'Multiloop circuits', lesson: 'u2-multiloop', fig: FIG_MULTI('ε₁', 'ε₂', 'R₁', 'R₂', 'R₃', true),
      q: 'In the circuit shown, the currents are defined by the arrows (I₁ and I₂ flow into the top junction, I₃ flows down through R₃). Which equation is correct?',
      opts: ['ε₁ − I₁R₁ − I₃R₃ = 0', 'ε₁ + ε₂ − I₁R₁ − I₂R₂ = 0', 'I₁ = I₂ + I₃', 'ε₁ − I₁R₁ + I₃R₃ = 0'], ans: 0,
      why: 'Walk the left loop clockwise: up through ε₁ (− to +) gains ε₁, through R₁ with I₁ drops I₁R₁, down through R₃ with I₃ drops I₃R₃. The outer loop has ε₁ and ε₂ opposing (ε₁ − I₁R₁ + I₂R₂ − ε₂ = 0), and the junction rule is I₁ + I₂ = I₃.' },
    { kind: 'Conceptual', topic: 'Internal resistance', lesson: 'u2-internal-resistance',
      q: 'A real battery (emf ε, internal resistance r) is connected to an external resistor R. R is then decreased. What happens to the current and to the terminal voltage?',
      opts: ['The current increases and the terminal voltage decreases.', 'The current increases and the terminal voltage stays equal to ε.', 'The current decreases and the terminal voltage increases.', 'Both increase.'], ans: 0,
      why: 'I = ε/(R + r) rises when R falls. The terminal voltage is ε − Ir, so a larger current means a larger drop inside the battery and a lower terminal voltage.' },
    { kind: 'Proportional', topic: 'Internal resistance', lesson: 'u2-internal-resistance',
      q: 'A battery with emf ε and internal resistance r is connected to an external resistor of resistance r, so the terminal voltage is ε/2. The external resistor is replaced with one of resistance 3r. The terminal voltage becomes…',
      opts: ['3ε/4', '3ε/2', 'ε/4', 'ε'], ans: 0,
      why: 'The external resistor and r act like a voltage divider: ΔV_terminal = εR/(R + r) = ε(3r)/(4r) = 3ε/4. It approaches ε only as R becomes much larger than r.' },
    { kind: 'Conceptual', topic: 'Internal resistance', lesson: 'u2-internal-resistance',
      fig: svg(310, 195, axes(55, 160, 290, 20, 'I (A)', 'ΔV (V)') + `<line x1="55" y1="45" x2="245" y2="160" style="stroke:var(--accent);stroke-width:2.5"/>` + lbl(47, 50, '9', { size: 12, a: 'end' }) + lbl(245, 178, '3', { size: 12 }) + lbl(55, 178, '0', { size: 12 })),
      q: 'A student measures the terminal voltage of a battery for several different currents and plots the line shown. What are the emf and internal resistance of the battery?',
      opts: ['ε = 9 V, r = 3 Ω', 'ε = 3 V, r = 9 Ω', 'ε = 9 V, r = 1/3 Ω', 'ε = 27 V, r = 3 Ω'], ans: 0,
      why: 'ΔV = ε − Ir. The vertical intercept (I = 0, no drop inside) is the emf, 9 V. The slope is −r: −9 V/3 A = −3 Ω, so r = 3 Ω.' },
    { kind: 'Conceptual', topic: 'Internal resistance', lesson: 'u2-internal-resistance',
      q: 'Two identical bulbs are connected in parallel to a battery that has internal resistance. A third identical bulb is added in parallel. What happens to the two original bulbs?',
      opts: ['They dim slightly, because the larger total current causes a larger potential drop inside the battery.', 'They stay exactly the same, because each parallel bulb always gets the full emf.', 'They get brighter, because the equivalent resistance of the circuit decreases.', 'They go out, because the new bulb takes all of the current.'], ans: 0,
      why: 'Adding a branch lowers the external resistance, so the battery current rises. More current means more voltage lost across r, so the terminal voltage across every bulb falls a little. With an ideal battery (r = 0) they would not change.' },
    { kind: 'Conceptual', topic: 'Meters', lesson: 'u2-meters',
      q: 'Identical bulbs A and B are in series with a battery. A student mistakenly connects an ideal ammeter in parallel across bulb B. What happens?',
      opts: ['B goes out and A gets brighter.', 'Both bulbs go out, because the ammeter blocks the current.', 'Nothing changes, and the ammeter reads the current in B.', 'B goes out and A stays the same brightness.'], ans: 0,
      why: 'An ideal ammeter has zero resistance, so it short-circuits B: the current bypasses B entirely. The total resistance falls to that of A alone, so the current and A\'s brightness increase.' },
    { kind: 'Conceptual', topic: 'Meters', lesson: 'u2-meters',
      q: 'A student connects a battery, a bulb and an ideal voltmeter all in series. What does the student observe?',
      opts: ['The bulb does not light, and the voltmeter reads about the battery\'s emf.', 'The bulb lights normally, and the voltmeter reads the voltage across the bulb.', 'The bulb lights normally, and the voltmeter reads zero.', 'The voltmeter is damaged by the large current through it.'], ans: 0,
      why: 'An ideal voltmeter has infinite resistance, so in series it acts as an open circuit: essentially no current, so the bulb is dark. With no current there is no drop across the bulb, so the whole emf appears across the meter.' },
    { kind: 'Proportional', topic: 'Meters', lesson: 'u2-meters',
      fig: svg(380, 180, box(40, 30, 280, 150) + W(280, 50, 350, 50, 350, 130, 280, 130) + batt(40, 90, 'v', '12 V', 'r') + meter(110, 30, 'A') + res(195, 30, 'h', '2 Ω') + res(280, 90, 'v', '4 Ω', 'l') + meter(350, 90, 'V') + node(280, 50) + node(280, 130)),
      q: 'An ideal ammeter and an ideal voltmeter are connected as shown. What do they read?',
      opts: ['2 A and 8 V', '2 A and 4 V', '3 A and 12 V', '6 A and 12 V'], ans: 0,
      why: 'The ideal meters do not change the circuit: 2 Ω and 4 Ω in series give 6 Ω, so I = 12/6 = 2 A everywhere. The voltmeter is across the 4 Ω resistor: ΔV = (2 A)(4 Ω) = 8 V, two-thirds of the battery voltage.' },
    { kind: 'Proportional', topic: 'Potential at points', lesson: 'u2-potential-points',
      fig: svg(340, 185, box(50, 30, 270, 150) + batt(50, 90, 'v', '12 V', 'l') + res(160, 30, 'h', 'R') + res(270, 90, 'v', '2R', 'r') + gnd(50, 150) + dot(270, 30, 'P')),
      q: 'The negative terminal of the 12 V battery is grounded, as shown. What is the electric potential at point P?',
      opts: ['8 V', '4 V', '12 V', '6 V'], ans: 0,
      why: 'Current leaves the + terminal at 12 V and drops through R first. ΔV splits 1 : 2, so R takes 4 V and P is at 12 − 4 = 8 V. Check: the 2R resistor drops the remaining 8 V down to the grounded 0 V.' },
    { kind: 'Conceptual', topic: 'Potential at points', lesson: 'u2-potential-points',
      q: 'In a working circuit, the ground connection is moved from the battery\'s negative terminal to a different point in the circuit. Which statement is correct?',
      opts: ['The potential at each point changes, but every potential difference and current stays the same.', 'The currents change, because ground is where current leaves the circuit.', 'All the potentials and all the potential differences change.', 'Nothing changes, including the potential at each point.'], ans: 0,
      why: 'Ground just chooses which point is called 0 V. Every potential shifts by the same amount, so differences, currents and brightnesses are unaffected (no current flows into a single ground connection).' },
    { kind: 'Conceptual', topic: 'Potential at points', lesson: 'u2-potential-points',
      fig: svg(380, 190, W(40, 30, 320, 30) + W(40, 160, 320, 160) + W(40, 30, 40, 160) + W(190, 30, 190, 160) + W(320, 30, 320, 160) + batt(40, 95, 'v', '12 V', 'r') +
        res(190, 62, 'v', 'R', 'l') + res(190, 128, 'v', '2R', 'l') + res(320, 62, 'v', '2R', 'r') + res(320, 128, 'v', 'R', 'r') + node(190, 95) + node(320, 95) + lbl(202, 99, 'X', { a: 'start' }) + lbl(308, 99, 'Y', { a: 'end' }) +
        node(190, 30) + node(190, 160)),
      q: 'Points X and Y are between the resistors in two parallel branches, as shown. A bulb is connected between X and Y. Which statement is correct?',
      opts: ['V_X > V_Y, so current flows through the bulb from X to Y.', 'V_X = V_Y, so no current flows, because both points are halfway down their branches.', 'V_Y > V_X, so current flows through the bulb from Y to X.', 'V_X > V_Y, but no current flows, because the branches are in parallel.'], ans: 0,
      why: 'Before the bulb is added, the top of each branch is at 12 V. The left branch drops only 1/3 of 12 V across R, so V_X = 8 V; the right drops 2/3 across 2R, so V_Y = 4 V. Current flows from high to low potential: X to Y.' },
    { kind: 'Proportional', topic: 'Capacitor combinations', lesson: 'u2-capacitor-combos',
      q: 'Capacitors C and 2C are connected in series to a battery and fully charged. How do the energies they store compare?',
      opts: ['C stores twice as much energy as 2C.', '2C stores twice as much energy as C.', 'They store equal energy, because they have equal charge.', '2C stores four times as much energy as C.'], ans: 0,
      why: 'In series both capacitors have the same charge Q. U = Q²/2C, so the smaller capacitance stores more: C stores twice as much (it also has twice the voltage).' },
    { kind: 'Proportional', topic: 'Capacitor combinations', lesson: 'u2-capacitor-combos',
      fig: svg(340, 150, W(30, 70, 100, 70) + W(100, 70, 100, 35, 180, 35, 180, 70) + W(100, 70, 100, 105, 180, 105, 180, 70) + W(180, 70, 300, 70) +
        cap(140, 35, 'h', 'C') + cap(140, 105, 'h', 'C', 'b') + cap(240, 70, 'h', 'C') + node(100, 70) + node(180, 70) + dot(30, 70, 'a') + dot(300, 70, 'b')),
      q: 'Three identical capacitors C are connected as shown. What is the equivalent capacitance between a and b?',
      opts: ['2C/3', '3C', '3C/2', 'C/3'], ans: 0,
      why: 'Parallel capacitances add: 2C. That is in series with C: 1/C_eq = 1/2C + 1/C = 3/2C, so C_eq = 2C/3. (Capacitors combine the opposite way from resistors.)' },
    { kind: 'Proportional', topic: 'Capacitor combinations', lesson: 'u2-capacitor-combos',
      q: 'Capacitors C and 3C are connected in parallel to a battery and fully charged. Which statement is correct?',
      opts: ['They have the same ΔV, and 3C holds three times as much charge.', 'They hold the same charge, and C has three times the ΔV.', 'They have the same ΔV and hold the same charge.', 'They have the same ΔV, and C holds three times as much charge.'], ans: 0,
      why: 'Parallel components share the same two nodes, so ΔV is the same. Q = CΔV, so the charge is proportional to C: 3C holds three times as much.' },
    { kind: 'Conceptual', topic: 'RC circuits', lesson: 'u2-rc', fig: FIG_RC_BULBS,
      q: 'The capacitor is initially uncharged and A and B are identical bulbs. Switch S is closed. Which best describes what happens?',
      opts: ['A is bright at first and then dims; B is off at first, then lights; long after, A and B are equally bright.', 'A and B are equally bright at first; then B goes out as the capacitor charges.', 'A lights and stays the same; B never lights, because the capacitor blocks the current.', 'Both are off at first, and both light once the capacitor is fully charged.'], ans: 0,
      why: 'An empty capacitor acts like a wire, shorting B: only A is lit, carrying ε/R. When fully charged, the capacitor acts like a break, so A and B are in series, each with ε/2R: equally bright, and A is dimmer than at first.' },
    { kind: 'Proportional', topic: 'RC circuits', lesson: 'u2-rc', fig: FIG_RC_RES,
      q: 'Switch S has been closed for a long time. What is the charge on the capacitor?',
      opts: ['2Cε/3', 'Cε/3', 'Cε', 'zero, because no current flows in the capacitor\'s branch'], ans: 0,
      why: 'In steady state the capacitor branch carries no current, so the current ε/3R flows through R and 2R. The capacitor is in parallel with 2R, so ΔV_C = (ε/3R)(2R) = 2ε/3 and Q = CΔV = 2Cε/3.' },
    { kind: 'Proportional', topic: 'RC circuits', lesson: 'u2-rc',
      q: 'An uncharged capacitor is charged by a battery through a resistor. The resistor is replaced by one with twice the resistance and the experiment is repeated. Compared with before…',
      opts: ['the final charge is the same, and it takes twice as long to reach half of it', 'the final charge is halved, and it takes the same time to reach half of it', 'the final charge is the same, and it takes half as long to reach half of it', 'the final charge doubles, and it takes twice as long to reach half of it'], ans: 0,
      why: 'The final charge is Q = Cε, which does not involve R. The time scale is τ = RC, so doubling R doubles every charging time (the initial current ε/R is halved).' },
    { kind: 'Conceptual', topic: 'RC circuits', lesson: 'u2-rc', fig: FIG_GRAPHS,
      q: 'An uncharged capacitor is connected in series with a resistor and a battery at t = 0. Which graph best shows the current in the resistor as a function of time?',
      opts: ['Graph 2', 'Graph 1', 'Graph 3', 'Graph 4'], ans: 0,
      why: 'The current starts at its maximum, ε/R, because the empty capacitor has no voltage. As the capacitor charges, less voltage is left for the resistor, so the current falls quickly at first, then more slowly toward zero: a decaying curve, not a straight line.' },
    { kind: 'Conceptual', topic: 'RC circuits', lesson: 'u2-rc', fig: FIG_GRAPHS,
      q: 'An uncharged capacitor is connected in series with a resistor and a battery at t = 0. Which graph best shows the charge on the capacitor as a function of time?',
      opts: ['Graph 1', 'Graph 2', 'Graph 3', 'Graph 4'], ans: 0,
      why: 'The charge grows fastest at first, when the current is largest, then levels off at Cε as the current dies away. A straight line (graph 4) would need a constant current.' },
  ];

  // =====================================================================
  // Calculation bank: randomized numbers, typed answers, worked solutions.
  // =====================================================================
  const par = (a, b) => (a * b) / (a + b);
  const CALC = [
    (r) => { const ImA = r.pick([20, 50, 150, 250, 400, 800]), t = r.pick([5, 10, 30, 60]);
      const N = (ImA / 1000) * t / E;
      return { topic: 'Current', lesson: 'u2-current', q: `A wire carries a steady current of ${ImA} mA for ${t} s. How many electrons pass a point in the wire?`, unit: 'electrons', ans: N,
        sol: `ΔQ = IΔt = (${ImA / 1000} A)(${t} s) = ${num((ImA / 1000) * t)} C. N = ΔQ/e = ${num((ImA / 1000) * t)}/(1.6×10<sup>−19</sup>) = <b>${num(N)}</b> electrons.` }; },
    (r) => { const [mat, rho] = r.pick([['copper', 1.7e-8], ['aluminum', 2.8e-8], ['nichrome', 1.1e-6]]), L = r.pick([2, 5, 10, 20]), d = r.pick([0.5, 1.0, 1.5, 2.0]);
      const A = Math.PI * Math.pow((d / 2) * 1e-3, 2), R = (rho * L) / A;
      return { topic: 'Resistance', lesson: 'u2-resistance', q: `A ${mat} wire (ρ = ${num(rho)} Ω·m) is ${L} m long and has a diameter of ${d} mm. What is its resistance?`, unit: 'Ω', ans: R,
        sol: `A = π(d/2)² = π(${(d / 2)}×10<sup>−3</sup>)² = ${num(A)} m². R = ρL/A = (${num(rho)})(${L})/(${num(A)}) = <b>${num(R)} Ω</b>.` }; },
    (r) => { const P = r.pick([40, 60, 75, 100]), V2 = r.pick([30, 60, 90]);
      const R = (120 * 120) / P, P2 = (V2 * V2) / R;
      return { topic: 'Power', lesson: 'u2-power', q: `A bulb is rated ${P} W at 120 V. Assuming its resistance stays constant, what power does it dissipate when connected to ${V2} V?`, unit: 'W', ans: P2,
        sol: `First the resistance: R = ΔV²/P = 120²/${P} = ${num(R)} Ω. Then P = ΔV²/R = ${V2}²/${num(R)} = <b>${num(P2)} W</b>. (Shortcut: P scales as ΔV², so ${P} × (${V2}/120)².)` }; },
    (r) => { const R = r.pick([10, 15, 20, 24, 30]), min = r.pick([5, 10, 15, 30]);
      const P = (120 * 120) / R, Ej = P * min * 60;
      return { topic: 'Power', lesson: 'u2-power', q: `A ${R} Ω heater is connected to 120 V for ${min} minutes. How much energy does it transfer? (Give the answer in kJ.)`, unit: 'kJ', ans: Ej / 1000,
        sol: `P = ΔV²/R = 120²/${R} = ${num(P)} W. E = PΔt = (${num(P)})(${min * 60} s) = ${num(Ej)} J = <b>${num(Ej / 1000)} kJ</b>.` }; },
    (r) => { const R1 = r.int(2, 12), R2 = r.int(2, 12), R3 = r.int(2, 12), e = r.pick([6, 9, 12, 18, 24]);
      const I = e / (R1 + R2 + R3), V2 = I * R2;
      return { topic: 'Series', lesson: 'u2-series', q: `Resistors of ${R1} Ω, ${R2} Ω and ${R3} Ω are connected in series to an ideal ${e} V battery. What is the potential difference across the ${R2} Ω resistor?`, unit: 'V', ans: V2,
        sol: `R<sub>eq</sub> = ${R1} + ${R2} + ${R3} = ${R1 + R2 + R3} Ω, so I = ${e}/${R1 + R2 + R3} = ${num(I)} A. ΔV = IR = (${num(I)})(${R2}) = <b>${num(V2)} V</b>.` }; },
    (r) => { const R1 = r.pick([3, 4, 6, 8, 12]), R2 = r.pick([4, 6, 12, 18, 24]), e = r.pick([6, 9, 12, 24]);
      const Rp = par(R1, R2), I = e / Rp;
      return { topic: 'Parallel', lesson: 'u2-parallel', q: `Resistors of ${R1} Ω and ${R2} Ω are connected in parallel to an ideal ${e} V battery. What current does the battery supply?`, unit: 'A', ans: I,
        sol: `Each branch has the full ${e} V: I₁ = ${e}/${R1} = ${num(e / R1)} A and I₂ = ${e}/${R2} = ${num(e / R2)} A. By the junction rule the battery supplies <b>${num(I)} A</b> (equivalently R<sub>eq</sub> = ${num(Rp)} Ω and I = ε/R<sub>eq</sub>).` }; },
    (r) => { const R1 = r.int(2, 10), R2 = r.pick([3, 4, 6, 8, 12]), R3 = r.pick([4, 6, 12, 24]), e = r.pick([9, 12, 18, 24]);
      const Rp = par(R2, R3), I = e / (R1 + Rp), Vp = I * Rp, I3 = Vp / R3;
      return { topic: 'Combination circuits', lesson: 'u2-combination', q: `A ${R1} Ω resistor is in series with a parallel pair of ${R2} Ω and ${R3} Ω, connected to an ideal ${e} V battery. What is the current in the ${R3} Ω resistor?`, unit: 'A', ans: I3,
        sol: `Parallel pair: R<sub>p</sub> = (${R2})(${R3})/(${R2 + R3}) = ${num(Rp)} Ω. R<sub>eq</sub> = ${R1} + ${num(Rp)} = ${num(R1 + Rp)} Ω, so I = ${e}/${num(R1 + Rp)} = ${num(I)} A. ΔV across the pair = (${num(I)})(${num(Rp)}) = ${num(Vp)} V, so I₃ = ${num(Vp)}/${R3} = <b>${num(I3)} A</b>.` }; },
    (r) => { const R1 = r.int(2, 10), R2 = r.pick([3, 4, 6, 8, 12]), R3 = r.pick([4, 6, 12, 24]), e = r.pick([9, 12, 18, 24]);
      const Rp = par(R2, R3), I = e / (R1 + Rp), Vp = I * Rp, P2 = (Vp * Vp) / R2;
      return { topic: 'Combination circuits', lesson: 'u2-combination', q: `A ${R1} Ω resistor is in series with a parallel pair of ${R2} Ω and ${R3} Ω, connected to an ideal ${e} V battery. What power is dissipated in the ${R2} Ω resistor?`, unit: 'W', ans: P2,
        sol: `R<sub>p</sub> = (${R2})(${R3})/(${R2 + R3}) = ${num(Rp)} Ω; R<sub>eq</sub> = ${num(R1 + Rp)} Ω; I = ${e}/${num(R1 + Rp)} = ${num(I)} A. ΔV across the pair = IR<sub>p</sub> = ${num(Vp)} V. P = ΔV²/R = ${num(Vp)}²/${R2} = <b>${num(P2)} W</b>.` }; },
    (r) => { const e1 = r.pick([6, 9, 12]), e2 = r.pick([3, 6, 9, 12]), R1 = r.int(2, 8), R2 = r.int(2, 8), R3 = r.int(2, 8);
      const V = (e1 / R1 + e2 / R2) / (1 / R1 + 1 / R2 + 1 / R3), I3 = V / R3;
      return { topic: 'Multiloop circuits', lesson: 'u2-multiloop', fig: FIG_MULTI(`${e1} V`, `${e2} V`, `${R1} Ω`, `${R2} Ω`, `${R3} Ω`, false),
        q: `In the two-loop circuit shown (ideal batteries, both with + on top), what is the current in the ${R3} Ω resistor in the middle branch?`, unit: 'A', ans: I3,
        sol: `Call V the potential of the top wire relative to the bottom wire. Loop rule on each branch: I₁ = (${e1} − V)/${R1} up the left, I₂ = (${e2} − V)/${R2} up the right, I₃ = V/${R3} down the middle. Junction rule: I₁ + I₂ = I₃, so (${e1} − V)/${R1} + (${e2} − V)/${R2} = V/${R3}, giving V = ${num(V)} V. Then I₃ = ${num(V)}/${R3} = <b>${num(I3)} A</b>.` }; },
    (r) => { const e = r.pick([6, 9, 12]), ri = r.pick([0.2, 0.5, 1, 1.5]), R = r.pick([2, 3, 4, 5, 8, 10]);
      const I = e / (R + ri), Vt = I * R;
      return { topic: 'Internal resistance', lesson: 'u2-internal-resistance', q: `A battery with emf ${e} V and internal resistance ${ri} Ω is connected to a ${R} Ω resistor. What is the terminal voltage of the battery?`, unit: 'V', ans: Vt,
        sol: `I = ε/(R + r) = ${e}/(${R} + ${ri}) = ${num(I)} A. Terminal voltage = ε − Ir = ${e} − (${num(I)})(${ri}) = <b>${num(Vt)} V</b> (= IR).` }; },
    (r) => { const e = r.pick([6, 9, 12]), ri = r.pick([0.5, 1, 1.5, 2]), R = r.pick([4, 5, 8, 10]);
      const Vd = Number((e * R / (R + ri)).toFixed(2)), rr = (R * (e - Vd)) / Vd;
      return { topic: 'Internal resistance', lesson: 'u2-internal-resistance', q: `An ideal voltmeter connected across a battery alone reads ${e}.00 V. When a ${R} Ω resistor is connected across the battery, the voltmeter reads ${Vd.toFixed(2)} V. What is the battery's internal resistance?`, unit: 'Ω', ans: rr,
        sol: `With no current the meter reads the emf: ε = ${e} V. With the resistor: I = ΔV/R = ${Vd.toFixed(2)}/${R} = ${num(Vd / R)} A. The missing ${num(e - Vd)} V is lost inside: r = (ε − ΔV)/I = ${num(e - Vd)}/${num(Vd / R)} = <b>${num(rr)} Ω</b>.` }; },
    (r) => { const e = r.pick([9, 12, 18, 24]), R1 = r.int(2, 9), R2 = r.int(2, 9), R3 = r.int(2, 9), v = r.pick([0, 1]);
      const I = e / (R1 + R2 + R3);
      const V = v === 0 ? I * R3 : -I * (R2 + R3);
      const q = v === 0
        ? `Resistors R₁ = ${R1} Ω, R₂ = ${R2} Ω and R₃ = ${R3} Ω are in series with an ideal ${e} V battery, in that order starting from the + terminal. The battery's − terminal is grounded. What is the potential at the point between R₂ and R₃? (Include the sign.)`
        : `Resistors R₁ = ${R1} Ω, R₂ = ${R2} Ω and R₃ = ${R3} Ω are in series with an ideal ${e} V battery, in that order starting from the + terminal. The point between R₁ and R₂ is grounded. What is the potential of the battery's − terminal? (Include the sign.)`;
      const sol = v === 0
        ? `I = ${e}/(${R1} + ${R2} + ${R3}) = ${num(I)} A. Walking from the point to ground (the − terminal) crosses only R₃, dropping IR₃, so V = IR₃ = (${num(I)})(${R3}) = <b>+${num(V)} V</b>.`
        : `I = ${e}/(${R1} + ${R2} + ${R3}) = ${num(I)} A. From the grounded point (0 V), current flows through R₂ and R₃ to the − terminal, dropping I(R₂ + R₃) = (${num(I)})(${R2 + R3}) = ${num(-V)} V. So V = <b>${num(V)} V</b>: below ground.`;
      return { topic: 'Potential at points', lesson: 'u2-potential-points', q, unit: 'V', ans: V, signed: true, sol }; },
    (r) => { const e = r.pick([6, 9, 12, 24]), R1 = r.int(1, 8), R2 = r.int(1, 8), R3 = r.int(1, 8); let R4 = r.int(1, 8); if (R1 * R4 === R2 * R3) R4 += 1;
      const VX = (e * R2) / (R1 + R2), VY = (e * R4) / (R3 + R4), d = VX - VY;
      return { topic: 'Potential at points', lesson: 'u2-potential-points', q: `Two branches are connected in parallel across an ideal ${e} V battery. Branch 1 has ${R1} Ω (top) and ${R2} Ω (bottom) in series, with point X between them. Branch 2 has ${R3} Ω (top) and ${R4} Ω (bottom), with point Y between them. What is V<sub>X</sub> − V<sub>Y</sub>? (Include the sign.)`, unit: 'V', ans: d, signed: true,
        sol: `Take the bottom wire as 0 V, so the top is at ${e} V. Branch 1: V<sub>X</sub> = ${e} × ${R2}/(${R1} + ${R2}) = ${num(VX)} V. Branch 2: V<sub>Y</sub> = ${e} × ${R4}/(${R3} + ${R4}) = ${num(VY)} V. V<sub>X</sub> − V<sub>Y</sub> = <b>${num(d)} V</b>.` }; },
    (r) => { const C1 = r.pick([2, 3, 4, 6]), C2 = r.pick([3, 6, 8, 12]), V = r.pick([6, 9, 12, 24]);
      const Cs = par(C1, C2), Q = Cs * V, V1 = Q / C1;
      return { topic: 'Capacitor combinations', lesson: 'u2-capacitor-combos', q: `A ${C1} μF capacitor and a ${C2} μF capacitor are connected in series to a ${V} V battery and fully charged. What is the potential difference across the ${C1} μF capacitor?`, unit: 'V', ans: V1,
        sol: `Series: C<sub>eq</sub> = (${C1})(${C2})/(${C1 + C2}) = ${num(Cs)} μF. Both carry the same charge Q = C<sub>eq</sub>ΔV = ${num(Q)} μC. ΔV₁ = Q/C₁ = ${num(Q)}/${C1} = <b>${num(V1)} V</b> (the smaller capacitor takes the larger share).` }; },
    (r) => { const C1 = r.pick([1, 2, 3, 4]), C2 = r.pick([2, 4, 5, 8]), C3 = r.pick([3, 6, 10, 12]), V = r.pick([6, 9, 12, 20]);
      const Cp = C1 + C2, Ceq = par(Cp, C3), Q = Ceq * V, U3 = (Q * Q) / (2 * C3);
      return { topic: 'Capacitor combinations', lesson: 'u2-capacitor-combos', q: `Capacitors of ${C1} μF and ${C2} μF are connected in parallel, and that pair is in series with a ${C3} μF capacitor. The combination is connected to a ${V} V battery and fully charged. How much energy is stored in the ${C3} μF capacitor? (Give the answer in μJ.)`, unit: 'μJ', ans: U3,
        sol: `Parallel pair: ${C1} + ${C2} = ${Cp} μF. In series with ${C3} μF: C<sub>eq</sub> = (${Cp})(${C3})/(${Cp + C3}) = ${num(Ceq)} μF. Q = C<sub>eq</sub>ΔV = ${num(Q)} μC, the same on the pair and on C₃. U₃ = Q²/2C₃ = (${num(Q)})²/(2 × ${C3}) = <b>${num(U3)} μJ</b>.` }; },
    (r) => { const e = r.pick([6, 9, 12, 24]), R1 = r.int(1, 8), R2 = r.int(1, 8), C = r.pick([2, 5, 10, 20, 47]);
      const Vc = (e * R2) / (R1 + R2), Q = C * Vc;
      return { topic: 'RC circuits', lesson: 'u2-rc', q: `A ${R1} kΩ resistor is in series with a ${R2} kΩ resistor across an ideal ${e} V battery. A ${C} μF capacitor is connected in parallel with the ${R2} kΩ resistor. What is the charge on the capacitor long after the circuit is connected? (Give the answer in μC.)`, unit: 'μC', ans: Q,
        sol: `In steady state the capacitor branch carries no current, so I = ${e}/(${R1} + ${R2}) kΩ = ${num(e / (R1 + R2))} mA through both resistors. ΔV<sub>C</sub> = ΔV across ${R2} kΩ = ${num(Vc)} V. Q = CΔV = (${C} μF)(${num(Vc)} V) = <b>${num(Q)} μC</b>.` }; },
    (r) => { const e = r.pick([6, 9, 12, 24]), R = r.pick([2, 5, 10, 20, 50]), C = r.pick([10, 22, 47, 100, 220]);
      const tau = R * 1e3 * C * 1e-6, Q = C * e * (1 - Math.exp(-1));
      return { topic: 'RC circuits', lesson: 'u2-rc', q: `An uncharged ${C} μF capacitor is charged through a ${R} kΩ resistor by an ideal ${e} V battery. What is the charge on the capacitor one time constant (t = RC) after the switch is closed? (Give the answer in μC.)`, unit: 'μC', ans: Q,
        sol: `τ = RC = (${R}×10<sup>3</sup>)(${C}×10<sup>−6</sup>) = ${num(tau)} s. Charging: Q = Cε(1 − e<sup>−t/RC</sup>); at t = RC, Q = Cε(1 − e<sup>−1</sup>) ≈ 0.632 Cε = 0.632 × ${C * e} μC = <b>${num(Q)} μC</b>.` }; },
    (r) => { const e = r.pick([6, 9, 12, 24]), R1 = r.int(1, 10), R2 = r.int(1, 10), v = r.pick([0, 1]);
      const I = v === 0 ? e / R1 : e / (R1 + R2);
      return { topic: 'RC circuits', lesson: 'u2-rc', q: `A ${R1} kΩ resistor is in series with an ideal ${e} V battery and a parallel combination of a ${R2} kΩ resistor and an initially uncharged capacitor. What is the current from the battery ${v === 0 ? 'immediately after' : 'a long time after'} the switch is closed? (Give the answer in mA.)`, unit: 'mA', ans: I,
        sol: v === 0
          ? `Immediately after closing, the uncharged capacitor acts like a wire and shorts out the ${R2} kΩ resistor. Only ${R1} kΩ remains: I = ${e} V/${R1} kΩ = <b>${num(I)} mA</b>.`
          : `Long after, the charged capacitor acts like a break, so its branch carries no current. The resistors are in series: I = ${e} V/(${R1} + ${R2}) kΩ = <b>${num(I)} mA</b>.` }; },
    (r) => { const P1 = r.pick([25, 40, 60]), P2 = r.pick([75, 100, 150]);
      const R1 = (120 * 120) / P1, R2 = (120 * 120) / P2, I = 120 / (R1 + R2), Pa = I * I * R1;
      return { topic: 'Brightness', lesson: 'u2-brightness', q: `A ${P1} W bulb and a ${P2} W bulb (both rated for 120 V) are connected in series to 120 V. Assuming constant resistances, what power does the ${P1} W bulb actually dissipate?`, unit: 'W', ans: Pa,
        sol: `Resistances from the ratings, R = ΔV²/P: R₁ = 120²/${P1} = ${num(R1)} Ω and R₂ = 120²/${P2} = ${num(R2)} Ω. In series, I = 120/(${num(R1 + R2)}) = ${num(I)} A. P = I²R₁ = (${num(I)})²(${num(R1)}) = <b>${num(Pa)} W</b>, and it is the brighter bulb.` }; },
  ];

  LESSONS.push(PRTest.lesson({
    unit: 2, order: 99, id: 'u2-test', title: 'Test yourself: circuits', store: 'u2test',
    scope: 'everything from current and resistance to RC circuits',
    help: 'Use e = 1.6×10<sup>−19</sup> C. Batteries and meters are ideal unless the question says otherwise.',
    NOCALC, CALC,
  }));
  window.PR_U2_TEST = { NOCALC, CALC };
})();
