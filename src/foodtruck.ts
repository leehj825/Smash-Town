import * as THREE from 'three';
import type { Game } from './game';
import type { Choice } from './choices';
import type { Human } from './humans';
import { MeshBuilder, paletteMaterial } from './geo';
import { bi } from './i18n';
import { rand01 } from './rng';

export const TRUCK_PRICE = 2500;
const CAP = 500;

/**
 * Your donut truck. Buy it on the phone and park it where you stand: it sells while you are away (a spot people like earns more, and so does
 * one next to a block you hold). Walk up and press F to collect. Now and then a gang comes to shake the owner down: beat them before the
 * timer runs out, or half of what is in the till goes.
 */
export class FoodTruck {
  private mesh: THREE.Group | null = null;
  private till = 0;
  private raid: { t: number; crew: Human[]; spawned: boolean } | null = null;
  private raidCd = 300;
  /** Raids beaten and lost (for the tests). */
  won = 0; lost = 0;

  constructor(private game: Game) {}

  get owned(): boolean { return !!this.game.save.flags?.truck; }
  get pos(): { x: number; z: number } { const f = this.game.save.flags ?? {}; return { x: f.truckx ?? 0, z: f.truckz ?? 0 }; }
  get cash(): number { return Math.floor(this.till || (this.game.save.flags?.truckc ?? 0)); }
  get raiding(): boolean { return !!this.raid; }
  markers(): { x: number; z: number; color: string; flash: boolean }[] { return this.owned ? [{ ...this.pos, color: this.raid ? '#ff4a4a' : '#ffd23a', flash: !!this.raid }] : []; }

  /** Dollars a second: the district's mood towards you, and a block of yours close by. */
  rate(): number {
    const G = this.game, { x, z } = this.pos;
    const s = G.reputation.standing(G.reputation.area(x, z));
    const m = s === 'hero' ? 1.6 : s === 'friendly' ? 1.25 : s === 'wary' ? 0.7 : s === 'feared' ? 0.4 : 1;
    const turf = G.gangs.zones.some((q) => q.owner === 'player' && Math.hypot(q.x - x, q.z - z) < 120) ? 1.3 : 1;
    return 0.55 * m * turf;
  }

  /** Buy it (or move it) and park it where you are. */
  place(): boolean {
    const G = this.game, p = G.humans.player;
    if (!G.onFoot || G.inside) { G.hud.toast(bi('Park the truck while you are on foot outdoors.', '밖에서 걸어 다닐 때 트럭을 세울 수 있어요.'), 2200); return false; }
    const f = (G.save.flags ??= {});
    if (!f.truck) {
      if (!G.pay(TRUCK_PRICE)) return false;
      f.truck = 1; f.truckc = 0; this.till = 0;
    }
    const x = p.x + Math.sin(p.heading) * 4, z = p.z + Math.cos(p.heading) * 4;
    f.truckx = Math.round(x); f.truckz = Math.round(z); f.truckh = Math.round(p.heading * 100);
    G.saveDirty = true;
    this.build();
    G.audio.cash();
    G.hud.toast(bi('Your donut truck is open for business here. Come back and press F to collect.', '도넛 트럭이 여기서 장사를 시작해요. 돌아와서 F로 수익금을 받으세요.'), 3200);
    return true;
  }

  private build(): void {
    const G = this.game, f = G.save.flags ?? {};
    if (!this.mesh) {
      const b = new MeshBuilder();
      b.box(2.2, 1.5, 4.4, 0, 1.0, 0, 0xf4d9a8);          // body
      b.box(2.0, 0.9, 1.4, 0, 0.95, 2.6, 0xe85a8a);       // cab
      b.box(2.3, 0.12, 2.6, 0, 2.2, -0.3, 0xd9453f);      // awning
      b.box(1.7, 0.7, 0.1, 0, 1.45, 2.0, 0x5ec4ff);       // window
      for (const sx of [-1.0, 1.0]) for (const sz of [-1.4, 2.2]) b.cylinder(0.4, 0.4, 0.3, 10, sx, 0.4, sz, 0x23252b);
      for (let i = 0; i < 4; i++) b.cylinder(0.3, 0.3, 0.12, 10, -0.8 + i * 0.5, 2.4, -0.3, [0xffb3d9, 0xffe36a, 0xd9a066, 0xffffff][i]);
      this.mesh = new THREE.Group();
      this.mesh.add(new THREE.Mesh(b.build(), paletteMaterial()));
      G.scene.add(this.mesh);
    }
    this.mesh.position.set(f.truckx ?? 0, 0, f.truckz ?? 0);
    this.mesh.rotation.y = (f.truckh ?? 0) / 100;
    this.mesh.visible = true;
  }

