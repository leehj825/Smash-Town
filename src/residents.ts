import * as THREE from 'three';
import { bi } from './i18n';
import type { Game } from './game';

type Spot = { x: number; z: number };
export type ResidentHit = { i: number; x: number; z: number };

interface Def { id: string; en: string; ko: string; area: 'valley' | 'country' | 'mountain' | 'desert' | 'airfield' | 'isles'; coat: number; item: [string, string]; to: number; line: [string, string] }

/** Twelve named neighbours: six beyond the tunnels (ring 0 -> ... -> 5 -> 0) and six in the desert, airfield and isles (ring 6 -> ... -> 11 -> 6); each hands you a parcel for the next one in their ring. */
const DEFS: Def[] = [
  { id: 'hana', en: 'Hana', ko: '하나', area: 'valley', coat: 0xd0587a, item: ['a jar of pine jam', '솔잎 잼 한 병'], to: 2, line: ['The pond is so calm today.', '오늘은 연못이 참 잔잔하네요.'] },
  { id: 'gus', en: 'Old Gus', ko: '구스 할아버지', area: 'valley', coat: 0x7a6a3a, item: ['a sharpened saw blade', '날 세운 톱날'], to: 3, line: ['Forty winters on this farm...', '이 농장에서 마흔 번의 겨울을 났지...'] },
  { id: 'mira', en: 'Mira', ko: '미라', area: 'country', coat: 0x3a8a6a, item: ['a warm loaf of bread', '따끈한 빵 한 덩이'], to: 4, line: ['Willow Creek is quiet, but never dull.', '버들개울은 조용하지만 심심하진 않아요.'] },
  { id: 'tom', en: 'Tom the Miller', ko: '방앗간 톰', area: 'country', coat: 0xc9c2a8, item: ['a sack of fresh flour', '갓 빻은 밀가루 한 자루'], to: 5, line: ['The sails turn, the flour flows.', '날개가 돌면 밀가루가 쏟아져요.'] },
  { id: 'ivar', en: 'Ivar', ko: '이바르', area: 'mountain', coat: 0x4a6fa8, item: ['a knitted scarf', '손뜨개 목도리'], to: 0, line: ['Snow again. I love it.', '또 눈이네요. 정말 좋아요.'] },
  { id: 'sofia', en: 'Sofia', ko: '소피아', area: 'mountain', coat: 0xa83a3a, item: ['a flask of hot cocoa', '뜨거운 코코아 보온병'], to: 1, line: ['The lodge fire never goes out.', '산장 불은 절대 꺼지지 않아요.'] },
  { id: 'dusty', en: 'Dusty Dee', ko: '더스티 디', area: 'desert', coat: 0xb5603a, item: ['a canteen of spring water', '샘물이 든 물통'], to: 7, line: ['Three days without rain. Normal.', '사흘째 비가 안 와요. 평소처럼요.'] },
  { id: 'rocco', en: 'Rocco the Racer', ko: '레이서 로코', area: 'desert', coat: 0xd62d3a, item: ['a spare racing tyre', '여분의 레이싱 타이어'], to: 8, line: ['The canyon loop is all about the third bend.', '협곡 코스는 세 번째 커브가 전부예요.'] },
  { id: 'amelia', en: 'Amelia', ko: '아멜리아', area: 'airfield', coat: 0x4b6a99, item: ['a pilot logbook', '비행 일지'], to: 9, line: ['Clear skies, light wind. Perfect.', '맑은 하늘, 약한 바람. 완벽해요.'] },
  { id: 'bolt', en: 'Foreman Bolt', ko: '볼트 반장', area: 'airfield', coat: 0xe0a030, item: ['a crate of rivets', '리벳 한 상자'], to: 10, line: ['Every crate counts at the cargo yard.', '화물 야적장에선 상자 하나도 소중해요.'] },
  { id: 'kai', en: 'Kai the Boatman', ko: '뱃사공 카이', area: 'isles', coat: 0x1fb8a8, item: ['a coil of mooring rope', '밧줄 한 타래'], to: 11, line: ['The tide tells you everything.', '밀물 썰물이 다 알려 줘요.'] },
  { id: 'coral', en: 'Coral', ko: '코랄', area: 'isles', coat: 0xff7fb0, item: ['a string of sea shells', '조개 목걸이'], to: 6, line: ['Wreck Cove hides pretty things.', '난파선 해변엔 예쁜 게 숨어 있어요.'] },
];

