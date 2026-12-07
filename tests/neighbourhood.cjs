// A slower story: the arrival-day shop tour, quiet "settle" stretches between chapters, the neighbourhood notebook, the daily tip and morning scenes. node tests/neighbourhood.cjs
const { spawn, execSync } = require('child_process');
const path = require('path');
let chromium;
try { ({ chromium } = require('playwright')); } catch { console.error('playwright is not installed'); process.exit(2); }
const PORT = Number(process.env.PORT) || 4190, root = path.resolve(__dirname, '..');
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
      const S0 = window.__smash, G = S0.game, L = G.townlife, S = G.story, D = G.dialogue, out = {};
      try {
        await S0.startGame(); for (let i = 0; i < 5; i++) G.update(0.05);
        G.state = 'play'; G.inside = null; G.onFoot = true; G.stars = 0; G.heat = 0; G.clock.auto = false; G.clock.hour = 14; G.clock.day = 3;
        const rooms = G.interiors.rooms.filter((q) => q.door.x < 1e5 && !q.valley && !q.country);
        const kinds = () => S.stepKind();
        const tick = (n = 3) => { for (let i = 0; i < n; i++) { if (G.state !== 'dialog') G.state = 'play'; S.update(0.1); } };
        // the first minutes: the town's life is closed, the tour opens it
        S.ch = 0; S.step = 0; out.closed = !G.townOpen;
        S.step = 4; S.prog = 0; S.base = null; tick(); out.tourStep = kinds() === 'tour' && G.townOpen && !G.sideOpen;
        out.rooms = rooms.length >= 8;
        // two shops are not enough, three are; a shop twice counts once
        L.visit(rooms[0]); L.visit(rooms[0]); L.visit(rooms[1]); tick(); out.notYet = kinds() === 'tour';
        L.visit(rooms[2]); tick(); out.toured = kinds() === 'ride';
        // the notebook counts places and neighbours
        const k0 = L.known(); G.save.flags.tm1 = 1; out.known = L.knownShops() === 3 && L.known() === k0 + 1 && L.total() > 20;
        L.readNotebook();
        // the ride, then the arrival day has to be lived: it does not finish by itself
        const v = G.spawnVehicle('scooter', 0x2fb87a, G.humans.player.x + 2, G.humans.player.z, 0, 'parked'); G.boardVehicle(v); tick();
        G.removeVehicle(v); G.driving = null; G.onFoot = true;
        out.settle = kinds() === 'settle' && S.ch === 0;
        G.clock.day = 3; tick(5); out.waits = S.ch === 0 && kinds() === 'settle';
        L.visit(rooms[3]); L.visit(rooms[4]); tick(); out.sameDay = S.ch === 0;
        G.clock.day = 4; tick(); out.nextChapter = S.ch === 1 && kinds() === 'monologue';
        // a chapter's quiet stretch waits for the day AND for knowing people - but never forever
        S.ch = 7; S.step = S.chapter.steps.findIndex((q) => q.k === 'settle'); S.prog = 0; tick(); out.settle2 = kinds() === 'settle' && S.ch === 7;
        G.clock.day += 1; tick(); out.needMore = S.ch === 7 && L.known() < 26;
        G.clock.day += 4; tick(); out.cap = S.ch === 8;
        // the day's tip: first visit pays $25, once
        L.tip = null; G.clock.day = 12; L.update(0.1); out.tip = !!L.tip;
        const t = L.tip; G.save.flags.tipd = 0; G.cash = 100; L.visit(t); out.tipPaid = G.cash === 125; L.visit(t); out.tipOnce = G.cash === 125;
        out.marker = !L.markers().some((m) => m.x === t.door.x && m.z === t.door.z);
        // quiet morning scenes: Donna on even days, Mr. Park on odd ones, once a day
        S.ch = 4; S.step = 0; G.save.flags.ds = 0; G.clock.day = 20; G.clock.hour = 8; L.busy = 0;
        const dn = G.npcs.humanOf('donna'), pl = G.humans.player;
        if (dn) { pl.x = dn.x + 2; pl.z = dn.z; G.state = 'play'; G.stars = 0; L.proximity(); out.donna = D.active; }
        let n = 0; while (D.active && n++ < 8) D.advance(); G.state = 'play';
        L.busy = 0; L.proximity(); out.once = !D.active;
        G.clock.day = 21; const pk = G.npcs.humanOf('park');
        if (pk) { pl.x = pk.x + 2; pl.z = pk.z; L.proximity(); out.park = D.active; }
        n = 0; while (D.active && n++ < 8) D.advance(); G.state = 'play';
      } catch (e) { out.err = String(e.stack).slice(0, 500); }
      return out;
    });
    const J = JSON.stringify(r);
    ok(r.closed && r.tourStep && r.rooms, 'the town life opens at the shop tour, before the side jobs', J);
    ok(r.notYet && r.toured, 'the tour needs three different shops', J);
    ok(r.known, 'the notebook counts places and neighbours', J);
    ok(r.settle && r.waits && r.sameDay && r.nextChapter, 'the arrival day has to be lived (a day passes) before chapter two begins', J);
    ok(r.settle2 && r.needMore && r.cap, 'a quiet stretch waits for knowing the town, but never for ever', J);
    ok(r.tip && r.tipPaid && r.tipOnce && r.marker, "the day's tip pays $25 once", J);
    ok(r.donna === undefined || (r.donna && r.once), 'Donna has a quiet morning scene once a day', J);
    ok(r.park === undefined || r.park, 'Mr. Park has one on the other days', J);
    ok(!r.err, 'no exception', r.err);
    ok(errs.length === 0, 'no page errors', errs.join(' | '));
  } finally { await b.close(); srv.kill(); }
  console.log(fails ? `${fails} FAILED` : 'ALL PASS');
  process.exit(fails ? 1 : 0);
})();
