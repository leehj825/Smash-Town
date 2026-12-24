/**
 * The outbreak (zombie) modes: the title choices; the infected hunt, hurt and go down; vaccine, barricades and supplies; and each of the five
 * modes played through to its end (waves, seven days, the story's six chapters, the seven districts, the last taxi). The story slot is never
 * touched.
 */
const { spawn, execSync } = require('child_process');
const path = require('path');
const { chromium } = require('playwright');

const ROOT = path.join(__dirname, '..');
const PORT = 4271;
let failed = 0;
const ok = (cond, msg) => { console.log(`${cond ? 'PASS' : 'FAIL'} ${msg}`); if (!cond) failed++; };

/** Helpers inside the page: step the game by hand (no waiting for frames). */
const HELPERS = () => {
  const G = () => window.__smash.game;
  window.T = {
    step(seconds, each) { for (let i = 0; i < Math.ceil(seconds * 30); i++) { each?.(); G().update(1 / 30); if (G().zombie?.over) break; } },
    talk() { let n = 0; while (G().dialogue.active && n++ < 20) G().advanceDialog(); },
    to(x, z) { const g = G(); if (!g.onFoot && g.driving) g.driving.ctrl.reset(x, z, g.driving.ctrl.heading); else { g.humans.player.x = x; g.humans.player.z = z; } },
    heal() { const p = G().humans.player; p.hp = p.maxHp; },
    /** Knock out every one of the infected there is. */
    sweep() { const g = G(), Z = g.zombie; for (const q of Z.horde.list()) for (let i = 0; i < 40 && q.h.active && q.h.state !== 6 && q.h.hp > 0; i++) g.humans.gunHit(g.humans.player, q.h, 100, 0, 1, true); },
    sturdy() { const g = G(); window.T.keep = () => { window.T.heal(); if (g.driving) g.driving.ctrl.hp = 1; }; },
  };
};

