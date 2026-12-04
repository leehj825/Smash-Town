// The outskirts valley behind the tunnel. node tests/outskirts.cjs
const { spawn, execSync } = require('child_process');
const path = require('path');
let chromium;
try { ({ chromium } = require('playwright')); } catch { console.error('playwright is not installed'); process.exit(2); }
const PORT = 4197, root = path.resolve(__dirname, '..');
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
    await ctx.addInitScript(() => { localStorage.setItem('smashtown.settings.v1', JSON.stringify({ tutorialDone: true })); window.g = () => window.__smash.game; });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(`http://localhost:${PORT}/?mode=sandbox`);
    await p.waitForFunction(() => window.__smash);
    let r = await p.evaluate(async () => {
      const G = g(); await window.__smash.startGame(); for (let i = 0; i < 5; i++) G.update(0.05);
      const O = G.outskirts; const out = { has: !!O && !!G.world.out, zone0: O.zone, minX: G.world.bounds.minX, lots: G.world.outLots.length };
      const go = (x, z) => { G.humans.setPlayerActive(true, x, z, 0); G.onFoot = true; G.driving = null; G.state = 'play'; for (let i = 0; i < 6; i++) G.update(0.05); };
      go(-150, 40); out.zoneTunnel = O.zone;
      go(-480, 300); out.zoneValley = O.zone; out.visits = O.visits;
      for (let i = 0; i < 80; i++) G.update(0.05);
      out.ownCars = G.vehicles.filter((v) => O.isOurs(v)).length;
      const rp = O.roadPoint(G.focusX, G.focusZ, 40, 160); out.road = !!rp;
      G.setStars ? G.setStars(2) : (G.stars = 2);
      for (let i = 0; i < 100; i++) G.update(0.05);
      out.police = G.vehicles.filter((v) => v.ai === 'police').every((v) => v.x < -300);
      G.clearWanted();
      go(-5, 40); out.back = O.zone;
      return out;
    });
    ok(r.has && r.zone0 === 'city' && r.minX < -800 && r.lots >= 3, 'the valley is built into the world', JSON.stringify(r));
    ok(r.zoneTunnel === 'tunnel' && r.zoneValley === 'valley' && r.back === 'city' && r.visits >= 1, 'zone detection follows the player through the tunnel', JSON.stringify(r));
    ok(r.ownCars > 0 && r.road, 'the valley has its own traffic and road points', JSON.stringify(r));
    ok(r.police, 'police spawn on the valley roads', JSON.stringify(r));
    // the shops and jobs of the valley
    r = await p.evaluate(async () => {
      const G = g(); const V = G.valley; const out = {};
      const ids = ['post', 'tea', 'noodles', 'hardware', 'farmstand'];
      const rooms = ids.map((i) => G.interiors.rooms.find((q) => q.id === i));
      out.doors = rooms.every((q) => q && q.valley && q.door.x < -345 && q.door.x > -880 && q.door.z > 150 && q.door.z < 490);
      out.spread = new Set(rooms.map((q) => Math.round(q.door.x / 10))).size === 5;
      G.clock.hour = 12;
      const go = (x, z) => { G.humans.setPlayerActive(true, x, z, 0); G.onFoot = true; G.driving = null; G.state = 'play'; G.inside = null; for (let i = 0; i < 3; i++) G.update(0.05); };
      go(-600, 330);
      // shops: tea heals and costs money, noodles too, the hardware shop gives a vest
      const pl = G.humans.player; G.cash = 1000; pl.hp = 1;
      const tea = rooms[1], noo = rooms[2], hw = rooms[3];
      let c0 = G.cash; G.shops.action(tea); out.tea = G.cash < c0 && pl.hp > 1;
      pl.hp = 1; c0 = G.cash; G.shops.action(noo); out.noodles = G.cash < c0 && pl.hp > 5;
      (G.save.gear ??= {}).vest = 0; const v0 = G.gear.count('vest'); G.shops.action(hw); out.vest = G.gear.count('vest') === v0 + 1;
      out.prompt = typeof G.valley.prompt(rooms[0]) === 'string' && G.valley.prompt(rooms[0]).length > 5;
      // a parcel round: three houses, then the express parcel to the city
      G.valley.press(rooms[0]);
      out.parcelStart = !!V.job && V.job.kind === 'parcel' && V.job.stops.length >= 2;
      let guard = 0;
      while (V.job && V.job.i < V.job.need && guard++ < 10) { const s = V.job.stops[V.job.i]; go(s.x, s.z); }
      out.express = !!V.job && V.job.express && V.job.stops.length > V.job.need;
      const cash1 = G.cash; if (V.job) { const s = V.job.stops[V.job.stops.length - 1]; go(s.x, s.z); }
      out.parcelDone = !V.job && V.done === 1 && G.cash > cash1;
      // crates
      V.cooldown = 0; go(-600, 330); G.valley.press(rooms[4]);
      out.cratesStart = !!V.job && V.job.kind === 'crates' && V.job.stops.length >= 4;
      guard = 0; while (V.job && guard++ < 10) { const c = V.crates.find((q) => !q.taken); if (!c) break; go(c.x, c.z); }
      out.cratesDone = !V.job && V.done === 2;
      // the cat
      V.cooldown = 0; go(-600, 330); G.valley.press(rooms[1]);
      out.catStart = !!V.job && V.job.kind === 'cat' && !!V.cat;
      if (V.job && V.cat) { go(V.cat.x, V.cat.z); out.catFound = V.job.got === 1; const d = rooms[1].door; go(d.x, d.z); }
      out.catDone = !V.job && V.done === 3;
      // leaving the valley cancels a job
      V.cooldown = 0; go(-600, 330); G.valley.press(rooms[4]); go(-5, 40);
      out.cancel = !V.job;
      // fishing at the pond
      const pd = G.world.out.pond; go(pd.x + pd.r + 1, pd.z); out.fish = G.fishing.atWater();
      // closed at night
      G.clock.hour = 3; out.closed = G.insides.closed(rooms[0]);
      return out;
    });
    ok(r.doors && r.spread, 'the five valley shops have doors on the main street', JSON.stringify(r));
    ok(r.tea && r.noodles && r.vest && r.prompt, 'tea, noodles and the work vest can be bought', JSON.stringify(r));
    ok(r.parcelStart && r.express && r.parcelDone, 'the parcel round runs through the houses and the express stop to the city', JSON.stringify(r));
    ok(r.cratesStart && r.cratesDone, 'the crate roundup can be finished', JSON.stringify(r));
    ok(r.catStart && r.catFound && r.catDone, "Mrs. Sol's cat can be found and taken home", JSON.stringify(r));
    ok(r.cancel && r.fish && r.closed, 'leaving the valley cancels a job, the pond has fishing, the shops shut at night', JSON.stringify(r));
    await ctx.close();
  } finally {
    ok(errs.length === 0, 'no page errors', errs.slice(0, 3).join(' | '));
    await b.close(); srv.kill();
  }
  console.log(fails ? `\n${fails} FAILED` : '\nall passed');
  process.exit(fails ? 1 : 0);
})();
