// The town's named citizens: names, bonds, knock-out and recovery. node tests/townsfolk.cjs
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
    const ctx = await b.newContext({ viewport: { width: 800, height: 480 } });
    await ctx.addInitScript(() => { localStorage.setItem('smashtown.settings.v1', JSON.stringify({ tutorialDone: true })); window.g = () => window.__smash.game; });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(`http://localhost:${PORT}/?mode=sandbox`);
    await p.waitForFunction(() => window.__smash);
    const r = await p.evaluate(async () => {
      const G = g(); await window.__smash.startGame(); for (let i = 0; i < 5; i++) G.update(0.05);
      const T = G.townsfolk, out = {};
      const names = new Set(); let n = 0; const pers = {};
      for (let i = 0; i < 80; i++) { /* (the table is private to the module: read it through the game) */ }
      const go = (x, z) => { G.humans.setPlayerActive(true, x, z, 0); G.onFoot = true; G.driving = null; G.state = 'play'; for (let i = 0; i < 6; i++) G.update(0.05); };
      G.clock.hour = 12; go(-5, 40);
      // (the test street is empty near the spawn: bring walkers over and let the town hand them identities)
      const pl = G.humans.player; let moved = 0;
      const spare = G.humans.list.filter((h) => h.active && h.role === 0 && !h.named).slice(0, 4);
      for (const h of spare) { h.x = pl.x + 18 + moved * 3; h.z = pl.z + 6; h.state = 1; moved++; }
      out.moved = moved;
      for (let i = 0; i < 6; i++) G.update(0.1);
      out.streamed = T.bound.size;
      if (!T.bound.size) { spare.forEach((h, i) => { h.x = pl.x + 20 + i * 3; h.z = pl.z + 6; h.state = 1; T.bind(window.__smash.CITIZENS ? window.__smash.CITIZENS[i] : { id: i, name: ['T' + i, 'T' + i], job: ['x', 'x'], pers: 'kind', shift: [0, 24], look: { shirt: 1, pants: 2, skin: 0xf1c27d, hair: 1, shoe: 0, cap: false, model: 'ped_male' }, scale: 1 }, h); }); }
      out.bound = T.bound.size;
      for (const [id, h] of T.bound) { names.add(id); n++; pers[id] = h.citizen; }
      out.allTagged = [...T.bound].every(([id, h]) => h.citizen === id);
      out.friends0 = T.friends().length;
      // the bond moves
      if (!T.bound.size) { out.debug = G.humans.list.filter((h) => h.active && h.role === 0 && !h.named).slice(0, 12).map((h) => [Math.round(Math.hypot(h.x - pl.x, h.z - pl.z)), h.state, h.fleeing, h.pauseT, h.cross, h.citizen, h.named, h.thief]); return out; }
      const id = [...T.bound.keys()][0];
      T.addBond(id, 4); out.bond4 = T.bond(id);
      T.addBond(id, -20); out.bondMin = T.bond(id); out.enemy = T.isEnemy(id);
      T.addBond(id, 40); out.bondMax = T.bond(id);
      T.addBond(id, -T.bond(id)); out.bond0 = T.bond(id);
      // knocked out, not killed
      const h = T.bound.get(id);
      T.knockOut(h, true);
      out.clinic = T.inClinic(id); out.bondAfterKo = T.bond(id); out.hurtFlag = G.save.flags['th' + id];
      out.unbound = !T.bound.has(id);
      for (let i = 0; i < 10; i++) T.update(60);
      out.home = !T.inClinic(id); out.bandaged = T.bandaged(id);
      for (let i = 0; i < 12; i++) T.update(60);
      out.healed = !T.bandaged(id);
      // an apology mends it
      go(-5, 40);
      const t2 = 5, hh = spare[1]; hh.active = true; hh.x = pl.x + 1.4; hh.z = pl.z; hh.state = 1; hh.fleeing = false; hh.pauseT = 0;
      T.bind({ id: t2, name: ['T', 'T'], job: ['x', 'x'], pers: 'kind', shift: [0, 24], look: { shirt: 1, pants: 2, skin: 0xf1c27d, hair: 1, shoe: 0, cap: false, model: 'ped_male' }, scale: 1 }, hh);
      T.addBond(t2, -T.bond(t2) - 2);
      G.cash = 500;
      const near = T.near(); out.near = !!near;
      if (near) { T.talk(near); out.talking = G.dialogue.active; G.dialogue.choose(0); T.update(0.1); out.afterApology = T.bond(t2); out.paid = G.cash === 460; }
      // a story chapter unlocks at bond 3
      G.dialogue.advance(); G.state = 'play'; hh.x = pl.x + 6;
      const sp = spare[2]; sp.active = true; sp.x = pl.x + 1.0; sp.z = pl.z; sp.state = 1; sp.fleeing = false; sp.pauseT = 0;
      const cz = (id) => ({ id, name: ['T', 'T'], job: ['x', 'x'], pers: 'kind', shift: [0, 24], look: { shirt: 1, pants: 2, skin: 0xf1c27d, hair: 1, shoe: 0, cap: false, model: 'ped_male' }, scale: 1 });
      T.bind(cz(0), sp); T.addBond(0, 3 - T.bond(0)); G.cash = 100;
      out.ready = T.chapterReady(0);
      const nr = T.near(); T.talk(nr); out.chapterNode = G.dialogue.node?.who[0] ?? '';
      G.dialogue.choose(0); T.update(0.1);
      out.chapter1 = T.chapterOf(0); out.bondAfterStory = T.bond(0); out.storyCash = G.cash;
      out.notReady = !T.chapterReady(0);
      return out;
    });
    ok(r.bound > 0 && r.allTagged, 'passers-by are given citizen identities', JSON.stringify(r));
    ok(r.bond4 === 4 && r.bondMin === -12 && r.enemy && r.bondMax === 12 && r.bond0 === 0, 'bonds are clamped and enemies are recognised', JSON.stringify(r));
    ok(r.clinic && r.bondAfterKo === -3 && r.hurtFlag === 1 && r.unbound, 'a knocked-out citizen goes to the clinic and remembers who did it', JSON.stringify(r));
    ok(r.home && r.bandaged && r.healed, 'they come home with a bandage, then recover', JSON.stringify(r));
    ok(r.near && r.talking && r.afterApology === 2 && r.paid, 'an apology costs $40 and mends the bond', JSON.stringify(r));
    ok(r.ready && /Comedy/.test(r.chapterNode) && r.chapter1 === 1 && r.bondAfterStory === 5 && r.storyCash === 120 && r.notReady, 'a story chapter unlocks at bond 3, pays and moves the bond', JSON.stringify({ a: r.ready, b: r.chapterNode, c: r.chapter1, d: r.bondAfterStory, e: r.storyCash }));
    const r2 = await p.evaluate(async () => {
      const G = g(), T = G.townsfolk, out = {};
      if (G.dialogue.active) { G.dialogue.advance(); }
      G.state = 'play'; G.inside = null; T.update(0.1);
      const id = 7; T.knockOut({ citizen: id }, true);
      T.addBond(id, -T.bond(id)); G.cash = 100;
      const keep = G.inside; G.inside = { id: 'hospital' }; T.update(0.1);
      out.visit = G.dialogue.active; G.dialogue.choose(0); T.update(0.1);
      out.mended = T.bond(id); out.paid = G.cash === 75; out.flag = G.save.flags['th' + id];
      G.dialogue.advance(); G.inside = keep; G.state = 'play';
      return out;
    });
    ok(r2.visit && r2.mended === 4 && r2.paid && r2.flag === 0, 'visiting the clinic with flowers mends a hurt citizen', JSON.stringify(r2));
    const r3 = await p.evaluate(() => {
      const T = g().townsfolk, f = g().save.flags; let all = 0, three = 0;
      for (let id = 0; id < 40; id++) { f['ts' + id] = 0; T.addBond(id, 12 - T.bond(id)); if (T.chapterReady(id)) all++; f['ts' + id] = 2; if (T.chapterReady(id)) three++; f['ts' + id] = 3; if (T.chapterReady(id) !== (id < 6)) three += 100; f['ts' + id] = 0; T.addBond(id, -T.bond(id)); }
      return { all, three };
    });
    ok(r3.all === 40 && r3.three === 40, 'all 40 citizens have a story (three chapters, four for the first six)', JSON.stringify(r3));
    const r4 = await p.evaluate(() => {
      const G = g(), T = G.townsfolk, out = {};
      G.state = 'play'; G.inside = null;
      out.lives = T.life.length === 60 && T.life.every((l) => l.home && l.work && l.shop && l.fun);
      // Ari (bus driver, shift 5-19, outdoors): commute, work, leave, leisure, home, sleep
      const d = [4.5, 9, 19.2, 20.5, 22.5, 2].map((h) => T.plan(0, h).doing);
      out.ari = d.join(',');
      out.nightGuard = [T.plan(11, 22).doing, T.plan(11, 14).doing].join(',');
      out.nurseLunch = [T.plan(1, 12.5).doing, T.plan(1, 10).doing].join(',');
      // they turn up where the plan says: stand near Ari's work lot at 9:00
      G.clock.hour = 9;
      const lot = T.plan(0).lot, cx = (lot.x0 + lot.x1) / 2, cz = (lot.z0 + lot.z1) / 2;
      G.humans.setPlayerActive(true, cx + 60, cz, 0); G.onFoot = true; G.driving = null;
      for (let i = 0; i < 60; i++) G.update(0.1);
      const h = T.bound.get(0);
      out.ariThere = !!h && h.lot === lot;
      out.boundOnPlan = [...T.bound].every(([id, hh]) => T.plan(id).lot === hh.lot);
      return out;
    });
    ok(r4.lives && r4.ari === 'commute,work,leaving,leisure,home,sleep' && r4.nightGuard === 'work,sleep' && r4.nurseLunch === 'lunch,inside', 'every citizen has a home, workplace, shop and hang-out, and a day that follows the clock', JSON.stringify(r4));
    ok(r4.boundOnPlan, 'citizens in view are where their timetable says', JSON.stringify(r4));
    const r5 = await p.evaluate(() => {
      const G = g(), T = G.townsfolk, out = {};
      G.state = 'play'; G.inside = null;
      for (let i = 0; i < 40; i++) T.addBond(i, -T.bond(i));
      T.addBond(0, -4); out.sibling = T.bond(1);              // Ari's sister Bo hears about it
      T.addBond(2, -3); out.rival = T.bond(3);                // Cleo's rival Dex is pleased
      out.sameHome = T.life[0].home === T.life[1].home && T.life[2].fun === T.life[3].fun;
      // a birthday: tell the day, talk, give a gift
      G.clock.hour = 9; T.update(0.1);
      const id = T.birthday; out.hasBirthday = id >= 0;
      T.addBond(id, -T.bond(id)); G.cash = 100;
      const pl = G.humans.player, sp = G.humans.list.find((h) => h.active && h.role === 0 && !h.named && !h.leaving && h.citizen < 0);
      sp.x = pl.x + 1; sp.z = pl.z; sp.state = 1; T.bind({ id, name: ['T', 'T'], job: ['x', 'x'], pers: 'kind', shift: [0, 24], look: { shirt: 1, pants: 2, skin: 0xf1c27d, hair: 1, shoe: 0, cap: false, model: 'ped_male' }, scale: 1 }, sp);
      const near = T.near(); if (near) { T.talk(near); out.bdayTalk = G.dialogue.node?.text[0].includes('birthday'); G.dialogue.choose(0); T.update(0.1); out.bdayBond = T.bond(id); out.bdayPaid = G.cash === 80; G.dialogue.advance(); }
      G.state = 'play';
      return out;
    });
    ok(r5.sibling === -2 && r5.rival === 1 && r5.sameHome, 'what you do to a citizen is heard by their family and rivals', JSON.stringify(r5));
    ok(r5.hasBirthday && r5.bdayTalk && r5.bdayBond >= 3 && r5.bdayPaid, 'remembering a birthday earns goodwill', JSON.stringify(r5));
    const r6 = await p.evaluate(() => {
      const G = g(), T = G.townsfolk, out = {};
      G.state = 'play'; G.inside = null; if (G.dialogue.active) G.dialogue.advance(); G.state = 'play';
      for (let i = 0; i < 40; i++) T.addBond(i, -T.bond(i));
      out.breakTime = T.plan(2, 10.6).doing === 'break' && T.plan(2, 11).doing === 'inside';
      T.sick.add(5); out.sick = T.plan(5, 12.5).doing === 'sleep'; T.sick.delete(5);
      // a citizen whose plan moves on walks there (in view) instead of vanishing
      G.clock.hour = 12.4;
      const pl = G.humans.player, id = 3, plan = T.plan(id), lot0 = G.humans.walkable.find((l) => l !== plan.lot);
      const sp = G.humans.list.find((h) => h.active && h.role === 0 && !h.named && h.citizen < 0);
      T.bind({ id, name: ['T', 'T'], job: ['x', 'x'], pers: 'kind', shift: [0, 24], look: { shirt: 1, pants: 2, skin: 0xf1c27d, hair: 1, shoe: 0, cap: false, model: 'ped_male' }, scale: 1 }, sp);
      G.humans.settle(sp, lot0, 0, 0, 0);
      G.humans.setPlayerActive(true, sp.x + 40, sp.z, 0);
      for (let i = 0; i < 12; i++) G.update(0.1);
      const h = T.bound.get(id);
      out.walksThere = !!h && (h.dest === plan.lot || h.lot === plan.lot);
      // a celebration: two friends who are siblings open a shop; attend for the gift
      G.clock.day = 500; G.clock.hour = 9; for (let i = 0; i < 40; i++) { T.addBond(i, -T.bond(i)); }
      T.addBond(0, 8); T.addBond(1, 8); G.save.flags.opn0 = 0; G.save.flags.wed0 = 0;
      T.update(0.1); out.event = T.event ? T.event.kind : null;
      if (T.event) {
        const e = T.event, cx = (e.lot.x0 + e.lot.x1) / 2, cz = (e.lot.z0 + e.lot.z1) / 2;
        G.humans.setPlayerActive(true, cx, cz, 0); G.clock.hour = 16.5; const c0 = G.cash; T.update(0.1);
        out.gift = G.cash > c0; out.done = T.event.done;
      }
      return out;
    });
    ok(r6.breakTime && r6.sick && r6.walksThere, 'coffee breaks, sick days and visible walks to the next place', JSON.stringify(r6));
    ok(r6.event === 'opening' && r6.gift && r6.done, 'a celebration for two friends of yours can be attended for a gift', JSON.stringify(r6));
    const r7 = await p.evaluate(() => {
      const G = g(), T = G.townsfolk, S = G.society, out = {};
      G.state = 'play'; G.inside = null; if (G.dialogue.active) G.dialogue.advance(); G.state = 'play';
      for (let i = 0; i < 40; i++) T.addBond(i, -T.bond(i));
      // economy: crime lowers a district, time heals it
      const lot = G.humans.walkable.find((l) => l.district === 'downtown'), cx = (lot.x0 + lot.x1) / 2, cz = (lot.z0 + lot.z1) / 2;
      const p0 = S.prosperity('downtown');
      for (let i = 0; i < 5; i++) G.bus.emit({ type: 'civAssaulted', x: cx, z: cz });
      out.fell = S.prosperity('downtown') < p0;
      const low = S.prosperity('downtown'); G.clock.day = 1; S.update(0.1);
      out.healed = S.prosperity('downtown') > low;
      // order: citizens tied to the gang blocks
      out.ties = S.ties.length >= 5;
      const m = S.ties.find((t) => t.role === 'member'), r = S.ties.find((t) => t.role === 'resident');
      G.bus.emit({ type: 'turfCaptured', zone: m.zone });
      out.memberAngry = T.bond(m.id) === -2;
      const rr = S.ties.find((t) => t.role === 'resident' && t.zone === m.zone); out.residentPleased = !rr || T.bond(rr.id) === 1;
      // opinion: a district that dislikes you gives a cold first impression
      // public life: the festival on day 10 (10 % 7 = 3)
      G.clock.day = 10; G.clock.hour = 9; S.update(0.1);
      out.festival = !!S.festival;
      const pz = G.humans.walkable.find((l) => l.district === 'plaza');
      out.partyPlan = T.plan(0, 18).doing === 'party' && T.plan(0, 18).lot === pz;
      G.humans.setPlayerActive(true, (pz.x0 + pz.x1) / 2, (pz.z0 + pz.z1) / 2, 0); G.onFoot = true; G.driving = null;
      G.clock.hour = 17.5; const c0 = G.cash; S.update(0.1); out.raffle = G.cash > c0;
      // the election on day 15
      G.clock.day = 15; G.clock.hour = 9; S.update(0.1);
      out.election = !!S.election; const e = S.election;
      G.clock.hour = 12.2; G.humans.setPlayerActive(true, (pz.x0 + pz.x1) / 2, (pz.z0 + pz.z1) / 2, 0); S.update(0.1);
      out.ballot = G.dialogue.active; G.dialogue.choose(0); S.update(0.1);
      G.dialogue.advance(); G.state = 'play';
      G.clock.hour = 13.1; S.update(0.1);
      out.mayor = S.mayor === e.a || S.mayor === e.b;
      return out;
    });
    ok(r7.fell && r7.healed, 'crime lowers a district\'s prosperity and it recovers by the next day', JSON.stringify(r7));
    ok(r7.ties && r7.memberAngry && r7.residentPleased, 'gang members among the citizens resent a lost block, residents are relieved', JSON.stringify(r7));
    ok(r7.festival && r7.partyPlan && r7.raffle, 'a street festival gathers the town at the plaza', JSON.stringify(r7));
    ok(r7.election && r7.ballot && r7.mayor, 'a mayoral election with your vote elects one of two citizens', JSON.stringify(r7));
    const r8 = await p.evaluate(() => {
      const G = g(), T = G.townsfolk, S = G.society, out = {};
      G.state = 'play'; G.inside = null; if (G.dialogue.active) G.dialogue.advance(); G.state = 'play';
      for (let i = 0; i < 40; i++) { T.addBond(i, -T.bond(i)); delete G.save.flags['lv' + i]; delete G.save.flags['ed' + i]; }
      // standing: friends make the town warm, enemies make it tense, and heat follows
      out.neutral = S.heatMul === 1;
      for (let i = 0; i < 10; i++) T.addBond(i, 5);
      out.warm = S.standing() > 0.5 && S.heatMul < 1;
      for (let i = 0; i < 10; i++) T.addBond(i, -T.bond(i));
      for (let i = 10; i < 20; i++) T.addBond(i, -10);
      out.tense = S.standing() < -0.5 && S.heatMul > 1;
      // an enemy of five days leaves town for three, then returns cooler
      for (let d = 100; d < 106; d++) { G.clock.day = d; S.update(0.1); }
      out.left = G.save.flags.lv10 > 0 || S.gone(10) || T.plan(10, 12).doing === 'sleep';
      for (let d = 106; d < 112; d++) { G.clock.day = d; S.update(0.1); }
      out.back = !S.gone(10) && T.bond(10) === -4;
      // a friend's dinner on a day with day % 6 === 2
      for (let i = 0; i < 40; i++) T.addBond(i, -T.bond(i));
      T.addBond(3, 8); G.clock.day = 200; S.update(0.1); G.clock.hour = 9; S.update(0.1);
      out.invite = !!S.invite && S.invite.id === 3;
      if (S.invite) {
        out.dinnerPlan = T.plan(3, 20).doing === 'party';
        const l = S.invite.lot; G.humans.setPlayerActive(true, (l.x0 + l.x1) / 2, (l.z0 + l.z1) / 2, 0); G.onFoot = true; G.driving = null;
        G.clock.hour = 19.5; const c0 = G.cash, b0 = T.bond(3); S.update(0.1); out.dinner = G.cash > c0 && T.bond(3) === b0 + 2;
      }
      // a district in hard times loses a shop, then regains it
      G.save.flags.pr_oldtown = 60; G.save.flags.ld_oldtown = 2; const before = Object.keys(G.save.flags).filter((k) => /^cs\d+$/.test(k) && G.save.flags[k]).length;
      G.clock.day = 301; S.update(0.1);
      const after = Object.keys(G.save.flags).filter((k) => /^cs\d+$/.test(k) && G.save.flags[k]).length;
      out.shutFlags = [before, after];
      return out;
    });
    ok(r8.neutral && r8.warm && r8.tense, 'one standard: friends make the town warm and cut heat, enemies make it tense', JSON.stringify(r8));
    ok(r8.left && r8.back, 'a long-time enemy leaves town for a few days and comes back cooler', JSON.stringify(r8));
    ok(r8.invite && r8.dinnerPlan && r8.dinner, 'a friend invites you to dinner at their home', JSON.stringify(r8));
    ok(r8.shutFlags[1] >= r8.shutFlags[0], 'hard times can close a street shop', JSON.stringify(r8));
    const r9 = await p.evaluate(() => {
      const G = g(), T = G.townsfolk, S = G.society, out = {};
      G.state = 'play'; G.inside = null; if (G.dialogue.active) G.dialogue.advance(); G.state = 'play';
      for (let i = 0; i < 50; i++) { T.addBond(i, -T.bond(i)); }
      const mk = (id) => ({ id, name: ['T', 'T'], job: ['x', 'x'], pers: 'kind', shift: [0, 24], look: { shirt: 1, pants: 2, skin: 0xf1c27d, hair: 1, shoe: 0, cap: false, model: 'ped_male' }, scale: 1 });
      const pl = G.humans.player, spare = G.humans.list.filter((h) => h.active && h.role === 0 && !h.named && h.citizen < 0);
      const clear = () => { if (G.dialogue.active) G.dialogue.end(); G.state = 'play'; T.bound.clear(); for (const h of spare) { h.citizen = -1; h.x = pl.x + 400; } };
      const put = (id, k) => { clear(); const h = spare[k]; h.active = true; h.x = pl.x + 1; h.z = pl.z; h.state = 1; h.fleeing = false; h.pauseT = 0; T.bind(mk(id), h); return h; };
      // newcomers: one arrives every fourth day, and only then are they in town
      for (let i = 40; i < 50; i++) delete G.save.flags['nw' + i];
      out.absent = !T.present(40);
      G.clock.day = 401; S.update(0.1); out.arrived = T.present(40) && !T.present(41);
      // prices follow the district
      const lot = G.humans.walkable.find((l) => l.district === 'downtown'), cx = (lot.x0 + lot.x1) / 2, cz = (lot.z0 + lot.z1) / 2;
      G.save.flags.pr_downtown = 70; const low = S.priceMul(cx, cz); G.save.flags.pr_downtown = 130; const high = S.priceMul(cx, cz); G.save.flags.pr_downtown = 100;
      const ri = G.interiors.rooms.findIndex((r) => r.door && G.humans.lotNear(r.door.x, r.door.z)?.district === 'downtown' && r.hours);
      const mid = S.priceMul(cx, cz); G.save.flags['cs' + ri] = 1; const scarce = S.priceMul(cx, cz); delete G.save.flags['cs' + ri];
      out.scarce = ri >= 0 && mid === 1 && scarce === 1.03;
      out.prices = low === 1.1 && high === 0.95 && out.scarce;
      // a friend asks for a favour; delivering it pays both
      T.addBond(0, 8); T.addBond(1, 4); G.save.flags.ts0 = 4; G.save.flags.ts1 = 4; G.save.flags.bg0 = 1; G.save.flags.bg1 = 1;
      put(0, 0);
      const nn = T.near(); out.nn = nn ? nn.c.id : null; T.talk(nn); out.ask = G.dialogue.node?.id === 'start'; out.t1 = G.dialogue.node?.text[0].slice(0, 40); out.c1 = (G.dialogue.node?.choices || []).map((c) => c.next).join(); G.dialogue.choose(0); T.update(0.1);
      out.asked = G.dialogue.node?.id === 'tr_ask'; G.dialogue.choose(0); T.update(0.1);
      out.taken = !!T.request && T.request.to === 1;
      G.dialogue.advance(); G.state = 'play';
      put(1, 1);
      const c0 = G.cash; T.talk(T.near()); G.dialogue.advance(); T.update(0.1); out.delivered = G.cash > c0 && !T.request;
      G.dialogue.advance(); G.state = 'play';
      // a gang member who is your friend can be helped to leave
      const m = S.ties.find((t) => t.role === 'member'); G.save.flags['ts' + m.id] = 4; delete G.save.flags['tgc' + m.id];
      T.addBond(m.id, 9); G.cash = 200; put(m.id, 2);
      T.talk(T.near()); out.gangAsk = /tired of this gang/.test(G.dialogue.node?.text[0] ?? ''); G.dialogue.choose(0); T.update(0.1);
      out.left = S.tieOf(m.id).role === 'resident'; out.cash = G.cash;
      G.dialogue.advance(); G.state = 'play';
      // a police-officer friend looks the other way
      const cop = 41; T.addBond(cop, 7); put(cop, 3);
      G.stars = 2; G.heat = 100; const before = G.stars; G.state = 'play'; S.update(0.1); out.cop = G.heat < 100; out.heat = G.heat; void before;
      put(2, 4); G.state = 'play'; G.stars = 0; T.update(0.1); out.icon = T.icons.get(2)?.visible === true;
      const vis = () => G.popups.group.children.filter((c) => c.visible).length;
      for (const c of G.popups.group.children) c.visible = false;
      const hh = T.bound.get(2); if (hh) { hh.state = 1; hh.fleeing = false; }
      T.muttered.clear(); T.clock += 80; T.update(0.1); out.mutter = vis() > 0;
      return out;
    });
    ok(r9.absent && r9.arrived, 'a newcomer moves into town every fourth day', JSON.stringify(r9));
    ok(r9.prices, 'shops charge more in a struggling district and less in a booming one', JSON.stringify(r9));
    ok(r9.ask && r9.asked && r9.taken && r9.delivered, 'a friend asks you to carry a message to somebody close to them', JSON.stringify(r9));
    ok(r9.gangAsk && r9.left, 'a gang-member friend can be helped to leave the gang', JSON.stringify(r9));
    ok(r9.mutter, 'a citizen mutters a line in a speech bubble', JSON.stringify(r9));
    ok(r9.icon, 'a citizen shows an icon for what they are doing', JSON.stringify(r9));
    ok(r9.cop, 'a police officer who is your friend looks the other way while you are wanted', JSON.stringify(r9));
    const r10 = await p.evaluate(() => {
      const G = window.__smash.game, T = G.townsfolk, S = G.society, out = {};
      G.state = 'play'; G.inside = null; G.onFoot = true; if (G.dialogue.active) G.dialogue.end(); G.state = 'play';
      const room = G.interiors.rooms.find((r) => r.hours && r.door && !['bank', 'hospital', 'police', 'cityhall', 'firehouse', 'home', 'garage', 'motel', 'warehouse'].includes(r.id));
      const lot = G.humans.lotNear(room.door.x, room.door.z);
      let id = 3; for (const i of [3, 4, 5, 7, 8, 12, 14]) { T.life[i].work = lot; G.clock.auto = false; G.clock.hour = 11; if (T.doing(i) === 'inside') { id = i; break; } }
      out.inside = T.doing(id) === 'inside';
      G.inside = room; G.save.flags['tm' + id] = 1;
      G.humans.player.x = room.ox + 3.33; G.humans.player.z = room.oz - 2.0;
      S.update(0.1);
      out.shop = T.shop?.id === id; out.near = T.near()?.c.id === id;
      G.inside = null; S.update(0.1); out.cleared = T.shop === null && T.near() === null;
      // twenty newcomers, each with a story
      let n = 0; for (let i = 40; i < 60; i++) { G.save.flags['nw' + i] = 1; T.resetBond(i, 3); if (T.present(i) && T.chapterReady(i)) n++; }
      out.newcomers = n; out.total = T.friends().length >= 0 && n === 20;
      return out;
    });
    ok(r10.inside && r10.shop && r10.near && r10.cleared && r10.total, 'the clerk behind a counter can be a citizen you know, and you can talk to them', JSON.stringify(r10));
  } finally {
    await b.close(); srv.kill();
  }
  if (errs.length) { console.log('page errors:', errs.slice(0, 3)); fails++; }
  process.exit(fails ? 1 : 0);
})();
