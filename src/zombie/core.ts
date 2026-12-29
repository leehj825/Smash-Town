/**
 * The outbreak modes. This owns their frame loop (instead of the town's: no police, traffic, townsfolk or story), the horde, the people
 * to rescue, barricades, the vaccine, the supply shop, the panel and the end screen. What each mode asks of the player is in its rules
 * (wave.ts, week.ts, night.ts, turf.ts, taxi.ts).
 */
import * as THREE from 'three';
import type { Choice } from '../choices';
import { St } from '../combat';
import type { Game } from '../game';
import { Role, type Human } from '../humans';
import { bi } from '../i18n';
import { MeshBuilder, paletteMaterial } from '../geo';
import type { BoxCollider } from '../world';
import { GUNS, type GunId } from '../guns';
import { ZSAVE_KEY, type ZKind } from '../mode';
import { rand01 } from '../rng';
import type { VehicleKind } from '../vehicle';
import type { GameVehicle } from '../vehicles';
import { Beacon } from '../beacon';
import { ACTS, leaveAct, part2Act, startAct, storyKit, winAct } from '../part2';
import { currentSlot } from '../mode';
import { adReady, watchAd } from '../ads';
import { Horde, type Barricade, type HordeHost, type Survivor, type ZType, type Zed } from './horde';
import { WaveRules } from './wave';
import { WeekRules } from './week';
import { NightRules } from './night';
import { TurfRules } from './turf';
import { TaxiRules } from './taxi';

/** What knocking out (or curing) one is worth, where there is a shop to spend it in. */
export const BOUNTY: Record<ZType, number> = { walker: 8, runner: 12, screamer: 15, shield: 20, tank: 60 };

export type PushBlip = (x: number, z: number, color: string, flash?: boolean, size?: number) => void;

export interface ZRules {
  readonly title: [string, string];
  readonly help: [string, string];
  readonly canBuild: boolean;
  readonly canShop: boolean;
  start(): void;
  update(dt: number): void;
  /** A wave's pay that an ad would pay a second time (0: none). */
  bonus?: number;
  /** A reminder along the bottom of the screen, when nothing else is there. */
  hint?(): string | null;
  /** The line under the title, and where the arrow points. */
  objective(): { text: string; x?: number; z?: number };
  /** The numbers on the panel. */
  stats(): string;
  /** One of the infected was knocked out or cured. */
  knocked?(z: Zed): void;
  /** What F can do here (besides getting in and out of cars). */
  options?(): Choice[];
  markers?(push: PushBlip): void;
  /** The player is down or the car is lost. Returns true when the mode has dealt with it itself. */
  fallen?(): boolean;
}

export interface ZSaveData {
  bestWave?: number;
  bestTaxi?: number;
  week?: { day: number; food: number; parts: number; cash: number; vaccine: number; guns: GunId[]; ammo: Partial<Record<GunId, number>> };
  turf?: { done: string[] };
  night?: { ch: number };
  /** Part two: people brought to safety in its rescue act. */
  rescued?: number;
}

/** The keyboard key beside a button's name (a touch screen has no keys to name). */
export const keyHint = (k: string): string => (document.body.classList.contains('is-touch') ? '' : `  [${k}]`);

const SHOP: { id: string; en: string; ko: string; price: number; gun?: GunId }[] = [
  { id: 'health', en: 'First aid (full health)', ko: '구급상자 (체력 가득)', price: 50 },
  { id: 'ammo', en: 'Ammunition for every gun', ko: '모든 총 탄약', price: 40 },
  { id: 'vaccine', en: 'Vaccine bomb +1', ko: '백신 폭탄 +1', price: 80 },
  { id: 'donut', en: 'Donut +1', ko: '도넛 +1', price: 20 },
  { id: 'smg', en: 'SMG', ko: '기관단총', price: 350, gun: 'smg' },
  { id: 'shotgun', en: 'Shotgun', ko: '산탄총', price: 500, gun: 'shotgun' },
  { id: 'grenade', en: 'Grenades', ko: '수류탄', price: 150, gun: 'grenade' },
  { id: 'rocket', en: 'Rocket launcher', ko: '로켓 발사기', price: 900, gun: 'rocket' },
];

/** Part two keeps its progress apart from the modes picked on the title (and apart for each story slot). */
const zKey = (): string => (part2Act() === null ? ZSAVE_KEY : `${ZSAVE_KEY}.part2.s${currentSlot()}`);

export function loadZ(): ZSaveData {
  try { const d = JSON.parse(localStorage.getItem(zKey()) ?? '{}'); return d && typeof d === 'object' ? d as ZSaveData : {}; } catch { return {}; }
}

/** "New game" in an outbreak mode: forget that mode's progress only. */
export function forgetZ(kind: ZKind): void {
  const d = loadZ();
  delete d[({ wave: 'bestWave', week: 'week', night: 'night', turf: 'turf', taxi: 'bestTaxi' } as const)[kind]];
  try { localStorage.setItem(zKey(), JSON.stringify(d)); } catch { /* ignore */ }
}

