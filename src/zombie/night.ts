import type { DScript } from '../dialogue';
import { bi } from '../i18n';
import { rand01 } from '../rng';
import type { Beacon } from '../beacon';
import { loadZ, type PushBlip, type ZombieGame, type ZRules } from './core';
import type { Survivor, ZType, Zed } from './horde';

type Pair = [string, string];
const DONNA: Pair = ['Donna', '도나'], MAY: Pair = ['Grandma May', '그랜마 메이'], LOU: Pair = ['Captain Lou', '루 선장'], ME: Pair = ['You', '나'];

/** Every conversation of the story, one chain per scene. */
export const NIGHT_LINES: DScript = {
  a1: { id: 'a1', who: LOU, text: ['A ship came in at dusk with no crew on deck. Now half the harbour is walking funny.', '해질녘에 배 한 척이 빈 갑판으로 들어왔어. 지금 항구 사람 절반이 이상하게 걷고 있지.'], next: 'a2' },
  a2: { id: 'a2', who: LOU, text: ['It is a fever. They are not monsters, they are our neighbours. Knock them down, they will sleep it off.', '열병이야. 괴물이 아니라 우리 이웃이라고. 쓰러뜨리면 잠들어서 버틸 거야.'], next: 'a3' },
  a3: { id: 'a3', who: ME, text: ['Then let us keep them off the streets.', '그럼 거리에서부터 막죠.'] },
  b1: { id: 'b1', who: DONNA, text: ['Thank goodness! They have been scratching at my shutters for an hour.', '살았다! 한 시간째 셔터를 긁어 대고 있었어.'], next: 'b2' },
  b2: { id: 'b2', who: DONNA, text: ['Hold them off while I pack. Then walk me to the motel: it has a fence and a generator.', '짐 쌀 동안 막아 줘. 그다음 모텔까지 데려다줘. 거긴 울타리랑 발전기가 있어.'] },
  c1: { id: 'c1', who: DONNA, text: ['My nephew is a nurse. He says the clinic’s vaccine was in three crates at the harbour.', '조카가 간호사야. 병원 백신이 항구의 상자 세 개에 있대.'], next: 'c2' },
  c2: { id: 'c2', who: ME, text: ['Three crates. I will bring them.', '상자 세 개. 가져올게요.'] },
  d1: { id: 'd1', who: DONNA, text: ['We have the vaccine, but only May knows how to mix it. She taught chemistry for thirty years.', '백신은 구했는데 섞는 법은 메이만 알아. 삼십 년 화학을 가르쳤거든.'], next: 'd2' },
  d2: { id: 'd2', who: ME, text: ['Where is she? It is getting dark.', '어디 계시죠? 어두워지고 있어요.'] },
  e1: { id: 'e1', who: MAY, text: ['About time, dear. Mind the fast ones, they used to be the gym crowd.', '늦었구나, 얘야. 빠른 애들을 조심해. 헬스장 다니던 사람들이야.'] },
  f1: { id: 'f1', who: MAY, text: ['The big one at the plaza is sitting on the radio mast cables. No broadcast until he moves.', '광장의 덩치 큰 녀석이 방송탑 케이블을 깔고 앉았어. 저 녀석이 비키기 전엔 방송을 못 해.'] },
  g1: { id: 'g1', who: MAY, text: ['Cables are free. Get to City Hall: I need ninety seconds on air to fill the sprinkler planes.', '케이블이 풀렸어. 시청으로 가. 살포기를 채우려면 방송 구십 초가 필요해.'] },
  h1: { id: 'h1', who: MAY, text: ['Look up, dear.', '위를 보렴.'], next: 'h2' },
  h2: { id: 'h2', who: LOU, text: ['It is raining vaccine! They are waking up! Somebody put the kettle on.', '백신 비다! 다들 깨어나고 있어! 누가 물 좀 올려.'], next: 'h3' },
  h3: { id: 'h3', who: ME, text: ['Old Town is still standing. I am going to sleep for a week.', '올드타운은 무사해. 일주일은 자야겠다.'] },
};

const CHAPTERS: Pair[] = [
  ['1. The night ship', '1. 밤에 온 배'], ['2. Donut run', '2. 도넛 가게 구출'], ['3. Three crates', '3. 상자 세 개'],
  ['4. The chemist', '4. 화학 선생님'], ['5. The big one', '5. 덩치 큰 녀석'], ['6. On air', '6. 방송'],
];
const BROADCAST = 90;

