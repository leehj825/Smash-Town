import type { Game } from './game';
import { Role, type Human } from './humans';
import { St } from './combat';
import { bi } from './i18n';
import { StreetShops } from './streetshops';

type Pair = [string, string];

const MORNING: Pair[] = [['Morning!', '좋은 아침!'], ['Hey, good morning.', '안녕, 좋은 아침이야.'], ['Off to work?', '출근하세요?']];
const DAY: Pair[] = [['Hi!', '안녕!'], ['Hey there.', '어, 안녕.'], ['Nice day, huh?', '날씨 좋죠?']];
const EVENING: Pair[] = [['Evening!', '좋은 저녁!'], ['Heading home?', '집에 가세요?'], ['Long day, huh?', '긴 하루였죠?']];
const NIGHT: Pair[] = [['Late one, huh?', '늦으셨네요?'], ['Be careful out there.', '조심해서 가요.'], ['*yawn* ...night.', '*하품* ...안녕히.']];
const SHOUTS: Pair[] = [['Hey! Watch it!', '야! 조심해!'], ['Slow down!', '천천히 가요!'], ['Are you crazy?!', '미쳤어요?!'], ['My goodness!', '세상에!']];
const DRUNK: Pair[] = [['*hic*', '*딸꾹*'], ['Whoa... the ground moves.', '우와... 땅이 움직여.'], ['Best night ever...', '최고의 밤이야...']];
const STREET_NAMES: Record<string, Pair> = { mart: ['the mart', '마트'], books: ['the bookshop', '서점'], pizza: ['the pizza place', '피자집'], barber: ['the barber', '미용실'], flowers: ['the flower shop', '꽃집'], cinema: ['the cinema', '영화관'], gym: ['the gym', '체육관'], karaoke: ['the karaoke bar', '노래방'] };

/**
 * Small things that make the street feel lived in, all of them cheap and all near you: neighbours greet each other (by the time of day), a late
 * walker mutters, people shout when you rush past, a stranger asks the way to a shop and tips you for staying, and the shopkeepers of the street
 * know their regulars.
 */
export class LifeEvents {
  private t = 2;
  private cool = new WeakMap<Human, number>();
  private clock = 0;
  private shopSaid: Record<string, number> = {};
  private asker: { h: Human; t: number; stay: number; shop: string } | null = null;
  private askCd = 40;
  private day = -1;
  private base = { smashes: 0, buys: 0, mended: 0 };
  private recapDone = true;
  /** For the tests and the stats: how many of each kind happened. */
  readonly count = { greet: 0, shout: 0, ask: 0, tip: 0, welcome: 0, hic: 0, window: 0, board: 0, meter: 0, truck: 0 };

  constructor(private game: Game) {}

  private line(list: Pair[]): string { const [en, ko] = list[Math.floor(Math.random() * list.length)]; return bi(en, ko); }
  private ready(h: Human): boolean { return (this.cool.get(h) ?? 0) < this.clock; }
  private calm(h: Human): boolean {
    return h.active && h.role === Role.Civ && !h.named && !h.ally && !h.gang && !h.thief && !h.fleeing && h.state === St.Walk && !h.cross;
  }

  update(dt: number): void {
    const G = this.game;
    this.clock += dt;
    if (G.state !== 'play' || G.inside) return;
    this.askCd -= dt;
    this.tickAsker(dt);
    this.recap();
    this.parking();
    this.truck();
    this.t -= dt;
    if (this.t > 0) return;
    this.t = 0.6;
    const fx = G.focusX, fz = G.focusZ;
    const near: Human[] = [];
    for (const h of G.humans.list) {
      if (!this.calm(h)) continue;
      if (Math.abs(h.x - fx) > 24 || Math.abs(h.z - fz) > 24) continue;
      near.push(h);
    }
    this.greetings(near);
    this.shouts(near);
    this.welcome();
    this.window();
    this.busStops();
    if (!this.asker && this.askCd <= 0) this.maybeAsk(near);
  }

