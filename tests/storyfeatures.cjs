// The new systems in STORY mode: radio talk follows the chapter, Bonnie and Kane join the heist crew, blasts chain, and the
// progression gates still hold (the big job waits for stage 3). node tests/storyfeatures.cjs
const { spawn, execSync } = require('child_process');
const path = require('path');
let chromium;
try { ({ chromium } = require('playwright')); } catch { console.error('playwright is not installed'); process.exit(2); }
const PORT = Number(process.env.PORT) || 4186, root = path.resolve(__dirname, '..');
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
    await ctx.addInitScript(() => { if (!sessionStorage.getItem('i')) { sessionStorage.setItem('i', '1'); localStorage.setItem('smashtown.settings.v1', JSON.stringify({ tutorialDone: true })); } });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(`http://localhost:${PORT}/?mode=story`);
    await p.waitForFunction(() => window.__smash);
    const r = await p.evaluate(async () => {
      const S = window.__smash, G = S.game, out = {};
      await S.startGame(); for (let i = 0; i < 5; i++) G.update(0.05);
      G.state = 'play'; G.inside = null; G.onFoot = true; G.stars = 0; G.heat = 0; G.clock.auto = false; G.clock.hour = 12;
      out.mode = G.mode;
      // the early story keeps the big job closed
      out.gated = !G.progression.allows(3) && !G.sideOpen;
      // the radio gossips about the chapter you are on
      const dj = S.dj, radio = S.radio;
      dj.say('story'); out.djEarly = dj.log.length ? dj.log[dj.log.length - 1].en : '';
      out.earlyLine = /newcomer|Park/.test(out.djEarly);
      const early = out.djEarly;
      // move the story on: three chapters done, the side content open
      G.story.ch = 5; G.story.step = 0;
      G.update(0.05);
      out.stage = G.progression.stage(); out.open = G.sideOpen;
      dj.say('story'); out.djLater = dj.log[dj.log.length - 1].en; out.differs = out.djLater !== early && out.djLater.length > 10;
      // a chapter change makes the DJ speak up soon, on its own
      radio.setEnabled(true); G.story.ch = 6; const n0 = dj.log.length; for (let i = 0; i < 60; i++) dj.update(0.5);
      out.djAuto = dj.log.length > n0 && dj.log.some((l) => l.kind === 'story');
      // crew: nobody yet, then Bonnie (hired) and Kane (a friend)
      const C = G.crew;
      out.noAllies = !C.candidates().some((m) => m.npc);
      G.buddy.hired = true; (G.save.friends ??= {}).kane = 8;
      const cands = C.candidates();
      out.allies = cands.some((m) => m.npc === 'bonnie' && m.role === 'gunner') && cands.some((m) => m.npc === 'kane' && m.role === 'hacker');
      let hired = null; C.offer((h) => { hired = h; }); G.dialogue.choose(0); G.dialogue.advance(); G.state = 'play';
      out.hired = hired === true && C.members.length >= 2;
      out.names = C.describe();
      // loyal allies do not double-cross, and Kane's friendship grows with a clean job
      S.setRandomSource(() => 0.01);                 // the worst luck: Bonnie (0%) still never double-crosses
      const bad = C.payOut(1000);
      out.bonnieLoyal = !bad.note.split(';').some((x) => /Bonnie|보니/.test(x) && /double-crossed|배신/.test(x));
      S.setRandomSource(() => 0.5);                  // a clean job: Kane's friendship grows
      const k0 = G.npcs.friendship('kane'); C.payOut(1000); out.kaneGrows = G.npcs.friendship('kane') === k0 + 1;
      S.setRandomSource(null);
      // the cash-truck job opens in the story at this stage and the plan can start
      G.cash = 5000; C.clear(); const ok0 = G.truckHeist.start(); out.heist = ok0 && G.truckHeist.phase === 'hunt'; G.truckHeist.end('x', true);
      // blasts chain in the story mode too
      G.stars = 0; G.state = 'play';
      const pl = G.humans.player, ax = pl.x + 18, az = pl.z + 18, row = [];
      for (let i = 0; i < 4; i++) { const v = G.spawnVehicle('sedan', 0x888888, ax + i * 4, az, 0, 'parked'); v.owned = true; row.push(v); }
      row[0].ctrl.hp = 0; for (let i = 0; i < 140; i++) { G.state = 'play'; G.update(0.1); }
      out.chain = row.filter((v) => v.ctrl.wrecked).length;
      return out;
    });
    ok(r.mode === 'story' && r.gated, 'in the early story the big job and side content are still closed', JSON.stringify(r));
    ok(r.stage >= 3 && r.open, 'three chapters in, the story opens the big jobs', JSON.stringify(r));
    ok(r.earlyLine && r.differs && r.djAuto, 'the radio DJ talks about the chapter you are on, and speaks up when the chapter changes', JSON.stringify([r.djEarly, r.djLater]));
    ok(r.noAllies && r.allies && r.hired, 'Bonnie and Kane join the heist crew once you have earned them', JSON.stringify(r));
    ok(r.bonnieLoyal && r.kaneGrows, 'Bonnie never double-crosses, and a clean job deepens Kane\'s friendship', JSON.stringify(r));
    ok(r.heist, 'the cash-truck job starts in the story mode');
    ok(r.chain >= 3, 'chain explosions work in the story mode', String(r.chain));
    ok(errs.length === 0, 'no page errors', errs.join(' | '));
  } finally { await b.close(); srv.kill(); }
  console.log(fails ? `${fails} FAILED` : 'ALL PASS');
  process.exit(fails ? 1 : 0);
})();