/** 「Old Town Night」: a short story in six chapters, set after the finale of the main story. The chapter reached is saved. */
export class NightRules implements ZRules {
  readonly title: [string, string] = ['OLD TOWN NIGHT', '올드타운의 밤'];
  readonly help: [string, string] = ['After the city was saved, a ship came in with a fever aboard.', '도시를 구한 뒤, 열병을 실은 배 한 척이 들어왔어요.'];
  readonly canBuild = true;
  readonly canShop = true;
  ch = 0;
  /** Where in the chapter we are. */
  step = 0;
  private n = 0;
  private t = 0;
  private spawnT = 0;
  private who: Survivor | null = null;
  private crates: { x: number; z: number; beacon: Beacon }[] = [];
  private boss: Zed | null = null;
  private mark: Beacon | null = null;

  constructor(private z: ZombieGame) {}

  private get spots() { return this.z.game.world.landmarks.story; }

  start(): void {
    const Z = this.z, G = Z.game;
    this.ch = Math.min(loadZ().night?.ch ?? 0, CHAPTERS.length - 1);
    this.crates = []; this.who = null; this.boss = null; this.mark = null;
    Z.setCash(120 + this.ch * 120);
    Z.parts = 3; Z.vaccine = 2;
    if (this.ch >= 2 && !G.guns.has('smg')) G.guns.buyGun('smg');
    if (this.ch >= 4 && !G.guns.has('shotgun')) G.guns.buyGun('shotgun');
    this.begin(this.ch);
  }

  /** Set the scene of chapter `ch`. */
  private begin(ch: number): void {
    const Z = this.z, G = Z.game, s = this.spots;
    this.ch = ch; this.step = 0; this.n = 0; this.t = 0; this.spawnT = 1; this.who = null; this.boss = null; // (the last chapter's companion is gone, not lost)
    this.clearMark();
    Z.save({ night: { ch } });
    Z.horde.clear();
    for (const q of [...Z.survivors]) Z.dropSurvivor(q);
    for (const c of this.crates) Z.removeBeacon(c.beacon);
    this.crates = [];
    Z.sky(ch === 2 ? 'sunset' : 'night', ch === 0 ? 'fog' : ch === 4 ? 'storm' : ch === 5 ? 'rain' : 'clear');
    Z.heal();
    G.hud.toast(bi(CHAPTERS[ch][0], CHAPTERS[ch][1]), 4000);
    const at = (p: { x: number; z: number }, dx = 3, dz = 0) => Z.place(p.x + dx, p.z + dz);
    if (ch === 0) {
      at(s.gate, -5);
      Z.car('sedan', s.gate.x - 12, s.gate.z + 3, 0);
      this.talk('a1', () => { for (let i = 0; i < 6; i++) Z.spawnNear('walker', s.gate.x, s.gate.z, 10, 24, true); this.step = 1; });
    } else if (ch === 1) {
      at(s.gate, -5);
      Z.car('muscle', s.gate.x - 12, s.gate.z + 3, 0);
      this.who = Z.addSurvivor(s.donna.x, s.donna.z, 'donna', DONNA);
      this.mark = Z.beacon(s.donna.x, s.donna.z, 0x6bd1ff, 3);
    } else if (ch === 2) {
      at(s.motel);
      Z.car('pickup', s.motel.x + 9, s.motel.z, 0);
      for (const c of s.crates) this.crates.push({ x: c.x, z: c.z, beacon: Z.beacon(c.x, c.z, 0xffd23a, 2) });
      this.talk('c1', () => { this.step = 1; });
    } else if (ch === 3) {
      at(s.motel);
      Z.car('sedan', s.motel.x + 9, s.motel.z, 0);
      const spot = Z.ring(s.hall.x, s.hall.z, 90, 150) ?? { x: s.hall.x + 100, z: s.hall.z };
      this.who = Z.addSurvivor(spot.x, spot.z, 'grandma_may', MAY);
      this.mark = Z.beacon(spot.x, spot.z, 0x6bd1ff, 3);
      this.talk('d1', () => { this.step = 1; });
    } else if (ch === 4) {
      at(s.hall, 40);
      this.mark = Z.beacon(s.hall.x, s.hall.z, 0xff4a4a, 3);
      this.talk('f1', () => { this.step = 1; });
    } else {
      at(s.hall, 8);
      this.mark = Z.beacon(s.hall.x, s.hall.z, 0x6ef2c2, 4);
      this.talk('g1', () => { this.step = 1; this.t = BROADCAST; });
    }
  }

