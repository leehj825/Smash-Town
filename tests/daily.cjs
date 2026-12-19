// The daily run: drive, fight, escape; one paid finish a day; failing costs nothing. node tests/daily.cjs
const { spawn, execSync } = require('child_process');
const path = require('path');
let chromium;
try { ({ chromium } = require('playwright')); } catch { console.error('playwright is not installed'); process.exit(2); }
const PORT = Number(process.env.PORT) || 4193, root = path.resolve(__dirname, '..');
let fails = 0;
const ok = (c, n, x = '') => { console.log(`${c ? 'PASS' : 'FAIL'}  ${n}${x ? '  ' + x : ''}`); if (!c) fails++; };
(async () => {
  if (!process.env.NO_BUILD) execSync('npm run build', { cwd: root, stdio: 'ignore' });
  const srv = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { cwd: root, stdio: 'ignore' });
  await new Promise((r) => setTimeout(r, 2500));
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const errs = [];
  try {
    const ctx = await b.newContext({ viewport: { width: 800, height: 480 } });
    await ctx.addInitScript(() => { localStorage.setItem('smashtown.settings.v1', JSON.stringify({ tutorialDone: true })); });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(`http://localhost:${PORT}/`);
    await p.waitForFunction(() => window.__smash);
    await p.evaluate(async () => { await window.__smash.startGame(); });
    await p.waitForTimeout(3000);
    // helpers that live in the page
    await p.evaluate(() => {
      const G = window.__smash.game;
      const step = (n = 1) => { for (let i = 0; i < n; i++) G.update(0.05); };
      const toDrive = () => { G.state = 'play'; const s = G.daily.start(); step(70); return s; };
      const toFight = () => {
        for (let i = 0; i < 4 && G.daily.stage === 'drive'; i++) {
          const g = G.daily.guideGoal(); G.driving.ctrl.reset(g.x, g.z, 0); step();
        }
      };
      const beatCrew = () => { for (const m of G.humans.gangMembers()) { m.hp = 0; m.ko = true; } step(); };
      window.__t = { G, step, toDrive, toFight, beatCrew };
    });

    const lock = await p.evaluate(() => {
      const { G } = window.__t;
      const mode = G.mode, ch = G.story.ch, done = G.story.done;
      G.mode = 'story'; G.story.ch = 0; G.story.done = false; G.state = 'play';
      const locked = !G.sideOpen && G.daily.start() === false && !G.daily.active;
      G.mode = mode; G.story.ch = ch; G.story.done = done;
      return { mode, locked, open: G.sideOpen };
    });
    ok(lock.locked && lock.open, 'the daily run is locked until the story opening is over', JSON.stringify(lock));

    const route = await p.evaluate(() => {
      const { G, toDrive, step } = window.__t;
      const read = () => { toDrive(); const r = { g: G.daily.guideGoal(), x: G.driving.x, z: G.driving.z }; G.daily.fail('test'); step(); return r; };
      const a = read(), b = read();
      return { a, b };
    });
    ok(Math.hypot(route.a.g.x - route.b.g.x, route.a.g.z - route.b.g.z) < 1 && Math.hypot(route.a.x - route.b.x, route.a.z - route.b.z) < 3, 'the route is the same every time on one day', JSON.stringify(route));

    const pass = await p.evaluate(() => {
      const { G, step, toDrive, toFight, beatCrew } = window.__t; const out = {};
      G.save.daily = undefined;
      const car0 = G.driving, x0 = car0.x, z0 = car0.z, cash0 = G.cash, n0 = G.vehicles.filter((v) => v.owned).length;
      out.started = toDrive(); out.drive = G.daily.stage === 'drive' && G.driving !== car0;
      G.addHeat(200); out.noHeat = G.stars === 0;
      toFight(); out.fight = G.daily.stage === 'fight'; out.crew = G.daily.markers().length;
      step(5); out.stillFight = G.daily.stage === 'fight';
      beatCrew(); out.escape = G.daily.stage === 'escape'; out.stars = G.stars;
      G.clearWanted(); step();
      out.done = !G.daily.active; out.pay = G.cash - cash0; out.best = G.daily.best;
      out.back = G.driving === car0 && Math.hypot(car0.x - x0, car0.z - z0) < 8;
      out.cars = G.vehicles.filter((v) => v.owned).length - n0;
      // a second finish the same day pays nothing
      const cash1 = G.cash; toDrive(); toFight(); beatCrew(); G.clearWanted(); step();
      out.again = G.cash - cash1; out.done2 = !G.daily.active;
      return out;
    });
    ok(pass.started && pass.drive && pass.noHeat && pass.fight && pass.crew === 4 && pass.stillFight && pass.escape && pass.stars === 3, 'drive, fight and escape follow each other', JSON.stringify(pass));
    ok(pass.done && pass.pay > 0 && pass.best > 3000 && pass.back && pass.cars === 0 && pass.done2 && pass.again === 0, 'finishing pays once a day, saves the score and puts you back', JSON.stringify(pass));

    const fail = await p.evaluate(() => {
      const { G, step, toDrive, toFight, beatCrew } = window.__t; const out = {};
      G.guns.reserve.smg = 50; G.humans.player.hp = G.humans.player.maxHp;
      const car0 = G.driving, hour0 = G.clock.hour;
      const check = (name, go) => {
        const cash = G.cash; toDrive(); go(); step(2);
        out[name] = !G.daily.active && G.state === 'play' && G.cash === cash && G.guns.reserve.smg === 50 && G.driving === car0 && !G.inside && G.stars === 0;
      };
      check('knockedOut', () => { toFight(); G.boardVehicle(G.driving); G.onFoot = true; G.driving = null; G.humans.setPlayerActive(true, G.humans.player.x || 0, G.humans.player.z || 0, 0); G.humans.player.hp = 0; });
      check('wrecked', () => { G.driving.ctrl.hp = 0; });
      check('busted', () => { toFight(); beatCrew(); G.busted(); });
      check('timeout', () => { G.daily.time = 0.01; });
      check('quit', () => { G.phone.show(); const btns = [...document.querySelectorAll('#phone .phone-item')]; out.onlyQuit = btns.length === 1; btns[0].click(); G.phone.close(); });
      out.hours = Math.abs(G.clock.hour - hour0) < 1;
      // on foot at the start: back on foot, at the same place
      G.driving.ai = 'parked'; G.driving = null; G.onFoot = true; G.humans.setPlayerActive(true, G.world.spawn.x + 6, G.world.spawn.z, 0); G.humans.player.hp = 40;
      const x = G.humans.player.x, z = G.humans.player.z;
      toDrive(); G.daily.fail('test'); step();
      out.foot = G.onFoot && !G.driving && Math.hypot(G.humans.player.x - x, G.humans.player.z - z) < 3 && G.humans.player.hp < 60;
      return out;
    });
    ok(fail.knockedOut && fail.wrecked && fail.busted && fail.timeout && fail.quit && fail.onlyQuit && fail.hours, 'failing or quitting costs no cash, ammunition or time', JSON.stringify(fail));
    ok(fail.foot, 'a run started on foot ends on foot, where it began', JSON.stringify(fail));
  } catch (e) { ok(false, 'ran', String(e)); }
  if (errs.length) ok(false, 'no page errors', errs.slice(0, 2).join('|'));
  await b.close(); srv.kill(); process.exit(fails ? 1 : 0);
})();
