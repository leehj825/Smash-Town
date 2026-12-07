import * as THREE from 'three';
import type { Game } from './game';
import type { CircleCollider } from './world';
import { bi } from './i18n';
import { rand01 } from './rng';

/**
 * The city's repair crew. Whatever gets smashed in the street (by you, by a car) is put back a few minutes later: out of sight it is simply fixed, but
 * where you can see it a crew sets out traffic cones, works on it for a few seconds with sparks and a hammering, and then it stands again. Smashing
 * stays as much fun as ever and the city does not stay broken for good.
 */
export class CityWorks {
  private t = 0;
  private recent: number[] = [];
  private complainAt = 0;
  private queue: { c: CircleCollider; due: number }[] = [];
  private crews: { c: CircleCollider; left: number; spark: number; cones: THREE.Mesh[] }[] = [];
  private pool: THREE.Mesh[] = [];
  readonly group = new THREE.Group();
  /** How many have been put back (for the tests and the stats). */
  fixed = 0;

  constructor(private game: Game) {
    game.scene.add(this.group);
    const geo = new THREE.ConeGeometry(0.2, 0.55, 8).translate(0, 0.275, 0);
    const mat = new THREE.MeshStandardMaterial({ color: 0xff7a1a, roughness: 0.7, flatShading: true });
    for (let i = 0; i < 12; i++) { const m = new THREE.Mesh(geo, mat); m.visible = false; m.castShadow = true; this.group.add(m); this.pool.push(m); }
  }

  /** A prop was just smashed: the crew will come back for it in two and a half to four minutes. */
  report(c: CircleCollider): void {
    if (!c.smash || c.smash.type === 'palm' || this.game.mode === 'classic') return;
    // a smashing spree draws complaints to the town hall: 25 props within a minute cost you a little standing where it happens
    this.recent.push(this.t);
    while (this.recent.length && this.t - this.recent[0] > 60) this.recent.shift();
    if (this.recent.length >= 25 && this.t > this.complainAt) {
      this.complainAt = this.t + 45;
      this.game.reputation.add(c.x, c.z, -2);
      this.game.hud.toast(bi('The town hall is getting complaints about the damage.', '시청에 피해 민원이 쌓이고 있어요.'), 3200);
    }
    this.queue.push({ c, due: this.t + 150 + rand01() * 100 });
  }

  get pending(): number { return this.queue.length + this.crews.length; }

  private fix(c: CircleCollider): void {
    if (!c.smash) return;
    this.game.props.restore(c.smash);
    c.dead = false;
    this.fixed++;
    this.game.progress.add('mended');
  }

  update(dt: number): void {
    const G = this.game;
    this.t += dt;
    if (G.inside || G.state !== 'play') return;
    for (let i = this.queue.length - 1; i >= 0; i--) {
      const q = this.queue[i];
      if (this.t < q.due) continue;
      const d = Math.hypot(q.c.x - G.focusX, q.c.z - G.focusZ);
      if (d < 6) { q.due = this.t + 4; continue; }              // not under your feet
      if (d > 90 || (d > 22 && !G.inCameraView(q.c.x, q.c.z))) { this.fix(q.c); this.queue.splice(i, 1); continue; }
      if (this.crews.length >= 3 || this.pool.length < 3) continue;
      const cones: THREE.Mesh[] = [];
      for (let k = 0; k < 3; k++) {
        const m = this.pool.pop()!, a = (k / 3) * Math.PI * 2 + 0.5;
        m.position.set(q.c.x + Math.cos(a) * 1.5, 0.05, q.c.z + Math.sin(a) * 1.5); m.visible = true; cones.push(m);
      }
      this.crews.push({ c: q.c, left: 5, spark: 0, cones });
      G.popups.spawn(q.c.x, 2.4, q.c.z, bi('City Works at work', '시청 보수반 작업 중'), '#ffb347');
      this.queue.splice(i, 1);
    }
    for (let i = this.crews.length - 1; i >= 0; i--) {
      const w = this.crews[i];
      w.left -= dt; w.spark -= dt;
      if (w.spark <= 0) { w.spark = 0.55; G.vfx.emitSparks(w.c.x, 0.9, w.c.z, 5); if (Math.hypot(w.c.x - G.focusX, w.c.z - G.focusZ) < 40) G.audio.thump(); }
      if (w.left > 0) continue;
      this.fix(w.c);
      G.popups.spawn(w.c.x, 2.2, w.c.z, bi('Repaired!', '수리 완료!'), '#3dff8a');
      for (const m of w.cones) { m.visible = false; this.pool.push(m); }
      this.crews.splice(i, 1);
    }
  }
}
