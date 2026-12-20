import type { Game } from './game';
import { Game as GameClass } from './game';
import { bi } from './i18n';
import { BANK_STAGE } from './progression';
import { OWNABLE, type OwnableShop } from './progress';
import type { Room } from './interiors';
import { rand01 } from './rng';

/** What the counters and desks inside the shops do (buying, resting, the bank), kept apart from the game loop. */
export class Shops {
  private disguiseUntil = 0;
  /** True while a shop's till is still empty from your robbery (the owner remembers). */
  wasRobbed(id: string): boolean { return (this.robbed[id] ?? 0) > this.now(); }

  constructor(private G: Game) {}

  private shiftAt: Record<string, number> = {};
  private working = false;
  /** A short shift in a room where there is nothing to buy: the person behind the counter offers it, it pays by the clock (more at night and in the rush), and the room needs a rest (90 s) before the next. */
  shift(id: string, base: number, who: [string, string], ask: [string, string], done: [string, string]): void {
    const G = this.G;
    const wait = (this.shiftAt[id] ?? 0) - this.now();
    if (wait > 0) { G.hud.toast(bi(`${who[0]}: "Come back in ${Math.ceil(wait)} s, we are caught up."`, `${who[1]}: "${Math.ceil(wait)}초 뒤에 오세요, 지금은 일이 없어요."`), 2200); return; }
    const pay = Math.round(base * G.clock.workPay() * (0.9 + rand01() * 0.3));
    if (this.working) return;
    this.working = true;
    G.hud.toast(`${bi(who[0], who[1])}: ${bi(ask[0], ask[1]).replace('#', String(pay))}`, 2400);
    const room = G.inside;
    // the shift runs five seconds (a count on the screen); walking out of the room ends it with no pay
    let left = 5;
    const tick = (): void => {
      if (G.inside !== room || G.state !== 'play') { this.working = false; G.hud.toast(bi('You left before the shift ended.', '근무가 끝나기 전에 나갔어요.'), 1600); return; }
      left--;
      if (left > 0) { G.popups.spawn(G.humans.player.x, 3, G.humans.player.z, `${bi('Working...', '일하는 중...')} ${left}`, '#cfd8e6'); window.setTimeout(tick, 1000); return; }
      this.working = false; this.shiftAt[id] = this.now() + 90;
      G.addCash(pay, 'other');
      G.popups.spawn(G.humans.player.x, 3, G.humans.player.z, `${bi(done[0], done[1])} +$${pay}`, '#3dff8a');
    };
    window.setTimeout(tick, 1000);
  }

  wardrobeNear(room: Room): boolean {
    const pl = this.G.humans.player;
    return room.id === 'home' && Math.hypot(pl.x - (room.ox + 5.6), pl.z - (room.oz + 3.0)) < 2.4;
  }

  // ---- bowling in the arcade (H): a power meter sweeps back and forth, press H to stop it; the nearer the middle the more pins fall
  bowl: { t: number; pos: number } | null = null;
  startBowling(): void {
    const G = this.G;
    if (this.bowl) { this.stopBowling(); return; }
    if (!G.pay(80)) return;
    this.bowl = { t: 0, pos: 0 };
    G.hud.toast(bi('Bowling! Press H when the marker is in the middle.', '볼링! 마커가 가운데 올 때 H를 누르세요.'), 2400);
  }
  private stopBowling(): void {
    const G = this.G;
    if (!this.bowl) return;
    const miss = Math.abs(this.bowl.pos - 0.5) * 2;       // 0 = dead centre, 1 = the gutter
    const pins = Math.max(0, Math.min(10, Math.round(10 - miss * 11 + (rand01() - 0.5) * 1.5)));
    const prize = pins >= 10 ? 400 : pins >= 8 ? 150 : pins >= 5 ? 60 : 0;
    this.bowl = null;
    G.hud.showGig(false);
    const pl = G.humans.player;
    if (prize > 0) { G.addCash(prize, 'other'); G.popups.spawn(pl.x, 3, pl.z, `+$${prize}`, '#35e0ff'); }
    G.hud.toast(pins >= 10 ? bi('STRIKE!', '스트라이크!') : `${pins} ${bi('pins', '핀')}${prize ? ` - $${prize}` : bi(' - better luck next time', ' - 다음엔 더 잘해봐요')}`, 2600);
  }
  updateBowling(dt: number, room: Room): void {
    if (!this.bowl) return;
    if (room.id !== 'arcade') { this.bowl = null; this.G.hud.showGig(false); return; }
    this.bowl.t += dt * 1.6;
    const ph = this.bowl.t % 2;
    this.bowl.pos = ph < 1 ? ph : 2 - ph;
    const cells = 15, at = Math.round(this.bowl.pos * (cells - 1));
    let bar = '';
    for (let i = 0; i < cells; i++) bar += i === at ? '\u25C6' : i === Math.floor(cells / 2) ? '|' : '\u00B7';
    this.G.hud.showGig(true, bi('BOWLING', '볼링'), bar, bi('[H] throw', '[H] 던지기'));
  }

