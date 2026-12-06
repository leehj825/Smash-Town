// The town's own life, made visible: regulars in the shops, people at home, the daily crowd, a town board with the news and gossip, a calendar,
// neighbours who quarrel (settle it!), a neighbourhood football match, favours between neighbours, and a trouble that runs for several days
// in one citizen's life. Everything is derived from the day number (so it needs almost no save data); a few counters live in save.flags.
import * as THREE from 'three';
import { bi } from './i18n';
import type { Game } from './game';
import type { Room } from './interiors';
import type { Lot } from './world';
import type { DScript } from './dialogue';
import { CAST, CITIZENS, hash, type Citizen } from './citizendata';
import { rand01 } from './rng';

const cx = (l: Lot): number => (l.x0 + l.x1) / 2, cz = (l: Lot): number => (l.z0 + l.z1) / 2;
const inLot = (l: Lot, x: number, z: number, m: number): boolean => x > l.x0 - m && x < l.x1 + m && z > l.z0 - m && z < l.z1 + m;

type Look = Citizen['look'];
const matCache = new Map<number, THREE.MeshLambertMaterial>();
const mat = (c: number): THREE.MeshLambertMaterial => { let m = matCache.get(c); if (!m) { m = new THREE.MeshLambertMaterial({ color: c }); matCache.set(c, m); } return m; };
const BOX = new THREE.BoxGeometry(1, 1, 1);
function part(g: THREE.Group, w: number, h: number, d: number, x: number, y: number, z: number, c: number): void {
  const m = new THREE.Mesh(BOX, mat(c)); m.scale.set(w, h, d); m.position.set(x, y, z); g.add(m);
}
/** A simple standing person made of boxes (like the shop clerks), in a citizen's own colours. */
export function figure(look: Pick<Look, 'shirt' | 'pants' | 'skin' | 'hair'>, scale = 1): THREE.Group {
  const g = new THREE.Group();
  part(g, 0.26, 0.8, 0.2, -0.17, 0.4, 0, look.pants); part(g, 0.26, 0.8, 0.2, 0.17, 0.4, 0, look.pants);
  part(g, 0.7, 0.75, 0.32, 0, 1.18, 0, look.shirt);
  part(g, 0.2, 0.7, 0.2, -0.46, 1.15, 0, look.shirt); part(g, 0.2, 0.7, 0.2, 0.46, 1.15, 0, look.shirt);
  part(g, 0.34, 0.36, 0.32, 0, 1.74, 0, look.skin); part(g, 0.38, 0.14, 0.36, 0, 1.94, 0, look.hair);
  g.scale.setScalar(scale);
  return g;
}

export interface BoardItem { day: number; en: string; ko: string }
interface Feud { day: number; a: number; b: number; lot: Lot; told: boolean; done: boolean }
interface Match { day: number; lot: Lot; told: boolean; cheered: boolean }
interface Favour { day: number; from: number; to: number; stage: 'offer' | 'carry' | 'done'; asked: boolean }

const CHAT: Record<string, [string, string][]> = {
  kind: [['"Lovely day, isn\'t it? Take care of yourself out there."', '"좋은 날이죠? 밖에서 몸조심해요."'], ['"The town feels friendlier lately. I think it is you."', '"요즘 마을이 다정해졌어요. 당신 덕분인 것 같아요."']],
  shy: [['"Oh... hi. I come here because it is quiet."', '"아... 안녕하세요. 여기가 조용해서 와요."'], ['"I do not talk much, but I notice everything."', '"말은 별로 없지만 다 보고 있어요."']],
  rowdy: [['"You look like trouble. I like that. What are you in for?"', '"문제 일으킬 얼굴인데. 맘에 들어요. 무슨 일이죠?"'], ['"Careful on the east side tonight."', '"오늘 밤 동쪽은 조심하세요."']],
  merchant: [['"Business is business. Spend something, will you?"', '"장사는 장사죠. 뭐 좀 사 가세요."'], ['"Prices are going up where the shops are closing."', '"가게가 문 닫는 곳은 물가가 올라요."']],
  curious: [['"Did you hear what happened on the board today?"', '"오늘 게시판 소식 들었어요?"'], ['"I keep a list of everything odd in this town."', '"이 마을의 이상한 일은 전부 적어 두고 있어요."']],
};
const GOSSIP: ((a: Citizen, b: Citizen) => [string, string])[] = [
  (a) => [`${a.name[0]} the ${a.job[0].toLowerCase()} won a small prize at the plaza.`, `${a.job[1]} ${a.name[1]}이(가) 광장에서 작은 상을 받았어요.`],
  (a, b) => [`${a.name[0]} and ${b.name[0]} were seen sharing an umbrella.`, `${a.name[1]}와(과) ${b.name[1]}이(가) 우산을 같이 쓰고 있었대요.`],
  (a) => [`${a.name[0]} says the coffee on Main Street is not what it used to be.`, `${a.name[1]}은(는) 메인 스트리트 커피가 예전 같지 않다고 해요.`],
  (a) => [`${a.name[0]} is learning the violin. The neighbours are... patient.`, `${a.name[1]}이(가) 바이올린을 배워요. 이웃들은... 참고 있어요.`],
  (a, b) => [`${a.name[0]} lent ${b.name[0]} a ladder. Nobody has seen it since.`, `${a.name[1]}이(가) ${b.name[1]}에게 사다리를 빌려줬는데 아무도 못 봤대요.`],
  (a) => [`${a.name[0]} was out all night. The dog knows where.`, `${a.name[1]}이(가) 밤새 밖에 있었대요. 개는 어디인지 알아요.`],
];

