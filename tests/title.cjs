// The title comes before the game is loaded: choosing costs no reload, and PLAY loads once and starts with the choices. node tests/title.cjs
const { spawn, execSync } = require('child_process');
const path = require('path');
let chromium;
try { ({ chromium } = require('playwright')); } catch { console.error('playwright is not installed'); process.exit(2); }
const PORT = Number(process.env.PORT) || 4195, root = path.resolve(__dirname, '..');
let fails = 0;
const ok = (c, n, x = '') => { console.log(`${c ? 'PASS' : 'FAIL'}  ${n}${x ? '  ' + x : ''}`); if (!c) fails++; };
(async () => {
  if (!process.env.NO_BUILD) execSync('npm run build', { cwd: root, stdio: 'ignore' });
  const srv = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { cwd: root, stdio: 'ignore' });
  await new Promise((r) => setTimeout(r, 2500));
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const errs = [];
  try {
    const p = await b.newPage({ viewport: { width: 844, height: 390 } });
    p.on('pageerror', (e) => errs.push(e.message));
    let loads = 0;
    p.on('load', () => loads++);
    await p.goto(`http://localhost:${PORT}/?title=1&mode=story`);
    await p.locator('#title').waitFor();
    const first = await p.evaluate(() => ({ game: !!window.__smash, loading: !document.getElementById('loading').hidden }));
    ok(!first.game && !first.loading, 'the title shows without loading the game', JSON.stringify(first));

    await p.locator('#slots button').nth(1).click();
    await p.locator('#diffs button').nth(0).click();
    const picked = await p.evaluate(() => ({
      slot: localStorage.getItem('smashtown.slot'), diff: localStorage.getItem('smashtown.diff'),
      sel: [...document.querySelectorAll('#slots button')].findIndex((x) => x.classList.contains('sel')), game: !!window.__smash,
    }));
    ok(loads === 1 && picked.slot === '2' && picked.diff === '0' && picked.sel === 1 && !picked.game, 'choosing a slot and difficulty does not reload', JSON.stringify({ ...picked, loads }));

    await p.locator('#btn-play').click();
    await p.waitForFunction(() => window.__smash && !document.getElementById('hud').hidden, null, { timeout: 120000 });
    const started = await p.evaluate(() => ({ title: !document.getElementById('title').hidden, loading: !document.getElementById('loading').hidden, mode: window.__smash.game.mode }));
    ok(loads === 1 && !started.title && !started.loading && started.mode === 'story', 'PLAY loads once and goes straight into the game', JSON.stringify({ ...started, loads }));
    ok(!errs.length, 'no page errors', errs.join(' | '));
  } finally {
    await b.close();
    srv.kill();
  }
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
