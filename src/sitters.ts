import type { Game } from './game';
import { St } from './combat';

const MODELS = ['ped_female', 'ped_male', 'civic', 'student_girl', 'taxi_passenger', 'mechanic', 'dave'];

/**
 * A few people sit on the benches by day. They appear on benches that are out of the camera's view a little way off, sit down (the sit-down clip, then
 * the sitting loop), and get up and go when it is night, the police are about, or you have left them far behind. Hit one and they behave like any
 * other person (they fall and get up).
 */
export class Sitters {
  private t = 1;
  /** How many seats are taken at most (a phone can lower it). */
  limit = 3;

  constructor(private game: Game) {}

  update(dt: number): void {
    const G = this.game;
    this.t -= dt;
    if (this.t > 0) return;
    this.t = 1.2;
    const H = G.humans;
    const day = G.clock.phase !== 'night';
    for (const h of H.sitSlots) {
      const d2 = (h.x - G.focusX) ** 2 + (h.z - G.focusZ) ** 2;
      const far = d2 > 110 * 110;
      if (!h.seated) { if (far) H.standUp(h); continue; }
      const seat = G.props.benches().find((b) => (b.x - h.x) ** 2 + (b.z - h.z) ** 2 < 1.5 * 1.5);
      if (!seat) { h.seated = false; continue; }
      // a bump or a shove must not leave somebody sitting on the grass beside the bench, or turned the wrong way: back onto the seat
      const sx = seat.x + Math.sin(seat.rot) * 0.12, sz = seat.z + Math.cos(seat.rot) * 0.12;
      if ((h.x - sx) ** 2 + (h.z - sz) ** 2 > 0.05 * 0.05 || Math.abs(Math.atan2(Math.sin(h.heading - seat.rot), Math.cos(h.heading - seat.rot))) > 0.05) { h.x = sx; h.z = sz; h.heading = seat.rot; }
      h.vx = h.vz = h.mvx = h.mvz = 0;
      // (the bench was smashed above: up they get)   // (the bench was smashed: up they get)   // one who got up stays standing there until you are far away
      const startled = G.stars > 0 || (H.combatTimer > 0 && d2 < 20 * 20);
      if (far) H.standUp(h);
      else if (!day && !G.inCameraView(h.x, h.z)) H.standUp(h);
      else if (startled || !day) h.seated = false;
    }
    if (!day || G.stars > 0 || G.inside || G.state !== 'play') return;
    if (H.sitters.length >= this.limit) return;
    const spots = G.props.benches();
    for (let tries = 0; tries < 12; tries++) {
      const b = spots[Math.floor(G.rng() * spots.length)];
      if (!b) return;
      const d2 = (b.x - G.focusX) ** 2 + (b.z - G.focusZ) ** 2;
      if (d2 < 25 * 25 || d2 > 75 * 75 || G.inCameraView(b.x, b.z)) continue;
      if (H.sitters.some((s) => (s.x - b.x) ** 2 + (s.z - b.z) ** 2 < 2.5 * 2.5)) continue;
      if (H.list.some((p) => p.active && p.state !== St.Dead && (p.x - b.x) ** 2 + (p.z - b.z) ** 2 < 1.2 * 1.2)) continue;
      H.spawnSitter(b.x + Math.sin(b.rot) * 0.12, b.z + Math.cos(b.rot) * 0.12, b.rot, MODELS[Math.floor(G.rng() * MODELS.length)]);
      return;
    }
  }
}
