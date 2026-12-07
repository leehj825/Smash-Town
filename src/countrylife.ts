import * as THREE from 'three';
import { Beacon } from './beacon';
import { bi } from './i18n';
import type { Game } from './game';
import type { Room, CountryKind } from './interiors';
import { rand01 } from './rng';

type Spot = { x: number; z: number };
/** The six farms of Willow Country (the same origins country.ts builds them at). */
const FARMS: Spot[] = [{ x: -1250, z: 135 }, { x: -1600, z: 130 }, { x: -1200, z: 520 }, { x: -1560, z: 515 }, { x: -1085, z: 430 }, { x: -1090, z: 215 }];

const STORIES: [string, string][] = [
  ['"...and that is why you never whistle at the lake after dark."', '"...그래서 해 진 뒤에 호수에서 휘파람을 불면 안 된답니다."'],
  ['"The windmill was built by one man who never learned to read the wind. It turned anyway."', '"풍차를 지은 사람은 바람 읽는 법을 끝내 못 배웠대요. 그래도 풍차는 돌았죠."'],
  ['"Every star you see tonight left home before the tunnel was dug."', '"오늘 밤 보이는 별은 전부 터널이 뚫리기 전에 길을 떠난 거예요."'],
];

type JobKind = 'mill' | 'lunch' | 'contest' | 'milk' | 'camp' | 'slope';
interface Job {
  kind: JobKind; left: number; total: number; stops: Spot[]; i: number; got: number; need: number;
  /** contest: catches at the start; camp: seconds spent at the fire. */
  base: number; at: number;
}

/**
 * What the shops and jobs of the hamlet of Willow Creek do (rooms: interiors.ts, the hamlet: country.ts). Shops with F, jobs with H:
 *  - Willow General Store: a sandwich, and the WINDMILL REPAIR (four planks lie round the old mill; nail them on).
 *  - Willow Diner: a hot meal or a shift, and FARM LUNCH (three lunch boxes for farms).
 *  - Bait & Tackle: lucky bait for the next catches, and the LAKE FISHING CONTEST (three catches in time).
 *  - Creek Bakery: fresh bread, and the MILK ROUND (churns at four farms, back to the bakery).
 *  - Feed & Seed: sunflower seeds, and the CAMPFIRE STORY (sit by the fire at the campsite).
 */
export class CountryLife {
  readonly group = new THREE.Group();
  private beacon = new Beacon(0x7fc46a, 3.2);
  job: Job | null = null;
  private cooldown = 0;
  private items: { x: number; z: number; mesh: THREE.Object3D; taken: boolean }[] = [];
  private storyT = 0;
  /** For the tests. */
  done = 0;

  constructor(private G: Game) {
    G.scene.add(this.group, this.beacon.group);
    this.beacon.visible = false;
  }

  visits(id: string): number { return this.G.save.flags?.['cc-' + id] ?? 0; }
  tier(id: string): number { const v = this.visits(id); return v >= 15 ? 2 : v >= 5 ? 1 : 0; }
  price(id: string, base: number): number { return Math.max(1, Math.round(base * (1 - this.tier(id) * 0.1))); }
  private buy(room: Room, base: number): boolean {
    const G = this.G, before = this.tier(room.id);
    if (!G.pay(this.price(room.id, base))) return false;
    G.progress.add('buys');
    const f = (G.save.flags ??= {}); f['cc-' + room.id] = (f['cc-' + room.id] ?? 0) + 1; G.saveDirty = true;
    const now = this.tier(room.id);
    if (now > before) G.hud.toast(bi(`The folks here know you now: a ${now === 1 ? 'Regular' : 'VIP'} (${now * 10}% off).`, `이제 이 가게의 ${now === 1 ? '단골' : 'VIP'}이에요 (${now * 10}% 할인).`), 3400);
    return true;
  }
  private hurt(): boolean { const pl = this.G.humans.player; return pl.hp < pl.maxHp; }

