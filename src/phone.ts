import type { Game } from './game';
import { bi } from './i18n';
import { ACTS, startAct, storyKit } from './part2';
import { TRUCK_STAGE } from './progression';

interface Service { id: string; en: string; ko: string; cost: number; need?: string; run: () => boolean | void }

/**
 * The phone (O). People you have made friends with become services you can call from anywhere: the mechanic brings your car to the nearest road,
 * the informant marks the weakest gang block, the nurse patches you up, and your bodyguard follows you or covers a spot. Each costs a little and
 * cools down for half a minute. Friends at level 1 (three chats) are listed; the rest show who to befriend first.
 */
export class Phone {
  private el: HTMLElement | null = null;
  open = false;
  /** The locked services are folded away until asked for. */
  private showLocked = false;
  private last: Record<string, number> = {};
  private clock = 0;

  constructor(private game: Game) {}

  /** What today's weather means for the road, the jobs and the neighbourhood. */
  forecast(): string {
    const k = this.game.weatherKind;
    const d: Record<string, [string, string]> = {
      clear: ['Clear. Normal traffic and normal pay.', '맑음. 차도 보통, 보수도 보통이에요.'],
      rain: ['Rain: roads are slippery, 25% fewer cars, deliveries and helping out pay 25% more, people shelter at bus stops, breakdowns are common.', '비: 길이 미끄럽고 차가 25% 줄고, 배달과 도와주기 보수가 25% 올라요. 사람들은 정류장에서 비를 피하고 차 고장이 잦아요.'],
      storm: ['Storm: very slippery, 40% fewer cars, deliveries pay 40% more, the police see you least well.', '폭풍: 아주 미끄럽고 차가 40% 줄고, 배달 보수가 40% 올라요. 경찰이 가장 못 알아봐요.'],
      snow: ['Snow: slippery roads, cars crawl, 30% fewer of them, deliveries pay 20% more, breakdowns are common.', '눈: 길이 미끄럽고 차들이 기어가요. 차는 30% 줄고 배달 보수는 20% 올라요. 차 고장이 잦아요.'],
      fog: ['Fog: you see little and so do the police. 15% fewer cars.', '안개: 앞이 안 보이고 경찰도 못 봐요. 차는 15% 줄어요.'],
    };
    const e = d[k] ?? d.clear;
    return bi(e[0], e[1]);
  }

