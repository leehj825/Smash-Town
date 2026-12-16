// The people of the shops: the clerk has a day (stocking shelves, sweeping, a break at lunch, mopping before closing and always back at the counter when
// you walk up), and walkers from the street come in, browse and leave. They are real people with the town's own models (humans.ts `spawnShopPerson`);
// only the broom, the box and the cup are little props that follow them. Everything is drawn only while the player is inside the room.
import * as THREE from 'three';
import type { Game } from './game';
import type { Room } from './interiors';
import { CITIZENS, hash } from './citizendata';
import { Role, type Human } from './humans';
import type { Look } from './characters';
import { St } from './combat';
import { bi } from './i18n';

const D = 10;

interface Fig { h: Human; x: number; z: number; ry: number }

const mk = (g: THREE.Group, w: number, h: number, d: number, y: number, c: number): void => { const q = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color: c })); q.position.y = y; g.add(q); };
const broom = (): THREE.Group => { const b = new THREE.Group(); mk(b, 0.05, 1.5, 0.05, 0.1, 0x8b6a3a); mk(b, 0.5, 0.12, 0.2, -0.65, 0xd8b84a); return b; };
const cup = (): THREE.Group => { const b = new THREE.Group(); const q = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.06, 0.12, 8), new THREE.MeshLambertMaterial({ color: 0xf4f4f4 })); b.add(q); return b; };
const box = (): THREE.Group => { const b = new THREE.Group(); mk(b, 0.4, 0.3, 0.3, 0, 0xc89a5a); return b; };

export type StaffAct = 'counter' | 'stock' | 'sweep' | 'break' | 'mop' | 'leave';
/** What the clerk of this shop is doing at this time of this day (the same for the same hour, so it can be tested). */
export function staffAct(room: Room, day: number, hour: number): StaffAct {
  const h = Math.floor(hour * 3) / 3, ri = room.ox;
  if (room.hours) { const close = room.hours[1] % 24; if (Math.floor(hour) === (close + 23) % 24) return 'mop'; }
  if (hour >= 12 && hour < 13.5 && hash(ri + day * 3) < 0.7) return 'break';
  const r = hash(ri * 0.7 + day * 11 + h * 13);
  return r < 0.5 ? 'counter' : r < 0.74 ? 'stock' : 'sweep';
}

interface Guest { id: number; left: number; fig: Fig | null; to: { x: number; z: number }; wait: number }
interface Visit { room: string; left: number; look: Look; scale: number }

export class ShopStaff {
  private clerk: Fig | null = null;
  private clerkId = -2;
  private room: Room | null = null;
  private act: StaffAct = 'counter';
  private t = 0;
  private group = new THREE.Group();
  private props: Record<'broom' | 'cup' | 'box', THREE.Group> = { broom: broom(), cup: cup(), box: box() };
  private guests: Guest[] = [];
  /** Walkers who are inside a shop right now (the shop's guest list while nobody is looking): room id, seconds left, how they look. */
  readonly visits: Visit[] = [];
  private timer = 6;
  constructor(private G: Game) {
    G.interiors.group.add(this.group);
    for (const p of Object.values(this.props)) { p.visible = false; this.group.add(p); }
    G.interiors.busy = (id) => this.guestsIn(id) > 0;
    G.interiors.lateOpen = (room) => (G.reputation.tier(room.door.x, room.door.z) === 'hostile' ? 1 : 0);
    G.humans.onShopEnter = (h, room, stay) => {
      this.visits.push({ room, left: stay, look: h ? { ...h.look } : G.humans.lookFromSeed(Math.floor(Math.random() * 1e5)), scale: h?.scale ?? 1 });
    };
  }

  /** How many guests this shop has right now. */
  guestsIn(id: string): number { return this.visits.filter((v) => v.room === id).length; }

