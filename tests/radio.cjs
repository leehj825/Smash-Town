// Radio DJ: chatter, adverts and bulletins between songs. node tests/radio.cjs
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
    const ctx = await b.newContext({ viewport: { width: 800, height: 480 } });
    await ctx.addInitScript(() => { localStorage.setItem('smashtown.settings.v1', JSON.stringify({ tutorialDone: true })); });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(`http://localhost:${PORT}/?mode=sandbox`);
    await p.waitForFunction(() => window.__smash);
    const r = await p.evaluate(async () => {
      const S = window.__smash, G = S.game, dj = S.dj, radio = S.radio, out = {};
      await S.startGame(); for (let i = 0; i < 5; i++) G.update(0.05);
      G.state = 'play'; G.inside = null; G.clock.auto = false; G.clock.hour = 12;
      for (const k of ['town', 'ad', 'weather', 'station']) dj.say(k);
      out.kinds = dj.log.map((l) => l.kind).join(',');
      out.shown = document.getElementById('dj').classList.contains('show') && /\S/.test(document.getElementById('dj').textContent);
      // station-specific host
      radio.setStation(1); dj.say('station'); out.host1 = document.getElementById('dj').textContent.includes('Neon Nina') || document.getElementById('dj').textContent.includes('네온 니나');
      radio.setStation(2); dj.say('station'); out.host2 = /Big Rudy|빅 루디/.test(document.getElementById('dj').textContent);
      // an ad names a shop that is really open now
      dj.say('ad'); const ad = dj.log[dj.log.length - 1].en; out.ad = ad;
      // a headline gets read out
      G.news.report('theft', true); dj.say('news'); out.news = dj.log[dj.log.length - 1].kind === 'news';
      // it talks by itself while the radio is on, and keeps quiet when it is off
      const n0 = dj.log.length; radio.setEnabled(false); for (let i = 0; i < 400; i++) dj.update(0.5); out.quietOff = dj.log.length === n0;
      radio.setEnabled(true); for (let i = 0; i < 400; i++) dj.update(0.5); out.talksOn = dj.log.length > n0;
      return out;
    });
    ok(/town/.test(r.kinds) && /ad/.test(r.kinds) && /weather/.test(r.kinds) && r.shown, 'the DJ says town, advert and weather lines in a caption', JSON.stringify(r));
    ok(r.host1 && r.host2, 'each station has its own host', JSON.stringify(r));
    ok(/open until|All the shops/.test(r.ad), 'adverts name a shop that is open', r.ad);
    ok(r.news, 'a news bulletin is read out');
    ok(r.quietOff && r.talksOn, 'the DJ talks on his own only while the radio is on');
    ok(errs.length === 0, 'no page errors', errs.join(' | '));
  } finally { await b.close(); srv.kill(); }
  console.log(fails ? `${fails} FAILED` : 'ALL PASS');
  process.exit(fails ? 1 : 0);
})();
