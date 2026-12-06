// City chaos: a blown-up car damages the cars around it and the blast spreads; three blasts cause mass panic. node tests/chaos.cjs
const { spawn, execSync } = require('child_process');
const path = require('path');
let chromium;
try { ({ chromium } = require('playwright')); } catch { console.error('playwright is not installed'); process.exit(2); }
const PORT = Number(process.env.PORT) || 4187, root = path.resolve(__dirname, '..');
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
    await p.goto(`http://localhost:${PORT}/?mode=sandbox`);
    await p.waitForFunction(() => window.__smash);
    const r = await p.evaluate(async () => {
      const S = window.__smash, G = S.game, C = G.chaos, out = {};
      await S.startGame(); for (let i = 0; i < 5; i++) G.update(0.05);
      G.state = 'play'; G.inside = null; G.stars = 0; G.heat = 0;
      const pl = G.humans.player, ax = pl.x + 18, az = pl.z + 18;
      const place = (n, gap) => {
        const cars = [];
        for (let i = 0; i < n; i++) { const v = G.spawnVehicle('sedan', 0x888888, ax + i * gap, az, 0, 'parked'); v.owned = true; cars.push(v); }
        return cars;
      };
      const step = (sec) => { for (let i = 0; i < sec * 10; i++) { G.state = 'play'; G.update(0.1); } };
      // a row of cars close together: the first blows, the fire spreads along the row
      const row = place(4, 4);
      row[0].ctrl.hp = 0; C.chained = 0; step(14);
      out.wrecked = row.filter((v) => v.ctrl.wrecked).length; out.chained = C.chained;
      // a far-away car is left alone
      const far = place(2, 40); far[0].ctrl.hp = 0; step(6);
      out.farSafe = !far[1].ctrl.wrecked && far[1].ctrl.hp > 0.6;
      // the chain itself was three blasts in a short time: one mass panic, and the cooldown stops a second one right away
      out.panic = C.panics === 1;
      C.carBlew(ax, az); C.carBlew(ax + 3, az); C.carBlew(ax + 6, az);
      out.once = C.panics === 1;
      // a blast also hurts a person standing close
      const hum = G.humans.list.find((h) => h.active && h.role === 0 && !h.named);
      if (hum) { hum.x = ax + 60; hum.z = az; const hp0 = hum.hp; C.blast({ t: 0, x: hum.x + 2, z: hum.z, depth: 0 }); out.hurt = hum.hp < hp0 || hum.state === 5 || hum.state === 6; }
      else out.hurt = true;
      return out;
    });
    ok(r.wrecked >= 3 && r.chained >= 2, 'a car that blows up sets off the cars next to it, one after another', JSON.stringify(r));
    ok(r.farSafe, 'a car far from the blast is not affected', JSON.stringify(r));
    ok(r.panic && r.once, 'a chain of blasts causes one mass panic, not a stream of them', JSON.stringify(r));
    ok(r.hurt, 'people next to a blast are hurt or run', JSON.stringify(r));
    ok(errs.length === 0, 'no page errors', errs.join(' | '));
  } finally { await b.close(); srv.kill(); }
  console.log(fails ? `${fails} FAILED` : 'ALL PASS');
  process.exit(fails ? 1 : 0);
})();
