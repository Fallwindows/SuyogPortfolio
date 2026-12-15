// Shared helpers for Physics Review. Loaded first on every page.
window.PR = (function () {
  // Render KaTeX inside an element. Supports \( inline \) and \[ display \].
  function math(el) {
    if (window.renderMathInElement) {
      window.renderMathInElement(el, {
        delimiters: [
          { left: '\\[', right: '\\]', display: true },
          { left: '\\(', right: '\\)', display: false },
        ],
        throwOnError: false,
      });
    }
  }

  // Deterministic PRNG so both duel players generate identical problems from one seed.
  function rng(seed) {
    let a = seed >>> 0;
    const next = function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    next.range = (lo, hi) => lo + (hi - lo) * next();
    next.int = (lo, hi) => Math.floor(lo + (hi - lo + 1) * next()); // inclusive
    next.pick = (arr) => arr[Math.floor(next() * arr.length)];
    next.shuffle = (arr) => {
      const a2 = arr.slice();
      for (let i = a2.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        [a2[i], a2[j]] = [a2[j], a2[i]];
      }
      return a2;
    };
    return next;
  }

  // Round to n significant figures (returns a number).
  function sig(x, n = 3) {
    if (x === 0 || !isFinite(x)) return x;
    return Number(x.toPrecision(n));
  }

  // Format a number for display: plain for normal magnitudes, scientific (a × 10^b) otherwise.
  // Returns a KaTeX-ready string (no delimiters).
  function fmt(x, n = 3) {
    if (x === 0) return '0';
    const ax = Math.abs(x);
    if (ax >= 1e-3 && ax < 1e5) return String(sig(x, n));
    const e = Math.floor(Math.log10(ax));
    const m = sig(x / Math.pow(10, e), n);
    return `${m} \\times 10^{${e}}`;
  }

  function esc(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  // Wire up any .check blocks inside el (quick-check multiple choice).
  // Markup: <div class="check" data-answer="1"><div class="q">…</div><div class="opts"><button>…</button>…</div><div class="why">…</div></div>
  function wireChecks(el) {
    el.querySelectorAll('.check').forEach((box) => {
      const ans = Number(box.dataset.answer);
      const btns = box.querySelectorAll('.opts button');
      btns.forEach((b, i) =>
        b.addEventListener('click', () => {
          if (box.classList.contains('answered')) return;
          box.classList.add('answered');
          b.classList.add(i === ans ? 'right' : 'wrong');
          btns[ans].classList.add('right');
        })
      );
    });
  }

  // Read a CSS custom property (for canvas drawing that should follow the theme).
  function color(name) {
    return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  }

  // Size a canvas to its CSS width at device pixel ratio; returns {ctx, w, h} in CSS pixels.
  function fitCanvas(canvas, aspect = 0.5) {
    const dpr = window.devicePixelRatio || 1;
    const w = canvas.clientWidth || canvas.parentElement.clientWidth || 600;
    const h = Math.round(w * aspect);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.height = h + 'px';
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, w, h };
  }

  // Every unit on the site. Physics 2 keeps its original ids (1, 2) so saved stats
  // and open lobbies stay valid; Physics 1 units are 11–13. `rank` sets display order.
  // A page can set window.PR_SITE (before this file) to reuse the engine for another course:
  // { path, store (localStorage key prefix), net (broker topic base), units }.
  const SITE = window.PR_SITE || {};
  const UNITS = SITE.units || {
    11: { course: 'AP Physics 1', n: 1, name: 'Kinematics', rank: 1 },
    12: { course: 'AP Physics 1', n: 2, name: 'Force and Translational Dynamics', rank: 2 },
    13: { course: 'AP Physics 1', n: 3, name: 'Work, Energy, and Power', rank: 3 },
    1: { course: 'AP Physics 2', n: 1, name: 'Electrostatics', rank: 4 },
    2: { course: 'AP Physics 2', n: 2, name: 'Circuits', rank: 5 },
    3: { course: 'AP Physics 2', n: 3, name: 'Magnetism and Electromagnetic Induction', rank: 6 },
    4: { course: 'AP Physics 2', n: 4, name: 'Thermodynamics', rank: 7 },
  };
  const unitInfo = (u) => UNITS[u] || { course: '', n: u, name: '', rank: 99 };
  // "Unit 1 · Kinematics"
  const unitName = (u) => { const i = unitInfo(u); return `Unit ${i.n}${i.name ? ' · ' + i.name : ''}`; };
  // "Physics 1 · Unit 1" (for pills, where the topic sits next to it)
  const unitShort = (u) => { const i = unitInfo(u); return `${i.course.replace('AP ', '')} · Unit ${i.n}`.replace(/^ · /, ''); };
  const unitRank = (u) => unitInfo(u).rank;

  const path = SITE.path || '/physicsreview';
  const key = (name) => (SITE.store || 'pr-') + name; // localStorage key for this site

  return { math, rng, sig, fmt, esc, wireChecks, color, fitCanvas, UNITS, unitInfo, unitName, unitShort, unitRank, path, key, site: SITE };
})();
