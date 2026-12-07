import type { Game } from './game';
import { St } from './combat';
import { Role, type Human } from './humans';
import type { GameVehicle } from './vehicles';
import type { Fire } from './fires';
import { rand01 } from './rng';

interface Job {
  kind: 'medic' | 'fire';
  /** The body (medic job) or null (a fire). */
  body: Human | null;
  fire?: Fire;
  /** The scene. */
  at: { x: number; z: number };
  /** The crew that stepped out (two paramedics or two firefighters). */
  crew: Human[];
  /** Seconds until the ambulance is sent. */
  delay: number;
  van: GameVehicle | null;
  phase: 'wait' | 'arrive' | 'work' | 'leave';
  t: number;
  dir: { x: number; z: number };
  spot: { x: number; z: number };
}

/**
 * When someone dies in the street an ambulance is called: it drives up along the nearest road, two paramedics step out and work by the body for a few
 * seconds, take the body away and drive off. When a fire has burned for a while a fire truck comes the same way: two firefighters put it out. It runs on
 * the ordinary car physics (throttle and steering are set here every frame).
 */
export class Medics {
  private jobs: Job[] = [];
  constructor(private game: Game) {
    game.bus.on('civKilled', (e) => { this.report(e.human); });
    game.bus.on('fire', (e) => { this.reportFire(e.x, e.z); });
  }

  get active(): boolean { return this.jobs.some((j) => j.van && j.phase !== 'wait'); }
  /** People on foot who came with a van (for tests). */
  get crewCount(): number { return this.jobs.reduce((n, j) => n + j.crew.length, 0); }

  /** Call once for each civilian who has just died. */
  report(body: Human): void {
    if (this.jobs.length >= 2) return;
    this.jobs.push({ kind: 'medic', body, at: { x: body.x, z: body.z }, crew: [], delay: 5, van: null, phase: 'wait', t: 0, dir: { x: 0, z: 1 }, spot: { x: body.x, z: body.z } });
  }

  /** Call once for each fire. A truck is sent when it has burned for a while (the player's own fire crew job puts them out sooner). */
  reportFire(x: number, z: number): void {
    if (this.jobs.length >= 3 || this.jobs.some((j) => j.kind === 'fire' && Math.hypot(j.at.x - x, j.at.z - z) < 25)) return;
    const fire = this.game.fires.nearest(x, z, 4) ?? undefined;
    this.jobs.push({ kind: 'fire', body: null, fire, at: { x, z }, crew: [], delay: 22, van: null, phase: 'wait', t: 0, dir: { x: 0, z: 1 }, spot: { x, z } });
  }

  /** Two people step out of the van and stand by the scene. */
  private stepOut(j: Job): void {
    const G = this.game;
    const model = j.kind === 'fire' ? 'firefighter' : 'paramedic';
    const hx = j.at.x - (j.van?.x ?? j.at.x), hz = j.at.z - (j.van?.z ?? j.at.z), hl = Math.hypot(hx, hz) || 1;
    for (let k = 0; k < 2; k++) {
      const side = k === 0 ? 1 : -1;
      const x = j.at.x - (hx / hl) * 1.6 + (-hz / hl) * side * 0.9, z = j.at.z - (hz / hl) * 1.6 + (hx / hl) * side * 0.9;
      const h = G.humans.spawnCrew(x, z, Math.atan2(hx, hz), model);
      if (h) { h.homeX = x; h.homeZ = z; j.crew.push(h); }
    }
  }
  private sendCrewHome(j: Job): void {
    for (const h of j.crew) this.game.humans.removeGang(h);
    j.crew = [];
  }

