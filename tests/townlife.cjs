// The town's own life: regulars in shops, the board, the calendar, a quarrel to settle, the park match, favours, a trouble that runs for days. node tests/townlife.cjs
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
      const S = window.__smash, G = S.game, L = G.townlife, D = G.dialogue, out = {};
      try {
        await S.startGame(); for (let i = 0; i < 5; i++) G.update(0.05);
        G.state = 'play'; G.inside = null; G.onFoot = true; G.stars = 0; G.heat = 0; G.cash = 5000; G.clock.auto = false; G.clock.hour = 12;
        const pl = G.humans.player;
        const talk = () => { let n = 0; while (D.active && n++ < 8) D.advance(); G.state = 'play'; };
        const pick = (i) => { D.choose(i); talk(); };
        const tick = (n = 3) => { for (let i = 0; i < n; i++) { G.state = 'play'; L.update(0.6); } };
        // the board and the calendar
        L.post('Test headline', '시험 기사'); out.board = L.board[0].en === 'Test headline';
        L.readBoard(); out.boardRead = D.active; talk();
        out.cal = L.calendar(3).length > 0; L.readCalendar(); talk();
        out.pulse = L.pulse(12).district === 'plaza';
        // regulars sit in the shops, and you can chat with them
        let found = null;
        for (const room of G.interiors.rooms.filter((q) => q.street && q.hours)) for (let h = 9; h < 22 && !found; h += 2) { const rg = L.regulars(room, h, G.clock.day); if (rg.length) found = { room, h, rg }; }
        out.reg = !!found;
        if (found) {
          G.clock.hour = found.h; G.inside = found.room;
          L.insideTick(found.room);
          out.regFigs = L.inFigs.length === found.rg.length;
          const f = L.inFigs[0]; pl.x = f.x; pl.z = f.z + 0.5;
          out.regPrompt = /Chat with/.test(String(L.insideTick(found.room)));
          const b0 = G.townsfolk.bond(f.id); out.regChat = L.insideAction() && D.active; talk();
          out.regBond = G.townsfolk.bond(f.id) === b0 + 1;
          G.inside = null; L.update(0.1); out.regGone = L.inFigs.length === 0;
        }
        G.clock.hour = 12;
        // the daily gossip posts itself
        const n0 = L.board.length; L.newDay(7); out.gossip = L.board.length > n0;
        // the quarrel: day 3 is a quarrel day
        G.clock.day = 3; L.day = 3; L.newDay(3); G.clock.hour = 12; G.clock.auto = false;
        out.feud = !!L.feud; const fe = L.feud;
        tick(1); out.feudFigs = G.townsfolk.plan(fe.a, 12).lot === fe.lot && G.townsfolk.plan(fe.b, 12).lot === fe.lot;
        pl.x = (fe.lot.x0 + fe.lot.x1) / 2 + 3; pl.z = (fe.lot.z0 + fe.lot.z1) / 2; G.onFoot = true; G.inside = null;
        tick(2); out.quarrel = D.active;
        const ba = G.townsfolk.bond(fe.a); pick(0);
        out.calmed = fe.done && G.townsfolk.bond(fe.a) === ba + 2 && G.save.flags.fdr === 3;
        // the park match on day 5
        G.clock.day = 5; L.day = 5; L.newDay(5); G.clock.hour = 17;
        out.match = !!L.match; tick(1); out.matchFigs = L.match.ids.length >= 6 && L.match.ids.every((i) => G.townsfolk.plan(i, 17).lot === L.match.lot);
        pl.x = (L.match.lot.x0 + L.match.lot.x1) / 2; pl.z = (L.match.lot.z0 + L.match.lot.z1) / 2; G.busyOff = 0; L.busy = 0;
        const c0 = G.cash; tick(2); out.cheered = G.cash > c0 && L.match.cheered;
        // a favour between neighbours (odd day)
        G.clock.day = 7; L.day = 7; L.newDay(7); G.clock.hour = 12; L.busy = 0;
        const fv = L.favour; out.favour = !!fv;
        if (fv) {
          const hl = G.townsfolk.life[fv.from].home; pl.x = (hl.x0 + hl.x1) / 2; pl.z = (hl.z0 + hl.z1) / 2;
          tick(2); out.asked = D.active; pick(0); out.carrying = fv.stage === 'carry';
          const tl = G.townsfolk.life[fv.to].home; pl.x = (tl.x0 + tl.x1) / 2; pl.z = (tl.z0 + tl.z1) / 2; L.busy = 0;
          const c1 = G.cash; tick(2); out.delivered = fv.stage === 'done' && G.cash > c1;
        }
        // a trouble that runs for days: help, and it pays off two days later
        G.save.flags.sgc = 0; G.clock.day = 8; L.day = 8; L.feud = null; L.match = null; L.favour = null; L.newDay(8); G.clock.hour = 12; L.busy = 0;
        const id = G.save.flags.sgc - 1; out.trouble = id >= 0 && G.save.flags['sg' + id] === 1;
        if (id >= 0) {
          const hm = G.townsfolk.life[id].home; pl.x = (hm.x0 + hm.x1) / 2; pl.z = (hm.z0 + hm.z1) / 2;
          const cash = G.cash; tick(2); out.askHelp = D.active; pick(0);
          out.lent = G.save.flags['sg' + id] === 2 && G.cash < cash;
          G.clock.day = 10; L.day = 10; const c2 = G.cash; L.newDay(10);
          out.repaid = G.save.flags['sg' + id] === 4 && G.cash === c2 + 300 && G.save.flags.sgc === 0;
        }
        // the school fair (day 22: 22 % 9 = 4) gathers people at the plaza in the morning
        G.clock.day = 22; L.day = 22; L.feud = null; L.newDay(22); G.clock.hour = 11; L.busy = 0;
        out.fair = !!L.match && L.match.kind === 'fair';
        if (out.fair) { pl.x = (L.match.lot.x0 + L.match.lot.x1) / 2; pl.z = (L.match.lot.z0 + L.match.lot.z1) / 2; const c3 = G.cash; tick(2); out.fairPaid = G.cash > c3; }
        // the board is kept between visits
        L.post('Kept headline', '남는 기사'); out.kept = JSON.parse(localStorage.getItem('smashtown.board.v1'))[0].en === 'Kept headline';
        // a failed shop gets a new owner when it reopens
        const sh = G.interiors.rooms.find((q) => q.street && q.door && q.id !== 'mart');
        const o1 = L.ownerOf(sh).id; L.shopReopened(sh, true); out.owner = L.ownerOf(sh).id !== o1 && /takes over/.test(L.board[0].en);
        // rain brings more people into the shops
        G.weatherKind = 'clear'; const sh2 = G.interiors.rooms.filter((q) => q.street && q.hours);
        let more = false; for (const q of sh2) for (let h = 9; h < 22; h += 2) { G.weatherKind = 'clear'; const a = L.regulars(q, h, 20).length; G.weatherKind = 'rain'; const b = L.regulars(q, h, 20).length; if (a > 0 && b > a) more = true; }
        G.weatherKind = 'clear'; out.rain = more;
        // a loan grows, collectors come after three days, and it can be repaid
        G.cash = 5000; G.save.flags.loan = 0; const l0 = G.cash; out.loan = L.takeLoan() && G.cash === l0 + 2000;
        out.loanTwice = L.takeLoan() === false;
        const d0 = G.clock.day; for (let k = 1; k <= 4; k++) { G.clock.day = d0 + k; L.day = d0 + k; L.newDay(d0 + k); }
        out.collected = G.save.flags.loan < 2000 * 1.08 ** 4 && G.cash < 7000;
        G.cash = 99999; out.repaid2 = L.repayLoan() && G.save.flags.loan === 0;
        // a clean quiet job is something the DJ and the board talk about
        const dj = S.dj; const n1 = L.board.length; G.bus.emit({ type: 'cleanGetaway', quiet: true });
        out.quiet = /clean and quiet/.test(L.board[0].en);
        // you wreck the shop front: the shop shuts for the day and the board says so
        const room = G.interiors.rooms.find((q) => q.street && q.door);
        const bn = L.board.length; G.bus.emit({ type: 'explosion', x: room.door.x, z: room.door.z, byPlayer: true });
        out.shutDbg = [G.society.shopShut(room), L.board.length, bn, room.id, G.interiors.rooms.indexOf(room)]; out.shut = G.society.shopShut(room) && /blast/.test(L.board[0].en);
      } catch (e) { out.err = String(e.stack).slice(0, 500); }
      return out;
    });
    const J = JSON.stringify(r);
    ok(r.board && r.boardRead && r.cal && r.pulse && r.gossip, 'the town board, the calendar and the daily rhythm work', J);
    ok(r.reg && r.regFigs && r.regPrompt && r.regChat && r.regBond && r.regGone, 'named regulars sit in the shops and chat with you', J);
    ok(r.feud && r.feudFigs && r.quarrel && r.calmed, 'neighbours quarrel at the plaza or park, and you can settle it', J);
    ok(r.match && r.matchFigs && r.cheered, 'a football match fills the park in the afternoon', J);
    ok(r.favour && r.asked && r.carrying && r.delivered, 'a neighbour asks you to carry a parcel and pays for it', J);
    ok(r.trouble && r.askHelp && r.lent && r.repaid, 'a trouble in one life runs for days and pays off', J);
    ok(r.fair && r.fairPaid, 'a school fair fills the plaza in the morning', J);
    ok(r.kept, 'the town board is kept between visits', J);
    ok(r.owner, 'a shop that fails gets a new owner when it reopens', J);
    ok(r.rain, 'bad weather drives more people into the shops', J);
    ok(r.loan && r.loanTwice && r.collected && r.repaid2, 'a bank loan grows, collectors come, and it can be repaid', J);
    ok(r.quiet, 'a quiet clean job goes on the board', J);
    ok(r.shut, 'blowing up a shop front closes it and the board remembers', J);
    ok(!r.err, 'no exception', r.err);
    ok(errs.length === 0, 'no page errors', errs.join(' | '));
  } finally { await b.close(); srv.kill(); }
  console.log(fails ? `${fails} FAILED` : 'ALL PASS');
  process.exit(fails ? 1 : 0);
})();
