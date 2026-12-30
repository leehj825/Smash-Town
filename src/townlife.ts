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
import { Role, type Human } from './humans';
import { St } from './combat';

const BOARD_KEY = 'smashtown.board.v1';
type P2 = [string, string];
/** A quiet morning scene: one line, a small thing you can do, a small thing that happens. */
const scene = (who: P2, line: P2, ask: P2, reply: P2, fx: import('./dialogue').DEffect): DScript => ({
  n1: { id: 'n1', who, text: line, choices: [{ label: ask, next: 'n2', fx }, { label: ['Maybe later', '나중에요'], next: 'n3' }] },
  n2: { id: 'n2', who, text: reply },
  n3: { id: 'n3', who, text: ['Anytime, kid.', '언제든지, 얘야.'] },
});
const MORNING: Record<'donna' | 'park' | 'donnaLate' | 'parkLate', DScript[]> = {
  donna: [
    scene(['Donna', '도나'], ['First batch is out. Smell that? That is Tuesday, every day of the week.', '첫 반죽이 나왔어. 이 냄새 맡아 봐. 요일이 뭐든 이게 우리 가게의 아침이야.'], ['Help her carry the trays', '쟁반 나르는 걸 돕는다'], ['Thanks, kid. Here, for your trouble.', '고마워, 얘야. 수고비야.'], { cash: 12 }),
    scene(['Donna', '도나'], ["You know everyone on this street by now? Sooner or later they all come in for a donut.", '이제 이 거리 사람들 다 알겠지? 결국엔 다들 도넛 사러 들르거든.'], ['Ask her about the neighbours', '이웃들 이야기를 물어본다'], ["The baker next door never sleeps. The mechanic never pays on time. And I love them all.", '옆집 제빵사는 잠도 안 자고, 정비사는 외상을 안 갚지. 그래도 다들 좋아.'], { friend: ['donna', 1] }),
    scene(['Donna', '도나'], ['Take one. No, take one, I made too many again.', '하나 가져가. 아니, 가져가라니까. 또 너무 많이 만들었어.'], ['Take a donut', '도넛을 받는다'], ['There. Now go and look around town. It is a good day for it.', '자, 이제 동네 구경이나 해. 오늘 같은 날 딱이야.'], { gift: 'donut' }),
  ],
  donnaLate: [
    scene(['Donna', '도나'], ["Everyone on this street talks about you now. Good things, mostly. I made sure of it.", '이제 이 거리에서 다들 네 얘기를 해. 대부분 좋은 얘기야. 내가 그렇게 되도록 했거든.'], ['Thank her', '고맙다고 한다'], ['Come by any time. The back table is yours.', '언제든 들러. 안쪽 테이블은 네 자리야.'], { cash: 30 }),
    scene(['Donna', '도나'], ["When you got here you had twenty bucks and a look. Now look at you. Old Town suits you.", '네가 처음 왔을 땐 20달러랑 표정 하나뿐이었는데. 이젠 올드타운이 잘 어울려.'], ['Smile and pour the coffee', '웃으며 커피를 따른다'], ['Coffee is on the house. So is the donut.', '커피는 서비스야. 도넛도.'], { gift: 'donut' }),
  ],
  parkLate: [
    scene(['Mr. Park', '미스터 박'], ['You say hello to everybody now. That is how a stranger becomes a neighbour.', '이제 누구한테나 인사하네. 그렇게 낯선 사람이 이웃이 되는 거야.'], ['Tip your cap', '모자를 살짝 든다'], ['Take this. Rent was never the point of this motel.', '이거 받아. 이 모텔은 원래 방세가 목적이 아니었어.'], { cash: 40 }),
    scene(['Mr. Park', '미스터 박'], ['I used to think this town was dying. Then you came along and it started to hum again.', '이 동네가 죽어 간다고 생각했어. 그런데 네가 오고 나서 다시 웅성거리기 시작했지.'], ['Say it was the neighbours', '이웃들 덕이라고 한다'], ['Modest, too. Good. Now go on, the day is waiting.', '겸손하기도 하군. 좋아. 이제 가 봐, 하루가 기다려.'], { friend: ['park', 1] }),
  ],
  park: [
    scene(['Mr. Park', '미스터 박'], ['Slept badly. The motel sign hums all night. Still, it is my sign.', '잠을 설쳤어. 모텔 간판이 밤새 웅웅대거든. 그래도 내 간판이지.'], ['Sit with him a minute', '잠깐 옆에 앉아 준다'], ['Good company beats good coffee. Take this for the road.', '좋은 말동무는 좋은 커피보다 낫지. 가는 길에 쓰렴.'], { cash: 20 }),
    scene(['Mr. Park', '미스터 박'], ['When I came here the pier was just planks and a dream. Walk down there some time.', '내가 왔을 땐 부두가 판자 몇 장과 꿈뿐이었어. 언제 한번 걸어 봐.'], ['Ask about the old days', '옛날 얘기를 물어본다'], ['Every street here has a story. You are only starting to read them.', '여기 거리마다 이야기가 있지. 넌 이제 막 읽기 시작한 거야.'], { friend: ['park', 1] }),
    scene(['Mr. Park', '미스터 박'], ["A word of advice: shopkeepers remember who is kind. Say hello, spend a little.", '충고 하나: 가게 주인들은 친절한 사람을 기억해. 인사하고, 조금 팔아 줘.'], ['Promise to try', '그러겠다고 한다'], ['Good. Kindness is the only currency that never drops.', '좋아. 친절은 값이 안 떨어지는 유일한 화폐야.'], { cash: 15 }),
  ],
};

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

const LOYALTY = [3, 7, 12];
const TITLES: [string, string][] = [['Newcomer', '처음 온 손님'], ['Regular', '단골'], ['Favourite', '귀한 단골'], ['Family', '가족 같은 손님']];

