import * as THREE from 'three';
import type { Choice } from '../choices';
import { MeshBuilder, paletteMaterial } from '../geo';
import { GUNS, type GunId } from '../guns';
import { bi } from '../i18n';
import { rand01 } from '../rng';
import type { Beacon } from '../beacon';
import { loadZ, type PushBlip, type ZombieGame, type ZRules } from './core';
import type { ZType } from './horde';

export const DAY_SECONDS = 110;
export const NIGHT_SECONDS = 80;
export const LAST_DAY = 7;
/** Part two's version is shorter. */
const ACT_DAYS = 3;

interface Crate { x: number; z: number; mesh: THREE.Mesh; beacon: Beacon }

/**
 * Seven days: scavenge by day, hold the safehouse (the 24h motel) by night, and after the seventh night get to the boat at the harbour.
 * One meal is eaten every dawn. Progress is saved at each dawn.
 */
export class WeekRules implements ZRules {
  readonly title: [string, string] = ['SEVEN DAYS', '7일 생존'];
  readonly help: [string, string] = ['By day open the supply crates. By night hold the motel. Survive 7 nights.', '낮에는 보급 상자를 찾고, 밤에는 모텔을 지키세요. 7일 밤을 버텨요.'];
  readonly canBuild = true;
  readonly canShop = true;
  day = 1;
  phase: 'day' | 'night' | 'boat' = 'day';
  /** Seconds left of the phase. */
  t = DAY_SECONDS;
  food = 2;
  crates: Crate[] = [];
  private home = { x: 0, z: 0 };
  private dock = { x: 0, z: 0 };
  private spawnT = 0;
  private boatT = 0;

  private readonly lastDay: number;

  constructor(private z: ZombieGame) { this.lastDay = z.act === null ? LAST_DAY : ACT_DAYS; }

  start(): void {
    const Z = this.z, G = Z.game, st = G.world.landmarks.story;
    this.home = { x: st.motel.x, z: st.motel.z };
    this.dock = { x: st.gate.x, z: st.gate.z };
    const s = loadZ().week;
    this.day = s?.day ?? 1;
    this.food = s?.food ?? 2;
    Z.setCash(s?.cash ?? 80);
    Z.parts = s?.parts ?? 3;
    Z.vaccine = s?.vaccine ?? 1;
    if (s) {
      for (const g of s.guns) if (!G.guns.has(g)) { G.guns.owned.push(g); G.loadout.set(g); }
      for (const [g, n] of Object.entries(s.ammo)) G.guns.reserve[g as GunId] = n as number;
      G.humans.guns = G.guns.flags();
    }
    Z.place(this.home.x + 4, this.home.z);
    Z.beacon(this.home.x, this.home.z, 0x6ef2c2, 2.5);
    Z.car('pickup', this.home.x + 9, this.home.z + 3, 0);
    for (let i = 0; i < 4; i++) {
      const at = Z.ring(this.home.x, this.home.z, 60, 220);
      if (at) Z.car(i % 2 ? 'sedan' : 'taxi', at.x, at.z, rand01() * 6.28);
    }
    this.dawn(false);
  }

  private dawn(eat: boolean): void {
    const Z = this.z, G = Z.game;
    this.phase = 'day'; this.t = DAY_SECONDS;
    Z.horde.clear();
    Z.sky('noon', rand01() < 0.25 ? 'fog' : 'clear');
    if (eat) {
      if (this.food > 0) { this.food--; Z.heal(); }
      else {
        G.humans.player.hp = Math.max(10, G.humans.player.hp - 35);
        G.hud.toast(bi('No food left: you wake up weak.', '식량이 없어 기운 없이 깼어요.'), 4000);
      }
    }
    for (const c of this.crates) this.dropCrate(c);
    this.crates = [];
    for (let i = 0; i < 6; i++) {
      const at = Z.ring(this.home.x, this.home.z, 30, 170);
      if (at) this.addCrate(at.x, at.z);
    }
    // a few stragglers about in daylight
    for (let i = 0; i < 4 + this.day * 2; i++) Z.spawnNear('walker', this.home.x, this.home.z, 40, 150);
    this.store();
  }

