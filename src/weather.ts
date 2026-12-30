import * as THREE from 'three';
import { MeshBuilder, paletteMaterial } from './geo';
import type { AudioEngine } from './audio';
import { CarController } from './carController';
import type { Environment } from './environment';
import { rand01 } from './rng';

/** A soft round dot, so snow falls as flakes and not as little squares. */
function roundDot(): THREE.Texture {
  const c = document.createElement('canvas'); c.width = c.height = 32;
  const g = c.getContext('2d')!, grad = g.createRadialGradient(16, 16, 2, 16, 16, 15);
  grad.addColorStop(0, 'rgba(255,255,255,1)'); grad.addColorStop(0.6, 'rgba(255,255,255,0.8)'); grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad; g.fillRect(0, 0, 32, 32);
  return new THREE.CanvasTexture(c);
}

export type WeatherKind = 'clear' | 'rain' | 'fog' | 'storm' | 'snow';
export const WEATHERS: WeatherKind[] = ['clear', 'rain', 'fog', 'storm', 'snow'];

export interface Look { dim: number; fog: number; grey: number; rain: number; grip: number; snow: number }
const LOOKS: Record<WeatherKind, Look> = {
  clear: { dim: 0, fog: 0, grey: 0, rain: 0, grip: 1, snow: 0 },
  rain: { dim: 0.5, fog: 0.6, grey: 0.8, rain: 1, grip: 0.86, snow: 0 },
  fog: { dim: 0.25, fog: 2.0, grey: 0.7, rain: 0, grip: 0.95, snow: 0 },
  storm: { dim: 0.8, fog: 1.2, grey: 1, rain: 1.6, grip: 0.76, snow: 0 },
  snow: { dim: 0.25, fog: 1.0, grey: 0.6, rain: 0, grip: 0.74, snow: 1 },
};

const N = 900;

/** Rain, fog and storms: streaks around the camera, dimmer greyer skies, thick fog, thunder, and slipperier roads. */
export class Weather {
  readonly group = new THREE.Group();
  /** Chosen in settings: 'auto' lets the weather change on its own every few minutes. */
  mode: 'auto' | WeatherKind = 'auto';
  kind: WeatherKind = 'clear';
  private cur: Look = { ...LOOKS.clear };
  private lines: THREE.LineSegments;
  private flakes: THREE.Points;
  private flakePos: Float32Array;
  private pos: Float32Array;
  private speeds: Float32Array;
  private timer = 90;
  private lightning = 6;
  private thunderIn = -1;
  private flash = 0;
  indoors = false;
  /** Set every frame by the regional weather (desert sandstorm, isles squall, airfield fog): overrides the sky while you are there. */
  regionLook: Look | null = null;
  regionKind: WeatherKind | null = null;
  /** How wet the ground is (rises in the rain, dries slowly): drives the puddles. */
  wet = 0;
  private puddles: THREE.Mesh | null = null;
  /** How deep the snow lies (rises while it snows, melts slowly): drives the white patches and the snowmen. */
  cover = 0;
  private patches: THREE.InstancedMesh | null = null;
  private snowmen: { mesh: THREE.InstancedMesh; spots: { x: number; z: number; r: number; dead?: number }[]; shown: number } | null = null;
  /** Snowballs flying off a smashed snowman. */
  private balls: { m: THREE.Mesh; vx: number; vy: number; vz: number; ttl: number }[] = [];
  /** Snowmen smashed so far (for tests). */
  smashedSnowmen = 0;