/** The people of the town living where you can see them. */
export class TownLife {
  /** The town board: newest first. */
  board: BoardItem[] = [];
  feud: Feud | null = null;
  match: Match | null = null;
  favour: Favour | null = null;
  readonly group = new THREE.Group();
  private figs: { g: THREE.Group; ax: number; az: number; role: string }[] = [];
  private figKey = '';
  private inFigs: { g: THREE.Group; id: number; x: number; z: number }[] = [];
  private inKey = '';
  private day = -1;
  private pulseHour = -1;
  private t = 0;
  private busy = 0;
  private shut = new Map<string, number>();
  private homeTold = new Set<number>();
  private chatted = new Set<number>();
  private matchT = 0;

  constructor(private G: Game) {
    G.scene.add(this.group);
    const bus = G.bus, at = (x: number, z: number): Room | null => this.shopAt(x, z, 20);
    bus.on('truckRobbed', () => this.post('The armoured truck was cleaned out in broad daylight.', '장갑 수송차가 대낮에 털렸어요.'));
    bus.on('jewelRobbed', () => this.post('A jeweller found its display case empty.', '보석상 진열장이 텅 비었어요.'));
    bus.on('heist', () => this.post('The bank vault was cracked. Everyone is talking about it.', '은행 금고가 털렸어요. 온 마을이 그 얘기예요.'));
    bus.on('panic', () => this.post('A chain of explosions sent the street running.', '연쇄 폭발에 거리가 아수라장이 됐어요.'));
    bus.on('turfCaptured', () => this.post('A gang block changed hands. The corner is quieter now.', '갱 구역 하나의 주인이 바뀌었어요. 골목이 조용해졌어요.'));
    bus.on('explosion', (e) => { if (!e.byPlayer) return; const r = at(e.x, e.z); if (r) this.damaged(r); });
  }

  // ------------------------------------------------------------------ the board
  post(en: string, ko: string): void {
    this.board.unshift({ day: this.G.clock.day, en, ko });
    if (this.board.length > 12) this.board.length = 12;
  }
  /** Read the board (a short run of dialogue lines, newest first). */
  readBoard(): void {
    const G = this.G, items = this.board.slice(0, 4);
    if (!items.length) { G.hud.toast(bi('The board is empty today.', '오늘은 게시판이 비어 있어요.'), 2200); return; }
    const script: DScript = {};
    items.forEach((b, i) => { script['n' + i] = { id: 'n' + i, who: [`Town board, day ${b.day}`, `마을 게시판 ${b.day}일째`], text: [b.en, b.ko], next: i + 1 < items.length ? 'n' + (i + 1) : undefined }; });
    G.dialogue.start(script, 'n0', null);
  }

