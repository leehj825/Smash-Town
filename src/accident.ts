import type { Game } from './game';
import type { GameVehicle } from './vehicles';
import { bi } from './i18n';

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
    const pick = (): (typeof kinds)[number] => kinds[Math.floor(Math.random() * kinds.length)];
    const a = G.spawnVehicle(pick(), 0x6f7f9a, x - best.dx * 2.2, z - best.dz * 2.2, h + 0.15, 'parked', true);
    const b = G.spawnVehicle(pick(), 0xb8412f, x + best.dx * 1.2 + best.dz * 2.0, z + best.dz * 1.2 - best.dx * 2.0, h + Math.PI / 2 + 0.3, 'parked', true);
    for (const v of [a, b]) { v.ctrl.hp = 0.22; v.ctrl.vx = 0; v.ctrl.vz = 0; }
    this.cars = [a, b];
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
    this.cars = []; this.spot = null; this.left = 0;
  }
}