  private talk(id: string, done: () => void): void {
    this.z.game.dialogue.start(NIGHT_LINES, id, null, done);
  }
  private clearMark(): void { if (this.mark) { this.z.removeBeacon(this.mark); this.mark = null; } }
  private next(): void { this.begin(this.ch + 1); }

  private trickle(dt: number, x: number, z: number, every: number, most: number, types: ZType[], near = 22, far = 42): void {
    const Z = this.z;
    this.spawnT -= dt;
    if (this.spawnT > 0 || Z.horde.alive() >= most) return;
    this.spawnT = every;
    Z.spawnNear(types[Math.floor(rand01() * types.length)], x, z, near, far, true);
  }

  update(dt: number): void {
    const Z = this.z, G = Z.game, s = this.spots, who = this.who;
    const dist = (p: { x: number; z: number }) => Math.hypot(G.focusX - p.x, G.focusZ - p.z);
    if (who && !who.alive) {
      Z.end(false, bi('You could not save them', '지키지 못했어요'), bi(`${who.name[0]} was lost. "Play again" starts this chapter over.`, `${who.name[1]}를 잃었어요. "다시 하기"를 누르면 이 장을 다시 시작해요.`));
      return;
    }
    if (this.ch === 0) {
      if (this.step === 1 && Z.horde.alive() === 0) { this.step = 2; this.talk('a3', () => this.next()); }
    } else if (this.ch === 1 && who) {
      if (this.step === 0 && dist(who.h) < 6) this.talk('b1', () => { this.step = 1; this.t = 40; this.spawnT = 1; });
      else if (this.step === 1) {
        this.t -= dt;
        this.trickle(dt, who.h.x, who.h.z, 2.6, 8, ['walker', 'walker', 'runner'], 14, 30);
        if (this.t <= 0) { this.step = 2; who.follow = true; this.clearMark(); this.mark = Z.beacon(s.motel.x, s.motel.z, 0x6ef2c2, 2.5); G.hud.toast(bi('Donna is ready: to the motel!', '도나가 준비됐어요: 모텔로!'), 3000); }
      } else if (this.step === 2) {
        this.trickle(dt, G.focusX, G.focusZ, 3, 8, ['walker', 'walker', 'runner']);
        if (dist(s.motel) < 9 && Math.hypot(who.h.x - s.motel.x, who.h.z - s.motel.z) < 14) this.next();
      }
    } else if (this.ch === 2 && this.step === 1) {
      this.trickle(dt, G.focusX, G.focusZ, 2.4, 10, ['walker', 'walker', 'walker', 'runner', 'screamer']);
      for (const c of [...this.crates]) if (G.onFoot && dist(c) < 2.4) {
        this.crates.splice(this.crates.indexOf(c), 1);
        Z.removeBeacon(c.beacon);
        this.n++; Z.parts += 1; G.audio.cash();
        G.popups.spawn(c.x, 2, c.z, bi(`Vaccine crate ${this.n}/3`, `백신 상자 ${this.n}/3`), '#ffd23a');
        for (let i = 0; i < 3; i++) Z.spawnNear(i ? 'walker' : 'runner', c.x, c.z, 14, 26, true);
      }
      if (!this.crates.length) { Z.vaccine += 3; G.hud.toast(bi('Three vaccine bombs made! [6]', '백신 폭탄 3개를 만들었어요! [6]'), 3500); this.next(); }
    } else if (this.ch === 3 && this.step >= 1 && who) {
      if (this.step === 1) {
        this.trickle(dt, G.focusX, G.focusZ, 2.6, 8, ['walker', 'runner']);
        if (dist(who.h) < 6) { this.step = 2; this.talk('e1', () => { who.follow = true; this.step = 3; this.clearMark(); this.mark = Z.beacon(s.hall.x, s.hall.z, 0x6ef2c2, 2.5); for (let i = 0; i < 4; i++) Z.spawnNear('runner', who.h.x, who.h.z, 18, 30, true); }); }
      } else if (this.step === 3) {
        this.trickle(dt, G.focusX, G.focusZ, 2.2, 10, ['walker', 'runner', 'runner', 'screamer']);
        if (dist(s.hall) < 10 && Math.hypot(who.h.x - s.hall.x, who.h.z - s.hall.z) < 15) this.next();
      }
    } else if (this.ch === 4 && this.step >= 1) {
      if (this.step === 1) {
        this.boss = Z.horde.spawn('tank', s.hall.x, s.hall.z + 8, false);
        if (this.boss) {
          const h = this.boss.h;
          h.hp = h.maxHp = 900; h.scale = 1.8; h.zdmg = 30;
          this.step = 2;
          for (let i = 0; i < 4; i++) Z.spawnNear('shield', s.hall.x, s.hall.z, 6, 14);
        }
      } else if (this.boss) {
        this.trickle(dt, G.focusX, G.focusZ, 4, 9, ['walker', 'runner']);
        if (!this.boss.h.active || this.boss.h.hp <= 0) { this.boss = null; G.addCash(200, 'story'); this.next(); }
      }
    } else if (this.ch === 5 && this.step === 1) {
      // on air: stay near City Hall while the clock runs
      const near = dist(s.hall) < 45;
      if (near) this.t -= dt;
      this.trickle(dt, s.hall.x, s.hall.z, Math.max(0.9, 1.8 - (BROADCAST - this.t) / 90), Math.min(Z.horde.cap, 18), ['walker', 'walker', 'runner', 'runner', 'shield', 'screamer'], 24, 40);
      for (const q of Z.horde.list()) q.alerted = 30;
      if (this.t <= 0) this.finale();
    }
  }

