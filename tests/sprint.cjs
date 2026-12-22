// Sprint button and stamina on foot. node tests/sprint.cjs
const { spawn, execSync } = require('child_process');
const path = require('path');
let chromium;
try { ({ chromium } = require('playwright')); } catch { console.error('playwright is not installed'); process.exit(2); }
const PORT = Number(process.env.PORT) || 4198, root = path.resolve(__dirname, '..');
let fails = 0;
const ok = (c, n, x = '') => { console.log(`${c ? 'PASS' : 'FAIL'}  ${n}${x ? '  ' + x : ''}`); if (!c) fails++; };
(async () => {
  if (!process.env.NO_BUILD) execSync('npm run build', { cwd: root, stdio: 'ignore' });
  const srv = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { cwd: root, stdio: 'ignore' });
  await new Promise((r) => setTimeout(r, 2500));
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const errs = [];
  try {
    const ctx = await b.newContext({ viewport: { width: 568, height: 320 }, hasTouch: true, isMobile: true });
    await ctx.addInitScript(() => { localStorage.setItem('smashtown.settings.v1', JSON.stringify({ tutorialDone: true })); });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(`http://localhost:${PORT}/`);
    await p.waitForFunction(() => window.__smash);
    await p.evaluate(() => window.__smash.startGame());
    await p.waitForTimeout(800);

    const a = await p.evaluate(() => {
      const G = window.__smash.game;
      if (!G.onFoot) G.enterExit();
      G.state = 'play';
      G.update(0.05);
      const btn = document.getElementById('btn-run');
      return { exists: !!btn, vbtn: btn && btn.dataset.vbtn, visible: btn && btn.offsetParent !== null };
    });
    ok(a.exists && a.vbtn === 'nitro', 'RUN button is a hold button wired to sprint', JSON.stringify(a));
    ok(a.visible, 'RUN button is visible on foot');

    // run for a while: speed rises and stamina drains, then the character is winded and slows to a walk
    const r = await p.evaluate(() => {
      const G = window.__smash.game, pl = G.humans.player, inp = G.input;
      G.humans.setPlayerActive(true, 0, 0, 0);
      G.humans.stamina = 1; G.humans.winded = false;
      inp.setVirtual('up', true); inp.setVirtual('nitro', true);
      let maxSpeed = 0, t = 0, windedAt = -1, s5 = 1;
      for (let i = 0; i < 400; i++) {
        G.update(0.05); t += 0.05;
        maxSpeed = Math.max(maxSpeed, pl.speed);
        if (Math.abs(t - 3) < 0.03) s5 = G.humans.stamina;
        if (G.humans.winded && windedAt < 0) windedAt = t;
      }
      const speedWinded = pl.speed;
      inp.setVirtual('nitro', false); inp.setVirtual('up', false);
      for (let i = 0; i < 20; i++) G.update(0.05);
      const low = G.humans.stamina;
      for (let i = 0; i < 160; i++) G.update(0.05);   // 8 s of rest
      return { maxSpeed, windedAt, s3: s5, speedWinded, low, after: G.humans.stamina, windedAfter: G.humans.winded };
    });
    ok(r.maxSpeed > 7.5, 'sprinting reaches sprint speed', JSON.stringify(r));
    ok(r.windedAt > 4 && r.windedAt < 9, 'stamina runs out after several seconds of sprinting');
    ok(r.s3 < 0.8 && r.s3 > 0.3, 'stamina drains while sprinting');
    ok(r.speedWinded < 6.2, 'winded: held sprint only walks');
    ok(r.after > r.low + 0.5 && !r.windedAfter, 'resting refills stamina and clears winded');
    ok(errs.length === 0, 'no page errors', errs.join('|'));
  } finally { await b.close(); srv.kill(); }
  process.exit(fails ? 1 : 0);
})();