  // ------------------------------------------------------------------ owners and shops
  ownerOf(room: Room): Citizen { const i = Math.max(0, this.G.interiors.rooms.indexOf(room)); return CITIZENS[Math.floor(hash(i * 17 + 3) * CAST)]; }
  private shopAt(x: number, z: number, r: number): Room | null {
    let best: Room | null = null, bd = r;
    for (const room of this.G.interiors.rooms) { if (!room.street || !room.door) continue; const d = Math.hypot(room.door.x - x, room.door.z - z); if (d < bd) { bd = d; best = room; } }
    return best;
  }
  /** A shop was hit (an explosion by you next to it): it shuts for the rest of the day. Once a day per shop. */
  private damaged(room: Room): void {
    const G = this.G, i = G.interiors.rooms.indexOf(room), key = `${i}:${G.clock.day}`;
    if (this.shut.has(key)) return;
    this.shut.set(key, 1);
    if (G.society.closeFor(room, 1)) {
      const o = this.ownerOf(room);
      this.post(`${o.name[0]}'s ${room.en.toLowerCase()} was damaged in a blast and is shut for the day.`, `${o.name[1]}의 ${room.ko}이(가) 폭발로 부서져 오늘은 문을 닫아요.`);
      G.townsfolk.addBond(o.id, -2);
    }
  }
  /** You put out a fire next to a shop: the owner thanks you. */
  fireSaved(x: number, z: number): void {
    const G = this.G, room = this.shopAt(x, z, 18); if (!room) return;
    const o = this.ownerOf(room);
    G.townsfolk.addBond(o.id, 2); G.society.add((G.humans.lotNear(x, z)?.district as string) ?? 'downtown', 0.03);
    G.hud.toast(bi(`${o.name[0]} of the ${room.en.toLowerCase()} thanks you for saving the shop.`, `${room.ko} ${o.name[1]}이(가) 가게를 구해 줘서 고맙다고 해요.`), 3400);
    this.post(`${o.name[0]} says the ${room.en.toLowerCase()} would be ash without the one who put the fire out.`, `${o.name[1]}은(는) 불을 꺼 준 사람이 없었다면 ${room.ko}이(가) 잿더미였을 거래요.`);
  }
  shopLost(room: Room, why: 'fire' | 'trade'): void {
    const o = this.ownerOf(room);
    this.post(why === 'fire' ? `${o.name[0]}'s ${room.en.toLowerCase()} burned out. It will reopen in two days.` : `${o.name[0]}'s ${room.en.toLowerCase()} has closed: not enough customers.`, why === 'fire' ? `${o.name[1]}의 ${room.ko}이(가) 불에 탔어요. 이틀 뒤 다시 열어요.` : `${o.name[1]}의 ${room.ko}이(가) 문을 닫았어요: 손님이 너무 적어요.`);
  }
  shopReopened(room: Room): void {
    const o = this.ownerOf(room);
    this.post(`${o.name[0]} reopens the ${room.en.toLowerCase()} with a fresh coat of paint.`, `${o.name[1]}이(가) 새로 칠하고 ${room.ko}을(를) 다시 열었어요.`);
  }

  // ------------------------------------------------------------------ the calendar
  /** What is on over the next few days: [day offset, en, ko]. */
  calendar(day = this.G.clock.day): [number, string, string][] {
    const out: [number, string, string][] = [];
    for (let k = 0; k < 4; k++) {
      const d = day + k;
      if (d % 3 === 0) out.push([k, 'Market day on Main Street (9-15h)', '메인 스트리트 장날 (9-15시)']);
      if (d % 4 === 1) out.push([k, 'Neighbourhood football in the park (16-18h)', '공원 동네 축구 (16-18시)']);
      if (d % 5 === 0) out.push([k, 'Morning marathon (7-8h)', '아침 마라톤 (7-8시)']);
      if (d % 7 === 3) out.push([k, 'Plaza festival (17-19h)', '광장 축제 (17-19시)']);
      if (d % 7 === 0) out.push([k, 'Fire drill at the fire house (14h)', '소방서 훈련 (14시)']);
      if (d % 10 === 5) out.push([k, 'Election day', '선거일']);
      if (d % 3 === 0 && k > 0) out.push([k, 'Neighbours may be quarrelling at the plaza', '광장에서 이웃끼리 다툴 수 있어요']);
    }
    return out;
  }
  readCalendar(): void {
    const G = this.G, rows = this.calendar(), day = G.clock.day;
    const script: DScript = {};
    const lines = rows.slice(0, 5);
    lines.forEach((r, i) => { script['c' + i] = { id: 'c' + i, who: [r[0] === 0 ? 'Today' : `In ${r[0]} day${r[0] > 1 ? 's' : ''}`, r[0] === 0 ? '오늘' : `${r[0]}일 뒤`], text: [r[1], r[2]], next: i + 1 < lines.length ? 'c' + (i + 1) : undefined }; });
    if (!lines.length) { G.hud.toast(bi(`Nothing special planned (day ${day}).`, `특별한 일정이 없어요 (${day}일째).`), 2200); return; }
    G.dialogue.start(script, 'c0', null);
  }
  /** Where the crowd is at this hour (the town keeps a rhythm: commuters, lunch, park, evening, night). */
  pulse(hour = this.G.clock.hour): { district: string; en: string; ko: string } {
    if (hour >= 6 && hour < 10) return { district: 'downtown', en: 'Commuters fill Downtown.', ko: '출근길 사람들이 시내를 채워요.' };
    if (hour >= 11 && hour < 14) return { district: 'plaza', en: 'The lunch crowd is out at the plaza.', ko: '점심 인파가 광장에 나왔어요.' };
    if (hour >= 14 && hour < 17) return { district: 'park', en: 'The park is full this afternoon.', ko: '오후의 공원이 붐벼요.' };
    if (hour >= 17 && hour < 22) return { district: 'oldtown', en: 'Old Town comes alive for the evening.', ko: '저녁의 올드타운이 살아나요.' };
    return { district: 'beach', en: 'Only night owls are about, mostly by the beach.', ko: '밤 올빼미들만 나와 있어요. 주로 해변에요.' };
  }

