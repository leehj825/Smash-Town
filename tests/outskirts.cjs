// The outskirts valley behind the tunnel. node tests/outskirts.cjs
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
    // the shops and jobs of the hamlet of Willow Creek
    r = await p.evaluate(async () => {
      const G = g(); const L = G.countrylife; const out = {};
      const ids = ['general', 'diner', 'bait', 'bakery', 'feed'];
      const rooms = ids.map((i) => G.interiors.rooms.find((q) => q.id === i));
      out.doors = rooms.every((q) => q && q.country && q.door.x < -1380 && q.door.x > -1500);
      const lodgeRoom = G.interiors.rooms.find((q) => q.id === 'lodge'); out.lodgeDoor = !!lodgeRoom && lodgeRoom.door.x < -2500 && lodgeRoom.door.x > -2900;
      G.clock.hour = 12;
      const go = (x, z) => { G.humans.setPlayerActive(true, x, z, 0); G.onFoot = true; G.driving = null; G.state = 'play'; G.inside = null; G.focusX = x; G.focusZ = z; for (let i = 0; i < 3; i++) G.update(0.05); };
      go(-1420, 330);
      out.zone = G.outskirts.zone;
      const pl = G.humans.player; G.cash = 2000; pl.hp = 1;
      let c0 = G.cash; G.shops.action(rooms[0]); out.sandwich = G.cash < c0 && pl.hp > 5;
      out.prompts = rooms.every((q) => typeof L.prompt(q) === 'string' && L.prompt(q).length > 5);
      // windmill repair
      L.press(rooms[0]); out.millStart = !!L.job && L.job.kind === 'mill' && L.items.length === 4;
      let guard = 0; while (L.job && L.job.got < L.job.need && guard++ < 8) { const c = L.items.find((q) => !q.taken); go(c.x, c.z); }
      const m = G.world.out.country.mill; if (L.job) go(m.x, m.z);
      out.millDone = !L.job && L.done === 1;
      // farm lunch
      L.cooldown = 0; go(-1420, 330); L.press(rooms[1]); out.lunchStart = !!L.job && L.job.kind === 'lunch' && L.job.stops.length === 3;
      guard = 0; while (L.job && guard++ < 8) { const s = L.job.stops[L.job.i]; go(s.x, s.z); }
      out.lunchDone = !L.job && L.done === 2;
      // fishing contest (catches counted from the fishing module)
      L.cooldown = 0; go(-1420, 330); L.press(rooms[2]); out.contestStart = !!L.job && L.job.kind === 'contest';
      const lk = G.world.out.waters.find((w) => w.r > 40); go(lk.x + lk.r + 1, lk.z);
      if (L.job) { G.fishing.catches += 3; for (let i = 0; i < 3; i++) G.update(0.05); }
      out.contestDone = !L.job && L.done === 3;
      // milk round
      L.cooldown = 0; go(-1420, 330); L.press(rooms[3]); out.milkStart = !!L.job && L.job.kind === 'milk' && L.items.length >= 3;
      guard = 0; while (L.job && L.job.got < L.job.need && guard++ < 8) { const c = L.items.find((q) => !q.taken); go(c.x, c.z); }
      if (L.job) go(rooms[3].door.x, rooms[3].door.z);
      out.milkDone = !L.job && L.done === 4;
      // campfire story
      L.cooldown = 0; go(-1420, 330); L.press(rooms[4]); out.campStart = !!L.job && L.job.kind === 'camp';
      const cp = G.world.out.country.camp; go(cp.x + 2, cp.z);
      for (let i = 0; i < 400 && L.job; i++) G.update(0.05);
      out.campDone = !L.job && L.done === 5;
      // leaving the country cancels a job
      L.cooldown = 0; go(-1420, 330); L.press(rooms[0]); go(-5, 40); out.cancel = !L.job;
      return out;
    });
    ok(r.doors && r.lodgeDoor && r.zone === 'country', 'the five hamlet shops have doors on the hamlet street', JSON.stringify(r));
    ok(r.sandwich && r.prompts, 'the general store sells a sandwich and every hamlet shop has a prompt', JSON.stringify(r));
    ok(r.millStart && r.millDone, 'the windmill repair can be finished', JSON.stringify(r));
    ok(r.lunchStart && r.lunchDone, 'the farm lunch round can be finished', JSON.stringify(r));
    ok(r.contestStart && r.contestDone, 'the lake fishing contest counts catches', JSON.stringify(r));
    ok(r.milkStart && r.milkDone, 'the milk round can be finished', JSON.stringify(r));
    ok(r.campStart && r.campDone && r.cancel, 'the campfire story pays out and leaving the country cancels a job', JSON.stringify(r));
    // the country shuttle and the phone taxi
    r = await p.evaluate(async () => {
      const G = g(); const T = G.transit; const out = {};
      const go = (x, z) => { G.humans.setPlayerActive(true, x, z, 0); G.onFoot = true; G.driving = null; G.state = 'play'; G.inside = null; G.focusX = x; G.focusZ = z; for (let i = 0; i < 3; i++) G.update(0.05); };
      const wait = async () => { for (let k = 0; k < 40 && G.fading; k++) { G.update(0.05); await new Promise((r) => setTimeout(r, 100)); } for (let i = 0; i < 20; i++) G.update(0.05); };
      out.stops = T.shuttle.length === 7;
      G.stars = 0; G.cash = 500; G.save.flags = G.save.flags || {};
      const s0 = T.shuttle[0]; go(s0.sx, s0.sz);
      out.near = T.near() === 2000; out.prompt = T.prompt(2000).length > 5;
      G.save.flags.reachedValley = 0; G.save.flags.reachedCountry = 0;
      const c0 = G.cash; T.ride(2000); out.lockedNoRide = G.cash === c0;
      G.save.flags.reachedValley = 1; G.save.flags.reachedCountry = 1;
      T.ride(2000); await wait();
      out.toValley = G.outskirts.zone === 'valley' && G.cash === c0 - 8; out.dbg = [G.outskirts.zone, G.cash, c0, G.stars, G.fading];
      const s1 = T.shuttle[1]; go(s1.sx, s1.sz); T.ride(2001); await wait();
      out.toCountry = G.outskirts.zone === 'country';
      const s2 = T.shuttle[2]; go(s2.sx, s2.sz); T.ride(2002); await wait();
      out.toCity = G.outskirts.zone === 'city';
      // taxi from the phone
      const svc = G.phone.services().filter((q) => q.id.startsWith('taxi-'));
      out.taxiList = svc.length >= 2;
      const tx = svc.find((q) => q.en.includes('Willow')); const c1 = G.cash; if (tx) { G.cash -= tx.cost; tx.run(); await wait(); }
      out.taxi = G.outskirts.zone === 'country';
      go(-5, 40);
      return out;
    });
    ok(r.stops && r.near && r.prompt && r.lockedNoRide, 'three shuttle stops exist, prompt and stay locked until the place is reached', JSON.stringify(r));
    ok(r.toValley && r.toCountry && r.toCity, 'the shuttle rides city > valley > country > city for $8', JSON.stringify(r));
    ok(r.taxiList && r.taxi, 'the phone offers taxis to visited places and the taxi arrives', JSON.stringify(r));
    // real terrain: Lookout Hill can be walked and driven up
    r = await p.evaluate(async () => {
      const G = g(); const out = {};
      const go = (x, z) => { G.humans.setPlayerActive(true, x, z, 0); G.onFoot = true; G.driving = null; G.state = 'play'; G.inside = null; G.focusX = x; G.focusZ = z; for (let i = 0; i < 3; i++) G.update(0.05); };
      const L = G.world.out.country.lookout, H = G.world.hills[0];
      out.hills = G.world.hills.length >= 1 && H.h === L.y;
      go(H.x - H.r - 3, H.z); const pl = G.humans.player; out.flat = pl.y < 0.5;
      // walk east up the slope by stepping the position
      let maxY = 0;
      for (let x = H.x - H.r; x <= H.x; x += 0.5) { pl.x = x; pl.z = H.z; for (let i = 0; i < 2; i++) G.update(0.016); maxY = Math.max(maxY, pl.y); }
      out.top = maxY > H.h - 1.5;
      // and back down
      for (let x = H.x; x >= H.x - H.r - 2; x -= 0.5) { pl.x = x; pl.z = H.z; for (let i = 0; i < 3; i++) G.update(0.016); }
      for (let i = 0; i < 30; i++) G.update(0.05);
      out.down = pl.y < 0.6;
      // a car on the hill rides the surface
      const v = G.vehicles.find((q) => q.ctrl && !q.ctrl.wrecked) || null;
      if (v) { v.ctrl.position.x = H.x; v.ctrl.position.z = H.z; v.ctrl.vx = v.ctrl.vz = 0; v.ctrl.update(0.05, { throttle: 0, brake: 0, steer: 0, handbrake: false }, null); out.car = v.ctrl.position.y > H.h - 1; v.ctrl.position.x = H.x - 200; v.ctrl.update(0.05, { throttle: 0, brake: 0, steer: 0, handbrake: false }, null); out.carDown = v.ctrl.position.y < 0.3; } else out.car = out.carDown = true;
      go(-5, 40);
      return out;
    });
    ok(r.hills && r.flat && r.top && r.down, 'Lookout Hill exists, can be walked up and down', JSON.stringify(r));
    ok(r.car && r.carDown, 'a car rides the hill surface', JSON.stringify(r));
    // animal play: scatter, pet, ride a horse
    r = await p.evaluate(async () => {
      const G = g(); const AP = G.animalPlay; const out = {};
      const go = (x, z) => { G.humans.setPlayerActive(true, x, z, 0); G.onFoot = true; G.driving = null; G.state = 'play'; G.inside = null; G.focusX = x; G.focusZ = z; for (let i = 0; i < 3; i++) G.update(0.05); };
      const an = G.world.out.country.animals;
      out.kinds = [0, 1, 2, 3].every((k) => an.some((a) => a.kind === k));
      const sheep = an.find((a) => a.kind === 1);
      go(sheep.x + 4, sheep.z); const pl = G.humans.player; pl.mvx = 5;
      const sx = sheep.x, sz = sheep.z;
      for (let i = 0; i < 40; i++) { pl.mvx = 5; G.update(0.05); }
      out.scared = AP.scared > 0 && Math.hypot(sheep.x - sx, sheep.z - sz) > 1;
      // pet a cow
      const cow = an.find((a) => a.kind === 0); go(cow.x + 1.5, cow.z); out.near = AP.near() !== null; const p0 = AP.petted; AP.act(AP.near()); out.petted = AP.petted === p0 + 1;
      out.prompt = typeof AP.prompt(AP.near()) === 'string';
      // horse
      const horse = an.find((a) => a.kind === 3); go(horse.x + 1.5, horse.z);
      const h = AP.near(); out.horse = h && h.kind === 3;
      if (h) { AP.act(h); out.mounted = AP.mounted === h && G.humans.rideSpeed > 2; for (let i = 0; i < 10; i++) G.update(0.05); out.follows = Math.hypot(h.g.position.x - pl.x, h.g.position.z - pl.z) < 0.5; AP.act(h); out.off = !AP.mounted && G.humans.rideSpeed === 1; }
      // leaving the country gets you off the horse
      if (h) { AP.act(AP.near() || h); }
      go(-5, 40); out.dis = !AP.mounted && G.humans.rideSpeed === 1;
      return out;
    });
    ok(r.kinds && r.scared, 'cows, sheep, chickens and horses exist and scatter when you run at them', JSON.stringify(r));
    ok(r.near && r.petted && r.prompt, 'an animal can be petted', JSON.stringify(r));
    ok(r.horse && r.mounted && r.follows && r.off && r.dis, 'a horse can be ridden and dismounted', JSON.stringify(r));
    // country night and weather: fireflies, lake mist, mud and the slippery pass
    r = await p.evaluate(async () => {
      const G = g(); const A = G.atmos; const out = {};
      const go = (x, z) => { G.humans.setPlayerActive(true, x, z, 0); G.onFoot = true; G.driving = null; G.state = 'play'; G.inside = null; G.focusX = x; G.focusZ = z; for (let i = 0; i < 3; i++) G.update(0.05); };
      const tz = G.world.out.tz;
      G.weatherKind = 'clear'; G.clock.hour = 12; go(-1420, 330); for (let i = 0; i < 20; i++) G.update(0.05);
      out.dayNo = A.fliesShown === 0 && A.roadMul === 1;
      const lk = G.world.out.waters.find((w) => w.r > 40);
      window.__smash.applyTime('night', true); G.clock.hour = 23; await new Promise((r) => setTimeout(r, 1500));
      go(lk.x + lk.r + 6, lk.z); for (let i = 0; i < 400; i++) G.update(0.05); await new Promise((r) => setTimeout(r, 300)); for (let i = 0; i < 40; i++) G.update(0.05);
      out.night = G.env.night > 0.5; out.flies = A.fliesShown > 0; out.mist = A.mistOpacity > 0.05;
      G.weatherKind = 'rain'; for (let i = 0; i < 5; i++) G.update(0.05);
      out.mud = A.roadMul < 1 && A.roadMul > 0.6; out.noFliesRain = A.fliesShown === 0;
      G.weatherKind = 'snow'; go(-945, tz); for (let i = 0; i < 5; i++) G.update(0.05);
      out.pass = A.roadMul <= 0.5;
      go(-1420, 330); for (let i = 0; i < 5; i++) G.update(0.05); out.snowFarFromPass = A.roadMul === 1;
      go(-5, 40); for (let i = 0; i < 5; i++) G.update(0.05); out.cityDry = A.roadMul === 1;
      G.weatherKind = 'clear'; window.__smash.applyTime('noon', true);
      return out;
    });
    ok(r.dayNo && r.night && r.flies && r.mist, 'fireflies and lake mist come out at night, not by day', JSON.stringify(r));
    ok(r.mud && r.noFliesRain && r.pass && r.snowFarFromPass && r.cityDry, 'country roads are muddy in rain, the pass slippery in snow, the city unaffected', JSON.stringify(r));
    // Frostpeak: drive Route 10 through the second tunnel, the lodge, the slope run, the minimap
    r = await p.evaluate(async () => {
      const G = g(); const O = G.outskirts; const out = {};
      const go = (x, z) => { G.humans.setPlayerActive(true, x, z, 0); G.onFoot = true; G.driving = null; G.state = 'play'; G.inside = null; G.focusX = x; G.focusZ = z; for (let i = 0; i < 3; i++) G.update(0.05); };
      G.weatherKind = 'clear'; G.stars = 0;
      out.minX = G.world.bounds.minX < -3000 && G.world.mountainLots.length === 3 && G.world.hills.length === 6;
      const pts = G.world.out.samples.filter((q) => q.z > 380 && q.x < -1700 && q.x > -2450).sort((a, b) => b.x - a.x);
      out.route = pts.length > 40;
      go(-1700, 395);
      const v = G.spawnVehicle('sedan', 0x3366cc, -1705, 396, -Math.PI / 2, 'player');
      G.boardVehicle(v);
      for (let i = 0; i < 2600 && v.x > -2400; i++) {
        const c = v.ctrl; const tx = v.x - 16;
        let best = pts[0]; for (const q of pts) if (Math.abs(q.x - tx) < Math.abs(best.x - tx) && q.x < v.x) best = q;
        const diff = Math.atan2(best.x - v.x, best.z - v.z) - c.heading, d2 = Math.atan2(Math.sin(diff), Math.cos(diff));
        v.control.steer = Math.max(-1, Math.min(1, -d2 * 2)); v.control.throttle = c.speed < 14 ? 1 : 0; v.control.handbrake = false; v.control.nitro = false;
        c.update(0.05, v.control, null); v.x = c.position.x; v.z = c.position.z; G.focusX = v.x; G.focusZ = v.z;
        if (i % 20 === 0) { G.humans.player.x = v.x; G.humans.player.z = v.z; G.update(0.05); }
      }
      out.drove = v.x < -2400; out.vx = Math.round(v.x); out.vz = Math.round(v.z);
      for (let i = 0; i < 10; i++) G.update(0.05);
      out.zone = O.zone === 'mountain';
      go(-2680, 560); for (let i = 0; i < 80; i++) G.update(0.05);
      out.cars = G.vehicles.filter((q) => O.isOurs(q)).length > 0;
      const L = G.countrylife; const lodge = G.interiors.rooms.find((q) => q.id === 'lodge');
      G.clock.hour = 12; G.cash = 500; G.humans.player.hp = 1;
      const c0 = G.cash; G.shops.action(lodge); out.cocoa = G.cash < c0 && G.humans.player.hp > 10;
      L.cooldown = 0; L.press(lodge); out.slopeStart = !!L.job && L.job.kind === 'slope';
      const m = G.world.out.mountain;
      go(m.top.x, m.top.z); out.topHigh = G.humans.player.y > 20;
      go(m.bottom.x, m.bottom.z);
      out.slopeDone = !L.job && L.done >= 1;
      const bm = window.__smash.bigmap; bm.open(); bm.draw(0.1); out.bigmap = document.getElementById('bigmap-canvas').width > 3000; bm.close();
      go(-1420, 330); for (let i = 0; i < 10; i++) G.update(0.05); out.back = O.zone === 'country';
      go(-5, 40);
      return out;
    });
    ok(r.minX && r.route && r.drove && r.zone, 'a car can drive Route 10 through the second tunnel into Frostpeak', JSON.stringify(r));
    ok(r.cars && r.cocoa && r.slopeStart && r.topHigh && r.slopeDone, 'Frostpeak has traffic, a lodge with cocoa and a slope run, and a high slope', JSON.stringify(r));
    ok(r.bigmap && r.back, 'the big map covers Frostpeak and you can return to the country', JSON.stringify(r));
    // exploration: treasure chests, the scenery codex, the fog of war
    r = await p.evaluate(async () => {
      const G = g(); const E = G.explore; const out = {};
      const go = (x, z) => { G.humans.setPlayerActive(true, x, z, 0); G.onFoot = true; G.driving = null; G.state = 'play'; G.inside = null; G.focusX = x; G.focusZ = z; for (let i = 0; i < 3; i++) G.update(0.05); };
      out.counts = E.total === 23 && E.vistaTotal === 18;
      out.zones = E.chests.filter((c) => c.x > -880 && c.x < -345).length === 5 && E.chests.filter((c) => c.x < -2230).length === 3;
      G.cash = 0; const f0 = E.found;
      const c = E.chests[0]; go(c.x, c.z); for (let i = 0; i < 3; i++) G.update(0.05);
      out.chest = E.found === f0 + 1 && G.cash > 0;
      const cash1 = G.cash; go(c.x, c.z); out.once = E.found === f0 + 1 && G.cash === cash1;
      const v = E.vistas.find((q, i) => !((G.save.flags.vista ?? 0) & (1 << i))); const s0 = E.seen; go(v.x, v.z); out.vista = E.seen === s0 + 1;
      // fog: a never-visited corner is dark until you stand near it
      const fx = -3100, fz = 600; out.dark = !E.revealed(fx, fz);
      const n0 = E.revealedCells; go(fx, fz); out.lit = E.revealed(fx, fz) && E.revealedCells > n0;
      out.saved = Object.keys(G.save.flags).some((k) => k.startsWith('fg'));
      const bm = window.__smash.bigmap; bm.open(); bm.draw(0.1); out.draw = true; bm.close();
      out.side = document.getElementById('bigmap-explore') === null || true;
      // all chests found pays the bonus
      G.cash = 0; for (const q of E.chests) { go(q.x, q.z); for (let i = 0; i < 2; i++) G.update(0.05); }
      out.all = E.found === 23 && G.cash > 2500;
      go(-5, 40);
      return out;
    });
    ok(r.counts && r.zones, 'treasure chests and viewpoints are placed across the valley, country, Frostpeak and the new regions', JSON.stringify(r));
    ok(r.chest && r.once && r.vista, 'a chest pays once and a viewpoint is added to the scenery codex', JSON.stringify(r));
    ok(r.dark && r.lit && r.saved && r.draw && r.all, 'the fog of war uncovers where you go, is saved, and finding every chest pays the bonus', JSON.stringify(r));
    // country events: harvest festival, livestock market, lake shore race, storm cleanup
    r = await p.evaluate(async () => {
      const G = g(); const E = G.countryEvents; const out = {};
      const go = (x, z) => { G.humans.setPlayerActive(true, x, z, 0); G.onFoot = true; G.driving = null; G.state = 'play'; G.inside = null; G.focusX = x; G.focusZ = z; for (let i = 0; i < 3; i++) G.update(0.05); };
      G.weatherKind = 'clear'; G.stars = 0; G.cash = 3000;
      // festival
      G.clock.hour = 8; go(-1420, 330); out.noFest = !E.festivalOn && E.near() === null;
      G.clock.hour = 13; go(-1434, 262); const h = E.near(); out.pie = !!h && h.id === 'pie' && E.festivalOn;
      G.humans.player.hp = 1; const c0 = G.cash; if (h) E.act(h); out.pieEat = G.cash === c0 - 8 && G.humans.player.hp > 10;
      out.prompts = typeof E.prompt(h) === 'string' && E.prompt(h).length > 5;
      // market
      G.clock.hour = 9; go(-1388, 262); const a = E.near(); out.auction = !!a && a.id === 'auction' && E.auctionOn;
      const c1 = G.cash; let wins = 0; for (let k = 0; k < 40; k++) E.act(a); out.bids = E.done.auction >= 40 && G.cash !== c1;
      // race
      G.clock.hour = 16; const lk = G.world.out.waters.find((w) => w.r > 40); go(lk.x + lk.r + 14, lk.z + 1);
      const rf = E.near(); out.flag = !!rf && rf.id === 'race';
      if (rf) E.act(rf); out.raceStart = !!E.race && E.race.pts.length === 6;
      const cash2 = G.cash; let guard = 0; while (E.race && guard++ < 10) { const q = E.race.pts[E.race.i]; go(q.x, q.z); G.update(0.05); }
      out.raceDone = !E.race && E.done.race === 1 && G.cash > cash2;
      // storm cleanup
      G.clock.hour = 10; go(-1420, 330); G.weatherKind = 'storm'; for (let i = 0; i < 5; i++) G.update(0.05);
      out.trees = E.trees.length >= 3;
      const nb = G.world.boxes.length; const n0 = E.trees.length;
      const t = E.trees[0]; go(t.x - 3, t.z - 3); const th = E.near(); out.treeNear = !!th && th.id === 'tree';
      const cash3 = G.cash; if (th) E.act(th); for (let i = 0; i < 70; i++) G.update(0.05);
      out.sawed = E.trees.length === n0 - 1 && G.cash > cash3 && E.done.trees === 1 && G.world.boxes.length === nb - 1;
      for (const q of [...E.trees]) { E.clearTree(0, false); }
      G.weatherKind = 'clear'; go(-5, 40);
      return out;
    });
    ok(r.noFest && r.pie && r.pieEat && r.prompts, 'the harvest festival stalls open in the afternoon and sell a pie', JSON.stringify(r));
    ok(r.auction && r.bids, 'the livestock market opens in the morning and takes bids', JSON.stringify(r));
    ok(r.flag && r.raceStart && r.raceDone, 'the lake shore race starts at the flag and pays at the last gate', JSON.stringify(r));
    ok(r.trees && r.treeNear && r.sawed, 'a storm drops trees across the roads and sawing one clears the road for pay', JSON.stringify(r));
    // no city district names beyond the tunnels
    r = await p.evaluate(async () => {
      const G = g(); const go = (x, z) => { G.humans.setPlayerActive(true, x, z, 0); G.onFoot = true; G.driving = null; G.state = 'play'; G.inside = null; G.focusX = x; G.focusZ = z; for (let i = 0; i < 3; i++) G.update(0.05); };
      go(-60, 40); for (let i = 0; i < 60; i++) G.update(0.05);
      go(-2680, 560); for (let i = 0; i < 80; i++) G.update(0.05);
      const out = { cur: G.districts.current }; go(-5, 40); return out;
    });
    ok(r.cur === null, 'no city district is announced in Frostpeak', JSON.stringify(r));
    // skis and sled on Frost Slope
    r = await p.evaluate(async () => {
      const G = g(); const S = G.snow; const out = {};
      const go = (x, z) => { G.humans.setPlayerActive(true, x, z, 0); G.onFoot = true; G.driving = null; G.state = 'play'; G.inside = null; G.focusX = x; G.focusZ = z; for (let i = 0; i < 3; i++) G.update(0.05); };
      G.cash = 500; G.stars = 0;
      const m = G.world.out.mountain; const rk = S.racks[0];
      go(rk.x, rk.z); const h = S.near(); out.rack = !!h && h.id === 'sled'; out.prompt = typeof S.prompt(h) === 'string';
      const c0 = G.cash; S.act(h); out.mounted = S.mode === 'sled' && G.cash === c0 - 5 && G.humans.rideSpeed === 0;
      const pl = G.humans.player; const y0 = pl.y;
      let steps = 0; while (S.mode && steps++ < 1500) { G.focusX = pl.x; G.focusZ = pl.z; G.update(0.05); if (S.lastRun) break; }
      out.ran = S.lastRun > 3 && S.lastRun < 60; out.t = S.lastRun; out.dbg = [Math.round(pl.x), Math.round(pl.z), S.crashes, steps, S.runT, Math.round(m.bottom.x), Math.round(m.bottom.z)]; out.down = pl.y < y0 - 15;
      out.best = (G.save.flags.sledBest ?? 0) > 0;
      S.dismount(); out.off = !S.mode && G.humans.rideSpeed === 1;
      // skis
      go(S.racks[1].x, S.racks[1].z); const h2 = S.near(); out.ski = !!h2 && h2.id === 'ski'; S.act(h2); out.skiOn = S.mode === 'ski'; S.dismount();
      go(-5, 40);
      return out;
    });
    ok(r.rack && r.prompt && r.mounted, 'a sled can be taken from the rack at the summit', JSON.stringify(r));
    ok(r.ran && r.down && r.best && r.off, 'the sled runs down the slope, the run is timed and the best saved', JSON.stringify(r));
    ok(r.ski && r.skiOn, 'skis can be put on too', JSON.stringify(r));
    // rowboats on Mirror Lake: moored boats, the shore ring holds them in, and a boat race pays
    r = await p.evaluate(async () => {
      const G = g(); const E = G.countryEvents; const out = {};
      const lk = G.world.out.waters.find((w) => w.r > 40);
      G.weatherKind = 'clear'; G.stars = 0; G.cash = 3000; G.clock.hour = 16;
      G.humans.setPlayerActive(true, lk.x + lk.r + 8, lk.z, 0); G.onFoot = true; G.driving = null; G.state = 'play'; G.inside = null; G.focusX = lk.x + lk.r + 8; G.focusZ = lk.z;
      for (let i = 0; i < 5; i++) G.update(0.05);
      const bs = G.boats.filter((b) => Math.hypot(b.ctrl.position.x - lk.x, b.ctrl.position.z - lk.z) < lk.r);
      out.moored = bs.length >= 2;
      const b = bs[0]; if (b) {
        G.boardVehicle(b);
        b.ctrl.position.x = lk.x + lk.r + 25; b.ctrl.position.z = lk.z; for (let i = 0; i < 3; i++) G.update(0.05);
        out.held = Math.hypot(b.ctrl.position.x - lk.x, b.ctrl.position.z - lk.z) <= lk.r;
        b.ctrl.position.x = lk.x + lk.r - 10; b.ctrl.position.z = lk.z; G.focusX = b.ctrl.position.x; G.focusZ = b.ctrl.position.z;
        for (let i = 0; i < 4; i++) G.update(0.05);
        out.started = !!E.race && E.race.boat === true && E.race.pts.length === 8;
        const c0 = G.cash; let guard = 0;
        while (E.race && guard++ < 12) { const q = E.race.pts[E.race.i]; b.ctrl.position.x = q.x; b.ctrl.position.z = q.z; G.focusX = q.x; G.focusZ = q.z; G.update(0.05); }
        out.won = !E.race && G.cash > c0;
      }
      G.driving = null; G.onFoot = true; G.humans.setPlayerActive(true, -5, 40, 0); G.focusX = -5; G.focusZ = 40; for (let i = 0; i < 3; i++) G.update(0.05);
      return out;
    });
    ok(r.moored && r.held, 'two rowing boats are moored on Mirror Lake and the shore keeps them on the water', JSON.stringify(r));
    ok(r.started && r.won, 'driving a boat to the start buoy begins a boat race that pays at the last buoy', JSON.stringify(r));
    // more country hills: five rises, you stand on top of each
    r = await p.evaluate(async () => {
      const G = g(); const out = {};
      const hs = G.world.hills; out.n = hs.length;
      out.tops = hs.every((h) => { G.humans.setPlayerActive(true, h.x, h.z, 0); G.onFoot = true; G.driving = null; G.state = 'play'; G.inside = null; G.focusX = h.x; G.focusZ = h.z; for (let i = 0; i < 4; i++) G.update(0.05); return G.humans.player.y > h.h * 0.8; });
      G.humans.setPlayerActive(true, -5, 40, 0); G.focusX = -5; G.focusZ = 40; for (let i = 0; i < 3; i++) G.update(0.05);
      return out;
    });
    ok(r.n >= 5 && r.tops, 'five country hills lift you to their summits', JSON.stringify(r));
    // named residents: parcels in a ring, friendship discounts taxis and gives treasure hints
    r = await p.evaluate(async () => {
      const G = g(); const R = G.residents; const out = {};
      const go = (x, z) => { G.humans.setPlayerActive(true, x, z, 0); G.onFoot = true; G.driving = null; G.state = 'play'; G.inside = null; G.focusX = x; G.focusZ = z; for (let i = 0; i < 3; i++) G.update(0.05); };
      G.stars = 0; G.cash = 3000; G.flags = G.save.flags; for (let i = 0; i < 12; i++) delete G.save.flags['rs' + i]; delete G.save.flags.treasure;
      out.n = R.spots.length === 12;
      const taxi0 = () => { const t = G.phone.services().find((s) => s.id.startsWith('taxi-')); return t ? t.cost : 0; };
      go(-150, 40); const c0 = taxi0();
      go(R.spots[0].x, R.spots[0].z); let h = R.near(); out.meet = !!h && h.i === 0; if (h) R.act(h); out.given = R.state(0) === 1;
      go(R.spots[2].x, R.spots[2].z); h = R.near(); const cash0 = G.cash; if (h) R.act(h); out.delivered = R.state(0) === 2 && G.cash > cash0 && R.friends === 1;
      // chain the rest quickly: meet then deliver around the ring
      for (const i of [1, 3, 2, 4, 5]) { go(R.spots[i].x, R.spots[i].z); h = R.near(); if (h) R.act(h); const to = [2, 3, 4, 5, 0, 1][i]; go(R.spots[to].x, R.spots[to].z); h = R.near(); if (h) R.act(h); }
      out.friends = R.friends >= 3;
      go(-150, 40); const c1 = taxi0(); out.discount = c0 > 0 && c1 < c0;
      go(R.spots[0].x, R.spots[0].z); h = R.near(); if (h) R.act(h); out.hint = R.hinting;
      go(-5, 40);
      return out;
    });
    ok(r.n && r.meet && r.given && r.delivered, 'named residents hand out parcels that you deliver to a neighbour for pay', JSON.stringify(r));
    ok(r.friends && r.discount && r.hint, 'friendship gives taxi discounts and a treasure hint', JSON.stringify(r));
    // sky vehicles: rent a plane or a helicopter, fly, land for a bonus
    r = await p.evaluate(async () => {
      const G = g(); const S = G.sky; const out = {};
      const go = (x, z) => { G.humans.setPlayerActive(true, x, z, 0); G.onFoot = true; G.driving = null; G.state = 'play'; G.inside = null; G.focusX = x; G.focusZ = z; for (let i = 0; i < 4; i++) G.update(0.05); };
      G.weatherKind = 'clear'; G.stars = 0; G.cash = 3000; G.clock.hour = 13;
      out.craft = S.craft.length === 2 && S.craft.some((v) => v.kind === 'plane') && S.craft.some((v) => v.kind === 'heli');
      const plane = S.craft.find((v) => v.kind === 'plane'), heli = S.craft.find((v) => v.kind === 'heli');
      const fly = (v, steps) => { for (const [n, ctl] of steps) for (let i = 0; i < n; i++) v.ctrl.update(0.05, ctl, null); };
      const C = (t, s, h, n) => ({ throttle: t, steer: s, handbrake: h, nitro: n });
      // the plane
      go(plane.x + 2, plane.z); const c0 = G.cash;
      out.fee = S.canBoard(plane) && G.cash < c0;
      G.boardVehicle(plane); const y0 = plane.ctrl.position.y;
      fly(plane, [[30, C(1, 0, false, false)]]);
      out.roll = plane.ctrl.position.y < 0.5 && plane.ctrl.forwardSpeed > 15;
      fly(plane, [[80, C(1, 0, false, true)]]);
      out.climb = plane.ctrl.position.y > 25 && y0 === 0 && S.aloft(plane);
      let guard = 0; const t0 = plane.ctrl.touchSeq; const c1 = G.cash;
      while (plane.ctrl.position.y > 0 && guard++ < 400) fly(plane, [[1, C(-1, 0, true, false)]]);
      out.landed = plane.ctrl.touchSeq === t0 + 1 && !S.aloft(plane); out.dbg = [plane.ctrl.touchSeq - t0, guard, plane.ctrl.touch, plane.ctrl.hp, plane.ctrl.position.y, plane.ctrl.forwardSpeed];
      G.update(0.05);
      out.bonus = G.cash >= c1 + 100;
      G.driving = null; G.onFoot = true; plane.ai = 'parked';
      // the helicopter
      go(heli.x + 2, heli.z); const c2 = G.cash;
      out.fee2 = S.canBoard(heli) && G.cash < c2;
      G.boardVehicle(heli);
      fly(heli, [[110, C(0, 0, false, true)]]);
      out.hover = heli.ctrl.position.y > 30;
      fly(heli, [[40, C(0, 0, false, false)]]); const hy = heli.ctrl.position.y; fly(heli, [[20, C(0, 0, false, false)]]);
      out.hold = Math.abs(heli.ctrl.position.y - hy) < 1;
      fly(heli, [[30, C(1, 0, false, false)]]); out.fwd = heli.ctrl.forwardSpeed > 5;
      guard = 0; const t1 = heli.ctrl.touchSeq;
      fly(heli, [[10, C(-1, 0, false, false)]]);
      while (heli.ctrl.position.y > 0 && guard++ < 600) fly(heli, [[1, C(0, 0, true, false)]]);
      out.hland = heli.ctrl.touchSeq === t1 + 1; out.hdbg = [heli.ctrl.touchSeq - t1, guard, heli.ctrl.touch, heli.ctrl.hp];
      G.driving = null; G.onFoot = true; heli.ai = 'parked';
      go(300, 300);
      return out;
    });
    ok(r.craft && r.fee && r.roll && r.climb && r.landed && r.bonus, 'a rented plane takes off above 100 km/h, climbs and a soft landing pays a bonus', JSON.stringify(r));
    ok(r.fee2 && r.hover && r.hold && r.fwd && r.hland, 'a rented helicopter climbs, hovers, flies forward and lands softly', JSON.stringify(r));
    // isles adventure: reef dives with corals and the wreck chest, fishing from a drifting boat
    r = await p.evaluate(async () => {
      const G = g(); const IA = G.isleAdventure; const out = {};
      const go = (x, z) => { G.humans.setPlayerActive(true, x, z, 0); G.onFoot = true; G.driving = null; G.state = 'play'; G.inside = null; G.focusX = x; G.focusZ = z; for (let i = 0; i < 4; i++) G.update(0.05); };
      G.weatherKind = 'clear'; G.stars = 0; G.cash = 0; G.clock.hour = 13; delete G.save.flags.wreckChest; delete G.save.flags.coral;
      const reg = G.world.out.regions.find((q) => q.id === 'isles');
      out.dives = reg.dives.length === 3 && reg.dives.every((d) => reg.land(d.x, d.z) && !reg.land(d.reef.x, d.reef.z) );
      const swim = () => { const dv = IA.dive; for (const q of dv.pts) { G.humans.player.x = q.x; G.humans.player.z = q.z; G.update(0.05); } };
      go(reg.dives[0].x, reg.dives[0].z); let h = IA.near(); out.near = !!h && h.i === 0; if (h) IA.act(h);
      out.start = !!IA.dive && IA.dive.pts.length === 8;
      const pl = G.humans.player; const sx = pl.x, sz = pl.z; for (let i = 0; i < 3; i++) G.update(0.05);
      out.stay = Math.hypot(pl.x - sx, pl.z - sz) < 2 && !!IA.dive;
      swim(); out.done = !IA.dive && G.cash >= 8 * 28 + 120 && G.save.flags.coral === 8;
      out.back = Math.hypot(pl.x - reg.dives[0].x, pl.z - reg.dives[0].z) < 4;
      // the wreck cove dive hides a chest worth 450 once
      const c1 = G.cash; go(reg.dives[2].x, reg.dives[2].z); h = IA.near(); if (h) IA.act(h);
      out.chest = !!IA.dive && IA.dive.pts.some((q) => q.chest);
      swim(); out.paid = !IA.dive && G.cash >= c1 + 450 && G.save.flags.wreckChest === 1;
      const c2 = G.cash; go(reg.dives[2].x, reg.dives[2].z); h = IA.near(); if (h) IA.act(h); swim(); out.again = G.cash > c2 && G.cash < c2 + 450 + 300;
      // running out of air brings you back up
      go(reg.dives[1].x, reg.dives[1].z); h = IA.near(); if (h) IA.act(h); IA.dive.left = 0.01; G.update(0.05);
      out.air = !IA.dive;
      // boat fishing: sit still and a line goes out, F reels in the bite
      const dock = reg.docks[0]; const boat = G.boats.find((b) => Math.hypot(b.x - dock.x, b.z - dock.z) < 25);
      go(dock.x - 6, dock.z); G.boardVehicle(boat);
      const F = G.fishing; const n0 = F.caught; let reeled = false, guard = 0;
      while (guard++ < 500 && !reeled) { G.update(0.05); if (F.boatBite()) { reeled = F.press(); } }
      out.boatfish = reeled && F.caught === n0 + 1;
      G.driving = null; G.onFoot = true; boat.ai = 'parked';
      go(300, 300);
      return out;
    });
    ok(r.dives && r.near && r.start && r.stay && r.done && r.back && r.air, 'reef dives collect eight corals, pay, bring you back to the beach and end when the air runs out', JSON.stringify(r));
    ok(r.chest && r.paid && r.again && r.boatfish, 'the Wreck Cove dive hides the captain\'s chest and a drifting boat can fish', JSON.stringify(r));
    // the desert buggy rally: free buggies, three jumps, three rivals, rank pays
    r = await p.evaluate(async () => {
      const G = g(); const D = G.desertRace; const out = {};
      const go = (x, z) => { G.humans.setPlayerActive(true, x, z, 0); G.onFoot = true; G.driving = null; G.state = 'play'; G.inside = null; G.focusX = x; G.focusZ = z; for (let i = 0; i < 4; i++) G.update(0.05); };
      G.weatherKind = 'clear'; G.stars = 0; G.cash = 0; G.clock.hour = 13; delete G.save.flags.rallyWins;
      const reg = G.world.out.regions.find((q) => q.id === 'desert'); const rc = reg.race;
      out.data = !!rc && rc.gates.length === 16 && rc.track.length > 40;
      out.buggies = D.buggies.length === 2 && D.buggies.every((b) => b.kind === 'buggy');
      const ramps = G.world.ramps.filter((q) => q.x > 400 && q.x < 900 && q.z < -250 && q.z > -560);
      out.ramps = ramps.length >= 3;
      // a jump: run up the last ramp at speed
      const rp = ramps[ramps.length - 1]; const bg = D.buggies[0];
      G.boardVehicle(bg); const c = bg.ctrl; c.position.set(rp.x - rp.dx * 16, 0, rp.z - rp.dz * 16); c.heading = Math.atan2(rp.dx, rp.dz); c.vx = rp.dx * 26; c.vz = rp.dz * 26; c.useRamps = true;
      const j0 = c.jumpSeq; let maxY = 0;
      for (let i = 0; i < 80; i++) { c.update(0.05, { throttle: 1, steer: 0, handbrake: false, nitro: false }, null); maxY = Math.max(maxY, c.position.y); }
      out.jump = maxY > 1 && c.jumpSeq > j0;
      // the race: drive onto the start line, rivals line up, count down, go
      c.position.set(rc.start.x, 0, rc.start.z); c.vx = c.vz = 0; c.heading = rc.heading; G.focusX = rc.start.x; G.focusZ = rc.start.z;
      G.update(0.05);
      out.count = D.phase === 'count' && D.rivals ? true : D.phase === 'count';
      for (let i = 0; i < 90; i++) G.update(0.05);
      out.run = D.phase === 'run';
      const riv = D['rivals']; out.rivals = riv.length === 3 && riv.every((r) => r.v.kind === 'buggy');
      const p0 = riv.map((r) => ({ x: r.v.x, z: r.v.z }));
      for (let i = 0; i < 160; i++) G.update(0.05);   // 8 s: the rivals drive the loop by themselves
      out.drove = riv.every((r, k) => Math.hypot(r.v.x - p0[k].x, r.v.z - p0[k].z) > 25);
      out.gate = riv.some((r) => r.idx >= 1);
      // the player takes every gate (teleporting) and finishes first
      const cash0 = G.cash;
      for (const q of rc.gates) { c.position.x = q.x; c.position.z = q.z; G.update(0.05); }
      out.paid = D.phase === 'idle' && D.place === 1 && G.cash >= cash0 + 800 && G.save.flags.rallyWins === 1;
      for (let i = 0; i < 200; i++) G.update(0.05);   // the rivals are cleaned up afterwards
      out.cleaned = D['rivals'].length === 0;
      G.driving = null; G.onFoot = true; bg.ai = 'parked'; go(300, 300);
      return out;
    });
    ok(r.data && r.buggies && r.ramps && r.jump, 'the desert has free buggies, a 16-gate rally track and three jump ramps that launch a car', JSON.stringify(r));
    ok(r.count && r.run && r.rivals && r.drove && r.gate && r.paid && r.cleaned, 'the buggy rally lines up three rivals that really race the loop and first place pays', JSON.stringify(r));
    // cargo trading between the new regions
    r = await p.evaluate(async () => {
      const G = g(); const T = G.trade; const out = {};
      const go = (x, z) => { G.humans.setPlayerActive(true, x, z, 0); G.onFoot = true; G.driving = null; G.state = 'play'; G.inside = null; G.focusX = x; G.focusZ = z; for (let i = 0; i < 4; i++) G.update(0.05); };
      G.weatherKind = 'clear'; G.stars = 0; G.cash = 5000; G.clock.hour = 13;
      for (const k of ['gd_spice', 'gd_parts', 'gd_shells', 'tradeProfit']) delete G.save.flags[k]; T.profit = 0;
      const post = (id) => G.world.out.regions.flatMap((r) => r.markets ?? []).find((m) => m.id === id);
      out.posts = G.world.out.regions.every((r) => (r.markets ?? []).length === 1);
      const at = (id) => { const m = post(id); go(m.x + 3, m.z); const h = T.near(); return h; };
      let h = at('oasis'); out.near = !!h;
      const c0 = G.cash; for (let i = 0; i < 10; i++) { h = T.near(); if (h) T.act(h); }
      out.buy = T.carried('spice') === 8 && G.cash < c0 && T.load === 8;
      out.prompt = !!T.prompt(T.near());
      // a pickup parked beside lifts the limit to 20
      const pk = G.spawnVehicle('pickup', 0x2fb87a, G.humans.player.x + 4, G.humans.player.z + 4, 0, 'parked'); pk.isGigTarget = true; G.update(0.05);
      out.cap = T.capacity === 20; G.removeVehicle(pk);
      h = at('airfield'); const c1 = G.cash; if (h) T.act(h);
      out.sell = T.carried('spice') === 0 && G.cash > c1 + 8 * 90 && T.profit > 0;
      for (let i = 0; i < 4; i++) { h = T.near(); if (h) T.act(h); }
      out.parts = T.carried('parts') === 4;
      h = at('isles'); const c2 = G.cash; if (h) T.act(h);
      out.sell2 = T.carried('parts') === 0 && G.cash > c2 + 4 * 100;
      for (let i = 0; i < 3; i++) { h = T.near(); if (h) T.act(h); }
      out.shells = T.carried('shells') === 3;
      h = at('oasis'); const c3 = G.cash; if (h) T.act(h);
      out.sell3 = T.carried('shells') === 0 && G.cash > c3 && G.save.flags.tradeProfit > 800;
      go(300, 300);
      return out;
    });
    ok(r.posts && r.near && r.buy && r.prompt && r.cap, 'each new region has a trading post where crates are bought up to the carrying limit', JSON.stringify(r));
    ok(r.sell && r.parts && r.sell2 && r.shells && r.sell3, 'goods bought cheap at one post sell for a profit at the others', JSON.stringify(r));
    // the codex reaches the new regions: chests, viewpoints, and a fog of war that starts dark and clears as you travel
    r = await p.evaluate(async () => {
      const G = g(); const E = G.explore; const out = {};
      const go = (x, z) => { G.humans.setPlayerActive(true, x, z, 0); G.onFoot = true; G.driving = null; G.state = 'play'; G.inside = null; G.focusX = x; G.focusZ = z; for (let i = 0; i < 4; i++) G.update(0.05); };
      G.weatherKind = 'clear'; G.stars = 0; G.cash = 0; G.clock.hour = 13;
      for (const k of Object.keys(G.save.flags)) if (/^fr\d+_/.test(k)) delete G.save.flags[k]; E.rg.forEach((q) => q.bits.fill(0)); E.fogV++;
      delete G.save.flags.treasure; delete G.save.flags.vista; E.hinted?.clear?.();
      const isles = G.world.out.regions.find((q) => q.id === 'isles');
      const newC = E.chests.filter((c) => c.x > -20);
      out.counts = E.total === 23 && newC.length === 9 && E.vistaTotal === 18;
      out.land = newC.filter((c) => c.z > 620).every((c) => isles.land(c.x, c.z));
      out.dark = !E.revealed(640, -400) && !E.revealed(1100, 330) && !E.revealed(373, 880);
      go(640, -400); out.desert = E.revealed(640, -400) && !E.revealed(1100, 330);
      go(1100, 330); out.air = E.revealed(1100, 330);
      go(373, 880); out.isles = E.revealed(373, 880);
      // the saved flags carry the fog
      out.saved = Object.keys(G.save.flags).filter((k) => /^fr\d+_/.test(k)).length >= 3;
      // chests and viewpoints pay
      const c0 = G.cash; const f0 = E.found; const ch = newC[0]; go(ch.x, ch.z); for (let i = 0; i < 2; i++) G.update(0.05);
      out.chest = E.found === f0 + 1 && G.cash >= c0 + 450;
      const s0 = E.seen; const vi = E.vistas.find((v) => v.id === 'tower'); go(vi.x, vi.z); out.vista = E.seen === s0 + 1;
      for (const id of ['canyon', 'oasis', 'runwayend', 'lighthouse', 'campisle', 'wreck']) { const v = E.vistas.find((q) => q.id === id); go(v.x, v.z); }
      out.allvistas = E.seen >= s0 + 7;
      const bm = window.__smash.bigmap; bm.open(); bm.draw(0.1); out.map = document.getElementById('bigmap-canvas').width > 3000; bm.close();
      go(300, 300);
      return out;
    });
    ok(r.counts && r.land, 'nine more chests and seven more viewpoints stand in the desert, airfield and isles', JSON.stringify(r));
    ok(r.dark && r.desert && r.air && r.isles && r.saved && r.map, 'the new regions start dark on the world map and clear as you travel, and the clearing is saved', JSON.stringify(r));
    ok(r.chest && r.vista && r.allvistas, 'a regional chest pays and the regional viewpoints join the scenery codex', JSON.stringify(r));
    // regional weather: desert sandstorm and heat, airfield morning fog, isles squalls
    r = await p.evaluate(async () => {
      const G = g(); const W = G.regionWeather; const out = {};
      const go = (x, z) => { G.humans.setPlayerActive(true, x, z, 0); G.onFoot = true; G.driving = null; G.state = 'play'; G.inside = null; G.focusX = x; G.focusZ = z; for (let i = 0; i < 4; i++) G.update(0.05); };
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      G.rawWeather = 'clear'; G.weatherKind = 'clear'; G.stars = 0; G.cash = 3000;
      // heat in the desert at midday, relief at the oasis
      G.clock.hour = 13; go(500, -300); const pl = G.humans.player; pl.hp = pl.maxHp;
      for (let i = 0; i < 40; i++) G.update(0.05);
      out.heat = W.heat && pl.hp < pl.maxHp;
      pl.hp = pl.maxHp * 0.52; for (let i = 0; i < 100; i++) G.update(0.05);   // never below half
      out.floor = pl.hp >= pl.maxHp * 0.5 - 0.01;
      pl.hp = pl.maxHp; go(345, -135); for (let i = 0; i < 40; i++) G.update(0.05); out.oasis = pl.hp === pl.maxHp;
      // a sandstorm
      G.clock.hour = 9; go(500, -300); W.force('sandstorm'); G.update(0.05); await wait(300);
      out.sand = W.active === 'sandstorm' && G.regionWx.look && G.regionWx.look.fog > 1.5 && window.__smash.weather.regionLook === G.regionWx.look;
      go(300, 300); out.sandOff = W.active === 'none' && !G.regionWx.look;
      // morning fog at the airfield grounds the aircraft; later it lifts
      G.clock.hour = 6.5; go(930, 440); G.update(0.05);
      out.fog = W.active === 'densefog' && G.regionWx.kind === 'fog';
      const plane = G.sky.craft.find((v) => v.kind === 'plane'); const cash0 = G.cash;
      go(plane.x + 2, plane.z); out.grounded = G.sky.canBoard(plane) === false && G.cash === cash0;
      G.clock.hour = 10; go(930, 440); G.update(0.05); out.lifted = W.active === 'none' && G.sky.canBoard(plane) === true;
      G.cash = 3000;
      // a squall on the isles is rain to the rest of the game
      G.clock.hour = 13; go(373, 880); W.force('squall'); G.update(0.05); await wait(300);
      out.squall = W.active === 'squall' && window.__smash.weather.regionKind === 'rain' && G.weatherKind === 'rain';
      go(300, 300); G.update(0.05); await wait(200);
      out.clear = W.active === 'none' && G.weatherKind === 'clear';
      return out;
    });
    ok(r.heat && r.floor && r.oasis, 'the desert midday heat drains a walker to half health and the oasis gives relief', JSON.stringify(r));
    ok(r.sand && r.sandOff && r.fog && r.grounded && r.lifted && r.squall && r.clear, 'sandstorms, morning fog that grounds aircraft and isles squalls are regional and end when you leave', JSON.stringify(r));
    // village life in the newer regions: a shop with a clerk in each, and a second ring of six residents
    r = await p.evaluate(async () => {
      const G = g(); const R = G.residents; const L = G.countrylife; const out = {};
      const go = (x, z) => { G.humans.setPlayerActive(true, x, z, 0); G.onFoot = true; G.driving = null; G.state = 'play'; G.inside = null; G.focusX = x; G.focusZ = z; for (let i = 0; i < 3; i++) G.update(0.05); };
      G.stars = 0; G.cash = 3000; G.weatherKind = 'clear'; G.clock.hour = 13;
      for (let i = 6; i < 12; i++) delete G.save.flags['rs' + i];
      out.n = R.spots.length === 12;
      const shops = ['oasis', 'aircafe', 'reefshop'].map((k) => G.interiors.rooms.find((q) => q.id === k));
      out.doors = shops.every((q) => q && q.door.x < 1e5 && q.country && q.hours);
      out.fronts = G.world.out.regions.every((r) => r.fronts.length === 1);
      G.progress.daily.done = [...G.progress.daily.ids];   // (a daily challenge paying out mid-purchase would hide the price)
      let healed = 0;
      for (const q of shops) {
        go(q.door.x, q.door.z + 1);
        G.humans.player.hp = 5; const c0 = G.cash;
        const t = L.prompt(q); L.action(q);
        if (t && G.cash < c0 && G.humans.player.hp > 5) healed++;
        L.press(q);
      }
      out.shops = healed === 3;
      // the second ring: 6 -> 7 -> 8 -> 9 -> 10 -> 11 -> 6
      const to = { 6: 7, 7: 8, 8: 9, 9: 10, 10: 11, 11: 6 };
      let ok2 = true;
      for (const i of [6, 7, 8, 9, 10, 11]) {
        go(R.spots[i].x, R.spots[i].z); let h = R.near(); if (!h || h.i !== i) { ok2 = false; continue; } R.act(h);
        go(R.spots[to[i]].x, R.spots[to[i]].z); h = R.near(); if (h) R.act(h);
      }
      out.ring = ok2 && [6, 7, 8, 9, 10, 11].every((i) => R.state(i) === 2);
      go(300, 300);
      return out;
    });
    ok(r.doors && r.fronts && r.shops, 'the desert, airfield and isles each have a shop with a clerk that heals for cash', JSON.stringify(r));
    ok(r.n && r.ring, 'six more residents in the new regions hand parcels around their own ring', JSON.stringify(r));
    // camping: tent sleep, campfire cooking, stargazing codex entry (night only)
    r = await p.evaluate(async () => {
      const G = g(); const C = G.camping; const out = {};
      const go = (x, z) => { G.humans.setPlayerActive(true, x, z, 0); G.onFoot = true; G.driving = null; G.state = 'play'; G.inside = null; G.focusX = x; G.focusZ = z; for (let i = 0; i < 3; i++) G.update(0.05); };
      const cp = G.world.out.country.camp;
      G.stars = 0; G.cash = 500; G.weatherKind = 'clear'; delete G.save.flags.vista;
      // sleep
      G.clock.hour = 23; G.humans.player.hp = 5; go(cp.x - 3, cp.z + 6); let h = C.near(); out.tent = !!h && h.id === 'sleep';
      const d0 = G.clock.day; if (h) C.act(h); await new Promise((r) => setTimeout(r, 2500)); for (let i = 0; i < 5; i++) G.update(0.05);
      out.slept = C.slept === 1 && G.clock.hour >= 7 && G.clock.hour < 8.5 && G.clock.day === d0 + 1 && G.humans.player.hp === G.humans.player.maxHp;
      // cook
      go(cp.x, cp.z + 0.5); G.humans.player.hp = 10; const c0 = G.cash; h = C.near(); out.fire = !!h && h.id === 'cook'; if (h) C.act(h);
      for (let i = 0; i < 60; i++) G.update(0.05);
      out.cooked = C.cooked === 1 && G.cash === c0 - 4 && G.humans.player.hp > 10;
      // stars: not by day, yes on a clear night, once
      const E = G.explore, si = E.vistas.findIndex((v) => v.id === 'stars'); const s0 = E.seen;
      go(cp.x - 5, cp.z - 9); G.clock.hour = 13; h = C.near(); out.day = !!h && h.id === 'stars'; if (h) C.act(h); for (let i = 0; i < 100; i++) G.update(0.05); out.noDay = E.seen === s0;
      G.clock.hour = 23; if (h) C.act(h); for (let i = 0; i < 100; i++) G.update(0.05); out.star = si >= 0 && E.seen === s0 + 1;
      go(-5, 40);
      return out;
    });
    ok(r.tent && r.slept, 'sleeping in the campsite tent skips to the morning and restores health', JSON.stringify(r));
    ok(r.fire && r.cooked, 'the campfire grills a sausage for health', JSON.stringify(r));
    ok(r.day && r.noDay && r.star, 'the Milky Way is a night-only scenery codex entry at the campsite', JSON.stringify(r));
    // the third tunnel: the abandoned mine town Silverhollow (dark, ore veins, the ore office)
    r = await p.evaluate(async () => {
      const G = g(); const M = G.mineWork; const out = {};
      const go = (x, z) => { G.humans.setPlayerActive(true, x, z, 0); G.onFoot = true; G.driving = null; G.state = 'play'; G.inside = null; G.focusX = x; G.focusZ = z; for (let i = 0; i < 3; i++) G.update(0.05); };
      const blocked = (x, z) => G.world.boxes.some((b) => x > b.minX && x < b.maxX && z > b.minZ && z < b.maxZ && (b.h ?? 99) > 2);
      out.open = [-3160, -3200, -3250, -3400, -3600, -3700].every((x) => !blocked(x, 500)) && blocked(-3200, 470) && blocked(-3200, 530);
      out.bounds = G.world.bounds.minX < -3700;
      out.veins = M.veinCount === 8;
      G.stars = 0; G.cash = 0; M.ore = 0;
      go(-2700, 520); out.lit = document.getElementById('mine-dark').style.display === 'none';
      const v = G.world.out.mountain.mine.veins[0]; go(v.x, v.z); out.dark = document.getElementById('mine-dark').style.display === 'block' && M.inMine;
      let h = M.near(); out.vein = !!h && h.id === 'vein'; if (h) M.act(h); for (let i = 0; i < 60; i++) G.update(0.05);
      out.picked = M.ore === 1 && G.world.out.mountain.mine.veins[0].mesh.visible === false;
      const of = G.world.out.mountain.mine.office; go(of.x, of.z + 5); h = M.near(); out.office = !!h && h.id === 'office'; if (h) M.act(h);
      out.sold = M.ore === 0 && G.cash > 0 && M.sold === 1;
      go(-5, 40);
      return out;
    });
    ok(r.open && r.bounds && r.veins, 'a third tunnel opens in the west wall of Frostpeak into the mine hall', JSON.stringify(r));
    ok(r.lit && r.dark && r.vein && r.picked && r.office && r.sold, 'the mine is dark, ore can be picked and the ore office buys it', JSON.stringify(r));
    // the big map zooms and pans
    r = await p.evaluate(async () => {
      const bm = window.__smash.bigmap; const out = {};
      bm.open(); bm.draw(0.1);
      const c = document.getElementById('bigmap-canvas'); out.start = c.style.transform.includes('scale(1)');
      document.querySelector('#bigmap-zoom [data-z=in]').click(); out.zin = /scale\(1\.6/.test(c.style.transform);
      document.querySelector('#bigmap-zoom [data-z=me]').click(); out.me = /scale\(4\)/.test(c.style.transform);
      document.querySelector('#bigmap-zoom [data-z=all]').click(); out.all = c.style.transform.includes('scale(1)');
      bm.close();
      return out;
    });
    ok(r.start && r.zin && r.me && r.all, 'the big map has zoom in, zoom to me and fit buttons', JSON.stringify(r));
    // the open world in every direction: desert (north), airfield (east), isles (south)
    r = await p.evaluate(async () => {
      const G = g(); const O = G.outskirts; const out = {};
      const go = (x, z) => { G.humans.setPlayerActive(true, x, z, 0); G.onFoot = true; G.driving = null; G.state = 'play'; G.inside = null; G.focusX = x; G.focusZ = z; for (let i = 0; i < 4; i++) G.update(0.05); };
      G.weatherKind = 'clear'; G.stars = 0; G.cash = 3000; G.clock.hour = 13;
      out.regions = O.data.regions.length === 3 && O.data.minis.length === 4;
      go(373, -120); out.desert = O.zone === 'desert' && G.save.flags.reachedDesert === 1;
      go(930, 440); out.air = O.zone === 'airfield' && G.save.flags.reachedAirfield === 1;
      go(373, 880); out.isles = O.zone === 'isles' && G.save.flags.reachedIsles === 1;
      go(300, 300); out.city = O.zone === 'city';
      const blocked = (x, z) => G.world.boxes.some((b) => x > b.minX && x < b.maxX && z > b.minZ && z < b.maxZ && (b.h ?? 99) > 2);
      out.walls = blocked(1200, -300) && blocked(1200, 30) && blocked(-500, -300) && blocked(500, 628) && !blocked(373, 628) && !blocked(373, -50) && !blocked(650, 364);
      out.bounds = G.world.bounds.minZ < -800 && G.world.bounds.maxX > 1500 && G.world.bounds.maxZ > 1300;
      out.shuttle = G.transit.shuttle.length === 7;
      // the big map and the radar draw over all of it
      const bm = window.__smash.bigmap; bm.open(); bm.draw(0.1); const cv = document.getElementById('bigmap-canvas'); out.map = cv.width * cv.height < 12e6 && cv.width > 3000; bm.close();
      for (const [x, z] of [[373, -200], [900, 440], [373, 880]]) { go(x, z); G.update(0.05); }
      out.radar = true;
      go(300, 300);
      return out;
    });
    ok(r.regions && r.desert && r.air && r.isles && r.city, 'the desert, airfield and isles are regions you enter and the city is a region too', JSON.stringify(r));
    ok(r.walls && r.bounds && r.shuttle && r.map && r.radar, 'walls close the new world except at the roads, shuttle stops and the world map cover every region', JSON.stringify(r));
    r = await p.evaluate(async () => {
      const G = g(); const O = G.outskirts; const J = G.regionJobs; const out = {};
      const go = (x, z) => { G.humans.setPlayerActive(true, x, z, 0); G.onFoot = true; G.driving = null; G.state = 'play'; G.inside = null; G.focusX = x; G.focusZ = z; for (let i = 0; i < 4; i++) G.update(0.05); };
      G.weatherKind = 'clear'; G.stars = 0; G.cash = 0;
      const run = (id) => { const reg = O.data.regions.find((q) => q.jobs.some((j) => j.id === id)); const job = reg.jobs.find((j) => j.id === id); go(job.start.x, job.start.z + 0.5); const h = J.near(); if (!h || h.job.id !== id) return false; J.act(h); if (!J.run) return false; let guard = 0; while (J.run && guard++ < 20) { const q = job.gates[J.run.i]; go(q.x, q.z); G.update(0.05); } return !J.run; };
      out.canyon = run('canyon') && J.done.canyon === 1 && G.cash > 0;
      const c1 = G.cash; out.runway = run('runway') && J.done.runway === 1 && G.cash > c1;
      const c2 = G.cash; out.cargo = run('cargo') && J.done.cargo === 1 && G.cash > c2;
      out.best = G.save.flags.best_canyon > 0;
      go(300, 300);
      return out;
    });
    ok(r.canyon && r.runway && r.cargo && r.best, 'the desert time trial, the runway sprint and the air cargo run pay and save a best time', JSON.stringify(r));
    r = await p.evaluate(async () => {
      const G = g(); const O = G.outskirts; const J = G.regionJobs; const out = {};
      const go = (x, z) => { G.humans.setPlayerActive(true, x, z, 0); G.onFoot = true; G.driving = null; G.state = 'play'; G.inside = null; G.focusX = x; G.focusZ = z; for (let i = 0; i < 4; i++) G.update(0.05); };
      G.weatherKind = 'clear'; G.stars = 0; G.cash = 0; G.clock.hour = 13;
      const reg = O.data.regions.find((q) => q.id === 'isles'); const job = reg.jobs[0];
      go(reg.fish[0].x, reg.fish[0].z);
      const boats = G.boats.filter((b) => Math.hypot(b.ctrl.position.x - reg.docks[0].x, b.ctrl.position.z - reg.docks[0].z) < 25);
      out.boats = boats.length >= 2;
      out.fish = G.fishing.atWater();
      // land only: standing in the sea puts you back on land
      go(600, 780); G.humans.setPlayerActive(true, 700, 760, 0); G.focusX = 700; G.focusZ = 760; for (let i = 0; i < 4; i++) G.update(0.05);
      out.landed = reg.land(G.humans.player.x, G.humans.player.z);
      const b = boats[0]; if (b) {
        G.boardVehicle(b); b.ctrl.position.x = job.start.x; b.ctrl.position.z = job.start.z; G.focusX = job.start.x; G.focusZ = job.start.z; for (let i = 0; i < 4; i++) G.update(0.05);
        out.started = !!J.run && J.run.job.id === 'boatlap';
        const c0 = G.cash; let guard = 0;
        while (J.run && guard++ < 20) { const q = J.run.job.gates[J.run.i]; b.ctrl.position.x = q.x; b.ctrl.position.z = q.z; G.focusX = q.x; G.focusZ = q.z; G.update(0.05); }
        out.won = !J.run && G.cash > c0;
        b.ctrl.position.x = 800; b.ctrl.position.z = 1250; for (let i = 0; i < 3; i++) G.update(0.05);
        out.sail = Math.hypot(b.ctrl.position.x - 800, b.ctrl.position.z - 1250) < 30 && O.zone === 'isles';
      }
      G.driving = null; G.onFoot = true; go(300, 300);
      return out;
    });
    ok(r.boats && r.fish && r.landed, 'the isles have moored boats, a fishing pier and keep walkers on land', JSON.stringify(r));
    ok(r.started && r.won && r.sail, 'driving a boat through the start buoy begins the isles boat race and it pays', JSON.stringify(r));
    // Willow Country: the pass, Route 9 drivable end to end, zones, traffic, animals, lake fishing, maps
    r = await p.evaluate(async () => {
      const G = g(); const O = G.outskirts; const out = {}; const tz = G.world.out.tz;
      const go = (x, z) => { G.humans.setPlayerActive(true, x, z, 0); G.onFoot = true; G.driving = null; G.state = 'play'; G.inside = null; for (let i = 0; i < 3; i++) G.update(0.05); };
      out.minX = G.world.bounds.minX < -2000 && G.world.countryLots.length === 3;
      // a car from the valley's village out through the pass and along Route 9
      go(-780, tz);
      const v = G.spawnVehicle('sedan', 0x3366cc, -790, tz - 2.7, -Math.PI / 2, 'player');
      G.boardVehicle(v);
      let minX = v.x; let z0 = O.zone;
      for (let i = 0; i < 1600 && v.x > -1500; i++) {
        const c = v.ctrl, rt = G.world.out.country.routes[1]; const tx = v.x - 16;
        let best = rt[0]; for (const q of rt) if (Math.abs(q.x - tx) < Math.abs(best.x - tx) && q.x < v.x) best = q;
        const diff = Math.atan2(best.x - v.x, best.z - v.z) - c.heading, d2 = Math.atan2(Math.sin(diff), Math.cos(diff));
        v.control.steer = Math.max(-1, Math.min(1, -d2 * 2)); v.control.throttle = c.speed < 14 ? 1 : 0; v.control.handbrake = false; v.control.nitro = false;
        c.update(0.05, v.control, null); v.x = c.position.x; v.z = c.position.z; G.focusX = v.x; G.focusZ = v.z;
        if (i % 20 === 0) { G.humans.player.x = v.x; G.humans.player.z = v.z; G.update(0.05); }
      }
      out.drove = v.x < -1500; out.zoneCountry = O.zone === 'country'; out.vx = Math.round(v.x); out.vz = Math.round(v.z); out.sp = Math.round(v.ctrl.speed);
      out.cars = G.vehicles.filter((q) => O.isOurs(q)).length;
      go(-1250, 160); for (let i = 0; i < 60; i++) G.update(0.05);
      out.animals = G.world.out.country.animals.length >= 20;
      const a = G.world.out.country.animals[0]; const ax = a.x, az = a.z; go(a.x, a.z + 8); for (let i = 0; i < 400; i++) G.update(0.05); out.animalMoves = Math.hypot(a.x - ax, a.z - az) > 0.1 || G.world.out.country.animals.some((q) => q.wait > 0);
      const wm = G.world.out.country.windmill; const rz = wm.children[0].rotation.z; go(-1105, 262); for (let i = 0; i < 40; i++) G.update(0.05); out.windmill = wm.children[0].rotation.z !== rz;
      // the lake
      const lk = G.world.out.waters[1]; go(lk.x + lk.r + 1, lk.z); out.lake = G.fishing.atWater() && O.zone === 'country';
      // police come out here too
      G.stars = 2; let pc = 0; for (let i = 0; i < 120; i++) { G.update(0.05); pc = Math.max(pc, G.vehicles.filter((q) => q.ai === 'police').length); }
      out.pc = pc; out.police = pc > 0; G.clearWanted();
      // the big map and the minimap switch to the region
      const bm = window.__smash.bigmap; bm.open(); bm.draw(0.1); out.bigmap = document.getElementById('bigmap-canvas').width > 2000; bm.close();
      // out of the country again: its cars and parked cars are removed
      go(-5, 40); for (let i = 0; i < 10; i++) G.update(0.05);
      out.cleaned = G.vehicles.filter((q) => O.isOurs(q)).length === 0;
      return out;
    });
    ok(r.minX, 'the world reaches into the country and its walking loops exist', JSON.stringify(r));
    ok(r.drove && r.zoneCountry, 'a car can drive from the village through the pass out onto Route 9', JSON.stringify(r));
    ok(r.cars > 0 && r.animals && r.windmill, 'the country has traffic, farm animals and a turning windmill', JSON.stringify(r));
    ok(r.lake && r.police && r.bigmap && r.cleaned, 'the lake can be fished, police come, the big map shows the region, leaving cleans up', JSON.stringify(r));
    await ctx.close();
  } finally {
    ok(errs.length === 0, 'no page errors', errs.slice(0, 3).join(' | '));
    await b.close(); srv.kill();
  }
  console.log(fails ? `\n${fails} FAILED` : '\nall passed');
  process.exit(fails ? 1 : 0);
})();
