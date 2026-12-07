import type { Game } from './game';
import type { GameVehicle } from './vehicles';
import { Role, type Human } from './humans';
import { St } from './combat';
import { rand01 } from './rng';

/**
 * Buses stop at the stops: a bus of the town's traffic that comes up to a bus shelter pulls up beside it, holds still with the doors open for a few seconds,
 * lets one or two of its passengers off (real people, who walk away), and takes the people who wait at the stop on board (they walk to the door and climb in).
 */
interface Dwell { stop: { x: number; z: number; sx: number; sz: number }; t: number; phase: 'brake' | 'open'; boarders: number }

export class BusLine {
  private dw = new Map<GameVehicle, Dwell>();
  private cool = new Map<GameVehicle, number>();
  private clock = 0;
  /** Stops made so far (for tests). */
  stops = 0; boarded = 0; alighted = 0;
  constructor(private game: Game) {}

  update(dt: number): void {
    const G = this.game;
    this.clock += dt;
    for (const v of G.vehicles) {
      if (v.kind !== 'bus') continue;
      const st = this.dw.get(v);
      const ok = v.ai === 'traffic' && !v.ctrl.wrecked && !v.owned;
      if (!ok) { if (st) this.end(v); continue; }
      if (!st) {
        if ((this.cool.get(v) ?? 0) > this.clock) continue;
        if (Math.hypot(v.x - G.focusX, v.z - G.focusZ) > 90) continue;
        const fx = Math.sin(v.ctrl.heading), fz = Math.cos(v.ctrl.heading);
        for (const s of G.transit.stops) {
          const dx = s.x - v.x, dz = s.z - v.z;
          const ahead = dx * fx + dz * fz, lat = dx * fz - dz * fx;
          if (Math.hypot(dx, dz) < 10 && ahead > -1 && ahead < 8 && Math.abs(lat) < 9) {
            v.boardSide = lat >= 0 ? 1 : -1;
            v.hold = true;
            this.dw.set(v, { stop: s, t: 0, phase: 'brake', boarders: 0 });
            break;
          }
        }
        continue;
      }
      st.t += dt;
      if (st.phase === 'brake') {
        if (Math.abs(v.ctrl.speed) < 0.6 || st.t > 7) { st.phase = 'open'; st.t = 0; this.open(v, st); }
      } else if (st.t > 8) this.end(v);
    }
    for (const v of [...this.dw.keys()]) if (!G.vehicles.includes(v)) { this.dw.delete(v); }
  }

  private end(v: GameVehicle): void {
    v.hold = false; this.dw.delete(v); this.cool.set(v, this.clock + 70);
  }

  private open(v: GameVehicle, st: Dwell): void {
    const G = this.game;
    this.stops++;
    // passengers get off (the occupants system makes the seated people real people on the pavement)
    const n = 1 + (rand01() < 0.5 ? 1 : 0);
    for (let i = 0; i < n; i++) if (G.occupants.alight(v, v.boardSide)) this.alighted++;
    // the people waiting at the stop walk to the door
    let k = 0;
    for (const h of G.humans.list as Human[]) {
      if (k >= 3) break;
      if (!h.active || h.role !== Role.Civ || h.buddy || h.leads || h.ally || h.named || h.fleeing || h.boarding || h.freeT > 0 || h.state !== St.Walk) continue;
      if (Math.hypot(h.x - st.stop.sx, h.z - st.stop.sz) > 12) continue;
      if (!(h.pauseT > 0) && rand01() < 0.6) continue;
      k++;
      h.boarding = { v, t: 0, done: () => { G.occupants.board(v); G.humans.board(h); this.boarded++; } };
    }
    st.boarders = k;
  }
}