  prompt(room: Room): string | null {
    const id = room.id as CountryKind, p = (b: number): number => this.price(id, b);
    const job = (en: string, ko: string): string => this.job ? '' : `   ${bi(`[H / HIT] ${en}`, `[H / HIT] ${ko}`)}`;
    switch (id) {
      case 'general': return bi(`[F] A sandwich - $${p(9)} (+40% HP)`, `[F] 샌드위치 - $${p(9)} (체력 +40%)`) + job('Repair the windmill (job)', '풍차 고치기 (일)');
      case 'diner': return (this.hurt() ? bi(`[F] A hot meal - $${p(14)} (+70% HP)`, `[F] 따끈한 식사 - $${p(14)} (체력 +70%)`) : bi('[F] Work a shift', '[F] 주방 일 돕기 (짧은 근무)')) + job('Farm lunch round (job)', '농장 도시락 배달 (일)');
      case 'bait': return bi(`[F] Lucky bait - $${p(18)} (rare fish for 3 min)`, `[F] 행운의 미끼 - $${p(18)} (3분간 희귀 물고기)`) + job('Lake fishing contest (job)', '호수 낚시 대회 (일)');
      case 'bakery': return bi(`[F] Fresh bread - $${p(8)} (+30% HP)`, `[F] 갓 구운 빵 - $${p(8)} (체력 +30%)`) + job('Milk round (job)', '우유 수거 (일)');
      case 'lodge': return bi(`[F] Hot cocoa - $${p(10)} (+50% HP)`, `[F] 핫초코 - $${p(10)} (체력 +50%)`) + job('Slope run (job)', '슬로프 질주 (일)');
      case 'oasis' as CountryKind: return bi(`[F] Ice-cold lemonade - $${p(7)} (+35% HP)`, `[F] 얼음 레모네이드 - $${p(7)} (체력 +35%)`);
      case 'aircafe' as CountryKind: return bi(`[F] Pilot's coffee - $${p(12)} (+50% HP)`, `[F] 파일럿 커피 - $${p(12)} (체력 +50%)`);
      case 'reefshop' as CountryKind: return bi(`[F] Coconut drink - $${p(9)} (+40% HP)`, `[F] 코코넛 음료 - $${p(9)} (체력 +40%)`);
      case 'feed': return bi(`[F] Sunflower seeds - $${p(6)} (+20% HP)`, `[F] 해바라기씨 - $${p(6)} (체력 +20%)`) + job('Campfire story (job)', '모닥불 이야기 (일)');
    }
    return null;
  }

  action(room: Room): void {
    const G = this.G, pl = G.humans.player;
    const heal = (base: number, frac: number, en: string, ko: string, col: string): void => {
      if (!this.hurt()) { G.hud.toast(bi('You are not hungry!', '배고프지 않아요!')); return; }
      if (!this.buy(room, base)) return;
      pl.hp = Math.min(pl.maxHp, pl.hp + pl.maxHp * frac);
      G.popups.spawn(pl.x, 3, pl.z, bi(en, ko), col);
    };
    switch (room.id as CountryKind) {
      case 'general': heal(9, 0.4, 'Sandwich! +40% HP', '샌드위치! 체력 +40%', '#c9503a'); break;
      case 'bakery': heal(8, 0.3, 'Fresh bread! +30% HP', '갓 구운 빵! 체력 +30%', '#d6567a'); break;
      case 'lodge': heal(10, 0.5, 'Hot cocoa! +50% HP', '핫초코! 체력 +50%', '#d62d3a'); break;
      case 'oasis' as CountryKind: heal(7, 0.35, 'Lemonade! +35% HP', '레모네이드! 체력 +35%', '#e0c030'); break;
      case 'aircafe' as CountryKind: heal(12, 0.5, 'Pilot coffee! +50% HP', '파일럿 커피! 체력 +50%', '#4b6a99'); break;
      case 'reefshop' as CountryKind: heal(9, 0.4, 'Coconut! +40% HP', '코코넛! 체력 +40%', '#1fb8a8'); break;
      case 'feed': heal(6, 0.2, 'Seeds! +20% HP', '해바라기씨! 체력 +20%', '#e0a030'); break;
      case 'diner':
        if (!this.hurt()) { G.streetShops.worked('diner'); G.shops.shift('diner', G.streetShops.wage('diner', 40), ['Cook Wren', '렌 요리사'], ['"Three plates for the combine crew! Lend a hand: $#."', '"수확팀 접시 세 개요! 좀 도와줘요: #달러."'], ['Served the harvest crew', '수확팀 식사를 챙겼어요']); return; }
        heal(14, 0.7, 'Hot meal! +70% HP', '따끈한 식사! 체력 +70%', '#2f7fd1'); break;
      case 'bait':
        if (!this.buy(room, 18)) return;
        G.fishing.luckUntil = performance.now() / 1000 + 180;
        G.popups.spawn(pl.x, 3, pl.z, bi('Lucky bait! Rare fish for 3 min', '행운의 미끼! 3분간 희귀 물고기'), '#3a8f8f');
        break;
    }
  }