  /** The morning news tells what the town did yesterday (what you smashed, how busy the shopping street was). */
  private recap(): void {
    const G = this.game, st = G.progress.stats, d = G.clock.day;
    if (this.day < 0) { this.day = d; this.base = { smashes: st.smashes, buys: st.buys, mended: st.mended }; return; }
    if (d !== this.day) {
      this.day = d; this.recapDone = false;
      this.last = { smashes: st.smashes - this.base.smashes, buys: st.buys - this.base.buys, mended: st.mended - this.base.mended };
      this.base = { smashes: st.smashes, buys: st.buys, mended: st.mended };
    }
    if (this.recapDone || G.clock.hour < 7 || G.clock.hour > 11) return;
    this.recapDone = true;
    const r = this.last;
    if (r.smashes >= 30) G.news.report('recap', true, undefined, [`Residents woke to wreckage: ${r.smashes} street props smashed yesterday. The city crews are on it.`, `어제 거리 물건 ${r.smashes}개가 부서졌습니다. 시청 수리반이 복구에 나섰습니다.`]);
    else if (r.buys >= 6) G.news.report('recap', true, undefined, ['The shopping street had a very busy day yesterday: shopkeepers are smiling.', '어제 번화가가 아주 붐볐습니다. 가게 주인들이 웃고 있어요.']);
    else if (r.smashes + r.buys > 0) G.news.report('recap', true, undefined, ['A quiet day in town yesterday. Good morning, everyone!', '어제는 조용한 하루였습니다. 모두 좋은 아침!']);
  }
  private last = { smashes: 0, buys: 0, mended: 0 };

  /** Leaving a car beside an open shop on the shopping street puts a coin in the meter ($3, once every five minutes per shop). */
  private wasDriving: { x: number; z: number; bike: boolean } | null = null;
  private meter: Record<string, number> = {};
  private parking(): void {
    const G = this.game;
    const d = G.driving && !G.onFoot ? G.driving : null;
    if (d) { this.wasDriving = { x: d.x, z: d.z, bike: d.isBike }; return; }
    const w = this.wasDriving;
    if (!w) return;
    this.wasDriving = null;
    if (w.bike || G.stars > 0 || G.mode === 'sandbox') return;
    for (const r of G.interiors.rooms) {
      if (!r.street || !G.interiors.isOpen(r, G.clock.hour) || (this.meter[r.id] ?? 0) > this.clock) continue;
      if (Math.hypot(r.door.x - w.x, r.door.z - w.z) > 14) continue;
      this.meter[r.id] = this.clock + 300;
      if (G.cash >= 3) { G.pay(3); G.popups.spawn(w.x, 2.6, w.z, bi('Parking meter -$3', '주차 미터기 -$3'), '#ffd23a'); this.count.meter++; }
      return;
    }
  }

  /** A food truck of yours parked where people walk sells to them: a customer every few seconds while it is daytime or evening. */
  private nextSale = 0;
  private truck(): void {
    const G = this.game;
    const h = G.clock.hour;
    const t = G.vehicles.find((v) => v.kind === 'foodtruck' && v.owned && v.ai === 'parked' && v !== G.driving);
    if (!t) return;
    const near = G.humans.list.filter((q) => q.active && q.role === 0 && Math.hypot(q.x - t.x, q.z - t.z) < 18).length;
    const serving = h >= 10 && h < 23 && near > 0 && Math.hypot(t.x - G.focusX, t.z - G.focusZ) < 120 && G.stars === 0 && G.mode !== 'sandbox';
    if (!!t.passengers !== serving) t.setPassengers(serving ? 1 : 0);
    if (!serving || this.clock < this.nextSale) return;
    this.nextSale = this.clock + 6 + Math.random() * 5;
    G.humans.gather(t.x, t.z, 26, 5, 4);
    const pay = Math.max(6, Math.round(G.scaled(11, 0.3) * (G.clock.lunch || G.clock.rush ? 1.5 : 1)));
    G.addCash(pay, 'gigs');
    G.popups.spawn(t.x, 3.6, t.z, `+$${pay}`, '#ffb36a');
    this.count.truck++;
  }