  // ------------------------------------------------------------------ shop regulars (inside)
  /** Who is sitting around in this shop at this time (up to two named citizens, always the same for the same hour of the same day). */
  regulars(room: Room, hour = this.G.clock.hour, day = this.G.clock.day): Citizen[] {
    const G = this.G, T = G.townsfolk;
    if (!room.door || !room.hours || !G.interiors.isOpen(room, hour)) return [];
    const dist = (G.humans.lotNear(room.door.x, room.door.z)?.district as string) ?? 'downtown', ri = G.interiors.rooms.indexOf(room);
    const owner = this.ownerOf(room).id;
    const pool = CITIZENS.filter((c) => c.id < CAST && c.id !== owner && T.available(c.id) && T.life[c.id]?.shop?.district === dist);
    const seed = ri * 31 + day * 7 + Math.floor(hour / 2) * 3;
    const n = pool.length ? 1 + Math.floor(hash(seed) * 2) : 0;
    const out: Citizen[] = [];
    for (let k = 0; k < n; k++) { const c = pool[Math.floor(hash(seed + k * 5 + 1) * pool.length)]; if (c && !out.includes(c)) out.push(c); }
    return out;
  }
  private syncInside(room: Room | null): void {
    const G = this.G;
    const key = room ? `${G.interiors.rooms.indexOf(room)}:${G.clock.day}:${Math.floor(G.clock.hour / 2)}` : '';
    if (key === this.inKey) return;
    this.inKey = key;
    for (const f of this.inFigs) this.group.remove(f.g);
    this.inFigs = [];
    if (!room || !room.street) return;
    const slots: [number, number][] = [[room.ox - 2.6, room.oz + 1.4], [room.ox + 2.2, room.oz + 2.4]];
    this.regulars(room).forEach((c, i) => {
      const g = figure(c.look, c.scale), s = slots[i];
      g.position.set(s[0], 0, s[1]); g.rotation.y = Math.PI * (0.9 + i * 0.3); this.group.add(g);
      this.inFigs.push({ g, id: c.id, x: s[0], z: s[1] });
    });
  }
  private regularNear(): { g: THREE.Group; id: number } | null {
    const pl = this.G.humans.player;
    return this.inFigs.find((f) => Math.hypot(f.x - pl.x, f.z - pl.z) < 1.9) ?? null;
  }
  /** Called each frame while the player is inside a room. Returns a prompt for a nearby regular. */
  insideTick(room: Room): string | null {
    this.syncInside(room);
    const r = this.regularNear(); if (!r) return null;
    const c = CITIZENS[r.id];
    return bi(`[F] Chat with ${c.name[0]} (${c.job[0]})`, `[F] ${c.name[1]}(${c.job[1]})와(과) 대화`);
  }
  /** F pressed inside: chat with a regular if one is close. Returns whether it was handled. */
  insideAction(): boolean {
    const r = this.regularNear(); if (!r) return false;
    const G = this.G, c = CITIZENS[r.id], T = G.townsfolk;
    const pool = CHAT[c.pers] ?? CHAT.kind, pick = pool[Math.floor(rand01() * pool.length)];
    const news = this.board[0];
    const text: [string, string] = news && rand01() < 0.4 ? [`"${news.en}"`, `"${news.ko}"`] : pick;
    G.dialogue.start({ t: { id: 't', who: [`${c.name[0]} (${c.job[0]})`, `${c.name[1]} (${c.job[1]})`], text } }, 't', null);
    if (!this.chatted.has(c.id)) { this.chatted.add(c.id); T.addBond(c.id, 1); }
    return true;
  }
  private leftRoom(): void { if (this.inKey) this.syncInside(null); }

  // ------------------------------------------------------------------ the outdoors
  update(dt: number): void {
    const G = this.G;
    if (G.inside) return;
    this.leftRoom();
    this.t += dt; if (this.busy > 0) this.busy -= dt;
    const day = G.clock.day;
    if (day !== this.day) { this.day = day; this.newDay(day); }
    const h = Math.floor(G.clock.hour);
    if (h !== this.pulseHour) { this.pulseHour = h; if ([7, 12, 15, 18, 23].includes(h) && G.sideOpen) { const p = this.pulse(h); G.hud.toast(bi(p.en, p.ko), 2600); } }
    this.syncOutdoor();
    this.animate(dt);
    if (this.t < 0.5) return;
    this.t = 0;
    if (G.state !== 'play' || !G.onFoot || G.dialogue.active || this.busy > 0 || !G.sideOpen) return;
    this.proximity();
  }

