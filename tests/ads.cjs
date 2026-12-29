/**
 * Rewarded ads, with a stand-in for the Android app's window.SmashAds: nothing is offered in a plain browser; a finished ad gets you up once
 * a run and doubles a wave's pay; a closed one gives nothing; five a day at most.
 */
const { spawn, execSync } = require('child_process');
const path = require('path');
const { chromium } = require('playwright');

const ROOT = path.join(__dirname, '..');
const PORT = 4274;
let failed = 0;
const ok = (cond, msg) => { console.log(`${cond ? 'PASS' : 'FAIL'} ${msg}`); if (!cond) failed++; };

(async () => {
  if (!process.env.NO_BUILD) execSync('npm run build', { cwd: ROOT, stdio: 'ignore' });
  const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { cwd: ROOT, stdio: 'ignore' });
  await new Promise((r) => setTimeout(r, 2500));
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const errors = [];
  const play = async (app, query = '?mode=zombie&z=wave') => {
    const context = await browser.newContext({ viewport: { width: 900, height: 500 } });
    const page = await context.newPage();
    page.on('pageerror', (e) => errors.push(e.message));
    await page.addInitScript((inApp) => {
      localStorage.setItem('smashtown.settings.v1', JSON.stringify({ tutorialDone: true }));
      // the stand-in: `window.earn` says whether the next ad is watched to the end
      window.earn = true; window.shown = 0;
      if (inApp) window.SmashAds = { ready: () => true, show: (n) => { window.shown++; setTimeout(() => window.__smashAdDone(n, window.earn), 30); } };
    }, app);
    await page.goto(`http://localhost:${PORT}/${query}`);
    await page.waitForFunction(() => window.__smash?.game, null, { timeout: 180000 });
    await page.evaluate(() => {
      const G = () => window.__smash.game;
      window.step = (s) => { for (let i = 0; i < Math.ceil(s * 30); i++) G().update(1 / 30); };
      window.clear = () => { const Z = G().zombie, R = Z.rules; R.nextWave(); R.queue = []; for (const q of Z.horde.list()) Z.horde.remove(q.h); R.cleared(); window.step(0.1); };
      window.fall = () => { G().humans.player.hp = 0; window.step(2.5); };
      window.__smash.startGame(); window.step(0.2);
    });
    return page;
  };
  const offers = (page) => page.evaluate(() => [...document.querySelectorAll('.zpanel:not([hidden]) button, #zhud .zbtn:not([hidden])')].map((b) => b.textContent).filter((t) => /\u{1F4FA}/u.test(t)));
  const wait = (page) => page.waitForTimeout(250);

  try {
    {
      const page = await play(false);
      await page.evaluate(() => window.clear());
      const a = await offers(page);
      await page.evaluate(() => window.fall());
      ok(a.length === 0 && (await offers(page)).length === 0, 'a browser is offered no ads');
      await page.context().close();
    }
    const page = await play(true);
    const state = () => page.evaluate(() => { const g = window.__smash.game; return { cash: g.cash, over: !!g.zombie.over, hp: g.humans.player.hp, state: g.state }; });

    await page.evaluate(() => { window.clear(); window.earn = false; });
    const c0 = (await state()).cash;
    await page.click('#zhud .zbtn.zad'); await wait(page);
    ok((await state()).cash === c0, 'an ad closed early pays nothing');
    await page.evaluate(() => { window.earn = true; window.step(0.1); });
    await page.click('#zhud .zbtn.zad'); await wait(page);
    await page.evaluate(() => window.step(0.1));
    const c1 = (await state()).cash;
    ok(c1 - c0 === 85 && (await offers(page)).length === 0, `a finished ad doubles the wave's pay, once (+$${c1 - c0})`);

    await page.evaluate(() => window.fall());
    ok((await state()).over && (await offers(page)).length === 1, 'knocked out: an ad is offered');
    await page.click('.zpanel button:has-text("\u{1F4FA}")'); await wait(page);
    await page.evaluate(() => window.step(0.5));
    const up = await state();
    ok(!up.over && up.hp > 0 && up.state === 'play', 'it gets you back up in the same run');
    await page.evaluate(() => { window.__smash.game.humans.player.invuln = 0; window.fall(); });
    ok((await state()).over && (await offers(page)).length === 0, 'only once a run');

    await page.click('.zpanel button.big'); // play again
    await page.evaluate(() => { localStorage.setItem('smashtown.ads', JSON.stringify({ day: new Date().toDateString(), n: 5 })); window.clear(); });
    ok((await offers(page)).length === 0, 'five a day at most');

    // ---- the town: an arrest or a knock-out costs money, and an ad hands it back
    const town = await play(true, '?mode=classic');
    const money = () => town.evaluate(() => Math.round(window.__smash.game.cash));
    const offer = '#overlay-msg:not([hidden]) .overlay-offer';
    const knockOut = () => town.evaluate(() => { const g = window.__smash.game; g.humans.player.hp = 0; window.step(0.2); });
    await town.evaluate(() => { const g = window.__smash.game, v = g.driving; if (v) { g.driving = null; g.onFoot = true; g.humans.setPlayerActive(true, v.x + 3, v.z, 0); g.syncFoot(); } window.step(0.2); });
    const m0 = await money();
    await knockOut();
    const m1 = await money();
    ok(m1 < m0 && (await town.$(offer)) !== null, `knocked out in town: fined $${m0 - m1}, and an ad is offered`);
    await town.click(offer); await wait(town);
    ok((await money()) === m0 && (await town.$(offer)) === null, 'the ad hands the fine back');
    await town.evaluate(() => window.step(12));
        ok(await town.evaluate(() => window.__smash.game.state === 'play'), 'and the game goes on');
    await town.context().close();
    const web = await play(false, '?mode=classic');
    await web.evaluate(() => { const g = window.__smash.game, v = g.driving; if (v) { g.driving = null; g.onFoot = true; g.humans.setPlayerActive(true, v.x + 3, v.z, 0); g.syncFoot(); } window.step(0.2); g.humans.player.hp = 0; window.step(0.2); });
    ok((await web.$('.overlay-offer')) === null, 'no offer in a browser');
    ok(errors.length === 0, `no page errors${errors.length ? ': ' + errors.join('; ') : ''}`);
  } finally {
    await browser.close();
    server.kill();
  }
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
