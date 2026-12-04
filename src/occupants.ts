import type { Game } from './game';
import type { GameVehicle } from './vehicles';
import type { Human } from './humans';

/**
 * Real people in the vehicles with an open cabin (bus, taxi, tuk-tuk, van): the driver and the passengers are the same kind of people as everybody else in the town
 * (the same models, one of the rider slots of the crowd), sitting in the seats of the vehicle and moving with it. They are made when a vehicle comes near and put away
 * when it is far; when a taxi fare ends, when the car is smashed, taken or removed in front of you, they climb out and walk off like any pedestrian. (Far off, and for
 * a vehicle that has no slot for them, the people drawn into the model are the stand-ins.)
 */
const ATTACH = 55, DETACH = 80;

export class Occupants {
  private t = 0;
  /** Seated people by vehicle: seat index -> person. */
  private seats = new Map<GameVehicle, Map<number, Human>>();
  /** Seats a bus passenger has just left: nobody sits there until someone boards. */
  private skip = new Map<GameVehicle, Set<number>>();

  constructor(private game: Game) {}

  /** How many people sit in a vehicle now (for tests). */
  count(v: GameVehicle): number { return this.seats.get(v)?.size ?? 0; }
  /** The people sitting in a vehicle, driver first. */
  of(v: GameVehicle): Human[] { const m = this.seats.get(v); return m ? [...m.entries()].sort((a, b) => a[0] - b[0]).map((e) => e[1]) : []; }
  /** How many are seated in all (for tests). */
  get total(): number { let n = 0; for (const m of this.seats.values()) n += m.size; return n; }

  /** Who a vehicle wants on board: the driver (the player's own look when they drive it) and the passengers by seat. */
  private wanted(v: GameVehicle): number[] {
    const seats = v.ctrl.model.seats;
    if (!seats || !seats.length || v.ctrl.wrecked || v.ai === 'wreck') return [];
    const out: number[] = [];
    const driver = seats.findIndex((s) => s.driver);
    if (driver >= 0 && (v.ai === 'traffic' || v.ai === 'player')) out.push(driver);
    const pass: number[] = []; seats.forEach((s, i) => { if (!s.driver) pass.push(i); });
    if (v.kind === 'bus') {
      if (v.ai === 'traffic') for (let k = 0; k < 4; k++) { const i = pass[(v.id * 5 + k * 7) % pass.length]; if (!out.includes(i)) out.push(i); }
    } else if (v.kind !== 'foodtruck') for (let k = 0; k < Math.min(v.passengers, pass.length); k++) out.push(pass[k]);
    const sk = this.skip.get(v);
    return sk ? out.filter((i) => !sk.has(i)) : out;
  }

  private lookFor(v: GameVehicle, seat: number): import('./characters').Look {
    const H = this.game.humans;
    if (v.ai === 'player' && v.ctrl.model.seats![seat].driver) return { ...H.player.look };
    return H.lookFromSeed(v.id * 31 + seat);
  }

  update(dt: number): void {
    this.t -= dt;
    if (this.t > 0) return;
    this.t = 0.25;
    const G = this.game, H = G.humans;
    // vehicles that are gone
    for (const v of [...this.seats.keys()]) if (!G.vehicles.includes(v)) this.release(v, false);
    for (const v of [...this.skip.keys()]) if (!G.vehicles.includes(v)) this.skip.delete(v);
    const near: { v: GameVehicle; d: number }[] = [];
    for (const v of G.vehicles) {
      if (!v.ctrl.model.seats || !v.ctrl.model.seats.length) continue;
      near.push({ v, d: Math.hypot(v.x - G.focusX, v.z - G.focusZ) });
    }
    near.sort((a, b) => a.d - b.d);
    for (const { v, d } of near) {
      const have = this.seats.get(v);
      if (d > DETACH) { if (have) this.release(v, false); continue; }
      const want = this.wanted(v);
      if (have) {
        // people who are no longer wanted: a fare that ended climbs out (the others are put away)
        for (const [i, h] of [...have.entries()]) {
          if (want.includes(i)) continue;
          have.delete(i);
          const seat = v.ctrl.model.seats![i];
          const gone = v.ctrl.wrecked || v.ai === 'wreck';
          if (d < ATTACH && (!seat.driver || gone)) this.stepOut(v, i, h, gone ? 'panic' : 'calm');
          else H.unseat(h);
        }
        if (!have.size) this.seats.delete(v);
      }
      if (d > ATTACH || want.length === 0) { this.dress(v); continue; }
      const cur = this.seats.get(v) ?? new Map<number, Human>();
      const missing = want.filter((i) => !cur.has(i));
      if (missing.length && H.riders.filter((r) => !r.active).length >= missing.length) {
        for (const i of missing) {
          const h = H.seatRider(v, v.ctrl.model.seats![i], this.lookFor(v, i));
          if (h) cur.set(i, h);
        }
        if (cur.size) this.seats.set(v, cur);
      }
      this.dress(v);
    }
  }

