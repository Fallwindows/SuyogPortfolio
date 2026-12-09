// DECA lessons. The lesson HTML lives in <template id="L-..."> blocks on learn.html; this file
// registers them with the shared lesson shell (/physicsreview/js/learn.js), adds quick checks
// from DH.questions for the lesson's areas, and renders the interactive widgets.
(function () {
  'use strict';
  const LESSONS = window.LESSONS || (window.LESSONS = []);
  const esc = (s) => PR.esc(s);

  // id, unit, order. Titles come from the template's data-title.
  const ORDER = [
    ['d-event', 1, 1], ['d-blueprint', 1, 2], ['d-case', 1, 3], ['d-glossary', 1, 4],
    ['d-info', 2, 1], ['d-comm', 2, 2],
    ['d-ops', 3, 1], ['d-law', 3, 2],
    ['d-guest', 4, 1], ['d-sell', 4, 2],
    ['d-ei', 5, 1], ['d-pd', 5, 2],
    ['d-fin', 6, 1], ['d-econ', 6, 2],
    ['d-product', 7, 1], ['d-mkt', 7, 2],
  ];
  // Quick-check areas (DH.questions use these area names).
  const CHECKS = {
    'd-info': ['Information Management'], 'd-comm': ['Communications'],
    'd-ops': ['Operations'], 'd-law': ['Law, HR & Management'],
    'd-guest': ['Customer Relations'], 'd-sell': ['Selling'],
    'd-ei': ['Emotional Intelligence'], 'd-pd': ['Professional Development'],
    'd-fin': ['Financial Analysis'], 'd-econ': ['Economics'],
    'd-product': ['Product/Service Management'], 'd-mkt': ['Marketing & Promotion'],
  };

  function check(q) {
    return `<div class="check" data-answer="${q.a}"><div class="q">${esc(q.q)}</div>
      <div class="opts">${q.c.map((c) => `<button type="button">${esc(c)}</button>`).join('')}</div>
      <div class="why">${esc(q.e)}</div></div>`;
  }

  function blueprint(el) {
    const tb = el.querySelector('#bpTable tbody');
    if (!tb) return;
    const max = Math.max(...DH.blueprint.map((r) => r[2]));
    tb.innerHTML = DH.blueprint.map((r) => `<tr><td>${esc(r[0])}</td><td class="n">${r[1]}</td><td class="n">${r[2]}</td><td class="n">${r[3]}</td>
      <td><div class="wbar" style="width:${(r[2] / max) * 100}%"></div></td></tr>`).join('');
  }

  function flash(box) {
    const cards = DH.flash.slice();
    let i = 0, flipped = false;
    box.innerHTML = `<div class="card flash" tabindex="0" role="button" aria-label="Flashcard, click to flip"></div>
      <div class="flash-nav"><button class="btn small" data-a="prev">← Prev</button><span class="muted" data-a="count"></span>
      <span><button class="btn small" data-a="shuffle">Shuffle</button> <button class="btn small" data-a="next">Next →</button></span></div>`;
    const card = box.querySelector('.flash'), count = box.querySelector('[data-a=count]');
    const draw = () => {
      card.innerHTML = flipped ? `<div class="back">${esc(cards[i][1])}</div>` : `<b>${esc(cards[i][0])}</b>`;
      count.textContent = `${i + 1} / ${cards.length} · ${flipped ? 'back' : 'front'}`;
    };
    const move = (d) => { i = (i + d + cards.length) % cards.length; flipped = false; draw(); };
    card.addEventListener('click', () => { flipped = !flipped; draw(); });
    card.addEventListener('keydown', (e) => {
      if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); flipped = !flipped; draw(); }
      else if (e.key === 'ArrowRight') move(1);
      else if (e.key === 'ArrowLeft') move(-1);
    });
    box.querySelector('[data-a=prev]').onclick = () => move(-1);
    box.querySelector('[data-a=next]').onclick = () => move(1);
    box.querySelector('[data-a=shuffle]').onclick = () => {
      for (let k = cards.length - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); [cards[k], cards[j]] = [cards[j], cards[k]]; }
      i = 0; flipped = false; draw();
    };
    draw();
  }

  function glossary(box) {
    const items = DH.flash.concat(DH.glossaryExtra).slice().sort((a, b) => a[0].toLowerCase().localeCompare(b[0].toLowerCase()));
    box.innerHTML = '<input type="text" class="search" placeholder="Search terms…" aria-label="Search glossary"><div class="gloss-list"></div>';
    const list = box.querySelector('.gloss-list');
    const draw = (f) => {
      f = (f || '').toLowerCase().trim();
      const hits = items.filter((g) => !f || (g[0] + ' ' + g[1]).toLowerCase().includes(f));
      list.innerHTML = hits.length ? hits.map((g) => `<div class="gloss-item"><b>${esc(g[0])}</b><span>${esc(g[1])}</span></div>`).join('') : '<p class="muted">No matching terms.</p>';
    };
    box.querySelector('input').addEventListener('input', (e) => draw(e.target.value));
    draw('');
  }

  ORDER.forEach(([id, unit, order]) => {
    const tpl = document.getElementById('L-' + id);
    if (!tpl) return;
    LESSONS.push({
      id, unit, order, title: tpl.dataset.title,
      render(el) {
        el.appendChild(tpl.content.cloneNode(true));
        const qs = (DH.questions || []).filter((q) => (CHECKS[id] || []).includes(q.t)).slice(0, 3);
        if (qs.length) el.insertAdjacentHTML('beforeend', '<h2>Check yourself</h2>' + qs.map(check).join(''));
        const areas = Object.keys(window.DECA_AREAS || {}).filter((a) => DECA_AREAS[a].lesson === id);
        if (areas.length) {
          const n = (DH.bank || []).filter((q) => areas.includes(q.t)).length;
          if (n) el.insertAdjacentHTML('beforeend', `<p style="margin-top:18px"><a href="${PR.path}/bank.html#${encodeURIComponent(areas[0])}">Practice ${n} exam-level questions on this →</a></p>`);
        }
        blueprint(el);
        el.querySelectorAll('[data-widget=flash]').forEach(flash);
        el.querySelectorAll('[data-widget=glossary]').forEach(glossary);
      },
    });
  });
})();
