// Takes in-game pictures of vehicles from the front, the side and the back (for checking a model after a change).
//   npm run build && node tools/vehicle_shots.cjs [kind,kind,...] [outDir]        (needs playwright; default kinds: bus,ambulance,firetruck,police,swat)
// Writes <outDir>/<kind>_{back,front,side}.png (default outDir: ./vehicle_shots).
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const kinds = (process.argv[2] || 'bus,ambulance,firetruck,police,swat').split(',');
const out = path.resolve(process.argv[3] || 'vehicle_shots');
fs.mkdirSync(out, { recursive: true });

(async () => {
  const srv = spawn('npx', ['vite', 'preview', '--port', '4318', '--strictPort'], { cwd: path.join(__dirname, '..'), stdio: 'ignore' });
  await new Promise((r) => setTimeout(r, 4000));
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 900, height: 560 }, deviceScaleFactor: 1 });
  await ctx.addInitScript(() => { localStorage.setItem('smashtown.settings.v1', JSON.stringify({ tutorialDone: true })); });
  const p = await ctx.newPage(); p.on('console', (m) => { if (m.text().startsWith('cam')) console.log(m.text()); });
  await p.goto('http://localhost:4318/?mode=sandbox');
  await p.waitForFunction(() => window.__smash);
  await p.evaluate(() => window.__smash.startGame());
  await p.waitForFunction(() => window.__smash.game.modelsDone, null, { timeout: 90000 });
  await p.addStyleTag({ content: '#hud, #ui, .toast, #status, #radio, #hint, #touch, #minimap, #loading { display: none !important; }' });
  for (const k of kinds) {
    await p.evaluate((k) => {
      const G = window.__smash.game; G.dialogue.active = false; G.hud.hideDialog(); G.state = 'play'; G.clock.hour = 12; G.clock.auto = false;
      if (G.driving) { G.removeVehicle(G.driving); G.driving = null; }
      for (const v of [...G.vehicles]) G.removeVehicle(v);
      const sp = G.world.spawn;
      const v = G.spawnVehicle(k, undefined, sp.x, sp.z, sp.heading, 'player', true);
      G.humans.setPlayerActive(false, 0, 0, 0); G.driving = v; G.onFoot = false; G.cameraRig.snap();
    }, k);
    await p.waitForTimeout(600);
    // time is frozen (the game's loop then stops moving the camera) and the camera is put by hand: behind, beside and in front of the car
    await p.evaluate(() => { const G = window.__smash.game; const orig = G.cameraRig.update.bind(G.cameraRig); G.cameraRig.__update = G.cameraRig.update; window.__pose = null; G.cameraRig.update = (dt, car) => { orig(dt, car); const q = window.__pose; if (q) { const cam = G.cameraRig.camera; cam.position.set(q.x, q.y, q.z); cam.lookAt(q.lx, q.ly, q.lz); } }; });
    for (const [name, turn] of [['back', 0], ['side', Math.PI / 2], ['front', Math.PI]]) {
      await p.evaluate((turn) => {
        const G = window.__smash.game, v = G.driving, h = v.ctrl.heading + turn, d = Math.max(7, v.ctrl.camScale * 6.5) * (turn > 3 ? 1.5 : 1);
        window.__pose = { x: v.x - Math.sin(h) * d, y: 2.6 + (turn > 3 ? 2.5 : 0), z: v.z - Math.cos(h) * d, lx: v.x, ly: 1.4, lz: v.z };
      }, turn);
      await p.waitForTimeout(500);
      await p.screenshot({ path: path.join(out, `${k}_${name}.png`) });
    }
    await p.evaluate(() => { const G = window.__smash.game; G.timeScale = 1; G.cameraRig.update = G.cameraRig.__update; });
    console.log('shot', k);
  }
  await b.close(); srv.kill();
})();
