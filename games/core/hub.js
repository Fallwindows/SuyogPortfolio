import { GAMES } from '../registry.js';
import { doneScore, getStreak } from './client.js';
import { todayUTC } from './prng.js';
const today = todayUTC(); const grid = document.getElementById('grid');
for (const g of GAMES) {
  const s = doneScore(g.id, today);
  const a = document.createElement('a'); a.className = 'g-card' + (s !== null ? ' done' : ''); a.href = `/games/play.html?g=${g.id}`;
  a.innerHTML = '<small></small><b></b><span></span>';
  a.children[0].textContent = `#${g.n} · ${g.kind}`; a.children[1].textContent = g.name + (s !== null ? ` — ${s}` : ''); a.children[2].textContent = g.blurb;
  grid.append(a);
}
const st = getStreak(); document.getElementById('streak').textContent = `Streak ${st.n} · best ${st.best}`;
const tick = () => { const n = new Date(), t = Date.UTC(n.getUTCFullYear(), n.getUTCMonth(), n.getUTCDate() + 1), s = Math.floor((t - n) / 1000), f = x => String(x).padStart(2, '0'); document.getElementById('cd').textContent = `${f(Math.floor(s / 3600))}:${f(Math.floor(s % 3600 / 60))}:${f(s % 60)}`; };
tick(); setInterval(tick, 1000);