/** Rewards: each delivery pays; 2+ friends give 25% off taxis, 3+ friends let a neighbour point out a hidden chest. */
export class Residents {
  readonly group = new THREE.Group();
  readonly spots: Spot[] = [];
  private hintUntil = 0;
  private hintTarget: Spot | null = null;
  private hintCool = 0;
  private t = 0;

  constructor(private G: Game) {
    G.scene.add(this.group);
    const out = G.world.out;
    if (!out) return;
    const free = (s: Spot): Spot => {
      const w = G.world;
      for (let r = 0; r < 40; r += 2) for (let a = 0; a < 10; a++) {
        const x = s.x + Math.cos(a * 0.63) * r, z = s.z + Math.sin(a * 0.63) * r;
        if (!w.boxes.some((b) => x > b.minX - 1.5 && x < b.maxX + 1.5 && z > b.minZ - 1.5 && z < b.maxZ + 1.5) && !w.circles.some((c) => Math.hypot(c.x - x, c.z - z) < c.r + 1.5)) return { x, z };
      }
      return s;
    };
    const anchors: Spot[] = [
      { x: out.pond.x + 21, z: out.pond.z }, { x: out.farm.x - 9, z: out.farm.z + 7 },
      { x: -1420 + 7, z: 258 - 7 }, { x: out.country.mill.x + 6, z: out.country.mill.z + 6 },
      { x: -2680 + 6, z: 500 + 8 }, { x: out.mountain.top.x - 6, z: out.mountain.top.z + 20 },
      { x: 364, z: -138 }, { x: 628, z: -372 }, { x: 896, z: 470 }, { x: 800, z: 366 }, { x: 392, z: 930 }, { x: 650, z: 1002 },
    ];
    DEFS.forEach((d, i) => {
      const s = free(anchors[i]); this.spots.push(s);
      this.group.add(this.figure(d, s));
    });
  }