  // ------------------------------------------------------------------ outdoors: walkers go in
  /** Every few seconds a stroller near an open shop door goes in to browse. */
  private greetT = 0;
  private evT = 0;
  /** The clerk has gone home for the night (they do not come back until the next visit). */
  clerkGone = false;
  private pick: { g: Guest; t: number } | null = null;
  private evDone = new Set<string>();
  /** Small happenings while you are inside: the clerk gives a regular a treat, calls closing time, or passes on a bit of town gossip. */
  private events(dt: number, room: Room): void {
    const G = this.G, c = this.clerk;
    if (!c || G.state !== 'play') return;
    const say = (en: string, ko: string): void => G.popups.spawn(c.x, 2.6, c.z, bi(en, ko), '#ffd9a0');
    if (this.pick) {
      const p = G.humans.player, f = this.pick.g.fig; this.pick.t -= dt;
      if (!f) this.pick = null;
      else if (Math.hypot(f.x - p.x, f.z - p.z) < 2.4) {
        const pay = 40; G.addCash(pay, 'other'); this.pick = null;
        say('Thank you for catching them!', '잡아줘서 고마워요!'); G.hud.toast(bi(`You stopped a pickpocket: +$${pay}.`, `소매치기를 막았어요: +$${pay}.`), 3000);
      } else if (this.pick.t <= 0) {
        const fee = Math.min(G.cash, 30); G.cash -= fee; G.saveDirty = true; G.hud.setCash(G.cash); this.pick = null;
        G.hud.toast(bi(`Your wallet feels lighter: -$${fee}.`, `지갑이 가벼워졌어요: -$${fee}.`), 3000);
      }
    }
    this.evT -= dt; if (this.evT > 0) return;
    this.evT = 20 + Math.random() * 25;
    const closes = room.hours ? room.hours[1] % 24 : -1, h = G.clock.hour;
    if (closes >= 0 && !this.evDone.has('close') && ((closes - h + 24) % 24) < 0.5 && G.interiors.isOpen(room, h)) {
      this.evDone.add('close'); say('We close soon!', '곧 문 닫아요!'); G.hud.toast(bi('The shop is about to close.', '가게가 곧 문을 닫아요.'), 2400); return;
    }
    const lv = G.townlife.loyaltyOf(room).level;
    if (lv >= 1 && !this.evDone.has('treat') && Math.hypot(G.humans.player.x - (room.ox + 3.33), G.humans.player.z - (room.oz - 3.4)) < 6) {
      this.evDone.add('treat'); G.humans.healPlayer(); say('On the house, regular!', '단골 서비스예요!');
      G.hud.toast(bi('The clerk gives you a treat: health restored.', '점원이 서비스를 줬어요: 체력 회복.'), 2600); return;
    }
    // the owner opens up to a regular, more at each level of the friendship
    if (lv >= 1 && !this.evDone.has('story')) {
      this.evDone.add('story');
      const L: [string, string][][] = [
        [['I opened this place with my savings. Every regular is a little thank-you.', '저축한 돈으로 이 가게를 열었어요. 단골 한 분 한 분이 고마워요.'], ['Mornings are my favourite: quiet, and the first smell of the day.', '저는 아침이 제일 좋아요. 조용하고, 하루의 첫 냄새가 나거든요.']],
        [['My mother used to say a shop is only as good as the people who come back. You came back.', '어머니가 그러셨어요. 가게는 다시 오는 사람만큼 좋아진다고요. 당신이 다시 왔네요.'], ['Business was slow last winter. People like you kept the lights on.', '지난겨울엔 장사가 안 됐어요. 당신 같은 분들이 불을 켜 줬어요.']],
        [['You are family now. If anybody gives you trouble in this street, you tell me.', '이제 가족이에요. 이 거리에서 누가 괴롭히면 저한테 말해요.'], ['Tonight I am closing early. Come by the back door sometime and eat with us.', '오늘은 일찍 닫아요. 언제 뒷문으로 와서 같이 먹어요.']],
      ];
      const set = L[Math.min(lv, 3) - 1], t = set[Math.floor(Math.random() * set.length)]; say(t[0], t[1]); return;
    }
    // a pickpocket among the guests: stop them (walk up close) or lose a little money
    if (this.guests.some((g) => g.fig) && !this.pick && !this.evDone.has('thief') && Math.random() < 0.5) {
      const g = this.guests.find((q) => q.fig)!; this.evDone.add('thief');
      this.pick = { g, t: 10 }; G.popups.spawn(g.fig!.x, 2.3, g.fig!.z, '!', '#ff5d5d');
      G.hud.toast(bi('Something is off about that visitor... keep an eye on them.', '저 손님이 수상해요... 눈여겨보세요.'), 2800); return;
    }
    // a surprise party for the family customers: the shop fills up for a while
    if (lv >= 3 && !this.evDone.has('party') && this.guests.length < 3 && G.clock.phase !== 'morning') {
      this.evDone.add('party');
      for (let i = this.guests.length; i < 3; i++) {
        const look = G.humans.lookFromSeed(Math.floor(room.ox) + i * 7), h = G.humans.spawnShopPerson(look, 1); if (!h) continue;
        const x = room.ox - 4 + i * 4, z = room.oz + 1.5, f: Fig = { h, x, z, ry: Math.PI };
        this.place(f); this.guests.push({ id: 90 + i, left: 40, fig: f, to: { x, z }, wait: 1 + i });
      }
      say('Surprise! Our family regular is here!', '깜짝! 우리 가족 같은 단골이 오셨어요!'); G.hud.toast(bi('The shop gives you a little welcome party.', '가게가 작은 환영 파티를 열어줬어요.'), 3000); return;
    }
    if (!this.evDone.has('gossip')) {
      this.evDone.add('gossip');
      const tips: [string, string][] = [
        ['They say the police go easy on drivers who stop right away.', '사고가 나도 바로 멈추면 경찰이 봐준대요.'],
        ['Roads get slick in the rain. Slow down in town.', '비 오면 길이 미끄러워요. 시내에서는 천천히 가세요.'],
        ['A district remembers how you treat it.', '동네는 당신이 어떻게 대했는지 기억해요.'],
        ['Take care in the crosswalks: people wait for you.', '횡단보도에서는 조심하세요. 사람들이 기다려요.'],
      ];
      const t = tips[Math.floor(Math.random() * tips.length)]; say(t[0], t[1]);
    }
  }
  /** In a district that likes you, now and then a passer-by nods and says hello. */
  private greet(dt: number): void {
    const G = this.G;
    if (G.stars > 0 || G.inside) return;
    const me = G.humans.player;
    if (G.reputation.tier(me.x, me.z) !== 'friendly') return;
    this.greetT -= dt; if (this.greetT > 0) return;
    this.greetT = 14 + Math.random() * 14;
    const h = G.humans.list.find((q) => q.active && q.role === Role.Civ && !q.fleeing && !q.thief && q.state === 1 && Math.hypot(q.x - me.x, q.z - me.z) < 6);
    if (h) G.popups.spawn(h.x, 2.4, h.z, bi('Hi there!', '안녕하세요!'), '#9be3a5');
  }
  outdoor(dt: number): void {
    const G = this.G;
    this.greet(dt);
    for (const v of this.visits) v.left -= dt;
    for (let i = this.visits.length - 1; i >= 0; i--) if (this.visits[i].left <= 0) this.visits.splice(i, 1);
    this.timer -= dt; if (this.timer > 0 || G.inside) return;
    const feel = G.reputation.tier(G.humans.player.x, G.humans.player.z);
    this.timer = (7 + Math.random() * 8) * (feel === 'hostile' ? 2.2 : feel === 'friendly' ? 0.7 : 1);   // a district that likes you fills its shops
    if (G.humans.list.filter((h) => h.shopGo).length >= 3) return;
    const hour = G.clock.hour, p = G.humans.player;
    const rooms = G.interiors.rooms.filter((r) => r.hours && r.door && r.door.x < 1e5 && G.interiors.isOpen(r, hour) && Math.hypot(r.door.x - p.x, r.door.z - p.z) < 70 && this.guestsIn(r.id) < 3);
    if (!rooms.length) return;
    const room = rooms[Math.floor(Math.random() * rooms.length)];
    const h = G.humans.list.find((q) => q.active && q.role === Role.Civ && !q.named && q.citizen < 0 && !q.ally && !q.gang && !q.thief && !q.fleeing && !q.cross && !q.buddy && !q.ride && !q.seated && !q.shelter && !q.shopGo && q.state === St.Walk && Math.hypot(q.x - room.door.x, q.z - room.door.z) < 28);
    if (!h) return;
    h.shopGo = { x: room.door.x, z: room.door.z, room: room.id, stay: 25 + Math.random() * 40, t: 0 };
  }