  // ---- robbing a till: with a gun out, press G at a counter (donut shop, arcade, clothes shop)
  private robbed: Record<string, number> = {};
  private now(): number { return performance.now() / 1000; }
  canRob(room: Room): boolean {
    return ['donut', 'arcade', 'clothes'].includes(room.id) && !!this.G.guns.current() && (this.robbed[room.id] ?? 0) <= this.now();
  }
  rob(room: Room): void {
    const G = this.G;
    if (!['donut', 'arcade', 'clothes'].includes(room.id)) return;
    if (!G.guns.current()) { G.hud.toast(bi('You need a gun out to rob the till', '금고를 털려면 총이 필요해요'), 2000); return; }
    if ((this.robbed[room.id] ?? 0) > this.now()) { G.hud.toast(bi('The till is empty - come back later', '금고가 비었어요 - 나중에 오세요'), 2000); return; }
    this.robbed[room.id] = this.now() + 300;
    const loot = (room.id === 'arcade' ? 500 : room.id === 'clothes' ? 400 : 300) + Math.floor(rand01() * 400);
    G.addCash(loot, 'other');
    G.addHeat(100);
    G.progress.add('robberies');
    const pl = G.humans.player;
    G.popups.spawn(pl.x, 3, pl.z, `+$${loot}`, '#ffd23a');
    G.hud.toast(bi('Hands up! You grab the cash - the alarm is ringing!', '손 들어! 돈을 챙겼지만 경보가 울려요!'), 3000);
    G.audio.scream();
  }

  // ---- the bank heist: crack the vault (the alarm goes off at once), stay put until it opens, then get out
  heist: { t: number } | null = null;
  private heistCooldown = 0;
  vaultNear(room: Room): boolean {
    const pl = this.G.humans.player;
    return !!room.vault && Math.hypot(pl.x - room.vault.x, pl.z - room.vault.z) < 2.6;
  }
  startHeist(): void {
    const G = this.G;
    if (this.heist) return;
    if (!G.progression.allows(BANK_STAGE)) { G.hud.toast(bi('The vault is out of your league. Come back as a Kingpin.', '이 금고는 아직 당신에게 무리예요. 제왕이 되어서 오세요.'), 3000); return; }
    if (this.heistCooldown > 0) { G.hud.toast(bi('The vault was just emptied - come back later', '금고가 방금 털렸어요 - 나중에 다시 오세요'), 2400); return; }
    // a C4 charge blows the vault door in half the time
    const c4 = G.gear.count('c4') > 0;
    if (c4) G.gear.spend('c4');
    this.heist = { t: c4 ? 8 : 18 };
    G.addHeat(180); // the alarm: three stars the moment you start
    G.hud.toast(c4 ? bi('BOOM! C4 on the vault door. ALARM! Hold on a few seconds!', '쾅! 금고 문에 C4. 경보! 몇 초만 버티세요!') : bi('ALARM! Stay at the vault until it opens!', '경보! 금고가 열릴 때까지 버티세요!'), 2600);
  }
  /** Runs while you are inside the bank. */
  updateHeist(dt: number, room: Room): void {
    const G = this.G;
    this.heistCooldown = Math.max(0, this.heistCooldown - dt);
    if (!this.heist) return;
    if (!this.vaultNear(room)) { this.heist = null; G.hud.showGig(false); G.hud.toast(bi('You ran - the vault stayed shut', '도망쳐서 금고가 열리지 않았어요'), 2400); return; }
    this.heist.t -= dt;
    G.hud.showGig(true, bi('BANK HEIST', '은행 강도'), bi('Cracking the vault...', '금고 해제 중...'), `${Math.max(0, Math.ceil(this.heist.t))}s`);
    if (this.heist.t <= 0) {
      const loot = 3500 + Math.floor(rand01() * 3000);
      this.heist = null;
      this.heistCooldown = 600;
      G.hud.showGig(false);
      const pl = G.humans.player;
      G.popups.spawn(pl.x, 3, pl.z, `$${loot.toLocaleString('en-US')}`, '#ffd23a');
      G.bus.emit({ type: 'heist' });
      // the cash is hot until you shake the police (Bonnie helps carry it out: +25%)
      G.truckHeist.beginEscape(loot * (G.buddy.hired ? 1.25 : 1), ['BANK HEIST', '은행 강도']);
    }
  }

