// Decorating the house (bought pieces show, resting is better) and what the neighbourhood thinks of you. node tests/homerep.cjs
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
    const ctx = await b.newContext({ viewport: { width: 740, height: 360 }, hasTouch: true, isMobile: true });
    await ctx.addInitScript(() => { localStorage.setItem('smashtown.settings.v1', JSON.stringify({ tutorialDone: true })); });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(`http://localhost:${PORT}/`);
    await p.waitForFunction(() => window.__smash);
    await p.evaluate(() => window.__smash.startGame());
    await p.waitForTimeout(800);

    await p.evaluate(() => {
      const G = window.__smash.game;
      G.cash = 100000; G.save.homes = [0]; G.hideouts.refreshHomeDoors();
      const room = G.interiors.rooms.find((r) => r.id === 'home');
      G.state = 'play'; G.insides.wakeIn(room); G.homeDecor.refresh(room); G.update(0.05);
    });
    await p.locator('#btn-home').tap();
    await p.locator('[data-decor="rug"]').tap();
    await p.locator('[data-decor="plant"]').tap();
    const home = await p.evaluate(() => {
      const G = window.__smash.game;
      const out = { count: G.homeDecor.count, comfort: G.homeDecor.comfort, paid: 100000 - G.cash };
      G.homeDecor.close(); G.humans.armor = 0; G.shops.action(G.inside);
      out.armor = G.humans.armor;
      return out;
    });
    ok(home.count === 2 && home.comfort === 16 && home.paid > 0 && home.armor === 16, 'furniture bought at home stays, and a rest gives armour for it', JSON.stringify(home));

    const rep = await p.evaluate(() => {
      const G = window.__smash.game, R = G.reputation;
      G.insides.leave();
      G.inside = null; G.state = 'play'; G.stars = 0;
      const x = G.focusX, z = G.focusZ, a = R.area(x, z), out = {};
      for (const [k, v] of [['hero', 70], ['friendly', 30], ['neutral', 0], ['wary', -30], ['feared', -60]]) {
        (G.save.rep ??= {})[a] = v;
        out[k] = [R.standing(a), R.priceMul(x, z), R.refuses(x, z)];
      }
      G.save.rep[a] = 70; for (let i = 0; i < 40; i++) R.update(0.1);
      out.toast = document.getElementById('toast').textContent;
      G.phone.show(); out.phone = document.querySelector('.phone-rep')?.textContent; G.phone.close();
      return out;
    });
    ok(rep.hero[1] === 0.85 && rep.friendly[1] === 0.93 && rep.neutral[1] === 1 && rep.wary[1] === 1.18 && rep.feared[2] === true && !rep.wary[2], 'standing changes prices, and a district that fears you refuses to sell', JSON.stringify(rep));
    ok(/hero|영웅/.test(rep.toast) && /hero|영웅/.test(rep.phone || ''), 'you are told, and the phone shows it', rep.toast + ' | ' + rep.phone);
  } catch (e) { ok(false, 'ran', String(e)); }
  if (errs.length) ok(false, 'no page errors', errs.slice(0, 2).join('|'));
  await b.close(); srv.kill(); process.exit(fails ? 1 : 0);
})();