  // ------------------------------------------------------------------ indoors
  /** What the clerk looks like: the citizen who works here, else a stranger of the town in the shop's colour (a shirt of the shop's own). */
  private clerkLook(room: Room): { look: Look; scale: number; id: number } {
    const T = this.G.townsfolk, w = T.shop && T.shop.id >= 0 ? CITIZENS[T.shop.id] : null;
    if (w) return { look: { ...w.look }, scale: w.scale, id: w.id };
    return { look: { ...this.G.humans.lookFromSeed(Math.floor(room.ox)), shirt: room.color, tint: true }, scale: 1, id: -1 };
  }
  enter(room: Room): void {
    this.leave();
    this.room = room; this.t = 0;
    this.evT = 25 + Math.random() * 35; this.evDone = new Set(); this.pick = null; this.clerkGone = false;
    const hasClerk = !this.G.npcs.list.some((n) => n.def.room === room.id) && (room.hours || ['donut', 'gun', 'clothes', 'arcade', 'cafe'].includes(room.id) || room.street || room.valley || room.country);
    if (hasClerk) {
      const c = this.clerkLook(room), h = this.G.humans.spawnShopPerson(c.look, c.scale);
      if (h) {
        this.clerkId = c.id;
        this.act = staffAct(room, this.G.clock.day, this.G.clock.hour);
        const sp = this.spot(this.act, 0);
        this.clerk = { h, x: sp.x, z: sp.z, ry: sp.ry }; this.place(this.clerk);
      }
    }
    // the walkers who went in from the street are browsing now, in the clothes they came in
    this.visits.filter((v) => v.room === room.id).slice(0, 3).forEach((v, i) => {
      const h = this.G.humans.spawnShopPerson(v.look, v.scale); if (!h) return;
      const x = room.ox - 4 + i * 4, z = room.oz + 1.5, f: Fig = { h, x, z, ry: Math.PI };
      this.place(f); this.guests.push({ id: i, left: v.left, fig: f, to: { x, z }, wait: 1 + i });
    });
  }
  leave(): void {
    const H = this.G.humans;
    if (this.clerk) H.dismissShopPerson(this.clerk.h);
    for (const g of this.guests) if (g.fig) H.dismissShopPerson(g.fig.h);
    for (const p of Object.values(this.props)) p.visible = false;
    this.clerk = null; this.guests = []; this.room = null;
  }