  action(room: Room): void {
    if (room.street) { this.G.streetShops.action(room); return; }
    if (room.valley) { this.G.valley.action(room); return; }
    if (room.country) { this.G.countrylife.action(room); return; }
    const pl = this.G.humans.player;
    switch (room.id) {
      case 'donut':
        if (pl.hp >= pl.maxHp) { this.G.hud.toast(bi('You are not hungry!', '배고프지 않아요!')); return; }
        if (!this.G.pay(this.G.mood.saved ? 5 : 10)) return;
        pl.hp = pl.maxHp; this.G.popups.spawn(pl.x, 3, pl.z, bi('Yum! Full HP', '냠! 체력 회복'), '#ff8fb8');
        break;
      case 'motel':
        if (!this.G.pay(40)) return;
        pl.hp = pl.maxHp; this.G.humans.armor = Math.max(this.G.humans.armor, 0);
        this.G.flushSave();
        this.G.hud.toast(bi('Rested and saved', '쉬었고 저장했어요'), 2000);
        break;
      case 'casino': {
        if (!this.G.pay(200)) return;
        if (rand01() < 0.47) { this.G.addCash(400, 'other'); this.G.popups.spawn(pl.x, 3, pl.z, bi('Red! +$400', '빨강! +$400'), '#ffd23a'); }
        else this.G.popups.spawn(pl.x, 3, pl.z, bi('Black. The house wins.', '검정. 하우스가 이겼어요.'), '#9aa0ad');
        break;
      }
      case 'arcade': {
        if (!this.G.pay(50)) return;
        const roll = rand01();
        const prize = roll < 0.45 ? 0 : roll < 0.75 ? 25 : roll < 0.92 ? 100 : roll < 0.985 ? 250 : 1000;
        if (prize > 0) { this.G.addCash(prize, 'other'); this.G.popups.spawn(pl.x, 3, pl.z, `+$${prize}`, '#35e0ff'); }
        else this.G.popups.spawn(pl.x, 3, pl.z, bi('Try again!', '다시 도전!'), '#9aa0ad');
        break;
      }
      case 'clothes': {
        const disguise = this.G.stars > 0;
        if (disguise) { // a change of clothes while wanted: only if nobody saw you come in, and not again for a while
          if (!this.G.hideouts.canHide()) { this.G.hud.toast(bi('The police are too close to change!', '경찰이 너무 가까워서 갈아입을 수 없어요!'), 2200); return; }
          if (this.disguiseUntil > this.now()) { this.G.hud.toast(bi('Same disguise again? They will recognise you. Wait a bit.', '또 변장하면 알아봐요. 잠시 기다려요.'), 2600); return; }
        }
        if (!this.G.pay(100)) return;
        this.G.save.outfit = ((this.G.save.outfit ?? 0) + 1) % GameClass.OUTFITS.length;
        this.G.applyOutfit(this.G.save.outfit);
        this.G.popups.spawn(pl.x, 3, pl.z, bi('New look!', '새 옷!'), '#b084ff');
        if (disguise) {
          this.disguiseUntil = this.now() + 180;
          this.G.coolHeat(0, 0.5);
          this.G.hud.toast(bi('Disguised! The heat drops.', '변장 성공! 수배가 줄어요.'), 2400);
        }
        break;
      }
      case 'bank': {
        const n = Math.floor(this.G.cash);
        if (n < 100) { this.G.hud.toast(bi('Bring at least $100 to deposit', '입금은 최소 $100부터예요')); return; }
        this.G.cash -= n; this.G.save.bank = (this.G.save.bank ?? 0) + n;
        this.G.popups.spawn(pl.x, 3, pl.z, bi(`Deposited $${n.toLocaleString('en-US')}`, `$${n.toLocaleString('en-US')} 입금`), '#ffd23a');
        this.G.flushSave();
        break;
      }
      case 'hospital': {
        const cost = this.G.stars > 0 ? 250 : 120;
        if (pl.hp >= pl.maxHp && this.G.humans.armor >= 50) { this.shift('hospital', 45, ['Nurse Joy', '조이 간호사'], ['"You are fine! Want to help with the paperwork? $#."', '"건강하네요! 서류 정리 좀 도와줄래요? #달러."'], ['Filed the charts', '차트 정리 완료']); return; }
        this.G.hud.toast(bi('Dr. Amir: "Sit down. This will not hurt much."', '아미르 선생: "앉으세요. 많이 안 아파요."'), 1800);
        if (!this.G.pay(cost)) return;
        pl.hp = pl.maxHp; this.G.humans.armor = Math.max(this.G.humans.armor, 50);
        this.G.popups.spawn(pl.x, 3, pl.z, bi('Patched up: full HP and armour', '치료 완료: 체력과 방탄'), '#ff8a8a');
        break;
      }
      case 'police': {
        if (this.G.stars <= 0) { this.shift('police', 60, ['Sgt. Vega', '베가 경사'], ['"Nothing to report. Care to sort the evidence boxes? $#."', '"신고할 건 없네요. 증거 상자 정리 좀 할래요? #달러."'], ['Sorted the evidence', '증거 정리 완료']); return; }
        if (!this.G.pay(400 * this.G.stars)) return;
        this.G.clearWanted();
        this.G.hud.toast(bi('Fine paid. The wanted level is gone.', '벌금을 냈어요. 수배가 풀렸어요.'), 2600);
        break;
      }
      case 'firehouse': {
        if (this.G.humans.armor >= 50) { this.shift('firehouse', 55, ['Chief Okoro', '오코로 대장'], ['"You are kitted out. Help wash the engine? $#."', '"장비는 충분하네요. 소방차 세차 좀 도울래요? #달러."'], ['Washed the engine', '소방차 세차 완료']); return; }
        if (!this.G.pay(120)) return;
        this.G.humans.armor = 50;
        this.G.popups.spawn(pl.x, 3, pl.z, bi('Fire crew vest: +50 armour', '소방대 조끼: 방탄 +50'), '#ffb08a');
        break;
      }
      case 'cafe': {
        if (pl.hp >= pl.maxHp) { this.shift('cafe', 30, ['Barista Lin', '바리스타 린'], ['"No coffee needed? Help behind the counter for $#."', '"커피는 필요 없죠? 카운터 일 도와주면 #달러."'], ['Served the lunch crowd', '손님들 주문 처리 완료']); return; }
        if (!this.G.pay(8)) return;
        pl.hp = Math.min(pl.maxHp, pl.hp + pl.maxHp * 0.3);
        this.G.popups.spawn(pl.x, 3, pl.z, bi('Coffee! +30% HP', '커피! 체력 +30%'), '#e0b88a');
        break;
      }
      case 'gun': this.G.openGarage('arms'); break;
      case 'garage': this.G.hideouts.openCounter(); break;
      case 'home': {
        pl.hp = pl.maxHp;
        const comfort = this.G.homeDecor.comfort;
        this.G.humans.armor = Math.max(this.G.humans.armor, comfort);
        this.G.flushSave();
        this.G.hud.toast(comfort ? bi(`Rested well and saved (+${comfort} armour)`, `푹 쉬었고 저장했어요 (방어력 +${comfort})`) : bi('Rested and saved', '쉬었고 저장했어요'), 2000);
        break;
      }
    }
  }