  services(): Service[] {
    const G = this.game;
    const sb = G.sandbox;
    const sandbox: Service[] = G.mode !== 'sandbox' ? [] : [
      { id: 'sb-stars', en: `Sandbox: wanted level ${G.stars}\u2605 > next`, ko: `샌드박스: 수배 ${G.stars}\u2605 > 다음`, cost: 0, run: () => { sb.cycleStars(); } },
      { id: 'sb-freeze', en: `Sandbox: hold the wanted level (${sb.frozen !== null ? 'ON' : 'off'})`, ko: `샌드박스: 수배 고정 (${sb.frozen !== null ? '켜짐' : '꺼짐'})`, cost: 0, run: () => { sb.toggleFreeze(); } },
      { id: 'sb-time', en: 'Sandbox: next time of day', ko: '샌드박스: 다음 시간대', cost: 0, run: () => { G.sandboxHooks?.time(); } },
      { id: 'sb-weather', en: 'Sandbox: next weather', ko: '샌드박스: 다음 날씨', cost: 0, run: () => { G.hud.toast(G.sandboxHooks?.weather() ?? '', 1400); } },
      { id: 'sb-night', en: 'Sandbox: make it night now', ko: '샌드박스: 지금 밤으로', cost: 0, run: () => { G.sandboxHooks?.night(); } },
      ...(['smuggle', 'burglary', 'arson'] as const).map((k) => ({ id: 'sb-case-' + k, en: `Sandbox: start a night case (${k})`, ko: `샌드박스: 밤 사건 시작 (${{ smuggle: '밀수', burglary: '빈집털이', arson: '방화 시도' }[k]})`, cost: 0, run: () => { G.cases.clear(); return G.cases.start(k) ? undefined : false; } })),
      { id: 'sb-case-clear', en: 'Sandbox: clear the night case', ko: '샌드박스: 밤 사건 지우기', cost: 0, run: () => { G.cases.clear(); } },
      { id: 'sb-car', en: 'Sandbox: spawn the next car', ko: '샌드박스: 다음 차 소환', cost: 0, run: () => { sb.spawnCar(); } },
      { id: 'sb-god', en: `Sandbox: god mode (${sb.god ? 'ON' : 'off'})`, ko: `샌드박스: 무적 (${sb.god ? '켜짐' : '꺼짐'})`, cost: 0, run: () => { sb.toggleGod(); } },
    ];
    return [
      ...this.outbreak(),
      ...sandbox,
      { id: 'kit', en: `Order a repair kit ($120, have ${G.kits.count}/3)`, ko: `수리 키트 주문 ($120, 보유 ${G.kits.count}/3)`, cost: 0, need: 'daily', run: () => G.kits.buy() ? undefined : false },
      { id: 'book', en: `Collection book (${G.book.done}/${G.book.entries().length} pages)`, ko: `도감 (${G.book.done}/${G.book.entries().length}쪽 완성)`, cost: 0, run: () => { G.openStats?.(); return false; } },
      ...G.gifts.kinds().map((k) => ({ id: 'gift-' + k, en: `Gift: buy ${G.gifts.name(k)} ($${G.gifts.price(k)}, have ${G.gifts.count(k)}/3)`, ko: `선물: ${G.gifts.name(k)} 사기 ($${G.gifts.price(k)}, 보유 ${G.gifts.count(k)}/3)`, cost: 0, need: 'daily', run: () => G.gifts.buy(k) ? undefined : false })),
      { id: 'forecast', en: 'Weather report', ko: '날씨 예보', cost: 0, run: () => { G.hud.toast(this.forecast(), 6000); return false; } },
      { id: 'pick', en: `Order a lockpick ($80, have ${G.locks.picks}/5)`, ko: `자물쇠 따개 주문 ($80, 보유 ${G.locks.picks}/5)`, cost: 0, need: 'daily', run: () => G.locks.buyPick() ? undefined : false },
      { id: 'torch', en: G.locks.hasLight ? `Flashlight: ${G.locks.lightOn ? 'turn off' : 'turn on'}` : 'Buy a flashlight ($60)', ko: G.locks.hasLight ? `손전등 ${G.locks.lightOn ? '끄기' : '켜기'}` : '손전등 사기 ($60)', cost: 0, need: 'daily', run: () => G.locks.toggleLight() ? undefined : false },
      { id: 'cases', en: `Case notebook (${G.cases.count} solved)`, ko: `수사 수첩 (해결 ${G.cases.count}건)`, cost: 0, run: () => { G.hud.toast(G.cases.notebook(), 5000); return false; } },
      { id: 'photojob', en: G.photojobs.active ? `Photo job: ${G.photojobs.active.label}` : 'Photo job: a picture of a shop', ko: G.photojobs.active ? `사진 의뢰: ${G.photojobs.active.label}` : '사진 의뢰: 가게 사진 찍기', cost: 0, need: 'daily', run: () => { G.photojobs.start(); } },
      ...(G.pet.owned ? [] : [{ id: 'pet', en: 'Adopt a dog ($300)', ko: '강아지 입양 ($300)', cost: 0, need: 'daily', run: () => G.pet.adopt() ? undefined : false }]),
      { id: 'truck', en: G.foodTruck.owned ? 'Donut truck: park it here' : 'Buy a donut truck ($2,500) and park it here', ko: G.foodTruck.owned ? '도넛 트럭: 여기로 옮기기' : '도넛 트럭 사기 ($2,500) + 여기에 세우기', cost: 0, need: 'daily', run: () => G.foodTruck.place() ? undefined : false },
      { id: 'rent-bike', en: 'Rental: a bicycle to the nearest road', ko: '대여: 가까운 길에 자전거', cost: 4, run: () => this.rent('bicycle') },
      { id: 'rent-scooter', en: 'Rental: a scooter to the nearest road', ko: '대여: 가까운 길에 스쿠터', cost: 12, run: () => this.rent('scooter') },
      ...this.taxis(),
      { id: 'dave', en: 'Mechanic Dave: bring my car', ko: '정비사 데이브: 내 차 가져다줘요', cost: 80, need: 'dave', run: () => this.bringCar() },
      { id: 'kane', en: 'Informant Kane: gang intel', ko: '정보원 케인: 갱단 정보', cost: 100, need: 'kane', run: () => {
        const z = G.gangs.weakest();
        if (!z) { G.hud.toast(bi('The gangs are all yours already.', '갱단 구역은 이미 다 당신 거예요.'), 2200); return false; }
        G.gangs.reveal(z, 90);
        G.hud.toast(bi(`${z.name} are weakest right now - marked on your map.`, `지금은 ${z.nameKo}가 제일 약해요 - 지도에 표시했어요.`), 3000);
      } },
      { id: 'kane-truck', en: 'Informant Kane: cash truck tip', ko: '정보원 케인: 현금 수송차 제보', cost: 150, need: 'kane', run: () => { if (!G.progression.allows(TRUCK_STAGE)) { G.progression.refuse(TRUCK_STAGE); return false; } if (G.truckHeist.active) { G.hud.toast(bi('You are already on a job.', '이미 작전 중이에요.'), 1800); return false; } return G.truckHeist.start(true); } },
      { id: 'rosa', en: 'Nurse Rosa: house call', ko: '간호사 로사: 왕진', cost: 120, need: 'rosa', run: () => {
        const pl = G.humans.player;
        pl.hp = pl.maxHp; G.humans.armor = Math.max(G.humans.armor, 25);
        G.popups.spawn(pl.x, 3, pl.z, bi('Patched up', '치료 완료'), '#5ec4ff');
      } },
      { id: 'board', en: 'Read the town board', ko: '마을 게시판 읽기', cost: 0, need: '*', run: () => G.townlife.readBoard() },
      { id: 'notebook', en: 'Neighbourhood notebook', ko: '동네 수첩', cost: 0, need: '*', run: () => G.townlife.readNotebook() },
      { id: 'calendar', en: 'Town calendar', ko: '마을 달력', cost: 0, need: '*', run: () => G.townlife.readCalendar() },
      { id: 'loan', en: 'Bank: borrow $2,000 (8% a day)', ko: '은행: $2,000 대출 (하루 8%)', cost: 0, need: '*', run: () => G.townlife.takeLoan() ? undefined : false },
      { id: 'repay', en: 'Bank: repay the loan', ko: '은행: 대출 갚기', cost: 0, need: '*', run: () => G.townlife.repayLoan() ? undefined : false },
      { id: 'smuggle', en: 'Contact: a crate of smuggled goods (at a trading post)', ko: '접선: 밀수품 한 상자 (교역소에서)', cost: 0, need: '*', run: () => G.trade.smuggle() ? undefined : false },
      { id: 'grill', en: 'Grill a fish you kept (+50% health)', ko: '남겨 둔 물고기 굽기 (체력 +50%)', cost: 0, need: '*', run: () => G.townlife.grill() ? undefined : false },
      { id: 'contract', en: 'Contract board (after the ending)', ko: '의뢰 게시판 (엔딩 이후)', cost: 0, need: '*', run: () => G.townlife.readContract() },
      { id: 'sellfish', en: 'Sell the fish you kept', ko: '남겨 둔 물고기 팔기', cost: 0, need: '*', run: () => G.townlife.sellFish() ? undefined : false },
      { id: 'album', en: 'Photo album', ko: '사진 앨범', cost: 0, need: '*', run: () => G.townlife.albumInfo() },
      { id: 'party', en: 'Host a plaza party ($600)', ko: '광장 파티 열기($600)', cost: 600, need: '*', run: () => G.society.hostParty() ? undefined : false },
      { id: 'daily', en: `Daily run: drive, fight, escape (best ${G.daily.best})`, ko: `일일 런: 주행, 싸움, 도주 (최고 ${G.daily.best})`, cost: 0, need: 'daily', run: () => { if (!G.daily.start()) return false; this.close(); } },
      { id: 'survival', en: 'Challenge: five-star survival', ko: '도전: 5성 생존', cost: 0, need: '*', run: () => G.challenge.startSurvival() },
      { id: 'chaos-rockets', en: `Chaos: endless rockets (${G.challenge.chaos.rockets ? 'ON' : 'off'})`, ko: `카오스: 무한 로켓 (${G.challenge.chaos.rockets ? '켜짐' : '꺼짐'})`, cost: 0, need: '*', run: () => G.challenge.toggleChaos('rockets') },
      { id: 'chaos-moon', en: `Chaos: moon gravity (${G.challenge.chaos.moon ? 'ON' : 'off'})`, ko: `카오스: 달 중력 (${G.challenge.chaos.moon ? '켜짐' : '꺼짐'})`, cost: 0, need: '*', run: () => G.challenge.toggleChaos('moon') },
      { id: 'bonnie-gear', en: `Bonnie: better gear (${G.save.buddyGear ?? 0}/2)`, ko: `보니: 장비 업그레이드 (${G.save.buddyGear ?? 0}/2)`, cost: (G.save.buddyGear ?? 0) === 0 ? 400 : 900, need: 'bonnie', run: () => {
        if (!G.buddy.hired) { G.hud.toast(bi('Hire Bonnie at the gun shop first.', '먼저 총기 상점에서 보니를 고용하세요.'), 2200); return false; }
        if (!G.buddyGearUp(1)) { G.hud.toast(bi('Her gear is already the best money can buy.', '그녀의 장비는 이미 최고예요.'), 2200); return false; }
        G.hud.toast(bi('Bonnie has better gear: her cover fire hits harder.', '보니의 장비가 좋아졌어요: 엄호 사격이 더 세요.'), 2800);
      } },
      ...(!G.buddy.hired ? [] : [
      { id: 'bonnie-follow', en: 'Bonnie: follow me', ko: '보니: 따라와', cost: 0, run: () => this.command(false) },
      { id: 'bonnie-hold', en: 'Bonnie: cover this spot', ko: '보니: 여기서 엄호해', cost: 0, run: () => this.command(true) },
      ]),
    ];
  }

