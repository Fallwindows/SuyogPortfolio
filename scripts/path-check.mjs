// Renders mastery-path concepts in headless Chrome: reports page errors, blank visuals and a full test run.
// node scripts/path-check.mjs [idPrefix] [--shots dir] [--port 4173]
import { spawn, execSync } from 'node:child_process'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
let chromium;
try { ({ chromium } = await import('playwright')); } catch (e) { ({ chromium } = await import(path.join(execSync('npm root -g').toString().trim(), 'playwright', 'index.mjs'))); }
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const prefix = args.find((a, i) => !a.startsWith('--') && !(i > 0 && args[i - 1].startsWith('--'))) || '';
const shots = opt('--shots', null), port = +opt('--port', 4100 + Math.floor(Math.random() * 800));
if (shots) fs.mkdirSync(shots, { recursive: true });
const srv = spawn(process.execPath, [path.join(root, 'scripts/dev-server.js'), String(port)], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 700));
const base = `http://localhost:${port}/physicsreview/path.html`;
let bad = 0;
const browser = await chromium.launch({ executablePath: fs.existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined });
try {
  const page = await browser.newPage({ viewport: { width: 1100, height: 900 } });
  // KaTeX from a local copy when the CDN is unreachable (set KATEX_DIST to katex/dist)
  if (process.env.KATEX_DIST) await page.route(/cdnjs\.cloudflare\.com\/ajax\/libs\/KaTeX\/[^/]+\/(.*)$/, (route) => {
    const rel = route.request().url().replace(/^.*\/KaTeX\/[^/]+\//, '');
    const f = path.join(process.env.KATEX_DIST, rel);
    if (!fs.existsSync(f)) return route.abort();
    route.fulfill({ body: fs.readFileSync(f), contentType: f.endsWith('.css') ? 'text/css' : f.endsWith('.js') ? 'text/javascript' : f.endsWith('.woff2') ? 'font/woff2' : 'application/octet-stream' });
  });
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/fonts|katex|cdnjs|Failed to load resource/i.test(m.text())) errs.push(m.text()); });
  await page.goto(base);
  const ids = await page.evaluate(() => PRPath.NODES.map((n) => n.id));
  // unlock everything (every node marked passed) so each one can be opened
  await page.evaluate(() => { const c = {}; PRPath.NODES.forEach((n) => { c[n.id] = { pass: true, best: 4, of: 5, tries: 1 }; }); localStorage.setItem(PRPath.STORE, JSON.stringify({ c, tot: { right: 0, asked: 0 } })); });
  for (const id of ids.filter((x) => x.startsWith(prefix) || (prefix && x.startsWith('cp-' + prefix)))) {
    errs.length = 0;
    const kind = id.startsWith('cp-') ? 'cp' : 'c';
    await page.goto(`${base}#${kind}/${id}`); await page.reload();
    await page.waitForTimeout(500);
    const info = await page.evaluate(() => {
      const t = document.querySelector('.pp-teach');
      const canv = t ? [...t.querySelectorAll('canvas')] : [];
      const blank = canv.filter((c) => { try { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; for (let i = 3; i < d.length; i += 4 * 97) if (d[i]) return false; return true; } catch (e) { return false; } }).length;
      return { canvases: canv.length, svgs: t ? t.querySelectorAll('svg').length : 0, blank, text: t ? t.innerText.length : 0 };
    });
    if (shots) await page.screenshot({ path: path.join(shots, `${id}.png`), fullPage: true });
    // run the test, always choosing option A, then check the result screen
    await page.click('[data-start]');
    let n = 0;
    while (await page.$('.pp-opts') && n < 12) {
      await page.click('.pp-opts button'); await page.click('[data-next]'); n++;
      if (shots && n === 1) {}
    }
    const result = await page.$('.pp-result');
    const visual = info.canvases + info.svgs;
    const probs = [...errs];
    if (kind === 'c' && !visual) probs.push('no visual (canvas or svg) in teach');
    if (info.blank) probs.push(`${info.blank} blank canvas(es)`);
    if (!result) probs.push('test did not reach a result');
    if (kind === 'c' && n !== 5) probs.push(`test had ${n} questions`);
    if (probs.length) bad++;
    console.log((probs.length ? 'FAIL ' : 'ok   ') + id.padEnd(26), `canvas ${info.canvases} svg ${info.svgs} text ${info.text}`, probs.length ? '\n     ' + probs.join('\n     ') : '');
  }
} finally { await browser.close(); srv.kill(); }
process.exit(bad ? 1 : 0);