  private dusk(): void {
    const Z = this.z, G = Z.game;
    this.phase = 'night'; this.t = NIGHT_SECONDS; this.spawnT = 2;
    Z.sky('night', this.day % 3 === 0 ? 'storm' : 'fog');
    G.hud.toast(bi(`Night ${this.day}: they are coming.`, `${this.day}번째 밤: 감염자들이 몰려와요.`), 4000);
    G.audio.scream();
  }

  update(dt: number): void {
    const Z = this.z, G = Z.game;
    this.t -= dt;
    if (this.phase === 'day') {
      if (this.t <= 0) this.dusk();
      return;
    }
    this.spawnT -= dt;
    const nightly = this.phase === 'boat' ? 20 : Math.min(Z.horde.cap, 7 + this.day * 3);
    if (this.spawnT <= 0 && Z.horde.alive() < nightly) {
      this.spawnT = Math.max(0.8, 2.6 - this.day * 0.25);
      const r = rand01(), d = this.day;
      const type: ZType = d >= 6 && r < 0.06 ? 'tank' : d >= 4 && r < 0.16 ? 'shield' : d >= 3 && r < 0.24 ? 'screamer' : d >= 2 && r < 0.45 ? 'runner' : 'walker';
      Z.spawnNear(type, G.focusX, G.focusZ, 26, 55, true);
    }
    if (this.phase === 'night') {
      for (const q of Z.horde.list()) q.alerted = 30;
      if (this.t <= 0) {
        if (this.day >= this.lastDay) {
          this.phase = 'boat'; this.boatT = 0;
          Z.sky('sunset', 'fog');
          G.audio.jingle();
          G.hud.toast(bi('Dawn! The rescue boat is waiting at the harbour.', '날이 밝았어요! 항구에 구조선이 왔어요.'), 6000);
          Z.beacon(this.dock.x, this.dock.z, 0xffd23a, 5);
        } else { this.day++; this.dawn(true); G.hud.toast(bi(`Day ${this.day}. One meal eaten.`, `${this.day}일째 아침. 식량 1개를 먹었어요.`), 4000); }
      }
      return;
    }
    // at the boat: stand by it for a few seconds
    if (Math.hypot(G.focusX - this.dock.x, G.focusZ - this.dock.z) < 8) {
      this.boatT += dt;
      if (this.boatT > 4) {
        Z.save({ week: undefined });
        Z.end(true, bi('You made it!', '탈출 성공!'), bi(`${this.lastDay} nights survived. Knocked out or cured: ${Z.knockouts}.`, `${this.lastDay}일 밤을 버텼어요. 쓰러뜨리거나 치료한 수: ${Z.knockouts}.`));
      }
    } else this.boatT = 0;
  }

  private addCrate(x: number, z: number): void {
    const Z = this.z, G = Z.game, m = new MeshBuilder();
    m.box(1, 0.7, 0.7, x, 0.45, z, 0x8a6a3a);
    m.box(1.04, 0.12, 0.74, x, 0.62, z, 0x4b5a3a);
    m.box(0.22, 0.22, 0.76, x, 0.45, z, 0xffffff);
    const mesh = new THREE.Mesh(m.build(), paletteMaterial());
    G.scene.add(mesh);
    this.crates.push({ x, z, mesh, beacon: Z.beacon(x, z, 0xffd23a, 1.4) });
  }
  private dropCrate(c: Crate): void {
    c.mesh.removeFromParent(); c.mesh.geometry.dispose();
    this.z.removeBeacon(c.beacon);
  }

  private nearCrate(): Crate | undefined {
    const G = this.z.game;
    return G.onFoot ? this.crates.find((c) => Math.hypot(c.x - G.focusX, c.z - G.focusZ) < 2.4) : undefined;
  }

