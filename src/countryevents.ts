import * as THREE from 'three';
import { Beacon } from './beacon';
import { bi } from './i18n';
import type { Game } from './game';

type Spot = { x: number; z: number };
export type EventHit = { id: string; x: number; z: number; i?: number };

const GREEN: Spot = { x: -1420, z: 258 };
const MARKET: Spot = { x: -1388, z: 262 };
/** Opening hours of the daily events (the clock's hour, 0-24). */
export const FESTIVAL: [number, number] = [12, 18];
export const AUCTION: [number, number] = [8, 12];
export const RACE: [number, number] = [15, 17];

/**
 * Events of Willow Country, on the game clock:
 *  - HARVEST FESTIVAL 12-18h on the village green: a pie stall, a cider stall and a ring toss,
 *  - LIVESTOCK MARKET 8-12h east of the green: bid on a prize animal (a gamble),
 *  - LAKE SHORE RACE 15-17h: a flag at the lake car park starts a timed run round the east shore (any vehicle, or on foot),
 *  - STORM CLEANUP: when a storm hits while you are in the country, trees fall across the roads; saw them clear for pay.
 */
export class CountryEvents {
  readonly group = new THREE.Group();
  private festival = new THREE.Group();
  private market = new THREE.Group();
  private flag = new THREE.Group();
  private beacon = new Beacon(0xffd23a, 3.2);
  trees: { x: number; z: number; mesh: THREE.Object3D; box: { minX: number; maxX: number; minZ: number; maxZ: number; h?: number }; progress: number; age: number }[] = [];
  race: { i: number; left: number; total: number; pts: Spot[]; boat?: boolean } | null = null;
  private boatCool = 0;
  private stormCool = 0;
  private told = new Set<string>();
  private sawing: number | null = null;
  /** For the tests. */
  done = { festival: 0, auction: 0, race: 0, trees: 0 };

