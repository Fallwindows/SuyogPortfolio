// Generates today's puzzle for every game via the real server path and checks no leaks / timing.
import { build } from '../api/_lib/util.js';
import { GAMES } from '../games/registry.js';
const date = process.argv[2] || new Date().toISOString().slice(0, 10);
let bad = 0;
for (const g of GAMES) {
  const t = Date.now(); const b = await build(g.id, date); const ms = Date.now() - t;
  const j = JSON.stringify(b.puzzle);
  const leak = b.par !== undefined && b.par !== null && typeof b.par !== 'object' && j.includes('"par"');
  if (leak || ms > 2000) bad++;
  console.log(g.id.padEnd(16), String(ms).padStart(5) + 'ms', 'puzzle', (j.length / 1024).toFixed(1) + 'KB', leak ? 'LEAK?' : '');
}
process.exit(bad ? 1 : 0);