  /** Savings earn 1% a minute of play, up to $300 a minute, and cannot be lost to a bust. */
  private bankTimer = 0;
  tickBank(dt: number): void {
    const b = this.G.save.bank ?? 0;
    if (b <= 0) return;
    this.bankTimer += dt;
    if (this.bankTimer >= 60) { this.bankTimer -= 60; this.G.save.bank = b + Math.min(300, Math.floor(b * 0.01)); }
  }

  deskNear(room: Room): boolean {
    const pl = this.G.humans.player;
    return !!room.desk && Math.hypot(pl.x - room.desk.x, pl.z - room.desk.z) < 2.4;
  }

  /** Buy the shop, or collect the income it has earned while you were away. */
  deskAction(room: Room): void {
    if (room.id === 'bank') {
      const b = this.G.save.bank ?? 0;
      if (b <= 0) { this.G.hud.toast(bi('Your account is empty', '계좌가 비어 있어요')); return; }
      this.G.save.bank = 0; this.G.addCash(b, 'other');
      this.G.popups.spawn(this.G.humans.player.x, 3, this.G.humans.player.z, `+$${b.toLocaleString('en-US')}`, '#ffd23a');
      this.G.flushSave();
      return;
    }
    const id = room.id as OwnableShop;
    const pl = this.G.humans.player;
    if (!this.G.progress.owned.includes(id)) {
      if (!this.G.pay(OWNABLE[id].price)) return;
      this.G.progress.buy(id);
      this.G.hud.toast(`${bi('You own', '소유')} ${bi(room.en, room.ko)}! +$${OWNABLE[id].perMin}/min`, 3200);
    } else {
      const n = this.G.progress.collect(id);
      if (n <= 0) { this.G.hud.toast(bi('Nothing to collect yet', '아직 받을 돈이 없어요')); return; }
      this.G.addCash(n, 'other');
      this.G.popups.spawn(pl.x, 3, pl.z, `+$${n.toLocaleString('en-US')}`, '#ffd23a');
    }
  }

