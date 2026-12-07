// Late-game extras: the casino safe, tighter security after an ending, smuggling, the detective, memorials, the photo album, grilled fish. node tests/extras.cjs
const { spawn, execSync } = require('child_process');
const path = require('path');
let chromium;
try { ({ chromium } = require('playwright')); } catch { console.error('playwright is not installed'); process.exit(2); }
const PORT = Number(process.env.PORT) || 4189, root = path.resolve(__dirname, '..');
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
      const S = window.__smash, G = S.game, L = G.townlife, TH = G.truckHeist, D = G.dialogue, out = {};
      try {
        await S.startGame(); for (let i = 0; i < 5; i++) G.update(0.05);
        G.state = 'play'; G.inside = null; G.onFoot = true; G.stars = 0; G.heat = 0; G.cash = 20000; G.clock.auto = false; G.clock.hour = 23;
        const pl = G.humans.player;
        const step = (n, dt = 0.1) => { for (let i = 0; i < n; i++) { if (G.state !== 'dialog') G.state = 'play'; G.update(dt); } };
        const talk = () => { let n = 0; while (D.active && n++ < 8) D.advance(); G.state = 'play'; };
        // the casino safe: ten seconds at the arcade's back room, big money, one more star than a jewel store
        let pick = null; S.planHeist(G, (j) => { pick = j; });
        D.choose(1); D.choose(1); D.choose(1); D.advance();    // something else > something bigger > casino safe > (prep question)
        out.planQ = D.active; D.choose(1); D.advance(); G.state = 'play';
        out.pick = pick && pick.kind === 'casino' && pick.prep === false;
        const c0 = G.cash;
        out.start = TH.start(false, 'casino', false) && TH.kind === 'casino' && TH.phase === 'hunt';
        out.paid = c0 - G.cash === 1500;
        const room = TH.jewelRoom; out.arcade = room && room.id === 'casino';
        for (let h = 0; h < 24; h++) if (!G.interiors.isOpen(room, h)) { G.clock.hour = h; break; }
        G.humans.setPlayerActive(true, room.door.x, room.door.z, 0);
        step(60); out.notYet = TH.phase === 'hunt';              // six seconds are not enough
        step(60); out.hit = TH.phase === 'escape' && TH.hot >= 3500;
        out.stars = G.stars;
        TH.end('x', true); G.stars = 0; G.heat = 0;
        // after an ending security is tighter: one more star, 40% more money
        G.save.ending = 'law'; G.cash = 20000;
        G.humans.setPlayerActive(true, room.door.x + 300, room.door.z + 300, 0);
        TH.start(false, 'casino', false); const room2 = TH.jewelRoom;
        for (let h = 0; h < 24; h++) if (!G.interiors.isOpen(room2, h)) { G.clock.hour = h; break; }
        G.humans.setPlayerActive(true, room2.door.x, room2.door.z, 0); step(130);
        out.hard = TH.phase === 'escape' && G.stars === out.stars + 1 && TH.hot >= 4900;
        TH.end('x', true); G.stars = 0; G.heat = 0; G.save.ending = undefined;
        // the detective turns up after a string of jobs; $800 makes him forget
        G.save.flags.inv = 0; for (let i = 0; i < 3; i++) G.bus.emit({ type: 'truckRobbed', x: 0, z: 0 });
        out.inv = L.suspicion === 3; L.busy = 0; G.sideOpen = true; G.stars = 0;
        L.proximity(); out.detective = D.active;
        const cd = G.cash; D.choose(0); talk(); out.bribed = L.suspicion === 0 && cd - G.cash === 800;
        // suspicion fades on its own
        G.save.flags.inv = 2; L.newDay(30); out.fades = L.suspicion === 1;
        // a memorial at the plaza (day 28: 28 % 11 = 6)
        G.clock.day = 28; L.day = 28; L.feud = null; L.newDay(28); G.clock.hour = 16; L.busy = 0;
        out.memorial = !!L.match && L.match.kind === 'funeral';
        if (out.memorial) { pl.x = (L.match.lot.x0 + L.match.lot.x1) / 2; pl.z = (L.match.lot.z0 + L.match.lot.z1) / 2; G.stars = 0; L.proximity(); out.respects = L.match.cheered; }
        // the photo album: a picture with someone in the frame counts
        G.stars = 0; const cam = S.camera;
        const bound = [...G.townsfolk.bound.entries()][0];
        let fresh = 0;
        if (bound) { const h = bound[1]; cam.position.set(h.x, 2, h.z + 6); cam.lookAt(h.x, 1.2, h.z); cam.updateMatrixWorld(true); fresh = L.photo(cam); }
        out.photo = fresh >= 1 && L.photos() >= 1;
        const again = bound ? L.photo(cam) : 0; out.photoOnce = again === 0;
        // a bigger album pays out
        for (let i = 0; i < 5; i++) G.save.flags['ph_x' + i] = 1; G.save.flags.phr = 0; const c5 = G.cash; if (bound) L.photo(cam); out.albumPay = G.cash > c5;
        // grilled fish heals
        G.save.flags.fishKept = 1; pl.hp = 10; out.grill = L.grill() && pl.hp > 10 && G.save.flags.fishKept === 0; out.grillNone = L.grill() === false;
        // smuggling: buy at a post, sell elsewhere, and a raid can take it all (the post is stubbed: no region is needed)
        const post = { id: 'post-a', sells: 'spice', x: pl.x, z: pl.z };
        Object.defineProperty(G.trade, 'posts', { get: () => [post] }); G.trade.near = () => ({ i: 0, x: pl.x, z: pl.z });
        G.save.flags.gd_contraband = 0; G.cash = 5000; const cb = G.cash;
        out.buy = G.trade.smuggle() && G.trade.carried('contraband') === 1 && G.cash < cb;
        S.setRandomSource(() => 0.5); const cs = G.cash; G.trade.act({ i: 0, x: pl.x, z: pl.z });
        out.sold = G.cash > cs + 150 && G.trade.carried('contraband') === 0;
        G.trade.smuggle(); S.setRandomSource(() => 0.05); G.stars = 0; const cr = G.cash; G.trade.act({ i: 0, x: pl.x, z: pl.z });
        out.raid = G.trade.carried('contraband') === 0 && G.stars >= 2 && G.cash === cr;
        S.setRandomSource(null);
        // the casino is a building of its own, open at night, with roulette
        const cas = G.interiors.rooms.find((q) => q.id === 'casino');
        out.casinoRoom = !!cas && cas.door.x < 1e5 && !!cas.hours && cas.desk === undefined;
        G.cash = 1000; S.setRandomSource(() => 0.1); G.shops.action(cas); out.roulette = G.cash > 1000;
        G.cash = 1000; S.setRandomSource(() => 0.9); G.shops.action(cas); out.houseWins = G.cash < 1000; S.setRandomSource(null);
        // after an ending the town posts a daily contract; doing it the stated way pays a bonus
        G.save.ending = undefined; out.noContract = L.contract(24) === null; G.save.ending = 'law';
        G.clock.day = 24; const ct = L.contract(24); out.contract = !!ct && ct.kind === 'jewel' && ct.cond === 'quiet';
        G.cash = 1000; G.bus.emit({ type: 'cleanGetaway', quiet: true, kind: 'truck', secs: 10, crew: false }); out.wrongKind = G.cash === 1000;
        G.bus.emit({ type: 'cleanGetaway', quiet: false, kind: 'jewel', secs: 10, crew: false }); out.loudNo = G.cash === 1000;
        G.bus.emit({ type: 'cleanGetaway', quiet: true, kind: 'jewel', secs: 10, crew: false }); out.paidBonus = G.cash === 1000 + ct.bonus && G.save.flags.ctd === 24;
        const cb2 = G.cash; G.bus.emit({ type: 'cleanGetaway', quiet: true, kind: 'jewel', secs: 10, crew: false }); out.onceADay = G.cash === cb2;
        G.save.ending = undefined;
        // a citizen moves house, and it is remembered
        const T = G.townsfolk, before = T.life.map((x) => x.home);
        L.moveHouse(5); const mv = T.life.findIndex((x, i) => x.home !== before[i]);
        out.moved = mv >= 0 && G.save.flags['hm' + mv] > 0 && /moved to/.test(L.board[0].en);
        if (mv >= 0) { const nh = T.life[mv].home; T.life[mv].home = before[mv]; L.applyMoves(); out.movedKept = T.life[mv].home === nh; }
        // the kept fish can be sold as well
        G.save.flags.fishKept = 3; const cf = G.cash; out.sell = L.sellFish() && G.cash > cf && G.save.flags.fishKept === 0;
      } catch (e) { out.err = String(e.stack).slice(0, 500); }
      return out;
    });
    const J = JSON.stringify(r);
    ok(r.planQ && r.pick && r.start && r.paid && r.arcade, 'the planning table offers the casino safe at the casino for $1,500', J);
    ok(r.notYet && r.hit && r.stars >= 3, 'the safe takes ten seconds, pays $3,500+ and trips a heavy alarm', J);
    ok(r.hard, 'after an ending the same job has one more star and pays 40% more', J);
    ok(r.inv && r.detective && r.bribed && r.fades, 'a trail of jobs brings a detective; a bribe clears it, and quiet days fade it', J);
    ok(r.memorial && r.respects, 'a memorial at the plaza warms your name', J);
    ok(r.photo && r.photoOnce && r.albumPay, 'photos of people, places and vehicles fill an album that pays out', J);
    ok(r.grill && r.grillNone, 'a kept fish can be grilled for health', J);
    ok(r.buy && r.sold && r.raid, 'smuggled goods are bought at a post, pay well elsewhere, and a raid can seize them', J);
    ok(r.casinoRoom && r.roulette && r.houseWins, 'the casino is a building of its own, with roulette', J);
    ok(r.noContract && r.contract && r.wrongKind && r.loudNo && r.paidBonus && r.onceADay, 'after an ending the town posts a daily contract that pays a bonus when done as stated', J);
    ok(r.moved && r.movedKept, 'a citizen moves house and the new home is remembered', J);
    ok(r.sell, 'kept fish can be sold to the pier cook', J);
    ok(!r.err, 'no exception', r.err);
    ok(errs.length === 0, 'no page errors', errs.join(' | '));
  } finally { await b.close(); srv.kill(); }
  console.log(fails ? `${fails} FAILED` : 'ALL PASS');
  process.exit(fails ? 1 : 0);
})();