  option(): Choice | null {
    const G = this.game, p = G.humans.player;
    if (!this.owned || !G.onFoot || G.inside || Math.hypot(this.pos.x - p.x, this.pos.z - p.z) > 5) return null;
    const n = this.cash;
    return { label: bi(`Collect the truck's earnings ($${n})`, `트럭 수익금 받기 ($${n})`), run: () => this.collect() };
  }

  collect(): number {
    const G = this.game, n = this.cash;
    if (n < 1) { G.hud.toast(bi('The till is empty. Come back later.', '아직 수익금이 없어요. 나중에 오세요.'), 1800); return 0; }
    this.till = 0; (G.save.flags ??= {}).truckc = 0; G.saveDirty = true;
    G.addCash(n, 'other');
    G.popups.spawn(this.pos.x, 3, this.pos.z, `+$${n}`, '#ffd23a');
    G.audio.cash();
    return n;
  }

  /** Start a raid now (also used by the tests). */
  startRaid(): void {
    const G = this.game;
    if (!this.owned || this.raid) return;
    this.raid = { t: 90, crew: [], spawned: false };
    G.hud.toast(bi('Thugs are shaking down your donut truck (red marker)! Get there and beat them!', '불량배들이 도넛 트럭을 털고 있어요 (빨간 마커)! 가서 쫓아내세요!'), 4000);
  }

  private endRaid(won: boolean): void {
    const G = this.game, r = this.raid!;
    this.raid = null; this.raidCd = 360 + rand01() * 240;
    for (const m of r.crew) if (m.active) G.humans.removeGangLater(m);
    if (won) {
      this.won++;
      const pay = G.scaled(120, 0.4);
      G.addCash(pay, 'other'); G.reputation.add(this.pos.x, this.pos.z, 4);
      G.popups.spawn(this.pos.x, 3, this.pos.z, bi(`Truck saved! +$${pay}`, `트럭을 지켰어요! +$${pay}`), '#7dff9a');
    } else {
      this.lost++;
      this.till = Math.floor(this.cash / 2); (G.save.flags ??= {}).truckc = this.till; G.saveDirty = true;
      G.hud.toast(bi('The thugs cleaned out half the till.', '불량배들이 수익금의 절반을 털어 갔어요.'), 3000);
    }
  }

  update(dt: number): void {
    const G = this.game;
    if (!this.owned) return;
    if (!this.mesh) { this.till = G.save.flags?.truckc ?? 0; this.build(); }
    this.mesh!.visible = !G.inside;
    if (G.state !== 'play') return;
    this.till = Math.min(CAP, this.till + this.rate() * dt);
    if (Math.floor(this.till) !== (G.save.flags?.truckc ?? 0)) { (G.save.flags ??= {}).truckc = Math.floor(this.till); }
    const r = this.raid;
    if (!r) {
      if (G.inside || G.stars > 0 || !G.clock.auto || !G.sideOpen || G.mode === 'sandbox' || this.cash < 40) return;
      this.raidCd -= dt;
      if (this.raidCd <= 0) this.startRaid();
      return;
    }
    if (!G.inside) r.t -= dt;
    const d = Math.hypot(this.pos.x - G.focusX, this.pos.z - G.focusZ);
    if (!r.spawned && d < 45) {
      r.spawned = true;
      // only six gang members fit in the town: the turf crews go home for now if they leave no room (they come back when you are near)
      if (G.humans.gangMembers().length > 3) G.gangs.clearCrews();
      for (let k = 0; k < 3; k++) {
        const m = G.humans.spawnGang(this.pos.x + (k - 1) * 2.2, this.pos.z + 3.5, 0x8e44ad, k !== 1);
        if (m) { m.hostile = true; r.crew.push(m); }
      }
      G.hud.toast(bi('Three thugs are at your truck!', '불량배 세 명이 트럭 앞에 있어요!'), 2200);
    }
    if (r.spawned && r.crew.length && r.crew.every((m) => !m.active || m.ko || m.hp <= 0 || m.state === 6 || m.state === 7 || m.state === 8)) return this.endRaid(true);
    if (r.t <= 0 || d > 400) this.endRaid(false);
  }
}
