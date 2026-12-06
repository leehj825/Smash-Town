// The town changes for good: fires close shops for two days, the ending shapes business, you can host a party and own Main Street shops. node tests/townchange.cjs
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
      const S = window.__smash, G = S.game, out = {};
      try {
        await S.startGame(); for (let i = 0; i < 5; i++) G.update(0.05);
        G.state = 'play'; G.inside = null; G.onFoot = true; G.stars = 0; G.heat = 0; G.cash = 99999; G.clock.auto = false; G.clock.hour = 12;
        // a fire that burns out next to a street shop closes it for two days
        const room = G.interiors.rooms.find((q) => q.street && q.hours && q.door);
        out.shopOpen0 = !G.society.shopShut(room);
        const f = G.fires.ignite(room.door.x, room.door.z + 2); f.t = 0.05;
        G.update(0.1);
        out.shut = G.society.shopShut(room);
        G.society.newDay(1); out.stillShut = G.society.shopShut(room);
        G.society.newDay(2); out.reopened = !G.society.shopShut(room);
        // a fire put out in time costs nothing
        const room2 = G.interiors.rooms.find((q) => q.street && q.hours && q.door && q !== room);
        const f2 = G.fires.ignite(room2.door.x, room2.door.z + 2); G.fires.extinguish ? G.fires.extinguish(f2) : (f2.out = true);
        G.update(0.1); out.saved = !G.society.shopShut(room2);
        // the ending sets the town's mood: a fist-ruled town drifts down, a lawful one up
        G.save.ending = 'fist'; G.society.flags.pr_downtown = 100; for (let d = 10; d < 40; d++) G.society.newDay(d); const low = G.society.prosperity('downtown');
        G.save.ending = 'law'; G.society.flags.pr_downtown = 100; for (let d = 40; d < 70; d++) G.society.newDay(d); const high = G.society.prosperity('downtown');
        out.mood = [low, high]; out.ending = low < 0.97 && high > 1.03;
        // a party at the plaza
        const c0 = G.cash; const ph = G.phone; 
        out.party = G.society.hostParty() && !!G.society.crowd; out.partyTwice = G.society.hostParty() === false;
        // own a Main Street shop: it earns, a closed shop does not
        G.cash = 99999; G.clock.day += 5;
        const shop = G.interiors.rooms.find((q) => q.id === 'pizza');
        G.inside = shop; G.humans.setPlayerActive(true, shop.desk.x, shop.desk.z, 0);
        G.shops.deskAction(shop);
        out.owned = G.progress.owned.includes('pizza');
        for (let i = 0; i < 60; i++) G.progress.tick(1);
        out.earn = Math.floor(G.progress.pending.pizza);
        G.society.flags['cs' + G.interiors.rooms.indexOf(shop)] = 1;
        const before = G.progress.pending.pizza; for (let i = 0; i < 60; i++) G.progress.tick(1);
        out.shutEarns = G.progress.pending.pizza - before;
        G.society.flags['cs' + G.interiors.rooms.indexOf(shop)] = 0;
        const n = G.shops.deskAction(shop); out.collected = G.progress.pending.pizza < 5;
      } catch (e) { out.err = String(e.stack).slice(0, 400); }
      return out;
    });
    ok(r.shopOpen0 && r.shut, 'a shop whose fire burns out unchecked shuts', JSON.stringify(r));
    ok(r.stillShut && r.reopened, 'it stays shut a day and reopens on the second', JSON.stringify(r));
    ok(r.saved, 'a fire put out in time costs the shop nothing', JSON.stringify(r));
    ok(r.ending, 'the ending decides which way business drifts', JSON.stringify(r.mood));
    ok(r.party && r.partyTwice, 'you can host a plaza party, once a day', JSON.stringify(r));
    ok(r.owned && r.earn >= 47 && r.shutEarns === 0 && r.collected, 'a Main Street shop earns for you, but not while it is shut', JSON.stringify(r));
    ok(!r.err, 'no exception', r.err);
    ok(errs.length === 0, 'no page errors', errs.join(' | '));
  } finally { await b.close(); srv.kill(); }
  console.log(fails ? `${fails} FAILED` : 'ALL PASS');
  process.exit(fails ? 1 : 0);
})();
