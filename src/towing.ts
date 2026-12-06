import type { Game } from './game';
import type { GameVehicle } from './vehicles';
import { TrafficBrain } from './ai';
import { rand01 } from './rng';

/**
 * When a car is wrecked near you a tow truck comes for it: it drives up, stops beside the wreck while a few passers-by stop to watch, hooks it on and drags it
 * away (the wreck is no longer removed in a blink). If the truck cannot get there, the wreck is cleared after a while as before.
 */
interface Job { d0?: number; road?: boolean; stuck: number; rev: number; wreck: GameVehicle; tow: GameVehicle; phase: 'come' | 'hook' | 'leave'; t: number; placement: ReturnType<typeof TrafficBrain.randomPlacement> }

export class Towing {
  private jobs: Job[] = [];
  /** Wrecks hauled away (for tests). */
  hauled = 0;
  constructor(private game: Game) {}

  update(dt: number): void {
    const G = this.game;
    // new wrecks in view get a truck
    for (const v of G.vehicles) {
      if (v.ai !== 'wreck' || !v.ctrl.wrecked || v === G.driving) continue;
      if (this.jobs.some((j) => j.wreck === v)) continue;
      if (this.jobs.length >= 2 || Math.hypot(v.x - G.focusX, v.z - G.focusZ) > 70 || v.wreckTimer > 6.5) continue;
      this.dispatch(v);
    }
    for (const j of [...this.jobs]) this.step(j, dt);
  }

  private dispatch(wreck: GameVehicle): void {
    const G = this.game;
    // a place on the road a good way off (the lane it comes from)
    let best = TrafficBrain.randomPlacement(G.rng, -999, -999, 0), bd = Infinity;
    for (let k = 0; k < 300; k++) {
      const p = TrafficBrain.randomPlacement(G.rng, -999, -999, 0);
      const d = Math.hypot(p.x - wreck.x, p.z - wreck.z);
      if (d >= 14 && d < bd) { bd = d; best = p; }
    }
    if (!isFinite(bd) || bd > 40) return;
    const tow = G.spawnVehicle('pickup', 0xff8a1f, best.x, best.z, best.heading, 'traffic', true);
    // it first follows the road lane it spawned on (the traffic brain), then takes over by hand for the last stretch to the wreck
    tow.traffic = new TrafficBrain(G.rng); tow.traffic.attach(best);
    wreck.wreckTimer = 60;                                // (the truck has time to come; a cap is kept below)
    this.jobs.push({ stuck: 0, rev: 0, wreck, tow, phase: 'come', t: 0, placement: best });
  }

  private finish(j: Job, keepTow: boolean): void {
    const G = this.game;
    this.jobs.splice(this.jobs.indexOf(j), 1);
    if (G.vehicles.includes(j.wreck)) G.removeVehicle(j.wreck);
    if (keepTow && G.vehicles.includes(j.tow)) {
      // the truck joins the traffic and drives off
      j.tow.ai = 'traffic'; j.tow.traffic = new TrafficBrain(G.rng); j.tow.traffic.attach(j.placement);
    } else if (G.vehicles.includes(j.tow)) G.removeVehicle(j.tow);
  }

  private step(j: Job, dt: number): void {
    const G = this.game;
    j.t += dt;
    if (!G.vehicles.includes(j.wreck)) { if (G.vehicles.includes(j.tow)) G.removeVehicle(j.tow); this.jobs.splice(this.jobs.indexOf(j), 1); return; }
    if (!G.vehicles.includes(j.tow)) { this.jobs.splice(this.jobs.indexOf(j), 1); j.wreck.wreckTimer = Math.min(j.wreck.wreckTimer, 3); return; }
    const w = j.wreck, t = j.tow, c = t.ctrl, ctl = t.control;
    const far = Math.hypot(w.x - G.focusX, w.z - G.focusZ) > 140;
    if (far || (j.phase === 'come' && j.t > 44) || j.t > 60) { this.finish(j, false); return; }
    if (j.phase === 'come' && t.traffic && !j.road) { j.road = true; j.t = 0; }
    if (j.phase === 'come' && t.traffic) {
      // road stage: until it is close, or the brain drives it away from the wreck, or 9 s pass
      const dd = Math.hypot(w.x - t.x, w.z - t.z);
      if (j.d0 === undefined) j.d0 = dd;
      if (dd < 20 || j.t > 9 || dd > Math.min(55, j.d0 + 8)) { t.traffic = null; j.t = 0; } else return;
    }
    if (j.phase === 'come') {
      const dx = w.x - t.x, dz = w.z - t.z, d = Math.hypot(dx, dz);
      const desired = Math.atan2(dx, dz); let diff = desired - c.heading; diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      ctl.steer = Math.max(-1, Math.min(1, -diff * 2.4)); ctl.handbrake = false; ctl.nitro = false;
      const target = d < 14 ? 3 : 10;
      ctl.throttle = c.forwardSpeed < target - 1 ? 1 : c.forwardSpeed > target + 1.5 ? -1 : 0;
      // facing away from the wreck: back up while turning (a three-point turn) instead of driving off in a circle
      if (Math.abs(diff) > 1.9 && d > 10 && j.rev <= 0) { ctl.throttle = c.forwardSpeed > -4 ? -1 : 0; ctl.steer = Math.max(-1, Math.min(1, diff * 2.4)); }
      // stuck against something: back up, turning the other way, and try again
      if (j.rev > 0) { j.rev -= dt; ctl.throttle = -1; ctl.steer = -ctl.steer; }
      else if (c.speed < 0.6 && d > 8) { j.stuck += dt; if (j.stuck > 1.6) { j.stuck = 0; j.rev = 1.3; } }
      else j.stuck = Math.max(0, j.stuck - dt);
      if (d < 7.5 || (j.t > 18 && d < 24) || j.t > 38) { j.phase = 'hook'; j.t = 0; ctl.throttle = 0; ctl.steer = 0; ctl.handbrake = true;
        // passers-by stop to watch
        G.humans.gather(w.x, w.z, 5, 18, 12, (h) => !h.buddy && !h.leads && rand01() < 0.6);
      }
    } else if (j.phase === 'hook') {
      ctl.throttle = 0; ctl.handbrake = true;
      if (j.t > 3.2) { j.phase = 'leave'; j.t = 0; ctl.handbrake = false; }
    } else {
      // drive away with the wreck dragged behind
      const fx = Math.sin(c.heading), fz = Math.cos(c.heading);
      ctl.steer = 0; ctl.throttle = c.forwardSpeed < 6 ? 1 : 0; ctl.handbrake = false;
      w.ctrl.position.set(t.x - fx * 5.8, 0, t.z - fz * 5.8); w.ctrl.heading = c.heading;
      w.ctrl.vx = w.ctrl.vz = 0;
      if (j.t > 7) { this.hauled++; this.finish(j, true); }
    }
  }
}
