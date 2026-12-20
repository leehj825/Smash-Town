// F beside a shop door and a parked car (or a person) asks which one is meant, on a phone and with keys. node tests/choices.cjs
const { spawn, execSync } = require('child_process');
const path = require('path');
let chromium;
try { ({ chromium } = require('playwright')); } catch { console.error('playwright is not installed'); process.exit(2); }
const PORT = Number(process.env.PORT) || 4197, root = path.resolve(__dirname, '..');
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

    // stand at an open shop door with a parked car beside it, then press F
    const atDoor = () => p.evaluate(() => {
      const G = window.__smash.game;
      if (!G.onFoot) G.enterExit();
      if (G.inside) G.insides.leave();
      G.state = 'play';
      const room = G.interiors.rooms.find((r) => !r.story && !r.doors && !G.shopClosed(r));
      const { x, z } = room.door;
      G.humans.setPlayerActive(true, x, z, 0);
      for (const v of [...G.vehicles]) if (Math.hypot(v.x - x, v.z - z) < 8) G.removeVehicle(v);
      G.spawnVehicle('sedan', 0xff0000, x + 2.4, z, 0, 'parked', true).owned = true;
      G.input.tap('KeyF'); G.update(0.02);
      return { buttons: [...document.querySelectorAll('#choose.open button')].map((e) => e.textContent), inside: !!G.inside, onFoot: G.onFoot };
    });

    const first = await atDoor();
    ok(first.buttons.length >= 3 && !first.inside && first.onFoot, 'a door and a car together open the picker', JSON.stringify(first));
    const fits = await p.evaluate(() => [...document.querySelectorAll('#choose button')].every((e) => { const r = e.getBoundingClientRect(); return r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight; }));
    ok(fits, 'every button is on a small phone screen');
    const carN = first.buttons.findIndex((s) => /vehicle|차/i.test(s));
    await p.locator('#choose button').nth(carN).tap();
    ok(await p.evaluate(() => !window.__smash.game.onFoot), 'tapping the car gets in');

    await atDoor();
    const shut = await p.evaluate(() => { const G = window.__smash.game; G.input.tap('Digit1'); G.update(0.02); return { inside: !!G.inside, open: G.choices.open }; });
    await p.waitForTimeout(1500);
    ok(!shut.open && await p.evaluate(() => !!window.__smash.game.inside), 'number 1 goes through the door');

    await atDoor();
    const away = await p.evaluate(() => {
      const G = window.__smash.game, pl = G.humans.player;
      G.humans.setPlayerActive(true, pl.x, pl.z + 4, 0); G.update(0.02);
      return { open: G.choices.open, onFoot: G.onFoot };
    });
    ok(!away.open && away.onFoot, 'walking off closes it without doing anything', JSON.stringify(away));
  } catch (e) { ok(false, 'ran', String(e)); }
  if (errs.length) ok(false, 'no page errors', errs.slice(0, 2).join('|'));
  await b.close(); srv.kill(); process.exit(fails ? 1 : 0);
})();