  /** Part two of the story: once it is over, the town's next trouble comes in by phone. */
  private outbreak(): Service[] {
    const G = this.game;
    if (G.mode !== 'story' || !G.story.done) return [];
    const done = G.save.flags?.part2 ?? 0;
    const call = (i: number): Service => ({
      id: 'act-' + (i + 1), en: `\u{1F4FB} Infection alert, act ${i + 1}: ${ACTS[i].en}${done > i ? ' \u2713' : ''}`,
      ko: `\u{1F4FB} 감염 경보 ${i + 1}막: ${ACTS[i].ko}${done > i ? ' \u2713' : ''}`, cost: 0,
      run: () => {
        if (G.stars > 0) { G.hud.toast(bi('Lose the police first.', '먼저 경찰을 따돌리세요.'), 2200); return false; }
        G.flushSave();
        startAct(i);
        return false;
      },
    });
    return done < ACTS.length ? [call(Math.min(done, ACTS.length - 1))] : ACTS.map((_, i) => call(i));
  }

  private command(hold: boolean): boolean {
    const G = this.game;
    if (!G.buddy.hired) { G.hud.toast(bi('Hire Bonnie at the gun shop first.', '먼저 총기 상점에서 보니를 고용하세요.'), 2200); return false; }
    G.buddy.setHold(hold);
    G.hud.toast(hold ? bi('Bonnie holds this spot and covers you.', '보니가 이 자리에서 엄호해요.') : bi('Bonnie follows you again.', '보니가 다시 따라와요.'), 2200);
    return true;
  }

