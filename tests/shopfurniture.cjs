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
      r1 = at('gun', 0, 1.9); out.noPropInAisle = !G.shopprops.near(r1);
      const bk = rm('books'); G.interiors.lightRoom(bk);
      G.interiors.update(0.1, { night: 0, hour: 14, wet: false, snow: false }); const dd = G.interiors.decor.get('books');
      out.dry = !dd.rain.visible && !dd.mop.visible;
      G.interiors.update(0.1, { night: 0, hour: 14, wet: true, snow: false }); out.wet = dd.rain.visible;
      G.interiors.update(0.1, { night: 0, hour: 19.5, wet: false, snow: false }); out.mop = dd.mop.visible && !dd.rain.visible;
      const li = G.interiors.roomLight.intensity; G.interiors.update(0.1, { night: 1, hour: 22, wet: false, snow: false }); out.warm = G.interiors.roomLight.intensity > li * 0.99;
      G.interiors.lightRoom(null); G.audio.setRoom('gym'); out.audioRoom = G.audio.roomId === 'gym'; G.audio.setRoom('');
      out.fronts = G.interiors.group.children.filter((m) => m.isMesh && m.rotation.y !== 0).length;
      out.blocked = blocked.slice(0, 6); out.solids = solids;
      out.front = G.interiors.group.children.some((m) => m.isMesh && m.material && m.material.transparent && m.material.opacity < 0.5);
      return out;
    });
    ok(r.blocked.length === 0, 'the centre aisle is free in every shop', JSON.stringify(r.blocked));
    ok(r.restNear && r.rested && r.restOnce, 'a cushion heals once a day', JSON.stringify([r.restNear, r.rested, r.restOnce]));
    ok(r.drink && r.drinkNoCash, 'the vending machine sells a $3 drink only with cash', JSON.stringify([r.drink, r.drinkNoCash]));
    ok(r.shell && r.noPropInAisle, 'a shell pays once a day and the door aisle is no prop', JSON.stringify([r.shell, r.noPropInAisle]));
    ok(r.dry && r.wet && r.mop, 'rain brings the wet mat and umbrellas, the last hour before closing brings the mop', JSON.stringify([r.dry, r.wet, r.mop]));
    ok(r.audioRoom, 'each room has its own sound');
    ok(r.fronts >= 20, 'the street shops have dressed fronts', String(r.fronts));
    ok(r.solids > 150, 'shop furniture adds solid colliders', String(r.solids));
    ok(r.front, 'the front wall of the shops is see-through');
    ok(errs.length === 0, 'no page errors', errs.join(' | ').slice(0, 200));
  } finally { await b.close(); srv.kill(); }
  process.exit(fails ? 1 : 0);
})();