  private greetings(near: Human[]): void {
    const G = this.game, hr = G.clock.hour;
    const list = G.clock.phase === 'night' ? NIGHT : hr < 11.5 ? MORNING : hr >= 17 ? EVENING : DAY;
    for (let i = 0; i < near.length; i++) {
      const a = near[i];
      if (a.pauseT > 0 || a.buddy || a.leads || !this.ready(a)) continue;
      if (a.drunk && Math.random() < 0.25) {
        this.cool.set(a, this.clock + 9);
        G.popups.spawn(a.x, 2.7, a.z, this.line(DRUNK), '#ffd9a0'); this.count.hic++;
        continue;
      }
      for (let j = i + 1; j < near.length; j++) {
        const b = near[j];
        if (b === a || b.buddy || b.leads || !this.ready(b)) continue;
        if (Math.hypot(a.x - b.x, a.z - b.z) > 2.6) continue;
        this.cool.set(a, this.clock + 14); this.cool.set(b, this.clock + 14);
        G.popups.spawn(a.x, 2.7, a.z, this.line(list), '#bfe9ff');
        if (Math.random() < 0.6) window.setTimeout(() => { if (b.active) G.popups.spawn(b.x, 2.7, b.z, this.line(list), '#bfe9ff'); }, 700);
        this.count.greet++;
        return;
      }
    }
  }

  /** You rush past a walker, in a car or at a sprint: they say what they think of it. */
  private shouts(near: Human[]): void {
    const G = this.game, p = G.humans.player;
    const car = G.driving && !G.onFoot ? G.driving : null;
    const speed = car ? car.ctrl.speed : Math.hypot(p.mvx, p.mvz);
    if (speed < (car ? 9 : 5.5)) return;
    const px = car ? car.x : p.x, pz = car ? car.z : p.z;
    for (const h of near) {
      if (h === p || h.pauseT > 0 || !this.ready(h)) continue;
      if (Math.hypot(h.x - px, h.z - pz) > (car ? 4.2 : 2.4)) continue;
      this.cool.set(h, this.clock + 6);
      G.popups.spawn(h.x, 2.7, h.z, this.line(SHOUTS), '#ff9d8a');
      this.count.shout++;
      return;
    }
  }

  /** People wait at the bus shelters in the busy hours, and board a bus that stops there. */
  private busT = 0;
  private busStops(): void {
    const G = this.game;
    this.busT -= 0.6;
    if (this.busT > 0) return;
    this.busT = 4;
    const stops = G.transit.stops;
    let best = null as null | { x: number; z: number; sx: number; sz: number }, bd = 70;
    for (const s of stops) { const d = Math.hypot(s.x - G.focusX, s.z - G.focusZ); if (d < bd) { bd = d; best = s; } }
    if (!best) return;
    const busy = G.clock.rush || G.clock.lunch;
    // a bus that has slowed beside the stop takes the waiting people on board
    const bus = G.vehicles.find((v) => v.kind === 'bus' && !v.owned && Math.hypot(v.x - best!.x, v.z - best!.z) < 11 && Math.abs(v.ctrl.speed) < 4);
    if (bus) {
      let n = 0;
      for (const h of G.humans.list) {
        if (n >= 4 || !this.calm(h) || h.buddy || h.leads) continue;
        if (Math.hypot(h.x - best.sx, h.z - best.sz) < 9 && h.pauseT > 0) { G.humans.board(h); n++; this.count.board++; }
      }
      if (n) return;
    }
    if (busy) G.humans.gather(best.sx, best.sz, 0, 14, 20, (h) => !h.buddy && !h.leads && Math.random() < 0.7);
  }