  open(c: Crate): void {
    const Z = this.z, G = Z.game;
    this.crates.splice(this.crates.indexOf(c), 1);
    this.dropCrate(c);
    const food = rand01() < 0.6 ? 1 : 0, parts = 1 + Math.floor(rand01() * 3), cash = 20 + Math.floor(rand01() * 6) * 10, vac = rand01() < 0.2 ? 1 : 0;
    this.food += food; Z.parts += parts; Z.vaccine += vac;
    Z.setCash(G.cash + cash);
    for (const g of G.guns.owned) G.guns.addAmmo(g, Math.ceil(GUNS[g].pack / 2));
    G.audio.cash();
    G.popups.spawn(c.x, 2, c.z, [food ? bi('+1 food', '식량 +1') : '', bi(`+${parts} parts`, `부품 +${parts}`), `+$${cash}`, vac ? bi('+1 vaccine', '백신 +1') : ''].filter(Boolean).join(' · '), '#ffd23a');
    Z.horde.noise(c.x, c.z, 18); // prising it open is not quiet
    Z.spawnNear(rand01() < 0.3 && this.day > 1 ? 'runner' : 'walker', c.x, c.z, 14, 24, true);
  }

  options(): Choice[] {
    const c = this.nearCrate();
    return c ? [{ label: bi('Open the supply crate', '보급 상자 열기'), run: () => this.open(c) }] : [];
  }

  private store(): void {
    const Z = this.z, G = Z.game;
    Z.save({ week: { day: this.day, food: this.food, parts: Z.parts, cash: G.cash, vaccine: Z.vaccine, guns: [...G.guns.owned], ammo: { ...G.guns.reserve } } });
  }

  fallen(): boolean {
    this.z.end(false, bi('Overrun', '쓰러졌어요'), bi(`You fell on day ${this.day}. "Play again" starts that day over.`, `${this.day}일째에 쓰러졌어요. "다시 하기"를 누르면 그날 아침부터 시작해요.`));
    return true;
  }

  objective(): { text: string; x?: number; z?: number } {
    const G = this.z.game, left = Math.max(0, Math.ceil(this.t));
    if (this.phase === 'boat') return { text: bi('Get to the rescue boat at the harbour', '항구의 구조선까지 가세요'), x: this.dock.x, z: this.dock.z };
    if (this.phase === 'night') {
      const far = Math.hypot(G.focusX - this.home.x, G.focusZ - this.home.z) > 35;
      return { text: bi(`Night ${this.day}: hold on for ${left} s`, `${this.day}번째 밤: ${left}초 버티기`), ...(far ? this.home : {}) };
    }
    if (left < 25) return { text: bi(`Sunset in ${left} s: back to the motel`, `${left}초 뒤 해가 져요: 모텔로 돌아가세요`), ...this.home };
    let best: Crate | null = null, bd = Infinity;
    for (const c of this.crates) { const d = Math.hypot(c.x - G.focusX, c.z - G.focusZ); if (d < bd) { bd = d; best = c; } }
    return best ? { text: bi(`Day ${this.day}: search the crates (night in ${left} s)`, `${this.day}일째: 보급 상자 찾기 (밤까지 ${left}초)`), x: best.x, z: best.z } : { text: bi(`Day ${this.day}: get ready (night in ${left} s)`, `${this.day}일째: 밤 준비하기 (${left}초)`), ...this.home };
  }

  markers(push: PushBlip): void {
    for (const c of this.crates) push(c.x, c.z, '#ffd23a', false, 4);
    push(this.home.x, this.home.z, '#6ef2c2', false, 6);
  }

  stats(): string {
    return bi(`Day ${this.day}/${this.lastDay} · \u{1F96B} ${this.food}`, `${this.day}/${this.lastDay}일 · \u{1F96B} ${this.food}`);
  }
}