  private newDay(day: number): void {
    const G = this.G, T = G.townsfolk;
    this.homeTold.clear(); this.chatted.clear();
    if (this.feud && !this.feud.done) {
      const a = CITIZENS[this.feud.a], b = CITIZENS[this.feud.b];
      this.post(`${a.name[0]} and ${b.name[0]} are not speaking to each other any more.`, `${a.name[1]}와(과) ${b.name[1]}은(는) 이제 서로 말을 안 해요.`);
    }
    // gossip of the day
    const a = CITIZENS[Math.floor(hash(day * 5 + 1) * CAST)], b = CITIZENS[(a.id + 1 + Math.floor(hash(day * 5 + 2) * (CAST - 1))) % CAST];
    const gs = GOSSIP[Math.floor(hash(day * 5 + 3) * GOSSIP.length)](a, b); this.post(gs[0], gs[1]);
    // today's quarrel at the plaza or the park (every third day)
    this.feud = null; this.match = null;
    const open = G.humans.walkable.filter((l) => l.district === 'plaza' || l.district === 'park');
    const flags = G.save.flags ??= {};
    if (open.length && day % 3 === 0 && flags.fdr !== day) {
      const pa = CITIZENS.filter((c) => c.id < CAST && T.available(c.id));
      if (pa.length > 2) {
        const x = pa[Math.floor(hash(day * 7 + 1) * pa.length)];
        let y = pa[Math.floor(hash(day * 7 + 2) * pa.length)]; if (y === x) y = pa[(pa.indexOf(x) + 5) % pa.length];
        this.feud = { day, a: x.id, b: y.id, lot: open[Math.floor(hash(day * 7 + 3) * open.length)], told: false, done: false };
      }
    }
    // neighbourhood football
    const park = G.humans.walkable.find((l) => l.district === 'park');
    if (park && day % 4 === 1) this.match = { day, lot: park, told: false, cheered: false };
    // a favour between two neighbours
    this.favour = null;
    const pool = CITIZENS.filter((c) => c.id < CAST && T.available(c.id));
    if (pool.length > 3 && day % 2 === 1) {
      const from = pool[Math.floor(hash(day * 11 + 1) * pool.length)];
      let to = pool[Math.floor(hash(day * 11 + 2) * pool.length)]; if (to === from) to = pool[(pool.indexOf(from) + 3) % pool.length];
      this.favour = { day, from: from.id, to: to.id, stage: 'offer', asked: false };
    }
    // a trouble that runs for days in one life
    this.advanceTrouble(day);
  }

  // figures outdoors: the quarrel, the match
  private syncOutdoor(): void {
    const G = this.G, h = G.clock.hour;
    const fe = this.feud && !this.feud.done && h >= 10 && h < 20 ? this.feud : null;
    const ma = this.match && h >= 16 && h < 18 ? this.match : null;
    const key = `${fe ? 'f' + fe.day : ''}|${ma ? 'm' + ma.day : ''}`;
    if (key === this.figKey) return;
    this.figKey = key;
    for (const f of this.figs) this.group.remove(f.g);
    this.figs = [];
    if (fe) {
      const a = CITIZENS[fe.a], b = CITIZENS[fe.b], x = cx(fe.lot), z = cz(fe.lot);
      for (const [c, dx, ry] of [[a, -1.1, Math.PI / 2], [b, 1.1, -Math.PI / 2]] as [Citizen, number, number][]) {
        const g = figure(c.look, c.scale); g.position.set(x + dx, 0, z); g.rotation.y = ry; this.group.add(g); this.figs.push({ g, ax: x + dx, az: z, role: 'arg' });
      }
    }
    if (ma) {
      const x = cx(ma.lot), z = cz(ma.lot);
      for (let i = 0; i < 10; i++) {
        const team = i % 2, shirt = team ? 0xd94f4f : 0x4f8fd9;
        const g = figure({ shirt, pants: 0x222222, skin: 0xe0ac69, hair: 0x2a1a10 }, 0.95);
        const sx = Math.max(4, Math.min(18, ma.lot.x1 - ma.lot.x0 - 10)), sz = Math.max(4, Math.min(12, ma.lot.z1 - ma.lot.z0 - 10));
        const px = x + (hash(i * 3) - 0.5) * sx, pz = z + (hash(i * 3 + 1) - 0.5) * sz;
        g.position.set(px, 0, pz); this.group.add(g); this.figs.push({ g, ax: px, az: pz, role: 'play' });
      }
    }
  }
  private animate(dt: number): void {
    const t = this.G.time;
    this.matchT += dt;
    for (const f of this.figs) {
      if (f.role === 'arg') f.g.position.y = Math.abs(Math.sin(t * 6 + f.ax)) * 0.08;
      else if (f.role === 'play') { f.g.position.x = f.ax + Math.sin(t * 0.9 + f.az) * 3; f.g.position.z = f.az + Math.cos(t * 0.7 + f.ax) * 2.5; f.g.rotation.y = t * 0.9 + f.az; f.g.position.y = Math.abs(Math.sin(t * 5 + f.az)) * 0.1; }
    }
  }
  /** Markers on the map for what is going on (the quarrel, the match, a neighbour in trouble, a favour). */
  markers(): { x: number; z: number; color: string }[] {
    const out: { x: number; z: number; color: string }[] = [], h = this.G.clock.hour;
    if (this.feud && !this.feud.done && h >= 10 && h < 20) out.push({ x: cx(this.feud.lot), z: cz(this.feud.lot), color: '#ff9f3a' });
    if (this.match && h >= 16 && h < 18) out.push({ x: cx(this.match.lot), z: cz(this.match.lot), color: '#5ec46b' });
    const tr = this.troubleLot(); if (tr) out.push({ x: cx(tr), z: cz(tr), color: '#ff7fb0' });
    const f = this.favour;
    if (f && f.stage !== 'done') { const l = this.G.townsfolk.life[f.stage === 'offer' ? f.from : f.to]?.home; if (l) out.push({ x: cx(l), z: cz(l), color: '#ffe14d' }); }
    return out;
  }