export class ZombieGame implements HordeHost {
  readonly horde: Horde;
  readonly rules: ZRules;
  barricades: Barricade[] = [];
  survivors: Survivor[] = [];
  night = false;
  vaccine = 2;
  parts = 0;
  /** Where the guide arrow points. */
  goal: { x: number; z: number; label: string; prop?: boolean } | null = null;
  /** Set when the mode is over (won or lost): everything stops until restart. */
  over: { won: boolean; title: string; text: string } | null = null;
  shopOpen = false;
  /** A wall is being placed: its preview follows the camera. */
  placing = false;
  ghost: THREE.Group | null = null;
  private cancelBtn!: HTMLButtonElement;
  private doubleBtn!: HTMLButtonElement;
  /** One revival by ad in each run. */
  private revived = false;
  /** The act of the story's part two being played (null: a mode picked on the title). */
  readonly act = part2Act();
  /** Part two: the better armed you arrive, the tougher they are. */
  private pressure = 1;
  /** Knock-outs this run. */
  knockouts = 0;
  private begun = false;
  private cars: GameVehicle[] = [];
  private beacons: Beacon[] = [];
  private downT = 0;
  private groanT = 3;
  private statText = '';
  private el: HTMLElement;
  private statsEl: HTMLElement;
  private vacBtn: HTMLButtonElement;
  private buildBtn: HTMLButtonElement;
  private shopBtn: HTMLButtonElement;
  private panel: HTMLElement;

  constructor(readonly game: Game, readonly kind: ZKind) {
    this.horde = new Horde(this);
    this.rules = kind === 'week' ? new WeekRules(this) : kind === 'night' ? new NightRules(this) : kind === 'turf' ? new TurfRules(this) : kind === 'taxi' ? new TaxiRules(this) : new WaveRules(this);
    game.humans.brain = (h, dt) => { if (h.zombie) this.horde.think(h, dt); else this.thinkSurvivor(h, dt); };
    game.bus.on('gunshot', (e) => this.horde.noise(e.x, e.z, 55));
    game.bus.on('explosion', (e) => this.horde.noise(e.x, e.z, 90));

    // ---- the panel
    this.el = document.createElement('div');
    this.el.id = 'zhud';
    this.statsEl = document.createElement('div');
    this.statsEl.className = 'zstats';
    this.el.appendChild(this.statsEl);
    const btn = (fn: () => void): HTMLButtonElement => {
      const b = document.createElement('button');
      b.className = 'zbtn';
      b.addEventListener('click', (e) => { e.stopPropagation(); b.blur(); if (!this.over) fn(); });
      this.el.appendChild(b);
      return b;
    };
    this.vacBtn = btn(() => this.useVaccine());
    this.buildBtn = btn(() => this.build());
    this.cancelBtn = btn(() => this.cancelBuild());
    this.cancelBtn.textContent = `\u2716 ${bi('Cancel', '취소')}${keyHint('Esc')}`;
    this.cancelBtn.hidden = true;
    this.shopBtn = btn(() => this.openShop(true));
    if (this.act !== null) {
      const leave = btn(() => leaveAct());
      leave.classList.add('zleave'); // (beside the map button, out of the way of the others)
      leave.textContent = `\u21A9 ${bi('Back to the story', '스토리로 돌아가기')}`;
    }
    this.doubleBtn = btn(() => this.doubleBonus());
    this.doubleBtn.classList.add('zad');
    this.doubleBtn.hidden = true;
    this.buildBtn.hidden = !this.rules.canBuild;
    this.shopBtn.hidden = !this.rules.canShop;
    document.getElementById('hud')!.appendChild(this.el);
    this.panel = document.createElement('div');
    this.panel.className = 'overlay zpanel';
    this.panel.hidden = true;
    document.body.appendChild(this.panel);
    document.body.classList.add('zombie', 'z-' + kind);
  }

  // ------------------------------------------------------------------ setting up
  /** Empty the town of its ordinary life and hand over to the mode's rules. */
  private begin(): void {
    this.begun = true;
    const G = this.game, H = G.humans;
    for (const h of H.list) if (h !== H.player && h.active) { h.active = false; h.respawnT = 0; H.hide(h); }
    for (const h of H.list) h.respawnT = 0;
    H.civLimit = 0;
    for (const v of [...G.vehicles]) if (v !== G.driving) G.removeVehicle(v);
    G.collectibles.group.visible = false;
    G.hideTownMarkers();
    this.restart(false);
  }

  /** (Re)start the mode: a clean street, a healthy player. */
  restart(again = true): void {
    const G = this.game;
    this.over = null; this.downT = 0; this.knockouts = 0; this.revived = false;
    this.cancelBuild();
    this.openShop(false);
    this.panel.hidden = true;
    if (G.dialogue.active) G.dialogue.abort();
    this.horde.clear();
    for (const s of [...this.survivors]) this.dropSurvivor(s);
    for (const b of [...this.barricades]) this.breakBarricade(b);
    for (const v of this.cars) if (G.vehicles.includes(v)) { if (v === G.driving) { G.driving = null; } G.removeVehicle(v); }
    this.cars = [];
    this.clearBeacons();
    if (G.driving) { G.removeVehicle(G.driving); G.driving = null; }
    G.state = 'play';
    this.vaccine = 2; this.parts = 0;
    this.resetKit();
    // the cured and the townsfolk of the last run are gone too
    for (const h of G.humans.list) if (h !== G.humans.player && h.active) { h.active = false; h.respawnT = 0; G.humans.hide(h); }
    G.humans.civLimit = 0;
    this.heal();
    const fresh = !(this.kind === 'week' && loadZ().week); // (a saved week already has the story's money and guns in it)
    this.rules.start();
    const news = this.act !== null ? this.bringStory(fresh) : '';
    if (again) G.cameraRig.snap();
    G.hud.toast(news || `${bi(...this.rules.title)} — ${bi(...this.rules.help)}`, news ? 9000 : 7000);
  }

