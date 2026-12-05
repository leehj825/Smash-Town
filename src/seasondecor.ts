import * as THREE from 'three';
import type { Game } from './game';

/**
 * The calendar's season on the street (the trees' colours are in props.setSeason): in winter coloured string lights glow round the street lamps,
 * in autumn fallen leaves lie on the pavement around them. Rebuilt around the player every few seconds.
 */
export type Season = 'normal' | 'autumn' | 'winter';
const BULBS = 8, MAXL = 24, LEAVES = 14;

export class SeasonDecor {
  season: Season = 'normal';
  private bulbs: THREE.InstancedMesh;
  private leaves: THREE.InstancedMesh;
  private t = 0; private lastX = 1e9; private lastZ = 1e9;
  /** How many bulbs / leaves are placed right now (for tests). */
  bulbCount = 0; leafCount = 0;

  constructor(private game: Game) {
    this.bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.09, 6, 4), new THREE.MeshBasicMaterial({ toneMapped: false }), MAXL * BULBS);
    this.leaves = new THREE.InstancedMesh(new THREE.CircleGeometry(0.16, 5), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, color: 0xffffff }), MAXL * LEAVES);
    const cols = [0xff4a4a, 0xffd23a, 0x4aff7a, 0x4ab8ff, 0xff7ae0];
    const lc = [0xd2691e, 0xb5461b, 0xe0a030, 0x9c3d1a];
    for (let i = 0; i < MAXL * BULBS; i++) this.bulbs.setColorAt(i, new THREE.Color(cols[i % cols.length]));
    for (let i = 0; i < MAXL * LEAVES; i++) this.leaves.setColorAt(i, new THREE.Color(lc[i % lc.length]));
    for (const m of [this.bulbs, this.leaves]) { m.frustumCulled = false; m.count = 0; m.visible = false; game.scene.add(m); }
  }

  set(s: Season): void { this.season = s; this.lastX = 1e9; this.t = 0; }

  update(dt: number): void {
    const G = this.game;
    const winter = this.season === 'winter', autumn = this.season === 'autumn';
    this.bulbs.visible = winter && !G.inside; this.leaves.visible = autumn && !G.inside;
    if ((!winter && !autumn) || G.inside) { this.bulbCount = this.leafCount = 0; return; }
    this.t -= dt;
    if (this.t > 0 && Math.hypot(G.focusX - this.lastX, G.focusZ - this.lastZ) < 12) return;
    this.t = 4; this.lastX = G.focusX; this.lastZ = G.focusZ;
    const lamps = G.props.lamps().filter((l) => Math.hypot(l.x - G.focusX, l.z - G.focusZ) < 70)
      .sort((a, b) => Math.hypot(a.x - G.focusX, a.z - G.focusZ) - Math.hypot(b.x - G.focusX, b.z - G.focusZ)).slice(0, MAXL);
    const d = new THREE.Object3D(); d.rotation.set(0, 0, 0);
    let nb = 0, nl = 0;
    lamps.forEach((l, li) => {
      if (winter) for (let k = 0; k < BULBS; k++) {
        const a = k / BULBS * 6.283; d.position.set(l.x + Math.cos(a) * 0.42, 4.1 + (k % 2) * 0.35, l.z + Math.sin(a) * 0.42); d.scale.setScalar(1); d.updateMatrix(); this.bulbs.setMatrixAt(nb++, d.matrix);
      } else for (let k = 0; k < LEAVES; k++) {
        const h = Math.sin((li * 31 + k) * 12.9898) * 43758.5453, a = (h % 1) * 6.283, r = 0.8 + Math.abs((h * 7) % 1) * 3.2;
        d.position.set(l.x + Math.cos(a) * r, 0.16, l.z + Math.sin(a) * r); d.rotation.set(-Math.PI / 2, 0, a * 3); d.scale.set(1, 1, 1); d.updateMatrix(); this.leaves.setMatrixAt(nl++, d.matrix);
      }
    });
    this.bulbs.count = nb; this.leaves.count = nl; this.bulbCount = nb; this.leafCount = nl;
    this.bulbs.instanceMatrix.needsUpdate = true; this.leaves.instanceMatrix.needsUpdate = true;
  }
}
