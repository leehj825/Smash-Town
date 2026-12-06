// City chaos: a burning car does not just blow up and vanish. Its blast, a moment later, hurts the cars, people and props
// around it, and a car that is pushed over the edge explodes in turn (a chain). Three blasts in a row cause mass panic.
import type { Game } from './game';
import { bi } from './i18n';
import { Role } from './humans';
import { St } from './combat';
import { rand01 } from './rng';
import type { GameVehicle } from './vehicles';

interface Blast { t: number; x: number; z: number; depth: number }

export const CHAIN_RADIUS = 9;
const CHAIN_DELAY: [number, number] = [0.45, 1.2];
const MAX_DEPTH = 6;         // a chain can run at most this many blasts deep
const PANIC_BLASTS = 3, PANIC_WINDOW = 20, PANIC_RADIUS = 80, PANIC_COOLDOWN = 60;

export class Chaos {
  private queue: Blast[] = [];
  private clock = 0;
  private recent: number[] = [];
  private panicT = -999;
  /** Blasts that spread to something else, and mass panics so far (stats for tests and the news). */
  chained = 0;
  panics = 0;

  constructor(private G: Game) {}

  /** A car blew up here (called when a vehicle is wrecked). `depth` is how far along the chain this one is. */
  carBlew(x: number, z: number, depth = 0): void {
    this.queue.push({ t: this.clock + CHAIN_DELAY[0] + (CHAIN_DELAY[1] - CHAIN_DELAY[0]) * rand01(), x, z, depth });
    this.recent.push(this.clock);
    this.recent = this.recent.filter((t) => this.clock - t <= PANIC_WINDOW);
    if (this.recent.length >= PANIC_BLASTS && this.clock - this.panicT > PANIC_COOLDOWN) this.massPanic(x, z);
  }

  private massPanic(x: number, z: number): void {
    const G = this.G;
    this.panicT = this.clock; this.panics++;
    G.humans.panic(x, z, PANIC_RADIUS);
    G.bus.emit({ type: 'panic', x, z });
    if (G.nearPlayer(x, z, 90)) {
      G.audio.scream();
      G.hud.toast(bi('MASS PANIC! The whole street is running!', '대혼란! 거리 전체가 도망쳐요!'), 2800);
      G.popups.spawn(x, 4, z, bi('PANIC!', '대혼란!'), '#ff5a3c');
      G.cameraRig.shake(0.6);
    }
  }

  update(dt: number): void {
    this.clock += dt;
    for (const [v, f] of [...this.burning]) {
      f.fuse -= dt;
      if (!this.G.vehicles.includes(v) || v.ctrl.wrecked) { this.burning.delete(v); continue; }
      if (this.G.nearPlayer(v.x, v.z, 60)) this.G.vfx.emitSmoke(v.x, 1.2, v.z, false, 1);
      if (f.fuse <= 0) { this.burning.delete(v); this.chained++; this.pending.set(v, f.depth); v.ctrl.hp = 0; }
    }
    for (let i = this.queue.length - 1; i >= 0; i--) {
      const b = this.queue[i];
      if (this.clock < b.t) continue;
      this.queue.splice(i, 1);
      this.blast(b);
    }
  }

  private blast(b: Blast): void {
    const G = this.G, R = CHAIN_RADIUS;
    for (const v of G.vehicles) {
      if (v.ctrl.wrecked) continue;
      const d = Math.hypot(v.x - b.x, v.z - b.z);
      if (d > R || d < 0.01) continue;
      const k = 1 - d / R;
      v.ctrl.damage(0.8 * k + 0.22);
      v.ctrl.vx += ((v.x - b.x) / d) * 8 * k; v.ctrl.vz += ((v.z - b.z) / d) * 8 * k;
      // badly hurt: it catches fire and blows a moment later (the chain goes on)
      if (v.ctrl.hp <= 0 && b.depth < MAX_DEPTH) { this.chained++; this.pending.set(v, b.depth + 1); }
      else if (v.ctrl.hp <= 0.6 && b.depth < MAX_DEPTH && !this.burning.has(v)) this.burning.set(v, { fuse: 1.5 + rand01() * 1.5, depth: b.depth + 1 });
    }
    for (const h of G.humans.list) {
      if (!h.active || h.role === Role.Player || h.state === St.Dead || h.state === St.Down) continue;
      const d = Math.hypot(h.x - b.x, h.z - b.z);
      if (d > R * 0.8) continue;
      const k = 1 - d / (R * 0.8);
      G.humans.ignoreShield = true;
      G.humans.gunHit(G.humans.player, h, 55 * k + 6, (h.x - b.x) / (d || 1), (h.z - b.z) / (d || 1), true);
      G.humans.ignoreShield = false;
    }
    for (const c of G.world.circles) {
      if (!c.smash || c.dead) continue;
      const d = Math.hypot(c.x - b.x, c.z - b.z);
      if (d < R * 0.7) G.smashProp(c, ((c.x - b.x) / (d || 1)) * 8, ((c.z - b.z) / (d || 1)) * 8, 14, false);
    }
  }

  /** Vehicles a blast pushed to zero health: their own explosion continues the chain (Game tells us when they blow). */
  private pending = new Map<object, number>();
  private burning = new Map<GameVehicle, { fuse: number; depth: number }>();
  depthOf(v: object): number { const d = this.pending.get(v) ?? 0; this.pending.delete(v); return d; }
}
