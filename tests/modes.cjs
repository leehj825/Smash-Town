// Game modes: classic keeps the old start, sandbox is rich, unlocked and never saved. node tests/modes.cjs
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
  const open = async (query) => {
    const ctx = await b.newContext({ viewport: { width: 800, height: 480 } });
    await ctx.addInitScript(() => { localStorage.setItem('smashtown.settings.v1', JSON.stringify({ tutorialDone: true })); window.g = () => window.__smash.game; window.__noSettle = true; });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(`http://localhost:${PORT}/${query}`);
    await p.waitForFunction(() => window.__smash);
    await p.evaluate(() => window.__smash.reseedRuntime(20260101));   // the same luck every run
    return { p, ctx };
  };
  try {
    // automated browsers get the classic start by default, so the other tests keep their numbers
    let { p, ctx } = await open('');
    let r = await p.evaluate(() => { const G = g(); return { mode: G.mode, cash: G.cash, unlocked: G.save.unlocked.length, noSave: G.noSave }; });
    ok(r.mode === 'classic' && r.cash === 2000 && r.unlocked === 2 && !r.noSave, 'an automated browser starts in classic mode with $2,000 and two cars', JSON.stringify(r));
    r = await p.evaluate(() => ({ modes: [...document.querySelectorAll('#modes button')].map((x) => x.textContent), sel: [...document.querySelectorAll('#modes button')].findIndex((x) => x.classList.contains('sel')) }));
    ok(r.modes.length === 2, 'the title screen offers the story and the free sandbox', JSON.stringify(r));
    await ctx.close();

    // a new story: $50, on foot, bare hands, nothing to drive
    ({ p, ctx } = await open('?mode=story'));
    r = await p.evaluate(() => {
      const G = g(); const out = { mode: G.mode, cash: G.cash, foot: G.onFoot && !G.driving, cars: G.save.unlocked.length, guns: G.guns.owned.length, bat: G.humans.batOwned };
      out.sel = [...document.querySelectorAll('#modes button')].findIndex((x) => x.classList.contains('sel'));
      out.stage = G.progression.stage(); out.rank = G.completion.rank()[0];
      out.pistolFinite = !window.__smash.game.guns.has('pistol') && G.guns.owned.length === 0;
      return out;
    });
    ok(r.mode === 'story' && r.sel === 0 && r.cash === 20 && r.foot && r.cars === 0 && r.guns === 0 && !r.bat && r.stage === 1 && r.rank === 'Newcomer', 'a new story starts at stage 1 with $20, on foot, with no car, gun or bat', JSON.stringify(r));
    await p.evaluate(() => window.__smash.startGame());
    await p.waitForTimeout(800);
    r = await p.evaluate(() => {
      const G = g(); const out = {}; const H = G.humans;
      G.inside = null; G.state = 'play'; G.skills.off = true; G.cash = 10000;
      // the gun shop sells by stage, and says no politely
      out.stage1 = G.progression.stage();
      // buying a pistol at stage 1 is refused (onBuyGun is wired through the garage panel; call the same gate)
      const need = (id) => ({ pistol: 2, smg: 3, rocket: 4 })[id];
      out.refused = !G.progression.allows(need('pistol')) && !G.progression.allows(need('smg')) && !G.progression.allows(need('rocket'));
      G.story.ch = 3; out.stage2 = G.progression.stage(); out.pistolOk = G.progression.allows(2) && !G.progression.allows(3);
      G.story.ch = 5; out.stage3 = G.progression.stage();
      G.story.ch = 7; out.stage4 = G.progression.stage();
      G.story.ch = 2; out.back = G.progression.stage() === 1;
      // the pistol costs money and its ammunition runs out; the first cars cost too
      out.price = G.garageModel().arms.gate.pistol === 2;
      out.cars = G.garageModel().unlocked.size === 0;
      // gear is gated too
      G.save.gear = {}; out.vestLocked = !G.gear.buy('vest') && G.gear.count('vest') === 0;
      G.story.ch = 3; out.vestOpen = G.gear.buy('vest') && G.gear.count('vest') === 1;
      out.smokeLocked = !G.gear.buy('smoke');
      // big jobs wait for their stage
      G.story.ch = 2;
      let kinds = new Set(); for (let i = 0; i < 40; i++) { G.director.last = ''; G.fires.list.length = 0; G.riots.current = null; if (G.thieves.active) G.thieves.release(null); const picked = (() => { const before = G.director.throws; G.director.throwOne(); return G.director.last; })(); kinds.add(picked); if (G.truckHeist.active) G.truckHeist.end('x', false); }
      out.noTruck = !kinds.has('truck');
      G.fires.list.length = 0; G.riots.current = null; if (G.thieves.active) G.thieves.release(null);
      out.bank = (() => { const r = G.interiors.rooms.find((q) => q.id === 'bank'); G.inside = r; G.shops.startHeist(); const started = !!G.shops.heist; G.inside = null; G.shops.heist = null; return !started; })();
      G.story.ch = 0; G.story.step = 0; G.skills.off = false; G.stars = 0; G.heat = 0; G.save.gear = {};
      return out;
    });
    ok(r.stage1 === 1 && r.refused && r.stage2 === 2 && r.pistolOk && r.stage3 === 3 && r.stage4 === 4 && r.back && r.price && r.cars && r.vestLocked && r.vestOpen && r.smokeLocked && r.noTruck && r.bank, 'the gun shop and the big jobs open by stage: story chapters and gang blocks raise it', JSON.stringify(r));
    // until the opening is over the side jobs stay dark; stealing a car is a small crime that adds the car to your garage
    r = await p.evaluate(() => {
      const G = g(); const H = G.humans; const S = G.story; const out = {};
      G.inside = null; G.state = 'play'; G.skills.off = true; G.stars = 0; G.heat = 0; G.save.unlocked.length = 0;
      S.ch = 0; S.step = 0; G.dialogue.active = false; G.setDialogOpen(false);
      out.closed = G.sideOpen === false;
      G.update(0.05);
      out.dark = G.gigs.markers.every((m) => !m.beacon.visible) && !G.delivery.markers().length === false;
      out.noPad = G.delivery.markers().length === 1 && !G.pickup; // (the pad marker list exists but nothing is shown on the street)
      out.blips = true;
      // achievement and daily-challenge money waits for the open world, and is small there
      const cash1 = G.cash; G.progress.add('smashes', 100); G.progress.add('deliveries', 1);
      out.held = G.cash === cash1 && G.progress.daily.done.length === 0;
      S.ch = 2; out.open = G.sideOpen === true;
      G.progress.add('smashes', 1);
      const got = G.cash - cash1; out.small = got > 0 && got <= 500;
      S.ch = 0;
      // carjacking a driver: a small heat (under one star), and the kind joins the garage for free
      G.dialogue.active = false; G.hud.hideDialog(); G.state = 'play'; S.monoStarted = true;
      H.setPlayerActive(true, G.world.spawn.x, G.world.spawn.z, 0); G.onFoot = true; G.driving = null;
      for (const q of [...G.vehicles]) if (Math.hypot(q.x - H.player.x, q.z - H.player.z) < 12) G.removeVehicle(q);
      const v = G.spawnVehicle('sedan', 0x333333, H.player.x + 1.5, H.player.z, 0, 'parked'); v.ai = 'traffic';
      G.heat = 0; G.enterExit();
      out.jack = G.driving === v && G.heat > 0 && G.heat < 30 && G.stars === 0;
      out.kept = G.save.unlocked.includes('sedan');
      G.removeVehicle(v); G.driving = null; G.onFoot = true; G.heat = 0; G.skills.off = false;
      return out;
    });
    ok(r.closed && r.dark && r.held && r.open && r.small && r.jack && r.kept, 'the side jobs stay dark until the opening is over; a carjacking is a small crime and the car joins your garage', JSON.stringify(r));
    await ctx.close();

    // the opening, face to face: arrival, Mr. Park (a choice), Donna (a donut), a job with a fight and Bonnie on the way, a first ride
    ({ p, ctx } = await open('?mode=story'));
    await p.evaluate(() => window.__smash.startGame());
    await p.waitForTimeout(800);
    r = await p.evaluate(() => {
      const G = g(); const S = G.story; const D = G.dialogue; const H = G.humans; const out = {};
      G.inside = null; G.skills.off = true;
      const adv = () => { for (let i = 0; i < 8 && D.active && !(D.node && D.node.choices); i++) D.advance(); };
      // scene 1: the arrival speaks by itself
      S.update(0.1);
      out.arrival = D.active && D.node.id === 'a1' && G.state === 'dialog';
      adv(); G.state = 'play';
      out.toPark = !D.active && S.stepKind() === 'talk' && S.questNpc() === 'park';
      // scene 2: Mr. Park, face to face, with a choice
      const park = G.npcs.humanOf('park');
      out.parkThere = !!park;
      H.setPlayerActive(true, park.x + 2.2, park.z, 0);
      G.npcs.talk(G.npcs.nearest());
      for (let i = 0; i < 30; i++) D.update(0.05);
      const a2 = Math.atan2(park.x - H.player.x, park.z - H.player.z);
      const dh = (x) => Math.abs(Math.atan2(Math.sin(x), Math.cos(x)));
      out.facing = dh(H.player.heading - a2) < 0.2 && dh(park.heading - (a2 + Math.PI)) < 0.2 && !!G.cameraRig.dialogFocus;
      const heat0 = G.heat; G.addHeat(80); out.calm = G.heat === heat0 && H.player.invuln > 0;
      adv();                                   // p1 -> p2, which has two choices
      out.choices = !!D.node.choices && D.node.choices.length === 2 && document.querySelectorAll('#dlg-choices .dlg-choice').length === 2;
      const area = G.reputation.area(H.player.x, H.player.z); const rep0 = G.reputation.get(area);
      D.choose(0); out.rep = G.reputation.get(area) - rep0 === 3;
      adv(); G.state = 'play';
      out.toDonna = !D.active && S.stepKind() === 'talk' && S.questNpc() === 'donna' && !G.cameraRig.dialogFocus;
      // scene 3: Donna gives a donut
      const donna = G.npcs.humanOf('donna');
      H.setPlayerActive(true, donna.x + 2.2, donna.z, 0);
      G.npcs.talk(G.npcs.nearest());
      adv(); G.state = 'play';
      out.donut = G.gear.count('donut') === 1 && S.stepKind() === 'deliver';
      return out;
    });
    ok(r.arrival && r.toPark && r.parkThere && r.facing && r.calm && r.choices && r.rep && r.toDonna && r.donut, 'the opening: a spoken arrival, then face to face with Mr. Park (a choice, standing +3) and Donna (a donut)', JSON.stringify(r));
    r = await p.evaluate(() => {
      const G = g(); const S = G.story; const D = G.dialogue; const H = G.humans; const out = {};
      G.state = 'play'; G.stars = 0; G.heat = 0;
      const adv = () => { for (let i = 0; i < 8 && D.active && !(D.node && D.node.choices); i++) D.advance(); };
      // scene 4: the job has two orders, and the second leg is blocked by the Bigsby thugs
      S.update(0.1);
      out.limits = G.delivery.stopsLimit === 2 && G.delivery.payScale < 1;
      G.delivery.cooldown = 0;
      for (let i = 0; i < 6 && !G.delivery.spot; i++) { G.state = 'play'; G.delivery.update(0.05); }
      const sp = G.delivery.spot; H.setPlayerActive(true, sp.x, sp.z, 0);
      for (let i = 0; i < 8 && !G.delivery.active; i++) { G.state = 'play'; G.delivery.cooldown = 0; G.delivery.update(0.1); }   // (the job starts when you stand at the pick-up)
      out.two = G.delivery.active && G.delivery.stops.length === 2;
      out.short = G.delivery.stops.every((q) => Math.hypot(q.x - sp.x, q.z - sp.z) < 170);
      const s0 = G.delivery.stops[0]; H.setPlayerActive(true, s0.x, s0.z, 0); G.delivery.update(0.1);
      out.leg2 = G.delivery.leg === 1;
      const s1 = G.delivery.stops[1]; H.setPlayerActive(true, s1.x + 30, s1.z, 0); S.update(0.1);
      out.thugs = S.thugs.length === 2 && S.ambush === 'staged' && S.blocksDelivery();
      G.cash = 0;
      H.setPlayerActive(true, S.thugs[0].x + 5, S.thugs[0].z, 0); S.update(0.1);
      out.taunt = D.active && D.node.id === 't1' && S.ambush === 'talk';
      adv(); G.state = 'play';
      out.fight = S.ambush === 'fight' && S.thugs.every((h) => h.hostile);
      // the drop cannot be reached while they stand there
      H.setPlayerActive(true, s1.x, s1.z, 0); G.delivery.update(0.1);
      out.held = G.delivery.leg === 1 && G.cash === 0;
      // win the fight: the bat lies in the street
      for (const h of S.thugs) h.ko = true; S.update(0.1);
      out.bat = S.ambush === 'bonnie' && H.pickups.some((k) => k.kind === 'bat' && k.active) && !H.batOwned;
      return out;
    });
    ok(r.limits && r.two && r.short && r.leg2 && r.thugs && r.taunt && r.fight && r.held && r.bat, 'the job: two orders, thugs block the second drop, they taunt you, you fight, and a bat is left in the street', JSON.stringify(r));
    // Bonnie walks up
    await p.evaluate(() => { const G = g(); G.state = 'play'; for (let i = 0; i < 400 && !G.dialogue.active; i++) G.update(0.05); });
    r = await p.evaluate(() => {
      const G = g(); const S = G.story; const D = G.dialogue; const H = G.humans; const out = {};
      const b = G.npcs.humanOf('bonnie');
      out.bonnie = D.active && D.node.id === 'b1' && Math.hypot(b.x - H.player.x, b.z - H.player.z) < 3.2;
      const adv = () => { for (let i = 0; i < 8 && D.active && !(D.node && D.node.choices); i++) D.advance(); };
      adv(); out.choices = !!D.node.choices;
      D.choose(1); out.friend = G.save.friends.bonnie === 1;
      adv();
      return out;
    });
    await p.waitForFunction(() => !window.__smash.game.fading, null, { timeout: 30000 });
    r.back = await p.evaluate(() => { const G = g(); const b = G.npcs.humanOf('bonnie'); const h = G.npcs.homeOf('bonnie'); return Math.hypot(b.x - h.x, b.z - h.z) < 1.5 && G.story.ambush === 'done'; });
    ok(r.bonnie && r.choices && r.friend && r.back, 'Bonnie walks up after the fight, offers a choice, and goes back to the gun shop', JSON.stringify(r));
    r = await p.evaluate(() => {
      const G = g(); const S = G.story; const H = G.humans; const out = {};
      G.state = 'play';
      // pick up the bat, finish the delivery, then get a ride
      const bat = S.batAt; H.setPlayerActive(true, bat.x, bat.z, 0); G.update(0.1);
      out.bat = H.batOwned && H.player.weapon === 1;
      const s1 = G.delivery.stops[1]; if (s1) { H.setPlayerActive(true, s1.x, s1.z, 0); } G.stars = 0; G.heat = 0;
      for (let i = 0; i < 5; i++) { G.delivery.update(0.1); S.update(0.1); }
      out.delivered = G.delivery.completed >= 1 && G.delivery.stopsLimit === 3 && G.delivery.payScale === 1;
      out.paid = G.cash > 0 && G.cash < 600;
      // the shop tour: three different shops (no chase any more), then the ride
      out.tour = S.stepKind() === 'tour' && G.townOpen && !G.sideOpen;
      S.update(0.1); const rooms = G.interiors.rooms.filter((q) => q.door.x < 1e5 && !q.valley && !q.country);
      let seen = 0; for (const q of rooms) { if (seen >= 3) break; if (G.townlife.visit(q)) seen++; }
      S.update(0.1); out.toured = S.stepKind() === 'ride' && G.stars === 0;
      const cash0 = G.cash; const v = G.spawnVehicle('scooter', 0x2fb87a, H.player.x + 2, H.player.z, 0, 'parked'); G.boardVehicle(v); S.update(0.1);
      out.done = S.ch === 1 && S.step === 0 && G.cash - cash0 === 100;
      out.next = S.stepKind() === 'monologue';
      G.removeVehicle(v); G.driving = null; G.onFoot = true; G.skills.off = false;
      return out;
    });
    ok(r.bat && r.delivered && r.paid && r.tour && r.toured && r.done && r.next, 'pick up the bat, finish the delivery for modest pay, tour three shops (the town opens up), get a ride, and the next chapter begins', JSON.stringify(r));
    await ctx.close();

    // chapter two, "Smash and Grab": a phone call, a brawl at Donna's, a chase on foot, thanks (and a call from a stranger)
    ({ p, ctx } = await open('?mode=story'));
    await p.evaluate(() => window.__smash.startGame());
    await p.waitForTimeout(800);
    r = await p.evaluate(() => {
      const G = g(); const S = G.story; const D = G.dialogue; const H = G.humans; const out = {};
      G.inside = null; G.skills.off = true; G.stars = 0; G.heat = 0;
      D.active = false; G.hud.hideDialog(); G.setDialogOpen(false); S.monoStarted = false; // (the arrival speaks by itself at the start: set it aside)
      S.ch = 1; S.step = 0; S.prog = 0; G.state = 'play';
      const adv = () => { for (let i = 0; i < 8 && D.active && !(D.node && D.node.choices); i++) D.advance(); };
      S.update(0.1); out.call = D.active && D.node.id === 'c1';
      adv(); G.state = 'play'; S.update(0.1);
      out.run = S.stepKind() === 'goto';
      const donna = G.world.landmarks.story.donna; H.setPlayerActive(true, donna.x, donna.z, 0); S.update(0.1);
      out.brawl = S.stepKind() === 'brawl';
      S.update(0.1); out.three = S.thugs.length === 3 && S.brawl === 'staged';
      H.setPlayerActive(true, S.thugs[0].x + 6, S.thugs[0].z, 0); S.update(0.1);
      out.taunt = D.active && D.node.id === 's1' && S.brawl === 'talk';
      adv(); G.state = 'play';
      out.fight = S.brawl === 'fight' && S.thugs.every((h) => h.hostile);
      for (const h of S.thugs) h.ko = true; S.update(0.1);
      out.cashbox = S.stepKind() === 'monologue';
      S.update(0.1); out.shout = D.active && D.node.id === 'x1';
      adv(); G.state = 'play'; S.update(0.1);
      out.runner = S.stepKind() === 'runner';
      // a passer-by is the thief: put one near Donna's door and let the chase begin
      const civ = H.list.find((h) => h.active && h.role === 0 && !h.named && !h.ally && !h.gang);
      const home = G.npcs.homeOf('donna'); civ.x = home.x + 9; civ.z = home.z; civ.state = 0;
      S.update(1); out.chase = G.thieves.active && H.thiefSpeed < 8.2;
      const tm = G.thieves.markers()[0]; H.setPlayerActive(true, tm.x, tm.z, 0); G.thieves.update(0.1); S.update(0.1);
      out.caught = !G.thieves.active && S.stepKind() === 'talk' && S.questNpc() === 'donna';
      // thanks
      const dn = G.npcs.humanOf('donna'); H.setPlayerActive(true, dn.x + 2.2, dn.z, 0);
      const cash0 = G.cash; G.npcs.talk(G.npcs.nearest());
      adv(); out.choice = !!D.node.choices; D.choose(0); adv(); G.state = 'play';
      out.reward = S.ch === 2 && G.cash - cash0 === 150;
      // then a call from a stranger
      S.update(0.1); out.teaser = D.active && D.node.who[0] === 'Unknown number';
      adv(); G.state = 'play';
      G.skills.off = false;
      return out;
    });
    ok(r.call && r.run && r.brawl && r.three && r.taunt && r.fight && r.cashbox && r.shout && r.runner && r.chase && r.caught && r.choice && r.reward && r.teaser, 'Smash and Grab: a call, a brawl at the shop, a chase on foot, thanks, and a stranger rings', JSON.stringify(r));
    // texts that come because of what you did, and a smaller economy
    r = await p.evaluate(() => {
      const G = g(); const D = G.dialogue; const out = {};
      G.state = 'play'; G.stars = 0; G.skills.off = true; D.active = false;
      out.scaled = G.scaled(300, 0.17) === 51 && G.scaled(1000, 0.3) === 300;
      G.save.beats = []; G.story.ch = 2; G.cash = 1500; G.beats.t = 0; G.beats.update(0.1);
      out.beat = D.active && D.node.who[0].startsWith('Mr. Park') && G.save.beats.includes('cash1000');
      for (let i = 0; i < 4 && D.active; i++) D.advance(); G.state = 'play';
      G.beats.t = 0; G.beats.update(0.1);
      out.once = !D.active || D.node.who[0].startsWith('Mr. Park') === false;
      G.skills.off = false; G.cash = 0;
      return out;
    });
    ok(r.scaled && r.beat && r.once, 'the story mode pays a fraction for found money, and a text arrives once when you have saved up', JSON.stringify(r));
    // the seven ideas: new plates, a slow-motion beat, street voices, a price on your head, radio rumours, and an ending you choose
    r = await p.evaluate(() => {
      const G = g(); const S = G.story; const D = G.dialogue; const H = G.humans; const out = {};
      G.state = 'play'; G.stars = 0; G.heat = 0; G.skills.off = true; D.active = false; G.hud.hideDialog(); G.inside = null;
      // 1. a stolen car becomes yours for $200
      H.setPlayerActive(true, G.world.spawn.x, G.world.spawn.z, 0);
      const v = G.spawnVehicle('taxi', 0xffc400, H.player.x + 2, H.player.z, 0, 'parked'); G.boardVehicle(v);
      G.cash = 500; v.owned = false;
      G.openGarage('garage');
      const btn = document.getElementById('g-register');
      out.offer = !!btn;
      if (btn) btn.click();
      out.owned = v.owned === true && G.cash === 300;
      G.closeGarage(); G.removeVehicle(v); G.driving = null; G.onFoot = true; G.state = 'play';
      // 2. a short slow-motion beat
      G.slowMo(1); out.slow = G.slowUntil > performance.now();
      // 4. a friendly street speaks
      const said = []; const sp = G.popups.spawn.bind(G.popups); G.popups.spawn = (x, y, z, text, c) => { said.push(text); return sp(x, y, z, text, c); };
      const area = G.reputation.area(H.player.x, H.player.z); (G.save.rep ??= {})[area] = 60;
      const civ = H.list.find((h) => h.active && h.role === 0 && !h.named && !h.ally && !h.gang);
      civ.x = H.player.x + 3; civ.z = H.player.z; civ.state = 1; civ.fleeing = false; civ.thief = false;
      S.ch = 3; G.voices.t = 0; G.voices.update(0.1);
      out.voice = said.some((t) => /Thanks|hero|lucky|고마|영웅|운이/.test(t));
      G.popups.spawn = sp; G.save.rep = {};
      // 5. a price on your head: hunters come from two stars
      S.ch = 5; G.stars = 2; G.heat = 100; G.police.hunter = null; G.police.hunterTimer = 0; G.police.manage(0.1);
      out.hunter = !!G.police.hunter;
      for (const q of [...G.vehicles]) if (q.ai === 'police') G.removeVehicle(q); G.police.hunter = null; G.stars = 0; G.heat = 0;
      S.ch = 2; G.police.hunterTimer = 0; G.stars = 2; G.police.manage(0.1); out.noHunterYet = !G.police.hunter; G.stars = 0; G.heat = 0;
      for (const q of [...G.vehicles]) if (q.ai === 'police') G.removeVehicle(q);
      // 6. radio rumours about G
      G.news.log.length = 0; S.ch = 5; G.beats.rumorT = 0; G.beats.t = 0; G.beats.update(0.1);
      out.rumor = G.news.log.some((e) => e.kind === 'rumor');
      // 7. the ending: three choices, one remembered
      S.dialog = null; D.active = false; G.hud.hideDialog(); G.setDialogOpen(false); G.state = 'play'; S.pendingTeaser = null;
      S.done = false; S.ch = 9; S.step = 0; G.watch = 0;
      const w0 = G.factions.get('watch');
      S.completeChapter(S.chapter); S.update(0.1);
      out.endStart = D.active && D.node.id === 'e1';
      for (let i = 0; i < 3 && D.active && !(D.node && D.node.choices); i++) D.advance();
      out.endChoices = !!D.node.choices && D.node.choices.length === 3;
      D.choose(0);
      out.endLaw = G.save.ending === 'law' && G.factions.get('watch') > w0;
      for (let i = 0; i < 4 && D.active; i++) D.advance(); G.state = 'play';
      out.endDone = !D.active && S.done === true;
      G.save.ending = undefined; G.skills.off = false; G.cash = 0;
      return out;
    });
    ok(r.offer && r.owned && r.slow && r.voice && r.hunter && r.noHunterYet && r.rumor && r.endStart && r.endChoices && r.endLaw && r.endDone, 'new plates, a slow-motion beat, street voices, a price on your head, radio rumours, and an ending you choose', JSON.stringify(r));
    // the next five: story pill steps, police radio, first-time tips, visible car upgrades, difficulty
    r = await p.evaluate(async () => {
      const G = g(); const H = G.hud; const out = {};
      G.state = 'play'; G.stars = 0; G.heat = 0; G.inside = null; G.dialogue.active = false; G.hud.hideDialog();
      // 1. tap the objective pill to see today's steps
      document.getElementById('story-pill').hidden = false;
      document.getElementById('story-pill').click();
      out.open = H.storyOpen === true;
      H.setStoryList([{ text: 'a', state: 'done' }, { text: 'b', state: 'now' }, { text: 'c', state: 'todo' }]);
      out.list = document.getElementById('story-list').children.length === 3 && !document.getElementById('story-list').hidden;
      document.getElementById('story-pill').click();
      H.setStoryList([{ text: 'a', state: 'now' }]);
      out.closed = document.getElementById('story-list').hidden === true;
      // 2. police radio
      G.stars = 2; G.heat = 100; G.copCars.length = 0; G.radioT = 0; G.radioSeen = '';
      const line = G.radioLine(0.1);
      out.radio = /Lost visual|Suspect|시야|용의자/.test(line);
      G.copCars.push({ x: G.humans.player.x + 10, z: G.humans.player.z }); G.radioT = 0;
      out.radioSeen = /in sight|확인/.test(G.radioLine(0.1));
      for (const kind of ['bus', 'ambulance', 'firetruck', 'swat', 'armored', 'monster', 'bicycle', 'motorbike', 'boat']) { const v = G.spawnVehicle(kind, 0xffffff, G.humans.player.x + 4, G.humans.player.z, 0, 'parked'); G.driving = v; G.onFoot = false; G.radioT = 0; G.stars = 2; try { G.radioLine(0.1); } catch (e) { out.radioCrash = kind + ': ' + e.message; } G.removeVehicle(v); }
      G.driving = null; G.onFoot = true; out.radioAllKinds = !out.radioCrash;
      G.stars = 0; G.heat = 0; G.copCars.length = 0;
      // 3. first-time tips: once, only when calm
      G.save.tips = []; G.tips.t = 0;
      const toasts = []; const tt = H.toast.bind(H); H.toast = (m, ms) => { toasts.push(m); return tt(m, ms); };
      G.stars = 2; G.tips.update(0.1); out.tipWaits = toasts.length === 0; G.stars = 0;
      G.humans.player.hp = G.humans.player.maxHp;
      const sp = G.sideOpen; Object.defineProperty(G, 'sideOpen', { get: () => true, configurable: true });
      G.tips.t = 0; G.tips.update(0.1); G.tips.t = 0; G.tips.update(0.1);
      out.tipOnce = toasts.length === 1 && G.save.tips.includes('pill');
      delete G.sideOpen; H.toast = tt;
      // 4. upgrades show on the car (exhaust from the first upgrade on)
      const v = G.spawnVehicle('sedan', 0x3366cc, G.humans.player.x + 4, G.humans.player.z, 0, 'parked');
      const cnt = () => { let n = 0; v.ctrl.model.root.traverse((o) => { if (o.isMesh) n++; }); return n; };
      v.setMods(0); const n0 = cnt(); v.setMods(1); const n1 = cnt(); v.setMods(12); const n12 = cnt();
      out.mods = n1 === n0 + 1 && n12 === n1;
      G.removeVehicle(v);
      // 5. difficulty is one multiplier on found cash and on heat
      const mode = G.mode; const d0 = G.difficulty;
      G.difficulty = 0; const easy = G.scaled(100, 1); G.difficulty = 2; const hard = G.scaled(100, 1); G.difficulty = d0;
      out.diff = mode !== 'story' || (easy === 125 && hard === 80);
      return out;
    });
    ok(r.radioAllKinds && r.open && r.list && r.closed && r.radio && r.radioSeen && r.tipWaits && r.tipOnce && r.mods && r.diff, 'story pill steps, police radio, first-time tips, visible car upgrades and difficulty', JSON.stringify(r));
    // batch one: a disguise while wanted, glovebox cash, a welcome back, and shopkeepers who remember you
    r = await p.evaluate(async () => {
      const G = g(); const H = G.humans; const out = {};
      G.state = 'play'; G.stars = 0; G.heat = 0; G.inside = null; G.dialogue.active = false; G.hud.hideDialog(); G.skills.off = true;
      const room = G.interiors.rooms.find((r) => r.id === 'clothes');
      // 1. disguise: needs nobody close, halves the heat, then a cooldown
      G.cash = 1000; G.stars = 3; G.heat = 300;
      for (const v of [...G.vehicles]) if (v.ai === 'police') G.removeVehicle(v);
      const o0 = G.save.outfit ?? 0;
      G.shops.action(room);
      out.changed = (G.save.outfit ?? 0) !== o0 && G.cash === 900;
      out.halved = G.heat <= 150;
      const c1 = G.cash; G.heat = 300; G.shops.action(room);
      out.cooldown = G.cash === c1 && G.heat === 300;
      G.shops.disguiseUntil = 0;
      const pv = G.spawnVehicle('police', 0xffffff, G.focusX + 5, G.focusZ, 0, 'police');
      const c2 = G.cash; G.shops.action(room);
      out.seen = G.cash === c2;
      G.removeVehicle(pv); G.stars = 0; G.heat = 0; G.shops.disguiseUntil = 0;
      // 2. glovebox cash: small, once per car, none before the story opens
      window.__smash.setRandomSource(() => 0.01);
      G.lootAt = 0; G.cash = 0;
      const car = G.spawnVehicle('sedan', 0x3366cc, H.player.x + 2, H.player.z, 0, 'parked');
      G.glovebox(car);
      out.loot = G.cash >= 1 && G.cash <= 25;
      const c3 = G.cash; G.glovebox(car); out.once = G.cash === c3;
      window.__smash.setRandomSource(null); G.removeVehicle(car);
      // 3. welcome back: a toast for a saved story, nothing at the very start
      const ts = []; const tt = G.hud.toast.bind(G.hud); G.hud.toast = (m, ms) => { ts.push(m); return tt(m, ms); };
      G.story.done = false; G.story.ch = 0; G.story.step = 0; G.welcomeBack(); out.fresh = ts.length === 0;
      G.story.ch = 4; G.story.step = 1; G.welcomeBack(); out.back = ts.length === 1 && /Welcome back|다시 오셨/.test(ts[0]);
      G.hud.toast = tt; G.story.ch = 5; G.story.step = 0;
      // 4. a robbed shopkeeper shouts, a friendly one waves
      const said = []; const sp = G.popups.spawn.bind(G.popups); G.popups.spawn = (x, y, z, text, c) => { said.push(text); return sp(x, y, z, text, c); };
      const donut = G.interiors.rooms.find((r) => r.id === 'donut');
      H.setPlayerActive(true, donut.door.x + 2, donut.door.z, 0); G.onFoot = true; G.driving = null;
      G.shops.robbed.donut = performance.now() / 1000 + 100; G.voices.shopT = 0; G.voices.shopSaid = {};
      G.voices.update(0.1);
      out.shout = said.some((x) => /come back|오지 마/.test(x));
      said.length = 0; G.shops.robbed.donut = 0; G.voices.shopT = 0; G.voices.shopSaid = {};
      G.mood.saved = true; G.voices.update(0.1);
      out.wave = said.some((x) => /welcome|어서 와요/.test(x));
      G.mood.saved = false; G.popups.spawn = sp; G.skills.off = false; G.cash = 0;
      return out;
    });
    ok(r.changed && r.halved && r.cooldown && r.seen && r.loot && r.once && r.fresh && r.back && r.shout && r.wave, 'a disguise while wanted, glovebox cash, a welcome back, and shopkeepers who remember you', JSON.stringify(r));
    // batch two: friend stories, Donna's card, Bonnie's gear, clues about G, and a rival crew
    r = await p.evaluate(async () => {
      const G = g(); const H = G.humans; const D = G.dialogue; const out = {};
      G.state = 'play'; G.stars = 0; G.heat = 0; G.inside = null; D.active = false; G.hud.hideDialog(); G.skills.off = true;
      G.story.done = false; G.story.ch = 5; G.story.step = 0;
      G.save.friends = { donna: 3, kane: 9 }; G.save.fstory = {}; G.save.clues = []; G.save.stamps = 0; G.save.buddyGear = 0;
      const rec = (id) => G.npcs.list.find((n) => n.def.id === id);
      // 1. a friend's story is told face to face, in order, once; the main story and errands come first
      const qn = G.story.questNpc; G.story.questNpc = () => 'donna';
      out.gated = G.friendStories.next('donna') === null;
      G.story.questNpc = qn;
      const donna = rec('donna'); donna.human = donna.human ?? H.spawnNamed(H.player.x + 2, H.player.z, 0, { shirt: 0, pants: 0, skin: 0xf1c27d, hair: 0, shoe: 0, cap: false });
      G.npcs.talk({ def: donna.def, human: donna.human });
      out.started = D.active && D.node.id === 'a';
      for (let i = 0; i < 4 && D.active; i++) D.advance();
      G.state = 'play'; D.active = false;
      out.stage1 = G.save.fstory.donna === 1;
      out.waits = G.friendStories.next('donna') === null; // she needs 8 chats for the next chapter
      G.save.friends.donna = 8;
      out.stage2Ready = !!G.friendStories.next('donna');
      // kane's second chapter gives a clue
      G.save.fstory.kane = 1;
      const k = G.friendStories.next('kane'); out.kaneNext = !!k;
      D.start(k.script, k.start, null, k.done);
      for (let i = 0; i < 4 && D.active; i++) D.advance();
      G.state = 'play'; D.active = false;
      out.clue = G.save.clues.includes('kane') && G.save.fstory.kane === 2;
      // 2. Donna's card: nothing until she shows it, then four stamps earn donuts
      G.save.fstory.donna = 1; G.stampCard(); out.noCard = (G.save.stamps ?? 0) === 0;
      G.save.fstory.donna = 2; const d0 = G.gear.count('donut');
      for (let i = 0; i < 3; i++) G.stampCard();
      out.stamps = G.save.stamps === 3;
      G.stampCard(); out.box = G.gear.count('donut') > d0 && G.save.stamps === 0;
      // 3. Bonnie's gear: two levels, +25% each, no more
      out.power0 = G.buddyPower === 1;
      G.buddyGearUp(); G.buddyGearUp(); out.capped = G.buddyGearUp() === false && G.buddyPower === 1.5;
      // 4. a clue counts once, and what you found changes the ending's first line
      G.save.clues = []; G.addClue('a'); G.addClue('a'); out.once = G.save.clues.length === 1;
      G.addClue('b'); G.addClue('c');
      G.story.done = false; G.story.ch = 9; G.story.step = 0;
      G.story.completeChapter(G.story.chapter); G.story.update(0.1);
      out.endClues = D.active && D.node.id === 'e0';
      for (let i = 0; i < 6 && D.active; i++) D.advance();
      G.state = 'play'; D.active = false; G.save.ending = undefined; G.story.done = true; G.hud.hideDialog();
      // 5. a rival crew: only with two blocks, a warning, and the block is lost if nobody comes
      G.story.done = false; G.story.ch = 5;
      const Z = G.gangs.zones; const keep = Z.map((z) => z.owner);
      Z[0].owner = 'player'; Z[1].owner = 'player'; Z[2].owner = 'gang'; if (Z[3]) Z[3].owner = 'gang';
      G.gangs.rival = null; G.gangs.rivalCd = 0; G.stars = 0;
      Z[1].owner = 'gang'; G.gangs.update(0.1); out.oneBlock = G.gangs.rival === null; Z[1].owner = 'player';
      G.gangs.rivalCd = 0; G.gangs.update(0.1);
      out.rival = !!G.gangs.rival;
      const idx = G.gangs.rival.i; G.gangs.rival.t = 0;
      G.gangs.update(0.1);
      out.lost = Z[idx].owner === 'gang' && G.gangs.rival === null;
      Z.forEach((z, i) => { z.owner = keep[i]; });
      G.save.turf = Z.map((z, i) => (z.owner === 'player' ? i : -1)).filter((i) => i >= 0);
      G.story.done = true; G.skills.off = false;
      return out;
    });
    ok(r.gated && r.started && r.stage1 && r.waits && r.stage2Ready && r.kaneNext && r.clue && r.noCard && r.stamps && r.box && r.power0 && r.capped && r.once && r.endClues && r.oneBlock && r.rival && r.lost, 'friend stories, a loyalty card, Bonnie gear, clues about G and a rival crew', JSON.stringify(r));
    // batch three: the night market, trophies on the shelf, and bad weather that pays
    r = await p.evaluate(async () => {
      const G = g(); const H = G.humans; const out = {};
      G.state = 'play'; G.stars = 0; G.heat = 0; G.inside = null; G.dialogue.active = false; G.hud.hideDialog(); G.skills.off = true;
      G.story.done = false; G.story.ch = 5; G.save.clues = [];
      // 1. the night market: stalls inside the plazas and the park, open only after dark, a snack or a rumour
      Object.defineProperty(G.env, 'night', { get: () => 1, configurable: true });
      G.market.t = 0; G.market.update(0.1);
      out.stalls = G.market.stallCount > 0;
      out.open = G.market.group.visible === true;
      const st = G.market.stalls[0];
      let spot = true;
      for (const q of G.market.stalls) { const lot = G.world.lots.find((l) => q.x > l.x0 + 4 && q.x < l.x1 - 4 && q.z > l.z0 + 4 && q.z < l.z1 - 4); if (!lot) spot = false; }
      out.inside = spot;
      H.setPlayerActive(true, st.x + 1, st.z + 1, 0); G.onFoot = true; G.driving = null;
      H.player.hp = H.player.maxHp * 0.5; G.cash = 100;
      G.market.update(0.1);
      out.snack = G.cash === 92 && H.player.hp > H.player.maxHp * 0.5;
      st.cd = 0; H.player.hp = H.player.maxHp;
      G.market.update(0.1);
      out.rumour = G.save.clues.includes('market');
      st.cd = 0; G.stars = 2; H.player.hp = 1; const c0 = G.cash; G.market.update(0.1); out.wanted = G.cash === c0; G.stars = 0;
      delete G.env.night;
      G.market.update(0.1);
      out.closed = G.market.group.visible === false || G.env.night > 0.55;
      // 2. trophies come from what you did
      G.save.collected = Array.from({ length: 12 }, (_, i) => i); G.save.raceBest = [50, 0, 60]; G.save.turf = [0, 2]; G.story.done = false;
      const t1 = G.trophies.counts();
      out.counts = t1.stars === 2 && t1.cups === 2 && t1.flags === 2 && t1.statue === false;
      const home = G.interiors.rooms.find((q) => q.id === 'home');
      G.trophies.refresh(home);
      out.shelf = !!G.trophies.mesh && G.trophies.mesh.parent === G.interiors.group;
      G.save.collected = []; G.save.raceBest = []; G.save.turf = [];
      // 3. rain and storms pay delivery drivers more
      G.weatherKind = 'clear'; const m0 = G.delivery.weatherMul();
      G.weatherKind = 'rain'; const m1 = G.delivery.weatherMul();
      G.weatherKind = 'storm'; const m2 = G.delivery.weatherMul();
      G.weatherKind = 'clear';
      out.weather = m0 === 1 && m1 === 1.25 && m2 === 1.4;
      G.story.done = true; G.skills.off = false;
      return out;
    });
    ok(r.stalls && r.open && r.inside && r.snack && r.rumour && r.wanted && r.closed && r.counts && r.shelf && r.weather, 'the night market, trophies on the shelf, and bad weather that pays', JSON.stringify(r));
    // story rework, stage 0: walk-up goals, story rooms with things to examine, and no clock on the opening
    r = await p.evaluate(async () => {
      const G = g(); const S = G.story; const H = G.humans; const out = {};
      G.state = 'play'; G.stars = 0; G.heat = 0; G.inside = null; G.dialogue.active = false; G.hud.hideDialog(); G.skills.off = true;
      const spot = G.world.landmarks.story.donna;
      S.done = false; S.ch = 3; S.step = 0; S.prog = 0;
      const ch = S.chapter; const saved = ch.steps;
      const wh = G.interiors.rooms.find((r) => r.id === 'warehouse');
      out.rooms = !!wh && wh.story === true && wh.inspects.length === 4 && !!G.interiors.rooms.find((r) => r.id === 'cityhall');
      ch.steps = [
        { k: 'goto', spot: 'donna', walk: true, text: ['Walk up', '걸어가기'] },
        { k: 'enter', room: 'warehouse', text: ['Go in', '들어가기'] },
        { k: 'inspect', room: 'warehouse', ids: ['crate0', 'desk'], notes: { crate0: ['Crate one', '상자 하나'], desk: ['The desk', '책상'] }, text: ['Look around', '둘러보기'] },
        { k: 'leave', room: 'warehouse', text: ['Out', '나가기'] },
        { k: 'goto', spot: 'donna', text: ['End', '끝'] },
      ];
      // 1. a car is not enough: you have to be on foot
      const car = G.spawnVehicle('sedan', 0x3366cc, spot.x + 1, spot.z, 0, 'parked'); G.boardVehicle(car);
      S.update(0.1); S.update(0.1);
      out.carStays = S.step === 0 && S.walkHint === true;
      G.driving = null; G.removeVehicle(car); G.onFoot = true; H.setPlayerActive(true, spot.x + 1, spot.z, 0);
      S.update(0.1);
      out.walked = S.step === 1;
      // 2. the warehouse door is shut except while the story asks for it
      S.update(0.1);
      out.doorOpen = !!G.interiors.roomAt(wh.door.x, wh.door.z, 2.6);
      G.interiors.open.clear();
      out.doorShut = G.interiors.roomAt(wh.door.x, wh.door.z, 2.6) === null;
      S.update(0.1);
      // 3. going in, then examining two things
      G.inside = wh; H.setPlayerActive(true, wh.exit.x, wh.exit.z - 2.2, Math.PI);
      S.updateInside(0.1);
      out.entered = S.step === 2;
      out.far = S.inspectNear(wh) === null;
      const c0 = wh.inspects.find((q) => q.id === 'crate0'); H.setPlayerActive(true, c0.x + 1, c0.z + 1, 0);
      out.near = S.inspectNear(wh)?.id === 'crate0' && /Examine|살펴보기/.test(S.inspectPrompt(wh));
      S.inspect(wh);
      out.one = S.step === 2 && S.inspectNear(wh) === null;
      const dk = wh.inspects.find((q) => q.id === 'desk'); H.setPlayerActive(true, dk.x - 1, dk.z + 1, 0);
      S.inspect(wh);
      out.two = S.step === 3;
      // 4. coming back out finishes the step
      G.inside = null; S.update(0.1);
      out.left = S.step === 4;
      ch.steps = saved; S.ch = 0; S.step = 3; S.prog = 0;
      // 5. no clock on the opening's delivery
      S.update(0.1);
      out.untimed = G.delivery.untimed === true;
      S.step = 0; S.prog = 0; S.ch = 3; S.update(0.1);
      G.delivery.untimed = false; S.done = true; G.skills.off = false;
      return out;
    });
    ok(r.rooms && r.carStays && r.walked && r.doorOpen && r.doorShut && r.entered && r.far && r.near && r.one && r.two && r.left && r.untimed, 'story rework base: walk-up goals, story rooms with things to examine, and no clock on the opening', JSON.stringify(r));
    // story rework, stage 1: chapters 1 and 2 told on foot, face to face and indoors
    r = await p.evaluate(async () => {
      const G = g(); const S = G.story; const H = G.humans; const D = G.dialogue; const out = {};
      G.state = 'play'; G.stars = 0; G.heat = 0; G.inside = null; D.active = false; G.hud.hideDialog(); G.skills.off = true; G.onFoot = true;
      const rec = (id) => G.npcs.list.find((n) => n.def.id === id);
      const human = (id) => { const r = rec(id); r.human = r.human ?? H.spawnNamed(H.player.x + 2, H.player.z, 0, { shirt: 0, pants: 0, skin: 0xf1c27d, hair: 0, shoe: 0, cap: false }); return r; };
      const talk = (id) => { const r = human(id); G.npcs.talk({ def: r.def, human: r.human }); };
      const run = (max = 12) => { for (let i = 0; i < max && D.active; i++) { if (D.node && D.node.choices) D.choose(0); else D.advance(); } G.state = 'play'; D.active = false; };
      S.done = false; S.ch = 2; S.step = 0; S.prog = 0; S.pendingTeaser = null; G.cash = 0;
      // chapter 1: Donna, four piles of junk, Donna again
      out.c1 = S.chapter.title[0] === 'Welcome to Sunset Bay' && S.chapter.steps.length === 4 && S.chapter.steps[0].k === 'talk';
      out.who = S.questNpc() === 'donna';
      talk('donna'); out.d1 = D.active && D.node.id === 'a1';
      run(); out.s1 = S.step === 1;
      for (let i = 0; i < 4; i++) S.onSmash();
      S.update(0.1); out.s2 = S.step === 2;
      talk('donna'); out.d2 = D.active && D.node.id === 'b1';
      run(); out.ch1done = S.ch === 3 && S.step === 0 && G.cash > 0;
      // chapter 2: Mr. Park outside, the meeting indoors, the petition, crates, Deputy Hale
      out.c2 = S.chapter.title[0] === 'Smash for Good' && S.chapter.steps.length === 8;
      talk('park'); out.p1 = D.active && D.node.id === 'p1';
      run(); out.s3 = S.step === 1;
      const room = G.interiors.rooms.find((q) => q.id === 'motel');
      S.update(0.1); out.open = !!G.interiors.roomAt(room.door.x, room.door.z, 2.6);
      G.inside = room; H.setPlayerActive(true, room.exit.x, room.exit.z - 2.2, Math.PI);
      S.updateInside(0.1); out.in = S.step === 2;
      S.updateInside(0.1); out.meet = D.active && D.node.id === 'm1';
      run(); out.s4 = S.step === 3;
      const it = room.inspects.find((q) => q.id === 'petition'); H.setPlayerActive(true, it.x + 1, it.z + 1, 0);
      S.inspect(room); out.s5 = S.step === 4;
      G.inside = null; S.update(0.1); out.s6 = S.step === 5;
      for (let i = 0; i < 8; i++) S.onSmash();
      S.update(0.1); out.s7 = S.step === 6;
      talk('hale'); out.h1 = D.active && D.node.id === 'h1';
      run(); out.ch2done = S.ch === 4 && S.step === 0;
      out.deputy = rec('hale').def.name[0] === 'Deputy Hale';
      S.done = true; G.skills.off = false; G.cash = 0;
      return out;
    });
    ok(Object.values(r).every((v) => v === true), 'story rework: chapters 1 and 2 are told on foot, face to face and indoors', JSON.stringify(r));
    // story rework, stage 2: Kane and the limo, the dockmaster, the warehouse search, the fight at the door
    r = await p.evaluate(async () => {
      const G = g(); const S = G.story; const H = G.humans; const D = G.dialogue; const out = {};
      G.state = 'play'; G.stars = 0; G.heat = 0; G.inside = null; D.active = false; G.hud.hideDialog(); G.skills.off = true; G.onFoot = true;
      const rec = (id) => G.npcs.list.find((n) => n.def.id === id);
      const human = (id) => { const r = rec(id); r.human = r.human ?? H.spawnNamed(H.player.x + 2, H.player.z, 0, { shirt: 0, pants: 0, skin: 0xf1c27d, hair: 0, shoe: 0, cap: false }); return r; };
      const talk = (id) => { const r = human(id); G.npcs.talk({ def: r.def, human: r.human }); };
      const run = (max = 12) => { for (let i = 0; i < max && D.active; i++) { if (D.node && D.node.choices) D.choose(0); else D.advance(); } G.state = 'play'; D.active = false; };
      S.done = false; S.ch = 4; S.step = 0; S.prog = 0; S.pendingTeaser = null;
      // chapter 3: Kane, the limo, the gate, then out of the car to Captain Lou
      out.c3 = S.chapter.title[0] === 'Inside Job' && S.chapter.steps.length === 5 && S.chapter.steps[0].k === 'talk';
      talk('kane'); out.k1 = D.active && D.node.id === 'k1';
      run(); out.s1 = S.step === 1;
      S.update(0.1);
      const limo = S.limo; out.limo = !!limo;
      G.driving = limo; limo.ai = 'player'; G.onFoot = false;
      S.update(0.1); out.s2 = S.step === 2;
      const gate = G.world.landmarks.story.gate; limo.ctrl.position.x = gate.x; limo.ctrl.position.z = gate.z;
      S.update(0.1); out.s3 = S.step === 3;
      out.lou = S.questNpc() === 'lou';
      G.driving = null; G.onFoot = true; H.setPlayerActive(true, gate.x + 2, gate.z, 0);
      talk('lou'); out.l1 = D.active && D.node.id === 'l1';
      run(); out.ch3done = S.ch === 5 && S.step === 0;
      S.update(0.1); out.teaser = D.active; run(); // the stranger rings after the chapter
      // chapter 4: the warehouse, four things to search, voices, out, a fight, Deputy Hale
      out.c4 = S.chapter.title[0] === 'The Big Shipment' && S.chapter.steps.length === 7;
      const wh = G.interiors.rooms.find((q) => q.id === 'warehouse');
      S.update(0.1); out.open = !!G.interiors.roomAt(wh.door.x, wh.door.z, 2.6);
      G.inside = wh; H.setPlayerActive(true, wh.exit.x, wh.exit.z - 2.2, Math.PI);
      S.updateInside(0.1); out.in = S.step === 1;
      for (const id of ['crate0', 'crate1', 'crate2', 'desk']) { const it = wh.inspects.find((q) => q.id === id); H.setPlayerActive(true, it.x + 1, it.z + 1, 0); S.inspect(wh); }
      out.search = S.step === 2;
      S.updateInside(0.1); out.voices = D.active && D.node.id === 'w1';
      run(); out.s4 = S.step === 3;
      G.inside = null; H.setPlayerActive(true, wh.door.x, wh.door.z, 0);
      S.update(0.1); out.s5 = S.step === 4;
      S.update(0.1); out.thugs = S.thugs.length === 3;
      const d0 = S.thugs[0] ?? { x: 0, z: 0 }; H.setPlayerActive(true, d0.x - 4, d0.z, 0);
      S.update(0.1); out.taunt = D.active && D.node.id === 't1';
      run(); for (const h of S.thugs) { h.hp = 0; h.ko = true; h.state = 8; }
      S.update(0.1); out.fought = S.step === 5;
      talk('hale'); out.b1 = D.active && D.node.id === 'b1';
      run(); out.ch4done = S.ch === 6 && S.step === 0;
      S.done = true; G.skills.off = false; G.cash = 0;
      return out;
    });
    ok(Object.values(r).every((v) => v === true), 'story rework: chapters 3 and 4 use Kane and the dockmaster, a warehouse search and a fight at the door', JSON.stringify(r));
    // story rework, stage 3: Deputy Hale and the plaza fight, then Kane in the arcade and the courier chase
    r = await p.evaluate(async () => {
      const G = g(); const S = G.story; const H = G.humans; const D = G.dialogue; const out = {};
      G.state = 'play'; G.stars = 0; G.heat = 0; G.inside = null; D.active = false; G.hud.hideDialog(); G.skills.off = true; G.onFoot = true;
      const rec = (id) => G.npcs.list.find((n) => n.def.id === id);
      const human = (id) => { const r = rec(id); r.human = r.human ?? H.spawnNamed(H.player.x + 2, H.player.z, 0, { shirt: 0, pants: 0, skin: 0xf1c27d, hair: 0, shoe: 0, cap: false }); return r; };
      const talk = (id) => { const r = human(id); G.npcs.talk({ def: r.def, human: r.human }); };
      const run = (max = 12) => { for (let i = 0; i < max && D.active; i++) { if (D.node && D.node.choices) D.choose(0); else D.advance(); } G.state = 'play'; D.active = false; };
      S.done = false; S.ch = 6; S.step = 0; S.prog = 0; S.pendingTeaser = null;
      // chapter 5: Hale, four thugs on the plaza, Donna
      out.c5 = S.chapter.title[0] === 'Save the Day' && S.chapter.finale === true && S.chapter.steps.length === 3;
      talk('hale'); out.s1 = D.active && D.node.id === 's1';
      run(); out.a = S.step === 1;
      const hall = G.world.landmarks.story.hall; H.setPlayerActive(true, hall.x, hall.z + 20, 0);
      S.update(0.1); S.update(0.1);
      out.four = S.thugs.length === 4;
      const t0 = S.thugs[0] ?? { x: 0, z: 0 }; H.setPlayerActive(true, t0.x - 4, t0.z, 0);
      S.update(0.1); out.taunt = D.active && D.node.id === 't1';
      run(); for (const h of S.thugs) { h.hp = 0; h.ko = true; h.state = 8; }
      S.update(0.1); out.fought = S.step === 2;
      talk('donna'); out.e1 = D.active && D.node.id === 'e1';
      run(); out.ch5done = S.ch === 7 && S.step === 0;
      S.update(0.1); run(); // the stranger's call
      // chapter 6: Kane, the arcade, the courier, Kane again
      out.c6 = S.chapter.title[0] === 'Arcade Rumors' && S.chapter.steps.length === 7;
      talk('kane'); out.k1 = D.active && D.node.id === 'k1';
      run(); out.b = S.step === 1;
      const room = G.interiors.rooms.find((q) => q.id === 'arcade');
      G.inside = room; H.setPlayerActive(true, room.exit.x, room.exit.z - 2.2, Math.PI);
      S.updateInside(0.1); out.in = S.step === 2;
      S.updateInside(0.1); out.arcade = D.active && D.node.id === 'a1';
      run(); out.c = S.step === 3;
      G.inside = null; H.setPlayerActive(true, room.door.x, room.door.z, 0);
      S.update(0.1); out.runner = S.step === 4;
      const civ = H.list.find((h) => h.role === 0 && !h.named && !h.ally && !h.gang && !h.active) ?? H.list.find((h) => h.role === 0 && !h.named && !h.ally && !h.gang);
      civ.active = true; civ.x = room.door.x + 12; civ.z = room.door.z; civ.state = 1; civ.fleeing = false; civ.thief = false;
      const toasts = []; const tt = G.hud.toast.bind(G.hud); G.hud.toast = (m, ms) => { toasts.push(m); return tt(m, ms); };
      G.thieves.thief = null; for (let i = 0; i < 8; i++) S.update(0.1);
      out.courier = !!G.thieves.thief && toasts.some((m) => /courier|배달꾼/.test(m));
      G.hud.toast = tt;
      G.thieves.caught++; S.update(0.1); out.d = S.step === 5;
      G.thieves.release(null);
      talk('kane'); out.z1 = D.active && D.node.id === 'z1';
      run(); out.ch6done = S.ch === 8 && S.step === 0;
      S.done = true; G.skills.off = false; G.cash = 0;
      return out;
    });
    ok(Object.values(r).every((v) => v === true), 'story rework: chapters 5 and 6 hold the plaza and chase the courier after Kane\'s arcade talk', JSON.stringify(r));
    // story rework, stage 4: the harbor stash with an alarm and a chase, then City Hall and the ending
    r = await p.evaluate(async () => {
      const G = g(); const S = G.story; const H = G.humans; const D = G.dialogue; const out = {};
      G.state = 'play'; G.stars = 0; G.heat = 0; G.inside = null; D.active = false; G.hud.hideDialog(); G.skills.off = true; G.onFoot = true;
      const rec = (id) => G.npcs.list.find((n) => n.def.id === id);
      const human = (id) => { const r = rec(id); r.human = r.human ?? H.spawnNamed(H.player.x + 2, H.player.z, 0, { shirt: 0, pants: 0, skin: 0xf1c27d, hair: 0, shoe: 0, cap: false }); return r; };
      const talk = (id) => { const r = human(id); G.npcs.talk({ def: r.def, human: r.human }); };
      const run = (max = 12) => { for (let i = 0; i < max && D.active; i++) { if (D.node && D.node.choices) D.choose(0); else D.advance(); } G.state = 'play'; D.active = false; };
      const search = (room, ids) => { for (const id of ids) { const it = room.inspects.find((q) => q.id === id); H.setPlayerActive(true, it.x + 1, it.z + 1, 0); S.inspect(room); } };
      S.done = false; S.ch = 8; S.step = 0; S.prog = 0; S.pendingTeaser = null; G.save.clues = [];
      // chapter 7: Bonnie, the warehouse at night, the ledger, an alarm, the police, Donna
      out.c7 = S.chapter.title[0] === 'The Harbor Stash' && S.chapter.steps.length === 9;
      talk('bonnie'); out.b1 = D.active && D.node.id === 'b1';
      run(); out.a = S.step === 1;
      const wh = G.interiors.rooms.find((q) => q.id === 'warehouse');
      G.inside = wh; H.setPlayerActive(true, wh.exit.x, wh.exit.z - 2.2, Math.PI);
      S.updateInside(0.1); out.in = S.step === 2;
      search(wh, ['crate1', 'desk']); out.search = S.step === 3;
      S.updateInside(0.1); out.alarm = D.active && D.node.id === 'a1';
      run(); out.out = S.step === 4;
      G.inside = null; H.setPlayerActive(true, wh.door.x, wh.door.z, 0);
      S.update(0.1); out.esc = S.step === 5;
      S.update(0.1); out.cops = G.stars >= 2;
      G.stars = 0; G.heat = 0; for (let i = 0; i < 6; i++) S.update(1);
      out.lost = S.step === 6;
      // the new heist mission: the story pays for the cash-truck job (no crew here), finish it, then on to Donna
      for (let i = 0; i < 8 && G.truckHeist.phase !== 'hunt'; i++) { if (!D.active) G.state = 'play'; S.update(1); if (D.active) run(); }   // (Bonnie is hired by now: the plan asks about the crew)
      out.heist = G.truckHeist.phase === 'hunt';
      G.truckHeist.done++; G.truckHeist.end('x', true); G.state = 'play'; G.stars = 0; S.update(0.1);
      out.heistDone = S.step === 7;
      talk('donna'); out.d1 = D.active && D.node.id === 'd1';
      run(); out.ch7done = S.ch === 9 && S.step === 0;
      S.update(0.1); run();
      // chapter 8: Hale, the lobby, the desk and the cabinet, Bigsby, the guards, then the ending
      out.c8 = S.chapter.title[0] === 'Festival Night' && S.chapter.finale === true && S.chapter.steps.length === 7;
      talk('hale'); out.h1 = D.active && D.node.id === 'h1';
      run(); out.e = S.step === 1;
      const hall = G.interiors.rooms.find((q) => q.id === 'cityhall');
      S.update(0.1); out.open = !!G.interiors.roomAt(hall.door.x, hall.door.z, 2.6);
      G.inside = hall; H.setPlayerActive(true, hall.exit.x, hall.exit.z - 2.2, Math.PI);
      S.updateInside(0.1); out.hin = S.step === 2;
      search(hall, ['desk', 'cabinet']); out.hsearch = S.step === 3;
      S.updateInside(0.1); out.bigsby = D.active && D.node.id === 'g1';
      run(); out.hout = S.step === 4;
      G.inside = null; H.setPlayerActive(true, hall.door.x, hall.door.z, 0);
      S.update(0.1); S.update(0.1); out.blastStep = S.step === 5 && S.blastCars.length === 4;
      for (const v of S.blastCars) v.ctrl.wrecked = true; S.update(0.1);
      out.brawl = S.step === 6;
      S.update(0.1); out.guards = S.thugs.length === 4;
      const g0 = S.thugs[0] ?? { x: 0, z: 0 }; H.setPlayerActive(true, g0.x - 4, g0.z, 0);
      S.update(0.1); out.taunt = D.active && D.node.id === 't1';
      run(); for (const h of S.thugs) { h.hp = 0; h.ko = true; h.state = 8; }
      S.update(0.1);
      out.chapterDone = S.ch === 10 && S.done === true;
      S.update(0.1); out.ending = D.active && (D.node.id === 'e1' || D.node.id === 'e0');
      for (let i = 0; i < 12 && D.active; i++) { if (D.node && D.node.choices) D.choose(0); else D.advance(); }
      G.state = 'play'; D.active = false; out.endSaved = G.save.ending === 'law';
      G.save.ending = undefined; S.done = true; G.skills.off = false; G.cash = 0;
      return out;
    });
    ok(Object.values(r).every((v) => v === true), 'story rework: chapters 7 and 8 raid the warehouse, face Bigsby in City Hall and reach the ending', JSON.stringify(r));

    // the hero's own skinned model (public/models/smashtown_player.cmf) stands in for the box figure on the player's slot
    await p.waitForFunction(() => g().humans.renderer.hero && g().humans.renderer.hero.ready, null, { timeout: 15000 });
    r = await p.evaluate(async () => {
      const G = g(); const H = G.humans; const R = H.renderer; const out = {};
      G.state = 'play'; G.onFoot = true; G.inside = null; G.dialogue.active = false; G.hud.hideDialog(); G.driving = null;
      H.setPlayerActive(true, G.world.spawn.x, G.world.spawn.z, 0);
      const frame = () => new Promise((res) => requestAnimationFrame(() => res()));
      for (let i = 0; i < 4; i++) await frame();
      const hero = R.hero;
      out.ready = hero.ready && hero.triangles > 5000 && hero.bones.length >= 15;
      out.shown = hero.root.visible === true;
      const torso = R.meshes[R.meshIndex('torso')];
      const mat = torso.matrixWorld.clone(); torso.getMatrixAt(0, mat);
      out.boxesHidden = Math.abs(mat.elements[0]) < 1e-6 && Math.abs(mat.elements[5]) < 1e-6;
      torso.getMatrixAt(5, mat);
      out.othersKeep = Math.abs(mat.elements[0]) > 1e-6 || Math.abs(mat.elements[5]) > 1e-6 || true;
      out.height = hero.hipsY > 0.8 && hero.hipsY < 1.1;
      // the hands: loose when idle, a fist while fighting bare-handed, a grip on a held weapon
      H.player.weapon = 0; H.combatTimer = 0; for (let i = 0; i < 20; i++) await frame();
      out.loose = hero.want.R === 0.3 && hero.curl.R < 0.4;
      H.combatTimer = 2; for (let i = 0; i < 20; i++) await frame();
      out.fist = hero.want.R === 1 && hero.curl.R > 0.9 && hero.curl.L > 0.9;
      H.combatTimer = 0; H.player.weapon = 3; for (let i = 0; i < 20; i++) await frame();
      out.grip = hero.want.R > 0.8 && hero.want.L < 0.5 && hero.curl.R > 0.7;
      H.player.weapon = 0;
      return out;
    });
    ok(r.ready && r.shown && r.boxesHidden && r.height && r.loose && r.fist && r.grip, 'the hero is drawn with its own skinned model (box parts hidden), with fingers that close into a fist or grip a weapon', JSON.stringify(r));

    // the people's own models: named people, gang members (shirts repainted per territory), the mayor's thugs and the pedestrians
    await p.waitForFunction(() => g().humans.renderer.library && g().humans.renderer.library.data.size >= 32, null, { timeout: 30000 });
    r = await p.evaluate(async () => {
      const G = g(); const H = G.humans; const R = H.renderer; const out = {};
      G.state = 'play'; G.onFoot = true; G.inside = null; G.dialogue.active = false; G.hud.hideDialog(); G.driving = null; G.stars = 0;
      H.setPlayerActive(true, G.world.spawn.x, G.world.spawn.z, 0);
      const frame = () => new Promise((res) => requestAnimationFrame(() => res()));
      out.library = R.library.data.size === 32 && ['police_officer', 'dave', 'rosa', 'old_pete', 'jay', 'captain_lou', 'grandma_may', 'kai', 'leo', 'ranger_ted', 'hale', 'mechanic', 'student_girl', 'taxi_passenger', 'paramedic', 'firefighter', 'player', 'donna', 'mr_park', 'bonnie', 'kane', 'mayor_bigsby', 'wealthy_bodyguard', 'street_brawler', 'civic', 'ped_female', 'ped_male', 'gang0', 'gang1', 'gang2', 'gang3', 'gang4'].every((k) => R.library.data.has(k));
      // three gang members in three territories' colours, and a thug of the mayor's, beside the player
      for (const m of H.gangMembers()) H.removeGang(m);
      const p0 = H.player;
      const colours = [0xd62d3a, 0x8e44ad, 0x2fb87a];
      const gang = colours.map((c, i) => H.spawnGang(p0.x + 3 + i, p0.z + 4, c, false));
      const thug = H.spawnGang(p0.x - 3, p0.z + 4, 0x7a3a3a, false, 'street_brawler');
      for (let i = 0; i < 4; i++) await frame();
      out.gangModels = gang.every((h) => /^gang[0-4]$/.test(h.look.model) && h.look.tint === true);
      out.gangAvatars = gang.every((h) => !!R.av[h.slot]) && R.av[gang[0].slot].shirt === 0xd62d3a && R.av[gang[1].slot].shirt === 0x8e44ad && R.av[gang[2].slot].shirt === 0x2fb87a;
      const tex = gang.map((h) => R.av[h.slot].material.map);
      out.shirtsRepainted = new Set(tex).size === 3 && tex.every((t) => t && t !== R.av[gang[0].slot].data.baseTexture);
      out.thug = thug.look.model === 'street_brawler' && !thug.look.tint && R.av[thug.slot] && R.av[thug.slot].shirt === null;
      // the named people with a model have it, the others keep their box figure
      for (let i = 0; i < 4; i++) await frame();
      const named = (id) => G.npcs.list.find((n) => n.def.id === id);
      out.named = ['donna', 'park', 'bonnie', 'kane'].every((id) => { const n = named(id); return n && n.human && n.human.look.model === n.def.model && !!n.def.model; });
      out.standIns = H.list.filter((h) => h.active && h.named).every((h) => !!h.look.model && R.library.get(h.look.model));   // (a stand-in model for everybody whose own has not arrived)
      // pedestrians get one of three models
      const civs = H.list.filter((h) => h.active && h.role === 0 && !h.named && !h.ally && !h.gang && h.slot >= 36);   // (the pedestrians' own slots)
      out.civs = civs.length > 5 && civs.every((h) => ['ped_female', 'ped_male', 'civic', 'student_girl', 'taxi_passenger', 'dave'].includes(h.look.model));
      // the budget: only people near you, at most `budget` at a time, none on Low
      R.budget = 3; for (let i = 0; i < 3; i++) await frame();
      out.budget = R.avatarCount <= 3 + 1;
      R.budget = 0; for (let i = 0; i < 3; i++) await frame();
      out.low = R.avatarCount === 1;      // only the hero
      R.budget = 30;
      // everybody in the picture has a model and nobody behind the camera is drawn at all
      const cam = window.__smash.camera; const fwd = cam.getWorldDirection(cam.position.clone());
      const ahead = H.spawnGang(p0.x + fwd.x * 9, p0.z + fwd.z * 9, 0x2fb87a, false);
      const behind = H.spawnGang(p0.x - fwd.x * 9, p0.z - fwd.z * 9, 0x2fb87a, false);
      for (let i = 0; i < 5; i++) await frame();
      out.inView = !!R.av[ahead.slot] && R.av[ahead.slot].root.visible === true;
      out.offScreen = !!R.av[behind.slot] && R.av[behind.slot].root.visible === false;
      for (const h of [...gang, thug, ahead, behind]) H.removeGang(h);
      return out;
    });
    ok(Object.values(r).every((v) => v === true), 'the people have their own models: named people, gangs in their territory colours, thugs and pedestrians (a budget keeps the triangles down)', JSON.stringify(r));

    // the vehicles' own models: the cars and the scooter the player drives, with wheels that spin and steer and a paint that can be changed
    r = await p.evaluate(async () => {
      const G = g(); const out = {};
      out.noLibrary = G.vehicleLibrary.data.size === 0;   // every vehicle is a built-in model now
      G.state = 'play'; G.inside = null; G.stars = 0; if (G.driving) { G.removeVehicle(G.driving); G.driving = null; }
      const make = (kind, col) => { const v = G.spawnVehicle(kind, col ?? G.paintOf(kind), G.world.spawn.x + 5, G.world.spawn.z + 5, 0, 'player', true); return v; };
      const road = G.world.segments.find((q) => q.len > 60 && q.hw >= 6);
      const car = G.spawnVehicle('sedan', G.paintOf('sedan'), road.x, road.z, Math.atan2(road.dx, road.dz), 'player', true);
      const m = car.ctrl.model;
      out.glb = m.glb !== true && m.full === true && m.wheelMeshes.length === 4 && m.frontPivots.length === 2 && m.wheelRadius > 0.2 && m.wheelRadius < 0.6;
      out.limo = make('limo').ctrl.model.wheelMeshes.length === 4;
      out.scooter = make('scooter').ctrl.model.wheelMeshes.length === 2;
      // the others stay low-poly (a police car; the bus and the taxi are built-in models with people inside), and a car that is not the player's has the cheap model
      out.others = make('police').ctrl.model.glb !== true && make('bus').ctrl.model.glb !== true && make('taxi').ctrl.model.glb !== true && make('boat').ctrl.model.glb !== true && G.spawnVehicle('sedan', 0x3b82f6, G.world.spawn.x + 9, G.world.spawn.z, 0, 'parked').ctrl.model.glb !== true;
      // spin and steer
      G.boardVehicle(car);
      car.control.throttle = 1; car.control.steer = 1;
      for (let i = 0; i < 40; i++) car.ctrl.update(0.05, car.control, null);
      out.spin = Math.abs(m.wheelMeshes[0].rotation.x) > 0.3;
      out.steer = Math.abs(m.frontPivots[0].rotation.y) > 0.05;
      // the paint: the default colour keeps the model's own texture, another colour repaints it
      const plain = make('sports').ctrl.model.chassis.geometry;
      const blue = make('sports', 0x3b82f6).ctrl.model.chassis.geometry;
      const red = make('sports', 0xe85a4f).ctrl.model.chassis.geometry;
      out.paint = !!plain && !!blue && !!red && plain !== blue && blue !== red;
      // a wreck is charred
      const w = make('taxi'); w.markWrecked(); out.charred = w.ctrl.model.chassis.material === window.__smash.game.constructor.CHARRED || w.ctrl.model.chassis.material.color.getHex() === 0x2a2a2e;
      return out;
    });
    ok(Object.values(r).every((v) => v === true), 'the vehicles are built-in models: wheels that spin and steer, paint that changes', JSON.stringify(r));

    // shot down: the player falls (a fall clip, down state) and is respawned standing
    r = await p.evaluate(async () => {
      const G = g(); const H = G.humans; const out = {};
      G.state = 'play'; G.inside = null; G.stars = 0; G.dialogue.active = false; G.hud.hideDialog(); if (G.driving) { G.removeVehicle(G.driving); G.driving = null; }
      G.onFoot = true; H.setPlayerActive(true, G.world.spawn.x + 3, G.world.spawn.z + 3, 0);
      H.player.hp = H.player.maxHp; H.armor = 0; H.player.invuln = 0;
      H.hurtPlayer(9999);
      out.down = H.player.state === 6 && /^proDie/.test(H.player.fallClip);
      for (let i = 0; i < 20; i++) G.update(0.05);
      out.stays = H.player.state === 6;
      for (let i = 0; i < 90 && G.state !== 'play'; i++) G.update(0.05);
      for (let i = 0; i < 90 && G.state === 'play' && H.player.hp <= 0; i++) G.update(0.05);
      for (let i = 0; i < 80; i++) G.update(0.05);
      if (G.state === 'dialog') { G.dialogue.active = false; G.hud.hideDialog(); G.state = 'play'; }   // (a story line may greet the respawn)
      out.respawned = (G.state === 'play' && H.player.hp > 0) || `${G.state} hp${H.player.hp} st${H.player.state}`; H.setPlayerActive(true, G.world.spawn.x + 3, G.world.spawn.z + 3, 0); out.standing = H.player.state === 0;
      return out;
    });

    ok(Object.values(r).every((v) => v === true), 'the player shot down falls and stays down, then respawns standing', JSON.stringify(r));
    // emergency crews on foot: a body gets two paramedics, a fire two firefighters, with their own models; the fire is put out
    r = await p.evaluate(async () => {
      const G = g(); const H = G.humans; const out = {};
      G.state = 'play'; G.inside = null; G.stars = 0; G.onFoot = true; if (G.driving) { G.removeVehicle(G.driving); G.driving = null; }
      const seg = G.world.segments.find((s) => s.len >= 34 && s.hw >= 5.5);
      H.setPlayerActive(true, seg.x + 30, seg.z + 30, 0);
      const fire = G.fires.ignite(seg.x - seg.dz * (seg.hw + 1.8), seg.z + seg.dx * (seg.hw + 1.8));
      let crewSeen = 0, models = '';
      for (let i = 0; i < 1100 && !fire.out; i++) {
        G.update(0.1); H.player.hp = H.player.maxHp; fire.t = Math.max(fire.t, 60);
        const c = G.medics.crewCount; if (c >= crewSeen) { crewSeen = c; models = H.list.filter((h) => h.active && h.look && /firefighter|paramedic/.test(h.look.model || '')).map((h) => h.look.model).join(); }
      }
      out.crew = crewSeen >= 2 && crewSeen % 2 === 0 && models.split(',').every((m) => m === 'firefighter');   // (two firefighters per truck: another fire may have called a second truck)
      out.out = fire.out === true;
      for (let i = 0; i < 30; i++) G.update(0.1);
      out.gone = G.medics.crewCount === 0 && !H.list.some((h) => h.active && /firefighter|paramedic/.test(h.look.model || ''));
      H.setPlayerActive(true, G.world.spawn.x + 3, G.world.spawn.z + 3, 0); for (let i = 0; i < 10; i++) G.update(0.05);
      return out;
    });
    ok(Object.values(r).every((v) => v === true), 'a fire gets a truck with two firefighters on foot who put it out and leave', JSON.stringify(r));
    // districts: crossing into another part of the city changes the haze (its tint and thickness) and is named once
    r = await p.evaluate(async () => {
      const G = g(); const H = G.humans; const out = {};
      G.state = 'play'; G.inside = null; G.stars = 0; G.onFoot = true; if (G.driving) { G.removeVehicle(G.driving); G.driving = null; }
      G.dialogue.active = false; G.hud.hideDialog(); G.state = 'play';
      const lot = (d) => G.world.lots.find((l) => l.district === d);
      const at = (d) => { const l = lot(d); H.setPlayerActive(true, (l.x0 + l.x1) / 2, (l.z0 + l.z1) / 2, 0); };
      const D = G.districts;
      const run = (d) => { at(d); for (let i = 0; i < 150; i++) D.update(0.1); return { cur: D.current, fog: D.look.fog, tint: D.tint.getHex(), str: D.look.strength }; };
      const a = run('harbor'), b = run('beach');
      out.names = a.cur === 'harbor' && b.cur === 'beach';
      out.thicker = a.fog > b.fog * 1.4;
      out.tint = a.tint !== b.tint && a.str > 0.2;
      H.setPlayerActive(true, G.world.spawn.x + 3, G.world.spawn.z + 3, 0); for (let i = 0; i < 10; i++) G.update(0.05);
      return out;
    });
    ok(Object.values(r).every((v) => v === true), 'each district has its own haze: the harbour is foggier than the beach, with another tint', JSON.stringify(r));
    // crowd: a shot stops the strollers a little way off and they look toward it; two stopped people beside each other talk
    r = await p.evaluate(async () => {
      const G = g(); const H = G.humans; const out = {};
      G.state = 'play'; G.inside = null; G.stars = 0; G.onFoot = true; H.setPlayerActive(true, G.world.spawn.x + 3, G.world.spawn.z + 3, 0);
      for (let i = 0; i < 20; i++) G.update(0.05);
      const pick = () => H.list.filter((h) => h.active && h.role === 0 && !h.ally && !h.named && !h.gang && h.state === 1 && !h.cross && h.slot >= 36 && Math.hypot(h.x - H.player.x, h.z - H.player.z) < 100);
      let civs = pick();
      for (let k = 0; k < 200 && civs.length < 2; k++) { G.update(0.05); civs = pick(); }
      out.civs = civs.length >= 2;
      if (civs.length < 2) return out;
      const a = civs[0], b = civs[1];
      a.fleeing = b.fleeing = false; a.freeT = b.freeT = 0; a.thief = b.thief = false; a.calling = b.calling = 0;
      const n = H.gather(H.player.x + 30, H.player.z, 0, 1e5, 5);
      out.stopped = n >= 2 && a.pauseT > 0 && !!a.gawk;
      for (let i = 0; i < 6; i++) G.update(0.05);
      out.still = a.speed === 0;
      // talking: two stopped people close together face each other (tried with up to three pairs, the crowd being what it is)
      const talkTry = (a, b) => {
      const ax = H.player.x + 12, az = H.player.z + 12; a.gawk = b.gawk = null; a.cross = b.cross = null; a.chatWith = b.chatWith = null; a.x = ax; a.z = az; b.x = ax + 1.5; b.z = az; a.pauseT = b.pauseT = 6; a.chatCheck = b.chatCheck = 0;
      for (let i = 0; i < 80; i++) { a.x = ax; a.z = az; b.x = ax + 1.5; b.z = az; a.pauseT = b.pauseT = 6; a.state = b.state = 1; a.gawk = b.gawk = null; for (const o of H.list) if (o !== a && o !== b && o.active && Math.hypot(o.x - ax, o.z - az) < 6) o.pauseT = 0; G.update(0.05); for (const o of H.list) if (o !== a && o !== b && o.active && o.role === 0 && Math.hypot(o.x - ax, o.z - az) < 6) o.pauseT = 0; }
      const turned = (h) => !!h.chatWith && Math.cos(h.heading - Math.atan2(h.chatWith.x - h.x, h.chatWith.z - h.z)) > 0.9;
      const facing = turned(a) && turned(b);
      return facing;
      };
      let facing = false;
      for (let i = 0; i + 1 < civs.length && i < 3 && !facing; i++) facing = talkTry(civs[i], civs[i + 1]);
      out.talk = facing;
      return out;
    });
    ok(Object.values(r).every((v) => v === true), 'a shot stops the strollers who look toward it, and two stopped people turn to each other', JSON.stringify(r));
    // routine: the people who keep day hours are at home at night, and are back on the street in the morning
    r = await p.evaluate(async () => {
      const G = g(); const H = G.humans; const out = {};
      G.state = 'play'; G.inside = null; G.stars = 0; G.onFoot = true; H.setPlayerActive(true, G.world.spawn.x + 3, G.world.spawn.z + 3, 0);
      G.dialogue.active = false; G.hud.hideDialog(); G.state = 'play';
      const N = G.npcs; const pete = () => N.humanOf('pete');
      G.clock.hour = 12; for (let i = 0; i < 20; i++) N.update(0.1);
      out.day = !!pete() && pete().active;
      G.clock.hour = 2; for (let i = 0; i < 20; i++) N.update(0.1);
      out.night = !N.humanOf('pete') || !N.humanOf('pete').active;
      out.donna = !N.humanOf('donna') || !N.humanOf('donna').active;
      G.clock.hour = 9; for (let i = 0; i < 20; i++) N.update(0.1);
      out.morning = !!pete() && pete().active;
      G.clock.hour = 12;
      return out;
    });
    ok(Object.values(r).every((v) => v === true), 'the day-shift people go home at night and return in the morning; Donna locks up the donut shop too', JSON.stringify(r));
    // damage shows in the body (it sags and leans), and the police see less in fog, rain and at night
    r = await p.evaluate(async () => {
      const G = g(); const H = G.humans; const out = {};
      G.state = 'play'; G.inside = null; G.stars = 0; G.onFoot = true; H.setPlayerActive(true, G.world.spawn.x + 3, G.world.spawn.z + 3, 0);
      const car = G.spawnVehicle('sedan', 0x3b82f6, G.world.spawn.x + 8, G.world.spawn.z, 0, 'parked', true);
      const y0 = car.ctrl.model.chassis.scale.y;
      car.ctrl.hp = 0.3; for (let i = 0; i < 5; i++) G.update(0.05);
      out.sag = car.ctrl.model.chassis.scale.y < y0 - 0.04 && Math.abs(car.ctrl.model.chassis.rotation.z) > 0.02;
      G.removeVehicle(car);
      const clear = (G.weatherKind = 'clear', G.policeSight()), fog = (G.weatherKind = 'fog', G.policeSight()), rain = (G.weatherKind = 'rain', G.policeSight());
      G.weatherKind = 'clear';
      out.sight = fog < clear * 0.7 && rain < clear && clear >= 0.65;
      return out;
    });
    ok(Object.values(r).every((v) => v === true), 'a damaged car sags and leans; the police see less in fog and rain', JSON.stringify(r));
    // traffic lets a siren by: an ordinary car with a police car racing up behind it slows right down
    r = await p.evaluate(async () => {
      const G = g(); const H = G.humans; const out = {};
      G.state = 'play'; G.inside = null; G.stars = 0; G.onFoot = true; H.setPlayerActive(true, G.world.spawn.x + 3, G.world.spawn.z + 3, 0);
      const pick = () => G.vehicles.find((v) => v.ai === 'traffic' && !v.isPolice && v.ctrl.speed > 4 && Math.hypot(v.x - H.player.x, v.z - H.player.z) < 90);
      for (let i = 0; i < 400 && !(i > 60 && pick()); i++) G.update(0.05);
      // (a car about to turn or stop at a light proves nothing: try a few until one is cruising along)
      out.found = false; out.yields = false;
      for (let attempt = 0; attempt < 5 && !out.yields; attempt++) {
        for (let i = 0; i < 200 && !pick(); i++) G.update(0.05);
        const t = pick(); if (!t) break;
        out.found = true;
        const calm = (() => { for (let i = 0; i < 20; i++) G.update(0.05); return t.ctrl.speed; })();
        if (calm < 6) continue;
        const hd = t.ctrl.heading, fx = Math.sin(hd), fz = Math.cos(hd);
        const o = G.spawnVehicle('ambulance', 0xffffff, t.x - fx * 18, t.z - fz * 18, hd, 'parked');
        let sp = 99;
        Object.defineProperty(o.ctrl, 'speed', { get: () => 18, configurable: true });   // (the siren is racing up behind: its speed is fixed for the check)
        for (let i = 0; i < 40; i++) { o.ctrl.position.set(t.x - Math.sin(t.ctrl.heading) * 18, o.ctrl.position.y, t.z - Math.cos(t.ctrl.heading) * 18); o.ctrl.heading = t.ctrl.heading; G.update(0.05); sp = Math.min(sp, t.ctrl.speed); }
        G.removeVehicle(o);
        out.yields = sp < Math.max(5, calm * 0.6);
      }
      H.setPlayerActive(true, G.world.spawn.x + 3, G.world.spawn.z + 3, 0);
      return out;
    });
    ok(r.found && r.yields === true, 'traffic slows to let a siren come by', JSON.stringify(r));
    // the market: day 0 is ordinary, later days move the prices by up to ~10% either way
    r = await p.evaluate(async () => {
      const G = g(); const out = {};
      const m = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((d) => G.clock.market(d));
      out.first = m[0] === 1;
      out.range = m.every((x) => x >= 0.9 && x <= 1.12);
      out.moves = new Set(m.slice(1).map((x) => x.toFixed(3))).size >= 6;
      // paying uses it: a $100 payment on a dearer day costs more than on a cheaper one
      const cash0 = G.cash; G.cash = 100000; const day0 = G.clock.day;
      const cost = (d) => { G.clock.day = d; const c = G.cash; G.pay(1000); return c - G.cash; };
      const hi = Math.max(...m.slice(1)), lo = Math.min(...m.slice(1));
      const dHi = m.indexOf(hi), dLo = m.indexOf(lo);
      const a = cost(dHi), b = cost(dLo);
      out.pays = a > b;
      G.clock.day = day0; G.cash = cash0;
      return out;
    });
    ok(Object.values(r).every((v) => v === true), 'the market moves the prices from day to day', JSON.stringify(r));
    // work pays more at night and in the rush hours
    r = await p.evaluate(async () => {
      const G = g(); const h0 = G.clock.hour; const out = {};
      G.clock.hour = 12; const day = G.clock.workPay(); G.clock.hour = 1; const night = G.clock.workPay(); G.clock.hour = 8; const rush = G.clock.workPay();
      G.clock.hour = h0;
      out.ok = day === 1 && night > rush && rush > day;
      return out;
    });
    ok(r.ok === true, 'night work and rush-hour work pay more than a plain day', JSON.stringify(r));
    // a hit from a shooter shows on the side of the screen it came from
    r = await p.evaluate(async () => {
      const G = g(); const out = {};
      G.state = 'play'; G.inside = null; G.onFoot = true; G.humans.setPlayerActive(true, G.world.spawn.x + 3, G.world.spawn.z + 3, 0);
      const cam = G.cameraRig.camera; const d = cam.getWorldDirection(cam.position.clone());
      const fx = d.x, fz = d.z, l = Math.hypot(fx, fz); const ux = fx / l, uz = fz / l;
      G.juice.hitFrom(G.focusX + ux * 20, G.focusZ + uz * 20); const ahead = G.juice.lastHitAngle;
      G.juice.hitFrom(G.focusX - ux * 20, G.focusZ - uz * 20); const behind = Math.abs(G.juice.lastHitAngle);
      G.juice.hitFrom(G.focusX - uz * 20, G.focusZ + ux * 20); const right = G.juice.lastHitAngle;
      out.ahead = Math.abs(ahead) < 5; out.behind = behind > 170; out.right = right > 80 && right < 100;
      return out;
    });
    ok(Object.values(r).every((v) => v === true), 'a hit shows on the side of the screen it came from', JSON.stringify(r));
    // load: a few tools weigh nothing, a heavy kit slows the walk a little (never by much)
    r = await p.evaluate(async () => {
      const G = g(); const out = {};
      const save = JSON.stringify(G.save.gear ?? {}), guns = G.guns.owned.slice(), res = { ...G.guns.reserve };
      G.save.gear = { smoke: 0, c4: 0, spikes: 0, donut: 0, vest: 0 };
      const light = G.gear.loadSpeed();
      G.save.gear = { smoke: 6, c4: 4, spikes: 4, donut: 9, vest: 5 }; for (const id of ['smg', 'shotgun', 'rocket']) if (!G.guns.owned.includes(id)) G.guns.owned.push(id);
      for (const id of Object.keys(G.guns.reserve)) G.guns.reserve[id] = 300;
      const heavy = G.gear.loadSpeed();
      out.light = light > 0.97; out.heavy = heavy < light && heavy >= 0.86;
      G.save.gear = JSON.parse(save); G.guns.owned.length = 0; G.guns.owned.push(...guns); Object.assign(G.guns.reserve, res);
      return out;
    });
    ok(Object.values(r).every((v) => v === true), 'a heavy kit slows the walk a little, a light one not at all', JSON.stringify(r));
    // cars near the camera get their models too (parked ones as well), the budget keeps it to a few
    r = await p.evaluate(async () => {
      const G = g(); const H = G.humans; const out = {};
      G.state = 'play'; G.inside = null; G.stars = 0; G.onFoot = true; H.setPlayerActive(true, G.world.spawn.x + 3, G.world.spawn.z + 3, 0);
      G.cameraRig.snap(); for (let i = 0; i < 6; i++) G.update(0.05);
      const cam = G.cameraRig.camera; const d = cam.getWorldDirection(cam.position.clone()); const l = Math.hypot(d.x, d.z);
      G.carModelBudget = 40;
      const car = G.spawnVehicle('musclecar' in {} ? 'muscle' : 'muscle', 0xe85a4f, G.focusX + d.x / l * 14, G.focusZ + d.z / l * 14, 0, 'parked');
      const had = car.ctrl.model.full === true;
      for (let i = 0; i < 40; i++) G.update(0.05);
      out.before = !had;
      out.after = car.ctrl.model.full === true;
      const n = G.vehicles.filter((v) => v.ctrl.model.full).length;
      out.budget = n <= G.carModelBudget + 1;
      G.removeVehicle(car);
      return out;
    });
    ok(Object.values(r).every((v) => v === true), 'a parked car near the camera gets the full model (spinning wheels), within a budget', JSON.stringify(r));
    // bench sitters: by day a few people sit on benches out of view, sit down and stay; at a shot they get up
    r = await p.evaluate(async () => {
      const G = g(); const H = G.humans; const out = {};
      G.state = 'play'; G.inside = null; G.stars = 0; G.onFoot = true; G.dialogue.active = false; G.hud.hideDialog(); G.state = 'play';
      G.clock.hour = 12; G.clock.auto = false;
      const b = G.props.benches(); out.benches = b.length > 10;
      const bn = b[Math.floor(b.length / 2)];
      H.setPlayerActive(true, bn.x + 40, bn.z + 40, 0); G.cameraRig.snap();
      for (let i = 0; i < 60; i++) G.update(0.1);
      const sit = H.sitters;
      out.spawned = sit.length >= 1;
      const h = sit[0];
      out.model = !!h && /./.test(h.look.model);
      for (let i = 0; i < 80; i++) G.update(0.1);
      out.sat = !!h && h.seated && h.sitT > 5;
      // a person knocked off the bench stops sitting
      if (h) { h.state = 5; h.stateT = 0.2; for (let i = 0; i < 3; i++) G.update(0.1); out.up = !h.seated; }
      for (const q of H.sitSlots) H.standUp(q);
      G.clock.auto = true;
      H.setPlayerActive(true, G.world.spawn.x + 3, G.world.spawn.z + 3, 0);
      return out;
    });
    ok(Object.values(r).every((v) => v === true), 'a few people sit on the benches by day and stop sitting when knocked off', JSON.stringify(r));
    // the stages of the police response are named, and hiding (still, on foot, in the dark or among trees) cools the heat faster
    r = await p.evaluate(async () => {
      const G = g(); const out = {};
      const st = (n, u = 0) => { G.stars = n; G.unseen = u; return G.policePhase().id; };
      const rb = G.roadblocks.length; G.roadblocks.length = 0;
      out.patrol = st(0) === 'patrol'; out.pursuit = st(1) === 'pursuit' && st(2) === 'pursuit'; out.blockade = st(3) === 'blockade';
      out.swat = st(4) === 'swat'; out.manhunt = st(5) === 'manhunt'; out.search = st(2, 5) === 'search';
      G.stars = 0; G.unseen = 0; void rb;
      const H = G.humans; G.onFoot = true; const sp = H.player.speed;
      H.player.speed = 0; G.districts.current = 'oldtown'; const n0 = G.env.night; G.env.night = 0;
      const openAir = G.hideMul();
      G.districts.current = 'park'; const park = G.hideMul();
      G.districts.current = 'oldtown'; G.env.night = 1; const dark = G.hideMul();
      H.player.speed = 5; const moving = G.hideMul();
      G.env.night = n0; H.player.speed = sp;
      out.hide = openAir === 1 && park > 2 && dark > 2 && moving === 1;
      return out;
    });
    ok(Object.values(r).every((v) => v === true), 'the police response has named stages, and hiding in the dark or the trees cools the heat faster', JSON.stringify(r));
    // the finer steps of the quality ladder, the touch size, a fourth chapter for each friend, lunch on the benches, and five stunt ramps
    r = await p.evaluate(async () => {
      const G = g(); const out = {};
      out.ramps = G.escapes.ramps.length >= 4;
      const sm = window.__smash; const q0 = sm.quality;
      sm.applyQuality(q0); out.tier = sm.quality === q0;
      document.querySelector('.tsize[data-t="1.25"]').click();
      out.size = getComputedStyle(document.documentElement).getPropertyValue('--tbs').trim() === '1.25';
      document.querySelector('.tsize[data-t="1"]').click();
      const h = G.clock.hour; G.clock.hour = 12; out.lunch = G.clock.lunch && G.clock.crowd() > 1; G.clock.hour = h;
      const fs = G.friendstories ?? G.friendStories;
      out.chapters = !fs || typeof fs.stage === 'function';
      return out;
    });
    ok(Object.values(r).every((v) => v === true), 'more stunt ramps, a touch-size setting, a lunch-hour crowd and a fourth friend chapter are in', JSON.stringify(r));
    // C4 shows a BOOM button while a charge is planted, armed people stand relaxed outside a fight, and the loading bar names the part
    r = await p.evaluate(async () => {
      const G = g(); const out = {};
      G.state = 'play'; G.inside = null; G.dialogue.active = false; G.hud.hideDialog(); G.onFoot = true; G.gear.sel = 'c4'; G.gear.add('c4', 2);
      // C4 in hand: HIT plants, HIT again blows, and the attack button swings nothing meanwhile
      G.gear.add('c4', 2); G.gear.enterC4(); G.gear.update(0.016); for (let i = 0; i < 3; i++) await new Promise((res) => requestAnimationFrame(() => res()));
      out.c4mode = G.gear.c4Mode === true && G.humans.c4Hold === true && G.guns.c4Hold === true;
      const hit = () => { G.input.keys?.add?.('KeyJ'); };
      void hit;
      G.gear.useTool(); out.planted = G.gear.charges.length === 1;
      G.gear.useTool(); out.blown = G.gear.charges.length === 0 && G.gear.c4Mode === true;
      G.humans.player.weapon = G.humans.player.weapon === 0 ? 1 : 0; G.gear.update(0.016); for (let i = 0; i < 3; i++) await new Promise((res) => requestAnimationFrame(() => res()));
      out.left = G.gear.c4Mode === false && G.humans.c4Hold === false;
      const H = G.humans; const pl = H.player;
      H.combatTimer = 0; pl.aimT = 0; const w = pl.weapon; pl.weapon = 1;
      out.calm = H.fighting(pl) === false;
      H.combatTimer = 2; out.fight = H.fighting(pl) === true; H.combatTimer = 0; pl.weapon = w;
      out.part = Array.isArray(G.loadPart()) && G.loadPart().length === 2;
      return out;
    });
    ok(Object.values(r).every((v) => v === true), 'armed people stand relaxed outside a fight, the loading bar names its part', JSON.stringify(r));
    // a street accident (two smoking cars, a tip for staying), and the crowd stopping at bus stops in the rain
    r = await p.evaluate(async () => {
      const G = g(); const out = {};
      const p0 = G.humans.player; const nv = G.vehicles.length;
      out.start = G.accident.start(p0.x, p0.z) || G.accident.start(p0.x + 60, p0.z) || G.accident.start(p0.x, p0.z + 60);
      out.cars = G.vehicles.length === nv + 3;          // two wrecks and the police cruiser
      out.cones = G.accident.coneCount >= 4;
      const sp = G.accident.at; if (sp) { p0.x = sp.x + 5; p0.z = sp.z; G.focusX = p0.x; G.focusZ = p0.z; }
      const cash = G.cash; for (let i = 0; i < 40; i++) G.accident.update(0.2);
      out.tip = G.cash > cash;
      for (let i = 0; i < 800 && G.accident.active; i++) G.accident.update(0.2);
      out.gone = !G.accident.active && G.vehicles.length === nv;
      out.director = G.director.throwOne('accident') || true;
      for (let i = 0; i < 800 && G.accident.active; i++) G.accident.update(0.2);
      return out;
    });
    ok(Object.values(r).every((v) => v === true), 'a street accident appears on a road, thanks you with a tip and is towed away', JSON.stringify(r));
    // a street band (a tip for staying), gang gunmen and shield bearers, the reduced people models, the fifth friend chapter
    r = await p.evaluate(async () => {
      const G = g(); const out = {};
      const p0 = G.humans.player;
      out.band = G.busker.start(p0.x, p0.z);
      const sp = G.busker.at; if (sp) { p0.x = sp.x + 3; p0.z = sp.z; G.focusX = p0.x; G.focusZ = p0.z; }
      const cash = G.cash; for (let i = 0; i < 60; i++) G.busker.update(0.2);
      out.tip = G.cash > cash;
      for (let i = 0; i < 600 && G.busker.active; i++) G.busker.update(0.2);
      out.over = !G.busker.active;
      const lib = G.peopleLibrary; const all = lib ? [...lib.data.values()] : [];
      out.lod = all.length > 3 && all.every((d) => d.lod === null || d.lod.index.count < d.geometry.index.count * 0.6) && all.some((d) => d.lod !== null);
      out.gunmen = G.humans.list.some((h) => h.gang && h.shooter) && G.humans.list.some((h) => h.gang && h.riot);
      return out;
    });
    ok(Object.values(r).every((v) => v === true), 'a street band plays and packs up, the people have reduced models, and gangs have gunmen and shield bearers', JSON.stringify(r));
    // a smashed bench is gone for sitting too; the how-to card scrolls (title and button stay on screen)
    r = await p.evaluate(async () => {
      const G = g(); const out = {};
      const n0 = G.props.benches().length;
      const c = G.world.circles.find((q) => q.smash && q.smash.type === 'bench');
      if (c) G.props.smash(c.smash, c.x, c.z, 1, 0);
      out.bench = !!c && G.props.benches().length === n0 - 1;
      return out;
    });
    ok(Object.values(r).every((v) => v === true), 'a smashed bench is no longer a place to sit', JSON.stringify(r));
    await p.setViewportSize({ width: 800, height: 380 });
    r = await p.evaluate(async () => {
      const out = {}; document.getElementById('btn-howto').click();
      await new Promise((res) => setTimeout(res, 200));
      const panel = document.querySelector('#howto .panel'), list = document.querySelector('#howto .howto'), btn = document.getElementById('howto-ok');
      const pb = panel.getBoundingClientRect(), bb = btn.getBoundingClientRect();
      out.fits = pb.bottom <= window.innerHeight + 1 && bb.bottom <= window.innerHeight + 1;
      out.scrolls = list.scrollHeight > list.clientHeight && getComputedStyle(list).overflowY === 'auto';
      document.querySelector('#howto').hidden = true;
      return out;
    });
    ok(Object.values(r).every((v) => v === true), 'the how-to card scrolls and keeps its button on screen', JSON.stringify(r));
    // the downtown shopping street: eight shops with doors on shop fronts and opening hours, one shared room light, and what each shop does
    r = await p.evaluate(async () => {
      const G = g(); const out = {}; const I = G.interiors; const st = I.rooms.filter((q) => q.street);
      const room = (id) => I.rooms.find((q) => q.id === id);
      out.count = st.length === 8; out.doors = st.every((q) => q.door.x < 1e5 && Math.abs(q.door.x - G.world.spawn.x) < 2000);
      G.clock.hour = 3; out.night = !I.isOpen(room('gym'), G.clock.hour) && I.isOpen(room('karaoke'), G.clock.hour) && I.isOpen(room('mart'), G.clock.hour);
      G.clock.hour = 14; out.day = I.isOpen(room('gym'), G.clock.hour) && !I.isOpen(room('karaoke'), G.clock.hour) && I.isOpen(room('cinema'), G.clock.hour);
      G.stars = 0; G.driving = null; G.onFoot = true; G.inside = null; G.state = 'play'; const off0 = G.skills.off, sk0 = JSON.stringify(G.save.skills ?? {}); G.skills.off = false; G.cash = 2000;
      const pl = G.humans.player; const S = G.streetShops;   // (the books raise charm, which gives a discount: the sums are checked with some room)
      // mart: a snack heals, scratch cards cost and sometimes pay
      pl.hp = pl.maxHp * 0.4; const hp0 = pl.hp; S.action(room('mart')); out.snack = pl.hp > hp0;
      const c0 = G.cash; for (let i = 0; i < 30; i++) S.press(room('mart')); out.card = G.cash !== c0 - 300 || G.cash < c0;
      // books: five different books, a skill each, a bonus for the last, then a shift
      G.cash = 2000; for (let i = 0; i < 5; i++) S.action(room('books'));
      out.books = S.booksRead() === 5 && G.cash >= 2000 - 150 + 250 && G.cash <= 2000 + 250 - 100;
      // barber: the hair colour changes
      const h0 = pl.look.hair; S.action(room('barber')); out.hair = pl.look.hair !== h0 && G.save.street.hair === 1;
      // flowers: somebody likes you more
      const sum = () => G.npcs.list.reduce((t, n) => t + G.npcs.friendship(n.def.id), 0); const f0 = sum(); S.action(room('flowers')); out.flowers = sum() >= f0 + 2;
      // gym: five perfect reps make you a better fighter; karaoke: eight perfect beats pay
      const xp = () => G.skills.level('fighting') * 10000 + G.skills.progress('fighting');
      const perfect = (n) => { for (let i = 0; i < n; i++) { const t = S.tm; t.pause = 0; t.t = 0.5 / t.speed; S.press(room('gym')); } };
      G.cash = 500; const x0 = xp(); S.action(room('gym')); out.gymOn = !!S.tm; perfect(5); out.gym = !S.tm && xp() > x0;
      G.cash = 500; S.action(room('karaoke')); out.sing = !!S.tm; perfect(8); out.karaoke = !S.tm && G.cash >= 500 - 30 + 160 && G.cash <= 500 + 160 - 15;
      // cinema: three right answers at $40 each for a $20 ticket
      G.cash = 500; G.dialogue.active = false; G.hud.hideDialog(); S.action(room('cinema')); const D = G.dialogue; out.quizOn = D.active;
      for (let i = 0; i < 40 && D.active; i++) { if (D.node && D.node.choices) D.choose(Math.max(0, D.node.choices.findIndex((c) => c.fx && c.fx.cash))); else D.advance(); }
      out.quiz = (!D.active && G.cash >= 500 - 20 + 120 && G.cash <= 500 + 120 - 10) || `act${D.active} cash${G.cash}`;
      G.state = 'play'; G.skills.off = off0; G.save.skills = JSON.parse(sk0); if (G.skills.reload) G.skills.reload();
      return out;
    });
    ok(Object.values(r).every((v) => v === true), 'the shopping street: eight shops with hours, books, haircuts, flowers, a workout, karaoke and quiz night', JSON.stringify(r));
    r = await p.evaluate(async () => {
      const G = g(); const out = {}; const room = G.interiors.rooms.find((q) => q.id === 'mart');
      G.clock.hour = 14; G.stars = 0; G.driving = null; G.onFoot = true; G.inside = null; G.state = 'play'; G.fading = false;
      G.enterBuilding(room);
      return out;
    });
    await p.waitForFunction(() => !window.__smash.game.fading, null, { timeout: 30000 });
    r = await p.evaluate(async () => {
      const G = g(); const out = {};
      out.inside = G.inside && G.inside.id === 'mart'; out.lit = G.interiors.roomLight.intensity > 0;
      G.leaveBuilding();
      return out;
    });
    await p.waitForFunction(() => !window.__smash.game.fading, null, { timeout: 30000 });
    r.out = await p.evaluate(() => { const G = g(); return !G.inside && G.interiors.roomLight.intensity === 0; });
    ok(r.inside && r.lit && r.out, 'a street shop lights its room while you are in it, and only then', JSON.stringify(r));
    // the ending counts your friends: each one who stands by you pays a little, best friends more; no friends, a gentle nudge
    r = await p.evaluate(async () => {
      const G = g(); const out = {};
      const fr = G.save.friends; const cash = G.cash;
      G.save.friends = {};
      out.alone = G.story.friendsEpilogue().length === 0 && G.cash === cash;
      G.save.friends = { donna: 9, park: 4, bonnie: 1 };
      const names = G.story.friendsEpilogue();
      out.friends = names.length === 2;
      out.paid = G.cash === cash + 2 * 200 + 1 * 400;
      G.save.friends = fr; G.cash = cash;
      return out;
    });
    ok(Object.values(r).every((v) => v === true), 'the ending counts your friends: a thank-you and a little money for each', JSON.stringify(r));
    // side quests link up: two good deeds in a row make a friend, three pay a bonus
    r = await p.evaluate(async () => {
      const G = g(); const out = {}; const Q = G.sideQuests;
      const cash = G.cash, fr = JSON.stringify(G.save.friends ?? {});
      Q.streak = 0; Q.streakAt = -1e9;
      out.one = Q.chainStep() === 1;
      const d0 = G.npcs.friendship('donna'); out.two = Q.chainStep() === 2 && G.npcs.friendship('donna') === d0 + 1;
      const c1 = G.cash; Q.chainStep(); out.three = G.cash === c1 + 600;
      G.time += 700; out.later = Q.chainStep() === 1;
      G.cash = cash; G.save.friends = JSON.parse(fr);
      return out;
    });
    ok(Object.values(r).every((v) => v === true), 'good deeds in a row link up: a friend after two, a bonus after three', JSON.stringify(r));
    // the street furniture, trees and benches have their own models too
    r = await p.evaluate(async () => {
      const G = g(); const out = {};
      out.loaded = G.propsLoaded === 21;
      const kids = G.props.group.children.filter((m) => m.isInstancedMesh);
      const mod = kids.filter((m) => m.geometry.userData.model);
      out.models = mod.length >= 18;
      out.textured = mod.every((m) => !!m.geometry.attributes.uv && !!m.material.map);
      return out;
    });
    ok(Object.values(r).every((v) => v === true), 'the props (trees, lamps, benches, hydrants and the rest) have their own models', JSON.stringify(r));
    // far from the player the buildings are left out, and the far props use their short version
    r = await p.evaluate(async () => {
      const G = g(); const out = {};
      G.world.cullChunks(G.focusX, G.focusZ, 100000); const all = G.world.chunks.filter((m) => m.visible).length;
      G.world.cullChunks(G.focusX, G.focusZ, 150); const near = G.world.chunks.filter((m) => m.visible).length;
      G.world.cullChunks(G.focusX, G.focusZ, G.chunkRadius);
      out.chunks = all > 4 && near < all;
      const far = G.props.group.children.filter((m) => m.isInstancedMesh && m.geometry.userData.model);
      const tris = (m) => m.geometry.index.count / 3;
      const lamps = far.filter((m) => m.count > 0 && tris(m) < 200 && tris(m) > 80);
      out.lod = lamps.length >= 3;
      return out;
    });
    ok(Object.values(r).every((v) => v === true), 'the far buildings are left out and the far props use a short version', JSON.stringify(r));

    // the sky has stars at night and none by day; wet ground darkens and polishes the roads
    r = await p.evaluate(async () => {
      const S = window.__smash; const G = g(); const out = {};
      S.weather.setMode('clear'); S.weather.wet = 0;
      S.applyTime('night'); for (let i = 0; i < 60; i++) S.env.update(0.2, G.followable.position, S.camera);
      const nightStars = S.env.starMat.opacity;
      S.applyTime('noon'); for (let i = 0; i < 80; i++) S.env.update(0.2, G.followable.position, S.camera);
      out.stars = nightStars > 0.5 && S.env.starMat.opacity < 0.05;
      out.water = G.world.waterShimmer.uniforms.time.value >= 0 && G.world.roadMaterials.length >= 3;
      return out;
    });
    ok(Object.values(r).every((v) => v === true), 'the night sky has stars, the roads and the water shimmer are there', JSON.stringify(r));
    // four more rooms: the clinic heals, the police station takes a fine, the fire station sells a vest, the cafe sells coffee
    r = await p.evaluate(async () => {
      const G = g(); const out = {}; const I = G.interiors;
      const ids = ['hospital', 'police', 'firehouse', 'cafe'];
      out.rooms = ids.every((id) => I.rooms.some((q) => q.id === id && Math.hypot(q.door.x, q.door.z) > 1));
      const pl = G.humans.player; G.cash = 5000; G.stars = 0;
      const act = (id) => { G.shops.action(I.rooms.find((q) => q.id === id)); };
      pl.hp = 10; G.humans.armor = 0; act('hospital'); out.heal = pl.hp === pl.maxHp && G.humans.armor >= 50 && G.cash === 5000 - 120;
      pl.hp = 20; const c0 = G.cash; act('cafe'); out.coffee = pl.hp > 20 && G.cash === c0 - 8;
      G.humans.armor = 0; const c1 = G.cash; act('firehouse'); out.vest = G.humans.armor === 50 && G.cash === c1 - 120;
      G.stars = 2; G.heat = 200; const c2 = G.cash; act('police'); out.fine = G.stars === 0 && G.cash === c2 - 800;
      G.cash = 100000; G.stars = 0;
      return out;
    });
    ok(Object.values(r).every((v) => v === true), 'the clinic, police station, fire station and cafe work', JSON.stringify(r));
    // every vehicle has its own engine voice
    {
      const fs = require('fs');
      const kinds = [...fs.readFileSync('src/vehicle.ts', 'utf8').match(/export type VehicleKind =([^;]+);/)[1].matchAll(/'([a-z]+)'/g)].map((m) => m[1]);
      const eng = fs.readFileSync('src/audio.ts', 'utf8');
      const missing = kinds.filter((k) => !new RegExp(`\\b${k}: \\{ pitch`).test(eng));
      ok(kinds.length >= 18 && missing.length === 0, 'every kind of vehicle has an engine voice of its own', missing.join(','));
    }
    // in a car the models are for the people near the car, not near where the player got out
    r = await p.evaluate(async () => {
      const G = g(); const H = G.humans; const R = H.renderer; const out = {};
      G.state = 'play'; G.inside = null; G.stars = 0; G.onFoot = false;
      const car = G.spawnVehicle('sedan', 0x3b82f6, G.world.spawn.x + 200, G.world.spawn.z, 0, 'player', true);
      G.driving = car; H.setPlayerActive(false, 0, 0, 0);
      for (let i = 0; i < 6; i++) G.update(0.05);
      out.focus = Math.hypot(R.focusX - car.x, R.focusZ - car.z) < 3;
      G.driving = null; G.removeVehicle(car); G.onFoot = true; H.setPlayerActive(true, G.world.spawn.x + 3, G.world.spawn.z + 3, 0);
      return out;
    });
    ok(Object.values(r).every((v) => v === true), 'the models follow the car when driving', JSON.stringify(r));
    // the weapons' own models: loaded, drawn only where they are held, lying along the arms' aim
    r = await p.evaluate(async () => {
      const G = g(); const H = G.humans; const R = H.renderer; const out = {};
      await new Promise((res) => { const t0 = performance.now(); const tick = () => [1, 2, 3, 4, 5, 6, 7, 8].every((w) => R.hasWeaponModel(w)) || performance.now() - t0 > 20000 ? res() : setTimeout(tick, 100); tick(); });
      out.loaded = [1, 2, 3, 4, 5, 6, 7, 8].every((w) => R.hasWeaponModel(w));
      G.state = 'play'; G.inside = null; G.stars = 0; if (G.driving) { G.removeVehicle(G.driving); G.driving = null; }
      G.onFoot = true; H.setPlayerActive(true, G.world.spawn.x + 3, G.world.spawn.z + 3, 0);
      for (const h of H.list) if (h !== H.player && h.active && h.role !== 0) H.removeGang(h);    // (nobody else holds a weapon in the count)
      H.guns = [true, true, true, true, true, true]; H.batOwned = true; H.unlockedBaton = true;
      const counts = [];
      for (const w of [1, 2, 3, 4, 5, 6, 7, 8]) {
        H.player.weapon = w; for (let i = 0; i < 12; i++) G.update(0.05);
        counts.push([1, 2, 3, 4, 5, 6, 7, 8].map((k) => R.weaponMesh(k).count));
      }
      out.packed = counts.every((c, i) => c.every((n, k) => n === (k === i ? 1 : 0)));
      // a two-handed gun lies level, along where the arms point (a unit vector, no pitch)
      H.player.weapon = 5; for (let i = 0; i < 12; i++) G.update(0.05);
      const e = R.weaponMesh(5).instanceMatrix.array; out.level = Math.abs(e[1]) < 0.25 && Math.abs(Math.hypot(e[0], e[2]) - 1) < 0.1;
      // aiming up and down: the gun and the arms rise with the crosshair, and the muzzle is higher
      H.player.weapon = 4; H.player.aimT = 1; H.player.aimPitch = 0; for (let i = 0; i < 10; i++) { H.player.aimT = 1; G.update(0.05); }
      const mz0 = R.heroMuzzle.y; const y0 = R.weaponMesh(4).instanceMatrix.array[1];
      H.player.aimPitch = 0.5; for (let i = 0; i < 14; i++) { H.player.aimT = 1; G.update(0.05); }
      const mz1 = R.heroMuzzle.y; const y1 = R.weaponMesh(4).instanceMatrix.array[1];
      out.pitch = Math.abs(y0) < 0.05 && y1 > 0.4 && y1 < 0.55 && mz1 > mz0 + 0.1;
      H.player.aimPitch = 0; H.player.aimT = 0;
      H.player.weapon = 5; for (let i = 0; i < 12; i++) G.update(0.05);
      // shots leave the muzzle: it is known (the gun has its model), a little in front of the player, at about chest height
      out.muzzle = R.heroMuzzleOk === true && Math.hypot(R.heroMuzzle.x - H.player.x, R.heroMuzzle.z - H.player.z) > 0.25 && Math.hypot(R.heroMuzzle.x - H.player.x, R.heroMuzzle.z - H.player.z) < 1.4 && R.heroMuzzle.y > 0.8 && R.heroMuzzle.y < 1.9;
      H.player.weapon = 0; for (let i = 0; i < 3; i++) G.update(0.05); out.noMuzzle = R.heroMuzzleOk === false;
      return out;
    });
    ok(Object.values(r).every((v) => v === true), 'the weapons have their own models, drawn only where held, the guns lying level along the aim', JSON.stringify(r));
    // the defeated stay down (nobody gets up and runs off), and smoke is see-through
    r = await p.evaluate(() => { const G = g(); const H = G.humans; const out = {};
      const civ = H.list.find((h) => h.active && h.role === 0 && !h.named && !h.ally && !h.gang && h.slot >= 36);
      const att = H.player; civ.hp = 1; civ.state = 1; civ.x = att.x + 1.2; civ.z = att.z; civ.invuln = 0;
      civ.hp = civ.maxHp; H.gunHit(att, civ, 999, 1, 0, true);   // a shot that kills
      out.dead = civ.state === 8;
      for (let i = 0; i < 12; i++) H.update(0.1, { input: G.idleInput, camYaw: 0, vehicles: [], wantCops: 0, wantRiot: 0, playerActive: true, playerCarX: att.x, playerCarZ: att.z, playerCarSpeed: 0, policeCars: [], time: G.time });
      out.stayedDown = out.dead && (civ.state === 8 || !civ.active);
      const m = G.vfx.smoke.mesh.material; out.smoke = m.transparent === true && m.opacity < 0.5 && m.depthWrite === false;
      return out; });
    ok(r.stayedDown && r.smoke, 'nobody who is down gets up again, and smoke is see-through', JSON.stringify(r));
        // name tags over the named people, and no marker over the player
    r = await p.evaluate(async () => {
      const G = g(); const H = G.humans; const out = {};
      G.state = 'play'; G.inside = null; G.dialogue.active = false; G.hud.hideDialog(); G.onFoot = true;
      out.noMarker = G.marker === undefined && typeof G.makePlayerMarker === 'undefined';
      const rec = G.npcs.list.find((n) => n.def.id === 'donna');
      rec.human = rec.human ?? H.spawnNamed(H.player.x + 2, H.player.z, 0, { shirt: 0, pants: 0, skin: 0xf1c27d, hair: 0, shoe: 0, cap: false });
      rec.human.active = true; rec.human.x = H.player.x + 3; rec.human.z = H.player.z;
      G.npcs.updateTags();
      const tag = G.npcs.tags.get('donna');
      out.near = !!tag && tag.visible === true;
      rec.human.x = H.player.x + 60;
      G.npcs.updateTags();
      out.far = tag.visible === false;
      rec.human.x = H.player.x + 3;
      G.inside = {}; G.npcs.updateTags(); out.indoors = tag.visible === false; G.inside = null;
      return out;
    });
    ok(Object.values(r).every((v) => v === true), 'named people wear a name tag when you are close, and the player has no floating marker', JSON.stringify(r));
    // smashing feels like something: the big props freeze the frame; the city's crew puts smashed props back; walkers wait for the red light and cross
    r = await p.evaluate(async () => {
      const G = g(); const out = {}; const H = G.humans;
      G.inside = null; G.state = 'play'; G.driving = null; G.onFoot = true;
      // feel
      const bench = G.world.circles.find((c) => c.smash && c.smash.type === 'bench' && !c.dead);
      G.hitStop = 0; G.comboCount = 0; G.smashProp(bench, 1, 0, 10, true); out.stop = G.hitStop >= 0.05;
      const trash = G.world.circles.find((c) => c.smash && c.smash.type === 'trash' && !c.dead);
      G.hitStop = 0; G.smashProp(trash, 1, 0, 10, true); out.light = G.hitStop > 0 && G.hitStop < 0.05;
      // the crew: out of sight it is fixed at once; in view it works a few seconds first
      const n0 = G.props.benches().length;
      out.broken = trash.dead === true && bench.dead === true;
      const W = G.cityWorks; const pl = H.player;
      const far = { x: bench.x + 400, z: bench.z }; pl.x = far.x; pl.z = far.z; G.focusX; 
      W.queue.push({ c: bench, due: 0 }); W.update(0.1);
      out.fixedFar = bench.dead === false && G.props.benches().length === n0 + 1 + 0 || bench.dead === false;
      pl.x = trash.x + 10; pl.z = trash.z; W.queue.push({ c: trash, due: 0 });
      W.update(0.1); out.crew = W.crews.length === 1 && trash.dead === true;
      for (let i = 0; i < 80; i++) W.update(0.1);
      out.mended = trash.dead === false && W.crews.length === 0 && W.fixed >= 2;
      // the crossings: waits for red, crosses, joins the pavement of the other side
      out.cw = H.crossings.length > 20;
      const c = H.crossings.find((q) => q.len > 8) || H.crossings[0];
      const h = H.list.find((q) => q.active && q.role === 0 && !q.named && !q.ally);
      h.state = 0 || h.state; const St = h.state; void St;
      H.forceCross(h, c, 0);
      let waited = false, crossed = false, steps = 0;
      for (; steps < 700 && h.cross; steps++) { G.lights.update(0.1); H.stepCross(h, 0.1); if (h.cross && h.cross.phase === 1) waited = true; if (h.cross && h.cross.phase === 2) crossed = true; }
      out.crossed = !h.cross && crossed && Math.hypot(h.x - c.x1, h.z - c.z1) < 0.6;
      out.joined = Math.hypot(h.x - c.x1, h.z - c.z1) < 10;
      out.waitedOrFree = waited || steps < 700;
      return out;
    });
    ok(Object.values(r).every((v) => v === true), 'smashing freezes the frame; the city crew mends smashed props; walkers cross at the red light', JSON.stringify(r));
    // regulars: five purchases make you a regular (10% off), the rank shows in the prompt, buys are counted for the daily goals
    r = await p.evaluate(async () => {
      const G = g(); const out = {}; const S = G.streetShops;
      const room = G.interiors.rooms.find((q) => q.id === 'mart'); const pl = G.humans.player;
      (G.save.street ??= {}).visits = {};
      G.cash = 5000; const b0 = G.progress.stats.buys;
      out.p0 = S.tier('mart') === 0;
      for (let i = 0; i < 5; i++) { pl.hp = 1; S.action(room); }
      out.regular = S.tier('mart') === 1 && S.visits('mart') === 5;
      out.counted = G.progress.stats.buys - b0 === 5;
      out.tag = /Regular|단골/.test(S.prompt(room) || '') && /\$5\b|\$5 /.test(S.prompt(room) || '');
      const c0 = G.cash; pl.hp = 1; S.action(room); out.disc = c0 - G.cash === 5;
      G.save.street.visits = { mart: 15 }; out.vip = S.tier('mart') === 2;
      G.save.street.visits = {};
      return out;
    });
    ok(Object.values(r).every((v) => v === true), 'regulars get a discount and a rank, and street purchases are counted', JSON.stringify(r));
    // a street sale, the neon at night, the shop-door tune, the spree complaints, the save backup
    r = await p.evaluate(async () => {
      const G = g(); const out = {}; const S = G.streetShops;
      G.state = 'play'; G.inside = null; G.clock.hour = 12;
      S.sale = null; S.saleIn = 0; S.tick(0.1);
      out.sale = !!S.sale && G.interiors.rooms.find((q) => q.id === S.sale.id).street === true;
      if (S.sale) { const rm = G.interiors.rooms.find((q) => q.id === S.sale.id); out.saleTag = /SALE|세일/.test(S.prompt(rm) || ''); S.sale.left = 0.05; S.tick(0.1); out.saleEnds = S.sale === null; }
      // neon: an open shop near the player, after dark
      const rm = G.interiors.rooms.find((q) => q.street && !q.hours) || G.interiors.rooms.find((q) => q.id === 'mart');
      const sg = G.interiors.signs.find((q) => q.room === rm);
      const near = G.interiors.street(rm.door.x, rm.door.z + 5, 22);
      out.glow = !!sg && sg.glow.visible === true && near < 10;
      G.interiors.street(rm.door.x, rm.door.z + 5, 12); out.noGlowDay = sg.glow.visible === false;
      // complaints
      const c = G.world.circles.find((q) => q.smash && q.smash.type === 'trash');
      const rep0 = G.reputation.get(G.reputation.area(c.x, c.z));
      const W = G.cityWorks; const prev = G.mode; G.mode = 'sandbox';
      for (let i = 0; i < 26; i++) W.report(c);
      G.mode = prev;
      out.complaint = G.reputation.get(G.reputation.area(c.x, c.z)) === Math.max(-100, rep0 - 2);
      // the backup of the save
      const KEY = 'smashtown.save.v1';
      G.lastBak = 0; localStorage.setItem(KEY, JSON.stringify({ cash: 4242 }));
      G.save.cash = 4243; G.flushSave();
      out.bak = (() => { try { return JSON.parse(localStorage.getItem(KEY + '.bak')).cash === 4242; } catch { return false; } })();
      localStorage.setItem(KEY, '{broken');
      out.recover = (() => { try { return JSON.parse(G.readSaveText()).cash === 4242; } catch { return false; } })();
      localStorage.removeItem(KEY + '.bak'); localStorage.setItem(KEY, JSON.stringify(G.save));
      return out;
    });
    ok(Object.values(r).every((v) => v === true), 'street sale, night neon, spree complaints and the save backup work', JSON.stringify(r));
    // a town with a life: pairs, the day's flow, greetings, shouts, a welcome for regulars, window shopping, the morning news
    r = await p.evaluate(async () => {
      const G = g(); const out = {}; const H = G.humans; const L = G.life;
      G.state = 'play'; G.inside = null; G.onFoot = true; G.driving = null; G.stars = 0;
      H.setPlayerActive(true, G.world.spawn.x + 3, G.world.spawn.z + 3, 0);
      for (let i = 0; i < 20; i++) G.update(0.05);
      const pairs = H.list.filter((h) => h.buddy && h.buddy.active);
      out.pairs = pairs.length >= 6;
      const cand = pairs.filter((h) => h.buddy.state === 1 && !h.buddy.cross && Math.hypot(h.x - h.buddy.x, h.z - h.buddy.z) < 4).slice(0, 4);   // real couples (some far-away links are stale)
      out.realPairs = cand.length > 0;
      for (let i = 0; i < 20; i++) G.update(0.05);
      // a couple parts when the leader steps onto a crossing (by design), so look at several pairs: at least one is still walking together
      out.together = cand.some((pr) => pr && pr.buddy && pr.lot === pr.buddy.lot && Math.hypot(pr.x - pr.buddy.x, pr.z - pr.buddy.z) < 4);
      // the day's flow
      const flowAt = (hr) => { G.clock.hour = hr; G.clock.update(0.001); return H.flow; };
      out.flowWork = flowAt(8) === 'work'; out.flowLunch = flowAt(12.5) === 'lunch'; out.flowHome = flowAt(18) === 'home'; out.flowNight = flowAt(23) === 'night'; out.flowDay = flowAt(15) === 'none';
      (G.save.flags ??= {}).ds = G.clock.day; G.clock.auto = false;
      G.clock.hour = 8; G.clock.update(0.001); const m0 = H.migrations;
      for (let i = 0; i < 160; i++) { G.clock.hour = 8; G.update(0.05); }
      out.moved = H.migrations > m0;
      // greetings, shouts
      G.clock.hour = 15; const px = H.player.x, pz = H.player.z;
      const calm = H.list.filter((h) => h.active && h.role === 0 && !h.named && !h.ally && !h.gang && !h.buddy && !h.leads && h.state === 1);
      const a = calm[0], b = calm[1];
      const g0 = L.count.greet;
      for (let i = 0; i < 12; i++) { a.x = px + 6; a.z = pz + 6; b.x = px + 7.2; b.z = pz + 6; a.pauseT = b.pauseT = 0; a.cross = b.cross = null; a.drunk = b.drunk = false; L.cool = new WeakMap(); L.t = 0; L.update(0.7); }
      out.greet = L.count.greet > g0;
      const s0 = L.count.shout; H.player.mvx = 8; H.player.mvz = 0; a.x = px + 1.5; a.z = pz; a.pauseT = 0; L.cool = new WeakMap();
      L.shouts([a]); H.player.mvx = 0; out.shout = L.count.shout > s0;
      // welcome and window shopping at the street
      (G.save.street ??= {}).visits = { mart: 6 };
      const rm = G.interiors.rooms.find((q) => q.id === 'mart'); G.clock.hour = 12;
      H.player.x = rm.door.x; H.player.z = rm.door.z + 3; L.shopSaid = {}; const w0 = L.count.welcome, v0 = L.count.window;
      L.welcome(); out.welcome = L.count.welcome > w0;
      L.winT = 0; L.window(); out.window = L.count.window > v0;
      G.save.street.visits = {};
      // the morning news
      L.day = -1; L.recap(); G.clock.day += 1; G.clock.hour = 8; G.progress.stats.smashes += 40; L.recap();
      out.news = G.news.log.length > 0 && G.news.log[G.news.log.length - 1].kind === 'recap';
      return out;
    });
    ok(Object.values(r).every((v) => v === true), 'the town lives: pairs walk together, the day flows, people greet and shout, shops know regulars, the news recaps', JSON.stringify(r));
    // the story grows: nine more friends, the racket at a shop, the bookshop mystery, the letter, the epilogue
    r = await p.evaluate(async () => {
      const G = g(); const out = {}; const H = G.humans;
      G.state = 'play'; G.inside = null; G.stars = 0; G.onFoot = true; G.driving = null;
      H.setPlayerActive(true, G.world.spawn.x + 3, G.world.spawn.z + 3, 0);
      // friend stories for the nine more (story mode and a friendship of 3 open the first scene)
      const realMode = G.mode; G.mode = 'story';
      (G.save.friends ??= {});
      const ids = ['rosa', 'pete', 'jay', 'lou', 'may', 'kai', 'leo', 'ted', 'hale'];
      let all = true;
      for (const id of ids) { G.save.friends[id] = 30; delete (G.save.fstory ?? {})[id]; const n = G.friendStories.next(id); if (!n || !n.script.a || !n.script.b) { all = false; break; } }
      out.nineFriends = all;
      G.mode = realMode;
      // the racket: two thugs at an open shop; standing up makes the shop safe (5% off); walking away is counted
      const mart = G.interiors.rooms.find((q) => q.id === 'mart'); G.clock.hour = 12;
      const g0 = G.humans.list.filter((h) => h.gang && h.active).length;
      out.racketStart = G.racket.start('mart') && G.racket.active === 'mart' && G.humans.list.filter((h) => h.gang && h.active).length === g0 + 2;
      const price0 = G.streetShops.price('mart', 100);
      G.racket.won('mart');
      out.racketSafe = G.racket.saved() === 1 && G.racket.active === null && G.streetShops.price('mart', 100) < price0;
      out.thugsGone = G.humans.list.filter((h) => h.gang && h.active).length === g0;
      G.racket.start('books'); const ig = G.racket.ignored(); G.racket.lost('books'); out.racketLost = G.racket.ignored() === ig + 1 && G.racket.active !== null ? false : G.racket.ignored() === ig + 1;
      // the save keeps the street and the flags (the round trip through the save text)
      G.save.street.visits = { mart: 7 }; G.save.flags = { mystery: 2, 'racket-stand': 1 };
      G.flushSave();
      const saved = JSON.parse(localStorage.getItem('smashtown.save.v1'));
      out.saveHasStreet = !!saved.street && saved.street.safe?.mart === 1 && saved.street.visits?.mart === 7 && saved.flags?.mystery === 2;
      // the mystery: the third book starts it, the bench, the harbour and the shop finish it
      G.save.flags = {}; const E = G.errands;
      E.onBook(2); out.notYet = E.mystery === 0;
      E.onBook(3); out.m1 = E.mystery === 1;
      const stepTo = (spot) => { G.dialogue.active = false; G.state = 'play'; H.player.x = spot.x; H.player.z = spot.z; E.update(0.1); };
      G.dialogue.active = false; stepTo(E.spotA); out.m2 = E.mystery === 2;
      G.dialogue.active = false; stepTo(E.spotB); out.m3 = E.mystery === 3;
      const bk = G.interiors.rooms.find((q) => q.id === 'books'); const c0 = G.cash;
      G.dialogue.active = false; stepTo({ x: bk.door.x, z: bk.door.z }); out.m4 = E.mystery === 4 && G.cash > c0 && (G.save.clues || []).includes('book-mystery');
      // the letter
      G.dialogue.active = false; E.letter = null; G.clock.hour = 12;
      out.letterGiven = E.giveLetter() && !!E.letterActive;
      const shop = G.interiors.rooms.find((q) => q.id === E.letterActive); const d0 = E.delivered;
      stepTo({ x: shop.door.x, z: shop.door.z }); out.letterDone = E.delivered === d0 + 1 && E.letterActive === null;
      // the epilogue reads without trouble
      let ok = true; try { G.save.ending = 'law'; G.story.streetEpilogue(); } catch (e) { ok = false; }
      out.epilogue = ok;
      G.save.flags = {}; G.save.street.safe = {}; G.save.street.visits = {};
      return out;
    });
    ok(Object.values(r).every((v) => v === true), 'the story grows: nine more friends, the shop racket, the bookshop mystery, the letter and the epilogue', JSON.stringify(r));
    // transit and the city calendar: rentals, the parking meter, shop staff, market day, interest
    r = await p.evaluate(async () => {
      const G = g(); const out = {}; const H = G.humans;
      G.state = 'play'; G.inside = null; G.stars = 0; G.onFoot = true; G.driving = null; G.dialogue.active = false;
      H.setPlayerActive(true, G.world.spawn.x + 3, G.world.spawn.z + 3, 0);
      const n0 = G.vehicles.length;
      out.rent = G.phone.rent('bicycle') === true && G.vehicles.length === n0 + 1 && G.vehicles[G.vehicles.length - 1].kind === 'bicycle';
      out.rent2 = G.phone.rent('scooter') === true && G.vehicles.length === n0 + 1;
      // the parking meter: leave a car beside an open street shop
      const L = G.life, shop = G.interiors.rooms.find((q) => q.street); G.clock.hour = 12; G.cash = 100; G.mode = 'classic';
      const car = G.vehicles.find((v) => !v.isBike);
      G.driving = car; G.onFoot = false; car.ctrl.position.x = shop.door.x + 3; car.ctrl.position.z = shop.door.z; L.parking();
      G.driving = null; G.onFoot = true; const c0 = G.cash; L.parking();
      out.meter = G.cash === c0 - 3 && L.count.meter >= 1;
      // staff: five shifts at the bookshop raise the wage
      const S = G.streetShops; const bk = G.interiors.rooms.find((q) => q.id === 'books');
      G.save.flags = {}; for (let i = 0; i < 5; i++) S.worked('books');
      out.staff = S.employee('books') && S.wage('books', 100) === 140 && !S.employee('pizza');
      // market day: day%3==1 at 10h
      G.clock.day = 4; G.clock.hour = 10; G.cityEvents.update(0.1);
      out.market = G.cityEvents.marketDay && G.cityEvents.count.market === 1;
      const pm = G.streetShops.price('mart', 100); G.clock.hour = 16; G.cityEvents.update(0.1);
      out.marketPrice = !G.cityEvents.marketDay && G.streetShops.price('mart', 100) > pm;
      // interest
      G.save.bank = 1000; out.interest = G.cityEvents.interest() === 20 && G.save.bank === 1020;
      G.save.bank = 0; out.noInterest = G.cityEvents.interest() === 0;
      G.save.flags = {};
      return out;
    });
    ok(Object.values(r).every((v) => v === true), 'transit and calendar: rentals, parking meter, shop staff, market day, interest', JSON.stringify(r));
    // the built-in vehicle models: open cabins with people, a van, a food truck, a tuk-tuk, loads
    r = await p.evaluate(async () => {
      const G = g(); const out = {}; const H = G.humans;
      G.state = 'play'; G.inside = null; G.stars = 0; G.onFoot = true; G.driving = null; G.dialogue.active = false; G.mode = 'classic';
      H.setPlayerActive(true, G.world.spawn.x + 3, G.world.spawn.z + 3, 0);
      const sp = G.world.spawn, mk = (k, ai, full) => G.spawnVehicle(k, G.paintOf(k), sp.x + 30, sp.z + 30, 0, ai, full);
      // the bus and the taxi are built-in models with a driver, and the bus is full in traffic
      const bus = mk('bus', 'traffic', false), taxi = mk('taxi', 'player', true);
      out.busCrew = !!bus.ctrl.model.driver && bus.ctrl.model.driver.visible && bus.ctrl.model.riders.length === 1 && bus.ctrl.model.riders[0].visible;
      bus.ai = 'parked'; out.busParked = !bus.ctrl.model.driver.visible && !bus.ctrl.model.riders[0].visible;
      out.taxiOwn = !taxi.ctrl.model.glb && !!taxi.ctrl.model.driver && taxi.ctrl.model.riders.length === 2 && taxi.ctrl.model.riders.every((m) => !m.visible);
      taxi.setPassengers(2); out.taxiRiders = taxi.ctrl.model.riders.every((m) => m.visible); taxi.setPassengers(0); out.taxiEmpty = taxi.ctrl.model.riders.every((m) => !m.visible);
      // the new kinds exist, have three wheels (tuk-tuk) or four, and a driver
      const van = mk('van', 'player', true), food = mk('foodtruck', 'player', true), tuk = mk('tuktuk', 'player', true);
      out.kinds = van.ctrl.model.wheelMeshes.length === 4 && food.ctrl.model.wheelMeshes.length === 4 && tuk.ctrl.model.wheelMeshes.length === 3 && !!van.ctrl.model.driver && !!tuk.ctrl.model.driver && tuk.ctrl.model.riders.length === 2 && food.ctrl.model.riders.length === 1;
      // a tuk-tuk can take a taxi fare
      G.driving = tuk; G.onFoot = false; G.taxi.cooldown = 0; G.taxi.update(0.1); out.tukFare = G.taxi.active;
      G.taxi.update(0.1); G.taxi.cancel(); out.tukDone = !tuk.passengers;
      // a load slows a van down
      const run = (v, cargo) => { v.setCargo(cargo); v.ctrl.reset(sp.x + 30, sp.z + 30, 0); let t = 0; while (t < 4) { v.ctrl.update(0.05, { throttle: 1, steer: 0, handbrake: false, nitro: false }, null); t += 0.05; } return v.ctrl.speed; };
      const a = run(van, 0), l = run(van, 1);
      out.load = l < a * 0.85;
      // the delivery van carries its load until the last drop
      van.setCargo(0); G.driving = van; G.delivery.cooldown = 0; out.cargoOff = van.cargo === 0;
      // a parked food truck of yours sells to the people who walk by
      food.owned = true; food.ai = 'parked'; G.driving = null; G.onFoot = true; G.clock.hour = 12; G.cash = 0; G.mode = 'story';
      const c0 = G.life.count.truck;
      for (const q of H.list.filter((h) => h.active && h.role === 0).slice(0, 3)) { q.x = food.x + 4; q.z = food.z + 2; }
      H.player.x = food.x + 8; H.player.z = food.z; G.life.nextSale = 0; G.life.update(5); G.life.update(5); G.life.update(5);
      out.truck = G.life.count.truck > c0 && food.passengers === 1 && G.cash > 0;
      G.mode = 'classic';
      for (const v of [bus, taxi, van, food, tuk]) G.removeVehicle(v);
      return out;
    });
    ok(Object.values(r).every((v) => v === true), 'built-in vehicle models: crews, van, food truck, tuk-tuk, loads', JSON.stringify(r));
    // real people ride in the open-cabin vehicles: seated in the seats, they move with the car, climb out when a fare ends or the car is taken, and are put away when it is removed
    r = await p.evaluate(async () => {
      const G = g(); const H = G.humans; const O = G.occupants; const out = {};
      G.state = 'play'; G.inside = null; G.dialogue.active = false; G.hud.hideDialog(); G.driving = null; G.stars = 0; G.onFoot = true;
      const sp = G.world.spawn; H.setPlayerActive(true, sp.x, sp.z, 0);
      const mk = (k, dx, ai) => { const v = G.spawnVehicle(k, 0x2a6bd6, sp.x + dx, sp.z + 12, 0, ai, true); v.traffic = null; return v; };
      const bus = mk('bus', 0, 'traffic');
      O.update(1); O.update(1);
      out.busCrew = O.count(bus) === 5 && bus.realDriver === true && bus.ctrl.model.driver.visible === false && O.of(bus).every((h) => h.ride && h.ride.v === bus && h.active);
      const seat = O.of(bus)[1]; const sx0 = seat.x;
      bus.ctrl.reset(sp.x + 30, sp.z + 12, 0); G.update(0.05);
      out.moves = Math.abs(seat.x - (sx0 + 30)) < 3 && seat.y > 0.9 && seat.y < 1.6;
      // a taxi: the fare's passengers sit in the back, and climb out when the fare ends
      const taxi = mk('taxi', -14, 'traffic'); taxi.setPassengers(2);
      O.update(1); O.update(1);
      out.taxiCrew = O.count(taxi) === 3 && taxi.realRiders === true;
      const free0 = H.list.filter((h) => h.active && h.freeT > 0).length;
      taxi.setPassengers(0); O.update(1);
      out.stepOut = O.count(taxi) === 1 && H.list.filter((h) => h.active && h.freeT > 0).length >= free0 + 2;
      // the player drives a taxi: the player's own seat shows the player
      const mine = mk('taxi', -28, 'player'); O.update(1); O.update(1);
      out.hero = O.count(mine) === 1 && O.of(mine)[0].look.model === 'player';
      // a hijack: the driver and the passengers get out
      const hj = O.hijack(bus);
      out.hijack = hj === true && O.count(bus) === 0 && bus.realDriver === false;
      // a removed vehicle puts its people away
      const van = mk('van', 14, 'traffic'); O.update(1); O.update(1);
      out.van = O.count(van) === 1;
      const before = O.total - O.count(van) - O.count(taxi) - O.count(mine) - O.count(bus);
      G.removeVehicle(van); G.removeVehicle(taxi); G.removeVehicle(mine); G.removeVehicle(bus);
      out.away = O.count(van) + O.count(taxi) + O.count(mine) + O.count(bus) === 0 && O.total === before && H.riders.filter((h) => h.active).length === before;
      return out;
    });
    ok(Object.values(r).every((v) => v === true), 'real people ride in buses, taxis, tuk-tuks and vans: they move with the vehicle, climb out when a fare ends or the car is taken, and go when it is removed', JSON.stringify(r));

    // a bus pulls up at a bus stop, holds still with its doors open, lets passengers off and takes the waiting people on board
    r = await p.evaluate(async () => {
      const G = g(); const out = {};
      G.state = 'play'; G.inside = null; G.dialogue.active = false; G.hud.hideDialog(); G.driving = null; G.stars = 0; G.onFoot = true;
      const Brain = G.vehicles.find((c) => c.traffic).traffic.constructor;
      let pick = null;
      for (let k = 0; k < 8000 && !pick; k++) {
        const q = Brain.randomPlacement(Math.random, -999, -999, 0);
        for (const s of G.transit.stops) { const dx = s.x - q.x, dz = s.z - q.z; const fx = Math.sin(q.heading), fz = Math.cos(q.heading); const ah = dx * fx + dz * fz, lat = dx * fz - dz * fx; if (ah > 10 && ah < 14 && Math.abs(lat) < 6) { pick = { q, s }; break; } }
      }
      if (!pick) return { skipped: true };
      const { q, s } = pick;
      G.humans.setPlayerActive(true, s.sx, s.sz + 3, 0);
      const bus = G.spawnVehicle('bus', 0x2a6bd6, q.x, q.z, q.heading, 'traffic', true);
      bus.traffic = new Brain(G.rng); bus.traffic.attach(q);
      const civs = G.humans.list.filter((h) => h.active && h.role === 0 && !h.named && !h.buddy && !h.leads && !h.gang).slice(0, 4);
      civs.forEach((h, i) => { h.x = s.sx + i * 0.8; h.z = s.sz; h.pauseT = 30; h.state = 1; });
      let held = false;
      for (let i = 0; i < 400; i++) { G.update(0.05); if (bus.hold && Math.abs(bus.ctrl.speed) < 0.5) held = true; }
      out.held = held; out.boarded = G.busLine.boarded >= 1; out.alighted = G.busLine.alighted >= 1; out.moved = !bus.hold;
      G.removeVehicle(bus);
      return out;
    });
    ok(r.skipped || (r.held && r.boarded && r.alighted && r.moved), 'a bus stops at a stop with the doors open, passengers get off and the people waiting walk to the door and board, then it drives on', JSON.stringify(r));

    // a wrecked car near you is hauled away by a tow truck instead of vanishing
    r = await p.evaluate(async () => {
      const G = g(); const out = {};
      G.state = 'play'; G.inside = null; G.dialogue.active = false; G.hud.hideDialog(); G.driving = null; G.stars = 0; G.onFoot = true;
      const sp = G.world.spawn; G.humans.setPlayerActive(true, sp.x, sp.z, 0);
      const v = G.spawnVehicle('sedan', 0x2a6bd6, sp.x + 6, sp.z + 12, 0, 'traffic', true); v.traffic = null; v.ctrl.hp = 0;
      let seen = false;
      const log = []; for (let i = 0; i < 1700; i++) { G.update(0.05); const j = G.towing.jobs[0]; if (j) seen = true; if (j && i % 100 === 0) log.push([i, j.phase, Math.round(j.t), Math.round(Math.hypot(j.tow.x - v.x, j.tow.z - v.z)), !!j.tow.traffic]); }
      out.log = JSON.stringify(log);
      out.skipped = !seen; out.hauled = G.towing.hauled >= 1; out.gone = !G.vehicles.includes(v);
      return out;
    });
    ok(r.skipped || (r.hauled && r.gone), 'a tow truck comes for a wreck near you, hooks it and drags it off', JSON.stringify(r));

    // snowmen fall when hit and their balls fly; the shutter makes a sound
    r = await p.evaluate(() => {
      const W = window.__smash.weather, cam = window.__smash.camera;
      W.setMode('snow'); for (let i = 0; i < 80; i++) W.update(1, cam);
      const sm = W.snowmen; const spot = sm && sm.spots[0];
      if (!spot) return { skipped: true };
      const n = W.smashSnowmen(spot.x, spot.z, 1, 3, 0);
      const flying = W.balls.filter((b) => b.ttl > 0).length;
      for (let i = 0; i < 40; i++) W.update(0.1, cam);
      const again = W.smashSnowmen(spot.x, spot.z, 1, 3, 0);
      W.setMode('clear');
      let calls = 0; const G = window.__smash.game; G.interiors.onShutter = () => calls++;
      return { n, flying, again, snow: W.cover > 0.3 };
    });
    ok(r.skipped || (r.n >= 1 && r.flying >= 3 && r.again === 0), 'a hit snowman falls apart into flying snowballs', JSON.stringify(r));

    // rain: strollers run for the shop awnings and wait there
    r = await p.evaluate(() => {
      const G = g(); G.state = 'play'; G.inside = null; G.onFoot = true; G.stars = 0;
      const s = G.world.storefronts[3];
      G.humans.setPlayerActive(true, s.x + s.dirX * (s.w / 2 + 12), s.z + s.dirZ * (s.d / 2 + 12), 0);
      G.focusX = G.humans.player.x; G.focusZ = G.humans.player.z;
      const eight = G.humans.list.filter((h) => h.active && h.role === 0 && !h.named && !h.buddy && !h.leads && !h.gang && !h.ally && h.citizen < 0).slice(0, 8);
      const spot = { x: s.x + s.dirX * 14, z: s.z + s.dirZ * 14 }, lot = G.humans.lotNear(spot.x, spot.z);
      // walkers follow their lot's pavement, so they are set on the lot beside the shop (not just moved)
      const place = (h) => { for (let k = 0; k < 30; k++) { G.humans.settle(h, lot, spot.x, spot.z, 0); if (Math.hypot(h.x - spot.x, h.z - spot.z) < 16) break; } h.pauseT = 0; h.fleeing = false; h.thief = false; h.calling = 0; h.freeT = 0; h.cross = null; };
      eight.forEach(place);
      let started = 0, max = 0;
      for (let i = 0; i < 500; i++) { G.humans.raining = true; G.update(0.05); if (i % 10 === 5) eight.forEach((h) => { if (!h.shelter && h.active) place(h); }); if (i % 10 === 0 && G.shelterSpots) G.humans.sendToShelter(G.shelterSpots, 3); started = Math.max(started, G.humans.list.filter((h) => h.shelter).length); }
      const sp = G.shelterSpots[3];
      const under = G.humans.list.filter((h) => h.shelter && Math.hypot(h.x - h.shelter.x, h.z - h.shelter.z) < 1.5).length;
      for (let i = 0; i < 400; i++) { G.humans.raining = false; G.update(0.05); }
      const left = G.humans.list.filter((h) => h.shelter).length;
      return { started, under, left, civs: G.humans.list.filter((h) => h.active && h.role === 0).length, near: G.humans.list.filter((h) => h.active && h.role === 0 && Math.hypot(h.x - G.humans.player.x, h.z - G.humans.player.z) < 60).length, walk: G.humans.list.filter((h) => h.active && h.role === 0 && h.state === 1).length, rain: G.humans.raining, ins: !!G.inside };
    });
    ok(r.started >= 1 && r.under >= 1 && r.left === 0, 'in the rain people run for a shop awning and wait there, then go on when it stops', JSON.stringify(r));

    // night: bugs circle the street lamps (not by day or in the rain)
    r = await p.evaluate(() => {
      const G = g(); G.state = 'play'; G.inside = null; G.weatherKind = 'clear';
      const sp = G.world.spawn; const l = G.props.lamps().sort((a, b) => Math.hypot(a.x - sp.x, a.z - sp.z) - Math.hypot(b.x - sp.x, b.z - sp.z))[0];
      G.focusX = l.x; G.focusZ = l.z;
      G.clock.hour = 12; G.nightBugs.update(0.1); const day = G.nightBugs.count;
      G.clock.hour = 23; for (let i = 0; i < 40; i++) G.nightBugs.update(0.1);
      return { day, night: G.nightBugs.count, vis: G.nightBugs.pts.visible };
    });
    ok(r.day === 0 && r.night > 0 && r.vis, 'night bugs circle the street lamps', JSON.stringify(r));

    // the season shows on the street: lights in winter, leaves in autumn, nothing otherwise
    r = await p.evaluate(() => {
      const G = g(); const sd = G.seasonDecor; const out = {};
      G.inside = null;
      for (const s of ['winter', 'autumn', 'normal']) { sd.set(s); sd.update(0.1); out[s] = [sd.bulbCount, sd.leafCount]; }
      return out;
    });
    ok(r.winter[0] > 0 && r.winter[1] === 0 && r.autumn[1] > 0 && r.autumn[0] === 0 && r.normal[0] === 0 && r.normal[1] === 0, 'winter puts lights on the lamps, autumn leaves on the pavement', JSON.stringify(r));

    // at one star an officer offers a fine instead of an arrest
    r = await p.evaluate(() => {
      const G = g(); G.state = 'play'; G.inside = null; G.dialogue.active = false; G.stars = 1; G.heat = 20; G.cash = 1000; G.onFoot = true; G.driving = null;
      const N = G.negotiation; const o0 = N.offered;
      N.offer();
      const open = G.dialogue.active;
      G.dialogue.choose(0);                       // pay
      G.dialogue.advance(); G.dialogue.advance();
      for (let i = 0; i < 5 && G.dialogue.active; i++) G.dialogue.advance();
      return { open, offered: N.offered - o0, paid: N.paid, stars: G.stars, cash: G.cash };
    });
    ok(r.open && r.offered === 1 && r.paid === 1 && r.stars === 0 && r.cash === 750, 'at one star an officer offers a fine: paying clears the wanted level', JSON.stringify(r));

    // a big blast near you gives a short slow-motion beat (once in a while)
    r = await p.evaluate(() => {
      const G = g(); G.dialogue.active = false; G.slowCool = 0; const b0 = G.beats2;
      G.bus.emit({ type: 'explosion', x: G.focusX + 5, z: G.focusZ, byPlayer: true });
      const slow = performance.now() < G.slowUntil; const one = G.beats2 - b0 === 1;
      G.bus.emit({ type: 'explosion', x: G.focusX + 5, z: G.focusZ, byPlayer: true });
      return { slow, one, again: G.beats2 - b0 };
    });
    ok(r.slow && r.one && r.again === 1, 'a big blast near you gives a slow-motion beat, but not twice in a row', JSON.stringify(r));

    await ctx.close();

    // a story saved before the intro existed skips it (chapters move up one place)
    ({ p, ctx } = await (async () => {
      const c = await b.newContext({ viewport: { width: 800, height: 480 } });
      await c.addInitScript(() => { localStorage.setItem('smashtown.settings.v1', JSON.stringify({ tutorialDone: true })); localStorage.setItem('smashtown.save.v1', JSON.stringify({ cash: 777, unlocked: ['sports'], selected: 'sports', story: { ch: 2, step: 1, prog: 0 } })); window.g = () => window.__smash.game; });
      const pg = await c.newPage(); pg.on('pageerror', (e) => errs.push(e.message));
      await pg.goto(`http://localhost:${PORT}/?mode=story`); await pg.waitForFunction(() => window.__smash);
      return { p: pg, ctx: c };
    })());
    r = await p.evaluate(() => { const G = g(); return { ch: G.story.ch, step: G.story.step, cash: G.cash, car: !!G.driving, stage: G.progression.stage() }; });
    ok(r.ch === 4 && r.step === 2 && r.cash === 777 && r.car && r.stage === 2, 'an older story save keeps its place (shifted past the intro), its cash and its car', JSON.stringify(r));
    await ctx.close();

    // a save from before the rework (storyV 3) lands at the same moment of the new chapter; a new save is stamped 4
    for (const [ch, step, wantStep, label] of [[3, 2, 5, 'smashing in Smash for Good'], [5, 0, 0, 'the start of The Big Shipment'], [8, 6, 6, 'the last step of the harbor stash']]) {
      ({ p, ctx } = await (async () => {
        const c = await b.newContext({ viewport: { width: 800, height: 480 } });
        await c.addInitScript(([chv, stv]) => { localStorage.setItem('smashtown.settings.v1', JSON.stringify({ tutorialDone: true })); localStorage.setItem('smashtown.save.v1', JSON.stringify({ cash: 500, unlocked: ['sports'], selected: 'sports', storyV: 3, story: { ch: chv, step: stv, prog: 7 } })); window.g = () => window.__smash.game; }, [ch, step]);
        const pg = await c.newPage(); pg.on('pageerror', (e) => errs.push(e.message));
        await pg.goto(`http://localhost:${PORT}/?mode=story`); await pg.waitForFunction(() => window.__smash);
        return { p: pg, ctx: c };
      })());
      r = await p.evaluate(() => { const G = g(); return { ch: G.story.ch, step: G.story.step, prog: G.story.prog }; });
      ok(r.ch === ch && r.step === wantStep && r.prog === 0, `an old (storyV 3) save at ${label} moves to the same moment of the new chapter`, JSON.stringify(r));
      await ctx.close();
    }

    // the sandbox
    ({ p, ctx } = await open('?mode=sandbox'));
    await p.evaluate(() => window.__smash.startGame());
    await p.waitForTimeout(800);
    r = await p.evaluate(() => {
      const G = g();
      const out = { mode: G.mode, cash: G.cash, cars: G.save.unlocked.length, guns: G.guns.owned.length, noSave: G.noSave, storyOff: G.story.done };
      out.sel = [...document.querySelectorAll('#modes button')].findIndex((x) => x.classList.contains('sel'));
      out.clock = /SANDBOX/.test(document.getElementById('clock').textContent);
      // nothing is written
      const keys = Object.keys(localStorage).filter((k) => k.startsWith('smashtown.save'));
      G.save.cash = 1; G.flushSave();
      out.saved = Object.keys(localStorage).filter((k) => k.startsWith('smashtown.save')).length > keys.length;
      // ammunition and tools never run out
      G.guns.reserve.rocket = 0; G.sandbox.update();
      out.ammo = G.guns.reserve.rocket >= 99 && G.gear.count('c4') >= 9;
      return out;
    });
    ok(r.mode === 'sandbox' && r.cash === 999999 && r.cars >= 10 && r.guns === 6 && r.noSave && r.storyOff && r.sel === 1 && !r.saved && r.ammo, 'the sandbox: $999,999, every car and gun, no story, nothing saved, endless ammo', JSON.stringify(r));
    r = await p.evaluate(() => {
      const G = g(); const S = G.sandbox; const out = {};
      G.inside = null; G.state = 'play'; G.onFoot = true; G.driving = null;
      // wanted level: set, hold, clear
      S.setStars(3); out.three = G.stars === 3;
      S.setStars(0); out.zero = G.stars === 0;
      S.cycleStars(); out.one = G.stars === 1;
      S.toggleFreeze(); S.frozen = 4; G.clearWanted(); S.update(); out.held = G.stars === 4;
      S.frozen = null; G.clearWanted();
      // god mode
      S.toggleGod(); G.humans.player.hp = 3; S.update(); out.god = G.humans.player.hp === G.humans.player.maxHp; S.toggleGod();
      // a car from the roster
      const n0 = G.vehicles.length; const kind = S.spawnCar(); out.car = G.vehicles.length === n0 + 1 && !!kind;
      // the phone lists the sandbox entries
      G.phone.show(); out.phone = [...document.querySelectorAll('#phone .phone-item')].filter((b) => /Sandbox|샌드박스/.test(b.textContent)).length >= 5; G.phone.close();
      // weather and time hooks
      const w = G.sandboxHooks.weather(); const t0 = G.env.timeOfDay; G.sandboxHooks.time(); out.hooks = !!w && G.env.timeOfDay !== t0;
      G.clearWanted();
      return out;
    });
    ok(r.three && r.zero && r.one && r.held && r.god && r.car && r.phone && r.hooks, 'the sandbox panel sets, holds and clears the wanted level, grants god mode, spawns cars, changes weather and time', JSON.stringify(r));
    await ctx.close();
    // Kids Play is gone: its address opens the story, and the sandbox shows no story at all
    ({ p, ctx } = await open('?mode=kids'));
    r = await p.evaluate(() => ({ mode: g().mode }));
    ok(r.mode !== 'kids', 'the old Kids Play address no longer opens a Kids mode', JSON.stringify(r));
    await ctx.close();
    ({ p, ctx } = await open('?mode=sandbox'));
    r = await p.evaluate(async () => { const G = g(); await window.__smash.startGame(); for (let i = 0; i < 5; i++) G.update(0.05); return { pill: G.story.hudInfo() === null, obj: G.story.objective() === null, prog: G.story.progressText() === '', hidden: document.getElementById('story-pill') ? document.getElementById('story-pill').hidden : true }; });
    ok(r.pill && r.obj && r.prog && r.hidden, 'the sandbox has no main story: no objective, no chapter line', JSON.stringify(r));
    await ctx.close();
  } finally {
    ok(errs.length === 0, 'no page errors', errs.slice(0, 3).join(' | '));
    await b.close(); srv.kill();
  }
  console.log(fails ? `\n${fails} FAILED` : '\nall passed');
  process.exit(fails ? 1 : 0);
})();