  constructor(private G: Game) {
    const out = G.world.out;
    G.scene.add(this.group, this.beacon.group);
    this.beacon.visible = false;
    if (!out) return;
    this.group.add(this.festival, this.market, this.flag);
    const lake = out.waters.find((w) => w.r > 40)!;
    this.lake = lake;
    // the festival: three stalls with striped awnings and a string of bunting
    const stall = (x: number, z: number, c1: number, c2: number): void => {
      const g = new THREE.Group();
      const base = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.0, 1.6), new THREE.MeshStandardMaterial({ color: 0x8b5a2b, roughness: 0.9 })); base.position.y = 0.5; g.add(base);
      for (let k = 0; k < 6; k++) { const s = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.12, 2.2), new THREE.MeshStandardMaterial({ color: k % 2 ? c1 : c2 })); s.position.set(-1.5 + k * 0.6, 2.7, 0); s.rotation.x = 0.18; g.add(s); }
      for (const sx of [-1.6, 1.6]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.7, 0.1), new THREE.MeshStandardMaterial({ color: 0xf0e8d8 })); p.position.set(sx, 1.35, 0.8); g.add(p); }
      g.position.set(x, 0, z); this.festival.add(g);
    };
    stall(GREEN.x - 14, GREEN.z + 4, 0xe85a4f, 0xffffff); stall(GREEN.x + 14, GREEN.z + 4, 0xf2a73b, 0xffffff); stall(GREEN.x, GREEN.z - 12, 0x2f7fd1, 0xffffff);
    for (let k = 0; k < 14; k++) { const f = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.05), new THREE.MeshBasicMaterial({ color: [0xe85a4f, 0xffd23a, 0x2f7fd1, 0x2fb87a][k % 4] })); f.position.set(GREEN.x - 20 + k * 3, 4.2 - Math.sin((k / 13) * Math.PI) * -0.6, GREEN.z + 15); this.festival.add(f); }
    this.festival.visible = false;
    // the market: fenced pens with a few sheep and cows
    const fence = new THREE.MeshStandardMaterial({ color: 0xcaa472, roughness: 0.9 });
    for (let k = 0; k < 3; k++) {
      const px = MARKET.x - 8 + k * 9, pz = MARKET.z - 8;
      for (const [w, d, ox, oz] of [[8, 0.15, 0, -3], [8, 0.15, 0, 3], [0.15, 6, -4, 0], [0.15, 6, 4, 0]] as number[][]) { const f = new THREE.Mesh(new THREE.BoxGeometry(w, 1.0, d), fence); f.position.set(px + ox, 0.5, pz + oz); this.market.add(f); }
      const body = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.8, 1.6), new THREE.MeshStandardMaterial({ color: [0xf2efe6, 0x4a3a30, 0xc58a55][k] })); body.position.set(px, 0.9, pz); this.market.add(body);
    }
    const stand = new THREE.Mesh(new THREE.BoxGeometry(3, 1.2, 1.4), new THREE.MeshStandardMaterial({ color: 0x6b4a2e })); stand.position.set(MARKET.x, 0.6, MARKET.z); this.market.add(stand);
    const board = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.8, 0.1), new THREE.MeshStandardMaterial({ color: 0xe0a030 })); board.position.set(MARKET.x, 2.6, MARKET.z + 0.6); this.market.add(board);
    this.market.visible = false;
    // the race flag at the lake car park
    const fx = lake.x + lake.r + 14, fz = lake.z;
    const pole = new THREE.Mesh(new THREE.BoxGeometry(0.15, 5, 0.15), new THREE.MeshStandardMaterial({ color: 0xd8d8d8 })); pole.position.set(fx, 2.5, fz); this.flag.add(pole);
    const cloth = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.4, 0.06), new THREE.MeshBasicMaterial({ color: 0xffffff })); cloth.position.set(fx + 1.25, 4.2, fz); this.flag.add(cloth);
    for (let k = 0; k < 6; k++) { const sq = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 0.08), new THREE.MeshBasicMaterial({ color: 0x111111 })); sq.position.set(fx + 0.45 + (k % 3) * 0.8, 3.85 + Math.floor(k / 3) * 0.7 + ((k % 3) % 2) * 0.0, fz); this.flag.add(sq); }
    this.flag.visible = false;
    this.flagPos = { x: fx, z: fz };
  }
  private lake: { x: number; z: number; r: number } | null = null;
  private flagPos: Spot = { x: 0, z: 0 };

  static open(h: number, [a, b]: [number, number]): boolean { return h >= a && h < b; }
  get hour(): number { return this.G.clock.hour; }
  get festivalOn(): boolean { return CountryEvents.open(this.hour, FESTIVAL); }
  get auctionOn(): boolean { return CountryEvents.open(this.hour, AUCTION); }
  get raceOn(): boolean { return CountryEvents.open(this.hour, RACE); }

  // ---- interaction
  near(): EventHit | null {
    const G = this.G;
    if (G.outskirts?.zone !== 'country' || G.inside || !G.onFoot) return null;
    const px = G.humans.player.x, pz = G.humans.player.z;
    for (let i = 0; i < this.trees.length; i++) { const t = this.trees[i]; if (Math.hypot(t.x - px, t.z - pz) < 7.5) return { id: 'tree', x: t.x, z: t.z, i }; }
    if (this.festivalOn) for (const [k, s] of [['pie', { x: GREEN.x - 14, z: GREEN.z + 4 }], ['cider', { x: GREEN.x + 14, z: GREEN.z + 4 }], ['toss', { x: GREEN.x, z: GREEN.z - 12 }]] as [string, Spot][]) if (Math.hypot(s.x - px, s.z - pz) < 3.6) return { id: k, x: s.x, z: s.z };
    if (this.auctionOn && Math.hypot(MARKET.x - px, MARKET.z - pz) < 3.6) return { id: 'auction', x: MARKET.x, z: MARKET.z };
    if (this.raceOn && !this.race && Math.hypot(this.flagPos.x - px, this.flagPos.z - pz) < 4) return { id: 'race', x: this.flagPos.x, z: this.flagPos.z };
    return null;
  }

  prompt(h: EventHit): string {
    switch (h.id) {
      case 'pie': return bi('[F] Harvest pie - $8 (+40% HP)', '[F] 수확 파이 - $8 (체력 +40%)');
      case 'cider': return bi('[F] Fresh cider - $5 (+25% HP)', '[F] 갓 짠 사과 주스 - $5 (체력 +25%)');
      case 'toss': return bi('[F] Ring toss - $6 (win a prize)', '[F] 고리 던지기 - $6 (상품 도전)');
      case 'auction': return bi('[F] Bid on the prize animal - $60 (a gamble)', '[F] 상품 가축에 입찰 - $60 (도박)');
      case 'race': return bi('[F] Start the lake shore race', '[F] 호숫가 경주 시작');
      case 'tree': return this.sawing === h.i ? bi('Sawing...', '톱질 중...') : bi('[F] Saw the fallen tree clear', '[F] 쓰러진 나무 톱질하기');
    }
    return '';
  }

  act(h: EventHit): void {
    const G = this.G, pl = G.humans.player;
    const pop = (en: string, ko: string, col: string): void => { G.popups.spawn(pl.x, 3, pl.z, bi(en, ko), col); };
    switch (h.id) {
      case 'pie': case 'cider': {
        const cost = h.id === 'pie' ? 8 : 5, frac = h.id === 'pie' ? 0.4 : 0.25;
        if (pl.hp >= pl.maxHp) { G.hud.toast(bi('You are not hungry!', '배고프지 않아요!')); return; }
        if (!G.pay(cost)) return;
        pl.hp = Math.min(pl.maxHp, pl.hp + pl.maxHp * frac); this.done.festival++; pop(h.id === 'pie' ? 'Yum! +40% HP' : 'Refreshing! +25% HP', h.id === 'pie' ? '맛있다! 체력 +40%' : '시원해요! 체력 +25%', '#e8a030'); break;
      }
      case 'toss': {
        if (!G.pay(6)) return;
        this.done.festival++;
        if (G.rng() < 0.35) { const win = Math.round(20 + G.rng() * 40); G.addCash(win, 'other'); G.audio.cash(); pop(`Ringer! +$${win}`, `명중! +$${win}`, '#ffd23a'); } else pop('So close!', '아깝다!', '#ccc');
        break;
      }
      case 'auction': {
        if (!G.pay(60)) return;
        this.done.auction++;
        if (G.rng() < 0.55) { const win = Math.round(110 + G.rng() * 100); G.addCash(win, 'other'); G.audio.cash(); pop(`Sold high! +$${win}`, `비싸게 팔았어요! +$${win}`, '#ffd23a'); G.progress.add('quests'); } else pop('Outbid... the animal went to someone else.', '낙찰 실패... 다른 사람에게 갔어요.', '#ccc');
        break;
      }
      case 'race': this.startRace(); break;
      case 'tree': if (h.i !== undefined && this.sawing === null) { this.sawing = h.i; this.trees[h.i].progress = 0; } break;
    }
  }

  private startRace(): void {
    const G = this.G, l = this.lake;
    if (!l) return;
    const pts: Spot[] = [];
    for (let k = 0; k <= 5; k++) { const a = -Math.PI / 2 + (k / 5) * Math.PI; pts.push({ x: l.x + Math.cos(a) * (l.r + 12), z: l.z + Math.sin(a) * (l.r + 12) }); }
    this.race = { i: 0, left: 80, total: 80, pts };
    G.hud.toast(bi('Go! Hit every gate round the east shore in 80 seconds. Any vehicle works.', '출발! 80초 안에 동쪽 호숫가의 문을 모두 지나가요. 탈것도 가능해요.'), 3600);
  }

  /** Boat race: drive a boat to the start buoy during race hours; 8 gates round the lake. */
  startBoatRace(): void {
    const G = this.G, l = this.lake;
    if (!l) return;
    const pts: Spot[] = [];
    for (let k = 1; k <= 8; k++) { const a = -(k / 8) * Math.PI * 2; pts.push({ x: l.x + Math.cos(a) * l.r * 0.62, z: l.z + Math.sin(a) * l.r * 0.62 }); }
    this.race = { i: 0, left: 110, total: 110, pts, boat: true };
    G.hud.toast(bi('Boat race! Round all 8 buoys in 110 seconds.', '보트 경주! 110초 안에 부표 8개를 돌아요.'), 3600);
  }

  // ---- storm cleanup
  private fell(): void {
    const G = this.G, c = G.world.out!.country;
    const routes = c.routes;
    const picks: { p: Spot; q: Spot }[] = [];
    const take = (route: Spot[], f: number): void => { const k = Math.floor(route.length * f); const p = route[k], q = route[(k + 1) % route.length]; if (Math.hypot(p.x - G.focusX, p.z - G.focusZ) < 400) picks.push({ p, q }); };
    take(routes[0], 0.1); take(routes[0], 0.4); take(routes[0], 0.7); take(routes[1], 0.2);
    const bark = new THREE.MeshStandardMaterial({ color: 0x5a3a22, roughness: 1 }), leaf = new THREE.MeshStandardMaterial({ color: 0x3f7a3a, roughness: 1 });
    for (const { p, q } of picks.slice(0, 4)) {
      const alongX = Math.abs(q.x - p.x) > Math.abs(q.z - p.z);   // the road runs along x: the log lies across it along z
      const g = new THREE.Group();
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.9, 13, 8), bark); log.rotation.x = Math.PI / 2; log.position.y = 0.9; g.add(log);
      const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(2.8, 0), leaf); crown.position.set(0, 2, 5.5); g.add(crown);
      g.position.set(p.x, 0, p.z); g.rotation.y = alongX ? 0 : Math.PI / 2;
      this.group.add(g);
      const box = alongX ? { minX: p.x - 1, maxX: p.x + 1, minZ: p.z - 6.5, maxZ: p.z + 6.5, h: 2 } : { minX: p.x - 6.5, maxX: p.x + 6.5, minZ: p.z - 1, maxZ: p.z + 1, h: 2 };
      G.world.boxes.push(box);
      this.trees.push({ x: p.x, z: p.z, mesh: g, box, progress: 0, age: 0 });
    }
    if (this.trees.length) G.hud.toast(bi('The storm brought trees down across the roads! Saw them clear for pay.', '폭풍에 나무가 길을 막았어요! 톱질로 치우면 보수를 줘요.'), 4200);
  }

  private clearTree(i: number, pay: boolean): void {
    const G = this.G, t = this.trees[i];
    if (!t) return;
    this.group.remove(t.mesh);
    const k = G.world.boxes.indexOf(t.box); if (k >= 0) G.world.boxes.splice(k, 1);
    this.trees.splice(i, 1);
    if (pay) {
      const cash = G.scaled(140, 0.5); G.addCash(cash, 'other'); G.audio.cash(); this.done.trees++; G.progress.add('quests');
      G.popups.spawn(t.x, 3, t.z, bi(`Road cleared! +$${cash}`, `길을 치웠어요! +$${cash}`), '#7fc46a');
    }
  }

  markers(): { x: number; z: number; color: string }[] {
    const m: { x: number; z: number; color: string }[] = [];
    for (const t of this.trees) m.push({ x: t.x, z: t.z, color: '#7fc46a' });
    if (this.race) { const p = this.race.pts[this.race.i]; if (p) m.push({ x: p.x, z: p.z, color: '#ffd23a' }); }
    return m;
  }

  update(dt: number): void {
    const G = this.G;
    if (!G.world.out) return;
    this.beacon.update(dt);
    const zone = G.outskirts?.zone, country = zone === 'country';
    const fest = this.festivalOn, auc = this.auctionOn, race = this.raceOn;
    this.festival.visible = fest; this.market.visible = auc; this.flag.visible = race;
    // announcements: once per game day and event, when you are in the country
    if (country && G.state === 'play') {
      const day = Math.floor(G.clock.day ?? 0);
      const say = (k: string, on: boolean, en: string, ko: string): void => { const key = `${day}-${k}`; if (on && !this.told.has(key)) { this.told.add(key); G.hud.toast(bi(en, ko), 3600); } };
      say('f', fest, 'Harvest festival on the village green! (until 18:00)', '마을 광장에서 수확 축제가 열려요! (18시까지)');
      say('a', auc, 'Livestock market east of the green! (until 12:00)', '광장 동쪽에서 가축 시장이 열려요! (12시까지)');
      say('r', race, 'Lake shore race at the lake car park! (until 17:00)', '호수 주차장에서 호숫가 경주가 열려요! (17시까지)');
    }
    // storm: trees come down
    this.stormCool = Math.max(0, this.stormCool - dt);
    if (country && G.weatherKind === 'storm' && !this.trees.length && this.stormCool <= 0) { this.fell(); this.stormCool = 600; }
    for (let i = this.trees.length - 1; i >= 0; i--) { const t = this.trees[i]; t.age += dt; if (t.age > 480 && !country) this.clearTree(i, false); }
    // sawing
    if (this.sawing !== null) {
      const t = this.trees[this.sawing];
      if (!t || !country || Math.hypot(t.x - G.humans.player.x, t.z - G.humans.player.z) > 9) this.sawing = null;
      else { t.progress += dt; if (t.progress >= 2.5) { const i = this.sawing; this.sawing = null; this.clearTree(i, true); } }
    }
    // the boat race starts by itself when a boat reaches the start buoy
    this.boatCool = Math.max(0, this.boatCool - dt);
    if (!this.race && this.raceOn && this.lake && country && G.driving?.ctrl.boat && this.boatCool <= 0 && G.state === 'play'
      && Math.hypot(G.driving.ctrl.position.x - (this.lake.x + this.lake.r - 10), G.driving.ctrl.position.z - this.lake.z) < 7) { this.boatCool = 20; this.startBoatRace(); }
    // the race
    const r = this.race;
    this.beacon.visible = !!r;
    if (r) {
      if (!country || G.state !== 'play') { this.race = null; G.hud.showGig(false); this.beacon.visible = false; return; }
      r.left -= dt;
      const p = r.pts[r.i];
      this.beacon.setPosition(p.x, p.z);
      G.hud.showGig(true, r.boat ? bi('BOAT RACE', '보트 경주') : bi('LAKE SHORE RACE', '호숫가 경주'), bi(`Gate ${r.i + 1}/${r.pts.length}`, `${r.i + 1}/${r.pts.length}번째 문`), `${Math.max(0, Math.ceil(r.left))}s`);
      if (Math.hypot(G.focusX - p.x, G.focusZ - p.z) < 9) {
        r.i++; G.audio.cash();
        if (r.i >= r.pts.length) {
          const cash = G.scaled(r.boat ? (r.left > 40 ? 450 : 250) : r.left > 35 ? 320 : 160, 0.5); G.addCash(cash, 'other'); this.done.race++; G.progress.add('quests');
          G.popups.spawn(G.focusX, 3.4, G.focusZ, bi(`Race won! +$${cash}`, `경주 완주! +$${cash}`), '#ffd23a');
          this.race = null; G.hud.showGig(false); this.beacon.visible = false; G.flushSave();
        }
      } else if (r.left <= 0) { this.race = null; G.hud.showGig(false); this.beacon.visible = false; G.hud.toast(bi('Out of time!', '시간이 다 됐어요!'), 2400); }
    }
  }
}