(async () => {
  if (!process.env.NO_BUILD) execSync('npm run build', { cwd: ROOT, stdio: 'ignore' });
  const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { cwd: ROOT, stdio: 'ignore' });
  await new Promise((r) => setTimeout(r, 2500));
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const errors = [];
  const open = async (query, store = {}) => {
    const context = await browser.newContext({ viewport: { width: 900, height: 540 } });
    const page = await context.newPage();
    page.on('pageerror', (e) => errors.push(`${query}: ${e.message}`));
    await page.addInitScript((st) => {
      if (sessionStorage.getItem('seeded')) return;
      sessionStorage.setItem('seeded', '1');
      localStorage.setItem('smashtown.settings.v1', JSON.stringify({ tutorialDone: true }));
      for (const [k, v] of Object.entries(st)) localStorage.setItem(k, v);
    }, store);
    await page.goto(`http://localhost:${PORT}/${query}`);
    return page;
  };
  const play = async (kind, store) => {
    const page = await open(`?mode=zombie&z=${kind}`, store);
    await page.waitForFunction(() => window.__smash?.game, null, { timeout: 180000 });
    await page.evaluate(HELPERS);
    await page.evaluate(() => { window.__smash.startGame(); window.T.step(0.2); });
    return page;
  };

  try {
    // ---- the title screen
    {
      const page = await open('?title=1&mode=zombie');
      await page.waitForSelector('#zkinds button');
      const r = await page.evaluate(() => ({ modes: document.querySelectorAll('#modes button').length, kinds: document.querySelectorAll('#zkinds button').length, slots: getComputedStyle(document.getElementById('slots')).display }));
      ok(r.modes === 3 && r.kinds === 5 && r.slots === 'none', `the title offers the outbreak with its five modes (${r.modes} modes, ${r.kinds} kinds, no save slots)`);
      await page.click('#zkinds button:nth-child(4)');
      ok(await page.evaluate(() => localStorage.getItem('smashtown.zkind') === 'turf'), 'the chosen outbreak mode is remembered');
      await page.context().close();
    }

    // ---- wave defence, with the shared fighting
    {
      const page = await play('wave', { 'smashtown.save.v1': '{"cash":123}' });
      const start = await page.evaluate(() => { const g = window.__smash.game; return { cops: g.stars, vehicles: g.vehicles.length, people: g.humans.list.filter((h) => h.active && h !== g.humans.player).length, cash: g.cash, parts: g.zombie.parts }; });
      ok(start.vehicles === 0 && start.people === 0 && start.cash === 150, `an empty town: no traffic, no townsfolk (${start.vehicles} cars, ${start.people} people, $${start.cash})`);
      const hunt = await page.evaluate(() => {
        const g = window.__smash.game, Z = g.zombie, T = window.T;
        T.step(1);
        const hint = document.getElementById('prompt').textContent, calling = !!document.querySelector('#zhud .zbtn.call');
        T.step(13);
        const wave = Z.rules.wave, first = Z.horde.alive();
        const dist = () => Math.min(...Z.horde.list().map((q) => Math.hypot(q.h.x - g.focusX, q.h.z - g.focusZ)));
        const d0 = dist();
        let hurt = false;
        for (let i = 0; i < 40 && !hurt; i++) { T.step(1); hurt = g.humans.player.hp < g.humans.player.maxHp; }
        return { hint, calling, wave, first, d0, d1: dist(), hurt, stars: g.stars };
      });
      ok(/\[8\]/.test(hunt.hint) && hunt.calling, `before a wave the screen says where to buy ("${hunt.hint}")`);
      ok(hunt.wave === 1 && hunt.first > 3, `the first wave comes (${hunt.first} infected)`);
      ok(hunt.d1 < hunt.d0 && hunt.hurt, `they close in and hurt (${hunt.d0.toFixed(0)} m to ${hunt.d1.toFixed(1)} m)`);
      ok(hunt.stars === 0, 'no police in the outbreak');
      const fight = await page.evaluate(() => {
        const g = window.__smash.game, Z = g.zombie, T = window.T;
        T.heal();
        const q = Z.horde.list()[0], money = g.cash;
        for (let i = 0; i < 10 && q.h.hp > 0; i++) g.humans.gunHit(g.humans.player, q.h, 30, 0, 1, false);
        T.step(4, T.heal);
        const gone = !q.h.active, kos = Z.knockouts, earned = g.cash - money;
        // a vaccine bomb cures the ones close by
        const near = Z.horde.spawn('walker', g.focusX + 3, g.focusZ, true);
        const before = Z.vaccine;
        Z.useVaccine();
        const cured = !!near && !near.h.zombie, used = before - Z.vaccine;
        // a barricade, and supplies
        const parts = Z.parts, boxes = g.world.boxes.length;
        T.to(g.focusX, g.focusZ);
        Z.build();
        const preview = Z.placing && Z.ghost?.visible && Z.barricades.length === 0 && Z.parts === parts;
        Z.cancelBuild();
        const cancelled = !Z.placing && !Z.ghost.visible;
        Z.build(); Z.build();
        const built = Z.barricades.length === 1 && g.world.boxes.length === boxes + 1 && Z.parts === parts - 1;
        g.zombie.setCash(1000);
        Z.openShop(true);
        const paused = g.state;
        const bought = Z.buy('shotgun') && g.guns.has('shotgun') && g.cash === 500;
        Z.openShop(false);
        return { gone, kos, earned, cured, used, preview, cancelled, built, paused, bought, after: g.state };
      });
      ok(fight.gone && fight.kos >= 1, 'gunfire knocks them out');
      ok(fight.earned >= 8, `a knock-out pays ($${fight.earned})`);
      ok(fight.cured && fight.used === 1, 'a vaccine bomb turns the infected close by back');
      ok(fight.preview && fight.cancelled, 'choosing a barricade shows where it would stand, and can be put away');
      ok(fight.built, 'a barricade can be built');
      ok(fight.paused === 'garage' && fight.bought && fight.after === 'play', 'the supply shop sells and closes');
      const end = await page.evaluate(() => {
        const g = window.__smash.game, Z = g.zombie, T = window.T;
        for (let i = 0; i < 60 && Z.rules.rest === 0; i++) { T.sweep(); T.step(1, T.heal); }
        const rest = Z.rules.rest, best = JSON.parse(localStorage.getItem('smashtown.zombie.v1') || '{}').bestWave;
        g.humans.player.hp = 0;
        T.step(5);
        const over = Z.over && !Z.over.won, shown = !document.querySelector('.zpanel').hidden;
        Z.restart();
        T.step(0.2);
        return { rest, best, over, shown, again: !Z.over && g.state === 'play' && Z.rules.wave === 0 && g.humans.player.hp > 0, slot: localStorage.getItem('smashtown.save.v1') };
      });
      ok(end.rest > 0 && end.best === 1, 'clearing the wave gives a break and records the best');
      ok(end.over && end.shown && end.again, 'falling ends the run; it can be started again');
      ok(end.slot === '{"cash":123}', 'the story slot is never touched');
      await page.context().close();
    }

    // ---- seven days
    {
      const page = await play('week');
      const r = await page.evaluate(() => {
        const g = window.__smash.game, Z = g.zombie, R = Z.rules, T = window.T;
        T.sturdy();
        const c = R.crates[0], n = R.crates.length, cash = g.cash;
        T.to(c.x, c.z); T.step(0.2, T.keep);
        const label = R.options()[0]?.label;
        R.options()[0].run();
        const opened = R.crates.length === n - 1 && g.cash > cash;
        R.t = 0.1; T.step(3, T.keep);
        const night = R.phase === 'night' && Z.night;
        T.step(8, T.keep);
        const came = Z.horde.alive();
        const food = R.food;
        R.t = 0.1; T.step(0.5, T.keep);
        const dawn = R.day === 2 && R.phase === 'day' && R.food === food - 1;
        const saved = JSON.parse(localStorage.getItem('smashtown.zombie.v1')).week.day;
        R.day = 7; R.t = 0.1; T.step(0.5, T.keep); R.t = 0.1; T.step(0.5, T.keep);
        const boat = R.phase;
        const o = R.objective();
        T.to(o.x, o.z); T.step(6, () => { T.keep(); T.to(o.x, o.z); });
        return { label: !!label, opened, night, came, dawn, saved, boat, won: Z.over?.won };
      });
      ok(r.label && r.opened, 'by day the supply crates can be searched');
      ok(r.night && r.came > 0, `at night they come (${r.came})`);
      ok(r.dawn && r.saved === 2, 'dawn eats a meal and saves the day');
      ok(r.boat === 'boat' && r.won === true, 'after the seventh night the boat takes you out');
      await page.context().close();
    }

    // ---- the story: six chapters
    {
      const page = await play('night');
      const r = await page.evaluate(() => {
        const g = window.__smash.game, Z = g.zombie, R = Z.rules, T = window.T;
        T.sturdy();
        const s = g.world.landmarks.story, log = [];
        const run = (sec) => T.step(sec, () => { T.keep(); for (const q of Z.survivors) q.h.hp = q.h.maxHp; T.talk(); });
        const at = (x, z, sec = 0.5) => { T.to(x, z); run(sec); };
        // 1
        run(1); for (let i = 0; i < 20 && R.ch === 0; i++) { T.sweep(); run(1); } log.push(R.ch);
        // 2: find Donna, guard her, walk her home
        const d = Z.survivors[0]; at(d.h.x + 2, d.h.z); R.t = 0.2; run(1); const follows = d.follow;
        d.h.x = s.motel.x + 3; d.h.z = s.motel.z; at(s.motel.x, s.motel.z, 1); log.push(R.ch);
        // 3: three crates
        run(0.5); for (const c of [...s.crates]) at(c.x, c.z); log.push(R.ch);
        // 4: find May and bring her to City Hall
        run(0.5); const m = Z.survivors[0]; at(m.h.x + 2, m.h.z, 1); m.h.x = s.hall.x + 3; m.h.z = s.hall.z; at(s.hall.x, s.hall.z, 1); log.push(R.ch);
        // 5: the big one
        run(1); const boss = R.boss?.h.maxHp; for (let i = 0; i < 40 && R.ch === 4; i++) { T.sweep(); run(1); } log.push(R.ch);
        // 6: the broadcast
        run(1); at(s.hall.x + 4, s.hall.z, 3); const t = R.t; R.t = 0.2; run(2);
        return { log, follows, boss, t, won: Z.over?.won, saved: JSON.parse(localStorage.getItem('smashtown.zombie.v1')).night.ch };
      });
      ok(r.log[0] === 1, 'chapter 1: the dockers are put to sleep');
      ok(r.follows && r.log[1] === 2, 'chapter 2: Donna is guarded and walked to the motel');
      ok(r.log[2] === 3, 'chapter 3: the three crates are collected');
      ok(r.log[3] === 4, 'chapter 4: Grandma May reaches City Hall');
      ok(r.boss === 900 && r.log[4] === 5, 'chapter 5: the big one goes down');
      ok(r.t < 90 && r.won === true && r.saved === 0, 'chapter 6: the broadcast ends the fever (and the story can be played again)');
      await page.context().close();
    }

    // ---- take back the city
    {
      const page = await play('turf');
      const r = await page.evaluate(() => {
        const g = window.__smash.game, Z = g.zombie, R = Z.rules, T = window.T;
        T.sturdy();
        const total = R.nests.length;
        const clear = (n) => {
          for (let i = 0; i < 40 && !n.done; i++) { T.to(n.x + 1, n.z); T.sweep(); T.step(1, () => { T.keep(); T.to(n.x + 1, n.z); }); }
          return n.done;
        };
        const first = R.nests.filter((n) => n.turf === R.nests[0].turf);
        const burnt = first.map(clear);
        const saved = JSON.parse(localStorage.getItem('smashtown.zombie.v1') || '{}').turf?.done?.length;
        const people = g.humans.list.filter((h) => h.active && h.role === 0 && !h.zombie && h !== g.humans.player).length;
        for (const n of R.nests) clear(n);
        return { total, burnt, saved, people, done: R.done.size, won: Z.over?.won };
      });
      ok(r.total === 21, `seven districts with three nests each (${r.total})`);
      ok(r.burnt.every(Boolean) && r.saved === 1 && r.people > 0, `a district is freed, saved, and its people come back (${r.people})`);
      ok(r.done === 7 && r.won === true, 'all seven districts can be taken back');
      await page.context().close();
    }

    // ---- the last taxi
    {
      const page = await play('taxi');
      const r = await page.evaluate(() => {
        const g = window.__smash.game, Z = g.zombie, R = Z.rules, T = window.T;
        T.sturdy();
        const inCab = !g.onFoot && g.driving?.kind === 'taxi', waiting = R.fares.length;
        const stop = (x, z) => T.step(1, () => { T.keep(); g.driving.ctrl.reset(x, z, 0); });
        for (let i = 0; i < 3; i++) { const f = R.fares[0]; f.s.h.hp = f.s.h.maxHp; stop(f.x + 3, f.z); }
        const aboard = R.aboard, t = R.t;
        const o = R.objective();
        stop(o.x + 4, o.z);
        const saved = R.saved, more = R.t > t, cash = g.cash;
        R.t = 0.1; T.step(1, T.keep);
        return { inCab, waiting, aboard, saved, more, cash, over: !!Z.over, best: JSON.parse(localStorage.getItem('smashtown.zombie.v1')).bestTaxi };
      });
      ok(r.inCab && r.waiting === 4, 'you start in the taxi with survivors waiting');
      ok(r.aboard === 3, 'stopping beside them takes them aboard');
      ok(r.saved === 3 && r.more && r.cash === 400 && r.best === 3, `the shelter pays and gives time ($${r.cash})`);
      ok(r.over, 'the clock ends the run');
      await page.context().close();
    }

    ok(errors.length === 0, `no page errors${errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''}`);
  } catch (e) {
    console.log('FAIL', e.stack || e.message);
    failed++;
  } finally {
    await browser.close();
    server.kill();
    process.exit(failed ? 1 : 0);
  }
})();
