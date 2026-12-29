// Four slots, the slot bar on a phone, guns in storage. node tests/loadout.cjs
const { spawn, execSync } = require('child_process');
const path = require('path');
let chromium;
try { ({ chromium } = require('playwright')); } catch { console.error('playwright is not installed'); process.exit(2); }
const PORT = Number(process.env.PORT) || 4192, root = path.resolve(__dirname, '..');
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
    await ctx.addInitScript(() => { localStorage.setItem('smashtown.settings.v1', JSON.stringify({ tutorialDone: true })); window.g = () => window.__smash.game; });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push(e.message));
    const boot = async () => { await p.waitForFunction(() => window.__smash); await p.evaluate(() => window.__smash.startGame()); await p.waitForTimeout(800); };
    const S = (fn, a) => p.evaluate(fn, a);
    await p.goto(`http://localhost:${PORT}/`); await boot();
    await S(() => { const G = g(); G.enterExit(); for (const id of ['smg', 'shotgun']) G.guns.buyGun(id); G.humans.guns = G.guns.flags(); G.update(0.05); });

    const bar = await S(() => {
      const r = [...document.querySelectorAll('#loadout .slot')].map((e) => e.getBoundingClientRect());
      const others = [...document.querySelectorAll('#touch button, #stick, #prompt')].map((e) => e.getBoundingClientRect()).filter((c) => c.width);
      return {
        n: r.length,
        inside: r.every((a) => a.width > 0 && a.left >= 0 && a.right <= innerWidth && a.bottom <= innerHeight),
        clear: r.every((a) => others.every((c) => !(a.left < c.right - 1 && c.left < a.right - 1 && a.top < c.bottom - 1 && c.top < a.bottom - 1))),
      };
    });
    ok(bar.n === 5 && bar.inside && bar.clear, 'a phone shows the five slot buttons clear of the controls', JSON.stringify(bar));

    await p.locator('#loadout [data-slot="main"]').tap();
    const drawn = await S(() => ({ weapon: g().humans.player.weapon, carried: g().loadout.item('main'), smg: g().loadout.carriedGun('smg') }));
    ok(drawn.weapon === 5 && drawn.carried === 'shotgun' && !drawn.smg, 'the newest gun is in the main slot, tapping it draws it, the other is in storage', JSON.stringify(drawn));

    const told = await S(() => (g().save.tips || []).includes('loadout'));
    ok(told, 'leaving a gun in storage is explained once');

    const street = await S(() => { const G = g(); G.humans.equip(4); return { changed: G.loadout.choose('smg'), weapon: G.humans.player.weapon }; });
    ok(!street.changed && street.weapon === 5, 'a stored gun cannot be taken out in the street', JSON.stringify(street));
    await S(() => g().openGarage('arms'));
    await p.locator('button.gcarry[data-g="smg"]').click();
    const swapped = await S(() => { const G = g(); G.closeGarage(); return { main: G.loadout.item('main'), weapon: G.humans.player.weapon, shotgun: G.loadout.carriedGun('shotgun') }; });
    ok(swapped.main === 'smg' && swapped.weapon === 4 && !swapped.shotgun, 'the gun shop swaps the main gun, and the hand follows', JSON.stringify(swapped));

    // holding a slot opens the bag; everything owned is on it and it fits the phone
    const cell = await p.locator('#loadout [data-slot="main"]').boundingBox();
    await p.mouse.move(cell.x + cell.width / 2, cell.y + cell.height / 2); await p.mouse.down();
    await p.waitForFunction(() => g().bag.open, null, { timeout: 30000 }); // (held until it opens: a slow machine runs the hold's timer late)
    await p.mouse.up();
    const bag = await S(() => {
      const r = document.querySelector('#bag .bag-panel').getBoundingClientRect();
      return { open: g().bag.open, items: [...document.querySelectorAll('#bag .bag-item')].map((e) => e.dataset.item || e.dataset.gear), fits: r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth, scroll: document.querySelector('#bag .bag-panel').scrollHeight - document.querySelector('#bag .bag-panel').clientHeight };
    });
    ok(bag.open && bag.fits && ['fist', 'smg', 'shotgun', 'smoke', 'donut', 'vest'].every((i) => bag.items.includes(i)), 'holding a slot opens the bag with everything on it', JSON.stringify(bag));
    await p.screenshot({ path: process.env.SHOT || '/tmp/smash-bag.png' });
    await p.locator('#bag .bag-close').tap();
    await p.screenshot({ path: process.env.SHOT_BAR || '/tmp/smash-bar.png' });

    const lost = await S(() => { const G = g(); G.guns.reserve.smg = 61; G.guns.reserve.shotgun = 12; G.guns.loseAmmo(); return { smg: G.guns.reserve.smg, shotgun: G.guns.reserve.shotgun }; });
    ok(lost.smg === 31 && lost.shotgun === 12, 'getting busted costs half the carried spare ammo, stored ammo is safe', JSON.stringify(lost));

    await S(() => { const G = g(); G.saveDirty = true; G.flushSave(); });
    await p.reload(); await boot();
    ok((await S(() => g().loadout.item('main'))) === 'smg', 'the choice is saved');
  } catch (e) { ok(false, 'ran', String(e)); }
  if (errs.length) ok(false, 'no page errors', errs.slice(0, 2).join('|'));
  await b.close(); srv.kill(); process.exit(fails ? 1 : 0);
})();
