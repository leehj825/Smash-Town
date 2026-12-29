import * as THREE from 'three';
import { MeshBuilder, paletteMaterial } from '../geo';
import { bi } from '../i18n';
import { rand01 } from '../rng';
import type { Beacon } from '../beacon';
import type { District, Lot } from '../world';
import { loadZ, type PushBlip, type ZombieGame, type ZRules } from './core';
import type { ZType } from './horde';

export const TURFS: { id: District; en: string; ko: string }[] = [
  { id: 'oldtown', en: 'Old Town', ko: '구시가지' },
  { id: 'plaza', en: 'City Plaza', ko: '시청 광장' },
  { id: 'downtown', en: 'Downtown', ko: '시내' },
  { id: 'suburb', en: 'The Suburbs', ko: '교외' },
  { id: 'park', en: 'The Park', ko: '공원' },
  { id: 'beach', en: 'Sunset Beach', ko: '선셋 해변' },
  { id: 'harbor', en: 'The Harbor', ko: '항구' },
];
const NESTS = 3;
const HOLD = 4;

export interface Nest {
  turf: number; lot: Lot; x: number; z: number; mesh: THREE.Mesh; beacon: Beacon;
  /** Defenders still to come out. */
  left: ZType[]; woke: boolean; held: number; done: boolean; guards: Set<object>;
}

/**
 * Take the city back district by district. Every district has three nests: knock out or cure the infected that guard one, then stand on it
 * to burn it out. A district with no nests gets its people back. Cleared districts are saved.
 */
export class TurfRules implements ZRules {
  readonly title: [string, string] = ['TAKE BACK THE CITY', '구역 탈환'];
  readonly help: [string, string] = ['Clear a nest’s guards, then stand on it. Three nests free a district.', '둥지를 지키는 감염자를 처리하고 그 위에 서세요. 둥지 3개를 없애면 구역이 돌아와요.'];
  readonly canBuild = false;
  readonly canShop = true;
  nests: Nest[] = [];
  done = new Set<string>();
  private roamT = 0;

  /** Districts to free: all of them, or three in part two. */
  private get goalCount(): number { return this.z.act === null ? TURFS.length : 3; }

  constructor(private z: ZombieGame) {}

  start(): void {
    const Z = this.z, G = Z.game;
    for (const n of this.nests) { n.mesh.removeFromParent(); n.mesh.geometry.dispose(); }
    this.nests = [];
    this.done = new Set(loadZ().turf?.done ?? []);
    if (this.done.size >= this.goalCount) { this.done.clear(); Z.save({ turf: { done: [] } }); }
    Z.sky('sunset', 'fog');
    Z.setCash(200);
    Z.vaccine = 3;
    const st = G.world.landmarks.story;
    Z.place(st.motel.x + 4, st.motel.z);
    Z.car('muscle', st.motel.x + 10, st.motel.z, 0);
    TURFS.forEach((t, ti) => {
      const lots = G.world.lots.filter((l) => l.district === t.id && !l.river && l.x1 - l.x0 > 10 && l.z1 - l.z0 > 10);
      // nests far apart from each other: take lots at thirds of the district's list
      for (let k = 0; k < NESTS && lots.length; k++) {
        const lot = lots[Math.floor(((k + 0.5) / NESTS) * lots.length)];
        if (this.done.has(t.id)) this.people(lot);
        else this.addNest(ti, lot);
      }
    });
    this.roamT = 0;
  }

  private addNest(turf: number, lot: Lot): void {
    const Z = this.z, G = Z.game;
    const at = G.freeSpot(lot.x0 + 2.5, lot.z0 + 2.5, 1.4);
    const m = new MeshBuilder();
    m.cylinder(1.3, 1.7, 0.5, 9, at.x, 0.35, at.z, 0x3f5a2a);
    for (let i = 0; i < 7; i++) { const a = i * 0.9; m.cylinder(0.12, 0.34, 0.7 + (i % 3) * 0.3, 6, at.x + Math.sin(a) * 0.9, 0.7, at.z + Math.cos(a) * 0.9, i % 2 ? 0x7ac43a : 0x8a3a8a); }
    const mesh = new THREE.Mesh(m.build(), paletteMaterial());
    G.scene.add(mesh);
    const n = this.done.size;
    const left: ZType[] = [];
    for (let i = 0; i < 5 + n; i++) left.push(n >= 1 && i % 4 === 1 ? 'runner' : n >= 3 && i === 2 ? 'shield' : n >= 2 && i === 4 ? 'screamer' : 'walker');
    if (n >= 4) left.push('tank');
    this.nests.push({ turf, lot, x: at.x, z: at.z, mesh, beacon: Z.beacon(at.x, at.z, 0xb04aff, 2.4), left, woke: false, held: 0, done: false, guards: new Set() });
  }

  /** Townspeople come back to a lot of a freed district. */
  private people(lot: Lot): void {
    const G = this.z.game, H = G.humans;
    let n = 0;
    for (const h of H.list) {
      if (n >= 3) break;
      if (h.active || h.survivor || h.zombie || h.slot <= 38 || h.slot > 84) continue;
      H.settle(h, lot, G.focusX, G.focusZ, 0); h.hp = h.maxHp = 30; h.fleeing = false; h.freeT = 0; n++;
    }
    H.civLimit = 46;
  }