  /** At lunch and in the evening people slow down in front of the open shops of the street: window shopping, so the doors have a small crowd. */
  private winT = 0;
  private window(): void {
    const G = this.game, hr = G.clock.hour;
    if (!((hr >= 11.5 && hr < 13.5) || (hr >= 17.5 && hr < 21))) return;
    this.winT -= 0.6;
    if (this.winT > 0) return;
    this.winT = 5;
    for (const r of G.interiors.rooms) {
      if (!r.street || !G.interiors.isOpen(r, hr)) continue;
      if (Math.hypot(r.door.x - G.focusX, r.door.z - G.focusZ) > 45) continue;
      G.humans.gather(r.door.x, r.door.z, 2.5, 16, 5, (h) => !h.buddy && !h.leads && Math.random() < 0.5);
      this.count.window++;
      return;
    }
  }

  /** The shopkeepers of the shopping street greet their regulars at the door. */
  private welcome(): void {
    const G = this.game;
    if (G.stars > 0 || (G.driving && !G.onFoot)) return;
    for (const r of G.interiors.rooms) {
      if (!r.street || !G.interiors.isOpen(r, G.clock.hour)) continue;
      const tier = G.streetShops.tier(r.id);
      if (!tier || (this.shopSaid[r.id] ?? 0) > this.clock) continue;
      if (Math.hypot(r.door.x - G.focusX, r.door.z - G.focusZ) > 7) continue;
      this.shopSaid[r.id] = this.clock + 150;
      const n = StreetShops.TIER_NAME[tier];
      G.popups.spawn(r.door.x, 3.2, r.door.z, bi(`Welcome back, ${n[0]}! The usual?`, `어서 오세요, ${n[1]}님! 늘 하던 걸로요?`), '#ffe27a');
      this.count.welcome++;
      return;
    }
  }

  /** A stranger stops you and asks the way to one of the shops on the street; stay with them a moment and they tip you. */
  private maybeAsk(near: Human[]): void {
    const G = this.game, p = G.humans.player;
    if (G.driving && !G.onFoot) return;
    const open = G.interiors.rooms.filter((r) => r.street && G.interiors.isOpen(r, G.clock.hour));
    if (!open.length) return;
    for (const h of near) {
      if (h === p || h.pauseT > 0 || h.buddy || h.leads || h.drunk) continue;
      const d = Math.hypot(h.x - p.x, h.z - p.z);
      if (d > 5 || d < 1.4) continue;
      if (Math.random() < 0.3 && G.errands.giveLetter()) {
        h.pauseT = 3; h.gawk = { x: p.x, z: p.z };
        G.popups.spawn(h.x, 2.8, h.z, bi('Could you take this letter to the shops? I am late! Thank you!', '이 편지 좀 가게에 전해 줄래요? 제가 늦었어요! 고마워요!'), '#ffffff');
        this.askCd = 70 + Math.random() * 60;
        return;
      }
      const room = open[Math.floor(Math.random() * open.length)];
      const nm = STREET_NAMES[room.id] ?? [room.en, room.ko];
      h.pauseT = 7; h.gawk = { x: p.x, z: p.z };
      this.asker = { h, t: 7, stay: 0, shop: room.id };
      this.askCd = 70 + Math.random() * 60;
      G.popups.spawn(h.x, 2.8, h.z, bi(`Excuse me, where is ${nm[0]}?`, `실례지만 ${nm[1]}이(가) 어디예요?`), '#ffffff');
      this.count.ask++;
      return;
    }
  }

  private tickAsker(dt: number): void {
    const a = this.asker;
    if (!a) return;
    const G = this.game, p = G.humans.player;
    a.t -= dt;
    if (!a.h.active || a.h.fleeing) { this.asker = null; return; }
    if (Math.hypot(a.h.x - p.x, a.h.z - p.z) < 3.4) a.stay += dt;
    if (a.stay >= 2) {
      const tip = G.scaled(10, 0.4);
      G.addCash(tip, 'other');
      G.popups.spawn(a.h.x, 2.8, a.h.z, bi(`Thank you so much! +$${tip}`, `정말 고마워요! +$${tip}`), '#7dff9a');
      this.count.tip++;
      a.h.pauseT = 0.8;
      this.asker = null;
    } else if (a.t <= 0) this.asker = null;
  }
}
