// The named people: those with a building stand inside it, nobody stands on the asphalt, the story marker points at the door, and you can talk indoors. node tests/npcsinside.cjs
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
    await p.goto(`http://localhost:${PORT}/?mode=story`);
    await p.waitForFunction(() => window.__smash);
    const r = await p.evaluate(async () => {
      const S0 = window.__smash, G = S0.game, out = {};
      await S0.startGame(); for (let i = 0; i < 40; i++) G.update(0.05);
      G.clock.hour = 12; G.clock.auto = false;
      for (let i = 0; i < 40; i++) G.update(0.05);
      const w = G.world, onRoad = (x, z) => w.segments.some((s) => { const dx = x - s.x, dz = z - s.z, al = dx * s.dx + dz * s.dz, pe = -dx * s.dz + dz * s.dx; return Math.abs(al) <= s.len / 2 && Math.abs(pe) < s.hw; });
      out.road = []; out.inside = {};
      for (const n of G.npcs.list) {
        const h = n.human; if (!h || !h.active) continue;
        if (n.def.room) { const r = G.interiors.rooms.find((q) => q.id === n.def.room); out.inside[n.def.id] = Math.abs(h.x - r.ox) < 7 && Math.abs(h.z - r.oz) < 5; }
        else if (onRoad(h.x, h.z)) out.road.push(n.def.id);
      }
      out.doors = ['donna', 'park', 'rosa', 'hale'].map((id) => { const m = G.npcs.markerOf(id); return m && m.x < 1e5 && m.z < 1e5; });
      { const f = (G.save.friends = {}); G.npcs.befriend('donna', 3); out.gossip = G.npcs.friendship('park') === 1 && G.npcs.friendship('bonnie') === 1; G.save.friends = {}; }
      out.rings = G.gangs.zones.every((z) => !z.ring.group.visible);
      // walk into the donut shop and talk to Donna
      const room = G.interiors.rooms.find((q) => q.id === 'donut');
      G.inside = room; G.onFoot = true; G.state = 'play'; G.humans.setPlayerActive(true, room.exit.x, room.exit.z - 2.2, Math.PI);
      const d = G.npcs.humanOf('donna'); G.humans.player.x = d.x; G.humans.player.z = d.z + 1.4;
      for (let i = 0; i < 5; i++) G.update(0.05);
      out.near = G.npcs.nearest()?.def.id;
      out.markIn = !!G.npcs.markerOf('donna') && Math.abs(G.npcs.markerOf('donna').x - d.x) < 0.01;
      out.clerks = G.shopstaff.clerk ? 1 : 0;
      { const f = (G.save.flags ??= {}); f['lv_donut'] = 7; delete f.rp_donna; G.humans.player.hp = 10; const c0 = G.cash; G.npcs.talk(G.npcs.nearest()); out.perk = G.humans.player.hp > 10 && G.cash === c0 + 20 && f.rp_donna === G.clock.day; const c1 = G.cash; G.npcs.talk(G.npcs.nearest()); out.perkOnce = G.cash === c1; }
      return out;
    });
    ok(r.road.length === 0, 'nobody named stands on the asphalt', JSON.stringify(r.road));
    ok(Object.keys(r.inside).length >= 3 && Object.values(r.inside).every(Boolean), 'the people with a building stand inside it', JSON.stringify(r.inside));
    ok(r.doors.every(Boolean), 'the story marker points at their door', JSON.stringify(r.doors));
    ok(r.near === 'donna' && r.markIn, 'inside the shop Donna is the one to talk to', JSON.stringify({ near: r.near, markIn: r.markIn }));
    ok(r.perk && r.perkOnce, 'a regular gets a treat from Donna once a day', JSON.stringify([r.perk, r.perkOnce]));
    ok(r.gossip, 'befriending somebody spreads a good word to the people who know them')
    ok(r.rings, 'no gang turf rings in the middle of the road')
    ok(errs.length === 0, 'no page errors', errs.join(' | ').slice(0, 200));
  } catch (e) { ok(false, 'ran', String(e)); }
  await b.close(); srv.kill(); process.exit(fails ? 1 : 0);
})();
