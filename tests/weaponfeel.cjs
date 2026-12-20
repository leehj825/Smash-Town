// Each weapon feels different: the bat launches, the baton stuns, paint blinds. node tests/weaponfeel.cjs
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
    const p = await (await b.newContext({ viewport: { width: 900, height: 500 } })).newPage();
    await p.addInitScript(() => { localStorage.setItem('smashtown.settings.v1', JSON.stringify({ tutorialDone: true })); });
    p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(`http://localhost:${PORT}/`);
    await p.waitForFunction(() => window.__smash);
    await p.evaluate(() => window.__smash.startGame());
    await p.waitForTimeout(800);
    const r = await p.evaluate(() => {
      const G = window.__smash.game, H = G.humans;
      G.enterExit();
      const me = H.player, out = {};
      const hit = (weapon) => {
        const t = H.spawnGang(me.x + 2, me.z, 0x333333, false);
        t.hp = t.maxHp = 500; t.invuln = 0;
        me.weapon = weapon;
        H.applyHit(me, t, { id: 'jab', kind: weapon ? 'swing' : 'punch', dmg: 10, push: 3, up: 0, heavy: false }, 1, 0);
        const res = { push: Math.hypot(t.vx, t.vz), stun: t.stateT, down: t.state === 6 };
        H.removeGang(t);
        return res;
      };
      out.fist = hit(0); out.bat = hit(1); out.baton = hit(2);
      // a painted cop stands still and cannot see
      const c = H.spawnGang(me.x + 5, me.z, 0x333333, false);
      c.hostile = true; c.blindT = 6;
      const x0 = c.x, z0 = c.z;
      for (let i = 0; i < 20; i++) { G.state = 'play'; G.update(0.05); }
      out.blind = { moved: Math.hypot(c.x - x0, c.z - z0), left: c.blindT };
      // how many blows or shots it takes to finish a cop (60) and a gang member (70)
      const { ATTACKS } = window.__smash;
      for (const g of H.gangMembers()) H.removeGang(g);
      const count = (hp, blow) => {
        const t = H.spawnGang(me.x + 2, me.z, 0x333333, false);
        t.hp = t.maxHp = hp; t.riot = false;
        let n = 0;
        while (t.state !== 8 && n < 20) { t.invuln = 0; blow(t, n++); }
        H.removeGang(t);
        return n;
      };
      const both = (blow) => [count(60, blow), count(70, blow)];
      const move = (weapon, ids) => both((t, n) => { me.weapon = weapon; H.applyHit(me, t, ATTACKS[ids[n % ids.length]], 1, 0); });
      const shot = (dmg) => both((t) => H.gunHit(me, t, dmg, 1, 0, false));
      out.count = {
        kick: move(0, ['kick']), punch: move(0, ['jab', 'cross', 'upper']), bat: move(1, ['swing1', 'swing2']), baton: move(2, ['swing1', 'swing2']),
        pistol: shot(50), smg: shot(22), shotgun: shot(144),
      };
      // a kick with a bat in hand is still just a kick; a downed enemy stays down when hit again
      const t = H.spawnGang(me.x + 2, me.z, 0x333333, false);
      t.hp = t.maxHp = 500; t.invuln = 0; me.weapon = 1;
      H.applyHit(me, t, ATTACKS.kick, 1, 0);
      out.kickWithBat = { down: t.state === 6, push: Math.hypot(t.vx, t.vz) };
      t.state = 6; t.stateT = t.stateDur = 3; t.invuln = 0;
      H.gunHit(me, t, 10, 1, 0, false);
      out.stays = t.state === 6;
      H.removeGang(t);
      return out;
    });
    const want = { kick: [4, 4], punch: [4, 5], bat: [2, 2], baton: [3, 3], pistol: [2, 2], smg: [3, 4], shotgun: [1, 1] };
    ok(JSON.stringify(r.count) === JSON.stringify(want), 'blows and shots needed for a cop and a gang member', JSON.stringify(r.count));
    ok(!r.kickWithBat.down && r.kickWithBat.push < 9, 'a kick with a bat in hand does not launch like the bat', JSON.stringify(r.kickWithBat));
    ok(r.stays, 'an enemy on the ground stays there when shot again');
    ok(r.bat.down && r.bat.push >= 9 && !r.fist.down && r.fist.push < 5, 'the bat sends them flying, a fist does not', JSON.stringify([r.fist, r.bat]));
    ok(r.baton.stun > r.fist.stun * 3, 'the baton stuns far longer than a fist', JSON.stringify(r.baton));
    ok(r.blind.moved < 0.3 && r.blind.left > 3 && r.blind.left < 6, 'a painted enemy stands there, unable to see', JSON.stringify(r.blind));
  } catch (e) { ok(false, 'ran', String(e)); }
  if (errs.length) ok(false, 'no page errors', errs.slice(0, 2).join('|'));
  await b.close(); srv.kill(); process.exit(fails ? 1 : 0);
})();
