// Review page: today's due core ideas as a deck, unit cram decks, and the full list with levels.
(function () {
  const C = window.PRCore;
  const deck = document.getElementById('deck');
  let queue = [], pos = 0, label = '', right = 0, retried = new Set();

  const units = Object.keys(PR.UNITS).map(Number).filter((u) => C.forUnit(u).length)
    .sort((a, b) => PR.unitRank(a) - PR.unitRank(b));

  function stats() {
    const st = C.load();
    const met = C.IDEAS.filter((i) => st[i.id]).length;
    const solid = C.IDEAS.filter((i) => st[i.id] && st[i.id].box >= 4).length;
    const due = C.due().length;
    document.getElementById('rvStats').innerHTML =
      [[due, 'due today'], [met, `of ${C.IDEAS.length} met in lessons`], [solid, 'solid']]
        .map(([n, w]) => `<div><b>${n}</b><span>${w}</span></div>`).join('');
  }

  function start(list, name) {
    queue = list.slice(); pos = 0; right = 0; label = name; retried = new Set();
    show();
  }
  function show() {
    if (!queue.length) {
      const t = C.today(), st = C.load();
      const next = C.IDEAS.filter((i) => st[i.id] && st[i.id].due > t).map((i) => st[i.id].due).sort((a, b) => a - b)[0];
      deck.innerHTML = `<h2 class="review-h">Nothing due right now</h2><p class="muted">${
        Object.keys(st).length ? (next ? `Your next idea comes back ${next - t === 1 ? 'tomorrow' : `in ${next - t} days`}. ` : '') + 'Cram a unit below to keep going.' : 'Open a lesson and its core ideas join your review deck. Or cram a unit below.'}</p>
        <p style="margin-top:12px"><a class="btn" href="${PR.path}/learn.html">Go to the lessons</a></p>`;
      return;
    }
    if (pos >= queue.length) {
      deck.innerHTML = `<h2 class="review-h">${PR.esc(label)} done</h2><p>You had <b>${right}</b> of ${queue.length - retried.size} on the first try. ${retried.size ? `The ${C.plural(retried.size, 'one')} you missed will come back later today.` : ''}</p>
        <div class="row-btns"><button class="btn primary" id="again" type="button">Start today's review</button></div>`;
      document.getElementById('again').addEventListener('click', () => start(C.due(), "Today's review"));
      stats();
      return;
    }
    const idea = queue[pos];
    deck.innerHTML = `<div class="deck-top"><b>${PR.esc(label)}</b><span class="muted">${pos + 1} of ${queue.length}</span></div>
      <div class="deck-bar"><i style="width:${(pos / queue.length) * 100}%"></i></div>${C.card(idea, { big: true })}
      <p class="muted deck-lesson"><a href="${PR.path}/learn.html#${idea.lessons[0]}">Reread the lesson</a></p>`;
    deck.querySelector('.recall-show').focus();
  }
  C.wire(deck, (id, ok) => {
    if (ok && !retried.has(id)) right++;
    if (!ok && !retried.has(id)) { retried.add(id); queue.push(C.BY_ID[id]); }
    setTimeout(() => { pos++; show(); stats(); renderAll(); }, ok ? 650 : 1600);
  });

  function shuffle(a) { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; }

  document.getElementById('cram').innerHTML = units.map((u) => {
    const i = PR.unitInfo(u);
    return `<button class="btn" type="button" data-u="${u}"><span class="pill u${u}">${PR.esc(i.course.replace('AP ', ''))} · Unit ${i.n}</span> ${PR.esc(i.name)} <span class="muted">(${C.forUnit(u).length})</span></button>`;
  }).join('');
  document.getElementById('cram').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-u]');
    if (!b) return;
    const u = Number(b.dataset.u);
    start(shuffle(C.forUnit(u)), `Cram: ${PR.unitName(u)}`);
    deck.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  function renderAll() {
    const st = C.load();
    document.getElementById('allIdeas').innerHTML = units.map((u) => {
      const ideas = C.forUnit(u);
      const solid = ideas.filter((i) => st[i.id] && st[i.id].box >= 4).length;
      return `<details class="idea-unit"><summary><b>${PR.esc(PR.unitInfo(u).course)} · ${PR.esc(PR.unitName(u))}</b><span class="muted">${solid} of ${ideas.length} solid</span></summary>
        <ul class="idea-list">${ideas.map((i) => {
          const box = st[i.id] ? st[i.id].box : -1;
          const dots = [1, 2, 3, 4, 5].map((k) => `<i class="${box >= k ? 'on' : ''}"></i>`).join('');
          return `<li><span class="dots" title="${box < 0 ? 'Not met yet' : `Level ${box} of 5`}">${dots}</span><span>${i.say} <a href="${PR.path}/learn.html#${i.lessons[0]}" class="muted">lesson →</a></span></li>`;
        }).join('')}</ul></details>`;
    }).join('');
  }

  stats();
  renderAll();
  start(C.due(), "Today's review");
})();
