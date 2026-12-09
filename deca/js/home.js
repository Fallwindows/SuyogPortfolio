// DECA Hospitality Review home: lessons opened, question-bank and duel accuracy by topic.
(function () {
  let seen = [], duel = {}, bank = {};
  try { seen = JSON.parse(localStorage.getItem(PR.key('seen')) || '[]'); } catch (e) {}
  try { duel = JSON.parse(localStorage.getItem(PR.key('stats')) || '{}'); } catch (e) {}
  try { bank = JSON.parse(localStorage.getItem(PR.key('bank')) || '{}'); } catch (e) {}
  if (seen.length) document.getElementById('learnCta').textContent = `${seen.length} of ${LESSONS.length} lessons opened · keep going →`;
  document.getElementById('bankBlurb').textContent = `${DH.bank.length} exam-level questions weighted like the state exam. Practice with instant reasoning, take a timed mock exam, or redo only the ones you missed.`;
  const missed = DH.bank.filter((q) => bank[q.id] && bank[q.id].w).length;
  if (missed) document.getElementById('bankCta').textContent = `${missed} missed question${missed === 1 ? '' : 's'} to redo →`;

  // Combine bank and duel attempts by exam area.
  const by = {};
  DH.bank.forEach((q) => {
    const s = bank[q.id];
    if (!s) return;
    const t = by[q.t] || (by[q.t] = { tries: 0, right: 0 });
    t.tries += s.n; t.right += s.c;
  });
  Object.entries(duel).forEach(([topic, s]) => {
    const t = by[topic] || (by[topic] = { tries: 0, right: 0 });
    t.tries += s.tries; t.right += s.right;
  });
  const el = document.getElementById('stats');
  const unitOf = (a) => ((window.DECA_AREAS || {})[a] || { unit: 2 }).unit;
  const rows = Object.entries(by).sort((a, b) => unitOf(a[0]) - unitOf(b[0]) || b[1].tries - a[1].tries);
  if (!rows.length) { el.innerHTML = '<p class="muted">Answer some bank questions or play a duel and your accuracy by exam area shows up here.</p>'; return; }
  el.innerHTML = rows.map(([topic, t]) => {
    const pct = Math.round((100 * t.right) / Math.max(1, t.tries));
    return `<div class="row"><span><span class="pill u${unitOf(topic)}">U${unitOf(topic)}</span> ${PR.esc(topic)}</span><span class="bar"><i style="width:${pct}%"></i></span><span class="muted mono">${t.right}/${t.tries}</span></div>`;
  }).join('');
})();
