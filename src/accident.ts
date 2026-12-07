import * as THREE from 'three';
import { STATS } from './vehicle';
import type { Game } from './game';
import type { GameVehicle } from './vehicles';
import { bi } from './i18n';
import { rand01 } from './rng';

/**
 * A street accident, thrown by the director now and then: two cars stand crossed on a road, smoking, and a crowd gathers. Stay a few seconds
 * near them and the drivers thank you with a tip. It goes away by itself after a couple of minutes (the cars are towed).
 */
export class Accident {
  private cars: GameVehicle[] = [];
  private spot: { x: number; z: number } | null = null;
  private left = 0;
  private near = 0;
  private paid = false;
  private smokeT = 0;
  private gatherT = 0;
  count = 0;
  /** Police and cones put up at the scene (a cruiser parked behind the wrecks, a line of cones). */
  private scene: THREE.Group | null = null;
  private cruiser: GameVehicle | null = null;
  coneCount = 0;

  constructor(private game: Game) {}

  get active(): boolean { return this.left > 0; }
  get at(): { x: number; z: number } | null { return this.spot; }

  /** Put the accident on a road about `d` metres ahead of the player. Returns false when there is no fitting road. */
  start(ax: number, az: number): boolean {
    const G = this.game;
    if (this.active) return false;
    let best = null as (typeof G.world.segments)[number] | null, bd = Infinity;
    for (const s of G.world.segments) {
      if (s.len < 30 || s.hw < 4) continue;
      const d = Math.hypot(s.x - ax, s.z - az);
      if (d < bd) { bd = d; best = s; }
    }
    if (!best || bd > 90) return false;
    const x = best.x, z = best.z, h = Math.atan2(best.dx, best.dz);
    const kinds = ['sedan', 'taxi', 'sports', 'pickup', 'muscle'] as const;
    const pick = (): (typeof kinds)[number] => kinds[Math.floor(rand01() * kinds.length)];
    const a = G.spawnVehicle(pick(), 0x6f7f9a, x - best.dx * 2.2, z - best.dz * 2.2, h + 0.15, 'parked', true);
    const b = G.spawnVehicle(pick(), 0xb8412f, x + best.dx * 1.2 + best.dz * 2.0, z + best.dz * 1.2 - best.dx * 2.0, h + Math.PI / 2 + 0.3, 'parked', true);
    for (const v of [a, b]) { v.ctrl.hp = 0.22; v.ctrl.vx = 0; v.ctrl.vz = 0; }
    this.cars = [a, b];
    // the police close off the lane: a cruiser a good way back, with a line of cones leading up to the wrecks
    const grp = new THREE.Group();
    const cg = new THREE.ConeGeometry(0.22, 0.7, 8), cm = new THREE.MeshStandardMaterial({ color: 0xff6a1a, roughness: 0.7 });
    const bg = new THREE.CylinderGeometry(0.13, 0.17, 0.12, 8), bm = new THREE.MeshStandardMaterial({ color: 0xffffff });
    for (let k = 0; k < 6; k++) {
      const back = 6 + k * 1.7, side = (k % 2 ? 1 : -1) * Math.max(0, 2.2 - k * 0.35);
      const cx = x - best.dx * back + best.dz * side, cz = z - best.dz * back - best.dx * side;
      const cone = new THREE.Mesh(cg, cm); cone.position.set(cx, 0.35, cz); grp.add(cone);
      const band = new THREE.Mesh(bg, bm); band.position.set(cx, 0.4, cz); grp.add(band);
    }
    this.coneCount = 6;
    G.scene.add(grp); this.scene = grp;
    this.cruiser = G.spawnVehicle('police', STATS.police.color, x - best.dx * 14 + best.dz * 2.8, z - best.dz * 14 - best.dx * 2.8, h + 0.35, 'parked', true);
    this.spot = { x, z };
    this.left = 150; this.near = 0; this.paid = false; this.count++;
    G.hud.toast(bi('A car accident nearby! Go and see if anyone needs help.', '근처에서 교통사고가 났어요! 도와줄 일이 있는지 가 보세요.'), 3200);
    return true;
  }

  update(dt: number): void {
    const G = this.game;
    if (this.left <= 0 || !this.spot) return;
    this.left -= dt;
    const gone = this.cars.some((c) => !G.vehicles.includes(c));
    if (this.left <= 0 || gone) { this.end(); return; }
    this.smokeT -= dt;
    if (this.smokeT <= 0) { this.smokeT = 0.35; for (const c of this.cars) G.vfx.emitSmoke(c.x, 1.2, c.z, true, 1); }
    // a crowd stands around it
    this.gatherT -= dt;
    if (this.gatherT <= 0) { this.gatherT = 8; G.humans.gather(this.spot.x, this.spot.z, 5, 60, 14); }
    // the player who stays gets thanked
    const d = Math.hypot(G.focusX - this.spot.x, G.focusZ - this.spot.z);
    this.near = d < 14 && G.stars === 0 ? this.near + dt : Math.max(0, this.near - dt);
    if (!this.paid && this.near > 5) {
      this.paid = true;
      const tip = Math.round(60 * G.clock.workPay());
      G.addCash(tip, 'other');
      G.popups.spawn(this.spot.x, 3, this.spot.z, bi(`The drivers are fine, thank you! +$${tip}`, `운전자들은 괜찮아요, 고마워요! +$${tip}`), '#3dff8a');
    }
  }

  private end(): void {
    const G = this.game;
    for (const c of this.cars) if (G.vehicles.includes(c) && c !== G.driving) G.removeVehicle(c);
    if (this.scene) { G.scene.remove(this.scene); this.scene = null; }
    if (this.cruiser && G.vehicles.includes(this.cruiser) && this.cruiser !== G.driving) G.removeVehicle(this.cruiser);
    this.cruiser = null; this.coneCount = 0;
    this.cars = []; this.spot = null; this.left = 0;
  }
}