  /** Where the clerk goes for each kind of work (world coordinates). */
  private spot(a: StaffAct, t: number): { x: number; z: number; ry: number } {
    const r = this.room!, ox = r.ox, oz = r.oz;
    switch (a) {
      case 'stock': { const side = hash(ox + Math.floor(this.G.clock.hour * 3)) < 0.5 ? -1 : 1; return { x: ox + side * 5.7, z: oz - 0.6 + 1.2 * Math.sin(t * 0.25), ry: -side * Math.PI / 2 }; }
      case 'sweep': return { x: ox + 3.2 * Math.sin(t * 0.45), z: oz + 2.4, ry: Math.cos(t * 0.45) > 0 ? Math.PI / 2 : -Math.PI / 2 };
      case 'mop': return { x: ox - 1.6 + 1.4 * Math.sin(t * 0.5), z: oz + 3.1, ry: Math.cos(t * 0.5) > 0 ? Math.PI / 2 : -Math.PI / 2 };
      case 'break': return { x: ox - 5.4, z: oz - 3.5, ry: Math.PI / 4 };
      case 'leave': return { x: r.exit.x, z: r.exit.z - 0.6, ry: Math.PI };
      default: return { x: ox + 3.33, z: oz - 3.4, ry: 0 };
    }
  }
  private place(f: Fig): void { f.h.x = f.x; f.h.z = f.z; f.h.heading = f.ry; }
  private clip(f: Fig, name: string): void { if (f.h.clip !== name) f.h.clip = name; }

  /** Move a person toward a point (walking clip on the way). Returns the distance left. */
  private step(f: Fig, tx: number, tz: number, speed: number, dt: number): number {
    const d = Math.hypot(tx - f.x, tz - f.z);
    if (d > 0.1) {
      const k = Math.min(1, speed * dt / d), want = Math.atan2(tx - f.x, tz - f.z);
      f.x += (tx - f.x) * k; f.z += (tz - f.z) * k;
      let da = want - f.ry; while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2; f.ry += da * Math.min(1, dt * 8);
      this.clip(f, 'walkCalm');
    }
    this.place(f);
    return d;
  }