  constructor(private env: Environment, private audio: AudioEngine) {
    this.pos = new Float32Array(N * 6);
    this.speeds = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      const x = (rand01() - 0.5) * 80, y = rand01() * 30, z = (rand01() - 0.5) * 80;
      this.set(i, x, y, z);
      this.speeds[i] = 24 + rand01() * 12;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.lines = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0xc4d2ea, transparent: true, opacity: 0, fog: false, depthWrite: false }));
    this.lines.frustumCulled = false;
    this.lines.visible = false;
    this.group.add(this.lines);
    this.flakePos = new Float32Array(700 * 3);
    for (let i = 0; i < 700; i++) { this.flakePos[i * 3] = (rand01() - 0.5) * 70; this.flakePos[i * 3 + 1] = rand01() * 25; this.flakePos[i * 3 + 2] = (rand01() - 0.5) * 70; }
    const fg = new THREE.BufferGeometry();
    fg.setAttribute('position', new THREE.BufferAttribute(this.flakePos, 3));
    this.flakes = new THREE.Points(fg, new THREE.PointsMaterial({ color: 0xffffff, map: roundDot(), size: 0.2, transparent: true, opacity: 0.9, depthWrite: false, fog: false }));
    this.flakes.frustumCulled = false;
    this.flakes.visible = false;
    this.group.add(this.flakes);
  }

  private set(i: number, x: number, y: number, z: number): void {
    const o = i * 6;
    this.pos[o] = x; this.pos[o + 1] = y; this.pos[o + 2] = z;
    this.pos[o + 3] = x - 0.12; this.pos[o + 4] = y - 1.1; this.pos[o + 5] = z - 0.05;
  }

  /** Scatter shallow puddles along the roads; they show up when it rains and fade as the ground dries. */
  addPuddles(segments: { x: number; z: number; dx: number; dz: number; len: number; hw: number }[]): void {
    const geo = new THREE.CircleGeometry(1, 10);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshStandardMaterial({ color: 0x23324a, roughness: 0.05, metalness: 0.85, transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
    const list: { x: number; z: number; sx: number; sz: number }[] = [];
    for (const s of segments) {
      const n = Math.max(1, Math.round(s.len / 24));
      for (let k = 0; k < n; k++) {
        const along = (rand01() - 0.5) * s.len * 0.9, side = (rand01() - 0.5) * s.hw * 1.7;
        list.push({ x: s.x + s.dx * along - s.dz * side, z: s.z + s.dz * along + s.dx * side, sx: 0.7 + rand01() * 1.4, sz: 0.5 + rand01() * 0.9 });
      }
    }
    const mesh = new THREE.InstancedMesh(geo, mat, list.length);
    const d = new THREE.Object3D();
    list.forEach((p, i) => { d.position.set(p.x, 0.05, p.z); d.rotation.set(0, rand01() * 3, 0); d.scale.set(p.sx, 1, p.sz); d.updateMatrix(); mesh.setMatrixAt(i, d.matrix); });
    mesh.frustumCulled = false; mesh.visible = false;
    this.puddles = mesh;
    this.group.add(mesh);
  }

  /** White patches on the pavement of the lots and snowmen in the parks and the plaza: they grow while it snows and melt away after. */
  addSnow(lots: { x0: number; x1: number; z0: number; z1: number; district: string }[]): void {
    const pg = new THREE.CircleGeometry(1, 9); pg.rotateX(-Math.PI / 2);
    const patchMat = new THREE.MeshStandardMaterial({ color: 0xf4f8ff, roughness: 1, transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
    const patches: { x: number; z: number; s: number }[] = [];
    const spots: { x: number; z: number; r: number }[] = [];
    for (const l of lots) {
      if (l.district === 'water' || l.district === 'forest') continue;
      const w = l.x1 - l.x0, d = l.z1 - l.z0;
      for (let k = 0; k < 7; k++) patches.push({ x: l.x0 + 3 + rand01() * (w - 6), z: l.z0 + 3 + rand01() * (d - 6), s: 1.4 + rand01() * 2.4 });
      if ((l.district === 'park' || l.district === 'plaza' || l.district === 'suburb') && spots.length < 24) { for (let k = 0; k < 2; k++) spots.push({ x: l.x0 + 6 + rand01() * (w - 12), z: l.z0 + 6 + rand01() * (d - 12), r: rand01() * 6.28 }); }
    }
    this.patches = new THREE.InstancedMesh(pg, patchMat, patches.length);
    const d = new THREE.Object3D();
    patches.forEach((p, i) => { d.position.set(p.x, 0.17, p.z); d.rotation.set(0, rand01() * 3, 0); d.scale.set(p.s, 1, p.s * 0.8); d.updateMatrix(); this.patches!.setMatrixAt(i, d.matrix); });
    this.patches.frustumCulled = false; this.patches.visible = false;
    this.group.add(this.patches);
    // a snowman: three balls, a carrot nose and a dark hat (one merged model, one instanced mesh)
    const b = new MeshBuilder();
    const sph = (r: number, y: number) => { const g = new THREE.SphereGeometry(r, 8, 6); g.translate(0, y, 0); return g; };
    b.add(sph(0.55, 0.55), 0xf4f8ff); b.add(sph(0.4, 1.3), 0xf4f8ff); b.add(sph(0.28, 1.88), 0xf4f8ff);
    const nose = new THREE.ConeGeometry(0.06, 0.32, 5); nose.rotateX(Math.PI / 2); nose.translate(0, 1.9, 0.3); b.add(nose, 0xff8a2a);
    const hat = new THREE.CylinderGeometry(0.2, 0.2, 0.3, 8); hat.translate(0, 2.28, 0); b.add(hat, 0x23262f);
    const im = new THREE.InstancedMesh(b.build(), paletteMaterial(), Math.max(1, spots.length));
    im.frustumCulled = false; im.visible = false; im.count = spots.length;
    this.group.add(im);
    this.snowmen = { mesh: im, spots, shown: -1 };
    const bg = new THREE.SphereGeometry(0.25, 6, 5), bm = new THREE.MeshStandardMaterial({ color: 0xf4f8ff, roughness: 0.9 });
    for (let i = 0; i < 18; i++) { const m = new THREE.Mesh(bg, bm); m.visible = false; this.group.add(m); this.balls.push({ m, vx: 0, vy: 0, vz: 0, ttl: 0 }); }
  }

  /** Smash the snowmen within `r` of a point (a car, a kick, a bat): the balls fly along (vx, vz). Returns how many fell. */
  smashSnowmen(x: number, z: number, r: number, vx: number, vz: number): number {
    const sm = this.snowmen;
    if (!sm || this.cover < 0.3) return 0;
    let n = 0;
    for (const s of sm.spots) {
      if (s.dead || Math.hypot(s.x - x, s.z - z) > r) continue;
      s.dead = 1; n++; this.smashedSnowmen++;
      for (const [y, rad] of [[0.55, 1], [1.3, 0.75], [1.9, 0.55]] as const) {
        const b = this.balls.find((q) => q.ttl <= 0); if (!b) break;
        b.ttl = 2.4; b.m.visible = true; b.m.scale.setScalar(rad); b.m.position.set(s.x, y, s.z);
        b.vx = vx * 0.5 + (rand01() - 0.5) * 4; b.vz = vz * 0.5 + (rand01() - 0.5) * 4; b.vy = 3 + rand01() * 4;
      }
    }
    if (n) { sm.shown = -1; this.audio.smash(1.2, false); }
    return n;
  }

  private stepBalls(dt: number): void {
    for (const b of this.balls) {
      if (b.ttl <= 0) continue;
      b.ttl -= dt; b.vy -= 18 * dt;
      b.m.position.x += b.vx * dt; b.m.position.z += b.vz * dt; b.m.position.y += b.vy * dt;
      if (b.m.position.y < 0.2) { b.m.position.y = 0.2; b.vy = Math.abs(b.vy) * 0.35; b.vx *= 0.7; b.vz *= 0.7; }
      if (b.ttl <= 0) b.m.visible = false;
    }
  }

  private updateSnow(): void {
    const c = this.cover;
    if (this.patches) { this.patches.visible = c > 0.03; (this.patches.material as THREE.MeshStandardMaterial).opacity = Math.min(0.85, c * 0.95); }
    const sm = this.snowmen;
    if (!sm) return;
    const k = Math.max(0, Math.min(1, (c - 0.25) / 0.5));
    if (Math.abs(k - sm.shown) < 0.03 && !(k === 0 && sm.shown !== 0)) return;
    if (k === 0) for (const s of sm.spots) s.dead = 0;
    sm.shown = k;
    const d = new THREE.Object3D();
    sm.mesh.visible = k > 0.02;
    sm.spots.forEach((s, i) => { d.position.set(s.x, 0.14, s.z); d.rotation.set(0, s.r, 0); d.scale.setScalar(s.dead ? 0.001 : Math.max(0.001, k)); d.updateMatrix(); sm.mesh.setMatrixAt(i, d.matrix); });
    sm.mesh.instanceMatrix.needsUpdate = true;
  }

  setMode(m: 'auto' | WeatherKind): void {
    this.mode = m;
    if (m !== 'auto') this.kind = m;
    else this.timer = 20;
  }

  /** Slipperiness for the car physics right now (1 = dry). */
  get grip(): number { return this.cur.grip; }
  get rainAmount(): number { return this.cur.rain; }

  update(dt: number, camera: THREE.Camera): void {
    if (this.mode === 'auto') {
      this.timer -= dt;
      if (this.timer <= 0) {
        this.timer = 150 + rand01() * 150;
        const r = rand01();
        this.kind = r < 0.45 ? 'clear' : r < 0.68 ? 'rain' : r < 0.78 ? 'fog' : r < 0.88 ? 'storm' : 'snow';
      }
    }
    const t = this.regionLook ?? LOOKS[this.kind];
    const k = 1 - Math.exp(-dt * 0.7);
    const c = this.cur;
    c.dim += (t.dim - c.dim) * k; c.fog += (t.fog - c.fog) * k; c.grey += (t.grey - c.grey) * k;
    c.rain += (t.rain - c.rain) * k; c.grip += (t.grip - c.grip) * k; c.snow += (t.snow - c.snow) * k;

    // lightning and thunder in storms
    this.flash *= Math.exp(-dt * 7);
    if (this.kind === 'storm') {
      this.lightning -= dt;
      if (this.lightning <= 0) { this.lightning = 5 + rand01() * 8; this.flash = 1; this.thunderIn = 0.4 + rand01() * 1.4; }
    }
    if (this.thunderIn >= 0) { this.thunderIn -= dt; if (this.thunderIn < 0) this.audio.thunder(); }

    this.cover = Math.max(0, Math.min(1, this.cover + (c.snow > 0.3 ? dt * 0.02 * c.snow : -dt * 0.004)));
    this.updateSnow();
    this.stepBalls(dt);
    this.wet = Math.max(0, Math.min(1, this.wet + (c.rain > 0.3 ? dt * 0.05 * c.rain : -dt * 0.012)));
    if (this.puddles) {
      this.puddles.visible = this.wet > 0.03;
      (this.puddles.material as THREE.MeshStandardMaterial).opacity = Math.min(0.8, this.wet * 0.9);
    }
    this.env.setWeather(c.dim, c.fog, c.grey, this.flash);
    CarController.gripMul = c.grip;
    this.audio.setRain(this.indoors ? 0 : Math.min(1, c.rain));

    const snowing = c.snow > 0.03 && !this.indoors;
    this.flakes.visible = snowing;
    if (snowing) {
      (this.flakes.material as THREE.PointsMaterial).opacity = Math.min(0.9, c.snow);
      const cx = camera.position.x, cy = camera.position.y, cz = camera.position.z;
      const t = performance.now() / 1000;
      for (let i = 0; i < 700; i++) {
        const o = i * 3;
        let y = this.flakePos[o + 1] - (1.6 + (i % 5) * 0.35) * dt;
        let x = this.flakePos[o] + Math.sin(t * 0.8 + i) * 0.4 * dt, z = this.flakePos[o + 2] + Math.cos(t * 0.6 + i * 1.7) * 0.4 * dt;
        if (y < cy - 5 || Math.abs(x - cx) > 36 || Math.abs(z - cz) > 36) { x = cx + (rand01() - 0.5) * 70; z = cz + (rand01() - 0.5) * 70; y = cy + 4 + rand01() * 20; }
        this.flakePos[o] = x; this.flakePos[o + 1] = y; this.flakePos[o + 2] = z;
      }
      (this.flakes.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    }
    const show = c.rain > 0.03 && !this.indoors;
    this.lines.visible = show;
    if (!show) return;
    (this.lines.material as THREE.LineBasicMaterial).opacity = Math.min(0.5, 0.18 + c.rain * 0.18);
    const cx = camera.position.x, cy = camera.position.y, cz = camera.position.z;
    const sp = 0.7 + c.rain * 0.3;
    for (let i = 0; i < N; i++) {
      const o = i * 6;
      let y = this.pos[o + 1] - this.speeds[i] * sp * dt;
      let x = this.pos[o], z = this.pos[o + 2];
      // keep the cloud of streaks wrapped around the camera
      if (y < cy - 4 || Math.abs(x - cx) > 42 || Math.abs(z - cz) > 42) {
        x = cx + (rand01() - 0.5) * 80; z = cz + (rand01() - 0.5) * 80; y = cy + 6 + rand01() * 24;
      }
      this.set(i, x, y, z);
    }
    (this.lines.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
  }
}
