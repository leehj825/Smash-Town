import * as THREE from 'three';
import type { Game } from './game';
import { rand01 } from './rng';

/** At night small moths and bugs circle the street lamps near you. */
const N = 60;
export class NightBugs {
  private pts: THREE.Points;
  private pos = new Float32Array(N * 3);
  private home: { x: number; z: number }[] = [];
  private ph = new Float32Array(N * 3);
  private t = 0; private scanT = 0;
  /** Bugs currently flying (for tests). */
  count = 0;
  constructor(private game: Game) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.pts = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xfff2b0, size: 0.09, transparent: true, opacity: 0.9, depthWrite: false, sizeAttenuation: true }));
    this.pts.frustumCulled = false; this.pts.visible = false;
    game.scene.add(this.pts);
    for (let i = 0; i < N * 3; i++) this.ph[i] = rand01() * 6.28;
  }

  update(dt: number): void {
    const G = this.game, hr = G.clock.hour;
    const night = (hr >= 19.5 || hr < 5) && G.weatherKind !== 'rain' && G.weatherKind !== 'storm' && G.weatherKind !== 'snow' && !G.inside;
    this.pts.visible = night;
    if (!night) { this.count = 0; return; }
    this.t += dt; this.scanT -= dt;
    if (this.scanT <= 0) {
      this.scanT = 4;
      const fx = G.focusX, fz = G.focusZ;
      this.home = G.props.lamps().filter((l) => Math.hypot(l.x - fx, l.z - fz) < 45).sort((a, b) => Math.hypot(a.x - fx, a.z - fz) - Math.hypot(b.x - fx, b.z - fz)).slice(0, 12);
    }
    const n = this.home.length ? N : 0; this.count = n;
    for (let i = 0; i < N; i++) {
      if (i >= n) { this.pos[i * 3 + 1] = -50; continue; }
      const h = this.home[i % this.home.length], k = i * 3;
      const a = this.t * (0.8 + (i % 5) * 0.25) + this.ph[k], r = 0.5 + 0.5 * Math.sin(this.t * 0.7 + this.ph[k + 1]) + (i % 3) * 0.2;
      this.pos[k] = h.x + Math.cos(a) * r; this.pos[k + 2] = h.z + Math.sin(a) * r;
      this.pos[k + 1] = 4.6 + Math.sin(this.t * 2.1 + this.ph[k + 2]) * 0.6;
    }
    (this.pts.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
  }
}
