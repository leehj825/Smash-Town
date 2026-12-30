// The town remembers: the raid on Donna's is shown and leaves a mess, it is repaired afterwards, the shop is lit and people thank you. node tests/towncare.cjs
const { spawn, execSync } = require('child_process');
const path = require('path');
let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require(path.join(execSync('npm root -g').toString().trim(), 'playwright'))); }
const PORT = 4379, root = path.join(__dirname, '..');
let fails = 0;
const ok = (c, m, x = '') => { console.log(`${c ? 'PASS' : 'FAIL'}  ${m}  ${x}`); if (!c) fails++; };
(async () => {
  if (!process.env.NO_BUILD) execSync('npm run build', { cwd: root, stdio: 'ignore' });
  const srv = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { cwd: root, stdio: 'ignore' });
  await new Promise((r) => setTimeout(r, 2500));
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const errs = [];
  try {
    const ctx = await b.newContext({ viewport: { width: 667, height: 400 } });
    await ctx.addInitScript(() => localStorage.setItem('smashtown.settings.v1', JSON.stringify({ tutorialDone: true })));
    const p = await ctx.newPage();
    p.setDefaultTimeout(180000);
    p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(`http://localhost:${PORT}/?mode=story`);
    await p.waitForFunction(() => window.__smash);
    await p.evaluate(() => window.__smash.startGame());
    await p.waitForTimeout(800);
    const r = await p.evaluate(() => {
      const G = window.__smash.game, S = G.story, C = G.townCare, out = {};
      const room = G.interiors.rooms.find((q) => q.id === 'donut'), n = { x: Math.cos(room.door.h), z: -Math.sin(room.door.h) };
      const tick = (k) => { for (let i = 0; i < k; i++) { G.hud.hideDialog(); G.dialogue.active = false; S.dialog = null; if (!G.shot) G.state = 'play'; G.update(0.05); } };
      const step = (kind) => { S.ch = 1; S.step = S.chapter.steps.findIndex((q) => q.k === kind); };
      G.humans.setPlayerActive(true, room.door.x + n.x * 80, room.door.z + n.z * 80, 0);
      S.ch = 0; S.step = 0; tick(12); out.cleanBefore = !C.wrecked && !C.litShops().includes('donut');
      step('brawl'); tick(12); out.wrecked = C.wrecked;
      G.humans.setPlayerActive(true, room.door.x + n.x * 18, room.door.z + n.z * 18, 0);
      for (let i = 0; i < 30 && !G.shot; i++) { G.state = 'play'; G.update(0.05); }
      out.shot = !!G.shot && G.state === 'dialog' && document.body.classList.contains('cine');
      for (let i = 0; i < 90; i++) G.update(0.05);
      out.shotEnds = !G.shot && !document.body.classList.contains('cine');
      step('talk'); tick(12); out.stillWrecked = C.wrecked;
      S.ch = 2; S.step = 0; tick(100); out.repaired = !C.wrecked && C.group.children.length >= 1;
      out.lit = C.litShops().includes('donut');
      G.humans.setPlayerActive(true, room.door.x + n.x * 4, room.door.z + n.z * 4, 0);
      let said = null; const spawn = G.popups.spawn.bind(G.popups); G.popups.spawn = (x, y, z, word, c) => { if (c === '#8dff7a') said = word; spawn(x, y, z, word, c); };
      for (let i = 0; i < 200 && !said; i++) {
        const h = G.humans.list.find((q) => q.active && q.role === 0 && !q.named && !q.ally && !q.gang && !q.thief);
        if (h) { h.x = G.humans.player.x + 2; h.z = G.humans.player.z; h.state = 1; h.fleeing = false; h.calling = 0; }
        tick(1);
      }
      out.thanked = !!said;
      return out;
    });
    const J = JSON.stringify(r);
    ok(r.cleanBefore && r.wrecked, 'the raid leaves Donna\'s front wrecked', J);
    ok(r.shot && r.shotEnds, 'the camera shows the raid once, and gives control back', J);
    ok(r.stillWrecked && r.repaired, 'the mess stays until the cash box is back, then it is repaired', J);
    ok(r.lit && r.thanked, 'the shop keeps its lights and people thank you', J);
    // a finger that pressed something else and lifts over the dialogue box must not close it
    const d = await p.evaluate(() => {
      const G = window.__smash.game, box = document.getElementById('dialog'), out = {};
      let n = 0; const real = G.advanceDialog.bind(G); G.advanceDialog = () => { n++; };
      G.hud.showDialog('Donna', 'Hello', '...');
      box.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 })); out.stray = n;
      box.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
      box.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 })); out.tap = n;
      box.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 })); out.again = n;
      G.advanceDialog = real; G.hud.hideDialog();
      return out;
    });
    ok(d.stray === 0 && d.tap === 1 && d.again === 1, 'only a tap that starts on the dialogue box closes it', JSON.stringify(d));
    ok(errs.length === 0, 'no page errors', errs.join(' | '));
  } catch (e) { ok(false, 'ran', String(e)); }
  await b.close(); srv.kill();
  console.log(fails ? `${fails} FAILED` : 'ALL PASS');
  process.exit(fails ? 1 : 0);
})();