  update(dt: number): void {
    const Z = this.z, G = Z.game;
    for (const n of this.nests) {
      if (n.done) continue;
      const d = Math.hypot(G.focusX - n.x, G.focusZ - n.z);
      if (!n.woke && d < 45) { n.woke = true; G.hud.toast(bi('A nest! Deal with its guards.', '감염 둥지예요! 지키는 감염자를 처리하세요.'), 2800); }
      if (!n.woke) continue;
      if (n.left.length && Z.horde.alive() < Z.horde.cap) {
        const q = Z.spawnNear(n.left[0], n.x, n.z, 3, 14);
        if (q) { n.guards.add(q); n.left.shift(); }
      }
      const guards = Z.horde.list().filter((q) => n.guards.has(q)).length;
      if (!n.left.length && guards === 0 && d < 3 && G.onFoot) {
        n.held += dt;
        G.vfx.emitFire(n.x, 0.8, n.z, 1, 0.7);
        if (n.held >= HOLD) this.burn(n);
      } else n.held = Math.max(0, n.held - dt);
    }
    // stragglers in the streets that are still infected
    this.roamT -= dt;
    if (this.roamT <= 0) {
      this.roamT = 3;
      if (Z.horde.alive() < 10) Z.spawnNear(rand01() < 0.2 ? 'runner' : 'walker', G.focusX, G.focusZ, 40, 70);
      // the ones left far behind are let go
      for (const q of Z.horde.list()) if (Math.hypot(q.h.x - G.focusX, q.h.z - G.focusZ) > 130) {
        for (const n of this.nests) if (n.guards.delete(q) && !n.done) n.left.push(q.type);
        Z.horde.remove(q.h);
      }
    }
  }

  burn(n: Nest): void {
    const Z = this.z, G = Z.game;
    n.done = true;
    G.vfx.explosion(n.x, n.z);
    G.audio.explosion();
    n.mesh.removeFromParent(); n.mesh.geometry.dispose();
    Z.removeBeacon(n.beacon);
    Z.setCash(G.cash + 120);
    const t = TURFS[n.turf], left = this.nests.filter((q) => q.turf === n.turf && !q.done).length;
    if (left) { G.hud.toast(bi(`Nest burnt out! ${left} left in ${t.en}. +$120`, `둥지를 없앴어요! ${t.ko}에 ${left}개 남았어요. +$120`), 3500); return; }
    this.done.add(t.id);
    Z.save({ turf: { done: [...this.done] } });
    for (const q of this.nests) if (q.turf === n.turf) this.people(q.lot);
    Z.vaccine++;
    Z.setCash(G.cash + 300);
    Z.heal();
    G.audio.jingle();
    G.hud.toast(bi(`${t.en} is free! People are coming home. +$300`, `${t.ko} 탈환! 사람들이 돌아와요. +$300`), 5000);
    if (this.done.size >= this.goalCount) {
      Z.sky('noon', 'clear');
      Z.end(true, bi('The city is yours again!', '도시를 되찾았어요!'), bi(`${this.done.size} districts are free. Knocked out or cured: ${Z.knockouts}.`, `${this.done.size}개 구역을 되찾았어요. 쓰러뜨리거나 치료한 수: ${Z.knockouts}.`));
    }
  }

  private nearest(): Nest | null {
    const G = this.z.game;
    let best: Nest | null = null, bd = Infinity;
    for (const n of this.nests) if (!n.done) { const d = Math.hypot(n.x - G.focusX, n.z - G.focusZ); if (d < bd) { bd = d; best = n; } }
    return best;
  }

  objective(): { text: string; x?: number; z?: number } {
    const Z = this.z, n = this.nearest();
    if (!n) return { text: bi('The city is free', '도시를 되찾았어요') };
    const t = TURFS[n.turf], guards = n.left.length + Z.horde.list().filter((q) => n.guards.has(q)).length;
    if (n.held > 0) return { text: bi(`Burning the nest... ${Math.ceil(HOLD - n.held)}`, `둥지 태우는 중... ${Math.ceil(HOLD - n.held)}`), x: n.x, z: n.z };
    if (n.woke && guards > 0) return { text: bi(`${t.en}: ${guards} guards left`, `${t.ko}: 둥지 수비 ${guards}명`), x: n.x, z: n.z };
    return { text: n.woke ? bi(`${t.en}: stand on the nest`, `${t.ko}: 둥지 위에 서세요`) : bi(`Go to the nest in ${t.en}`, `${t.ko}의 둥지로 가세요`), x: n.x, z: n.z };
  }

  markers(push: PushBlip): void {
    for (const n of this.nests) if (!n.done) push(n.x, n.z, '#c46aff', false, 4.5);
  }

  stats(): string {
    return bi(`Districts ${this.done.size}/${TURFS.length}`, `탈환 ${this.done.size}/${TURFS.length}`);
  }
}