  /** Every frame while the player is inside. */
  tick(dt: number): void {
    const room = this.room; if (!room) return;
    const G = this.G, p = G.humans.player; this.t += dt;
    this.events(dt, room);
    const c = this.clerk;
    if (c) {
      // the citizen who works the counter (Society names them once you are in): they take over the clerk's look
      const sid = G.townsfolk.shop?.id ?? -1;
      if (sid !== this.clerkId) { const L = this.clerkLook(room); this.clerkId = L.id; G.humans.dress(c.h, L.look, L.scale); }
      // somebody at the counter: the clerk is there; else the clerk's own work for the hour
      const near = Math.hypot(p.x - (room.ox + 3.33), p.z - (room.oz - 3.4)) < 5.2;
      // closing time: the clerk locks up and walks out the door for the night
      const closeIn = room.hours ? ((room.hours[1] % 24) - G.clock.hour + 24) % 24 : 99;
      if (closeIn < 0.12 && G.interiors.isOpen(room, G.clock.hour) && this.act !== 'leave') { G.popups.spawn(c.x, 2.6, c.z, bi('Good night!', '안녕히 가세요!'), '#ffd9a0'); }
      const want: StaffAct = closeIn < 0.12 ? 'leave' : near && this.act !== 'mop' ? 'counter' : staffAct(room, G.clock.day, G.clock.hour);
      if (want !== this.act) this.act = want;
      const sp = this.spot(this.act, this.t), speed = this.act === 'counter' ? 2.2 : 1.1;
      const d = this.step(c, sp.x, sp.z, speed, dt);
      if (this.act === 'leave' && d <= 0.5) { G.humans.dismissShopPerson(c.h); this.clerk = null; this.clerkGone = true; if (G.townsfolk.shop) { G.townsfolk.shop.x = 1e6; } }
      const there = d <= 0.15 && this.act !== 'sweep' && this.act !== 'mop';
      if (there) {
        let da = sp.ry - c.ry; while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2; c.ry += da * Math.min(1, dt * 6); this.place(c);
        this.clip(c, this.act === 'stock' ? 'idleExamine' : this.act === 'break' ? 'idleHold' : 'idleEase');
      } else if (d <= 0.15) this.clip(c, 'idleEase');
      if (G.townsfolk.shop) { G.townsfolk.shop.x = c.x; G.townsfolk.shop.z = c.z; }
      // the little props that follow the clerk
      const fx = Math.sin(c.ry), fz = Math.cos(c.ry), P = this.props, sw = Math.sin(this.t * 3.5);
      P.broom.visible = !!(this.act === 'sweep' || this.act === 'mop'); P.cup.visible = this.act === 'break' && there; P.box.visible = this.act === 'stock' && there;
      if (P.broom.visible) { P.broom.position.set(c.x + fx * 0.55 - fz * sw * 0.18, 0.75, c.z + fz * 0.55 + fx * sw * 0.18); P.broom.rotation.set(0.45 * fz, c.ry, -0.45 * fx); }
      if (P.cup.visible) P.cup.position.set(c.x + fx * 0.3, 1.25, c.z + fz * 0.3);
      if (P.box.visible) P.box.position.set(c.x + fx * 0.45, 1.2, c.z + fz * 0.45);
    }
    // the guests browse the shelves, then head for the door when their time is up
    for (const g of this.guests) {
      const f = g.fig; if (!f) continue;
      g.left -= dt;
      if (g.left <= 0) { const d = this.step(f, room.ox, room.oz + D / 2 - 0.4, 1.6, dt); if (d < 0.5) { G.humans.dismissShopPerson(f.h); g.fig = null; } continue; }
      const d = this.step(f, g.to.x, g.to.z, 1.2, dt);
      if (d < 0.2) {
        g.wait -= dt; this.clip(f, g.id % 2 ? 'idleLook' : 'idleExamine');
        if (g.wait <= 0) { g.wait = 2 + Math.random() * 3; const side = Math.random() < 0.5 ? -1 : 1; g.to = { x: room.ox + side * (3.5 + Math.random() * 2.2), z: room.oz - 2 + Math.random() * 5 }; }
      }
    }
  }
}