  /** Part two: your money and guns come with you, and the people you made friends with send what they can. */
  private bringStory(fresh: boolean): string {
    const G = this.game, kit = storyKit();
    if (fresh) {
      for (const g of kit.guns) if (g in GUNS && !G.guns.has(g as GunId)) { G.guns.owned.push(g as GunId); G.loadout.set(g as GunId); }
      for (const [g, n] of Object.entries(kit.ammo)) if (g in GUNS) G.guns.reserve[g as GunId] = Math.max(G.guns.reserve[g as GunId], Number(n) || 0);
      this.setCash(G.cash + kit.cash);
    }
    this.pressure = 1 + Math.min(0.5, 0.12 * Math.max(0, G.guns.owned.length - 1));
    const friend = (id: string): boolean => (kit.friends[id] ?? 0) >= 3;
    const help: string[] = [];
    if (friend('donna')) { G.save.gear = { ...G.save.gear, donut: (G.save.gear?.donut ?? 0) + 2 }; help.push(bi('Donna: 2 donuts', '도나: 도넛 2개')); }
    if (friend('lou')) { for (const g of G.guns.owned) G.guns.addAmmo(g, GUNS[g].pack); help.push(bi('Captain Lou: ammunition', '루 선장: 탄약')); }
    if (friend('may')) { this.vaccine++; help.push(bi('Grandma May: a vaccine bomb', '그랜마 메이: 백신 폭탄')); }
    if (friend('dave') && this.rules.canBuild) { this.parts += 3; help.push(bi('Dave: 3 barricades', '데이브: 방벽 부품 3개')); }
    const saved = loadZ().rescued ?? 0;
    if (saved && this.rules.canBuild) { this.parts += Math.min(6, Math.floor(saved / 2)); help.push(bi('The people you rescued: barricade parts', '구한 사람들: 방벽 부품')); }
    G.humans.guns = G.guns.flags();
    const a = ACTS[this.act!];
    return `${bi(`Act ${this.act! + 1}: ${a.en}`, `${this.act! + 1}막: ${a.ko}`)}${help.length ? ' \u00B7 ' + help.join(', ') : ''}`;
  }

  /** The bat and the pistol, two donuts: what every run starts with (a saved week then adds what it had). */
  private resetKit(): void {
    const G = this.game, guns = G.guns;
    guns.owned.length = 0; guns.owned.push('pistol');
    for (const id of Object.keys(guns.reserve) as GunId[]) { guns.reserve[id] = 0; guns.mag[id] = GUNS[id].mag; }
    for (const s of Object.keys(G.loadout.sel) as (keyof typeof G.loadout.sel)[]) delete G.loadout.sel[s];
    G.save.gear = { donut: 2 };
    G.humans.guns = guns.flags();
    if (G.humans.player.weapon >= 3) G.humans.player.weapon = 0;
  }

  /** Put the player on foot at a spot, facing `heading`. */
  place(x: number, z: number, heading = 0): void {
    const G = this.game, spot = G.freeSpot(x, z, 1.2);
    G.driving = null; G.onFoot = true;
    G.humans.setPlayerActive(true, spot.x, spot.z, heading);
    G.humans.player.hp = G.humans.player.maxHp;
    G.syncFoot();
    G.cameraRig.snap();
  }
  heal(): void {
    const p = this.game.humans.player;
    p.hp = p.maxHp; p.state = St.Idle; p.attack = null; p.invuln = 1;
  }

  /** Set the sky for the mode (it is not saved as the player's own choice). */
  sky(time: 'noon' | 'sunset' | 'night', weather: 'clear' | 'fog' | 'rain' | 'storm' = 'clear'): void {
    this.night = time === 'night';
    this.game.skyHooks?.time(time);
    this.game.skyHooks?.weather(weather);
  }

  /** Money for the mode. */
  setCash(n: number): void { const G = this.game; G.cash = n; G.hud.setCash(n); }
  pay(n: number): boolean {
    const G = this.game;
    if (G.cash < n) { G.hud.toast(bi('Not enough money', '돈이 모자라요')); return false; }
    this.setCash(G.cash - n); G.audio.cash();
    return true;
  }
  save(patch: ZSaveData): void {
    try { localStorage.setItem(zKey(), JSON.stringify({ ...loadZ(), ...patch })); } catch { /* ignore */ }
  }

  /** An abandoned car by the road. */
  car(kind: VehicleKind, x: number, z: number, heading: number): GameVehicle {
    const G = this.game, spot = G.freeSpot(x, z, 2.4);
    const v = G.spawnVehicle(kind, 0x8a8f98 + Math.floor(rand01() * 5) * 0x0a0806, spot.x, spot.z, heading, 'parked');
    v.isGigTarget = true; // never cleared away as litter
    this.cars.push(v);
    return v;
  }

  beacon(x: number, z: number, color: number, r = 5): Beacon {
    const b = new Beacon(color, r);
    b.faint(0.1); // (you fight right among these: the infected must stay easy to see through them)
    b.setPosition(x, z);
    this.game.scene.add(b.group);
    this.beacons.push(b);
    return b;
  }
  removeBeacon(b: Beacon): void { b.group.removeFromParent(); const i = this.beacons.indexOf(b); if (i >= 0) this.beacons.splice(i, 1); }
  private clearBeacons(): void { for (const b of [...this.beacons]) this.removeBeacon(b); }