export interface BoardItem { day: number; en: string; ko: string }
interface Feud { day: number; a: number; b: number; lot: Lot; told: boolean; done: boolean }
interface Match { day: number; lot: Lot; told: boolean; cheered: boolean; kind: 'match' | 'fair' | 'funeral'; from: number; to: number; ids: number[] }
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
  private inFigs: { g: THREE.Group | null; h: Human | null; id: number; x: number; z: number; ry: number; stool?: THREE.Mesh; shop?: boolean }[] = [];
  /** The croupier at the casino's roulette table. */
  private dealer: Human | null = null;
  private inKey = '';
  private day = -1;
  private pulseHour = -1;
  private t = 0;
  private busy = 0;
  private moved = false;
  private shut = new Map<string, number>();
  private homeTold = new Set<number>();
  private chatted = new Set<number>();

  constructor(private G: Game) {
    G.scene.add(this.group);
    try { const raw = localStorage.getItem(BOARD_KEY); const a = raw ? JSON.parse(raw) : null; if (Array.isArray(a)) this.board = a.filter((b: BoardItem) => b && typeof b.en === 'string' && typeof b.ko === 'string' && Number.isFinite(b.day)).slice(0, 12); } catch { /* a board that cannot be read starts empty */ }
    const bus = G.bus, at = (x: number, z: number): Room | null => this.shopAt(x, z, 20);
    bus.on('truckRobbed', () => this.post('The armoured truck was cleaned out in broad daylight.', '장갑 수송차가 대낮에 털렸어요.'));
    bus.on('casinoRobbed', () => this.post('The Golden Ace safe was emptied. The manager is not smiling.', '골든 에이스 금고가 비었어요. 지배인은 웃지 못해요.'));
    bus.on('jewelRobbed', () => this.post('A jeweller found its display case empty.', '보석상 진열장이 텅 비었어요.'));
    bus.on('cleanGetaway', (e) => this.contractDone(e));
    bus.on('cleanGetaway', (e) => this.post(e.quiet ? 'Nobody saw a thing: the job was clean and quiet.' : 'The getaway left half a street in ruins.', e.quiet ? '아무도 못 봤어요: 조용하고 깔끔한 작업이었어요.' : '도주 길에 거리 절반이 엉망이 됐어요.'));
    bus.on('heist', () => this.post('The bank vault was cracked. Everyone is talking about it.', '은행 금고가 털렸어요. 온 마을이 그 얘기예요.'));
    bus.on('panic', () => this.post('A chain of explosions sent the street running.', '연쇄 폭발에 거리가 아수라장이 됐어요.'));
    bus.on('turfCaptured', () => this.post('A gang block changed hands. The corner is quieter now.', '갱 구역 하나의 주인이 바뀌었어요. 골목이 조용해졌어요.'));
    for (const k of ['truckRobbed', 'jewelRobbed', 'casinoRobbed', 'heist'] as const) bus.on(k, () => this.suspect(1));
    bus.on('cleanGetaway', (e) => { if (!e.quiet) this.suspect(1); });
    bus.on('explosion', (e) => { if (!e.byPlayer) return; const r = at(e.x, e.z); if (r) this.damaged(r); });
  }

  // ------------------------------------------------------------------ the board
  post(en: string, ko: string): void {
    this.board.unshift({ day: this.G.clock.day, en, ko });
    if (this.board.length > 12) this.board.length = 12;
    try { localStorage.setItem(BOARD_KEY, JSON.stringify(this.board)); } catch { /* storage full or blocked: the board just is not kept */ }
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
  ownerOf(room: Room): Citizen { const i = Math.max(0, this.G.interiors.rooms.indexOf(room)), n = this.G.save.flags?.['ow' + i] ?? 0; return CITIZENS[Math.floor(hash(i * 17 + 3 + n * 101) * CAST)]; }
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
    (G.save.flags ??= {})['lit_' + room.id] = 1;
    G.townsfolk.addBond(o.id, 2); G.society.add((G.humans.lotNear(x, z)?.district as string) ?? 'downtown', 0.03);
    G.hud.toast(bi(`${o.name[0]} of the ${room.en.toLowerCase()} thanks you for saving the shop.`, `${room.ko} ${o.name[1]}이(가) 가게를 구해 줘서 고맙다고 해요.`), 3400);
    this.post(`${o.name[0]} says the ${room.en.toLowerCase()} would be ash without the one who put the fire out.`, `${o.name[1]}은(는) 불을 꺼 준 사람이 없었다면 ${room.ko}이(가) 잿더미였을 거래요.`);
  }
  shopLost(room: Room, why: 'fire' | 'trade'): void {
    const o = this.ownerOf(room);
    this.post(why === 'fire' ? `${o.name[0]}'s ${room.en.toLowerCase()} burned out. It will reopen in two days.` : `${o.name[0]}'s ${room.en.toLowerCase()} has closed: not enough customers.`, why === 'fire' ? `${o.name[1]}의 ${room.ko}이(가) 불에 탔어요. 이틀 뒤 다시 열어요.` : `${o.name[1]}의 ${room.ko}이(가) 문을 닫았어요: 손님이 너무 적어요.`);
  }
  shopReopened(room: Room, trade = false): void {
    const G = this.G, i = G.interiors.rooms.indexOf(room), f = (G.save.flags ??= {});
    if (trade && i >= 0) {                                   // a shop that failed gets a new owner
      const old = this.ownerOf(room); f['ow' + i] = (f['ow' + i] ?? 0) + 1;
      const o = this.ownerOf(room);
      this.post(`${o.name[0]} (${o.job[0]}) takes over the ${room.en.toLowerCase()} from ${old.name[0]}, with a new sign on the door.`, `${o.name[1]}(${o.job[1]})이(가) ${old.name[1]}에게서 ${room.ko}을(를) 넘겨받고 새 간판을 달았어요.`);
      return;
    }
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
      if (d % 11 === 6) out.push([k, 'A memorial at the plaza (15-17h)', '광장 추모식 (15-17시)']);
      if (d % 9 === 4) out.push([k, 'School fair at the plaza (10-13h)', '광장 학교 바자회 (10-13시)']);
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
    const wet = G.weatherKind === 'rain' || G.weatherKind === 'storm' || G.weatherKind === 'snow';   // bad weather drives people indoors
    const n = pool.length ? 1 + Math.floor(hash(seed) * 2) + (wet ? 1 : 0) : 0;
    const out: Citizen[] = [];
    for (let k = 0; k < n; k++) { const c = pool[Math.floor(hash(seed + k * 5 + 1) * pool.length)]; if (c && !out.includes(c)) out.push(c); }
    return out;
  }
  private syncInside(room: Room | null): void {
    const G = this.G;
    const key = room ? `${G.interiors.rooms.indexOf(room)}:${G.clock.day}:${Math.floor(G.clock.hour / 2)}` : '';
    if (key === this.inKey) return;
    this.inKey = key;
    for (const f of this.inFigs) { if (f.g) this.group.remove(f.g); if (f.stool) this.group.remove(f.stool); if (f.h) { if (f.shop) this.G.humans.dismissShopPerson(f.h); else this.release(f.h); } }
    this.inFigs = [];
    if (this.dealer) { this.G.humans.dismissShopPerson(this.dealer); this.dealer = null; }
    if (room && room.id === 'casino') {
      // the dealer: an ordinary pedestrian model in a white shirt
      const d = this.G.humans.spawnShopPerson({ shirt: 0xf2f2f2, pants: 0x14141c, skin: 0xd8a77a, hair: 0x1c1c1c, shoe: 0x111111, cap: false, model: 'ped_male', tint: true }, 1);
      if (d) { d.x = room.ox - 3.2; d.z = room.oz + 1.2 - 1.95; d.heading = 0; d.clip = 'idleEase'; this.dealer = d; }
    }
    if (!room || !room.street) return;
    const slots: [number, number][] = [[room.ox - 2.6, room.oz + 1.4], [room.ox + 2.2, room.oz + 2.4], [room.ox - 0.4, room.oz + 3.2]];
    this.regulars(room).forEach((c, i) => {
      const s = slots[i], ry = Math.PI * (0.9 + i * 0.3), h = this.borrow(c);
      if (h) {
        // the first two regulars sit on a stool; the third stands
        let stool: THREE.Mesh | undefined;
        if (i < 2) { stool = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.4, 12), new THREE.MeshLambertMaterial({ color: 0x6b4a2b })); stool.position.set(s[0], 0.2, s[1]); this.group.add(stool); h.sitT = 0; }
        this.inFigs.push({ g: null, h, id: c.id, x: s[0], z: s[1], ry, stool }); return;
      }         // a real person from the street, wearing the citizen's own model
      // no free passer-by to borrow: a shop person in the same model and colours stands in
      const sp = this.G.humans.spawnShopPerson({ ...this.G.humans.lookFromSeed(c.id * 17 + 3), shirt: c.look.shirt, pants: c.look.pants, skin: c.look.skin, hair: c.look.hair, tint: true }, c.scale);
      if (!sp) return;
      this.inFigs.push({ g: null, h: sp, id: c.id, x: s[0], z: s[1], ry, shop: true });
    });
  }
  /** Take a free pedestrian from the crowd (the town is paused while you are inside) and dress them as this citizen. */
  private borrow(c: Citizen): Human | null {
    const G = this.G, used = new Set(this.inFigs.map((f) => f.h));
    const h = G.humans.list.find((q) => q.active && q.role === Role.Civ && !q.named && q.citizen < 0 && !q.ally && !q.gang && !q.thief && !q.fleeing && !q.cross && !q.buddy && !q.ride && !q.seated && !q.shelter && q.state === St.Walk && !used.has(q));
    if (!h) return null;
    G.townsfolk.bind(c, h);
    return h;
  }
  private release(h: Human): void { h.seated = false; h.pauseT = 0; h.vx = h.vz = h.mvx = h.mvz = 0; }
  /** Keep the borrowed people standing where they sit in the shop. */
  private hold(): void {
    for (const f of this.inFigs) {
      const h = f.h; if (!h) continue;
      h.x = f.x; h.z = f.z; h.heading = f.ry; h.pauseT = 60; h.vx = h.vz = h.mvx = h.mvz = 0; h.speed = 0;
      if (f.stool) { h.seated = true; h.state = St.Idle; }
    }
  }
  private regularNear(): { g: THREE.Group | null; id: number } | null {
    const pl = this.G.humans.player;
    return this.inFigs.find((f) => Math.hypot(f.x - pl.x, f.z - pl.z) < 1.9) ?? null;
  }
  /** Called each frame while the player is inside a room. Returns a prompt for a nearby regular. */
  insideTick(room: Room): string | null {
    this.visit(room); this.syncInside(room); this.hold();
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
    if (!this.moved) this.applyMoves();
    if (day !== this.day) { this.day = day; this.newDay(day); }
    const h = Math.floor(G.clock.hour);
    if (G.townOpen && this.tipDay !== day) this.pickTip(day);
    if (h !== this.pulseHour) { this.pulseHour = h; if ([7, 12, 15, 18, 23].includes(h) && G.townOpen) { const p = this.pulse(h); G.hud.toast(bi(p.en, p.ko), 2600); } }
    if (this.t < 0.5) return;
    this.t = 0;
    if (G.state !== 'play' || !G.onFoot || G.dialogue.active || this.busy > 0 || !G.townOpen) return;
    this.proximity();
  }

  private newDay(day: number): void {
    const G = this.G, T = G.townsfolk;
    this.homeTold.clear(); this.chatted.clear();
    if (day % 3 === 0 && (G.save.flags?.inv ?? 0) > 0) { G.save.flags!.inv -= 1; G.saveDirty = true; }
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
    const park = G.humans.walkable.find((l) => l.district === 'park'), plaza = G.humans.walkable.find((l) => l.district === 'plaza');
    const crowd = (k: number): number[] => { const ok = CITIZENS.filter((c) => c.id < CAST && T.available(c.id)); return Array.from({ length: Math.min(8, ok.length) }, (_, i) => ok[Math.floor(hash(day * 17 + i * 3 + k) * ok.length)].id); };
    if (park && day % 4 === 1) this.match = { day, lot: park, told: false, cheered: false, kind: 'match', from: 16, to: 18, ids: crowd(1) };
    else if (plaza && day % 9 === 4) this.match = { day, lot: plaza, told: false, cheered: false, kind: 'fair', from: 10, to: 13, ids: crowd(2) };
    else if (plaza && day % 11 === 6) this.match = { day, lot: plaza, told: false, cheered: false, kind: 'funeral', from: 15, to: 17, ids: crowd(3) };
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
    this.money(day);
    if (day % 7 === 5) this.moveHouse(day);
  }

  /** Real citizens take part: during a quarrel or a gathering the people involved are sent to the spot (Townsfolk.plan asks this). */
  lotFor(id: number, hour: number): Lot | null {
    const fe = this.feud;
    if (fe && !fe.done && (id === fe.a || id === fe.b) && hour >= 10 && hour < 20) return fe.lot;
    const m = this.match;
    if (m && m.ids.includes(id) && hour >= m.from && hour < m.to) return m.lot;
    return null;
  }

  /** Markers on the map for what is going on (the quarrel, the match, a neighbour in trouble, a favour). */
  markers(): { x: number; z: number; color: string }[] {
    const out: { x: number; z: number; color: string }[] = [], h = this.G.clock.hour;
    if (this.feud && !this.feud.done && h >= 10 && h < 20) out.push({ x: cx(this.feud.lot), z: cz(this.feud.lot), color: '#ff9f3a' });
    if (this.match && h >= this.match.from && h < this.match.to) out.push({ x: cx(this.match.lot), z: cz(this.match.lot), color: '#5ec46b' });
    if (this.tip && this.G.townOpen && this.G.save.flags?.tipd !== this.G.clock.day) out.push({ x: this.tip.door.x, z: this.tip.door.z, color: '#8ad7ff' });
    const tr = this.troubleLot(); if (tr) out.push({ x: cx(tr), z: cz(tr), color: '#ff7fb0' });
    const f = this.favour;
    if (f && f.stage !== 'done') { const l = this.G.townsfolk.life[f.stage === 'offer' ? f.from : f.to]?.home; if (l) out.push({ x: cx(l), z: cz(l), color: '#ffe14d' }); }
    return out;
  }

  // ------------------------------------------------------------------ getting to know the neighbourhood
  /** The places the first days are about: street-level doors (not the valley or the country). */
  private tourRooms(): Room[] { return this.G.interiors.rooms.filter((r) => r.door.x < 1e5 && !r.valley && !r.country); }
  shopTotal(): number { return this.tourRooms().length; }
  peopleTotal(): number { return CAST; }
  knownShops(): number { const f = this.G.save.flags ?? {}; return this.tourRooms().filter((r) => f['ks_' + r.id]).length; }
  knownPeople(): number { const f = this.G.save.flags ?? {}; let n = 0; for (let i = 0; i < CAST; i++) if (f['tm' + i]) n++; return n; }
  /** How much of the town you know (places and neighbours): what the story's quiet stretches wait for. */
  known(): number { return this.knownShops() + this.knownPeople(); }
  total(): number { return this.tourRooms().length + CAST; }
  /** Step into a place: it goes in the notebook (and the day's tip, if it is this one, pays). */
  visit(room: Room): boolean {
    const G = this.G, f = (G.save.flags ??= {});
    if (!this.tourRooms().includes(room)) return false;
    const isNew = !f['ks_' + room.id];
    if (isNew) { f['ks_' + room.id] = 1; G.saveDirty = true; G.hud.toast(bi(`New place in your notebook: ${room.en} (${this.known()}/${this.total()})`, `수첩에 새 장소: ${room.ko} (${this.known()}/${this.total()})`), 2600); this.milestone(); }
    if (this.tip === room && f.tipd !== G.clock.day && G.townOpen) {
      f.tipd = G.clock.day; G.addCash(25, 'other'); G.audio.cash(); G.saveDirty = true;
      G.hud.toast(bi(`Today's tip paid off: +$25 for visiting ${room.en}!`, `오늘의 추천 장소 도착: ${room.ko} 방문 보상 +$25!`), 3200);
    }
    if (G.townOpen) this.loyalty(room);
    return isNew;
  }
  /** Days you have spent in a shop and what that has made of you there: newcomer, regular, favourite, family. */
  loyaltyOf(room: Room): { days: number; level: number; title: [string, string] } {
    const n = this.G.save.flags?.['lv_' + room.id] ?? 0, level = LOYALTY.filter((t) => n >= t).length;
    return { days: n, level, title: TITLES[level] };
  }
  /** One visit a day counts. A new level pays; a regular gets something on the house every day. */
  private loyalty(room: Room): void {
    const G = this.G, f = (G.save.flags ??= {}), day = G.clock.day;
    if (f['lvd_' + room.id] === day) return;
    f['lvd_' + room.id] = day; const before = this.loyaltyOf(room).level; f['lv_' + room.id] = (f['lv_' + room.id] ?? 0) + 1; G.saveDirty = true;
    const L = this.loyaltyOf(room), pl = G.humans.player;
    if (L.level > before) {
      const pay = [0, 20, 40, 80][L.level]; G.addCash(pay, 'other'); G.audio.cash();
      G.hud.toast(bi(`${room.en} knows you now: ${L.title[0]}! +$${pay}`, `${room.ko}에서 이제 ${L.title[1]}이에요! +$${pay}`), 3600);
    } else if (L.level >= 1) {
      pl.hp = Math.min(pl.maxHp, pl.hp + pl.maxHp * 0.3); const tip = L.level >= 3 ? 12 : L.level >= 2 ? 5 : 0; if (tip) G.addCash(tip, 'other');
      G.popups.spawn(pl.x, 3, pl.z, bi('On the house!', '서비스예요!'), '#ffd23a');
      G.hud.toast(bi(`${L.title[0]} treat at ${room.en}: something on the house${tip ? ` and $${tip}` : ''}.`, `${room.ko} ${L.title[1]} 서비스: 한 잔 서비스${tip ? `와 $${tip}` : ''}!`), 3000);
    }
  }
  /** Knowing the town pays: a small reward at each milestone, once. */
  private milestone(): void {
    const G = this.G, f = (G.save.flags ??= {}), k = this.known(), tiers: [number, number, string, string][] = [
      [10, 150, 'You are getting to know the place.', '이제 동네가 낯익어요.'],
      [20, 300, 'Shopkeepers wave when you pass.', '지나가면 가게 주인들이 손을 흔들어요.'],
      [30, 500, 'People say you belong here now.', '이제 여기 사람이라고들 해요.'],
      [45, 800, 'Everybody knows your name.', '모두가 당신 이름을 알아요.'],
    ];
    for (let i = (f.nbm ?? 0); i < tiers.length; i++) {
      const [need, pay, en, ko] = tiers[i]; if (k < need) break;
      f.nbm = i + 1; G.addCash(pay, 'other'); G.audio.cash(); G.saveDirty = true;
      G.hud.toast(bi(`Notebook milestone (${need}): ${en} +$${pay}`, `수첩 이정표 (${need}): ${ko} +$${pay}`), 4200);
      this.post(`Somebody new is becoming a fixture in Old Town (${need} things known).`, `새 얼굴이 올드타운의 붙박이가 되어 가요 (${need}가지를 알게 됨).`);
    }
  }
  /** A neighbour met for the first time (Townsfolk.talk). */
  metPerson(c: Citizen): void {
    this.G.hud.toast(bi(`New neighbour in your notebook: ${c.name[0]}, ${c.job[0]} (${this.known()}/${this.total()})`, `수첩에 새 이웃: ${c.name[1]}, ${c.job[1]} (${this.known()}/${this.total()})`), 2600);
    this.milestone();
  }
  /** The nearest place you have not been to (for the tour's marker). */
  nearestUnknown(x: number, z: number): Room | null {
    const f = this.G.save.flags ?? {}; let best: Room | null = null, bd = 1e12;
    for (const r of this.tourRooms()) { if (f['ks_' + r.id]) continue; const d = Math.hypot(r.door.x - x, r.door.z - z); if (d < bd) { bd = d; best = r; } }
    return best;
  }
  tip: Room | null = null;
  private tipDay = -1;
  private pickTip(day: number): void {
    const f = this.G.save.flags ?? {}, all = this.tourRooms(), fresh = all.filter((r) => !f['ks_' + r.id]), list = fresh.length ? fresh : all;
    this.tipDay = day; this.tip = list.length ? list[Math.floor(hash(day * 13 + 7) * list.length)] : null;
    if (this.tip && f.tipd !== day) this.G.hud.toast(bi(`Today's tip: drop by ${this.tip.en} (first visit today pays $25). It is marked on the map.`, `오늘의 추천: ${this.tip.ko}에 들러 보세요 (오늘 첫 방문 시 $25). 지도에 표시했어요.`), 4200);
  }
  /** The notebook, read from the phone. */
  /** The shops you know best, with how well they know you. */
  favourites(): { room: Room; days: number; level: number; title: [string, string] }[] {
    return this.tourRooms().map((r) => ({ room: r, ...this.loyaltyOf(r) })).filter((q) => q.days > 0).sort((a, b) => b.days - a.days).slice(0, 3);
  }
  readNotebook(): void {
    const G = this.G, t = this.tip && G.save.flags?.tipd !== G.clock.day ? ` Tip: ${this.tip.en}.` : '', tk = this.tip && G.save.flags?.tipd !== G.clock.day ? ` 추천: ${this.tip.ko}.` : '';
    const fv = this.favourites().filter((q) => q.level >= 1), fe = fv.length ? ' Favourites: ' + fv.map((q) => `${q.room.en} (${q.title[0]})`).join(', ') + '.' : '', fk = fv.length ? ' 단골집: ' + fv.map((q) => `${q.room.ko}(${q.title[1]})`).join(', ') + '.' : '';
    G.hud.toast(bi(`Neighbourhood notebook: ${this.knownShops()} places, ${this.knownPeople()} neighbours (${this.known()}/${this.total()}).${t}${fe}`, `동네 수첩: 장소 ${this.knownShops()}곳, 이웃 ${this.knownPeople()}명 (${this.known()}/${this.total()}).${tk}${fk}`), 6200);
  }
  /** A quiet scene with Donna or Mr. Park in the morning (once a day, only when you walk up to them). */
  private morning(): boolean {
    const G = this.G, f = (G.save.flags ??= {}), h = G.clock.hour, day = G.clock.day;
    if (h < 6 || h >= 11 || f.ds === day) return false;
    const who = day % 2 === 0 ? 'donna' : 'park', npc = G.npcs.humanOf(who), pl = G.humans.player;
    if (!npc || Math.hypot(npc.x - pl.x, npc.z - pl.z) > 7) return false;
    f.ds = day; G.saveDirty = true; this.busy = 3;
    const v = [...MORNING[who as 'donna' | 'park'], ...(this.known() >= 15 ? MORNING[(who + 'Late') as 'donnaLate' | 'parkLate'] : [])]; G.dialogue.start(v[Math.floor(day / 2) % v.length], 'n1', npc);
    return true;
  }

  // ------------------------------------------------------------------ walking up to people
  private proximity(): void {
    const G = this.G, pl = G.humans.player, h = G.clock.hour;
    // the detective, when the trail is long enough and nobody is chasing you
    if (this.suspicion >= 3 && G.stars === 0) { this.detective(); return; }
    if (this.morning()) return;
    // someone in trouble at home
    const trl = this.troubleLot();
    if (trl && inLot(trl, pl.x, pl.z, 10)) { this.troubleTalk(); return; }
    // the quarrel
    const fe = this.feud;
    if (fe && !fe.done && !fe.told && h >= 10 && h < 20 && Math.hypot(pl.x - cx(fe.lot), pl.z - cz(fe.lot)) < 7) { fe.told = true; this.quarrel(fe); return; }
    // the match
    const ma = this.match;
    if (ma && !ma.cheered && h >= ma.from && h < ma.to && Math.hypot(pl.x - cx(ma.lot), pl.z - cz(ma.lot)) < 16) { this.cheer(ma); return; }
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
    });
  }

  // the match
  private cheer(ma: Match): void {
    const G = this.G; ma.cheered = true;
    if (ma.kind === 'fair') {
      G.addCash(G.scaled(40, 0.5), 'other');
      G.hud.toast(bi('The school fair is in full swing: you win a raffle prize (+$40) and buy a cake for charity.', '학교 바자회가 한창이에요: 추첨에 당첨됐어요 (+$40). 케이크도 기부 삼아 샀어요.'), 3800);
      this.post('The school fair raised a record amount for new books.', '학교 바자회가 새 책을 살 기금을 기록적으로 모았어요.');
      G.society.add('plaza', 0.02);
      return;
    }
    if (ma.kind === 'funeral') {
      const dead = CITIZENS[Math.floor(hash(ma.day * 5 + 7) * CAST)];
      G.hud.toast(bi(`You stand quietly at the memorial for a longtime neighbour, ${dead.name[0]}'s old friend. People nod to you: your name is a little warmer in town.`, `${dead.name[1]}의 오랜 이웃 친구를 위한 추모식에 조용히 서 있어요. 사람들이 고개를 끄덕여요: 마을에서 당신 평판이 조금 올랐어요.`), 4200);
      G.reputation.add(G.humans.player.x, G.humans.player.z, 6);
      this.post('The plaza fell silent at the memorial. A stranger stood with the family till the end.', '광장이 추모식에서 조용해졌어요. 낯선 이가 끝까지 유족 곁을 지켰어요.');
      return;
    }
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

  // ------------------------------------------------------------------ contracts after an ending
  /** After an ending the town posts a contract each day: a kind of job and a way to do it. Done right, it pays a bonus on top of the take. */
  contract(day = this.G.clock.day): { kind: 'jewel' | 'convoy' | 'truck' | 'casino'; cond: 'quiet' | 'fast' | 'solo'; bonus: number } | null {
    if (!this.G.save.ending) return null;
    const kinds = ['jewel', 'convoy', 'truck', 'casino'] as const, conds = ['quiet', 'fast', 'solo'] as const;
    const kind = kinds[day % 4], cond = conds[Math.floor(day / 2) % 3];
    return { kind, cond, bonus: kind === 'casino' ? 3000 : kind === 'jewel' ? 1200 : 1800 };
  }
  contractText(): [string, string] {
    const c = this.contract(); if (!c) return ['No contracts yet: the town only posts them once the story has ended.', '아직 의뢰가 없어요: 스토리가 끝난 뒤에야 마을이 의뢰를 올려요.'];
    const K = { jewel: ['the jewel store', '보석상'], convoy: ['the moving convoy', '달리는 호송차'], truck: ['the cash truck', '현금 수송차'], casino: ['the casino safe', '카지노 금고'] }[c.kind];
    const C = { quiet: ['without going above two stars', '별 2개를 넘기지 않고'], fast: ['within two and a half minutes', '2분 30초 안에'], solo: ['without a crew', '팀 없이'] }[c.cond];
    const done = this.G.save.flags?.ctd === this.G.clock.day;
    return [`Today's contract: ${K[0]}, ${C[0]}. Bonus $${c.bonus}.${done ? ' (done)' : ''}`, `오늘의 의뢰: ${K[1]}, ${C[1]}. 보너스 $${c.bonus}.${done ? ' (완료)' : ''}`];
  }
  readContract(): void { const t = this.contractText(); this.G.hud.toast(bi(t[0], t[1]), 4800); }
  private contractDone(e: { quiet: boolean; kind: string; secs: number; crew: boolean }): void {
    const G = this.G, c = this.contract(), f = (G.save.flags ??= {});
    if (!c || f.ctd === G.clock.day || c.kind !== e.kind) return;
    const good = c.cond === 'quiet' ? e.quiet : c.cond === 'fast' ? e.secs <= 150 : !e.crew;
    if (!good) return;
    f.ctd = G.clock.day; G.addCash(c.bonus, 'other'); G.audio.cash(); G.saveDirty = true;
    G.hud.toast(bi(`Contract fulfilled: +$${c.bonus} bonus!`, `의뢰 완수: 보너스 +$${c.bonus}!`), 4000);
    this.post('Somebody fulfilled the day\'s contract to the letter.', '누군가 오늘의 의뢰를 정확히 해냈어요.');
  }

  // ------------------------------------------------------------------ citizens move house
  private applyMoves(): void {
    const f = this.G.save.flags ?? {}, lots = this.G.humans.walkable, L = this.G.townsfolk.life;
    for (let id = 0; id < CAST; id++) { const k = f['hm' + id]; if (k > 0 && lots[k - 1] && L[id]) L[id].home = lots[k - 1]; }
    this.moved = true;
  }
  private moveHouse(day: number): void {
    const G = this.G, T = G.townsfolk, f = (G.save.flags ??= {}), lots = G.humans.walkable;
    const pool = CITIZENS.filter((c) => c.id < CAST && T.available(c.id) && T.life[c.id]?.home);
    if (!pool.length || lots.length < 4) return;
    const c = pool[Math.floor(hash(day * 19 + 4) * pool.length)], from = T.life[c.id].home;
    const opts = lots.map((l, i) => ({ l, i })).filter((o) => o.l.district !== from.district && o.l.district !== 'park' && o.l.district !== 'beach');
    if (!opts.length) return;
    const to = opts[Math.floor(hash(day * 19 + 5) * opts.length)];
    T.life[c.id].home = to.l; f['hm' + c.id] = to.i + 1; G.saveDirty = true;
    const N: Record<string, [string, string]> = { suburb: ['the suburbs', '교외'], oldtown: ['Old Town', '올드타운'], downtown: ['Downtown', '시내'], plaza: ['the plaza area', '광장 근처'] };
    const nm = N[to.l.district as string] ?? ['another part of town', '다른 동네'];
    this.post(`${c.name[0]} (${c.job[0]}) moved to ${nm[0]}. The old flat has a "for rent" sign.`, `${c.name[1]}(${c.job[1]})이(가) ${nm[1]}(으)로 이사했어요. 옛집에는 '임대' 팻말이 붙었어요.`);
    if (T.bond(c.id) >= 3) G.hud.toast(bi(`${c.name[0]} moved to ${nm[0]} and sends you the new address.`, `${c.name[1]}이(가) ${nm[1]}(으)로 이사하면서 새 주소를 보내 왔어요.`), 3400);
  }

  // ------------------------------------------------------------------ selling the fish
  sellFish(): boolean {
    const G = this.G, f = (G.save.flags ??= {}), n = f.fishKept ?? 0;
    if (n <= 0) { G.hud.toast(bi('You have no kept fish to sell.', '팔 물고기가 없어요.'), 2200); return false; }
    const pay = G.scaled(n * 45, 0.5); f.fishKept = 0; G.addCash(pay, 'other'); G.audio.cash(); G.saveDirty = true;
    G.hud.toast(bi(`The cook at the pier takes your ${n} fish for fish plates: +$${pay}.`, `부두의 요리사가 물고기 ${n}마리를 생선 요리용으로 사 가요: +$${pay}.`), 3200);
    return true;
  }

  // ------------------------------------------------------------------ the detective: jobs leave a trail
  /** Suspicion (flag `inv`): each job adds to it, a quiet stretch lets it fall. At 3 or more a detective comes to talk. */
  private suspect(n: number): void { const f = (this.G.save.flags ??= {}); f.inv = Math.min(8, (f.inv ?? 0) + n); this.G.saveDirty = true; }
  get suspicion(): number { return this.G.save.flags?.inv ?? 0; }
  private detective(): void {
    const G = this.G, f = (G.save.flags ??= {}); this.begin();
    const who: [string, string] = ['Detective Ruiz', '루이스 형사'];
    const s: DScript = {
      s: { id: 's', who, text: ['"We keep finding the same fingerprints on very expensive messes. I am sure it is a coincidence. $800 would help me forget the whole thing."', '"아주 비싼 사건 현장마다 같은 지문이 나와요. 우연이겠죠. $800이면 다 잊을 수 있을 것 같은데."'],
        choices: [{ label: ['Pay $800', '$800을 준다'], next: 'pay' }, { label: ['Deny everything', '전부 부인한다'], next: 'deny' }] },
      pay: { id: 'pay', who, text: ['"What fingerprints? Have a nice day."', '"무슨 지문요? 좋은 하루 보내요."'] },
      deny: { id: 'deny', who, text: ['"Of course. We will see."', '"그렇겠죠. 두고 봅시다."'] },
    };
    G.dialogue.start(s, 's', null, () => {
      if (G.dialogue.lastId === 'pay' && G.pay(800)) { f.inv = 0; this.post('A detective closed a file quietly this week.', '형사 한 명이 이번 주 사건 하나를 조용히 덮었대요.'); }
      else if (rand01() < 0.55) { f.inv = 1; G.hud.toast(bi('The detective shrugs and walks away: for now.', '형사가 어깨를 으쓱하고 돌아가요: 일단은.'), 3000); }
      else { f.inv = 2; while (G.stars < 2) G.addHeat(30); G.hud.toast(bi('The detective does not buy it: two cruisers pull up!', '형사가 믿지 않아요: 순찰차 두 대가 달려와요!'), 3600); }
      G.saveDirty = true;
    });
  }

  // ------------------------------------------------------------------ the photo album
  /** Called when a picture is saved in photo mode: whatever is in view and close counts for the album. Returns how many new subjects there were. */
  photo(cam: THREE.Camera): number {
    const G = this.G, f = (G.save.flags ??= {}), v = new THREE.Vector3();
    const seen = (x: number, y: number, z: number, max: number): boolean => { v.set(x, y, z); if (v.distanceTo(cam.position) > max) return false; v.project(cam); return v.z < 1 && Math.abs(v.x) < 0.95 && Math.abs(v.y) < 0.95; };
    const keys = new Set<string>();
    for (const [id, h] of G.townsfolk.bound) if (seen(h.x, 1.2, h.z, 40)) keys.add('c' + id);
    for (const r of G.interiors.rooms) if (r.door && seen(r.door.x, 2, r.door.z, 60)) keys.add('s' + r.id);
    for (const veh of G.vehicles) if (seen(veh.x, 1, veh.z, 50)) keys.add('v' + veh.kind);
    for (const fi of G.fires.list) if (!fi.out && seen(fi.x, 1, fi.z, 60)) keys.add('fire');
    const d = G.humans.lotNear(G.humans.player.x, G.humans.player.z)?.district; if (d) keys.add('d' + d);
    let fresh = 0;
    for (const k of keys) if (!f['ph_' + k]) { f['ph_' + k] = 1; fresh++; }
    const total = this.photos();
    const marks = [5, 10, 20, 40, 80], got = f.phr ?? 0, next = marks.find((m) => total >= m && m > got);
    if (fresh) G.saveDirty = true;
    if (next) { f.phr = next; const pay = G.scaled(next * 20, 0.5); G.addCash(pay, 'other'); G.audio.cash(); G.hud.toast(bi(`Album: ${total} different subjects! +$${pay}`, `앨범: 서로 다른 피사체 ${total}개! +$${pay}`), 3600); }
    else if (fresh) G.hud.toast(bi(`Album: ${fresh} new subject${fresh > 1 ? 's' : ''} (${total} in all)`, `앨범: 새 피사체 ${fresh}개 (총 ${total}개)`), 2600);
    return fresh;
  }
  photos(): number { const f = this.G.save.flags ?? {}; return Object.keys(f).filter((k) => k.startsWith('ph_') && f[k]).length; }
  albumInfo(): void {
    const f = this.G.save.flags ?? {}, n = (p: string): number => Object.keys(f).filter((k) => k.startsWith('ph_' + p) && f[k]).length;
    this.G.hud.toast(bi(`Album: ${this.photos()} subjects - ${n('c')} people, ${n('s')} places, ${n('v')} vehicles, ${n('d')} districts. Take pictures in photo mode (H, then Enter).`, `앨범: 피사체 ${this.photos()}개 - 사람 ${n('c')}, 장소 ${n('s')}, 탈것 ${n('v')}, 구역 ${n('d')}. 사진 모드(H, 그다음 Enter)로 찍어요.`), 4200);
  }

  // ------------------------------------------------------------------ cooking the catch
  grill(): boolean {
    const G = this.G, f = (G.save.flags ??= {}), pl = G.humans.player;
    if (!(f.fishKept > 0)) { G.hud.toast(bi('You have no fish to grill: catch some first.', '구울 물고기가 없어요: 먼저 낚아 보세요.'), 2400); return false; }
    f.fishKept -= 1; pl.hp = Math.min(pl.maxHp, pl.hp + pl.maxHp * 0.5); G.saveDirty = true;
    G.popups.spawn(pl.x, 3, pl.z, bi('Grilled fish! +50% HP', '생선구이! 체력 +50%'), '#ffb347');
    return true;
  }

  // ------------------------------------------------------------------ money: turf tribute, a bank loan and its collectors
  get debt(): number { return this.G.save.flags?.loan ?? 0; }
  private money(day: number): void {
    const G = this.G, f = (G.save.flags ??= {});
    const blocks = G.gangs?.ownedCount ?? 0;
    if (blocks > 0 && G.townOpen) {
      const pay = G.scaled(blocks * 80, 0.5); G.addCash(pay, 'other');
      G.hud.toast(bi(`Tribute from your ${blocks} block${blocks > 1 ? 's' : ''}: +$${pay}.`, `${blocks}개 구역에서 상납금이 들어왔어요: +$${pay}.`), 3200);
      this.post(`Your blocks sent up $${pay} in tribute overnight.`, `당신 구역들이 밤새 상납금 $${pay}을(를) 올렸어요.`);
    }
    if (f.loan > 0) {
      f.loan = Math.round(f.loan * 1.08);
      if (day - (f.loand ?? day) >= 3) {
        const take = Math.min(G.cash, Math.round(f.loan * 0.4));
        if (take > 0 && G.pay(take)) { f.loan -= take; G.hud.toast(bi(`Two men from the bank call: $${take} taken against your loan ($${f.loan} left).`, `은행에서 두 사람이 찾아와 대출금 $${take}을(를) 가져가요 (남은 빚 $${f.loan}).`), 4200); this.post('Collectors were seen visiting a certain borrower.', '채권 추심원들이 어떤 채무자를 찾아갔대요.'); }
      }
      G.saveDirty = true;
    }
  }
  /** Phone: take out a loan of $2,000 (only one at a time; it grows 8% a day and collectors come after three days). */
  takeLoan(): boolean {
    const G = this.G, f = (G.save.flags ??= {});
    if ((f.loan ?? 0) > 0) { G.hud.toast(bi(`You still owe $${f.loan}.`, `아직 빚이 $${f.loan} 남았어요.`), 2400); return false; }
    f.loan = 2000; f.loand = G.clock.day; G.addCash(2000, 'other'); G.saveDirty = true;
    G.hud.toast(bi('The bank lends you $2,000. It grows 8% a day; repay it from the phone.', '은행이 $2,000을 빌려줘요. 하루 8%씩 늘어나요. 폰으로 갚을 수 있어요.'), 3600);
    return true;
  }
  repayLoan(): boolean {
    const G = this.G, f = (G.save.flags ??= {});
    if (!(f.loan > 0)) { G.hud.toast(bi('You owe the bank nothing.', '은행에 빚이 없어요.'), 2200); return false; }
    const pay = Math.min(G.cash, f.loan);
    if (pay <= 0 || !G.pay(pay)) { G.hud.toast(bi('You have no cash to repay with.', '갚을 현금이 없어요.'), 2200); return false; }
    f.loan -= pay; G.saveDirty = true;
    G.hud.toast(f.loan > 0 ? bi(`Repaid $${pay}; $${f.loan} left.`, `$${pay} 갚았어요. 남은 빚 $${f.loan}.`) : bi('The loan is repaid in full.', '대출을 모두 갚았어요.'), 3000);
    return true;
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
