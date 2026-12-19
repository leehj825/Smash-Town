// Phone use of donuts and body armour, and the baton and magazines surviving a reload. node tests/inventory.cjs
const { spawn, execSync } = require('child_process');
const path = require('path');
let chromium;
try { ({ chromium } = require('playwright')); } catch { console.error('playwright is not installed'); process.exit(2); }
const PORT = Number(process.env.PORT) || 4194, root = path.resolve(__dirname, '..');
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
    const boot = async () => { await p.waitForFunction(() => window.__smash); await p.evaluate(() => window.__smash.startGame()); await p.waitForTimeout(800); };
    await p.goto(`http://localhost:${PORT}/`); await boot();

    await p.evaluate(() => {
      const G = window.__smash.game;
      G.enterExit(); G.gear.give('donut', 2); G.gear.give('vest', 1);
      G.humans.player.hp = 10; G.humans.armor = 0; G.update(0.05);
    });
    const openWheel = async () => { await p.locator('#btn-gear').tap(); await p.evaluate(() => window.__smash.game.update(0.05)); await p.locator('#wheel.open').waitFor(); };
    await openWheel();
    const layout = await p.evaluate(() => {
      const r = (e) => e.getBoundingClientRect();
      const heals = [...document.querySelectorAll('.wheel-heal')].map(r), items = [...document.querySelectorAll('.wheel-item')].map(r);
      return {
        n: heals.length,
        inside: heals.every((a) => a.left >= 0 && a.top >= 0 && a.right <= innerWidth && a.bottom <= innerHeight),
        clear: heals.every((a) => items.every((c) => !(a.left < c.right - 1 && c.left < a.right - 1 && a.top < c.bottom - 1 && c.top < a.bottom - 1))),
      };
    });
    ok(layout.n === 2 && layout.inside && layout.clear, 'the wheel shows donut and armour buttons clear of the weapons', JSON.stringify(layout));
    await p.locator('.wheel-heal[data-gear="donut"]').tap();
    await openWheel();
    await p.locator('.wheel-heal[data-gear="vest"]').tap();
    const used = await p.evaluate(() => { const G = window.__smash.game; return { hp: G.humans.player.hp, armor: G.humans.armor, donut: G.gear.count('donut'), vest: G.gear.count('vest'), open: G.gear.wheelOpen }; });
    ok(used.hp > 10 && used.armor === 50 && used.donut === 1 && used.vest === 0 && !used.open, 'tapping them uses one of each on a phone', JSON.stringify(used));

    // walk over a dropped baton, fire a few rounds, then reload the page straight away
    const before = await p.evaluate(() => {
      const G = window.__smash.game, H = G.humans;
      H.dropBaton(H.player.x, H.player.z); G.state = 'play';
      for (let i = 0; i < 5; i++) G.update(0.05);
      G.guns.buyGun('smg'); H.guns = G.guns.flags(); G.guns.mag.smg = 7; G.guns.mag.pistol = 0;
      return { baton: H.unlockedBaton, mag: { smg: 7, pistol: 0 } };
    });
    await p.reload(); await boot();
    const after = await p.evaluate(() => { const G = window.__smash.game; return { baton: G.humans.unlockedBaton, owned: G.humans.weaponOwned(2), smg: G.guns.mag.smg, pistol: G.guns.mag.pistol }; });
    ok(before.baton && after.baton && after.owned, 'the baton is still there after a reload', JSON.stringify(after));
    ok(after.smg === 7 && after.pistol === 0, 'magazines keep their rounds after a reload', JSON.stringify(after));
  } catch (e) { ok(false, 'ran', String(e)); }
  if (errs.length) ok(false, 'no page errors', errs.slice(0, 2).join('|'));
  await b.close(); srv.kill(); process.exit(fails ? 1 : 0);
})();
