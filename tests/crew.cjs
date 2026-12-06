// Friends as a heist crew: roles, the plan question, what each role does, the cut and the double-cross. node tests/crew.cjs
const { spawn, execSync } = require('child_process');
const path = require('path');
let chromium;
try { ({ chromium } = require('playwright')); } catch { console.error('playwright is not installed'); process.exit(2); }
const PORT = Number(process.env.PORT) || 4188, root = path.resolve(__dirname, '..');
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
    await ctx.addInitScript(() => { localStorage.setItem('smashtown.settings.v1', JSON.stringify({ tutorialDone: true })); });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(`http://localhost:${PORT}/?mode=sandbox`);
    await p.waitForFunction(() => window.__smash);
    const r = await p.evaluate(async () => {
      const S = window.__smash, G = S.game, C = G.crew, T = G.townsfolk, TH = G.truckHeist, out = {};
      await S.startGame(); for (let i = 0; i < 5; i++) G.update(0.05);
      G.state = 'play'; G.inside = null; G.onFoot = true; G.stars = 0; G.heat = 0;
      const ids = [3, 4, 5, 6];
      out.none = C.candidates().length === 0;
      for (const id of ids) G.save.flags['tb' + id] = 8;
      const cands = C.candidates();
      out.three = cands.length === 3 && new Set(cands.map((m) => m.role)).size === 3 && new Set(cands.map((m) => m.id)).size === 3;
      // the plan question: alone, then with the crew
      let hired = null;
      C.offer((h) => { hired = h; }); out.asked = G.dialogue.active && !!G.dialogue.node.choices;
      G.dialogue.choose(1); G.dialogue.advance(); G.state = 'play';
      out.alone = hired === false && C.members.length === 0;
      C.offer((h) => { hired = h; }); G.dialogue.choose(0); G.dialogue.advance(); G.state = 'play';
      out.crewed = hired === true && C.members.length === 3;
      // a hacker delays the alarm (fewer stars, more time); a gunner gives armor
      const run = (members) => {
        C.members = members; G.stars = 0; G.heat = 0; G.humans.armor = 0; G.state = 'play';
        TH.start(true); TH.truck.ctrl.wrecked = true; TH.update(0.1);
        const o = { phase: TH.phase, stars: G.stars, t: Math.round(TH.t), armor: G.humans.armor };
        TH.end('x', false); G.stars = 0; G.heat = 0; G.state = 'play'; return o;
      };
      const plain = run([]), hack = run([{ id: 3, role: 'hacker' }]), gun = run([{ id: 4, role: 'gunner' }]);
      out.plain = plain; out.hack = hack; out.gun = gun;
      // a driver makes the police lose you faster
      C.members = [{ id: 5, role: 'driver' }]; TH.phase = 'escape'; TH.hot = 100; G.stars = 3; G.heat = 200; G.state = 'play';
      const h0 = G.heat; TH.update(1); out.driver = G.heat < h0 - 2; G.stars = 0; G.heat = 0;
      TH.phase = 'idle';
      // the cut: nobody betrays, then everybody does
      C.members = cands.map((m) => ({ ...m }));
      S.setRandomSource(() => 0.999);
      const b0 = T.bond(cands[0].id), fair = C.payOut(1000);
      out.fair = fair.keep === 550 && T.bond(cands[0].id) === b0 + 2;
      S.setRandomSource(() => 0.0);
      const b1 = T.bond(cands[1].id), bad = C.payOut(1000);
      out.betray = bad.keep === 0 && T.bond(cands[1].id) < b1 - 4 && /double-crossed|배신/.test(bad.note);
      S.setRandomSource(null);
      // a failed job scatters the crew and costs a little goodwill
      C.members = cands.map((m) => ({ ...m })); const b2 = T.bond(cands[2].id); C.scatter(); out.scatter = C.members.length === 0 && T.bond(cands[2].id) === b2 - 1;
      // closer friends are more trustworthy; the rowdy are less so
      out.chance = C.betrayChance(3) >= 0.02 && C.betrayChance(3) < 0.5;
      return out;
    });
    ok(r.none && r.three, 'friends with a strong bond fill the driver, hacker and gunner roles', JSON.stringify(r));
    ok(r.asked && r.alone && r.crewed, 'the plan asks whether to bring the crew', JSON.stringify(r));
    ok(r.hack.t === r.plain.t + 20 && r.hack.stars <= r.plain.stars, 'a hacker gives more time to grab the cash and a lower alarm', JSON.stringify([r.plain, r.hack]));
    ok(r.gun.armor >= 40 && r.plain.armor === 0, 'a gunner starts you with armor', JSON.stringify([r.plain, r.gun]));
    ok(r.driver, 'a driver makes the police lose you faster');
    ok(r.fair && r.betray, 'the crew takes its cut, and a double-crosser takes more and loses your trust', JSON.stringify(r));
    ok(r.scatter && r.chance, 'a failed job scatters the crew');
    ok(errs.length === 0, 'no page errors', errs.join(' | '));
  } finally { await b.close(); srv.kill(); }
  console.log(fails ? `${fails} FAILED` : 'ALL PASS');
  process.exit(fails ? 1 : 0);
})();
