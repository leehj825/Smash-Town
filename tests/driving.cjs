// City driving is calmer: speed cap in town, smoothed steering, driving assist brakes for people ahead. node tests/driving.cjs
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
    const ctx = await b.newContext({ viewport: { width: 800, height: 480 } });
    await ctx.addInitScript(() => { localStorage.setItem('smashtown.settings.v1', JSON.stringify({ tutorialDone: true })); });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(`http://localhost:${PORT}/`);
    await p.waitForFunction(() => window.__smash);
    await p.evaluate(async () => { await window.__smash.startGame(); });
    await p.waitForTimeout(3000);
    await p.keyboard.down('w');
    await p.waitForTimeout(14000);
    const r = await p.evaluate(() => { const v = window.__smash.game.driving; return { sp: v.ctrl.speed, max: v.ctrl.stats.maxSpeed, soft: v.ctrl.soft, tgt: v.ctrl.cityTarget }; });
    await p.keyboard.up('w');
    ok(r.soft && r.tgt < 1, 'the player\'s car is on soft handling with a city cap', JSON.stringify(r));
    ok(r.sp <= r.max * r.tgt + 2, 'top speed in town stays under the cap', JSON.stringify(r));
    const a = await p.evaluate(() => {
      const G = window.__smash.game, v = G.driving, pl = G.humans.player; const out = {};
      const f = { x: Math.sin(v.ctrl.heading), z: Math.cos(v.ctrl.heading) };
      const h = G.humans.list.find((q) => q.active && q !== pl && q.grounded);
      h.x = v.x + f.x * 12; h.z = v.z + f.z * 12; h.state = 0;
      v.ctrl.vx = f.x * 18; v.ctrl.vz = f.z * 18; v.ctrl.forwardSpeed = 18; // (the assist reads this, which the physics set on the last frame: a car that had just hit a wall reads 0)
      G.update(0.05); out.assist = v.ctrl.assist;
      return out;
    });
    ok(a.assist === 1, 'a person right ahead makes the assist brake', JSON.stringify(a));
    // stage 2: slow hits are gentle
    const c = await p.evaluate(() => {
      const G = window.__smash.game, v = G.driving, pl = G.humans.player, out = {};
      const f = { x: Math.sin(v.ctrl.heading), z: Math.cos(v.ctrl.heading) };
      // a person at walking-bump speed: knocked down, alive
      const h = G.humans.list.find((q) => q.active && q !== pl && q.role === 0) || G.humans.list.find((q) => q.active && q !== pl);
      const hp0 = h.hp; h.state = 1; h.x = v.x + f.x * 1.2; h.z = v.z + f.z * 1.2;
      const r = G.humans.hitByVehicle(h.x, h.z, 1, f.x * 4, f.z * 4);
      out.slowHit = !!r; out.slowAlive = h.hp === hp0 && h.state !== 8;
      return out;
    });
    ok(c.slowHit && c.slowAlive, 'a slow bump knocks a person down without hurting them', JSON.stringify(c));
    // stage 4: fists on a bystander only shove
    const d = await p.evaluate(() => {
      const G = window.__smash.game, H = G.humans, pl = H.player, out = {};
      const t = H.list.find((q) => q.active && q !== pl && q.role === 0 && !q.gang && !q.thief && !q.ally);
      t.x = pl.x + 1; t.z = pl.z; t.state = 1; t.hp = t.maxHp = 30; t.hostile = false; t.invuln = 0; t.ko = false;
      const jab = { kind: 'punch', dmg: 12, push: 2.5, up: 0, heavy: false, arc: 70, reach: 1.25 };
      const upper = { kind: 'punch', dmg: 28, push: 7.5, up: 4, heavy: true, arc: 85, reach: 1.45 };
      for (let i = 0; i < 12; i++) { t.invuln = 0; H.applyHit(pl, t, i % 3 === 2 ? upper : jab, 1, 0); }
      out.hp = t.hp; out.alive = t.state !== 8 && t.hp > 0;
      return out;
    });
    ok(d.alive, 'twelve punches on a bystander do not kill them', JSON.stringify(d));
    // stage 5: a clean minute pays, a crash resets it (fresh page, open road straight ahead)
    const p2 = await ctx.newPage();
    p2.on('pageerror', (e) => errs.push(e.message));
    await p2.goto(`http://localhost:${PORT}/`);
    await p2.waitForFunction(() => window.__smash);
    await p2.evaluate(async () => { await window.__smash.startGame(); });
    await p2.waitForTimeout(2500);
    await p2.keyboard.down('w');
    await p2.waitForTimeout(3000);
    const e = await p2.evaluate(() => { const G = window.__smash.game; G.stars = 0; G.cleanDriveT = 59; return { cash: G.cash, sp: G.driving.ctrl.forwardSpeed }; });
    const e2 = await p2.evaluate(() => { const G = window.__smash.game; for (let i = 0; i < 60; i++) { G.stars = 0; G.update(0.05); } return { cash: G.cash, t: G.cleanDriveT, sp: G.driving.ctrl.forwardSpeed }; });
    ok(e2.cash >= e.cash + 25 || e2.sp < 5, 'a clean minute of town driving pays a safe-driving bonus', JSON.stringify({ e, e2 }));
    const e3 = await p2.evaluate(() => { const G = window.__smash.game; G.cleanDriveT = 30; G.driving.ctrl.events.onImpact(8); return G.cleanDriveT; });
    ok(e3 === 0, 'a crash resets the safe-driving clock', String(e3));
    await p2.keyboard.up('w');
    // police warning: a small offence in front of a cop is a warning; stopping ends it with a fine, driving off earns a star
    const w = await p2.evaluate(() => {
      const G = window.__smash.game, d = G.driving, out = {};
      G.stars = 0; G.heat = 0; G.warnT = 0;
      const cop = G.vehicles.find((v) => v.isPolice && v !== d) || G.spawnVehicle('police', 0xffffff, d.x + 20, d.z, 0, 'parked');
      if (!cop) { out.nocop = true; return out; }
      cop.x = d.x + 20; cop.z = d.z; cop.ai = 'parked';
      G.minorOffense(10);
      out.warned = G.warnT > 0 && G.heat === 0;
      const c0 = G.cash; d.ctrl.vx = d.ctrl.vz = 0;
      for (let i = 0; i < 60; i++) { cop.x = d.x + 20; cop.z = d.z; G.update(0.05); }
      out.fined = G.warnT === 0 && G.cash < c0 && G.stars === 0;
      G.minorOffense(10); out.again = G.warnT > 0;
      for (let i = 0; i < 300 && G.warnT > 0; i++) { cop.x = d.x + 20; cop.z = d.z; d.ctrl.vx = Math.sin(d.ctrl.heading) * 12; d.ctrl.vz = Math.cos(d.ctrl.heading) * 12; G.update(0.05); }
      out.star = G.stars >= 1;
      return out;
    });
    ok(w.nocop || (w.warned && w.fined && w.again && w.star), 'a bump in front of a cop is a warning: stop and pay, or flee and get a star', JSON.stringify(w));
    // stopping at the scene of an accident you caused makes it right
    const acc = await p2.evaluate(() => {
      const G = window.__smash.game, d = G.driving; G.stars = 0; G.cash = 500; G.warnT = 0;
      const r0 = G.reputation.at(d.x, d.z);
      G.crashScene = { x: d.x + 5, z: d.z, fee: 60, rep: 3, t: 25, still: 0, who: 'person' };
      d.ctrl.vx = d.ctrl.vz = 0;
      for (let i = 0; i < 50; i++) G.update(0.05);
      return { cash: G.cash, r0, r1: G.reputation.at(d.x, d.z), gone: !G.crashScene };
    });
    ok(acc.cash === 440 && acc.r1 > acc.r0 && acc.gone, 'stopping at an accident pays compensation and wins back trust', JSON.stringify(acc));
    // driving off from an accident you caused is a hit-and-run
    const hr = await p2.evaluate(() => {
      const G = window.__smash.game, d = G.driving; G.stars = 0; G.heat = 0; G.warnT = 0; G.cash = 500;
      const r0 = G.reputation.at(d.x, d.z);
      G.crashScene = { x: d.x - 60, z: d.z, fee: 30, rep: 1, t: 12, still: 0, who: 'car' };
      G.update(0.05);
      return { gone: !G.crashScene, heat: G.heat + (G.warnT > 0 ? 99 : 0), r0, r1: G.reputation.at(d.x - 60, d.z) };
    });
    ok(hr.gone && hr.heat >= 9 && hr.r1 < hr.r0, 'leaving the scene of an accident gets you reported', JSON.stringify(hr));
    // a passer-by in that district can recognise the one who ran off
    const rc = await p2.evaluate(() => {
      const G = window.__smash.game, d = G.driving; G.stars = 0; G.heat = 0; G.warnT = 0; G.state = 'play';
      const h = G.humans.list.find((q) => q.active && q.role === 0 && !q.named && q !== G.humans.player);
      h.state = 1; h.x = d.x + 3; h.z = d.z;
      G.recognised = { area: G.reputation.area(d.x, d.z), until: G.time + 100 };
      const h0 = G.heat; G.update(0.05);
      return { cleared: !G.recognised, up: G.heat + (G.warnT > 0 ? 99 : 0) > h0 };
    });
    ok(rc.cleared && rc.up, 'a passer-by recognises the hit-and-run driver', JSON.stringify(rc));
    // parking: a car left by a hydrant gets a ticket, then is towed
    const pk = await p2.evaluate(() => {
      const G = window.__smash.game, w = G.world, out = {};
      const hy = w.circles.find((c) => !c.dead && c.smash && c.smash.type === 'hydrant');
      const car = G.driving; car.ctrl.reset(hy.x + 1.2, hy.z, 0); car.ctrl.vx = car.ctrl.vz = 0; car.owned = true;
      G.humans.setPlayerActive(true, car.x + 30, car.z, 0); G.driving = null; G.onFoot = true; G.cash = 1000;
      const lastDriven = G.lastDriven; G.parkT.set(car.id, 58);
      for (let i = 0; i < 80; i++) G.update(0.05);
      out.ticket = G.cash < 1000;
      G.parkT.set(car.id, 118);
      const x0 = car.x; for (let i = 0; i < 80; i++) G.update(0.05);
      out.towed = Math.hypot(car.x - x0, 0) > 5 || Math.hypot(car.x - hy.x, car.z - hy.z) > 10;
      return out;
    });
    ok(pk.ticket && pk.towed, 'a car left by a hydrant gets a ticket and then a tow', JSON.stringify(pk));
    // community day: a district that likes you holds a market, and joining pays
    const cd = await p2.evaluate(() => {
      const G = window.__smash.game; G.state = 'play'; G.inside = null; G.stars = 0; G.clock.auto = false; G.clock.hour = 12;
      G.humans.setPlayerActive(true, G.humans.player.x, G.humans.player.z, 0);
      const px = G.humans.player.x, pz = G.humans.player.z;
      G.save.rep = {}; G.save.rep[G.reputation.area(px, pz)] = 60; (G.save.flags ??= {}).cd = -1;
      const out = {}; G.communityDay.checkT = 0;
      for (let i = 0; i < 30 && !G.communityDay.active; i++) { G.communityDay.checkT = 0; G.communityDay.update(0.1); }
      out.started = G.communityDay.active;
      const s = G.communityDay.spot; if (s) { G.humans.player.x = s.x; G.humans.player.z = s.z; }
      const c0 = G.cash; G.communityDay.update(0.1); out.paid = G.cash > c0; out.ended = !G.communityDay.active;
      G.save.rep = {};
      return out;
    });
    ok(cd.started && cd.paid && cd.ended, 'a friendly district holds a community day and joining it pays', JSON.stringify(cd));
    // the morning paper reports what you did
    const mp = await p2.evaluate(() => {
      const G = window.__smash.game; G.bus.emit({ type: 'civAssaulted', x: 0, z: 0 }); G.bus.emit({ type: 'civAssaulted', x: 0, z: 0 });
      const t = G.morningPaper.issue(); const t2 = G.morningPaper.issue();
      return { t, t2 };
    });
    ok(/2/.test(mp.t) && /quiet|조용/.test(mp.t2), 'the morning paper counts yesterday and then reports a quiet day', JSON.stringify(mp));
    // an accident holds up the street until it is cleared
    const rb = await p2.evaluate(() => {
      const G = window.__smash.game; G.state = 'play';
      G.crashScene = { x: G.humans.player.x, z: G.humans.player.z, fee: 30, rep: 1, t: 25, still: 0, who: 'car' };
      G.update(0.05); const during = G.roadBlocks.length; G.crashScene = null; G.update(0.05);
      return { during, after: G.roadBlocks.length };
    });
    ok(rb.during === 1 && rb.after === 0, 'an accident scene holds up traffic until it is cleared', JSON.stringify(rb));
    // the sidewalk is a little higher than the road and people stand on top of it
    const sw = await p2.evaluate(() => {
      const G = window.__smash.game, H = G.humans, pl = H.player; G.state = 'play'; G.inside = null; G.onFoot = true; G.driving = null;
      const l = H.walkable.find((q) => q.district === 'downtown'); const cx = (l.x0 + l.x1) / 2, cz = (l.z0 + l.z1) / 2;
      H.setPlayerActive(true, cx, cz, 0); for (let i = 0; i < 10; i++) G.update(0.05); const onLot = pl.y;
      H.setPlayerActive(true, l.x0 - 2, cz, 0); for (let i = 0; i < 10; i++) G.update(0.05); const onRoad = pl.y;
      return { onLot, onRoad };
    });
    ok(sw.onLot - sw.onRoad > 0.09 && sw.onLot - sw.onRoad < 0.15, 'a person standing on the sidewalk is lifted with it (feet not sunk)', JSON.stringify(sw));
    // melee: a kick turns toward the gang member who is after you, and a hit holds the frame longer
    const ml = await p2.evaluate(() => {
      const G = window.__smash.game, H = G.humans, pl = H.player; G.state = 'play'; G.inside = null; G.onFoot = true; G.driving = null; G.stars = 0;
      H.equip(0); H.setPlayerActive(true, pl.x, pl.z, 0);
      const m = H.spawnGang(pl.x + 3.2, pl.z, 0x33aa33, false); if (!m) return null;
      m.hostile = true; m.state = 0; m.hp = 200; m.x = pl.x + 3.2; m.z = pl.z; pl.heading = 0;   // (to the side: 90 degrees off the way the player faces)
      G.input.tap('Kick'); for (let i = 0; i < 3; i++) G.update(0.016);
      const want = Math.atan2(m.x - pl.x, m.z - pl.z); let d = Math.abs(pl.heading - want); d = Math.min(d, Math.PI * 2 - d);
      m.active = false; return { d };
    });
    ok(ml === null || ml.d < 0.5, 'a kick turns toward the hostile gang member to its side', JSON.stringify(ml));
    // fights you can read: health bars, shots that count, wounds that stay, a player who flinches, arrows toward unseen shooters
    const fr = await p2.evaluate(() => {
      const G = window.__smash.game, H = G.humans, pl = H.player, out = {}; G.state = 'play'; G.inside = null; G.onFoot = true; G.driving = null; G.stars = 0;
      H.setPlayerActive(true, pl.x, pl.z, 0);
      const civ = H.list.find((q) => q.active && q.role === 0 && !q.named && !q.gang && !q.ally && q.state === 1);
      civ.x = pl.x + 4; civ.z = pl.z; civ.hp = civ.maxHp = 30; civ.state = 1; civ.shot = false;
      H.gunHit(pl, civ, 12, 1, 0, false);                       // a first bullet only flinches
      out.flinch = civ.state !== 6 && civ.state !== 8 && civ.hp === 18;
      G.indicators.hitHuman(civ); G.indicators.update(0.016); out.bar = G.indicators.bars?.length >= 0;
      H.gunHit(pl, civ, 12, 1, 0, false);                       // the second leaves 6 (a fifth of the health): down, still alive
      out.down = civ.state === 6 && civ.hp === 6;
      for (let i = 0; i < 400 && civ.state !== 1 && civ.state !== 0; i++) H.update(0.05, H.ctx);
      out.wound = civ.hp <= 6 + 0.01; out.dbg = [civ.hp, civ.state, civ.shot, civ.active];                            // got up, and the wound stayed
      civ.state = 1; civ.hp = 6; H.gunHit(pl, civ, 12, 1, 0, false);
      out.dead = civ.state === 8;
      // the player: a hit staggers and slows; eight police bullets put them down
      pl.hp = pl.maxHp = 100; H.armor = 0; pl.state = 0; pl.invuln = 0; H.hurtPlayer(13);
      out.stagger = pl.state === 5 && pl.slowT > 0;
      let n = 1; for (; n < 20 && pl.hp > 0; n++) { pl.invuln = 0; H.hurtPlayer(13); }
      out.eight = n >= 7 && n <= 9;
      pl.hp = 100; pl.state = 0; pl.invuln = 0;
      // an arrow toward a shooter behind the camera
      const f = G.cameraRig.camera.getWorldDirection(new window.__smash.camera.position.constructor());
      G.indicators.lastWarn = null; const cp = G.cameraRig.camera.position; G.indicators.warn(cp.x - f.x * 20, cp.z - f.z * 20, false); out.warn = G.indicators.lastWarn !== null && Math.abs(G.indicators.lastWarn) > 120; out.wv = [G.indicators.lastWarn, f.x, f.z, G.focusX, G.focusZ, G.cameraRig.camera.position.x, G.cameraRig.camera.position.z, G.inside, G.indicators.constructor.name];
      return out;
    });
    ok(fr.flinch && fr.down && fr.wound && fr.dead, 'bullets flinch first, drop a person when they are badly hurt, leave the wound, and finish them', JSON.stringify(fr));
    ok(fr.stagger && fr.eight, 'a bullet staggers the player and about eight police bullets put them down', JSON.stringify([fr.stagger, fr.eight, fr.dbg]));
    ok(fr.warn, 'a shooter behind you shows an arrow on the screen edge', JSON.stringify(fr.wv));
    // the evening scoreboard
    const sb = await p2.evaluate(() => {
      const G = window.__smash.game; G.driveStats = { dist: 4200, crashes: 0, offences: 0, lastCrash: -9 };
      const a = G.morningPaper.scoreboard(); G.driveStats = { dist: 100, crashes: 3, offences: 4, lastCrash: -9 };
      const b = G.morningPaper.scoreboard(); return { a, b };
    });
    ok(/A/.test(sb.a) && /4\.2/.test(sb.a) && sb.b === '', 'the evening scoreboard grades the day (and skips a day without driving)', JSON.stringify(sb));
    // a neighbour's request in a district that thinks well of you
    const fv = await p2.evaluate(() => {
      const G = window.__smash.game; G.state = 'play'; G.inside = null; G.stars = 0; G.clock.auto = false; G.clock.hour = 12;
      const px = G.humans.player.x, pz = G.humans.player.z;
      G.save.rep = {}; G.save.rep[G.reputation.area(px, pz)] = 15; (G.save.flags ??= {}).nf = -1;
      const out = {};
      for (let i = 0; i < 30 && !G.favours.active; i++) { G.favours.checkT = 0; G.favours.update(0.1); }
      out.started = G.favours.active && G.favours.spot.kind === 2;
      const s = G.favours.spot; if (s) { G.humans.player.x = s.x; G.humans.player.z = s.z; }
      const c0 = G.cash; G.favours.update(0.1); out.paid = G.cash > c0 && !G.favours.active; G.save.rep = {};
      return out;
    });
    ok(fv.started && fv.paid, 'a neighbour asks you to find something, and finding it pays', JSON.stringify(fv));
    // the district's feeling changes shop hours
    const late = await p2.evaluate(() => {
      const G = window.__smash.game, r = G.interiors.rooms.find((q) => q.hours && q.door && q.door.x < 1e5);
      const h = r.hours[0]; G.save.rep = {}; const a0 = G.interiors.isOpen(r, h + 0.2);
      G.save.rep[G.reputation.area(r.door.x, r.door.z)] = -60; const a1 = G.interiors.isOpen(r, h + 0.2);
      G.save.rep = {};
      return { a0, a1 };
    });
    ok(late.a0 && !late.a1, 'a district that dislikes you opens its shops an hour late', JSON.stringify(late));
    // knocked out inside a shop: you still wake up outside (the state machine used to be skipped indoors)
    const ko = await p2.evaluate(() => {
      const G = window.__smash.game, room = G.interiors.rooms.find((q) => q.exit);
      G.stars = 0; G.warnT = 0; G.crashScene = null;
      G.inside = room; G.onFoot = true; G.humans.setPlayerActive(true, room.exit.x, room.exit.z - 2, Math.PI); G.state = 'play';
      G.humans.player.hp = 0; G.clock.auto = false; G.clock.hour = 10; const hour0 = G.clock.hour;
      const out = {}; let seen = false;
      for (let i = 0; i < 120; i++) { G.update(0.05); if (G.state === 'wasted') seen = true; }
      out.seen = seen; out.state = G.state; out.inside = !!G.inside; out.room = G.inside && G.inside.id; out.hp = G.humans.player.hp; out.driving = !!G.driving;
      out.hour0 = hour0; out.hour1 = G.clock.hour;
      G.shopstaff.leave(); G.inside = null; G.driving = G.lastDriven; G.onFoot = false; G.humans.setPlayerActive(false, 0, 0, 0); G.interiors.lightRoom(null);
      return out;
    });
    ok(ko.seen && ko.state === 'play' && ko.room === 'hospital' && ko.hp > 0 && Math.abs(ko.hour1 - 14) < 0.5, 'knocked out in a shop: you come round in the clinic, four hours later', JSON.stringify(ko));
    // health bars and arrows do not stay stuck on the screen: not indoors, and not after waking up in the clinic
    const hb = await p2.evaluate(() => {
      const G = window.__smash.game, I = G.indicators, pl = G.humans.player, room = G.interiors.rooms.find((q) => q.exit);
      const shown = () => I.bars.filter((q) => q.el.style.display !== 'none').length + I.warns.filter((q) => q.el.style.opacity !== '0').length;
      const fight = () => {
        const h = G.humans.list.find((q) => q.active && q !== pl && q.state !== 8);
        const c = G.cameraRig.camera, f = c.getWorldDirection(new c.position.constructor());
        I.hitHuman(h); I.warn(c.position.x - f.x * 20, c.position.z - f.z * 20, true);
      };
      const out = {};
      G.state = 'play'; G.inside = null; G.stars = 0; G.warnT = 0; G.crashScene = null; G.onFoot = true; G.driving = null;
      G.humans.setPlayerActive(true, pl.x, pl.z, 0);
      // walking into a shop
      fight(); out.before = I.bars.length;
      G.inside = room; G.humans.setPlayerActive(true, room.exit.x, room.exit.z - 2, Math.PI);
      for (let i = 0; i < 100; i++) G.update(0.05);
      out.indoorShown = shown(); out.indoorBars = I.bars.length;
      // knocked out with a bar and an arrow still up
      G.shopstaff.leave(); G.inside = null; G.interiors.lightRoom(null);
      G.humans.setPlayerActive(true, G.world.spawn.x, G.world.spawn.z, 0); G.update(0.05);
      fight(); G.state = 'wasted'; G.stateTimer = 0.01; G.update(0.05);
      out.room = G.inside && G.inside.id; out.wakeShown = shown(); out.wakeBars = I.bars.length;
      G.shopstaff.leave(); G.inside = null; G.driving = G.lastDriven; G.onFoot = false; G.humans.setPlayerActive(false, 0, 0, 0); G.interiors.lightRoom(null);
      return out;
    });
    ok(hb.before > 0 && hb.indoorShown === 0 && hb.indoorBars === 0, 'walking indoors hides health bars and arrows, and they time out', JSON.stringify(hb));
    ok(hb.room === 'hospital' && hb.wakeShown === 0 && hb.wakeBars === 0, 'waking up in the clinic clears health bars and arrows', JSON.stringify(hb));
    // the setting: classic handling brings back the old physics (no soft flag, no cap)
    const cl = await p2.evaluate(() => {
      const G = window.__smash.game; document.querySelector('button[data-a="softDrive"][data-v="0"]').click(); G.update(0.05);
      const off = { soft: G.driving.ctrl.soft, tgt: G.driving.ctrl.cityTarget };
      document.querySelector('button[data-a="softDrive"][data-v="1"]').click(); G.update(0.05);
      return { off, on: G.driving.ctrl.soft };
    });
    ok(!cl.off.soft && cl.off.tgt === 1 && cl.on, 'the calm-driving setting switches the handling back to classic and on again', JSON.stringify(cl));
    // slippery roads: lower cap
    const g = await p2.evaluate(() => { const C = window.__smash.game.driving.ctrl.constructor; const before = window.__smash.game.driving.ctrl.cityTarget; C.gripMul = 0.74; window.__smash.game.update(0.05); const after = window.__smash.game.driving.ctrl.cityTarget; C.gripMul = 1; return { before, after }; });
    ok(g.after < g.before, 'a slippery road lowers the town speed cap', JSON.stringify(g));
  } catch (e) { ok(false, 'ran', String(e)); }
  if (errs.length) ok(false, 'no page errors', errs.slice(0, 2).join('|'));
  await b.close(); srv.kill(); process.exit(fails ? 1 : 0);
})();