  // ------------------------------------------------------------------ walking up to people
  private proximity(): void {
    const G = this.G, pl = G.humans.player, h = G.clock.hour;
    // someone in trouble at home
    const trl = this.troubleLot();
    if (trl && inLot(trl, pl.x, pl.z, 10)) { this.troubleTalk(); return; }
    // the quarrel
    const fe = this.feud;
    if (fe && !fe.done && !fe.told && h >= 10 && h < 20 && Math.hypot(pl.x - cx(fe.lot), pl.z - cz(fe.lot)) < 7) { fe.told = true; this.quarrel(fe); return; }
    // the match
    const ma = this.match;
    if (ma && !ma.cheered && h >= 16 && h < 18 && Math.hypot(pl.x - cx(ma.lot), pl.z - cz(ma.lot)) < 16) { this.cheer(ma); return; }
    // a favour
    const fv = this.favour;
    if (fv && fv.stage !== 'done') {
      const L = G.townsfolk.life;
      if (fv.stage === 'offer' && !fv.asked && inLot(L[fv.from].home, pl.x, pl.z, 10)) { fv.asked = true; this.askFavour(fv); return; }
      if (fv.stage === 'carry' && inLot(L[fv.to].home, pl.x, pl.z, 10)) { this.finishFavour(fv); return; }
    }
    // a friendly wave from a window at home
    if (h >= 18 || h < 7) {
      for (const c of CITIZENS) {
        if (c.id >= CAST || this.homeTold.has(c.id) || !G.townsfolk.available(c.id)) continue;
        const home = G.townsfolk.life[c.id].home;
        if (!home || !inLot(home, pl.x, pl.z, 6)) continue;
        const pl2 = G.townsfolk.plan(c.id);
        if (pl2.doing !== 'home' && pl2.doing !== 'sleep' && pl2.doing !== 'inside') continue;
        this.homeTold.add(c.id); G.townsfolk.addBond(c.id, 1);
        G.hud.toast(bi(`${c.name[0]}'s place (${c.job[0]}): a light is on, and a hand waves from the window.`, `${c.name[1]}의 집 (${c.job[1]}): 불이 켜져 있고 창가에서 손을 흔들어요.`), 3200);
        return;
      }
    }
  }
  private begin(): void { this.busy = 40; }

