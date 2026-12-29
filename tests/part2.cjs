/**
 * Part two of the story: after the ending the phone brings an infection alert; each of the five acts is played after a reload, takes the
 * story's money, guns and friends with it, writes to the story save only when it is won, and the reload back returns to the story.
 */
const { spawn, execSync } = require('child_process');
const path = require('path');
const { chromium } = require('playwright');

const ROOT = path.join(__dirname, '..');
const PORT = 4272;
let failed = 0;
const ok = (cond, msg) => { console.log(`${cond ? 'PASS' : 'FAIL'} ${msg}`); if (!cond) failed++; };

const HELPERS = () => {
  const G = () => window.__smash.game;
  window.T = {
    step(seconds, each) { for (let i = 0; i < Math.ceil(seconds * 30); i++) { each?.(); G().update(1 / 30); if (G().zombie?.over) break; } },
    talk() { let n = 0; while (G().dialogue.active && n++ < 20) G().advanceDialog(); },
  };
};

(async () => {
  if (!process.env.NO_BUILD) execSync('npm run build', { cwd: ROOT, stdio: 'ignore' });
  const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { cwd: ROOT, stdio: 'ignore' });
  await new Promise((r) => setTimeout(r, 2500));
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const errors = [];
  try {
    const context = await browser.newContext({ viewport: { width: 900, height: 540 } });
    const page = await context.newPage();
    page.setDefaultTimeout(180000); // (a slow machine takes a while over the reloads)
    page.on('pageerror', (e) => errors.push(e.message));
    await page.addInitScript(() => {
      if (sessionStorage.getItem('seeded')) return;
      sessionStorage.setItem('seeded', '1');
      localStorage.setItem('smashtown.settings.v1', JSON.stringify({ tutorialDone: true }));
      localStorage.setItem('smashtown.save.v1', JSON.stringify({ cash: 1000, unlocked: ['sedan'], selected: 'sedan', guns: ['pistol', 'smg'], ammo: { smg: 120 }, friends: { donna: 3, may: 3 }, story: { ch: 99, step: 0, prog: 0 }, storyV: 99, ending: 'x', bat: true }));
    });
    const ready = async () => {
      await page.waitForFunction(() => window.__smash?.game, null, { timeout: 180000 });
      await page.evaluate(HELPERS);
      await page.evaluate(() => { window.__smash.startGame(); window.T.step(0.3); window.T.talk(); });
    };
    const story = () => page.evaluate(() => JSON.parse(localStorage.getItem('smashtown.save.v1')));
    /** Click something that reloads the page, and wait for the next game. */
    const reload = async (click) => { await Promise.all([page.waitForNavigation(), click()]); await ready(); };

    await page.goto(`http://localhost:${PORT}/?mode=story`);
    await ready();
    const phone = await page.evaluate(() => { const g = window.__smash.game; window.T.step(10); window.T.talk(); window.T.step(0.5); g.phone.show(); const items = [...document.querySelectorAll('#phone .phone-item')].map((b) => b.textContent); return { done: g.story.done, first: items.find((t) => /act 1/.test(t)) ?? '', calls: items.filter((t) => /Infection alert/.test(t)).length }; });
    ok(phone.done && phone.calls === 1 && phone.first, `after the ending the phone brings the alert ("${phone.first.slice(0, 40)}")`);
    await reload(() => page.click('#phone .phone-item:has-text("act 1")'));
    const a1 = await page.evaluate(() => { const g = window.__smash.game; return { mode: g.mode, kind: g.zombie?.kind, act: g.zombie?.act, cash: g.cash, guns: [...g.guns.owned], donut: g.save.gear.donut, vac: g.zombie.vaccine }; });
    ok(a1.mode === 'zombie' && a1.kind === 'night' && a1.act === 0, 'act 1 is Old Town Night');
    ok(a1.cash === 1120 && a1.guns.includes('smg'), `the story's money and guns come along ($${a1.cash}, ${a1.guns.join(' ')})`);
    ok(a1.donut === 4 && a1.vac === 3, 'friends send donuts and a vaccine bomb');
    await reload(() => page.click('#zhud .zbtn:has-text("Back to the story")'));
    ok(await page.evaluate(() => window.__smash.game.mode === 'story') && (await story()).cash === 1000, 'leaving early changes nothing in the story');

    // each act, ended as its own rules end it
    const WIN = {
      night: () => { const Z = window.__smash.game.zombie; Z.rules.finale(); window.T.talk(); window.T.step(0.2); },
      week: () => { const Z = window.__smash.game.zombie, R = Z.rules; R.day = 3; R.dusk(); R.t = 0.01; window.T.step(0.2); if (R.phase !== 'boat') return; const g = window.__smash.game; window.T.step(8, () => { g.humans.player.x = R.dock.x; g.humans.player.z = R.dock.z; g.humans.player.hp = g.humans.player.maxHp; }); },
      taxi: () => { const Z = window.__smash.game.zombie, R = Z.rules; R.aboard = 8; R.deliver(); },
      wave: () => { const Z = window.__smash.game.zombie, R = Z.rules; R.wave = 4; R.nextWave(); R.queue = []; for (const q of Z.horde.list()) Z.horde.remove(q.h); R.cleared(); },
      turf: () => { const Z = window.__smash.game.zombie, R = Z.rules; for (const n of R.nests.slice(0, 9)) if (!Z.over) R.burn(n); },
    };
    const kinds = ['night', 'week', 'taxi', 'wave', 'turf'];
    for (let i = 0; i < kinds.length; i++) {
      if (i === 0) {
        await page.evaluate(() => { const g = window.__smash.game; window.T.step(0.5); window.T.talk(); window.T.step(0.5); g.phone.show(); });
        await reload(() => page.click('#phone .phone-item:has-text("act 1")'));
      }
      const before = await page.evaluate(() => ({ kind: window.__smash.game.zombie.kind, act: window.__smash.game.zombie.act }));
      await page.evaluate(WIN[kinds[i]]);
      const end = await page.evaluate(() => ({ won: window.__smash.game.zombie.over?.won, buttons: [...document.querySelectorAll('.zpanel button')].map((b) => b.textContent) }));
      const s = await story();
      ok(before.kind === kinds[i] && before.act === i && end.won === true && s.flags.part2 === i + 1, `act ${i + 1} (${kinds[i]}) can be won and is remembered (${end.buttons.join(' / ')})`);
      await reload(() => page.click(`.zpanel button:has-text("${i < 4 ? `act ${i + 2}` : 'Back to the story'}")`));
    }
    const after = await page.evaluate(() => { const g = window.__smash.game; window.T.step(1); window.T.talk(); window.T.step(0.5); g.phone.show(); return { mode: g.mode, guns: [...g.guns.owned], cash: g.cash, calls: [...document.querySelectorAll('#phone .phone-item')].filter((b) => /Infection alert/.test(b.textContent)).length }; });
    ok(after.mode === 'story' && after.guns.includes('smg') && after.cash > 1000, `back in the story with what was earned ($${after.cash})`);
    ok(after.calls === 5, 'once it is all over every act can be called up again');

    // a lost act offers another go and keeps the story as it was
    await reload(() => page.click('#phone .phone-item:has-text("act 3")'));
    const lost = await page.evaluate(() => { const Z = window.__smash.game.zombie; Z.rules.t = 0.01; window.T.step(0.2); return { won: Z.over?.won, buttons: [...document.querySelectorAll('.zpanel button')].map((b) => b.textContent) }; });
    ok(lost.won === false && lost.buttons.length === 2, `a lost act: ${lost.buttons.join(' / ')}`);
    ok(errors.length === 0, `no page errors${errors.length ? ': ' + errors.join('; ') : ''}`);
  } finally {
    await browser.close();
    server.kill();
  }
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
