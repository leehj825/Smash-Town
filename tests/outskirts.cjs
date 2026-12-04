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
    await ctx.close();
  } finally {
    ok(errs.length === 0, 'no page errors', errs.slice(0, 3).join(' | '));
    await b.close(); srv.kill();
  }
  console.log(fails ? `\n${fails} FAILED` : '\nall passed');
  process.exit(fails ? 1 : 0);
})();
