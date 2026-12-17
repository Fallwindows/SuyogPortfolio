// AP Physics 2 · Thermodynamics — Test yourself. Question banks; the engine is learn-test-kit.js.
(function () {
  'use strict';
  const LESSONS = window.LESSONS || (window.LESSONS = []);
  const { num, svg, lbl, chg, line, arr, dot } = window.PRTest;
  const R = 8.31, KB = 1.38e-23, CW = 4186;

  // ---------- figure helpers (theme-aware) ----------
  // PV (or any x–y) axes. body(X, Y) draws in data coordinates. o: { xl, yl, xt: [[v, label]], yt: [[p, label]], grid: [xs, ys] }
  function plotFig(w, h, xmax, ymax, body, o = {}) {
    const ox = 48, oy = h - 30;
    const X = (v) => ox + (v / xmax) * (w - ox - 26), Y = (p) => oy - (p / ymax) * (oy - 22);
    const grid = o.grid ? o.grid[0].map((v) => line(X(v), oy, X(v), Y(ymax), { c: 'var(--muted)', w: 0.6, dash: true })).join('') +
      o.grid[1].map((p) => line(ox, Y(p), X(xmax), Y(p), { c: 'var(--muted)', w: 0.6, dash: true })).join('') : '';
    const ticks = (o.xt || []).map(([v, s]) => line(X(v), oy, X(v), oy + 5, { w: 1.5 }) + lbl(X(v), oy + 19, s, { size: 12, w: 500 })).join('') +
      (o.yt || []).map(([p, s]) => line(ox - 5, Y(p), ox, Y(p), { w: 1.5 }) + lbl(ox - 9, Y(p) + 4, s, { a: 'end', size: 12, w: 500 })).join('');
    return svg(w, h, grid + arr(ox, oy, w - 10, oy) + arr(ox, oy, ox, 8) +
      lbl(w - 12, o.below ? oy + 20 : oy - 9, o.xl || 'V', { a: 'end' }) + lbl(ox + 9, 17, o.yl || 'P', { a: 'start' }) + ticks + body(X, Y));
  }
  // A path segment with an arrowhead at its middle.
  function seg(x1, y1, x2, y2, c = 'var(--accent)') {
    const a = Math.atan2(y2 - y1, x2 - x1), mx = (x1 + x2) / 2 + Math.cos(a) * 5, my = (y1 + y2) / 2 + Math.sin(a) * 5, h = 9;
    return line(x1, y1, x2, y2, { c, w: 2.5 }) +
      `<polygon points="${mx},${my} ${mx - h * Math.cos(a - 0.45)},${my - h * Math.sin(a - 0.45)} ${mx - h * Math.cos(a + 0.45)},${my - h * Math.sin(a + 0.45)}" style="fill:${c}"/>`;
  }
  // A smooth curve y = f(x) from x0 to x1 in data coordinates.
  function curve(f, x0, x1, X, Y, c = 'var(--accent)', w = 2.5) {
    const pts = Array.from({ length: 41 }, (_, i) => { const x = x0 + ((x1 - x0) * i) / 40; return `${X(x).toFixed(1)},${Y(f(x)).toFixed(1)}`; });
    return `<polyline points="${pts.join(' ')}" style="fill:none;stroke:${c};stroke-width:${w}"/>`;
  }
  const pt = (x, y, s, dx = 0, dy = -9) => `<circle cx="${x}" cy="${y}" r="4" style="fill:var(--text)"/>` + lbl(x + dx, y + dy, s, { size: 13 });
  const block = (x, y, w, h, c, s) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6" style="fill:${c};opacity:.85"/>` + lbl(x + w / 2, y + h / 2 + 5, s, { c: '#fff', size: 12, w: 700 });
  const rod = (x, y, w, h, s) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" style="fill:var(--warn);opacity:.75"/>` + (s ? lbl(x + w / 2, y - 7, s, { size: 12, w: 500 }) : '');
  const T = (s) => `T<sub>${s}</sub>`;

  // =====================================================================
  // No-calculator bank: conceptual and proportional reasoning (AP style)
  // =====================================================================
  const NOCALC = [
    // ---- Temperature and kinetic theory ----
    { kind: 'Conceptual', topic: 'Kinetic theory', lesson: 'u4-temperature',
      q: 'A container holds a mixture of helium (4 g/mol) and neon (20 g/mol) in thermal equilibrium. Compared with a neon atom, a typical helium atom has…',
      opts: ['the same average kinetic energy and a greater rms speed', 'a greater average kinetic energy and a greater rms speed', 'the same average kinetic energy and the same rms speed', 'a smaller average kinetic energy, because it has less mass'], ans: 0,
      why: 'Average translational kinetic energy depends only on temperature (K̄ = 3/2 k<sub>B</sub>T), and both gases are at the same T. With the same ½mv², the lighter helium atom must move faster.' },
    { kind: 'Proportional', topic: 'Kinetic theory', lesson: 'u4-temperature',
      q: 'A gas is heated from 27 °C to 327 °C. The average kinetic energy of its molecules is multiplied by…',
      opts: ['2', '12', '√2', '4'], ans: 0,
      why: 'K̄ ∝ T in kelvin, not Celsius. 27 °C = 300 K and 327 °C = 600 K, so the kelvin temperature doubles and so does K̄. (12 comes from wrongly using Celsius.)' },
    { kind: 'Proportional', topic: 'Kinetic theory', lesson: 'u4-temperature',
      q: 'The absolute temperature of a gas is quadrupled. The rms speed of its molecules is multiplied by…',
      opts: ['2', '4', '16', '√2'], ans: 0,
      why: 'K̄ = ½mv²<sub>rms</sub> ∝ T, so v<sub>rms</sub> ∝ √T. Four times T gives √4 = 2 times the speed.' },
    { kind: 'Proportional', topic: 'Kinetic theory', lesson: 'u4-temperature',
      q: 'Hydrogen gas (H₂, 2 g/mol) and oxygen gas (O₂, 32 g/mol) are at the same temperature. What is v<sub>rms</sub>(H₂) / v<sub>rms</sub>(O₂)?',
      opts: ['4', '16', '1/4', '1'], ans: 0,
      why: 'Same T means same ½mv², so v ∝ 1/√m. The mass ratio is 32/2 = 16, so hydrogen is √16 = 4 times faster.' },
    { kind: 'Conceptual', topic: 'Kinetic theory', lesson: 'u4-temperature',
      q: 'A sealed, rigid steel can of gas is heated. Which is the best molecular explanation of why the pressure rises?',
      opts: ['The molecules move faster, so they hit the walls more often and with more momentum change per hit.', 'The molecules themselves expand, so they take up more of the can.', 'Heating creates more molecules, so there are more collisions with the walls.', 'The molecules move faster, so they spend less time near the walls and push on them less.'], ans: 0,
      why: 'Pressure is the average force per area from molecular collisions. Higher T means faster molecules: each collision delivers a bigger impulse, and collisions happen more often. The number of molecules and the volume are unchanged.' },
    { kind: 'Conceptual', topic: 'Kinetic theory', lesson: 'u4-temperature',
      fig: plotFig(380, 190, 4, 1, (X, Y) => {
        const f = (a) => (v) => (v * v * Math.exp(-(v * v) / (a * a))) / (a * a * a) * 1.35;
        return curve(f(0.9), 0, 3.9, X, Y, 'var(--neg)') + curve(f(1.6), 0, 3.9, X, Y, 'var(--pos)') +
          lbl(X(0.95), Y(0.62), '1', { c: 'var(--neg)', size: 14, w: 700 }) + lbl(X(2.0), Y(0.43), '2', { c: 'var(--pos)', size: 14, w: 700 });
      }, { xl: 'molecular speed', yl: 'number of molecules', below: true }),
      q: 'The graph shows the distribution of molecular speeds for the same sample of gas at two temperatures. Which statement is correct?',
      opts: ['Curve 2 is the higher temperature, and the areas under the two curves are equal.', 'Curve 1 is the higher temperature, because its peak is taller.', 'Curve 2 is the higher temperature, so every molecule on curve 2 moves faster than every molecule on curve 1.', 'Both curves are at the same temperature; they differ only in the spread of speeds.'], ans: 0,
      why: 'Higher T shifts the distribution toward higher speeds and spreads it out, so the peak drops. The area is the total number of molecules, which is the same sample. There is always a spread: some molecules on curve 2 are slower than some on curve 1.' },

    // ---- Ideal gas law ----
    { kind: 'Proportional', topic: 'Ideal gas law', lesson: 'u4-ideal-gas',
      q: 'A sealed sample of ideal gas has temperature T. Its pressure is doubled and its volume is tripled. Its new temperature is…',
      opts: ['6T', '3T/2', '2T/3', 'T/6'], ans: 0,
      why: 'For a fixed amount of gas, T ∝ PV. PV is multiplied by 2 × 3 = 6, so T becomes 6T.' },
    { kind: 'Proportional', topic: 'Ideal gas law', lesson: 'u4-ideal-gas',
      q: 'A fixed amount of ideal gas at pressure P is compressed to half its volume while its kelvin temperature rises by 50%. The new pressure is…',
      opts: ['3P', '3P/4', '4P/3', 'P'], ans: 0,
      why: 'P = nRT/V. T is multiplied by 1.5 and V by ½, so P is multiplied by 1.5 / 0.5 = 3.' },
    { kind: 'Proportional', topic: 'Ideal gas law', lesson: 'u4-ideal-gas',
      fig: svg(400, 120, [['A', '2P', 'V', 'n'], ['B', 'P', '3V', '2n'], ['C', 'P/2', '2V', 'n/4']].map(([s, p, v, n], i) => {
        const x = 20 + i * 128;
        return `<rect x="${x}" y="24" width="104" height="72" rx="8" style="fill:none;stroke:var(--text);stroke-width:2"/>` + lbl(x + 52, 18, s, { size: 13 }) +
          lbl(x + 52, 48, `P = ${p}`, { size: 12, w: 500 }) + lbl(x + 52, 66, `V = ${v}`, { size: 12, w: 500 }) + lbl(x + 52, 84, `n = ${n}`, { size: 12, w: 500 });
      }).join('')),
      q: 'Three containers of ideal gas have the pressures, volumes and numbers of moles shown. Rank their temperatures.',
      opts: [`${T('C')} > ${T('A')} > ${T('B')}`, `${T('A')} > ${T('B')} > ${T('C')}`, `${T('B')} > ${T('A')} > ${T('C')}`, `${T('A')} = ${T('C')} > ${T('B')}`], ans: 0,
      why: 'T = PV/(nR), so compare PV/n. A: 2PV/n = 2. B: 3PV/2n = 1.5. C: (P/2)(2V)/(n/4) = 4. So C > A > B.' },
    { kind: 'Conceptual', topic: 'Ideal gas law', lesson: 'u4-ideal-gas',
      fig: plotFig(320, 210, 5, 5, (X, Y) => pt(X(1), Y(4), 'A', 10, -6) + pt(X(2), Y(3), 'B', 10, -6) + pt(X(4), Y(1), 'C', 10, -6),
        { xt: [[1, '1'], [2, '2'], [3, '3'], [4, '4']], yt: [[1, '1'], [2, '2'], [3, '3'], [4, '4']], grid: [[1, 2, 3, 4], [1, 2, 3, 4]] }),
      q: 'Points A, B and C are three states of the same sample of ideal gas (P and V in arbitrary units). Rank the temperatures.',
      opts: [`${T('B')} > ${T('A')} = ${T('C')}`, `${T('A')} > ${T('B')} > ${T('C')}`, `${T('C')} > ${T('B')} > ${T('A')}`, `${T('A')} = ${T('B')} = ${T('C')}`], ans: 0,
      why: 'For a fixed amount of gas T ∝ PV. A: 1 × 4 = 4, B: 2 × 3 = 6, C: 4 × 1 = 4. So B is hottest and A and C lie on the same isotherm.' },
    { kind: 'Conceptual', topic: 'Ideal gas law', lesson: 'u4-ideal-gas',
      q: 'A partly inflated balloon is moved from a warm room into a freezer and shrinks. Which is the best explanation?',
      opts: ['The gas molecules slow down, hitting the inside of the balloon less hard and less often, so the balloon shrinks until the inside pressure again balances the outside.', 'Cold air leaks into the balloon and pulls the walls inward.', 'The molecules lose mass when cooled, so the gas takes up less space.', 'The molecules stop moving, so there is no pressure inside.'], ans: 0,
      why: 'Lower T means slower molecules and a lower pressure at the original volume. The outside pressure is now larger, so the balloon contracts until the pressures match again (V ∝ T at constant P).' },
    { kind: 'Conceptual', topic: 'Ideal gas law', lesson: 'u4-ideal-gas',
      q: 'Two identical rigid tanks hold helium and carbon dioxide at the same pressure and temperature. Which is correct?',
      opts: ['They contain the same number of molecules, but the CO₂ has more mass.', 'The helium tank contains more molecules, because helium molecules are smaller.', 'The CO₂ tank contains more molecules, because CO₂ is heavier.', 'They contain the same mass of gas.'], ans: 0,
      why: 'PV = Nk<sub>B</sub>T: the same P, V and T fix the same N, whatever the gas. Each CO₂ molecule is heavier, so that tank holds more mass.' },

    // ---- Heat flow and conduction ----
    { kind: 'Conceptual', topic: 'Heat flow', lesson: 'u4-heat',
      q: 'A metal spoon and a wooden spoon have been in the same room all day. The metal spoon feels colder to your hand. Why?',
      opts: ['Both are at room temperature, but metal conducts heat away from your hand faster.', 'The metal is at a lower temperature than the wood.', 'The metal has less internal energy, so it absorbs "cold" from the air.', 'Wood produces heat, while metal does not.'], ans: 0,
      why: 'After a day in the same room both are in thermal equilibrium at room temperature. Your skin senses the rate of heat loss, and metal has a much higher thermal conductivity.' },
    { kind: 'Conceptual', topic: 'Thermal equilibrium', lesson: 'u4-heat',
      q: 'A red-hot iron nail is dropped into a full bathtub of warm water. The bathwater has far more internal energy than the nail. Which way does heat flow?',
      opts: ['From the nail to the water, because the nail is at a higher temperature', 'From the water to the nail, because the water has more internal energy', 'No heat flows, because the energies balance', 'From the water to the nail until both have equal internal energy'], ans: 0,
      why: 'Heat flows from higher temperature to lower temperature, not from more energy to less. It stops when the temperatures are equal; the internal energies will still be very different.' },
    { kind: 'Conceptual', topic: 'Thermal equilibrium', lesson: 'u4-heat',
      q: 'Block A is in thermal equilibrium with a thermometer reading 40 °C. Later, block B is also found to be in equilibrium with the same thermometer at 40 °C. A (2 kg of copper) and B (1 kg of water) are then placed in contact. What happens?',
      opts: ['No net heat flows, because they are at the same temperature.', 'Heat flows from A to B, because A has more mass.', 'Heat flows from B to A, because water has the higher specific heat.', 'Heat flows back and forth until their internal energies are equal.'], ans: 0,
      why: 'Two objects each in equilibrium with a third are in equilibrium with each other (the zeroth law). Same temperature means no net heat flow, regardless of mass or material.' },
    { kind: 'Proportional', topic: 'Conduction', lesson: 'u4-heat',
      fig: svg(410, 160, `${block(14, 14, 50, 52, 'var(--pos)', 'hot')}${rod(64, 35, 120, 10, '')}${block(184, 14, 50, 52, 'var(--neg)', 'cold')}${lbl(244, 45, 'rod 1: L, diameter d', { size: 12, w: 500, a: 'start' })}` +
        `${block(14, 94, 50, 52, 'var(--pos)', 'hot')}${rod(64, 110, 60, 20, '')}${block(124, 94, 50, 52, 'var(--neg)', 'cold')}${lbl(244, 125, 'rod 2: L/2, diameter 2d', { size: 12, w: 500, a: 'start' })}`),
      q: 'Two rods of the same metal connect identical hot and cold reservoirs. Rod 2 is half as long and twice the diameter of rod 1. What is the ratio of the heat-flow rate through rod 2 to that through rod 1?',
      opts: ['8', '4', '2', '16'], ans: 0,
      why: 'Q/Δt = kAΔT/L. Doubling the diameter multiplies the area by 4, and halving the length doubles the rate again: 4 × 2 = 8.' },
    { kind: 'Proportional', topic: 'Conduction', lesson: 'u4-heat',
      fig: svg(380, 150, `<rect x="110" y="20" width="80" height="100" style="fill:var(--warn);opacity:.8"/><rect x="190" y="20" width="80" height="100" style="fill:var(--warn);opacity:.4"/>` +
        `${lbl(150, 66, 'A', { size: 15 })}${lbl(150, 86, 'k = 2k₀', { size: 12, w: 500 })}${lbl(230, 66, 'B', { size: 15 })}${lbl(230, 86, 'k = k₀', { size: 12, w: 500 })}` +
        `${lbl(60, 74, '100 °C', { c: 'var(--pos)', size: 14 })}${lbl(320, 74, '10 °C', { c: 'var(--neg)', size: 14 })}${lbl(190, 140, 'equal thicknesses', { size: 12, w: 500 })}`),
      q: 'A wall is made of two layers of equal thickness. Layer A has twice the thermal conductivity of layer B. The outer faces are held at 100 °C and 10 °C. In the steady state, what is the temperature at the boundary between the layers?',
      opts: ['70 °C', '55 °C', '40 °C', '85 °C'], ans: 0,
      why: 'In the steady state the same heat-flow rate passes through both layers, so kΔT is the same: the layer with half the conductivity needs twice the temperature drop. The 90 °C total splits 30 °C across A and 60 °C across B: 100 − 30 = 70 °C.' },
    { kind: 'Conceptual', topic: 'Heat flow', lesson: 'u4-heat',
      q: 'A vacuum flask has a double glass wall with a vacuum between the layers, and the inner surfaces are silvered. Which pairing of feature and the heat transfer it mainly reduces is correct?',
      opts: ['Vacuum: conduction and convection. Silvering: radiation.', 'Vacuum: radiation. Silvering: conduction.', 'Vacuum: all three, so the silvering is only decoration.', 'Vacuum: convection only. Silvering: conduction and radiation.'], ans: 0,
      why: 'Conduction and convection both need matter, so a vacuum blocks them. Radiation crosses a vacuum easily; a shiny surface reflects it back instead of absorbing it.' },

    // ---- Specific heat ----
    { kind: 'Proportional', topic: 'Specific heat', lesson: 'u4-heat',
      q: 'Object A has twice the mass of object B and half the specific heat. The same amount of heat is added to each. Compared with B, the temperature change of A is…',
      opts: ['the same', 'twice as large', 'four times as large', 'one quarter as large'], ans: 0,
      why: 'ΔT = Q/(mc). For A, m × c = (2m)(c/2) = mc, the same as B, so ΔT is the same.' },
    { kind: 'Proportional', topic: 'Specific heat', lesson: 'u4-heat',
      fig: plotFig(340, 200, 4, 4, (X, Y) => line(X(0), Y(1), X(1.5), Y(4), { c: 'var(--pos)', w: 2.5 }) + line(X(0), Y(1), X(3.5), Y(2.75), { c: 'var(--neg)', w: 2.5 }) +
        lbl(X(1.5) + 12, Y(4) + 12, 'X', { c: 'var(--pos)', size: 14, w: 700 }) + lbl(X(3.5) + 4, Y(2.75) - 10, 'Y', { c: 'var(--neg)', size: 14, w: 700 }),
        { xl: 'heat added Q', yl: 'temperature T', below: true, grid: [[1, 2, 3], [1, 2, 3]] }),
      q: 'Equal masses of two solids, X and Y, are heated and their temperatures are recorded as shown. How do their specific heats compare?',
      opts: ['c<sub>Y</sub> = 4 c<sub>X</sub>', 'c<sub>X</sub> = 4 c<sub>Y</sub>', 'c<sub>X</sub> = c<sub>Y</sub>', 'c<sub>Y</sub> = 2 c<sub>X</sub>'], ans: 0,
      why: 'The slope is ΔT/Q = 1/(mc). X rises 3 units per 1.5 units of heat (slope 2); Y rises 1.75 units per 3.5 units of heat (slope ½). X\'s slope is 4 times Y\'s, so with equal masses c<sub>X</sub> is one quarter of c<sub>Y</sub>.' },
    { kind: 'Proportional', topic: 'Specific heat', lesson: 'u4-heat',
      q: '1 kg of water at 80 °C is mixed with 3 kg of water at 20 °C in an insulated container. The final temperature is…',
      opts: ['35 °C', '50 °C', '65 °C', '40 °C'], ans: 0,
      why: 'Heat lost = heat gained: (1)(80 − T) = (3)(T − 20), so 80 − T = 3T − 60 and T = 35 °C. The final temperature is closer to the larger mass\'s starting temperature.' },
    { kind: 'Conceptual', topic: 'Specific heat', lesson: 'u4-heat',
      q: 'A hot copper block is dropped into cool water in an insulated cup. Copper has a much lower specific heat than water, and the masses are equal. When equilibrium is reached…',
      opts: ['the heat lost by the copper equals the heat gained by the water, and the copper\'s temperature changed by more', 'the copper\'s temperature drop equals the water\'s temperature rise', 'the copper lost more heat than the water gained, because its temperature changed more', 'the final temperature is exactly halfway between the starting temperatures'], ans: 0,
      why: 'In an insulated system energy is conserved: |Q<sub>lost</sub>| = |Q<sub>gained</sub>|. With equal masses, ΔT = Q/(mc) is larger for the material with the smaller c, so the copper\'s temperature changes far more and the final temperature sits near the water\'s.' },

    // ---- First law ----
    { kind: 'Conceptual', topic: 'First law', lesson: 'u4-first-law',
      q: 'A gas in an insulated cylinder is compressed quickly by a piston, so no heat is exchanged. Which is correct (W = work done on the gas)?',
      opts: ['Q = 0, W > 0, ΔU > 0: the temperature rises.', 'Q = 0, W > 0, ΔU = 0: the temperature is unchanged.', 'Q > 0, W > 0, ΔU > 0: heat flows in because the gas gets hotter.', 'Q = 0, W < 0, ΔU < 0: the temperature falls.'], ans: 0,
      why: 'Adiabatic means Q = 0. Compressing does positive work on the gas, so ΔU = Q + W = W > 0 and the temperature rises with no heat added.' },
    { kind: 'Conceptual', topic: 'First law', lesson: 'u4-first-law',
      q: 'An ideal gas expands slowly at constant temperature. Which is correct (W = work done on the gas)?',
      opts: ['ΔU = 0 and Q = −W > 0: all the heat added leaves as work done by the gas.', 'ΔU = 0 and Q = 0, since the temperature does not change.', 'ΔU > 0, because the gas absorbs heat.', 'ΔU < 0, because the gas does work on its surroundings.'], ans: 0,
      why: 'For an ideal gas U depends only on T, so ΔU = 0. Expanding, the gas does work (W < 0), so Q = −W > 0: heat must flow in to keep T constant.' },
    { kind: 'Conceptual', topic: 'First law', lesson: 'u4-first-law',
      fig: plotFig(320, 190, 4, 4, (X, Y) => seg(X(1), Y(2.5), X(3.2), Y(2.5)) + pt(X(1), Y(2.5), 'A') + pt(X(3.2), Y(2.5), 'B') +
        `<rect x="${X(1)}" y="${Y(2.5)}" width="${X(3.2) - X(1)}" height="${Y(0) - Y(2.5)}" style="fill:var(--accent);opacity:.12"/>`),
      q: 'An ideal gas is taken from state A to state B as shown. Which is correct (W = work done on the gas)?',
      opts: ['W < 0, ΔU > 0, Q > 0, and Q is larger than |W|', 'W > 0, ΔU > 0, Q > 0', 'W < 0, ΔU = 0, and Q = |W|', 'W < 0, ΔU < 0, Q = 0'], ans: 0,
      why: 'The gas expands, so it does work: W = −PΔV < 0. PV increases, so T and U increase: ΔU > 0. Then Q = ΔU − W = ΔU + |W|, which is bigger than |W|.' },
    { kind: 'Conceptual', topic: 'First law', lesson: 'u4-first-law',
      fig: plotFig(320, 200, 4, 4, (X, Y) => seg(X(1), Y(1), X(1), Y(3), 'var(--pos)') + seg(X(1), Y(3), X(3), Y(3), 'var(--pos)') +
        seg(X(1), Y(1), X(3), Y(1), 'var(--neg)') + seg(X(3), Y(1), X(3), Y(3), 'var(--neg)') +
        pt(X(1), Y(1), 'A', -12, 14) + pt(X(3), Y(3), 'B', 12, -6) + lbl(X(2), Y(3) - 10, 'path 1', { c: 'var(--pos)', size: 12 }) + lbl(X(2), Y(1) + 18, 'path 2', { c: 'var(--neg)', size: 12 })),
      q: 'An ideal gas goes from state A to state B by path 1 or by path 2. Which is correct?',
      opts: ['ΔU is the same for both paths; more heat is added along path 1.', 'ΔU is the same for both paths; the same heat is added along both.', 'ΔU is larger along path 1; the same heat is added along both.', 'ΔU is the same for both paths; more heat is added along path 2.'], ans: 0,
      why: 'U is a state function: same start and end, same ΔU. Along path 1 the expansion happens at the higher pressure, so the gas does more work (larger area under the path). Q = ΔU + |W<sub>by gas</sub>| is therefore larger for path 1.' },
    { kind: 'Proportional', topic: 'First law', lesson: 'u4-first-law',
      q: 'Heating a sample of monatomic ideal gas at constant volume by 10 K takes 300 J. How much heat is needed to raise the same sample by 10 K at constant pressure?',
      opts: ['500 J', '300 J', '200 J', '800 J'], ans: 0,
      why: 'At constant volume W = 0, so Q = ΔU = 3/2 nRΔT = 300 J. At constant pressure ΔU is the same 300 J (same ΔT), but the gas also does work PΔV = nRΔT = 200 J. Q = 300 + 200 = 500 J.' },
    { kind: 'Proportional', topic: 'First law', lesson: 'u4-first-law',
      fig: plotFig(300, 190, 3, 3, (X, Y) => seg(X(1), Y(1), X(2), Y(2)) + pt(X(1), Y(1), 'A', -12, 16) + pt(X(2), Y(2), 'B', 12, 4),
        { xt: [[1, 'V₀'], [2, '2V₀']], yt: [[1, 'P₀'], [2, '2P₀']], grid: [[1, 2], [1, 2]] }),
      q: 'A monatomic ideal gas goes from A to B as shown. What is the change in its internal energy?',
      opts: ['9P₀V₀/2', '3P₀V₀/2', '3P₀V₀', '6P₀V₀'], ans: 0,
      why: 'For a monatomic ideal gas U = 3/2 nRT = 3/2 PV. PV goes from P₀V₀ to 4P₀V₀, so ΔU = 3/2(3P₀V₀) = 9P₀V₀/2.' },
    { kind: 'Conceptual', topic: 'First law', lesson: 'u4-first-law',
      q: 'A student says: "The temperature of the gas went up, so heat must have been added to it." Which response is best?',
      opts: ['Not necessarily: work done on the gas can raise its temperature even with Q = 0, as in a fast compression.', 'Correct: the only way to raise a gas\'s temperature is to add heat.', 'Correct, because heat and temperature are the same thing.', 'Not necessarily: the temperature can rise only if the gas does work on its surroundings.'], ans: 0,
      why: 'ΔU = Q + W. Internal energy (and T) can rise from Q, from W, or both. An adiabatic compression raises T with no heat at all.' },
    { kind: 'Conceptual', topic: 'First law', lesson: 'u4-first-law',
      fig: plotFig(340, 200, 4, 4, (X, Y) => curve((v) => 3.2 / v, 1, 3.6, X, Y, 'var(--pos)') + curve((v) => 3.2 * Math.pow(1 / v, 5 / 3), 1, 3.6, X, Y, 'var(--neg)') +
        pt(X(1), Y(3.2), 'A', 12, -4) + lbl(X(3.6) + 4, Y(3.2 / 3.6) - 8, '1', { c: 'var(--pos)', size: 14, w: 700 }) + lbl(X(3.6) + 4, Y(3.2 * Math.pow(1 / 3.6, 5 / 3)) + 4, '2', { c: 'var(--neg)', size: 14, w: 700 })),
      q: 'From state A, an ideal gas can expand either isothermally or adiabatically to the same final volume. Which curve is the adiabatic expansion, and why?',
      opts: ['Curve 2: no heat enters, so the work the gas does comes out of its internal energy, T drops and P falls further.', 'Curve 1: no heat enters, so the pressure stays higher.', 'Curve 2: its temperature stays constant, so its pressure falls faster.', 'Curve 1: in an adiabatic process the gas does no work, so the pressure barely changes.'], ans: 0,
      why: 'Adiabatic: Q = 0, and the gas does work, so ΔU = W < 0 and T falls. At each volume the gas is cooler than on the isotherm, so P = nRT/V is lower: the adiabat is the steeper curve.' },

    // ---- Cycles, engines, second law ----
    { kind: 'Conceptual', topic: 'PV cycles', lesson: 'u4-cycles',
      fig: plotFig(320, 190, 4, 4, (X, Y) => `<rect x="${X(1)}" y="${Y(3)}" width="${X(3) - X(1)}" height="${Y(1) - Y(3)}" style="fill:var(--warn);opacity:.15"/>` +
        seg(X(3), Y(3), X(1), Y(3)) + seg(X(1), Y(3), X(1), Y(1)) + seg(X(1), Y(1), X(3), Y(1)) + seg(X(3), Y(1), X(3), Y(3)) +
        lbl(X(3) + 12, Y(3) - 4, 'A', {}) + lbl(X(1) - 12, Y(3) - 4, 'B', {}) + lbl(X(1) - 12, Y(1) + 14, 'C', {}) + lbl(X(3) + 12, Y(1) + 14, 'D', {})),
      q: 'An ideal gas is taken around the cycle A → B → C → D → A shown. Over one complete cycle, which is correct?',
      opts: ['ΔU = 0, the net work done on the gas is positive, and net heat flows out of the gas.', 'ΔU = 0, the gas does net positive work, and net heat flows into the gas.', 'ΔU > 0, because work is done on the gas every cycle.', 'ΔU = 0, and no net heat flows because the gas returns to its starting state.'], ans: 0,
      why: 'Back at the start, ΔU = 0. The loop runs counter-clockwise, so the compression (top, high P) takes more work than the expansion (bottom) gives back: W<sub>on</sub> > 0. Then Q = −W < 0. This is a refrigerator, not an engine.' },
    { kind: 'Proportional', topic: 'PV cycles', lesson: 'u4-cycles',
      fig: plotFig(320, 200, 4, 4, (X, Y) => `<polygon points="${X(1)},${Y(1)} ${X(3)},${Y(1)} ${X(1)},${Y(3)}" style="fill:var(--warn);opacity:.15"/>` +
        seg(X(1), Y(1), X(3), Y(1)) + seg(X(3), Y(1), X(1), Y(3)) + seg(X(1), Y(3), X(1), Y(1)) +
        pt(X(1), Y(1), 'A', -12, 16) + pt(X(3), Y(1), 'B', 12, 16) + pt(X(1), Y(3), 'C', -12, -4),
        { xt: [[1, 'V₀'], [3, '3V₀']], yt: [[1, 'P₀'], [3, '3P₀']] }),
      q: 'An ideal gas goes around the triangular cycle A → B → C → A. What is the net work done ON the gas in one cycle?',
      opts: ['+2P₀V₀', '−2P₀V₀', '+4P₀V₀', '−4P₀V₀'], ans: 0,
      why: 'The enclosed area is ½(2V₀)(2P₀) = 2P₀V₀. The cycle runs counter-clockwise (expansion along the low-pressure side, compression along the high-pressure side), so the net work on the gas is positive.' },
    { kind: 'Proportional', topic: 'Heat engines', lesson: 'u4-cycles',
      q: 'A heat engine with an efficiency of 20% does 400 J of work each cycle. How much heat does it exhaust to the cold reservoir each cycle?',
      opts: ['1600 J', '2000 J', '80 J', '320 J'], ans: 0,
      why: 'e = W/Q<sub>in</sub>, so Q<sub>in</sub> = 400/0.20 = 2000 J. Energy is conserved over a cycle: Q<sub>out</sub> = Q<sub>in</sub> − W = 1600 J.' },
    { kind: 'Proportional', topic: 'Heat engines', lesson: 'u4-cycles',
      q: 'Engine A takes in 1000 J of heat and exhausts 600 J per cycle. Engine B takes in 2000 J and exhausts 1500 J per cycle. Which is correct?',
      opts: ['A is more efficient, even though B does more work per cycle.', 'B is more efficient, because it does more work per cycle.', 'They are equally efficient, because both exhaust heat.', 'B is more efficient, because it takes in more heat.'], ans: 0,
      why: 'A: W = 400 J, e = 400/1000 = 40%. B: W = 500 J, e = 500/2000 = 25%. Efficiency is the fraction of heat input turned into work, not the amount of work.' },
    { kind: 'Conceptual', topic: 'Second law', lesson: 'u4-cycles',
      q: 'An inventor claims four engines, each running in a cycle between a hot and a cold reservoir. Which claim must be rejected by the second law (even though it conserves energy)?',
      opts: ['Takes in 1000 J from the hot reservoir and does 1000 J of work, exhausting nothing.', 'Takes in 1000 J and does 300 J of work, exhausting 700 J.', 'Takes in 500 J and does 100 J of work, exhausting 400 J.', 'Takes in 1000 J and does 50 J of work, exhausting 950 J.'], ans: 0,
      why: 'The second law says no cyclic engine can turn all its input heat into work: some heat must be exhausted to a colder reservoir, so e < 1. The other three conserve energy and have e < 1.' },
    { kind: 'Conceptual', topic: 'Second law', lesson: 'u4-cycles',
      q: 'An ice cube melts in a warm room (the room plus ice is isolated). What happens to entropy?',
      opts: ['The ice\'s entropy increases, the room\'s decreases by less, and the total increases.', 'The ice\'s entropy increases and the room\'s decreases by the same amount, so the total is unchanged.', 'Both entropies decrease, because energy is spread out.', 'The total entropy decreases, because the ice becomes more ordered as water.'], ans: 0,
      why: 'The same heat leaves the warm room and enters the cold ice. The room loses Q/T<sub>room</sub> of entropy and the ice gains Q/T<sub>ice</sub>, which is larger because T<sub>ice</sub> is lower. Total entropy of an isolated system increases in any real process.' },
    { kind: 'Conceptual', topic: 'Second law', lesson: 'u4-cycles',
      q: 'A refrigerator moves heat from its cold interior to the warmer kitchen. Why does this not violate the second law?',
      opts: ['Work is done on the refrigerant, and the kitchen receives more heat than leaves the interior, so total entropy still increases.', 'Heat naturally flows from cold to hot inside a refrigerator.', 'The second law applies only to heat engines, not refrigerators.', 'The refrigerator destroys the heat it removes, so no entropy is produced.'], ans: 0,
      why: 'Heat flows from cold to hot only when work is supplied. The heat dumped into the kitchen is Q<sub>cold</sub> + W, and the entropy the kitchen gains outweighs what the interior loses.' },
  ];

  // =====================================================================
  // Calculation bank: randomized numbers, typed answers, worked solutions.
  // =====================================================================
  const CALC = [
    (r) => { const Tc = r.pick([0, 20, 27, 100, 227, 527]), Tk = Tc + 273, K = 1.5 * KB * Tk;
      return { topic: 'Kinetic theory', lesson: 'u4-temperature', q: `What is the average translational kinetic energy of a molecule in a gas at ${Tc} °C?`, unit: 'J', ans: K,
        sol: `Convert to kelvin: T = ${Tc} + 273 = ${Tk} K. K̄ = 3/2 k<sub>B</sub>T = 1.5 × (1.38×10<sup>−23</sup>)(${Tk}) = <b>${num(K)} J</b>.` }; },
    (r) => { const [g, M] = r.pick([['helium', 4], ['neon', 20], ['nitrogen (N₂)', 28], ['oxygen (O₂)', 32], ['argon', 40]]), Tk = r.pick([250, 300, 400, 600, 900]);
      const v = Math.sqrt((3 * R * Tk) / (M / 1000));
      return { topic: 'Kinetic theory', lesson: 'u4-temperature', q: `What is the rms speed of ${g} molecules (molar mass ${M} g/mol) at ${Tk} K?`, unit: 'm/s', ans: v,
        sol: `½mv² = 3/2 k<sub>B</sub>T per molecule, or per mole v<sub>rms</sub> = √(3RT/M) with M in kg/mol: √(3 × 8.31 × ${Tk} / ${M / 1000}) = <b>${num(v)} m/s</b>.` }; },
    (r) => { const n = r.pick([0.5, 1, 2, 3, 4]), Tc = r.pick([0, 20, 27, 100, 150]), V = r.pick([5, 10, 20, 25, 40]);
      const P = (n * R * (Tc + 273)) / (V / 1000) / 1000;
      return { topic: 'Ideal gas law', lesson: 'u4-ideal-gas', q: `${n} mol of an ideal gas at ${Tc} °C fills a ${V} L container. What is its pressure, in kPa?`, unit: 'kPa', ans: P,
        sol: `P = nRT/V = (${n})(8.31)(${Tc + 273})/(${V}×10<sup>−3</sup>) = ${num(P * 1000)} Pa = <b>${num(P)} kPa</b>. (Kelvin and m³!)` }; },
    (r) => { const P = r.pick([100, 150, 200, 250]), V = r.pick([1, 2, 5, 10]), Tk = r.pick([250, 300, 350, 400]);
      const N = (P * 1000 * V / 1000) / (KB * Tk);
      return { topic: 'Ideal gas law', lesson: 'u4-ideal-gas', q: `A ${V} L container holds an ideal gas at ${P} kPa and ${Tk} K. How many molecules are in it?`, unit: 'molecules', ans: N,
        sol: `PV = Nk<sub>B</sub>T, so N = PV/(k<sub>B</sub>T) = (${P}×10<sup>3</sup>)(${V}×10<sup>−3</sup>)/[(1.38×10<sup>−23</sup>)(${Tk})] = <b>${num(N)}</b>.` }; },
    (r) => { const P1 = r.pick([100, 120, 150, 200]), V1 = r.pick([4, 6, 8, 12]), T1c = r.pick([0, 20, 27, 50]), V2 = r.pick([2, 3, 5, 10, 16]), T2c = r.pick([-23, 77, 100, 127, 200]);
      const P2 = (P1 * V1 * (T2c + 273)) / (V2 * (T1c + 273));
      return { topic: 'Ideal gas law', lesson: 'u4-ideal-gas', q: `A sealed sample of gas is at ${P1} kPa, ${V1} L and ${T1c} °C. It is changed to ${V2} L and ${T2c} °C. What is its new pressure, in kPa?`, unit: 'kPa', ans: P2,
        sol: `n is fixed, so P₁V₁/T₁ = P₂V₂/T₂ with T in kelvin: P₂ = P₁(V₁/V₂)(T₂/T₁) = ${P1} × (${V1}/${V2}) × (${T2c + 273}/${T1c + 273}) = <b>${num(P2)} kPa</b>.` }; },
    (r) => { const n = r.pick([0.5, 1, 2, 4]), P = r.pick([100, 150, 200, 300]), V = r.pick([5, 10, 20, 30]);
      const Tk = (P * V) / (n * R), K = 1.5 * KB * Tk;
      return { topic: 'Kinetic theory', lesson: 'u4-temperature', q: `${n} mol of ideal gas is at ${P} kPa in a volume of ${V} L. What is the average translational kinetic energy of one molecule?`, unit: 'J', ans: K,
        sol: `First the temperature: T = PV/(nR) = (${P}×10<sup>3</sup>)(${V}×10<sup>−3</sup>)/(${n} × 8.31) = ${num(Tk)} K. Then K̄ = 3/2 k<sub>B</sub>T = 1.5(1.38×10<sup>−23</sup>)(${num(Tk)}) = <b>${num(K)} J</b>.` }; },
    (r) => { const [m, k] = r.pick([['copper', 400], ['aluminum', 240], ['steel', 50]]), A = r.pick([1, 2, 4, 5]), L = r.pick([10, 20, 25, 50]), Th = r.pick([60, 80, 100, 150]), Tc = r.pick([0, 10, 20]);
      const P = (k * A * 1e-4 * (Th - Tc)) / (L / 100);
      return { topic: 'Conduction', lesson: 'u4-heat', q: `A ${m} rod (k = ${k} W/(m·K)) ${L} cm long with a cross-section of ${A} cm² connects reservoirs at ${Th} °C and ${Tc} °C. What is the rate of heat flow through it?`, unit: 'W', ans: P,
        sol: `Q/Δt = kAΔT/L = (${k})(${A}×10<sup>−4</sup>)(${Th - Tc})/(${L / 100}) = <b>${num(P)} W</b>.` }; },
    (r) => { const A = r.pick([1.0, 1.5, 2.0, 2.4]), d = r.pick([3, 4, 5, 6]), Tout = r.pick([-10, -5, 0, 5]), t = r.pick([10, 30, 60]);
      const rate = (0.8 * A * (20 - Tout)) / (d / 1000), Q = (rate * t * 60) / 1e6;
      return { topic: 'Conduction', lesson: 'u4-heat', q: `A single glass window pane (k = 0.8 W/(m·K)) has area ${A} m² and thickness ${d} mm. The inside surface is at 20 °C and the outside surface at ${Tout} °C. How much heat is conducted through it in ${t} minutes? (Give the answer in MJ.)`, unit: 'MJ', ans: Q,
        sol: `Rate: Q/Δt = kAΔT/L = (0.8)(${A})(${20 - Tout})/(${d}×10<sup>−3</sup>) = ${num(rate)} W. Over ${t} min = ${t * 60} s: Q = ${num(rate)} × ${t * 60} = ${num(rate * t * 60)} J = <b>${num(Q)} MJ</b>.` }; },
    (r) => { const [s, c] = r.pick([['water', CW], ['aluminum', 900], ['copper', 385], ['iron', 450]]), m = r.pick([200, 250, 500, 750]), dT = r.pick([15, 20, 30, 45]);
      const Q = (m / 1000) * c * dT / 1000;
      return { topic: 'Specific heat', lesson: 'u4-heat', q: `How much heat is needed to raise the temperature of ${m} g of ${s} (c = ${c} J/(kg·K)) by ${dT} °C? (Give the answer in kJ.)`, unit: 'kJ', ans: Q,
        sol: `Q = mcΔT = (${m / 1000})(${c})(${dT}) = ${num(Q * 1000)} J = <b>${num(Q)} kJ</b>.` }; },
    (r) => { const [s, c] = r.pick([['aluminum', 900], ['copper', 385], ['iron', 450]]), m1 = r.pick([100, 200, 300, 500]), T1 = r.pick([90, 100, 150, 200]), m2 = r.pick([200, 300, 500]), T2 = r.pick([15, 20, 25]);
      const a = (m1 / 1000) * c, b = (m2 / 1000) * CW, Tf = (a * T1 + b * T2) / (a + b);
      return { topic: 'Specific heat', lesson: 'u4-heat', q: `A ${m1} g block of ${s} (c = ${c} J/(kg·K)) at ${T1} °C is dropped into ${m2} g of water (c = ${CW} J/(kg·K)) at ${T2} °C in an insulated cup. What is the final temperature, in °C?`, unit: '°C', ans: Tf,
        sol: `Heat lost by the block = heat gained by the water: (${m1 / 1000})(${c})(${T1} − T) = (${m2 / 1000})(${CW})(T − ${T2}). So ${num(a)}(${T1} − T) = ${num(b)}(T − ${T2}), giving T = (${num(a)}·${T1} + ${num(b)}·${T2})/(${num(a)} + ${num(b)}) = <b>${num(Tf)} °C</b>.` }; },
    (r) => { const Qm = r.int(2, 9) * 100, qin = r() < 0.5, exp = r() < 0.5; let Wm = r.int(1, 9) * 50;
      let dU = (qin ? Qm : -Qm) + (exp ? -Wm : Wm); if (dU === 0) { Wm += 50; dU = (qin ? Qm : -Qm) + (exp ? -Wm : Wm); }
      const Q = qin ? Qm : -Qm, W = exp ? -Wm : Wm;
      return { topic: 'First law', lesson: 'u4-first-law', q: `A gas ${qin ? 'absorbs' : 'gives off'} ${Qm} J of heat while it ${exp ? `expands, doing ${Wm} J of work on its surroundings` : `is compressed, with ${Wm} J of work done on it`}. What is the change in its internal energy? (Include the sign.)`, unit: 'J', ans: dU, signed: true,
        sol: `ΔU = Q + W with W = work done ON the gas. Q = ${num(Q)} J; W = ${num(W)} J (${exp ? 'the gas does work, so work on it is negative' : 'work is done on it'}). ΔU = ${num(Q)} + (${num(W)}) = <b>${num(dU)} J</b>.` }; },
    (r) => { const P = r.pick([100, 150, 200, 300]), V1 = r.int(2, 8); let V2 = V1 + r.pick([-1, 1]) * r.int(1, 4); if (V2 < 1) V2 = V1 + (V1 - V2);
      const W = -P * (V2 - V1);
      return { topic: 'First law', lesson: 'u4-first-law', q: `A gas at a constant pressure of ${P} kPa goes from ${V1} L to ${V2} L. How much work is done ON the gas? (Include the sign.)`, unit: 'J', ans: W, signed: true,
        sol: `W = −PΔV = −(${P}×10<sup>3</sup> Pa)(${V2 - V1}×10<sup>−3</sup> m³) = <b>${num(W)} J</b>. ${W < 0 ? 'Negative: the gas expands and does work on its surroundings.' : 'Positive: the gas is compressed.'} (kPa × L = J.)` }; },
    (r) => { const P = r.pick([100, 150, 200, 250]), V1 = r.pick([2, 4, 5, 10]), V2 = V1 + r.pick([2, 3, 5, 6]);
      const dV = V2 - V1, W = -P * dV, dU = 1.5 * P * dV, Q = dU - W;
      return { topic: 'First law', lesson: 'u4-first-law', q: `A monatomic ideal gas expands at a constant ${P} kPa from ${V1} L to ${V2} L. How much heat is added to it?`, unit: 'J', ans: Q,
        sol: `W = −PΔV = −(${P})(${dV}) = ${num(W)} J (kPa·L = J). ΔU = 3/2 nRΔT = 3/2 PΔV = ${num(dU)} J. Q = ΔU − W = ${num(dU)} + ${-W} = <b>${num(Q)} J</b> (that is 5/2 PΔV).` }; },
    (r) => { const V = r.pick([2, 5, 10, 20]), P1 = r.pick([100, 150, 200, 300]); let P2 = r.pick([50, 120, 250, 400]); if (P2 === P1) P2 += 30;
      const Q = 1.5 * V * (P2 - P1);
      return { topic: 'First law', lesson: 'u4-first-law', q: `A monatomic ideal gas in a rigid ${V} L container goes from ${P1} kPa to ${P2} kPa. How much heat is added to the gas? (Include the sign.)`, unit: 'J', ans: Q, signed: true,
        sol: `Rigid, so W = 0 and Q = ΔU = 3/2 nRΔT = 3/2 VΔP = 1.5 × ${V} × (${P2} − ${P1}) = <b>${num(Q)} J</b>${Q < 0 ? ' (heat leaves the gas)' : ''}. (kPa·L = J.)` }; },
    (r) => { const n = r.pick([0.5, 1, 2, 3]), W = r.pick([200, 500, 800, 1200, 1500]);
      const dT = (2 * W) / (3 * n * R);
      return { topic: 'First law', lesson: 'u4-first-law', q: `${n} mol of a monatomic ideal gas is compressed in an insulated cylinder; ${W} J of work is done on it. By how much does its temperature rise, in K?`, unit: 'K', ans: dT,
        sol: `Insulated: Q = 0, so ΔU = W = ${W} J. ΔU = 3/2 nRΔT, so ΔT = 2W/(3nR) = 2(${W})/(3 × ${n} × 8.31) = <b>${num(dT)} K</b>.` }; },
    (r) => { const P1 = r.pick([100, 150, 200]), V1 = r.pick([2, 4, 6]), P2 = r.pick([50, 100, 300, 400]); let V2 = r.pick([3, 5, 8, 2]); if (P1 * V1 === P2 * V2) V2 += 1;
      const dU = 1.5 * (P2 * V2 - P1 * V1);
      return { topic: 'First law', lesson: 'u4-first-law', q: `A monatomic ideal gas goes from (${P1} kPa, ${V1} L) to (${P2} kPa, ${V2} L). What is the change in its internal energy? (Include the sign.)`, unit: 'J', ans: dU, signed: true,
        sol: `U = 3/2 nRT = 3/2 PV for a monatomic ideal gas, whatever the path. ΔU = 3/2(P₂V₂ − P₁V₁) = 1.5(${P2 * V2} − ${P1 * V1}) = <b>${num(dU)} J</b>. (kPa·L = J.)` }; },
    (r) => { const Pl = r.pick([100, 120, 150]), Ph = Pl + r.pick([50, 100, 150, 200]), V1 = r.pick([10, 15, 20]), V2 = V1 + r.pick([5, 10, 20, 25]);
      const W = (Ph - Pl) * (V2 - V1);
      return { topic: 'PV cycles', lesson: 'u4-cycles', q: `A gas is taken clockwise around a rectangle on a PV diagram with corners at pressures ${Pl} kPa and ${Ph} kPa and volumes ${V1} L and ${V2} L. How much net work does the gas do in one cycle?`, unit: 'J', ans: W,
        sol: `Net work = enclosed area = ΔP × ΔV = (${Ph - Pl} kPa)(${V2 - V1} L) = <b>${num(W)} J</b>. Clockwise, so the gas does positive net work.` }; },
    (r) => { const P0 = r.pick([100, 150, 200]), V0 = r.pick([2, 4, 5]), kp = r.pick([2, 3, 4]), kv = r.pick([2, 3, 4]);
      const W = 0.5 * (kp - 1) * P0 * (kv - 1) * V0;
      return { topic: 'PV cycles', lesson: 'u4-cycles', q: `A gas goes around a triangular cycle with corners at (${V0} L, ${P0} kPa), (${kv * V0} L, ${P0} kPa) and (${V0} L, ${kp * P0} kPa). What is the magnitude of the net work per cycle?`, unit: 'J', ans: W,
        sol: `Net work = area of the triangle = ½ × base × height = ½(${kv * V0} − ${V0} L)(${kp * P0} − ${P0} kPa) = <b>${num(W)} J</b>.` }; },
    (r) => { const Qin = r.int(5, 20) * 100, f = r.pick([0.6, 0.65, 0.7, 0.75, 0.8, 0.85]), Qout = Math.round(Qin * f);
      const e = (100 * (Qin - Qout)) / Qin;
      return { topic: 'Heat engines', lesson: 'u4-cycles', q: `A heat engine absorbs ${Qin} J of heat and exhausts ${Qout} J each cycle. What is its efficiency, in percent?`, unit: '%', ans: e,
        sol: `Over a cycle ΔU = 0, so W<sub>out</sub> = Q<sub>in</sub> − Q<sub>out</sub> = ${Qin - Qout} J. e = W/Q<sub>in</sub> = ${Qin - Qout}/${Qin} = <b>${num(e)}%</b>.` }; },
    (r) => { const e = r.pick([20, 25, 30, 40]), P = r.pick([5, 10, 20, 50]);
      const Qin = P / (e / 100), Qout = Qin - P;
      return { topic: 'Heat engines', lesson: 'u4-cycles', q: `An engine with ${e}% efficiency delivers ${P} kW of mechanical power. At what rate does it exhaust heat to the environment, in kW?`, unit: 'kW', ans: Qout,
        sol: `Heat input rate = power/e = ${P}/${e / 100} = ${num(Qin)} kW. Exhaust rate = input − output = ${num(Qin)} − ${P} = <b>${num(Qout)} kW</b>.` }; },
    (r) => { const Pl = r.pick([100, 150]), Ph = Pl + r.pick([50, 100, 150]), V1 = r.pick([10, 20]), V2 = V1 + r.pick([10, 20, 30]);
      const W = (Ph - Pl) * (V2 - V1), QAB = 2.5 * Ph * (V2 - V1), QDA = 1.5 * V1 * (Ph - Pl), e = (100 * W) / (QAB + QDA);
      return { topic: 'Heat engines', lesson: 'u4-cycles', q: `A monatomic ideal gas runs clockwise around a rectangular cycle: A (${V1} L, ${Ph} kPa) → B (${V2} L, ${Ph} kPa) → C (${V2} L, ${Pl} kPa) → D (${V1} L, ${Pl} kPa) → A. Heat enters only on D → A and A → B. What is the efficiency, in percent?`, unit: '%', ans: e,
        sol: `W<sub>net</sub> = area = (${Ph - Pl})(${V2 - V1}) = ${num(W)} J. Heat in: A→B at constant P: Q = 5/2 PΔV = 2.5(${Ph})(${V2 - V1}) = ${num(QAB)} J. D→A at constant V: Q = 3/2 VΔP = 1.5(${V1})(${Ph - Pl}) = ${num(QDA)} J. e = ${num(W)}/${num(QAB + QDA)} = <b>${num(e)}%</b>.` }; },
  ];

  LESSONS.push(PRTest.lesson({
    unit: 4, order: 99, id: 'u4-test', title: 'Test yourself: thermodynamics', store: 'u4test',
    scope: 'everything from temperature and the ideal gas law to heat engines and the second law',
    help: 'Use R = 8.31 J/(mol·K), k<sub>B</sub> = 1.38×10<sup>−23</sup> J/K, T(K) = T(°C) + 273, and ΔU = Q + W with W done <b>on</b> the gas. 1 kPa·L = 1 J.',
    NOCALC, CALC,
  }));
  window.PR_U4_TEST = { NOCALC, CALC };
})();