  /** Put the player's last car (or a fresh one of the selected kind) on the nearest road a short way off, facing along it. */
  /** A rented bicycle or scooter waits on the nearest road (only one rental at a time; it is not yours to keep). */
  /** Taxi fast travel to the places beyond the tunnel that you have been to (fare by distance). */
  private taxis(): Service[] {
    const G = this.game, tr = G.transit, f = G.save.flags ?? {};
    const pl = G.humans.player;
    return tr.shuttle.filter((s) => (!s.flag || f[s.flag]) && Math.hypot(s.sx - pl.x, s.sz - pl.z) > 120).map((s) => ({
      id: 'taxi-' + s.name[0], en: `Taxi: ${s.name[0]}`, ko: `택시: ${s.name[1]}`, cost: Math.round((15 + Math.round(Math.hypot(s.sx - pl.x, s.sz - pl.z) / 30)) * G.residents.discount),
      run: () => {
        if (G.stars > 0) { G.hud.toast(bi('No taxi while the police are after you', '경찰에 쫓기는 동안은 택시를 탈 수 없어요'), 2200); return false; }
        G.travelTo(s.sx, s.sz, s.heading, `${bi('Taxi:', '택시:')} ${bi(s.name[0], s.name[1])}`);
      },
    }));
  }

  private rentalCar: import('./vehicles').GameVehicle | null = null;
  private rent(kind: 'bicycle' | 'scooter'): boolean {
    const G = this.game;
    const p = G.humans.player;
    let best: { x: number; z: number; dx: number; dz: number } | null = null, bd = 1e9;
    for (const s of G.world.segments) {
      if (s.len < 20) continue;
      const d = Math.hypot(s.x - p.x, s.z - p.z);
      if (d > 10 && d < bd) { bd = d; best = s; }
    }
    if (!best) return false;
    if (this.rentalCar && G.vehicles.includes(this.rentalCar) && this.rentalCar !== G.driving) G.removeVehicle(this.rentalCar);
    const v = G.spawnVehicle(kind, G.paintOf(kind), best.x, best.z, Math.atan2(best.dx, best.dz), 'parked');
    this.rentalCar = v;
    G.hud.toast(bi('Your rental is waiting on the nearest road. Look for it on the map.', '대여한 탈것이 가까운 길에 있어요. 지도에서 찾아보세요.'), 2800);
    return true;
  }

