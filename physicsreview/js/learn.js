// Lesson shell: sidebar, hash routing, prev/next, cleanup of running sims.
(function () {
  const lessons = window.LESSONS.slice().sort((a, b) => PR.unitRank(a.unit) - PR.unitRank(b.unit) || a.order - b.order);
  const side = document.getElementById('sidebar');
  const main = document.getElementById('lesson');
  let cleanup = null;

  function seen() {
    try { return JSON.parse(localStorage.getItem(PR.key('seen')) || '[]'); } catch (e) { return []; }
  }
  function markSeen(id) {
    try {
      const s = new Set(seen()); s.add(id);
      localStorage.setItem(PR.key('seen'), JSON.stringify([...s]));
    } catch (e) {}
  }

  // Chapters (units) the reader chose to hide: kept in localStorage, skipped by prev/next.
  function hidden() {
    try { return new Set(JSON.parse(localStorage.getItem(PR.key('hidden-units')) || '[]').map(Number)); } catch (e) { return new Set(); }
  }
  function setHidden(set) {
    try { localStorage.setItem(PR.key('hidden-units'), JSON.stringify([...set])); } catch (e) {}
  }
  const units = [...new Set(lessons.map((l) => l.unit))];
  let picking = false;

  function chooser(hid) {
    const courses = [...new Set(units.map((u) => PR.unitInfo(u).course))];
    return `<div class="ch-pick">
      <div class="ch-pick-head"><b>Show chapters</b><button type="button" class="btn small" data-ch="done">Done</button></div>
      <div class="ch-quick">${courses.map((c) => `<button type="button" class="btn small" data-ch="only" data-course="${PR.esc(c)}">Only ${PR.esc(c.replace('AP ', ''))}</button>`).join('')}<button type="button" class="btn small" data-ch="all">Show all</button></div>
      ${courses.map((c) => `<div class="ch-course">${PR.esc(c)}</div>${units.filter((u) => PR.unitInfo(u).course === c).map((u) => `<label class="ch-row"><input type="checkbox" data-unit="${u}" ${hid.has(u) ? '' : 'checked'}> <span>${PR.unitName(u)}</span></label>`).join('')}`).join('')}
    </div>`;
  }

  function buildSidebar(activeId) {
    const done = new Set(seen());
    const hid = hidden();
    const shown = units.filter((u) => !hid.has(u)).length;
    let html = `<div class="ch-bar"><button type="button" class="btn small" data-ch="pick" aria-expanded="${picking}">${picking ? 'Close' : 'Choose chapters'}</button>${hid.size ? `<span class="muted">${shown} of ${units.length} shown</span>` : ''}</div>`;
    if (picking) html += chooser(hid);
    let unit = null, course = null, headed = null;
    let n = 0;
    lessons.forEach((l) => {
      const info = PR.unitInfo(l.unit);
      const off = hid.has(l.unit);
      if (l.unit !== unit) { unit = l.unit; n = 0; }
      n++;
      if (off && l.id !== activeId) return;
      if (info.course !== course) { course = info.course; html += `<h2>${PR.esc(course)}</h2>`; }
      if (headed !== l.unit) { headed = l.unit; html += `<h3><span>${PR.unitName(l.unit)}</span><button type="button" class="ch-hide" title="Hide this chapter" aria-label="Hide ${PR.esc(PR.unitName(l.unit))}" data-u="${l.unit}"></button></h3>`; }
      const cls = [l.id === activeId ? 'active' : '', done.has(l.id) ? 'done' : ''].join(' ');
      html += `<a href="#${l.id}" class="${cls}"><span class="n">${info.n}.${n}</span><span>${PR.esc(l.title)}</span></a>`;
    });
    if (hid.size) html += `<button type="button" class="ch-hidden-note" data-ch="all">${hid.size} hidden ${hid.size === 1 ? 'chapter' : 'chapters'} · show all</button>`;
    side.innerHTML = html;
  }

  side.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const hid = hidden();
    const cur = location.hash.slice(1);
    if (b.dataset.u) { hid.add(+b.dataset.u); setHidden(hid); }
    else if (b.dataset.ch === 'pick') picking = !picking;
    else if (b.dataset.ch === 'done') picking = false;
    else if (b.dataset.ch === 'all') { setHidden(new Set()); }
    else if (b.dataset.ch === 'only') { setHidden(new Set(units.filter((u) => PR.unitInfo(u).course !== b.dataset.course))); }
    else return;
    buildSidebar(cur || (lessons[0] && lessons[0].id));
    renderNav();
  });
  side.addEventListener('change', (e) => {
    const c = e.target.closest('input[data-unit]');
    if (!c) return;
    const hid = hidden();
    if (c.checked) hid.delete(+c.dataset.unit); else hid.add(+c.dataset.unit);
    if (hid.size === units.length) { hid.delete(+c.dataset.unit); c.checked = true; } // keep at least one chapter
    setHidden(hid);
    buildSidebar(location.hash.slice(1) || lessons[0].id);
    renderNav();
  });

  // Prev/next skip hidden chapters.
  let navIdx = 0;
  function renderNav() {
    const nav = main.querySelector('.lesson-nav');
    if (!nav) return;
    const hid = hidden();
    const vis = (l) => !hid.has(l.unit);
    let prev = null, next = null;
    for (let i = navIdx - 1; i >= 0; i--) if (vis(lessons[i])) { prev = lessons[i]; break; }
    for (let i = navIdx + 1; i < lessons.length; i++) if (vis(lessons[i])) { next = lessons[i]; break; }
    nav.innerHTML =
      (prev ? `<a href="#${prev.id}"><small>← Previous</small>${prev.title}</a>` : '<span></span>') +
      (next ? `<a href="#${next.id}" style="text-align:right"><small>Next →</small>${next.title}</a>` : '<span></span>');
  }

  function show() {
    const id = location.hash.slice(1);
    const hid0 = hidden();
    let idx = lessons.findIndex((l) => l.id === id);
    if (idx < 0) idx = Math.max(0, lessons.findIndex((l) => !hid0.has(l.unit)));
    navIdx = idx;
    const l = lessons[idx];
    if (!l) { main.innerHTML = '<p class="muted">No lessons loaded.</p>'; return; }
    if (typeof cleanup === 'function') { try { cleanup(); } catch (e) {} }
    cleanup = null;
    main.innerHTML = '';
    const head = document.createElement('div');
    head.innerHTML = `<div class="kicker">${PR.unitInfo(l.unit).course} · ${PR.unitName(l.unit)}</div><h1>${l.title}</h1>`;
    const body = document.createElement('div');
    main.append(head, body);
    try { cleanup = l.render(body); } catch (e) { body.innerHTML = `<p class="feedback bad">This lesson failed to load: ${PR.esc(e.message)}</p>`; console.error(e); }
    if (window.PRCore) { try { PRCore.decorate(l, body, main); } catch (e) { console.error(e); } }
    const nav = document.createElement('div');
    nav.className = 'lesson-nav';
    main.append(nav);
    renderNav();
    PR.math(main);
    PR.wireChecks(main);
    markSeen(l.id);
    buildSidebar(l.id);
    side.classList.remove('open');
    window.scrollTo(0, 0);
  }

  document.getElementById('sideToggle').addEventListener('click', () => side.classList.toggle('open'));
  window.addEventListener('hashchange', show);
  show();
})();