  private dispatch(j: Job): boolean {
    const G = this.game;
    const at = j.at;
    let best = null as null | (typeof G.world.segments)[number], bd = Infinity;
    for (const s of G.world.segments) {
      if (s.hw < 5) continue;
      const along = Math.max(-s.len / 2, Math.min(s.len / 2, (at.x - s.x) * s.dx + (at.z - s.z) * s.dz));
      const px = s.x + s.dx * along, pz = s.z + s.dz * along;
      const d = Math.hypot(px - at.x, pz - at.z);
      if (d < bd) { bd = d; best = s; }
    }
    if (!best || bd > 45) return false;
    const s = best;
    const along = Math.max(-s.len / 2 + 6, Math.min(s.len / 2 - 6, (at.x - s.x) * s.dx + (at.z - s.z) * s.dz));
    // stop in the near lane, a little way from the centre line
    const side = ((at.x - s.x) * -s.dz + (at.z - s.z) * s.dx) >= 0 ? 1 : -1;
    j.spot = { x: s.x + s.dx * along + -s.dz * side * (s.hw * 0.5), z: s.z + s.dz * along + s.dx * side * (s.hw * 0.5) };
    const sgn = rand01() < 0.5 ? 1 : -1;
    j.dir = { x: s.dx * sgn, z: s.dz * sgn };
    const startAlong = Math.max(-s.len / 2 + 1, Math.min(s.len / 2 - 1, along - sgn * (s.len / 2 - 2)));
    const sx = s.x + s.dx * startAlong + -s.dz * side * (s.hw * 0.5), sz = s.z + s.dz * startAlong + s.dx * side * (s.hw * 0.5);
    j.van = G.spawnVehicle(j.kind === 'fire' ? 'firetruck' : 'ambulance', j.kind === 'fire' ? 0xd62d2d : 0xf4f4f4, sx, sz, Math.atan2(j.dir.x, j.dir.z), 'parked');
    j.van.control.throttle = 0;
    j.phase = 'arrive'; j.t = 0;
    return true;
  }

  update(dt: number): void {
    const G = this.game;
    for (const j of [...this.jobs]) {
      const van = j.van;
      if (j.phase === 'wait') {
        j.delay -= dt;
        // the body may already be gone (respawned as someone else): nothing to collect
        if (j.kind === 'medic' && (!j.body || j.body.state !== St.Dead || j.body.role !== Role.Civ)) { this.jobs.splice(this.jobs.indexOf(j), 1); continue; }
        if (j.kind === 'fire' && (!j.fire || j.fire.out)) { this.jobs.splice(this.jobs.indexOf(j), 1); continue; }
        if (j.delay <= 0 && !this.dispatch(j)) { this.jobs.splice(this.jobs.indexOf(j), 1); }
        continue;
      }
      if (!van) continue;
      const c = van.ctrl;
      const cleanup = () => { this.sendCrewHome(j); G.removeVehicle(van); this.jobs.splice(this.jobs.indexOf(j), 1); };
      if (c.wrecked || c.hp <= 0) { cleanup(); continue; }
      j.t += dt;
      const fx = Math.sin(c.heading), fz = Math.cos(c.heading);
      if (j.phase === 'arrive') {
        const dx = j.spot.x - van.x, dz = j.spot.z - van.z;
        const dist = Math.hypot(dx, dz);
        const ahead = dx * fx + dz * fz;
        const want = Math.atan2(dx, dz);
        let diff = want - c.heading;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        van.control.steer = Math.max(-1, Math.min(1, diff * 2));
        const speed = c.speed;
        van.control.throttle = dist > 14 ? (speed < 16 ? 1 : 0.2) : speed > 4 ? -0.6 : 0.3;
        van.control.handbrake = false;
        if (dist < 5 || (ahead < 0 && dist < 9) || j.t > 25) { j.phase = 'work'; j.t = 0; van.control.throttle = 0; van.control.handbrake = true; this.stepOut(j); }
      } else if (j.phase === 'work') {
        van.control.handbrake = true; van.control.throttle = 0;
        if (j.kind === 'fire' && j.fire && !j.fire.out && j.t > 3) G.vfx.emitSmoke(j.at.x, 1.5, j.at.z, false, 1);   // the hoses
        if (j.t > (j.kind === 'fire' ? 7 : 4.5)) {
          if (j.body && j.body.state === St.Dead) { j.body.stateT = 0.01; j.body.grounded = true; } // the body is taken away
          if (j.fire && !j.fire.out) G.fires.extinguish(j.fire);
          this.sendCrewHome(j);
          j.phase = 'leave'; j.t = 0; van.control.handbrake = false;
        }
      } else {
        van.control.throttle = 1; van.control.steer = 0;
        if (j.t > 7 || !G.nearPlayer(van.x, van.z, 120)) cleanup();
      }
    }
  }
}