  private bringCar(): boolean {
    const G = this.game;
    const p = G.humans.player;
    let best: { x: number; z: number; dx: number; dz: number } | null = null, bd = 1e9;
    for (const s of G.world.segments) {
      if (s.len < 20) continue;
      const d = Math.hypot(s.x - p.x, s.z - p.z);
      if (d > 22 && d < bd) { bd = d; best = s; }
    }
    if (!best) return false;
    const old = G.lastDriven;
    let kind = old && G.vehicles.includes(old) && !old.ctrl.wrecked ? old.kind : G.save.selected;
    if (old && G.vehicles.includes(old) && !old.ctrl.wrecked && old !== G.driving) G.removeVehicle(old);
    const v = G.spawnVehicle(kind, G.paintOf(kind), best.x, best.z, Math.atan2(best.dx, best.dz), 'parked');
    v.owned = true;
    G.lastDriven = v;
    G.hud.toast(bi('Dave dropped your car off. Look for it on the map.', '데이브가 차를 가져다 놨어요. 지도에서 찾아보세요.'), 2800);
    return true;
  }

  toggle(): void { if (this.open) this.close(); else this.show(); }

  show(): void {
    const G = this.game;
    if (G.state !== 'play' || G.inside || G.bag.open) return;
    if (!this.el) { this.el = document.createElement('div'); this.el.id = 'phone'; document.body.appendChild(this.el); }
    this.render();
    this.el.classList.add('open');
    this.open = true;
    try { document.exitPointerLock?.(); } catch { /* optional */ }
  }
  close(): void { this.el?.classList.remove('open'); this.open = false; }