  // ------------------------------------------------------------------ the horde
  /** A free spot on dry land between `min` and `max` metres from (x, z), out of the camera's view when possible. */
  ring(x: number, z: number, min: number, max: number): { x: number; z: number } | null {
    const G = this.game, w = G.world;
    let spare: { x: number; z: number } | null = null;
    for (let i = 0; i < 24; i++) {
      const a = rand01() * Math.PI * 2, d = min + rand01() * (max - min);
      const px = x + Math.sin(a) * d, pz = z + Math.cos(a) * d;
      if (px < 4 || pz < 4 || px > w.width - 4 || pz > w.depth - 4) continue;
      if (w.waterRects.some((r) => px > r.minX - 1 && px < r.maxX + 1 && pz > r.minZ - 1 && pz < r.maxZ + 1)) continue;
      if (w.boxes.some((b) => px > b.minX - 0.8 && px < b.maxX + 0.8 && pz > b.minZ - 0.8 && pz < b.maxZ + 0.8)) continue;
      if (!G.inCameraView(px, pz)) return { x: px, z: pz };
      spare ??= { x: px, z: pz };
    }
    return spare;
  }
  /** Bring one of the infected out near a point. */
  spawnNear(type: ZType, x: number, z: number, min: number, max: number, alerted = false): Zed | null {
    const q = this.spawnOne(type, x, z, min, max, alerted);
    if (q && this.pressure > 1) q.h.hp = q.h.maxHp = Math.round(q.h.maxHp * this.pressure);
    return q;
  }
  private spawnOne(type: ZType, x: number, z: number, min: number, max: number, alerted = false): Zed | null {
    const s = this.ring(x, z, min, max);
    return s ? this.horde.spawn(type, s.x, s.z, alerted) : null;
  }

  knocked(h: Human): void {
    const zed = this.horde.zeds.get(h);
    if (!zed) return;
    this.knockouts++;
    if (this.rules.canShop) {
      const pay = BOUNTY[zed.type];
      this.setCash(this.game.cash + pay);
      this.game.popups.spawn(h.x, h.y + 2.2, h.z, `+$${pay}`, '#7dff6a');
    }
    this.rules.knocked?.(zed);
  }

  // ------------------------------------------------------------------ people to rescue
  addSurvivor(x: number, z: number, model: string, name: [string, string], follow = false): Survivor | null {
    const G = this.game, H = G.humans;
    const h = H.folk.find((q) => !q.active);
    if (!h) return null;
    h.active = true; h.role = Role.Civ; h.survivor = true; h.ally = true; h.zombie = false; h.named = false; h.gang = false; h.hostile = false; h.ko = false;
    h.x = x; h.z = z; h.y = 0.1; h.vy = 0; h.vx = h.vz = h.mvx = h.mvz = 0; h.grounded = true; h.roof = null;
    h.state = St.Idle; h.hp = h.maxHp = 90; h.weapon = 0; h.attack = null; h.scale = 1; h.fallClip = ''; h.shot = false; h.fleeing = false; h.calling = 0;
    h.look = { shirt: 0x4a7ad6, pants: 0x2c3e50, skin: 0xf1c27d, shoe: 0x222222, hair: 0x2a1a10, cap: false, model };
    H.renderer.setLook(h.slot, h.look);
    const s: Survivor = { h, name, follow, alive: true };
    this.survivors.push(s);
    return s;
  }
  dropSurvivor(s: Survivor): void {
    s.alive = false;
    const h = s.h;
    h.active = false; h.survivor = false; h.ally = false;
    this.game.humans.hide(h);
    const i = this.survivors.indexOf(s);
    if (i >= 0) this.survivors.splice(i, 1);
  }
  hurtSurvivor(s: Survivor, dmg: number): void {
    const h = s.h;
    if (!s.alive) return;
    h.hp -= dmg; h.flash = 0.14;
    this.game.popups.spawn(h.x, 2.4, h.z, bi('Help!', '도와줘!'), '#ff6b6b');
    if (h.hp <= 0) { s.alive = false; h.state = St.Down; h.stateDur = h.stateT = 99; h.hp = 0; }
  }
  private thinkSurvivor(h: Human, dt: number): void {
    if (h.state !== St.Idle && h.state !== St.Walk && h.state !== St.Run) return;
    const s = this.survivors.find((q) => q.h === h);
    const G = this.game, p = G.humans.player;
    let speed = 0;
    if (s?.follow && G.state === 'play') {
      const i = this.survivors.filter((q) => q.follow).indexOf(s);
      const lead = !G.onFoot && G.driving ? G.driving : p;
      const tx = lead.x - Math.sin(p.heading) * (1.8 + i * 1.3), tz = lead.z - Math.cos(p.heading) * (1.8 + i * 1.3);
      const d = Math.hypot(tx - h.x, tz - h.z);
      if (d > 45 && G.onFoot) { h.x = tx; h.z = tz; } // (never lost for good round a corner)
      else if (d > 1.2) { h.heading = Math.atan2(tx - h.x, tz - h.z); speed = d > 6 ? 6.5 : 3.6; }
    } else h.heading += Math.atan2(Math.sin(Math.atan2(p.x - h.x, p.z - h.z) - h.heading), Math.cos(Math.atan2(p.x - h.x, p.z - h.z) - h.heading)) * Math.min(1, dt * 3);
    h.mvx = Math.sin(h.heading) * speed; h.mvz = Math.cos(h.heading) * speed; h.speed = speed;
    h.state = speed > 3.2 ? St.Run : speed > 0.4 ? St.Walk : St.Idle;
  }

