// More ways to rob: the planning table (job + prep), the jewel store, the moving convoy, the getaway car, escape by water. node tests/jobs.cjs
const { spawn, execSync } = require('child_process');
const path = require('path');
let chromium;
try { ({ chromium } = require('playwright')); } catch { console.error('playwright is not installed'); process.exit(2); }
const PORT = Number(process.env.PORT) || 4185, root = path.resolve(__dirname, '..');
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
      const S = window.__smash, G = S.game, TH = G.truckHeist, D = G.dialogue, out = {};
      try {
      await S.startGame(); for (let i = 0; i < 5; i++) G.update(0.05);
      G.state = 'play'; G.inside = null; G.onFoot = true; G.stars = 0; G.heat = 0; G.cash = 9000; G.clock.auto = false; G.clock.hour = 23;
      const step = (n, dt = 0.1) => { for (let i = 0; i < n; i++) { if (G.state !== 'dialog') G.state = 'play'; G.update(dt); } };
      // the planning table: job, then prep
      let pick = 'none'; S.planHeist(G, (j) => { pick = j; });
      out.q1 = D.active && D.node.choices.length === 2;
      D.choose(1); D.choose(0); D.advance();                 // something else > jewel store
      out.q2 = D.active && /Scout/.test(D.node.text[0]);
      D.choose(0); D.advance();                              // scout and prepare
      out.pick = pick && pick.kind === 'jewel' && pick.prep === true;
      G.state = 'play';
      // the jewel store: pay, scout, crack the case at night, get away
      const cash0 = G.cash;
      out.started = TH.start(false, 'jewel', true) && TH.phase === 'hunt' && TH.kind === 'jewel';
      out.paid = cash0 - G.cash === 700;
      out.getaway = TH.getaway && G.vehicles.includes(TH.getaway);
      const room = TH.jewelRoom; const pl = G.humans.player;
      for (let h = 0; h < 24; h++) if (!G.interiors.isOpen(room, h)) { G.clock.hour = h; break; }   // a closed hour for this shop
      G.humans.setPlayerActive(true, room.door.x, room.door.z, 0);
      step(75); out.hit = TH.phase === 'escape' && TH.hot >= 1200;
      out.quiet = G.stars >= 1 && G.stars <= 1;                // night (2) minus scouted (1)
      const hot = TH.hot, c1 = G.cash; G.stars = 0; G.heat = 0; step(3);
      out.paidOut = G.cash >= c1 + hot * 0.9 && TH.phase === 'idle';
      out.getawayGone = !TH.getaway;
      // the moving convoy pays half again as much, and it really moves
      G.cash = 9000;
      out.cvPhase = TH.phase; out.cvCash = G.cash; const cvOk = TH.start(false, 'convoy', false); out.cvOk = cvOk; out.convoy = cvOk && TH.truck.ai === 'traffic'; out.cvAi = TH.truck && TH.truck.ai;
      const tr = TH.truck; tr.ctrl.wrecked = true; tr.ctrl.hp = 0; step(3);
      out.bagDbg = [TH.phase, TH.bags.length, TH.bags[0] && TH.bags[0].value, G.state, G.vehicles.includes(tr)]; out.bags = TH.phase === 'loot' && TH.bags.length === 8 && TH.bags.every((bg) => bg.value >= 375);
      TH.end('x', true); G.stars = 0; G.heat = 0;
      // by day the jewel store is loud (3 stars) when you go in cold
      G.clock.hour = 12; G.cash = 9000;
      TH.start(false, 'jewel', false); const room2 = TH.jewelRoom;
      G.clock.hour = (room2.hours[0] + room2.hours[1]) / 2 % 24;
      G.humans.setPlayerActive(true, room2.door.x, room2.door.z, 0); step(75);
      out.loud = TH.phase === 'escape' && G.stars >= 2;
      // a boat is a good way out
      const boat = G.spawnVehicle('boat', 0xffffff, pl.x + 3, pl.z, 0, 'player'); boat.owned = true;
      G.driving = boat; G.onFoot = false; G.stars = 3; G.heat = 200; const h0 = G.heat; TH.phase = 'escape'; step(60);
      out.boat = G.heat < h0 - 20; out.boatDbg = [String(G.driving && G.driving.kind), G.onFoot, G.heat, G.stars, TH.phase];
      TH.end('x', false); G.driving = null; G.onFoot = true; G.stars = 0;
      } catch (e) { out.err = String(e.stack).slice(0, 300); }
      return out;
    });
    ok(r.q1 && r.q2 && r.pick, 'the planning table asks for the job and then for the prep', JSON.stringify(r));
    ok(r.started && r.paid && r.getaway, 'the jewel job costs its deposit plus the prep and a getaway car waits', JSON.stringify(r));
    ok(r.hit && r.quiet, 'cracking the case at night, scouted, trips a quiet one-star alarm', JSON.stringify(r));
    ok(r.paidOut && r.getawayGone, 'losing the police pays out and the getaway car is let go', JSON.stringify(r));
    ok(r.convoy && r.bags, 'a moving convoy pays half again as much per bag', JSON.stringify(r));
    ok(r.loud, 'by day, going in cold sets off a loud alarm', JSON.stringify(r));
    ok(r.boat, 'a boat shakes the police off faster', JSON.stringify(r));
    ok(!r.err, 'the whole run finished without an exception', r.err);
    ok(errs.length === 0, 'no page errors', errs.join(' | '));
  } finally { await b.close(); srv.kill(); }
  console.log(fails ? `${fails} FAILED` : 'ALL PASS');
  process.exit(fails ? 1 : 0);
})();
