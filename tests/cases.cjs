// Night cases: three kinds, clues by day or night, catching and reporting. node tests/cases.cjs
const { spawn, execSync } = require('child_process');
const path = require('path');
let chromium;
try { ({ chromium } = require('playwright')); } catch { console.error('playwright is not installed'); process.exit(2); }
const PORT = Number(process.env.PORT) || 4199, root = path.resolve(__dirname, '..');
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

    // ---- a case is set up at night and the clues are found in broad daylight
    const a = await run(() => {
      const G = window.__smash.game;
      if (!G.onFoot) G.enterExit();
      G.state = 'play'; G.cash = 1000; G.stars = 0;
      G.humans.setPlayerActive(true, G.humans.player.x, G.humans.player.z, 0);
      G.clock.hour = 23;
      const started = G.cases.start('smuggle');
      const markers = G.cases.markers().length;
      G.clock.hour = 13;   // by day
      const out = [];
      for (const k of G.cases.clues) {
        G.humans.setPlayerActive(true, k.x, k.z + 1, 0);
        G.update(0.02);
        const opt = G.cases.options().map((c) => c.label);
        out.push(opt.length);
        for (let r = 0; r < 3 && !G.cases.options().length; r++) { G.humans.setPlayerActive(true, k.x, k.z + 1, 0); G.update(0.02); }
        const o0 = G.cases.options()[0]; if (o0) o0.run(); else out.push(0);
      }
      return { started, markers, out, stage: G.cases.stage, culprits: G.cases.culprits.length, armed: G.cases.culprits.some((h) => h.weapon === 1) };
    });
    ok(a.started && a.markers >= 1, 'a smuggling case starts with a mark on the map', JSON.stringify(a));
    ok(a.out.every((n) => n >= 1), 'each clue can be examined with F by day');
    ok(a.stage === 'culprit' && a.culprits >= 1 && a.armed, 'three clues bring out the smugglers, some armed');

    // ---- catching them pays
    const c = await run(() => {
      const G = window.__smash.game, c0 = G.cash;
      for (let r = 0; r < 6 && G.cases.active; r++) { for (const h of G.cases.culprits) { h.hp = 0; h.state = 8; } G.update(0.02); }
      return { paid: G.cash - c0, open: G.cases.active, n: G.save.flags.case_n, flag: G.save.flags.case_smuggle };
    });
    ok(c.paid > 0 && !c.open && c.n === 1 && c.flag === 1, 'beating the smugglers solves the case and pays', JSON.stringify(c));

    // ---- arson: reporting is safe and pays; not while wanted
    const d = await run(() => {
      const G = window.__smash.game, c0 = G.cash;
      G.cases.start('arson');
      for (const k of [...G.cases.clues]) { G.humans.setPlayerActive(true, k.x, k.z + 1, 0); for (let r = 0; r < 3 && !G.cases.options().length; r++) { G.humans.setPlayerActive(true, k.x, k.z + 1, 0); G.update(0.02); } const o = G.cases.options()[0]; if (!o) throw new Error('no option ' + G.cases.kind + ' ' + G.cases.stage + ' ' + G.onFoot + ' ' + Math.round(Math.hypot(k.x - G.humans.player.x, k.z - G.humans.player.z)) + ' ' + G.state + ' ' + G.inside + ' ' + G.stars); o.run(); }
      const n = G.cases.culprits.length;
      if (!G.cases.options().length) return { dbg: G.cases.stage + ' ' + G.onFoot };
      const rep = G.cases.options().find((o) => /police|경찰/.test(o.label));
      G.stars = 2;
      rep.run();
      const stillOpen = G.cases.active;
      G.stars = 0;
      rep.run();
      return { n, hadReport: !!rep, stillOpen, paid: G.cash - c0, open: G.cases.active, gone: G.cases.culprits.length };
    });
    ok(d.n >= 1 && d.hadReport, 'arson has culprits and a report option', JSON.stringify(d));
    ok(d.stillOpen && !d.open && d.paid > 0, 'cannot report while wanted; reporting later pays and closes it', JSON.stringify(d));

    // ---- burglary: a thief runs and catching him solves it
    const e = await run(() => {
      const G = window.__smash.game;
      G.cases.start('burglary');
      for (const k of [...G.cases.clues]) { G.humans.setPlayerActive(true, k.x, k.z + 1, 0); for (let r = 0; r < 3 && !G.cases.options().length; r++) { G.humans.setPlayerActive(true, k.x, k.z + 1, 0); G.update(0.02); } const o = G.cases.options()[0]; if (!o) throw new Error('no option ' + G.cases.kind + ' ' + G.cases.stage + ' ' + G.onFoot + ' ' + Math.round(Math.hypot(k.x - G.humans.player.x, k.z - G.humans.player.z)) + ' ' + G.state + ' ' + G.inside + ' ' + G.stars); o.run(); }
      const thief = G.thieves.active || G.cases.culprits.length > 0;
      G.thieves.caught++;
      G.update(0.02);
      return { thief, open: G.cases.active, n: G.save.flags.case_n, burg: G.save.flags.case_burglary };
    });
    ok(e.thief && !e.open && e.burg === 1, 'a burglar is on the run and catching him ends the case', JSON.stringify(e));

    // ---- book page, cold trail, night spawn
    const f = await run(() => {
      const G = window.__smash.game;
      const page = G.book.entries().find((q) => q.id === 'cases');
      G.cases.start('arson'); const d0 = G.clock.day; G.clock.day = d0 + 3; G.update(0.02);
      const cold = !G.cases.active;
      G.clock.day = d0;
      G.clock.hour = 13; G.clock.auto = true; G.sideOpen = true;
      return { have: page?.have, total: page?.total, cold };
    });
    ok(f.have === 3 && f.total === 3, 'the book has a page for the 3 cases', JSON.stringify(f));
    ok(f.cold, 'an unsolved case goes cold after days');
    const phone = await run(() => window.__smash.game.cases.notebook());
    ok(typeof phone === 'string' && phone.length > 5, 'the notebook reports the case state', phone);

    // ---- the sandbox phone can force a case and the night
    const sp = await ctx.newPage();
    sp.on('pageerror', (e) => errs.push(e.message));
    await sp.goto(`http://localhost:${PORT}/?mode=sandbox`);
    await sp.waitForFunction(() => window.__smash);
    await sp.evaluate(() => window.__smash.startGame());
    await sp.waitForTimeout(800);
    const sb = await sp.evaluate(() => {
      const G = window.__smash.game;
      if (!G.onFoot) G.enterExit();
      G.state = 'play';
      const ids = G.phone.services().map((s) => s.id);
      const svc = (id) => G.phone.services().find((s) => s.id === id);
      svc('sb-night').run();
      const night = G.clock.band === 'night';
      const kinds = [];
      for (const k of ['smuggle', 'burglary', 'arson']) { svc('sb-case-' + k).run(); kinds.push(G.cases.kind); }
      svc('sb-case-clear').run();
      return { ids, night, kinds, cleared: !G.cases.active };
    });
    ok(sb.ids.includes('sb-night') && sb.ids.includes('sb-case-arson') && sb.ids.includes('sb-case-clear'), 'the sandbox phone lists the case switches');
    ok(sb.night, 'the sandbox phone makes it night');
    ok(sb.kinds.join() === 'smuggle,burglary,arson', 'each case kind can be forced, replacing the last', sb.kinds.join());
    ok(sb.cleared, 'the sandbox phone clears the case');
    ok(errs.length === 0, 'no page errors', errs.join(' | '));
  } finally { await b.close(); srv.kill(); }
  console.log(fails ? `${fails} FAILED` : 'ALL PASSED');
  process.exit(fails ? 1 : 0);
})();