  private finale(): void {
    const Z = this.z, G = Z.game;
    this.step = 2;
    Z.sky('noon', 'rain');
    for (const q of Z.horde.list()) Z.cure(q);
    G.audio.jingle();
    this.talk('h1', () => {
      Z.save({ night: { ch: 0 } });
      Z.end(true, bi('Old Town wakes up', '올드타운이 깨어났어요'), bi(`The fever is over. Knocked out or cured: ${Z.knockouts}.`, `열병이 끝났어요. 쓰러뜨리거나 치료한 수: ${Z.knockouts}.`));
    });
  }

  objective(): { text: string; x?: number; z?: number } {
    const Z = this.z, s = this.spots, who = this.who;
    const to = (text: string, p: { x: number; z: number }) => ({ text, x: p.x, z: p.z });
    if (this.ch === 0) return { text: bi(`Knock out the sick dockers (${Z.horde.alive()} left)`, `감염된 부두 사람들을 재우세요 (${Z.horde.alive()}명 남음)`) };
    if (this.ch === 1 && who) {
      if (this.step === 0) return to(bi('Find Donna at the donut shop', '도넛 가게의 도나를 찾으세요'), who.h);
      if (this.step === 1) return to(bi(`Guard Donna while she packs: ${Math.ceil(this.t)} s`, `도나가 짐 싸는 동안 지키기: ${Math.ceil(this.t)}초`), who.h);
      return to(bi('Take Donna to the motel', '도나를 모텔로 데려가세요'), s.motel);
    }
    if (this.ch === 2) {
      const c = this.crates[0];
      return c ? to(bi(`Collect the vaccine crates at the harbour (${3 - this.crates.length}/3)`, `항구에서 백신 상자 모으기 (${3 - this.crates.length}/3)`), c) : { text: '' };
    }
    if (this.ch === 3 && who) return this.step < 3 ? to(bi('Find Grandma May', '그랜마 메이를 찾으세요'), who.h) : to(bi('Bring May to City Hall', '메이를 시청으로 모셔가세요'), s.hall);
    if (this.ch === 4) return to(bi(`Knock out the big one${this.boss ? ` (${Math.ceil((this.boss.h.hp / this.boss.h.maxHp) * 100)}%)` : ''}`, `덩치 큰 녀석을 쓰러뜨리기${this.boss ? ` (${Math.ceil((this.boss.h.hp / this.boss.h.maxHp) * 100)}%)` : ''}`), this.boss?.h ?? s.hall);
    return to(bi(`Hold City Hall while May is on air: ${Math.ceil(Math.max(0, this.t))} s`, `메이가 방송하는 동안 시청 지키기: ${Math.ceil(Math.max(0, this.t))}초`), s.hall);
  }

  markers(push: PushBlip): void {
    for (const c of this.crates) push(c.x, c.z, '#ffd23a', false, 4);
  }

  stats(): string {
    return bi(`Chapter ${this.ch + 1}/${CHAPTERS.length}`, `${this.ch + 1}/${CHAPTERS.length}장`);
  }
}