  // ------------------------------------------------------------------ vaccine, barricades, shop
  /** A vaccine bomb: the infected close by turn back into themselves and run for home. The big ones only stagger. */
  useVaccine(): void {
    const G = this.game;
    if (this.over || G.state !== 'play') return;
    if (this.vaccine <= 0) { G.hud.toast(bi('No vaccine bombs left', '백신 폭탄이 없어요')); return; }
    this.vaccine--;
    const x = G.focusX, z = G.focusZ;
    G.audio.jingle();
    for (let i = 0; i < 26; i++) { const a = (i / 26) * Math.PI * 2; G.vfx.emitDebris(x + Math.sin(a) * 2, 1.2, z + Math.cos(a) * 2, Math.sin(a) * 7, Math.cos(a) * 7, 0x6ef2c2, 2); }
    G.popups.spawn(x, 3, z, bi('VACCINE!', '백신!'), '#6ef2c2');
    for (const zed of this.horde.list()) if (Math.hypot(zed.h.x - x, zed.h.z - z) < 10) this.cure(zed);
  }
  cure(zed: Zed): void {
    const G = this.game, h = zed.h;
    if (zed.type === 'tank') { G.humans.gunHit(G.humans.player, h, h.maxHp * 0.45, 0, 1, true); return; }
    G.popups.spawn(h.x, 2.6, h.z, bi('Cured!', '치료됐어요!'), '#6ef2c2');
    this.knocked(h);
    const x = h.x, z = h.z, model = h.look.model ?? 'ped_male';
    this.horde.remove(h);
    // the cured one runs off
    const civ = G.humans.list.find((q) => (!q.active || !q.rendered) && q.role === Role.Civ && !q.named && !q.survivor && q.slot > 38);
    if (civ) {
      civ.respawnT = 0;
      civ.active = true; civ.x = x; civ.z = z; civ.y = 0.1; civ.grounded = true; civ.vx = civ.vz = civ.vy = 0; civ.state = St.Walk; civ.hp = civ.maxHp = 30; civ.freeT = 3.5; civ.fleeing = true;
      G.humans.dress(civ, { ...h.look, wash: undefined, skin: 0xf1c27d, model }, 1);
    }
  }

  /**
   * Barricades are placed in two presses: the first shows where the wall would stand (a see-through copy ahead of the camera, green where it
   * fits and red where it does not), the second puts it there. It stays up for the next one while there are parts left.
   */
  build(): void {
    const G = this.game;
    if (!this.rules.canBuild || this.over || G.state !== 'play' || !G.onFoot) return;
    if (!this.placing) {
      if (this.parts <= 0) { G.hud.toast(bi('No parts: find supply crates or buy them', '부품이 없어요: 보급 상자를 찾거나 사세요')); return; }
      this.placing = true;
      this.updateGhost();
      return;
    }
    const { x, z, box, alongX, blocked } = this.buildSpot();
    if (blocked) { G.hud.toast(blocked); return; }
    this.parts--;
    const m = new MeshBuilder();
    for (let k = -1; k <= 1; k++) m.box(alongX ? 0.14 : 0.3, 1.1, alongX ? 0.3 : 0.14, x + (alongX ? k * 1.3 : 0), 0.55, z + (alongX ? 0 : k * 1.3), 0x6b4a2b);
    for (const y of [0.45, 0.9]) m.box(alongX ? 3 : 0.18, 0.24, alongX ? 0.18 : 3, x, y, z, 0xa0743f);
    const mesh = new THREE.Mesh(m.build(), paletteMaterial());
    mesh.castShadow = true;
    G.scene.add(mesh);
    G.world.boxes.push(box);
    this.barricades.push({ x, z, hp: 120, box, mesh });
    G.audio.thump();
    if (this.parts <= 0) this.cancelBuild();
  }

  /** Where the next wall would stand, and why it cannot (null when it can). */
  buildSpot(): { x: number; z: number; alongX: boolean; box: BoxCollider; blocked: string | null } {
    const G = this.game, p = G.humans.player, yaw = G.cameraRig.moveYaw;
    const alongX = Math.abs(Math.cos(yaw)) > Math.abs(Math.sin(yaw)); // looking north or south: the wall runs east to west
    const x = p.x + Math.sin(yaw) * 3.1, z = p.z + Math.cos(yaw) * 3.1;
    const w = alongX ? 3 : 0.6, d = alongX ? 0.6 : 3;
    const box = { minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, h: 1.1 };
    const blocked = this.barricades.length >= 16 ? bi('That is enough barricades', '방벽은 이만하면 충분해요')
      : G.world.boxes.some((b) => box.minX < b.maxX && box.maxX > b.minX && box.minZ < b.maxZ && box.maxZ > b.minZ) ? bi('No room here', '여기는 자리가 없어요')
        : null;
    return { x, z, alongX, box, blocked };
  }

  cancelBuild(): void {
    this.placing = false;
    if (this.ghost) this.ghost.visible = false;
  }