  /** One passenger of a bus gets off at the stop (on the side of the stop) and walks away; their seat stays free until someone boards. */
  alight(v: GameVehicle, side: number): boolean {
    const m = this.seats.get(v);
    if (!m) return false;
    for (const [i, h] of m) {
      if (v.ctrl.model.seats![i].driver) continue;
      m.delete(i);
      const sk = this.skip.get(v) ?? new Set<number>(); sk.add(i); this.skip.set(v, sk);
      const s = v.ctrl.model.seats![i];
      this.game.humans.ejectDriver(v.x, v.z, v.ctrl.heading, false, { look: h.look, side, back: 2.2, calm: true });
      void s;
      this.game.humans.unseat(h);
      return true;
    }
    return false;
  }
  /** Somebody boarded: an empty seat is taken again. */
  board(v: GameVehicle): void {
    const sk = this.skip.get(v);
    if (!sk || !sk.size) return;
    sk.delete([...sk][0]);
  }

  /** The stand-ins in the model show only where nobody real sits. */
  private dress(v: GameVehicle): void {
    const m = this.seats.get(v);
    const seats = v.ctrl.model.seats ?? [];
    const di = seats.findIndex((s) => s.driver);
    const rd = !!m && di >= 0 && m.has(di), rr = !!m && [...m.keys()].some((i) => i !== di);
    if (v.realDriver !== rd || v.realRiders !== rr) { v.realDriver = rd; v.realRiders = rr; v.syncCrew(); }
  }

  /** One person climbs out of the vehicle (on the side of their seat) and walks off, or runs if it is a crash. */
  private stepOut(v: GameVehicle, seat: number, h: Human, how: 'calm' | 'panic'): void {
    if (h.look.model === 'player') { this.game.humans.unseat(h); return; }   // (the player's own seat is simply left empty)
    const s = v.ctrl.model.seats![seat];
    const side = s.x >= 0 ? 1 : -1;
    this.game.humans.ejectDriver(v.x, v.z, v.ctrl.heading, false, { look: h.look, side, back: s.z * 0.3, calm: how === 'calm' });
    this.game.humans.unseat(h);
  }

  /** The vehicle is going (removed, wrecked, far): everyone on board climbs out if it happens in front of you, else is simply put away. */
  release(v: GameVehicle, visible: boolean): void {
    const m = this.seats.get(v);
    if (!m) return;
    this.seats.delete(v);
    const near = visible && Math.hypot(v.x - this.game.focusX, v.z - this.game.focusZ) < ATTACH;
    for (const [i, h] of m) {
      if (near) this.stepOut(v, i, h, 'panic'); else this.game.humans.unseat(h);
    }
    v.realDriver = false; v.realRiders = false;
  }

  /** The player takes a vehicle with a real driver: the driver climbs out (and the passengers with them). Returns false if nobody real was in it. */
  hijack(v: GameVehicle): boolean {
    const m = this.seats.get(v);
    if (!m || !m.size) return false;
    this.seats.delete(v);
    for (const [i, h] of m) this.stepOut(v, i, h, 'panic');
    v.realDriver = false; v.realRiders = false;
    v.syncCrew();
    return true;
  }
}