  private render(): void {
    const G = this.game;
    const el = this.el!;
    el.innerHTML = `<div class="phone-panel"><h3>${bi('PHONE', '휴대폰')}</h3><div class="phone-cash">$${Math.floor(G.cash).toLocaleString('en-US')}</div><div class="phone-rep">${G.reputation.line(G.focusX, G.focusZ)}</div></div>`;
    const panel = el.firstElementChild as HTMLElement;
    // during a daily run the phone can only call it off (no taxis, deliveries or house calls)
    const quit: Service = { id: 'daily-quit', en: 'Quit the daily run', ko: '일일 런 포기', cost: 0, run: () => { G.daily.fail(bi('you quit', '포기했어요')); } };
    const todo = G.daily.active ? [] : G.today.list();
    if (todo.length) {
      panel.insertAdjacentHTML('beforeend', `<h4>${bi('TO DO TODAY', '오늘 할 일')}</h4>`);
      for (const t of todo) {
        const b = document.createElement('button');
        b.className = 'phone-item phone-todo';
        b.dataset.todo = t.id;
        b.innerHTML = `<span>${t.label}</span><small>${t.reward} · ${Math.round(t.dist / 5) * 5} m</small>`;
        b.addEventListener('click', () => { G.today.go(t); this.close(); });
        panel.appendChild(b);
      }
      panel.insertAdjacentHTML('beforeend', `<h4>${bi('CALL', '전화')}</h4>`);
    }
    const shut: HTMLButtonElement[] = [];
    for (const s of G.daily.active ? [quit] : this.services()) {
      const lvl = s.need === 'daily' ? (G.sideOpen ? 9 : 0) : s.need === '*' ? (G.challenge.unlocked ? 9 : 0) : s.need ? G.npcs.level(s.need) : 9;
      const cd = Math.max(0, 30 - (this.clock - (this.last[s.id] ?? -999)));
      const b = document.createElement('button');
      b.className = 'phone-item';
      const locked = lvl < 1;
      b.disabled = locked || cd > 0;
      b.innerHTML = `<span>${bi(s.en, s.ko)}</span><small>${locked ? (s.need === 'daily' ? bi('unlocks after the story opening', '스토리 도입부를 마치면 열려요') : s.need === '*' ? bi('unlocks after the story or 50% city completion', '스토리 완료 또는 도시 완성도 50% 후 열려요') : bi('make friends first (3 chats)', '먼저 친구가 되세요 (대화 3번)')) : cd > 0 ? `${Math.ceil(cd)}s` : s.cost ? `$${s.cost}` : bi('free', '무료')}</small>`;
      b.addEventListener('click', () => {
        if (s.cost && !G.pay(s.cost)) return;
        const r = s.run();
        if (r === false) { G.cash += s.cost; G.hud.setCash(G.cash); } else this.last[s.id] = this.clock;
        this.render();
      });
      if (locked) shut.push(b);
      else panel.appendChild(b);
    }
    if (shut.length) {
      const d = document.createElement('details');
      d.className = 'phone-locked';
      d.open = this.showLocked;
      d.innerHTML = `<summary>\u{1F512} ${bi(`${shut.length} more open as you go`, `나중에 열리는 기능 ${shut.length}개`)}</summary>`;
      d.addEventListener('toggle', () => { this.showLocked = d.open; });
      d.append(...shut);
      panel.appendChild(d);
    }
    const x = document.createElement('button');
    x.className = 'phone-close';
    x.textContent = bi('Close (O)', '닫기 (O)');
    x.addEventListener('click', () => this.close());
    panel.appendChild(x);
  }

  update(dt: number): void {
    const G = this.game;
    this.clock += dt;
    if (G.mode === 'story' && G.story.done && G.state === 'play' && this.clock > 8 && !G.dialogue.active && !G.save.flags?.part2Seen && !storyKit().done) {
      (G.save.flags ??= {}).part2Seen = 1;
      G.saveDirty = true;
      G.hud.toast(bi('Your phone is ringing: an infection alert at the harbour. Open the phone [O] when you are ready.', '휴대폰이 울려요: 항구에 감염 경보예요. 준비되면 휴대폰[O]을 여세요.'), 8000);
    }
    if (G.state !== 'play' || G.inside) { if (this.open) this.close(); return; }
    if (G.input.wasPressed('KeyO')) this.toggle();
    if (G.input.wasPressed('KeyY')) { if (G.buddy.hired) this.command(!G.buddy.holding); }
  }
}