  // the quarrel: settle it
  private quarrel(fe: Feud): void {
    const G = this.G, a = CITIZENS[fe.a], b = CITIZENS[fe.b]; this.begin();
    const who: [string, string] = [`${a.name[0]} & ${b.name[0]}`, `${a.name[1]} & ${b.name[1]}`];
    const s: DScript = {
      s: { id: 's', who, text: ['"He took my spot at the bench!" "It was never your spot!" They both turn to you.', '"내 벤치 자리를 차지했어요!" "원래 네 자리 아니었어!" 둘이 당신을 돌아봐요.'],
        choices: [{ label: ['Calm them down', '진정시킨다'], next: 'calm' }, { label: ['Pick a side', '한쪽 편을 든다'], next: 'side' }] },
      calm: { id: 'calm', who, text: ['They glare, grumble, then shake hands. "Fine. Thank you."', '둘은 노려보다가 투덜대며 악수해요. "알았어요. 고마워요."'] },
      side: { id: 'side', who, text: [`Whose side?`, '누구 편이에요?'], choices: [{ label: [`${a.name[0]}'s`, `${a.name[1]} 편`], next: 'a' }, { label: [`${b.name[0]}'s`, `${b.name[1]} 편`], next: 'b' }] },
      a: { id: 'a', who, text: [`${a.name[0]} beams. ${b.name[0]} stomps off.`, `${a.name[1]}은(는) 활짝 웃고, ${b.name[1]}은(는) 씩씩대며 떠나요.`] },
      b: { id: 'b', who, text: [`${b.name[0]} beams. ${a.name[0]} stomps off.`, `${b.name[1]}은(는) 활짝 웃고, ${a.name[1]}은(는) 씩씩대며 떠나요.`] },
    };
    G.dialogue.start(s, 's', null, () => {
      const id = G.dialogue.lastId; fe.done = true; (G.save.flags ??= {}).fdr = fe.day;
      const T = G.townsfolk;
      if (id === 'calm') { T.addBond(fe.a, 2); T.addBond(fe.b, 2); G.addCash(G.scaled(60, 0.5), 'other'); this.post(`${a.name[0]} and ${b.name[0]} made up at the plaza, thanks to a stranger.`, `${a.name[1]}와(과) ${b.name[1]}은(는) 낯선 이의 도움으로 광장에서 화해했어요.`); }
      else if (id === 'a') { T.addBond(fe.a, 3); T.addBond(fe.b, -3); this.post(`${a.name[0]} won the argument with ${b.name[0]}. Somebody backed them up.`, `${a.name[1]}이(가) ${b.name[1]}과(와)의 다툼에서 이겼어요. 누군가 편을 들어 줬대요.`); }
      else { T.addBond(fe.b, 3); T.addBond(fe.a, -3); this.post(`${b.name[0]} won the argument with ${a.name[0]}. Somebody backed them up.`, `${b.name[1]}이(가) ${a.name[1]}과(와)의 다툼에서 이겼어요. 누군가 편을 들어 줬대요.`); }
      this.figKey = '';
    });
  }

  // the match
  private cheer(ma: Match): void {
    const G = this.G; ma.cheered = true;
    const win = hash(ma.day * 3 + 9) < 0.5;
    G.addCash(G.scaled(30, 0.5), 'other');
    G.hud.toast(bi(`You cheer at the park match. The ${win ? 'blues' : 'reds'} take it; a fan buys you a drink (+$30).`, `공원 축구 경기를 응원해요. ${win ? '파랑' : '빨강'}팀이 이겼고, 팬이 한잔 사 줘요 (+$30).`), 3600);
    this.post(`The ${win ? 'blue' : 'red'} team won the park match, and the crowd was loud.`, `공원 경기는 ${win ? '파랑' : '빨강'}팀이 이겼고 관중이 시끌벅적했어요.`);
    G.society.add('park', 0.02);
  }

  // a favour between neighbours
  private askFavour(fv: Favour): void {
    const G = this.G, a = CITIZENS[fv.from], b = CITIZENS[fv.to]; this.begin();
    const s: DScript = {
      s: { id: 's', who: [a.name[0], a.name[1]], text: [`"Could you take this parcel to ${b.name[0]} (${b.job[0]})? I cannot leave the house today."`, `"이 소포를 ${b.name[1]}(${b.job[1]})에게 갖다 줄래요? 오늘은 집을 비울 수 없어요."`],
        choices: [{ label: ['Sure', '그럴게요'], next: 'y' }, { label: ['Not now', '지금은 안 돼요'], next: 'n' }] },
      y: { id: 'y', who: [a.name[0], a.name[1]], text: ['"Thank you! Their place is marked on your map."', '"고마워요! 그 집을 지도에 표시했어요."'] },
      n: { id: 'n', who: [a.name[0], a.name[1]], text: ['"Oh. All right."', '"아... 알았어요."'] },
    };
    G.dialogue.start(s, 's', null, () => { if (G.dialogue.lastId === 'y') { fv.stage = 'carry'; G.hud.toast(bi(`Parcel for ${b.name[0]}: take it to their home.`, `${b.name[1]}에게 보낼 소포: 그 집으로 가져가세요.`), 3600); } else fv.stage = 'done'; });
  }
  private finishFavour(fv: Favour): void {
    const G = this.G, a = CITIZENS[fv.from], b = CITIZENS[fv.to]; fv.stage = 'done'; this.begin();
    const pay = G.scaled(150, 0.5); G.addCash(pay, 'other');
    G.townsfolk.addBond(fv.from, 1); G.townsfolk.addBond(fv.to, 1);
    G.hud.toast(bi(`${b.name[0]} takes the parcel from ${a.name[0]} with a smile: +$${pay}.`, `${b.name[1]}이(가) ${a.name[1]}의 소포를 웃으며 받아요: +$${pay}.`), 3600);
    this.post(`${a.name[0]} got a parcel to ${b.name[0]} on time, thanks to a helpful passer-by.`, `${a.name[1]}의 소포가 지나가던 사람 덕에 ${b.name[1]}에게 제시간에 도착했어요.`);
  }