  press(room: Room): void {
    if (!(room.id in { general: 1, diner: 1, bait: 1, bakery: 1, feed: 1, lodge: 1 })) return;   // the regional shops have no side job
    const k: Record<CountryKind, JobKind> = { general: 'mill', diner: 'lunch', bait: 'contest', bakery: 'milk', feed: 'camp', lodge: 'slope' };
    this.start(k[room.id as CountryKind], room);
  }

  // ---- the jobs
  private free(x: number, z: number): boolean {
    const w = this.G.world;
    if (w.boxes.some((b) => x > b.minX - 1.2 && x < b.maxX + 1.2 && z > b.minZ - 1.2 && z < b.maxZ + 1.2)) return false;
    if (w.circles.some((c) => Math.hypot(c.x - x, c.z - z) < c.r + 1.5)) return false;
    return true;
  }
  private near(s: Spot, rmin = 8, rmax = 26): Spot {
    for (let t = 0; t < 60; t++) {
      const a = rand01() * Math.PI * 2, r = rmin + rand01() * (rmax - rmin);
      const x = s.x + Math.cos(a) * r, z = s.z + Math.sin(a) * r;
      if (this.free(x, z)) return { x, z };
    }
    return s;
  }

  private start(kind: JobKind, room: Room): void {
    const G = this.G, out = G.world.out;
    if (!out) return;
    if (this.job) { G.hud.toast(bi('You are already on a job.', '이미 일을 하고 있어요.'), 2000); return; }
    if (this.cooldown > 0) { G.hud.toast(bi(`Nothing to do right now. Try again in ${Math.ceil(this.cooldown)} s.`, `지금은 할 일이 없어요. ${Math.ceil(this.cooldown)}초 뒤에 다시 와요.`), 2200); return; }
    const door = room.door, c = out.country;
    const job: Job = { kind, left: 0, total: 0, stops: [], i: 0, got: 0, need: 0, base: G.fishing.caught, at: 0 };
    const item = (s: Spot, color: number): void => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.5, 0.5), new THREE.MeshStandardMaterial({ color, roughness: 0.8 }));
      m.position.set(s.x, 0.3, s.z); this.group.add(m); this.items.push({ x: s.x, z: s.z, mesh: m, taken: false });
    };
    if (kind === 'mill') {
      for (let n = 0; n < 4; n++) { const s = this.near(c.mill, 12, 40); job.stops.push(s); item(s, 0xb08968); }
      job.need = 4; job.left = job.total = 150;
      G.hud.toast(bi('Miller: "A gust tore four planks off the mill! Gather them and nail them on." (brown markers, then the mill)', '방앗간 주인: "돌풍에 풍차 널빤지 네 장이 떨어졌어요! 모아서 박아 줘요." (갈색 표시, 그다음 풍차)'), 4600);
    } else if (kind === 'lunch') {
      const farms = [...FARMS].sort((a, b) => Math.hypot(a.x - door.x, a.z - door.z) - Math.hypot(b.x - door.x, b.z - door.z)).slice(0, 4).sort(() => rand01() - 0.5).slice(0, 3);
      job.stops = farms.map((f) => this.near(f, 10, 30)); job.need = 3; job.left = job.total = 210;
      G.hud.toast(bi('Cook Wren: "Three lunch boxes for the farm hands! Hurry, it is getting cold." (gold marker)', '렌 요리사: "농장 일꾼들 도시락 세 개예요! 식기 전에 서둘러요." (금색 표시)'), 4200);
    } else if (kind === 'contest') {
      const l = out.waters.find((w) => w.r > 40);
      if (!l) return;
      job.stops = [{ x: l.x, z: l.z }]; job.need = 3; job.left = job.total = 200;
      G.hud.toast(bi('Contest! Catch three fish at Mirror Lake before time runs out. (Cast with F near the water)', '대회예요! 시간 안에 거울 호수에서 물고기 세 마리를 낚아요. (물가에서 F로 낚시)'), 4600);
    } else if (kind === 'milk') {
      const farms = [...FARMS].sort((a, b) => Math.hypot(a.x - door.x, a.z - door.z) - Math.hypot(b.x - door.x, b.z - door.z)).slice(0, 4);
      for (const f of farms) { const s = this.near(f, 12, 32); job.stops.push(s); item(s, 0xf2e2c4); }
      job.need = farms.length; job.left = job.total = 230;
      G.hud.toast(bi('Baker: "Milk churns are waiting at four farms. Bring them back for tomorrow\'s cream buns!" (white markers)', '제빵사: "농장 네 곳에 우유통이 기다려요. 내일 크림빵을 위해 가져와 줘요!" (흰색 표시)'), 4600);
    } else if (kind === 'slope') {
      job.stops = [{ ...out.mountain.top }, { ...out.mountain.bottom }]; job.need = 2; job.left = job.total = 150;
      G.hud.toast(bi('Ski patrol: "Climb to the flag on top of the slope, then race down to the red gate at the bottom!" (marker)', '스키 순찰대: "슬로프 꼭대기 깃발까지 올라갔다가 아래 빨간 문까지 질주해요!" (표시)'), 4600);
    } else {
      job.stops = [{ x: c.camp.x, z: c.camp.z }]; job.need = 15; job.left = job.total = 200;
      G.hud.toast(bi('Feed & Seed: "The campers want a story by the fire. Sit with them for a while." (marker at the campsite)', '농자재 가게: "캠핑하는 사람들이 모닥불 옆 이야기를 원해요. 잠시 같이 앉아 줘요." (캠핑장 표시)'), 4600);
    }
    this.job = job;
  }

  private clear(): void {
    for (const c of this.items) this.group.remove(c.mesh);
    this.items = [];
    this.beacon.visible = false;
    this.G.hud.showGig(false);
  }

  private end(win: boolean, why?: string): void {
    const G = this.G, j = this.job;
    if (!j) return;
    const pl = G.humans.player;
    this.job = null; this.clear(); this.cooldown = 25;
    if (!win) { G.hud.toast(why ?? bi('The job is over.', '일이 끝났어요.'), 3000); return; }
    this.done++;
    const f = (G.save.flags ??= {}); f.ccJobs = (f.ccJobs ?? 0) + 1; G.saveDirty = true;
    G.progress.add('quests');
    const fast = j.left > j.total * 0.4;
    const pay = (base: number, skill: 'driving' | 'fighting' | 'charm', sp: number, en: string, ko: string, col: string): void => {
      const cash = G.scaled(base + (fast ? Math.round(base * 0.4) : 0), 0.5);
      G.addCash(cash, 'other'); G.skills.add(skill, sp);
      G.popups.spawn(pl.x, 3.4, pl.z, bi(`${en} +$${cash}`, `${ko} +$${cash}`), col);
    };
    switch (j.kind) {
      case 'mill': pay(260, 'fighting', 6, 'The mill turns again!', '풍차가 다시 돌아요!', '#b08968'); break;
      case 'lunch': pay(230, 'driving', 6, 'Lunch delivered!', '도시락 배달 완료!', '#2f7fd1'); break;
      case 'contest': pay(330, 'charm', 8, 'Contest won!', '대회 우승!', '#3a8f8f'); break;
      case 'milk': pay(240, 'driving', 6, 'Milk round done!', '우유 수거 완료!', '#d6567a'); break;
      case 'slope': pay(300, 'fighting', 6, 'Slope run!', '슬로프 질주 성공!', '#d62d3a'); break;
      case 'camp': pay(180, 'charm', 20, 'A good story!', '좋은 이야기였어요!', '#e0a030'); break;
    }
    G.flushSave();
  }

  markers(): { x: number; z: number; color: string }[] {
    const j = this.job;
    if (!j) return [];
    const mill = this.G.world.out?.country.mill;
    if (j.kind === 'mill') return j.got < j.need ? this.items.filter((c) => !c.taken).map((c) => ({ x: c.x, z: c.z, color: '#b08968' })) : mill ? [{ x: mill.x, z: mill.z, color: '#e8c04a' }] : [];
    if (j.kind === 'milk') return j.got < j.need ? this.items.filter((c) => !c.taken).map((c) => ({ x: c.x, z: c.z, color: '#ffffff' })) : this.backSpot() ? [{ ...this.backSpot()!, color: '#d6567a' }] : [];
    if (j.kind === 'contest') return [{ ...j.stops[0], color: '#3a8f8f' }];
    const s = j.stops[j.i];
    return s ? [{ x: s.x, z: s.z, color: '#e8c04a' }] : [];
  }
  private backSpot(): Spot | null { const r = this.G.interiors.rooms.find((q) => q.id === 'bakery'); return r ? { x: r.door.x, z: r.door.z } : null; }

  update(dt: number): void {
    const G = this.G;
    this.cooldown = Math.max(0, this.cooldown - dt);
    this.beacon.update(dt);
    const j = this.job;
    if (!j || G.state !== 'play' || G.inside) return;
    const px = G.focusX, pz = G.focusZ;
    j.left -= dt;
    const zone = G.outskirts?.zone, wantZone = j.kind === 'slope' ? 'mountain' : 'country';
    if (zone !== wantZone && !(j.kind === 'milk' && j.got >= j.need)) { this.end(false, bi('You left the country: the job is off.', '시골을 떠나서 일이 취소됐어요.')); return; }
    if (j.left <= 0) { this.end(false, bi('Out of time!', '시간이 다 됐어요!')); return; }
    const mk = this.markers()[0];
    this.beacon.visible = !!mk && j.kind !== 'mill' || (j.kind === 'mill' && j.got >= j.need);
    if (mk) this.beacon.setPosition(mk.x, mk.z);
    const t = `${Math.max(0, Math.ceil(j.left))}s`;
    const take = (en: string, ko: string, col: string): boolean => {
      for (const c of this.items) {
        if (c.taken || Math.hypot(px - c.x, pz - c.z) > 2.6) continue;
        c.taken = true; c.mesh.visible = false; j.got++;
        G.popups.spawn(c.x, 2.4, c.z, bi(en, ko), col); G.audio.cash();
      }
      return j.got >= j.need;
    };
    switch (j.kind) {
      case 'mill': {
        G.hud.showGig(true, bi('WINDMILL REPAIR', '풍차 고치기'), j.got < j.need ? bi(`Planks ${j.got}/${j.need}`, `널빤지 ${j.got}/${j.need}`) : bi('Nail them on at the mill', '풍차에서 널빤지를 박아요'), t);
        if (j.got < j.need) take('Plank!', '널빤지!', '#b08968');
        else { const m = G.world.out!.country.mill; if (Math.hypot(px - m.x, pz - m.z) < 9) this.end(true); }
        break;
      }
      case 'lunch': {
        G.hud.showGig(true, bi('FARM LUNCH', '농장 도시락'), bi(`Farm ${Math.min(j.i + 1, j.need)}/${j.need}`, `${Math.min(j.i + 1, j.need)}/${j.need}번째 농장`), t);
        const s = j.stops[j.i];
        if (s && Math.hypot(px - s.x, pz - s.z) < 4.2) { j.i++; G.audio.cash(); if (j.i >= j.need) this.end(true); else G.popups.spawn(px, 3, pz, bi('Delivered!', '배달 완료!'), '#e8c04a'); }
        break;
      }
      case 'contest': {
        j.got = Math.min(j.need, G.fishing.caught - j.base);
        G.hud.showGig(true, bi('FISHING CONTEST', '낚시 대회'), bi(`Fish ${j.got}/${j.need} (cast at the lake)`, `물고기 ${j.got}/${j.need} (호수에서 낚시)`), t);
        if (j.got >= j.need) this.end(true);
        break;
      }
      case 'milk': {
        if (j.got < j.need) { G.hud.showGig(true, bi('MILK ROUND', '우유 수거'), bi(`Churns ${j.got}/${j.need}`, `우유통 ${j.got}/${j.need}`), t); take('Churn!', '우유통!', '#ffffff'); }
        else {
          G.hud.showGig(true, bi('MILK ROUND', '우유 수거'), bi('Back to the bakery', '빵집으로 돌아가요'), t);
          const b = this.backSpot();
          if (b && Math.hypot(px - b.x, pz - b.z) < 4.5) this.end(true);
        }
        break;
      }
      case 'slope': {
        G.hud.showGig(true, bi('SLOPE RUN', '슬로프 질주'), j.i === 0 ? bi('Climb to the flag', '깃발까지 올라가요') : bi('Race to the red gate!', '빨간 문까지 질주!'), t);
        const s = j.stops[j.i];
        if (Math.hypot(px - s.x, pz - s.z) < (j.i === 0 ? 5 : 4.5)) { j.i++; G.audio.cash(); if (j.i >= 2) this.end(true); else G.popups.spawn(px, 3, pz, bi('Go go go!', '출발!'), '#d62d3a'); }
        break;
      }
      case 'camp': {
        const s = j.stops[0], d = Math.hypot(px - s.x, pz - s.z);
        G.hud.showGig(true, bi('CAMPFIRE STORY', '모닥불 이야기'), d < 6 ? bi(`Listening... ${Math.floor(j.at)}/${j.need} s`, `듣는 중... ${Math.floor(j.at)}/${j.need}초`) : bi('Go to the campsite fire', '캠핑장 모닥불로 가요'), t);
        if (d < 6) {
          j.at += dt; this.storyT -= dt;
          if (this.storyT <= 0) { this.storyT = 5; const st = STORIES[Math.floor(rand01() * STORIES.length)]; G.hud.toast(bi(st[0], st[1]), 3800); }
          if (j.at >= j.need) this.end(true);
        }
        break;
      }
    }
  }
}
