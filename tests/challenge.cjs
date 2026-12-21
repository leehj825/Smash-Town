// Lockpick, flashlight, weather, stunts, bosses, book, friends. node tests/challenge.cjs
const { spawn, execSync } = require('child_process');
const path = require('path');
let chromium;
try { ({ chromium } = require('playwright')); } catch { console.error('playwright is not installed'); process.exit(2); }
const PORT = Number(process.env.PORT) || 4198, root = path.resolve(__dirname, '..');
let fails = 0;
const ok = (c, n, x = '') => { console.log(`${c ? 'PASS' : 'FAIL'}  ${n}${x ? '  ' + x : ''}`); if (!c) fails++; };
(async () => {
  if (!process.env.NO_BUILD) execSync('npm run build', { cwd: root, stdio: 'ignore' });
  const srv = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { cwd: root, stdio: 'ignore' });
  await new Promise((r) => setTimeout(r, 2500));
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const errs = [];
  try {
    const ctx = await b.newContext({ viewport: { width: 568, height: 320 }, hasTouch: true, isMobile: true });
    await ctx.addInitScript(() => { localStorage.setItem('smashtown.settings.v1', JSON.stringify({ tutorialDone: true })); });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(`http://localhost:${PORT}/`);
    await p.waitForFunction(() => window.__smash);
    await p.evaluate(() => window.__smash.startGame());
    await p.waitForTimeout(800);
    const run = (fn, arg) => p.evaluate(fn, arg);

    // ---- lockpick and chests
    const lk = await run(() => {
      const G = window.__smash.game;
      G.state = 'play'; G.cash = 1000;
      if (!G.onFoot) G.enterExit();
      const L = G.locks, c = L.chests[0];
      G.humans.setPlayerActive(true, c.x + 1.2, c.z, 0);
      const noPick = L.option()?.label;
      const bought = L.buyPick();
      const have = L.picks;
      L.option().run();
      const started = L.active;
      const hit = () => { const j = L.job; j.pos = (j.lo + j.hi) / 2; j.grace = 0; L.press(); };
      hit(); hit(); hit();
      const opened = L.isOpen(c) && !L.active;
      // a miss snaps the pick
      const c2 = L.chests[1];
      G.humans.setPlayerActive(true, c2.x + 1.2, c2.z, 0);
      G.save.flags.pick = 2;
      L.option().run();
      const j = L.job; j.pos = j.lo > 0.5 ? 0.02 : 0.98; L.press();
      return { noPick, bought, have, started, opened, snapped: L.picks === 1 && !L.active, left: L.left, total: L.chests.length };
    });
    ok(/no lockpick/i.test(lk.noPick || ''), 'a chest without a pick says so', lk.noPick);
    ok(lk.bought && lk.have === 1 && lk.started, 'a pick is bought and the lock game starts');
    ok(lk.opened && lk.left === lk.total - 1, 'three hits open the chest', JSON.stringify(lk));
    ok(lk.snapped, 'a miss snaps the pick');

    // ---- flashlight
    const fl = await run(() => {
      const G = window.__smash.game, L = G.locks;
      G.cash = 500;
      const before = G.policeSight();
      L.toggleLight();
      const on = L.lightOn, owned = L.hasLight;
      for (let i = 0; i < 30; i++) G.update(0.02);
      const lit = G.policeSight();
      L.toggleLight();
      return { on, owned, dim: lit < before, off: !L.lightOn };
    });
    ok(fl.owned && fl.on, 'the flashlight is bought and comes on');
    ok(fl.dim, 'a lit torch makes the police see further');
    ok(fl.off, 'it switches off again');
    // L toggles it without the phone
    await p.keyboard.press('KeyL'); await p.waitForTimeout(150);
    const k1 = await run(() => window.__smash.game.locks.lightOn);
    await p.keyboard.press('KeyL'); await p.waitForTimeout(150);
    const k2 = await run(() => window.__smash.game.locks.lightOn);
    ok(k1 === true && k2 === false, 'L switches the flashlight on and off', JSON.stringify({ k1, k2 }));
    // the touch button: shown once owned, and tapping it toggles the light
    await p.waitForTimeout(150);
    const tb = await run(() => { const b = document.getElementById('btn-torch'); return { cls: document.body.classList.contains('has-torch'), disp: b ? getComputedStyle(b).display : 'none' }; });
    ok(tb.cls, 'the torch body class is set once owned', JSON.stringify(tb));
    await run(() => { document.getElementById('btn-torch').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); });
    await p.waitForTimeout(150);
    const t1 = await run(() => ({ on: window.__smash.game.locks.lightOn, cls: document.body.classList.contains('torch-on') }));
    ok(t1.on && t1.cls, 'tapping the touch torch button turns it on', JSON.stringify(t1));

    // ---- weather changes the road
    const wx = await run(() => {
      const G = window.__smash.game, out = {};
      for (const k of ['clear', 'rain', 'snow']) {
        G.weatherKind = k; G.maintainTraffic();
        out[k] = { cars: G.weatherTraffic().count, mul: G.delivery.weatherMul(), speed: G.weatherTraffic().speed, report: G.phone.forecast().length > 10 };
      }
      G.weatherKind = 'clear';
      // a breakdown is likelier in the rain
      G.weatherKind = 'rain'; let bd = 0;
      for (let i = 0; i < 120; i++) { G.incidents.end(null); G.incidents.start(); if (G.incidents.kind === 'breakdown') bd++; }
      G.incidents.end(null); G.weatherKind = 'clear';
      let bd2 = 0;
      for (let i = 0; i < 120; i++) { G.incidents.end(null); G.incidents.start(); if (G.incidents.kind === 'breakdown') bd2++; }
      G.incidents.end(null);
      out.bd = bd; out.bd2 = bd2;
      return out;
    });
    ok(wx.rain.cars < wx.clear.cars && wx.snow.speed < wx.rain.speed, 'rain thins the traffic and snow slows it', JSON.stringify(wx));
    ok(wx.rain.mul > 1 && wx.snow.mul > 1 && wx.clear.mul === 1, 'bad weather pays more');
    ok(wx.rain.report && wx.bd > wx.bd2, 'the phone has a weather report and rain brings more breakdowns', `${wx.bd} vs ${wx.bd2}`);

    // ---- stunt jumps
    const st = await run(() => {
      const G = window.__smash.game, S = G.stunts;
      G.cash = 0; G.save.flags.jumps = 0; G.save.flags.jumpBest = 0;
      S.landed(8);
      const small = S.jumps;
      S.landed(20);
      const first = G.cash;
      S.landed(25);
      const second = G.cash;   // inside the 20 s cooldown: counted, not paid
      for (let i = 0; i < 3; i++) S.landed(15);
      return { small, first, second, jumps: S.jumps, best: S.best, ramps: G.trophies.counts().ramps };
    });
    ok(st.small === 0, 'a short hop is not a stunt');
    ok(st.first > 0 && st.second === st.first, 'a stunt pays, and a second one right after is counted but not paid', JSON.stringify(st));
    ok(st.jumps === 5 && st.best === 25 && st.ramps === 1, 'five stunts keep the record and put a trophy on the shelf');

    // ---- boss gangs
    const bs = await run(() => {
      const G = window.__smash.game, out = {};
      G.state = 'play'; G.stars = 0;
      if (!G.onFoot) G.enterExit();
      const down = (z) => { for (const m of z.members) { m.hp = 0; m.ko = true; } G.bus.emit({ type: 'gangDown', x: z.x, z: z.z }); };
      for (const i of [0, 1]) {
        const z = G.gangs.zones[i];
        z.owner = 'gang'; z.members = [];
        G.humans.setPlayerActive(true, z.x + 40, z.z, 0);
        for (let k = 0; k < 5; k++) G.update(0.02);
        const crew = z.members.length;
        down(z);
        const boss = G.bosses.current;
        const stillGang = z.owner === 'gang';
        const name = boss && boss.name;
        for (let k = 0; k < 200; k++) G.update(0.02);   // the beaten crew leaves and frees its places
        const n0 = z.members.length;
        const b = z.members[z.members.length - 1];
        b.hp = b.maxHp * 0.4;
        for (let k = 0; k < 3; k++) G.update(0.02);
        const n1 = z.members.length, atk = b.atkScale, riot = b.riot;
        down(z);
        out[i] = { crew, hasBoss: !!boss, stillGang, name, bossHp: boss && boss.max, grew: n1 - n0, atk, riot, taken: z.owner === 'player', beaten: G.bosses.defeated(i) };
      }
      return out;
    });
    ok(bs[0].crew > 0 && bs[0].hasBoss && bs[0].stillGang, 'beating the crew brings out the boss instead of taking the block', JSON.stringify(bs[0]));
    ok(bs[0].atk < 0.3 && bs[0].taken && bs[0].beaten, 'Big Red enrages when hurt and the block is taken when he falls');
    ok(bs[1].hasBoss && bs[1].grew === 2 && bs[1].riot === false, 'Madam Violet loses her shield and calls two fighters', JSON.stringify(bs[1]));
    ok(bs[1].taken && bs[1].beaten, 'her block is taken once she falls');

    // ---- collection book
    const bk = await run(() => {
      const G = window.__smash.game, f = (G.save.flags ??= {});
      for (const k of Object.keys(f)) if (/^(fish\d|bk_|inc_|boss\d)/.test(k)) delete f[k];
      G.state = 'play'; G.cash = 0;
      const before = G.book.done;
      f.fish0 = 1; f.fish1 = 1; f.fish2 = 1; f.fish3 = 1;
      const c0 = G.cash;
      G.book.check();
      const paid = G.cash - c0;
      G.book.check();
      const again = G.cash - c0;
      f.inc_breakdown = 1;
      window.__smash.statsPanel.open();
      const html = document.querySelector('#stats').innerHTML;
      const listed = G.phone.services().some((s) => s.id === 'book');
      const page = G.book.entries().find((e) => e.id === 'help');
      window.__smash.statsPanel.close();
      return { before, paid, again, done: G.book.done, shown: /COLLECTION BOOK|도감/.test(html), listed, help: page.have };
    });
    ok(bk.paid > 0 && bk.again === bk.paid, 'a finished page pays once', JSON.stringify(bk));
    ok(bk.done === bk.before + 1 && bk.help === 1, 'the book counts finished pages and partial ones');
    ok(bk.shown && bk.listed, 'the book is in the stats panel and on the phone');

    // ---- gifts and favours
    const gf = await run(() => {
      const G = window.__smash.game, g = G.gifts, f = (G.save.flags ??= {});
      G.cash = 1000; G.state = 'play';
      f.gift_cake = 0; f.gift_flowers = 0; f.gift_toy = 0; delete f.fvr_donna; G.save.friends = {};
      const phone = G.phone.services().filter((s) => s.id.startsWith('gift-')).length;
      g.buy('cake'); g.buy('toy');
      const likes = g.likes('donna');
      const f0 = G.npcs.friendship('donna');
      g.give('donna');                       // she likes cake: +2
      const f1 = G.npcs.friendship('donna');
      g.give('donna');                       // only a toy left: +1
      const f2 = G.npcs.friendship('donna');
      const none = g.give('donna');
      const early = g.favour('donna');       // not best friends yet
      G.save.friends.donna = 8;
      const hp0 = (G.humans.player.hp = 5);
      const done = g.favour('donna');
      const healed = G.humans.player.hp > hp0;
      const again = g.favour('donna');       // ten minutes must pass
      return { phone, likes, d1: f1 - f0, d2: f2 - f1, none, early, done, healed, again, cakes: g.count('cake') };
    });
    ok(gf.phone === 3 && gf.cakes === 0, 'three gifts can be ordered on the phone and are used up');
    ok(gf.likes === 'cake' && gf.d1 === 2 && gf.d2 === 1 && !gf.none, 'a liked gift is worth two chats, another one chat, and none left gives nothing', JSON.stringify(gf));
    ok(!gf.early && gf.done && gf.healed && !gf.again, 'a best friend does a favour, once in a while', JSON.stringify(gf));

    ok(errs.length === 0, 'no page errors', errs.slice(0, 3).join(' | '));
  } finally { await b.close(); srv.kill(); }
  console.log(fails ? `${fails} FAILED` : 'ALL PASSED');
  process.exit(fails ? 1 : 0);
})();