  private updateGhost(): void {
    const G = this.game;
    if (this.placing && (G.state !== 'play' || !G.onFoot || this.over)) this.cancelBuild();
    if (!this.placing) return;
    if (!this.ghost) {
      // the same posts and rails, built round the origin and running east to west, with their footprint on the ground
      this.ghost = new THREE.Group();
      const part = (w: number, h: number, d: number, x: number, y: number, opacity: number): void => {
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ transparent: true, opacity, depthWrite: false, fog: false }));
        mesh.position.set(x, y, 0);
        mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry), new THREE.LineBasicMaterial({ color: 0xffffff, fog: false }))); // (an outline, to stand out against anything)
        this.ghost!.add(mesh);
      };
      for (let k = -1; k <= 1; k++) part(0.14, 1.1, 0.3, k * 1.3, 0.55, 0.75);
      for (const y of [0.45, 0.9]) part(3, 0.24, 0.18, 0, y, 0.75);
      part(3.2, 0.02, 0.9, 0, 0.16, 0.45); // (above the pavement, which stands a little proud of the road)
      G.scene.add(this.ghost);
    }
    const s = this.buildSpot();
    this.ghost.visible = true;
    this.ghost.position.set(s.x, 0, s.z);
    this.ghost.rotation.y = s.alongX ? 0 : Math.PI / 2;
    for (const m of this.ghost.children) ((m as THREE.Mesh).material as THREE.MeshBasicMaterial).color.setHex(s.blocked ? 0xff4a4a : 0x5dff7a);
  }

  breakBarricade(b: Barricade): void {
    const G = this.game;
    b.mesh.removeFromParent(); b.mesh.geometry.dispose();
    const i = G.world.boxes.indexOf(b.box);
    if (i >= 0) G.world.boxes.splice(i, 1);
    const k = this.barricades.indexOf(b);
    if (k >= 0) this.barricades.splice(k, 1);
  }

  openShop(open: boolean): void {
    const G = this.game;
    if (open) {
      if (!this.rules.canShop || this.over || G.state !== 'play') return;
      this.cancelBuild();
      this.shopOpen = true; G.state = 'garage';
      G.input.releaseMouse();
      this.drawShop();
      this.panel.hidden = false;
    } else if (this.shopOpen) {
      this.shopOpen = false; this.panel.hidden = true;
      if (G.state === 'garage') G.state = 'play';
    }
  }
  private drawShop(): void {
    const G = this.game;
    this.panel.innerHTML = '';
    const box = this.box(bi('SUPPLIES', '보급품'), `$${G.cash}`);
    const items = [...SHOP];
    if (this.rules.canBuild) items.splice(3, 0, { id: 'parts', en: 'Barricade parts +2', ko: '방벽 부품 +2', price: 60 });
    for (const it of items) {
      const owned = !!it.gun && G.guns.has(it.gun) && it.gun !== 'grenade';
      const b = document.createElement('button');
      b.className = 'seg zitem';
      b.dataset.id = it.id;
      b.textContent = `${bi(it.en, it.ko)} — ${owned ? bi('owned', '보유') : '$' + it.price}`;
      b.disabled = owned;
      b.addEventListener('click', () => { this.buy(it.id); this.drawShop(); });
      box.appendChild(b);
    }
    this.button(box, bi('Close', '닫기'), () => this.openShop(false), 'big');
  }
  buy(id: string): boolean {
    const G = this.game;
    const it = SHOP.find((q) => q.id === id) ?? (id === 'parts' && this.rules.canBuild ? { id, price: 60, gun: undefined } : null);
    if (!it) return false;
    if (it.gun && it.gun !== 'grenade' && G.guns.has(it.gun)) return false;
    if (!this.pay(it.price)) return false;
    if (it.gun) { if (!G.guns.buyGun(it.gun)) G.guns.addAmmo(it.gun, GUNS[it.gun].pack); }
    else if (id === 'health') this.heal();
    else if (id === 'ammo') for (const g of G.guns.owned) G.guns.addAmmo(g, GUNS[g].pack);
    else if (id === 'vaccine') this.vaccine++;
    else if (id === 'donut') G.gear.give('donut', 1);
    else if (id === 'parts') this.parts += 2;
    return true;
  }

  private box(title: string, sub: string): HTMLElement {
    const box = document.createElement('div');
    box.className = 'panel zbox';
    const h = document.createElement('h2'); h.textContent = title; box.appendChild(h);
    const p = document.createElement('p'); p.textContent = sub; box.appendChild(p);
    this.panel.appendChild(box);
    return box;
  }
  private button(box: HTMLElement, text: string, fn: () => void, cls: string): void {
    const b = document.createElement('button');
    b.className = cls; b.textContent = text;
    b.addEventListener('click', fn);
    box.appendChild(b);
  }

  // ------------------------------------------------------------------ the end
  end(won: boolean, title: string, text: string): void {
    if (this.over) return;
    const G = this.game;
    this.openShop(false);
    this.cancelBuild();
    this.over = { won, title, text };
    G.state = 'wasted';
    G.input.releaseMouse();
    this.panel.innerHTML = '';
    const box = this.box(title, text);
    // knocked out (not out of time, nor someone else lost): an ad gets you up again, once a run
    const p = G.humans.player, downed = p.hp <= 0 || !!(G.driving && !G.onFoot && G.driving.ctrl.wrecked);
    if (!won && downed && !this.revived && adReady()) {
      this.button(box, `\u{1F4FA} ${bi('Watch an ad and get back up', '광고 보고 부활')}`, () => watchAd((earned) => { if (earned) this.revive(); }), 'big');
    }
    const act = this.act;
    if (act === null) {
      this.button(box, bi('Play again', '다시 하기'), () => this.restart(), 'big');
      this.button(box, bi('Back to the title', '타이틀로'), () => location.reload(), 'seg');
    } else if (won) {
      winAct(act, G.cash, [...G.guns.owned], { ...G.guns.reserve });
      if (act + 1 < ACTS.length) this.button(box, bi(`Go on: act ${act + 2}`, `다음: ${act + 2}막`), () => startAct(act + 1), 'big');
      this.button(box, bi('Back to the story', '스토리로 돌아가기'), () => leaveAct(), act + 1 < ACTS.length ? 'seg' : 'big');
    } else {
      this.button(box, bi('Try again', '다시 하기'), () => this.restart(), 'big');
      this.button(box, bi('Back to the story', '스토리로 돌아가기'), () => leaveAct(), 'seg');
    }
    this.panel.hidden = false;
  }

  /** Back on your feet where you fell, with a little room around you. */
  private revive(): void {
    if (!this.over) return;
    const G = this.game, d = G.driving;
    this.over = null; this.downT = 0; this.revived = true;
    this.panel.hidden = true;
    G.state = 'play';
    if (d && !G.onFoot && d.ctrl.wrecked) { this.place(d.x + 3, d.z, d.ctrl.heading); G.removeVehicle(d); }
    this.heal();
    G.humans.player.invuln = 4;
    for (const q of this.horde.list()) if (Math.hypot(q.h.x - G.focusX, q.h.z - G.focusZ) < 14) this.cure(q);
    G.audio.jingle();
    G.hud.toast(bi('Back on your feet!', '다시 일어났어요!'), 3000);
  }

  private doubleBonus(): void {
    watchAd((earned) => {
      const pay = this.rules.bonus ?? 0;
      if (!earned || !pay) return;
      this.rules.bonus = 0;
      this.setCash(this.game.cash + pay);
      this.game.audio.cash();
      this.game.hud.toast(bi(`Wave pay doubled: +$${pay}`, `웨이브 보상 2배: +$${pay}`), 3000);
    });
  }

  clockText(): string { return `${bi(...this.rules.title)}`; }

  // ------------------------------------------------------------------ per frame
  update(dt: number): void {
    const G = this.game, input = G.input;
    if (!this.begun) this.begin();
    const budget = G.humans.renderer.budget;
    this.horde.cap = budget >= 20 ? 32 : budget >= 10 ? 22 : 16;
    input.mode = G.onFoot ? 'foot' : 'car';
    if (this.over) { this.present(0); return; }
    if (this.shopOpen) {
      if (input.wasPressed('Escape') || input.wasPressed('Digit8')) this.openShop(false);
      this.present(0);
      return;
    }
    if (G.state === 'dialog' && (input.wasPressed('KeyF') || input.wasPressed('Enter') || input.wasPressed('Space'))) G.advanceDialog();
    const p = G.humans.player;
    G.choices.update(dt, input, G.state === 'play' && G.onFoot, p.x, p.z);
    G.garageLock = true; // (no garages in the outbreak)
    const playing = G.state === 'play';
    if (playing) {
      if (input.wasPressed('KeyF') || input.wasPressed('KeyE')) {
        const list = this.rules.options?.() ?? [];
        if (list.length >= 2 && G.onFoot) G.choices.show(list, p.x, p.z);
        else if (list.length) list[0].run();
        else G.enterExit();
      }
      if (input.wasPressed('KeyR')) { if (G.onFoot) G.guns.reload(); else G.resetCar(); }
      if (input.wasPressed('Digit6')) this.useVaccine();
      if (input.wasPressed('Digit7')) this.build();
      if (input.wasPressed('Digit8')) this.openShop(true);
    }

    G.aimControls(playing);
    this.updateGhost();
    G.driveWorld(dt, playing);
    G.worldFrame(dt);
    this.runOver();
    G.updateHumans(dt, playing);
    G.popups.update(dt);
    G.slash.update(dt);
    G.vehicleLifecycle(dt);
    G.dressNearbyCars(dt);
    G.updateCombo(dt);
    if (G.state === 'play') { G.gear.update(dt); G.bag.update(); G.indicators.update(dt); G.locks.update(dt); }
    G.dialogue.update(dt);
    G.updatePickups(dt);
    if (G.state === 'play' && G.onFoot) G.guns.update(dt, input.fireHeld, input.wasPressed('Attack') || input.wasPressed('KeyJ'));
    else if (!(G.state === 'play' && G.driving && G.driveBy(dt))) G.guns.tick(dt);
    this.horde.sweep();
    for (const b of this.beacons) b.update(dt);
    if (G.state === 'play') {
      this.rules.update(dt);
      this.checkDown(dt);
      this.groan(dt);
    }
    this.present(dt);
  }

  /** The car ploughs through them. */
  private runOver(): void {
    const G = this.game;
    for (const v of G.vehicles) {
      const c = v.ctrl;
      if (c.speed < 3 || c.wrecked) continue;
      const fx = Math.sin(c.heading), fz = Math.cos(c.heading);
      for (const off of c.collisionOffsets) {
        const h = G.humans.hitByVehicle(v.x + fx * off, v.z + fz * off, c.collisionRadius, c.vx, c.vz);
        if (h) { G.audio.thump(); G.vfx.emitDebris(h.x, 1, h.z, c.vx, c.vz, 0x8fc47a, 4); G.cameraRig.shake(0.2); c.damage(0.004); }
      }
    }
  }

  private checkDown(dt: number): void {
    const G = this.game, p = G.humans.player, d = G.driving;
    if (d && !G.onFoot && d.ctrl.wrecked) {
      if (this.rules.fallen?.()) return;
      // thrown clear of the wreck
      this.place(d.x + 3, d.z, d.ctrl.heading);
      p.hp = Math.max(1, p.hp - 25);
      return;
    }
    if (p.hp > 0) { this.downT = 0; return; }
    this.downT += dt;
    if (this.downT < 1.6) return;
    this.downT = 0;
    if (this.rules.fallen?.()) return;
    this.end(false, bi('Overrun', '쓰러졌어요'), bi(`You were knocked out. Knocked out or cured: ${this.knockouts}.`, `감염자에게 쓰러졌어요. 쓰러뜨리거나 치료한 수: ${this.knockouts}.`));
  }

  private groan(dt: number): void {
    this.groanT -= dt;
    if (this.groanT > 0) return;
    this.groanT = 2 + rand01() * 4;
    const G = this.game;
    let near = Infinity;
    for (const z of this.horde.list()) near = Math.min(near, Math.hypot(z.h.x - G.focusX, z.h.z - G.focusZ));
    if (near < 28) G.audio.groan(1 - near / 30);
  }

  private present(dt: number): void {
    const G = this.game, d = G.driving, pl = G.humans.player;
    G.updateLights();
    G.updateAudio(Math.max(dt, 0.001));
    const o = this.rules.objective();
    this.goal = o.x === undefined || o.z === undefined ? null : { x: o.x, z: o.z, label: o.text };
    G.hud.setStory({ title: bi(...this.rules.title), text: o.text });
    G.hud.setStoryProgress('');
    G.hud.setStoryList(null);
    G.updateGuide(dt);
    const opts = G.state === 'play' && !G.choices.open ? (this.rules.options?.() ?? []) : [];
    const car = G.state === 'play' && G.onFoot && G.nearestVehicle(3.2);
    G.hud.setPrompt(this.placing ? document.body.classList.contains('is-touch') ? bi('Look around to turn it, then press Build here', '시점을 돌려 방향을 맞추고 「여기에 세우기」를 누르세요') : bi('[7] Build here · look around to turn it · [Esc] cancel', '[7] 여기에 세우기 · 시점을 돌려 방향 조절 · [Esc] 취소') : opts.length ? `[F] ${opts.map((c) => c.label).join(' / ')}` : car ? bi('[F] Get in', '[F] 타기') : G.state === 'play' ? (this.rules.hint?.() ?? null) : null);
    this.shopBtn.classList.toggle('call', !!this.rules.hint?.());
    // ---- the map
    G.blipCount = 0;
    for (const z of this.horde.list()) if (Math.hypot(z.h.x - G.focusX, z.h.z - G.focusZ) < 90) G.pushBlip(z.h.x, z.h.z, z.type === 'tank' ? '#ff4a4a' : z.type === 'screamer' ? '#ff6bd6' : '#9be36b', false, z.type === 'tank' ? 5 : 3);
    for (const s of this.survivors) G.pushBlip(s.h.x, s.h.z, '#6bd1ff', !s.follow, 5);
    G.pickups.forEach((type, x, z) => { if (Math.hypot(x - G.focusX, z - G.focusZ) < 90 && type !== 'cash') G.pushBlip(x, z, '#ffffff', false, 2.5); });
    this.rules.markers?.(G.pushBlip);
    if (this.goal) G.pushBlip(this.goal.x, this.goal.z, '#ffd23a', true, 6);
    G.hud.update(G.followable, d ? d.ctrl.hp : 1, d ? d.ctrl.nitro : 1, d ? d.ctrl.nitroActive : false, G.blips.slice(0, G.blipCount), dt);
    G.hud.setTelemetryVisible(!!d);
    G.hud.setFootMode(G.onFoot);
    G.loadout.render();
    G.hud.setAmmo(G.guns.current() ? G.guns.hudText() : null, `${G.aimOn ? 'AIM' : ''}${G.aimOn && G.autoAim ? ' \u00B7 ' : ''}${G.autoAim ? 'AUTO' : ''}`);
    G.hud.setReloadButton(G.onFoot && G.guns.needsReload());
    G.hud.setPlayerHp(Math.max(0, pl.hp / pl.maxHp));
    G.hud.setWantedBanner(false);
    G.hud.setRadio('');
    G.updateStamina();
    const stat = `${this.rules.stats()}`;
    if (stat !== this.statText) { this.statText = stat; this.statsEl.textContent = stat; }
    const set = (b: HTMLButtonElement, t: string) => { if (b.textContent !== t) b.textContent = t; };
    set(this.vacBtn, `\u{1F489} ${bi('Vaccine', '백신')} \u00D7${this.vaccine}${keyHint('6')}`);
    set(this.buildBtn, this.placing ? `\u2714 ${bi('Build here', '여기에 세우기')} \u00D7${this.parts}${keyHint('7')}` : `\u{1FAB5} ${bi('Barricade', '방벽')} \u00D7${this.parts}${keyHint('7')}`);
    this.cancelBtn.hidden = !this.placing;
    const bonus = this.rules.bonus ?? 0;
    this.doubleBtn.hidden = !bonus || !!this.over || !adReady();
    if (!this.doubleBtn.hidden) this.doubleBtn.textContent = `\u{1F4FA} ${bi(`Double the wave pay (+$${bonus})`, `광고 보고 보상 2배 (+$${bonus})`)}`;
    this.shopBtn.hidden = this.placing || !this.rules.canShop; // (room for Cancel above the map)
    set(this.shopBtn, `\u{1F6D2} ${bi('Supplies', '보급')}${keyHint('8')}`);
  }
}
