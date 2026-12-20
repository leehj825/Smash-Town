// The first ten minutes of a new story: guidance, blinking buttons, rewards and the short settling-in. node tests/firstday.cjs
const { spawn, execSync } = require('child_process');
const path = require('path');
let chromium;
try { ({ chromium } = require('playwright')); } catch { console.error('playwright is not installed'); process.exit(2); }
const PORT = Number(process.env.PORT) || 4196, root = path.resolve(__dirname, '..');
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
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(`http://localhost:${PORT}/?mode=story`);
    await p.waitForFunction(() => window.__smash);
    await p.evaluate(() => window.__smash.startGame());
    await p.waitForTimeout(800);
    const start = await p.evaluate(() => ({ active: window.__smash.game.onboard.active, howto: !!document.querySelector('.howto')?.offsetParent }));
    ok(start.active && !start.howto, 'a new story starts guided, without the long how-to card', JSON.stringify(start));

    const r = await p.evaluate(() => {
      const G = window.__smash.game, S = G.story;
      const line = () => { const e = document.getElementById('onboard'); return e && !e.hidden ? e.textContent : ''; };
      const lit = () => [...document.querySelectorAll('.ob-pulse')].length;
      const at = (ch, step) => { if (G.dialogue.active) G.dialogue.end(); S.ch = ch; S.step = step; G.state = 'play'; G.onboard.update(0.1); };
      const out = {};
      const cash0 = G.cash;
      at(0, 1); out.walk = line(); out.walkLit = lit();
      G.humans.player.x += 6; at(0, 1); out.talk = line();
      at(0, 3); out.afterTalk = G.cash - cash0;
      at(0, 4); out.afterFight = G.cash - cash0;
      at(0, 5); out.afterTour = G.cash - cash0;
      at(0, 6); out.drive = line();
      G.onFoot = false; G.driving = G.vehicles[0];
      G.driving.ctrl.forwardSpeed = 10;
      for (let i = 0; i < 40; i++) G.onboard.update(0.1);
      out.total = G.cash - cash0; out.end = line(); out.active = G.onboard.active;
      return out;
    });
    ok(/stick|스틱/.test(r.walk) && r.walkLit === 1, 'first it shows how to walk, with the stick blinking', r.walk);
    ok(/diamond|마름모/.test(r.talk), 'then who to talk to', r.talk);
    ok(r.afterTalk === 10 && r.afterFight === 25 && r.afterTour === 40 && r.total === 60 && !r.active, '$60 in all, paid once each, then the guide is gone', JSON.stringify(r));

    const todo = await p.evaluate(() => {
      const G = window.__smash.game;
      G.state = 'play'; if (G.dialogue.active) G.dialogue.end();
      G.onFoot = true; G.driving = null;
      G.phone.show();
      const items = [...document.querySelectorAll('.phone-todo')];
      const texts = items.map((e) => e.textContent);
      const star = items.find((e) => e.dataset.todo === 'star');
      star?.click();
      const goal = G.today.goal();
      return { n: items.length, texts, star: !!star, goal: !!goal, open: G.phone.open };
    });
    ok(todo.n >= 1 && todo.n <= 3 && todo.star && todo.goal && !todo.open, 'the phone lists up to three things to do, and tapping one guides you there', JSON.stringify(todo));
  } catch (e) { ok(false, 'ran', String(e)); }
  if (errs.length) ok(false, 'no page errors', errs.slice(0, 2).join('|'));
  await b.close(); srv.kill(); process.exit(fails ? 1 : 0);
})();