  prompt(room: Room): string | null {
    const pl = this.G.humans.player;
    if (Math.hypot(pl.x - room.exit.x, pl.z - room.exit.z) < 2.4) return bi('[F] Leave', '[F] 나가기');
    if (this.wardrobeNear(room)) return this.G.stars > 0 ? bi('[F] Wardrobe: change into a disguise', '[F] 옷장: 변장하기') : bi('[F] Wardrobe: change clothes', '[F] 옷장: 옷 갈아입기');
    if (this.canRob(room) && Math.hypot(this.G.humans.player.x - room.counter.x, this.G.humans.player.z - room.counter.z) < 3.4) return bi('[G] Rob the till (gun out) - or [F] to shop', '[G] 금고 털기 (총 필요) - 또는 [F] 상점 이용');
    if (room.id === 'bank' && this.vaultNear(room)) return this.heist ? bi('Cracking the vault - stay here!', '금고 해제 중 - 움직이지 마세요!') : bi('[F] Crack the vault (sets off the alarm!)', '[F] 금고 털기 (경보가 울립니다!)');
    if (this.deskNear(room)) {
      if (room.id === 'bank') return `${bi('[F] Withdraw all', '[F] 전액 출금')} - $${Math.floor(this.G.save.bank ?? 0).toLocaleString('en-US')}`;
      const id = room.id as OwnableShop;
      if (!this.G.progress.owned.includes(id)) return `${bi('[F] Buy this shop', '[F] 이 가게 사기')} - $${OWNABLE[id].price.toLocaleString('en-US')} (${bi('earns', '수입')} $${OWNABLE[id].perMin}/${bi('min', '분')})`;
      return `${bi('[F] Collect shop income', '[F] 가게 수입 받기')} - $${Math.floor(this.G.progress.pending[id]).toLocaleString('en-US')}`;
    }
    if (Math.hypot(pl.x - room.counter.x, pl.z - room.counter.z) < 3.4) {
      if (room.street) return this.G.streetShops.prompt(room);
      if (room.valley) return this.G.valley.prompt(room);
      if (room.country) return this.G.countrylife.prompt(room);
      switch (room.id) {
        case 'donut': return this.G.mood.saved ? bi('[F] Buy a donut - $5 (hero discount!)', '[F] 도넛 구매 - $5 (영웅 할인!)') : bi('[F] Buy a donut - $10 (full HP)', '[F] 도넛 구매 - $10 (체력 회복)');
        case 'motel': return bi('[F] Rest and save - $40', '[F] 휴식 및 저장 - $40');
        case 'casino': return bi('[F] Roulette - $200 on red (pays $400, a little under half the time)', '[F] 룰렛 - 빨강에 $200 (이기면 $400, 확률은 절반 약간 아래)');
        case 'arcade': return this.bowl ? bi('Press [H] to throw!', '[H]를 눌러 던지세요!') : bi('[F] Slots - $50   [H] Bowling - $80', '[F] 게임기 - $50   [H] 볼링 - $80');
        case 'clothes': return this.G.stars > 0 ? bi('[F] Disguise - $100 (halves the heat)', '[F] 변장 - $100 (수배 절반)') : bi('[F] Try a new outfit - $100', '[F] 새 옷 입어보기 - $100');
        case 'bank': return bi('[F] Deposit all cash (safe from busts, +1%/min)', '[F] 전액 입금 (체포 안전, 분당 +1%)');
        case 'hospital': return bi(`[F] Get patched up - $${this.G.stars > 0 ? 250 : 120} (full HP and armour)`, `[F] 치료받기 - $${this.G.stars > 0 ? 250 : 120} (체력과 방탄 전부)`);
        case 'police': return this.G.stars > 0 ? bi(`[F] Pay the fine - $${400 * this.G.stars} (the wanted level goes away)`, `[F] 벌금 내기 - $${400 * this.G.stars} (수배가 풀려요)`) : bi('[F] Ask the desk sergeant', '[F] 당직 경사에게 말 걸기');
        case 'firehouse': return this.G.humans.armor >= 50 ? bi('[F] Help the crew - a short shift', '[F] 소방대 일 돕기 - 짧은 근무') : bi('[F] Fire crew vest - $120 (+50 armour)', '[F] 소방대 조끼 - $120 (방탄 +50)');
        case 'cafe': return this.G.humans.player.hp >= this.G.humans.player.maxHp ? bi('[F] Work a shift behind the counter', '[F] 카운터 일 돕기 (짧은 근무)') : bi('[F] Coffee - $8 (+30% HP)', '[F] 커피 - $8 (체력 +30%)');
        case 'gun': return bi('[F] Browse weapons', '[F] 무기 보기');
        case 'home': return this.G.stars > 0 ? bi('[F] Lie low here until the heat is gone', '[F] 수배가 풀릴 때까지 여기서 숨기') : bi('[F] Rest and save (free)', '[F] 쉬기와 저장 (무료)');
        case 'garage': return this.G.stars > 0 ? bi('[F] Garage - lie low here until the heat is gone', '[F] 차고 - 수배가 풀릴 때까지 숨어 있기') : bi('[F] Garage: repair, paint, vehicles', '[F] 차고: 수리, 도색, 차량');
      }
    }
    return null;
  }

}
