import * as THREE from 'three';
import type { Game } from './game';

/**
 * In the evening and at night some windows of the buildings near you show a person: a warm lit pane with a dark figure (standing, at a table, two together)
 * that comes and goes. The panes sit just in front of the wall at the floors of the building.
 */
const PER_KIND = 16, KINDS = 3, RADIUS = 48;

function tile(kind: number): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = 64; c.height = 80;
  const g = c.getContext('2d')!;
  g.fillStyle = '#3a2f26'; g.fillRect(0, 0, 64, 80);
  const gr = g.createLinearGradient(0, 0, 0, 80); gr.addColorStop(0, '#ffd88a'); gr.addColorStop(1, '#ffb45a');
  g.fillStyle = gr; g.fillRect(4, 4, 56, 72);
  g.fillStyle = '#2a1f1a';
  const person = (x: number, h: number, sit: boolean) => {
    const base = sit ? 76 : 76, top = base - h;
    g.beginPath(); g.arc(x, top + 7, 7, 0, Math.PI * 2); g.fill();                 // head
    g.fillRect(x - 9, top + 14, 18, h - 14);                                        // body
  };
  if (kind === 0) person(32, 50, false);
  else if (kind === 1) { person(24, 34, true); g.fillRect(4, 60, 56, 5); }        // at a table
  else { person(20, 46, false); person(44, 40, false); }
  g.fillStyle = '#3a2f26'; g.fillRect(30, 4, 4, 72); g.fillRect(4, 38, 56, 3);    // frame
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export class WindowFolk {
  private meshes: THREE.InstancedMesh[] = [];
  private panes: { kind: number; x: number; y: number; z: number; rot: number; seed: number }[] = [];
  private lastX = 1e9; private lastZ = 1e9; private t = 0;

  constructor(private game: Game) {
    const geo = new THREE.PlaneGeometry(1.1, 1.4);
    for (let k = 0; k < KINDS; k++) {
      const m = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ map: tile(k), toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), PER_KIND);
      m.frustumCulled = false; m.visible = false; m.count = 0;
      game.scene.add(m); this.meshes.push(m);
    }
  }

  private rebuild(): void {
    const G = this.game;
    const fx = G.focusX, fz = G.focusZ;
    this.lastX = fx; this.lastZ = fz;
    const found: WindowFolk['panes'] = [];
    for (const b of G.world.boxes) {
      const h = b.h ?? 0;
      if (h < 7) continue;
      const w = b.maxX - b.minX, d = b.maxZ - b.minZ;
      if (w < 5 || d < 5 || w > 60 || d > 60) continue;
      const cx = (b.minX + b.maxX) / 2, cz = (b.minZ + b.maxZ) / 2;
      if (Math.hypot(cx - fx, cz - fz) > RADIUS) continue;
      const hs = Math.abs(Math.sin(cx * 12.9898 + cz * 78.233)) * 43758.5453 % 1;
      for (let f = 0; f < 4; f++) for (let k = 0; k < 4; k++) {
        const seed = (hs * 7 + f * 0.37 + k * 0.211) % 1;
        const along = (k - 1.5) * 0.22;
        const floor = 1 + Math.floor(seed * 40) % Math.max(1, Math.min(4, Math.floor((h - 4) / 3.5)));
        const y = floor * 3.5 + 1.7;
        const kind = Math.floor(seed * 30) % KINDS;
        // the four faces: +z, -z, +x, -x (the pane sits 0.06 in front of the wall)
        if (f === 0) found.push({ kind, x: cx + along * w, y, z: b.maxZ + 0.06, rot: 0, seed });
        else if (f === 1) found.push({ kind, x: cx + along * w, y, z: b.minZ - 0.06, rot: Math.PI, seed });
        else if (f === 2) found.push({ kind, x: b.maxX + 0.06, y, z: cz + along * d, rot: Math.PI / 2, seed });
        else found.push({ kind, x: b.minX - 0.06, y, z: cz + along * d, rot: -Math.PI / 2, seed });
      }
    }
    found.sort((a, b) => Math.hypot(a.x - fx, a.z - fz) - Math.hypot(b.x - fx, b.z - fz));
    this.panes = found.slice(0, PER_KIND * KINDS * 3);
  }

  update(dt: number): void {
    const G = this.game, hr = G.clock.hour;
    const dark = hr >= 18 || hr < 5.5;
    const on = dark && !G.inside;
    for (const m of this.meshes) m.visible = on;
    if (!on) return;
    this.t -= dt;
    if (this.t > 0 && Math.hypot(G.focusX - this.lastX, G.focusZ - this.lastZ) < 14) return;
    this.t = 3;
    if (Math.hypot(G.focusX - this.lastX, G.focusZ - this.lastZ) >= 14 || !this.panes.length) this.rebuild();
    const d = new THREE.Object3D();
    const counts = [0, 0, 0];
    // a window is lit (with someone in it) for part of the evening, by its own rhythm
    const slot = Math.floor(((hr + 24) % 24) * 2);
    for (const p of this.panes) {
      if (counts[p.kind] >= PER_KIND) continue;
      if ((Math.sin(p.seed * 91.7 + slot * 1.7) + 1) / 2 < 0.45) continue;
      d.position.set(p.x, p.y, p.z); d.rotation.set(0, p.rot, 0); d.scale.setScalar(1); d.updateMatrix();
      this.meshes[p.kind].setMatrixAt(counts[p.kind]++, d.matrix);
    }
    this.meshes.forEach((m, k) => { m.count = counts[k]; m.instanceMatrix.needsUpdate = true; });
  }
}
