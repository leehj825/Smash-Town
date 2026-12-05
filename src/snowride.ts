import * as THREE from 'three';
import { bi } from './i18n';
import type { Game } from './game';
import { hillHeight } from './world';

export type RideHit = { id: 'sled' | 'ski' | 'off'; x: number; z: number };

/**
 * Skis and a sled for Frost Slope. Racks stand at the summit: a sled ($5) and skis ($12). While riding, gravity pulls you down the hill
 * (the steer keys carve left and right; skis turn sharper and run faster), you cannot walk, and F or stopping on the flat gets you off.
 * A run from the summit to the red gate at the bottom is timed; the best time is saved and a better one pays a little.
 */
export class SnowRide {
  readonly group = new THREE.Group();
  mode: 'sled' | 'ski' | null = null;
  vx = 0;
  vz = 0;
  private mesh: THREE.Group | null = null;
  private idle = 0;
  private runT: number | null = null;
  private racks: { id: 'sled' | 'ski'; x: number; z: number }[] = [];
  /** Last finished run time in seconds, for the tests. */
  lastRun = 0;
  crashes = 0;

  constructor(private G: Game) {
    G.scene.add(this.group);
    const m = G.world.out?.mountain;
    if (!m) return;
    const spots: [('sled' | 'ski'), number][] = [['sled', 0], ['ski', -3.6]];
    for (const [id, dz] of spots) {
      const x = m.top.x + 8, z = m.top.z + dz, y = hillHeight(G.world, x, z);
      const g = new THREE.Group();
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.15, 1.8, 0.15), new THREE.MeshStandardMaterial({ color: 0x4a4e58 })); post.position.y = 0.9; g.add(post);
      g.add(this.model(id, 0.9, 0));
      g.position.set(x, y, z); g.rotation.y = Math.PI / 2;
      this.group.add(g);
      this.racks.push({ id, x, z });
    }
  }

  private model(id: 'sled' | 'ski', y: number, z: number): THREE.Group {
    const g = new THREE.Group();
    if (id === 'sled') {
      const red = new THREE.MeshStandardMaterial({ color: 0xd62d3a, roughness: 0.7 }), wood = new THREE.MeshStandardMaterial({ color: 0x8b5a2b });
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.12, 1.5), red); seat.position.set(0, y, z); g.add(seat);
      for (const s of [-0.35, 0.35]) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, 1.7), wood); r.position.set(s, y - 0.12, z); g.add(r); }
    } else {
      const m = new THREE.MeshStandardMaterial({ color: 0x2f6fd1, roughness: 0.5 });
      for (const s of [-0.22, 0.22]) { const k = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.06, 1.9), m); k.position.set(s, y, z); g.add(k); }
    }
    return g;
  }

  private active(): boolean { const G = this.G; return G.outskirts?.zone === 'mountain' && !G.inside && G.onFoot; }

  near(): RideHit | null {
    const G = this.G, pl = G.humans.player;
    if (this.mode) return { id: 'off', x: pl.x, z: pl.z };
    if (!this.active()) return null;
    let best: RideHit | null = null, bd = 2.2;
    for (const r of this.racks) { const d = Math.hypot(r.x - pl.x, r.z - pl.z); if (d < bd) { bd = d; best = { id: r.id, x: r.x, z: r.z }; } }
    return best;
  }

  prompt(h: RideHit): string {
    return h.id === 'off' ? bi('[F] Get off', '[F] 내리기') : h.id === 'sled' ? bi('[F] Take a sled - $5', '[F] 썰매 타기 - $5') : bi('[F] Put on the skis - $12', '[F] 스키 타기 - $12');
  }

  act(h: RideHit): void {
    const G = this.G, pl = G.humans.player;
    if (h.id === 'off') { this.dismount(); return; }
    if (!G.pay(h.id === 'sled' ? 5 : 12)) return;
    const m = G.world.out!.mountain;
    const dx = m.bottom.x - pl.x, dz = m.bottom.z - pl.z, dl = Math.hypot(dx, dz) || 1;
    this.mode = h.id; this.vx = (dx / dl) * 2.5; this.vz = (dz / dl) * 2.5; this.idle = 0;   // a push toward the bottom gate
    G.humans.rideSpeed = 0;
    this.runT = Math.hypot(pl.x - m.top.x, pl.z - m.top.z) < 14 ? 0 : null;
    this.mesh = this.model(h.id, 0.12, 0); this.group.add(this.mesh);
    G.hud.toast(h.id === 'sled' ? bi('Lean left and right to steer. F gets you off.', '좌우로 방향을 잡아요. F로 내려요.') : bi('Carve with the steer keys. F gets you off.', '좌우로 회전해요. F로 내려요.'), 2800);
  }

  dismount(): void {
    if (!this.mode) return;
    this.mode = null; this.runT = null;
    this.G.humans.rideSpeed = 1;
    if (this.mesh) { this.group.remove(this.mesh); this.mesh = null; }
  }

  update(dt: number): void {
    const G = this.G, pl = G.humans.player;
    if (!this.mode) return;
    if (!this.active()) { this.dismount(); return; }
    const w = G.world, ski = this.mode === 'ski';
    const H = (x: number, z: number): number => hillHeight(w, x, z);
    const gx = (H(pl.x + 1, pl.z) - H(pl.x - 1, pl.z)) / 2, gz = (H(pl.x, pl.z + 1) - H(pl.x, pl.z - 1)) / 2;
    const slope = Math.hypot(gx, gz);
    this.vx -= gx * (ski ? 30 : 24) * dt; this.vz -= gz * (ski ? 30 : 24) * dt;
    let sp = Math.hypot(this.vx, this.vz);
    if (sp > 1.5) {
      const a = Math.atan2(this.vx, this.vz) - G.input.steer * (ski ? 1.9 : 1.2) * dt;
      this.vx = Math.sin(a) * sp; this.vz = Math.cos(a) * sp;
    }
    const fr = Math.exp(-(slope > 0.05 ? (ski ? 0.12 : 0.3) : (ski ? 0.7 : 1.3)) * dt);
    this.vx *= fr; this.vz *= fr;
    sp = Math.hypot(this.vx, this.vz);
    if (sp > 34) { this.vx *= 34 / sp; this.vz *= 34 / sp; sp = 34; }
    let nx = pl.x + this.vx * dt, nz = pl.z + this.vz * dt;
    // trees and walls stop you
    const hitC = w.circles.find((c) => !c.dead && Math.hypot(c.x - nx, c.z - nz) < c.r + 0.7);
    const hitB = w.boxes.some((b) => nx > b.minX - 0.4 && nx < b.maxX + 0.4 && nz > b.minZ - 0.4 && nz < b.maxZ + 0.4);
    if (hitC || hitB) { if (sp > 6) { this.crashes++; G.popups.spawn(pl.x, 2.4, pl.z, bi('Crash!', '쾅!'), '#ff6a3d'); } this.vx *= -0.2; this.vz *= -0.2; nx = pl.x; nz = pl.z; }
    pl.x = nx; pl.z = nz; pl.y = 0.1 + H(nx, nz); pl.vy = 0;
    if (sp > 0.5) pl.heading = Math.atan2(this.vx, this.vz);
    if (this.mesh) { this.mesh.position.set(pl.x, pl.y, pl.z); this.mesh.rotation.y = pl.heading; }
    // timed run: summit to the red gate
    const m = w.out!.mountain;
    if (this.runT !== null) {
      this.runT += dt;
      if (Math.hypot(pl.x - m.bottom.x, pl.z - m.bottom.z) < 10) {
        const t = this.runT; this.lastRun = t; this.runT = null;
        const f = (G.save.flags ??= {}), best = f.sledBest ?? 0, ds = Math.round(t * 10);
        const better = !best || ds < best;
        if (better) { f.sledBest = ds; G.saveDirty = true; const cash = G.scaled(best ? 60 : 120, 0.5); G.addCash(cash, 'other'); G.audio.cash(); G.popups.spawn(pl.x, 3, pl.z, bi(`New best ${t.toFixed(1)} s! +$${cash}`, `최고 기록 ${t.toFixed(1)}초! +$${cash}`), '#7ec8ff'); }
        else G.hud.toast(bi(`Run: ${t.toFixed(1)} s (best ${(best / 10).toFixed(1)} s)`, `기록: ${t.toFixed(1)}초 (최고 ${(best / 10).toFixed(1)}초)`), 2800);
      }
    }
    // stopped on the flat: get off
    this.idle = sp < 0.6 && slope < 0.05 ? this.idle + dt : 0;
    if (this.idle > 1.5) this.dismount();
  }
}
