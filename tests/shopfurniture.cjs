// Shop furniture is solid, but the centre aisle (door -> counter) stays free in every room; the front wall is a see-through pane. node tests/shopfurniture.cjs
const { spawn, execSync } = require('child_process');
const path = require('path');
let chromium;
try { ({ chromium } = require('playwright')); } catch { console.error('playwright is not installed'); process.exit(2); }
const PORT = Number(process.env.PORT) || 4191, root = path.resolve(__dirname, '..');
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
    await p.goto(`http://localhost:${PORT}/?mode=story`);
    await p.waitForFunction(() => window.__smash);
    const r = await p.evaluate(async () => {
      const S0 = window.__smash, G = S0.game, out = {};
      await S0.startGame(); for (let i = 0; i < 5; i++) G.update(0.05);
      const blocked = [];
      let solids = 0;
      for (const room of G.interiors.rooms) {
        const inside = G.world.boxes.filter((q) => q.minX > room.ox - 8 && q.maxX < room.ox + 8 && q.minZ > room.oz - 6 && q.maxZ < room.oz + 6);
        solids += inside.length;
        for (const dx of [-0.4, 0, 0.4]) for (let z = 0.2; z <= 4.4; z += 0.2) {
          const x = room.ox + dx, zz = room.oz + z;
          if (inside.some((q) => x > q.minX - 0.3 && x < q.maxX + 0.3 && zz > q.minZ - 0.3 && zz < q.maxZ + 0.3 && !(zz > room.oz + 4.9))) blocked.push(room.id + '@' + dx + ',' + z);
        }
      }
      const rm = (id) => G.interiors.rooms.find((q) => q.id === id), pl = G.humans.player;
      const at = (id, x, z) => { const r = rm(id); pl.x = r.ox + x; pl.z = r.oz + z; return r; };
      G.save.flags = G.save.flags || {}; G.clock.day = 5;
      let r1 = at('tea', -4.4, 1.2); pl.hp = 10; const h0 = pl.hp; out.restNear = !!G.shopprops.near(r1); G.shopprops.use(r1); out.rested = pl.hp > h0;
      const h1 = pl.hp; G.shopprops.use(r1); out.restOnce = pl.hp === h1;
      r1 = at('motel', 5.6, 3.6); G.cash = 10; pl.hp = 10; G.shopprops.use(r1); out.drink = G.cash === 7 && pl.hp > 10;
      G.cash = 1; pl.hp = 10; G.shopprops.use(r1); out.drinkNoCash = G.cash === 1 && pl.hp === 10;
      r1 = at('reefshop', 3.6, 3.4); G.cash = 0; G.shopprops.use(r1); const c1 = G.cash; G.shopprops.use(r1); out.shell = c1 >= 4 && G.cash === c1;
      r1 = at('cafe', 4.2, 2.2); G.cash = 20; pl.hp = 10; G.shopprops.use(r1); out.order = G.cash === 14 && pl.hp > 10; out.dbg = [G.cash, pl.hp, !!G.shopprops.near(r1), G.save.flags['sp_cafe_order']];
      r1 = at('books', 4.4, 2.0); G.shopprops.use(r1); const bk0 = G.save.flags['sp_books_book']; G.shopprops.use(r1); out.book = bk0 === G.clock.day;
      { const rr = rm('hospital'); G.inside = rr; G.onFoot = true; G.humans.setPlayerActive(true, rr.ox, rr.oz + 1, 0); G.update(0.05); out.focusIn = Math.hypot(G.humans.renderer.focusX - rr.ox, G.humans.renderer.focusZ - rr.oz) < 20; G.inside = null; }
      r1 = at('gun', 0, 1.9); out.noPropInAisle = !G.shopprops.near(r1);
      const bk = rm('books'); G.interiors.lightRoom(bk);
      G.interiors.update(0.1, { night: 0, hour: 14, wet: false, snow: false }); const dd = G.interiors.decor.get('books');
      out.dry = !dd.rain.visible && !dd.mop.visible;
      G.interiors.update(0.1, { night: 0, hour: 14, wet: true, snow: false }); out.wet = dd.rain.visible;
      G.interiors.update(0.1, { night: 0, hour: 19.5, wet: false, snow: false }); out.mop = dd.mop.visible && !dd.rain.visible;
      const li = G.interiors.roomLight.intensity; G.interiors.update(0.1, { night: 1, hour: 22, wet: false, snow: false }); out.warm = G.interiors.roomLight.intensity > li * 0.99;
      G.interiors.lightRoom(null); G.audio.setRoom('gym'); out.audioRoom = G.audio.roomId === 'gym'; G.audio.setRoom('');
      out.fronts = G.interiors.group.children.filter((m) => m.isMesh && m.rotation.y !== 0).length;
      // the clerk has a day: a break at lunch, the mop before closing, the counter when you walk up
      const ST = G.shopstaff; G.clock.day = 5; G.clock.hour = 10;
      ST.enter(bk); out.clerk = !!ST.clerk && ST.clerk.h.active && !!ST.clerk.h.look.model;
      out.mopAct = (() => { const hrs = bk.hours; G.clock.hour = hrs[1] - 0.5; return true; })();
      pl.x = bk.ox + 3.3; pl.z = bk.oz - 2; ST.tick(0.1); out.atCounter = ST.act === 'counter';
      pl.x = bk.ox - 5; pl.z = bk.oz + 3.5; G.clock.hour = bk.hours[1] - 0.5; ST.tick(0.1); out.mops = ST.act === 'mop';
      pl.x = bk.ox - 5; pl.z = bk.oz + 4; const seen = new Set(); let minX = 1e9, maxX = -1e9;
      for (let h = 9; h < 19; h += 0.5) { G.clock.hour = h; for (let i = 0; i < 80; i++) { ST.tick(0.1); minX = Math.min(minX, ST.clerk.x); maxX = Math.max(maxX, ST.clerk.x); } seen.add(ST.act); }
      out.clerkMoves = maxX - minX > 3 && seen.size >= 3; out.acts = [...seen].join(',');
      ST.leave(); out.leftClean = !ST.clerk && G.humans.shopFolk.every((q) => !q.active);
      // walkers from the street go into a shop: the guest is there, the sign lights up, and you see them inside
      ST.visits.length = 0; G.humans.onShopEnter(null, 'books', 30); G.humans.onShopEnter(null, 'books', 30);
      out.busy = G.interiors.busy('books') && !G.interiors.busy('pizza') && ST.guestsIn('books') === 2;
      ST.enter(bk); out.guests = ST.guests.length === 2 && ST.guests.every((g) => g.fig); for (let i = 0; i < 80; i++) ST.tick(0.1); ST.leave();
      // shop happenings: the clerk gossips, and treats a regular at the counter
      G.state = 'play'; ST.visits.length = 0; ST.enter(bk); ST.evT = 0; ST.tick(0.1);
      out.gossip = ST.evDone.has('gossip');
      G.save.flags = G.save.flags || {}; G.save.flags['lv_' + bk.id] = 12; G.save.flags['lvd_' + bk.id] = -1;
      G.humans.player.x = bk.ox + 3.3; G.humans.player.z = bk.oz - 3.4; G.humans.player.hp = 10;
      ST.evT = 0; ST.tick(0.1);
      out.treat = ST.evDone.has('treat') && G.humans.player.hp > 10;
      // more happenings for a family regular: the owner's story, a party, and a pickpocket among the guests
      for (let i = 0; i < 8; i++) { ST.evT = 0; ST.tick(0.1); }
      out.story = ST.evDone.has('story'); out.party = ST.evDone.has('party') && ST.guests.length === 3;
      ST.pick = null; ST.evDone.delete('thief'); const g0 = ST.guests.find((q) => q.fig);
      Math.random = () => 0.1; ST.evT = 0; ST.tick(0.1); out.pick = !!ST.pick;
      if (ST.pick) { G.humans.player.x = ST.pick.g.fig.x; G.humans.player.z = ST.pick.g.fig.z; const c0 = G.cash; ST.tick(0.1); out.caught = G.cash === c0 + 40 && !ST.pick; }
      delete G.save.flags['lv_' + bk.id]; delete G.save.flags['lvd_' + bk.id];
      // closing time: the clerk walks out and goes home
      { const hr = G.interiors.rooms.find((q) => q.hours && q.door && q.door.x < 1e5 && !G.npcs.list.some((n) => n.def.room === q.id));
        ST.leave(); G.clock.auto = false; G.clock.hour = (hr.hours[1] % 24) - 0.05; ST.enter(hr); const had = !!ST.clerk;
        G.humans.player.x = hr.ox - 5; G.humans.player.z = hr.oz + 3;
        for (let i = 0; i < 400 && ST.clerk; i++) ST.tick(0.1);
        out.closeGo = had && !ST.clerk && ST.clerkGone; G.clock.hour = 12; ST.leave(); }
      ST.leave();
      ST.visits.length = 0;
      // loyalty: three days make a regular, the rest of the days pay a treat
      Object.defineProperty(G, 'townOpen', { get: () => true, configurable: true });
      const L = G.townlife; pl.maxHp = pl.maxHp || 100; G.cash = 0; const cash0 = G.cash;
      for (let d = 10; d < 13; d++) { G.clock.day = d; L.visit(bk); }
      out.regular = L.loyaltyOf(bk).level === 1 && G.cash >= cash0 + 20;
      L.visit(bk); out.oncePerDay = L.loyaltyOf(bk).days === 3;
      G.clock.day = 13; pl.hp = 10; L.visit(bk); out.treat = pl.hp > 10 && L.loyaltyOf(bk).days === 4;
      for (let d = 14; d < 24; d++) { G.clock.day = d; L.visit(bk); }
      out.family = L.loyaltyOf(bk).level === 3 && L.favourites()[0].room === bk;
      // the window shows the weather and the hour
      const home = rm('home'); G.interiors.lightRoom(home);
      G.interiors.update(0.1, { night: 0, hour: 14, wet: false, snow: false }); const win = G.interiors.windows.get('home');
      out.winDry = !win.drops.visible && !win.stars.visible;
      G.interiors.update(0.1, { night: 0, hour: 14, wet: true, snow: false }); out.winRain = win.drops.visible;
      G.interiors.update(0.1, { night: 1, hour: 23, wet: false, snow: false }); out.winStars = win.stars.visible && G.interiors.viewMat.color.b < 0.4;
      G.interiors.lightRoom(null);
      out.spills = G.interiors.signs.filter((q) => q.spill).length;
      out.blocked = blocked.slice(0, 6); out.solids = solids;
      out.front = G.interiors.group.children.some((m) => m.isMesh && m.material && m.material.transparent && m.material.opacity < 0.5);
      return out;
    });
    ok(r.blocked.length === 0, 'the centre aisle is free in every shop', JSON.stringify(r.blocked));
    ok(r.restNear && r.rested && r.restOnce, 'a cushion heals once a day', JSON.stringify([r.restNear, r.rested, r.restOnce]));
    ok(r.drink && r.drinkNoCash, 'the vending machine sells a $3 drink only with cash', JSON.stringify([r.drink, r.drinkNoCash]));
    ok(r.shell && r.noPropInAisle, 'a shell pays once a day and the door aisle is no prop', JSON.stringify([r.shell, r.noPropInAisle]));
    ok(r.focusIn, 'inside a shop the people are drawn with their models (the model focus follows you indoors)', String(r.focusIn));
    ok(r.order && r.book, 'a cafe order heals for $6 and a book can be read once a day', JSON.stringify([r.order, r.book, r.dbg]));
    ok(r.dry && r.wet && r.mop, 'rain brings the wet mat and umbrellas, the last hour before closing brings the mop', JSON.stringify([r.dry, r.wet, r.mop]));
    ok(r.clerk && r.atCounter && r.mops && r.clerkMoves && r.leftClean, 'the clerk is a figure with a day: counter when you walk up, the mop before closing', JSON.stringify([r.clerk, r.atCounter, r.mops, r.clerkMoves, r.leftClean, r.acts]));
    ok(r.busy && r.guests, 'walkers who went in are guests: the sign lights and they browse inside', JSON.stringify([r.busy, r.guests]));
    ok(r.regular && r.oncePerDay && r.treat && r.family, 'a shop gets to know you: regular at 3 days, a daily treat, family at 12', JSON.stringify([r.regular, r.oncePerDay, r.treat, r.family]));
    ok(r.winDry && r.winRain && r.winStars, 'the window shows rain drops and night stars', JSON.stringify([r.winDry, r.winRain, r.winStars]));
    ok(r.spills >= 20, 'shop fronts throw light on the pavement at night', String(r.spills));
    ok(r.audioRoom, 'each room has its own sound');
    ok(r.fronts >= 20, 'the street shops have dressed fronts', String(r.fronts));
    ok(r.story && r.party && r.pick && r.caught, 'owner story, family party, and a pickpocket you can catch', JSON.stringify({ s: r.story, p: r.party, k: r.pick, c: r.caught }));
    ok(r.closeGo, 'at closing time the clerk locks up and walks out')
    ok(r.gossip && r.treat, 'the clerk gossips and treats a regular', JSON.stringify({ g: r.gossip, t: r.treat }));
    ok(r.solids > 150, 'shop furniture adds solid colliders', String(r.solids));
    ok(r.front, 'the front wall of the shops is see-through');
    ok(errs.length === 0, 'no page errors', errs.join(' | ').slice(0, 200));
  } finally { await b.close(); srv.kill(); }
  process.exit(fails ? 1 : 0);
})();