  // ------------------------------------------------------------------ a trouble that runs for days
  /** Stage in save.flags `sg<id>`: 1 job lost (waiting for help), 2 helped (finds work soon), 3 ignored (leaves). 4 = settled. Only one at a time (`sgc` = id + 1). */
  private troubleId(): number { return ((this.G.save.flags ??= {}).sgc ?? 0) - 1; }
  private troubleLot(): Lot | null {
    const id = this.troubleId(); if (id < 0) return null;
    const f = this.G.save.flags;
    return (f?.['sg' + id] ?? 0) === 1 && f?.['sga' + id] !== this.G.clock.day ? this.G.townsfolk.life[id]?.home ?? null : null;
  }
  private advanceTrouble(day: number): void {
    const G = this.G, f = (G.save.flags ??= {}), T = G.townsfolk, id = this.troubleId();
    if (id >= 0) {
      const st = f['sg' + id] ?? 0, since = day - (f['sgd' + id] ?? day), c = CITIZENS[id];
      if (st === 1 && since >= 2) {                                   // nobody helped in time: they leave
        f['sg' + id] = 4; f.sgc = 0; f['lv' + id] = 4; G.saveDirty = true;
        this.post(`${c.name[0]} could not find work and has left town for a while.`, `${c.name[1]}은(는) 일자리를 못 찾아 한동안 마을을 떠났어요.`);
      } else if (st === 2 && since >= 2) {                            // helped: back on their feet, and grateful
        f['sg' + id] = 4; f.sgc = 0; G.saveDirty = true;
        const pay = G.scaled(300, 0.5); G.addCash(pay, 'other'); T.addBond(id, 3);
        G.hud.toast(bi(`${c.name[0]} found a new job and pays you back: +$${pay}.`, `${c.name[1]}이(가) 새 일자리를 구해 갚아요: +$${pay}.`), 4200);
        this.post(`${c.name[0]} (${c.job[0]}) is back at work, and tells everyone who helped.`, `${c.name[1]}(${c.job[1]})이(가) 다시 일을 하고, 도와준 사람 얘기를 하고 다녀요.`);
      }
      return;
    }
    if (day % 2 === 0) {
      const pool = CITIZENS.filter((c) => c.id < CAST && T.available(c.id) && (f['sg' + c.id] ?? 0) === 0 && T.life[c.id]?.home);
      if (!pool.length) return;
      const c = pool[Math.floor(hash(day * 13 + 5) * pool.length)];
      f.sgc = c.id + 1; f['sg' + c.id] = 1; f['sgd' + c.id] = day; G.saveDirty = true;
      this.post(`${c.name[0]} (${c.job[0]}) lost their job. They are home, worried.`, `${c.name[1]}(${c.job[1]})이(가) 일자리를 잃었어요. 집에서 걱정하고 있어요.`);
    }
  }
  private troubleTalk(): void {
    const G = this.G, f = (G.save.flags ??= {}), id = this.troubleId(), c = CITIZENS[id]; this.begin();
    const who: [string, string] = [c.name[0], c.name[1]];
    const s: DScript = {
      s: { id: 's', who, text: [`"I lost my job as a ${c.job[0].toLowerCase()}. Could you lend me $200 to get through the week?"`, `"${c.job[1]} 일을 잃었어요. 이번 주를 버틸 $200만 빌려줄래요?"`],
        choices: [{ label: ['Lend $200', '$200을 빌려준다'], next: 'y' }, { label: ['Sorry, no', '미안하지만 안 돼요'], next: 'n' }] },
      y: { id: 'y', who, text: ['"You are a lifesaver. I will pay you back, I promise."', '"생명의 은인이에요. 꼭 갚을게요."'] },
      n: { id: 'n', who, text: ['"I understand. Thanks for listening anyway."', '"이해해요. 들어 줘서 고마워요."'] },
    };
    G.dialogue.start(s, 's', null, () => {
      if (G.dialogue.lastId === 'y' && G.pay(200)) { f['sg' + id] = 2; f['sgd' + id] = G.clock.day; G.townsfolk.addBond(id, 2); }
      else { f['sga' + id] = G.clock.day; G.townsfolk.addBond(id, -1); }   // asked, but nobody paid: still waiting (and not asking again today)
      G.saveDirty = true;
    });
  }
}