  private figure(d: Def, s: Spot): THREE.Group {
    const g = new THREE.Group(), m = (c: number) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8 });
    const box = (w: number, h: number, dd: number, x: number, y: number, z: number, c: number) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, dd), m(c)); o.position.set(x, y, z); g.add(o); };
    box(0.26, 0.8, 0.2, -0.17, 0.4, 0, 0x2a2f45); box(0.26, 0.8, 0.2, 0.17, 0.4, 0, 0x2a2f45);
    box(0.7, 0.8, 0.34, 0, 1.2, 0, d.coat); box(0.2, 0.7, 0.2, -0.46, 1.15, 0, d.coat); box(0.2, 0.7, 0.2, 0.46, 1.15, 0, d.coat);
    box(0.36, 0.38, 0.34, 0, 1.78, 0, 0xe3b48a); box(0.4, 0.14, 0.38, 0, 2.0, 0, 0x4a3320);
    const y = this.G.world.hills.length ? this.hill(s) : 0;
    g.position.set(s.x, y, s.z); g.rotation.y = (d.id.length * 1.3) % 6;
    return g;
  }

  private hill(s: Spot): number { let y = 0; for (const h of this.G.world.hills) { const d = Math.hypot(s.x - h.x, s.z - h.z); if (d < h.r) y = Math.max(y, h.h * 0.5 * (1 + Math.cos((Math.PI * d) / h.r))); } return y; }

  private get flags(): Record<string, number> { return (this.G.save.flags ??= {}); }
  /** 0 not met, 1 you carry this neighbour's parcel, 2 delivered. */
  state(i: number): number { return this.flags[`rs${i}`] ?? 0; }
  get friends(): number { let n = 0; for (let i = 0; i < DEFS.length; i++) if (this.state(i) === 2) n++; return n; }
  /** Taxi fare multiplier from friendship. */
  get discount(): number { return this.friends >= 2 ? 0.75 : 1; }
  get hinting(): boolean { return this.t < this.hintUntil && !!this.hintTarget; }

  near(): ResidentHit | null {
    const G = this.G;
    if (!G.world.out || G.inside || !G.onFoot || !this.spots.length) return null;
    const z = G.outskirts?.zone; if (z === 'city' || z === 'tunnel') return null;
    const p = G.humans.player;
    for (let i = 0; i < this.spots.length; i++) if (Math.hypot(this.spots[i].x - p.x, this.spots[i].z - p.z) < 2.8) return { i, x: this.spots[i].x, z: this.spots[i].z };
    return null;
  }

  private deliverable(i: number): number { for (let k = 0; k < DEFS.length; k++) if (this.state(k) === 1 && DEFS[k].to === i) return k; return -1; }

  prompt(h: ResidentHit): string {
    const d = DEFS[h.i], from = this.deliverable(h.i);
    if (from >= 0) return bi(`[F] Hand over ${DEFS[from].item[0]} to ${d.en}`, `[F] ${d.ko}에게 ${DEFS[from].item[1]} 전하기`);
    const s = this.state(h.i);
    if (s === 0) return bi(`[F] Talk to ${d.en}`, `[F] ${d.ko}와 이야기하기`);
    if (s === 1) return bi(`${d.en}: take ${d.item[0]} to ${DEFS[d.to].en}`, `${d.ko}: ${d.item[1]}을(를) ${DEFS[d.to].ko}에게 전해 주세요`);
    return this.friends >= 3 ? bi(`[F] Ask ${d.en} for a tip`, `[F] ${d.ko}에게 정보 묻기`) : bi(`[F] Chat with ${d.en}`, `[F] ${d.ko}와 수다 떨기`);
  }

  act(h: ResidentHit): void {
    const G = this.G, d = DEFS[h.i], f = this.flags;
    const from = this.deliverable(h.i);
    if (from >= 0) {
      f[`rs${from}`] = 2; G.saveDirty = true;
      const cash = G.scaled(110, 0.5); G.addCash(cash, 'other'); G.audio.cash(); G.progress.add('quests');
      G.popups.spawn(h.x, 3, h.z, bi(`Delivered! +$${cash}`, `전달 완료! +$${cash}`), '#7fc46a');
      G.hud.toast(bi(`${d.en}: "Thank you! Friends: ${this.friends}/${DEFS.length}"`, `${d.ko}: "고마워요! 친구 ${this.friends}/${DEFS.length}"`), 3000);
      if (this.friends === 2) G.hud.toast(bi('Your neighbours now give you 25% off taxis!', '이웃들이 택시 요금을 25% 깎아 줘요!'), 3600);
      if (this.friends === 3) G.hud.toast(bi('Friends will now point out hidden treasure.', '이제 친구들이 숨은 보물을 알려 줘요.'), 3600);
      G.flushSave(); return;
    }
    const s = this.state(h.i);
    if (s === 0) {
      f[`rs${h.i}`] = 1; G.saveDirty = true;
      G.hud.toast(bi(`${d.en}: "${d.line[0]} Could you take ${d.item[0]} to ${DEFS[d.to].en}?"`, `${d.ko}: "${d.line[1]} ${d.item[1]}을(를) ${DEFS[d.to].ko}에게 전해 줄래요?"`), 4200);
      return;
    }
    if (s === 1) { G.hud.toast(bi(`Take ${d.item[0]} to ${DEFS[d.to].en}.`, `${d.item[1]}을(를) ${DEFS[d.to].ko}에게 전해 주세요.`), 2600); return; }
    if (this.friends >= 3 && this.hintCool <= 0) {
      const tm = f.treasure ?? 0, p = G.humans.player;
      let best: Spot | null = null, bd = Infinity;
      G.explore.chests.forEach((c, k) => { if (!(tm & (1 << k))) { const q = Math.hypot(c.x - p.x, c.z - p.z); if (q < bd) { bd = q; best = c; } } });
      if (best) { this.hintTarget = best; this.hintUntil = this.t + 90; this.hintCool = 60; G.hud.toast(bi(`${d.en}: "I heard something is buried over there..." (marked on the map)`, `${d.ko}: "저쪽에 뭔가 묻혀 있다던데..." (지도에 표시)`), 4200); return; }
    }
    G.hud.toast(bi(`${d.en}: "${d.line[0]}"`, `${d.ko}: "${d.line[1]}"`), 2800);
  }

  markers(): { x: number; z: number; color: string }[] {
    const m: { x: number; z: number; color: string }[] = [];
    if (!this.G.world.out) return m;
    for (let i = 0; i < this.spots.length; i++) {
      const s = this.state(i);
      if (s === 1) { const to = this.spots[DEFS[i].to]; if (to) m.push({ x: to.x, z: to.z, color: '#7fc46a' }); }
      else if (s === 0 && this.G.outskirts && this.G.outskirts.zone === DEFS[i].area) m.push({ x: this.spots[i].x, z: this.spots[i].z, color: '#e8b04a' });
    }
    if (this.hinting && this.hintTarget) m.push({ x: this.hintTarget.x, z: this.hintTarget.z, color: '#ffd23a' });
    return m;
  }

  update(dt: number): void {
    this.t += dt; this.hintCool = Math.max(0, this.hintCool - dt);
    if (this.hintTarget && this.t >= this.hintUntil) this.hintTarget = null;
  }
}
