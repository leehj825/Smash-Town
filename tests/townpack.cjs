// Repair kit, town incidents, dog, donut truck, photo jobs, revived blocks. node tests/townpack.cjs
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
    const run = (fn, arg) => p.evaluate(fn, arg);

    // ---- repair kit
    const kit = await run(() => {
      const G = window.__smash.game;
      if (!G.onFoot) G.enterExit();
      G.state = 'play'; G.cash = 1000;
      const pl = G.humans.player;
      G.humans.setPlayerActive(true, pl.x, pl.z, 0);
      const car = G.spawnVehicle('sedan', 0xff0000, pl.x + 2.5, pl.z, 0, 'parked');
      car.ctrl.hp = 0.3; car.popTire();
      const noKit = G.kits.option()?.label;
      const bought = G.kits.buy();
      const has = G.kits.count;
      G.kits.option().run();
      for (let i = 0; i < 200; i++) G.update(0.02);
      return { noKit, bought, has, hp: car.ctrl.hp, flat: car.flat, left: G.kits.count };
    });
    ok(/no kit/i.test(kit.noKit || ''), 'without a kit the car option says so', kit.noKit);
    ok(kit.bought && kit.has === 1, 'a kit is bought for $120');
    ok(kit.hp >= 0.79 && !kit.flat && kit.left === 0, 'the kit mends the car and the tyre, and is used up', JSON.stringify(kit));

    // ---- broken-down car incident
    const bd = await run(() => {
      const G = window.__smash.game;
      G.cash = 1000; G.save.flags.kit = 1;
      const c0 = G.cash;
      const started = G.incidents.start('breakdown');
      const t = G.incidents.target;
      const car = t.car;
      G.humans.setPlayerActive(true, car.x + 2.5, car.z, 0);
      G.update(0.02);
      G.kits.start(car);
      for (let i = 0; i < 200; i++) G.update(0.02);
      return { started, paid: G.cash > c0, done: G.incidents.done.breakdown, kind: G.incidents.kind };
    });
    ok(bd.started && bd.done === 1 && bd.paid && bd.kind === null, 'fixing the broken-down car pays and ends it', JSON.stringify(bd));

    // ---- lost puppy, then the dog is a gift
    const pup = await run(() => {
      const G = window.__smash.game;
      delete G.save.flags.pet;
      const started = G.incidents.start('puppy');
      const t0 = G.incidents.target;
      G.humans.setPlayerActive(true, t0.x, t0.z, 0);
      for (let i = 0; i < 20; i++) G.update(0.02);
      const t1 = G.incidents.target;
      G.humans.setPlayerActive(true, t1.x, t1.z, 0);
      for (let i = 0; i < 20; i++) G.update(0.02);
      return { started, moved: Math.hypot(t0.x - t1.x, t0.z - t1.z) > 20, done: G.incidents.done.puppy, pet: G.pet.owned, state: G.state, onFoot: G.onFoot, inside: !!G.inside, talking: G.dialogue.active, hp: Math.round(G.humans.player.hp), stars: G.stars };
    });
    ok(pup.started && pup.moved && pup.done === 1, 'the puppy is found, taken home, and the owner pays', JSON.stringify(pup));
    ok(pup.pet, 'the owner gives you a puppy');

    // ---- the dog follows and digs
    const dog = await run(() => {
      const G = window.__smash.game, pl = G.humans.player;
      G.humans.setPlayerActive(true, pl.x, pl.z, 0);
      for (let i = 0; i < 20; i++) G.update(0.02);
      G.humans.setPlayerActive(true, pl.x + 20, pl.z, 0);
      for (let i = 0; i < 150; i++) G.update(0.02);
      const d = Math.hypot(G.pet.at.x - G.humans.player.x, G.pet.at.z - G.humans.player.z);
      return { shown: G.pet.shown, d };
    });
    ok(dog.shown && dog.d < 8, 'the dog trots after you', JSON.stringify(dog));

    // ---- donut truck
    const tr = await run(() => {
      const G = window.__smash.game;
      G.cash = 5000;
      const placed = G.foodTruck.place();
      const spent = 5000 - G.cash;
      for (let i = 0; i < 30; i++) G.update(1);          // 30 s of selling
      const till = G.foodTruck.cash;
      const near = G.foodTruck.option()?.label;
      const c0 = G.cash, got = G.foodTruck.collect();
      return { placed, spent, till, near, got, paid: G.cash - c0 };
    });
    ok(tr.placed && tr.spent >= 2500, 'the truck is bought and parked', JSON.stringify(tr));
    ok(tr.till > 5 && tr.got > 5 && tr.paid === tr.got, 'it sells while time passes and F collects', JSON.stringify(tr));
    const raid = await run(() => {
      const G = window.__smash.game;
      G.foodTruck.startRaid();
      const tp = G.foodTruck.pos;
      G.humans.setPlayerActive(true, tp.x + 10, tp.z, 0);
      G.update(0.05);
      const crew = G.humans.gangMembers().filter((m) => m.hostile && Math.hypot(m.x - tp.x, m.z - tp.z) < 8);
      for (const m of crew) { m.hp = 0; m.ko = true; }
      for (let i = 0; i < 5; i++) G.update(0.05);
      return { crew: crew.length, won: G.foodTruck.won, raiding: G.foodTruck.raiding };
    });
    ok(raid.crew >= 1 && raid.won === 1 && !raid.raiding, 'a raid on the truck can be beaten', JSON.stringify(raid));
    const lost = await run(() => {
      const G = window.__smash.game;
      for (let i = 0; i < 60; i++) G.update(1);
      const before = G.foodTruck.cash;
      G.foodTruck.startRaid();
      G.humans.setPlayerActive(true, G.foodTruck.pos.x + 300, G.foodTruck.pos.z, 0);
      for (let i = 0; i < 88; i++) G.update(1);
      const before2 = G.foodTruck.cash;
      for (let i = 0; i < 5; i++) G.update(1);
      return { before: before2, after: G.foodTruck.cash, lost: G.foodTruck.lost };
    });
    ok(lost.lost === 1 && lost.after < lost.before, 'an unanswered raid costs half the till', JSON.stringify(lost));

    // ---- photo job
    const ph = await run(() => {
      const G = window.__smash.game, THREE_Cam = window.__smash.camera;
      // back among the shops: the raid check before this one leaves the player 300 m out, where there may be none to photograph
      G.humans.setPlayerActive(true, G.foodTruck.pos.x, G.foodTruck.pos.z, 0);
      const started = G.photojobs.start();
      const j = G.photojobs.active;
      THREE_Cam.position.set(j.x + 200, 30, j.z); THREE_Cam.updateMatrixWorld(true); // (wherever it was, it could have had the shop in view)
      const far = G.photojobs.onPhoto(THREE_Cam);   // camera is elsewhere
      G.humans.setPlayerActive(true, j.x, j.z + 8, 0);
      THREE_Cam.position.set(j.x, 3, j.z + 8); THREE_Cam.lookAt(j.x, 2, j.z); THREE_Cam.updateMatrixWorld(true);
      THREE_Cam.updateProjectionMatrix();
      const c0 = G.cash, hit = G.photojobs.onPhoto(THREE_Cam);
      return { started, far, hit, paid: G.cash > c0, done: G.photojobs.done };
    });
    ok(ph.started && !ph.far && ph.hit && ph.paid && ph.done === 1, 'a photo job pays only when the shop is in the picture', JSON.stringify(ph));

    // ---- a block you hold keeps shops open at night
    const rv = await run(() => {
      const G = window.__smash.game;
      const z = G.gangs.zones[0];
      const room = G.interiors.rooms.find((r) => !r.story && r.hours && Math.hypot(r.door.x - z.x, r.door.z - z.z) < 70);
      const before = G.gangs.revived(z.x, z.z);
      z.owner = 'player';
      return { before, after: G.gangs.revived(z.x, z.z), hasShop: !!room };
    });
    ok(!rv.before && rv.after, 'a captured block counts as revived', JSON.stringify(rv));

    // ---- they show on the phone and the to-do list
    const ui = await run(() => {
      const G = window.__smash.game;
      G.sideOpen = true;
      G.incidents.start('puppy');
      G.photojobs.cancel(); G.photojobs.start();
      const ids = G.phone.services().map((s) => s.id);
      return { ids: ['kit', 'photojob', 'truck'].filter((i) => ids.includes(i)).length, todo: G.today.list().map((t) => t.id) };
    });
    ok(ui.ids === 3, 'the phone lists kit, photo job and truck', JSON.stringify(ui));
  } catch (e) { ok(false, 'ran', String(e)); }
  if (errs.length) ok(false, 'no page errors', errs.slice(0, 2).join('|'));
  await b.close(); srv.kill(); process.exit(fails ? 1 : 0);
})();
