import * as THREE from 'three';
import { rand01 } from './rng';

/** Glowing light pillar + ground ring used for gigs, checkpoints and garages. */
export class Beacon {
  readonly group = new THREE.Group();
  private ring: THREE.Mesh;
  private pillar: THREE.Mesh;
  private t = rand01() * 6;
  private base = 0.2;

  constructor(color: number, radius = 5) {
    this.pillar = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.2, radius * 0.2, 30, 14, 1, true),
      new THREE.MeshBasicMaterial({
        color, transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false,
      }),
    );
    this.pillar.position.y = 15;
    // a marker is for finding the place: up close the pillar fades away instead of covering the door
    this.pillar.onBeforeRender = (_r, _s, camera) => {
      const e = this.pillar.matrixWorld.elements, d = Math.hypot(camera.position.x - e[12], camera.position.z - e[14]);
      (this.pillar.material as THREE.MeshBasicMaterial).opacity = this.base * Math.max(0.2, Math.min(1, (d - 6) / 16));
    };
    this.ring = new THREE.Mesh(
      new THREE.TorusGeometry(radius, 0.13, 6, 28).rotateX(Math.PI / 2),
      new THREE.MeshBasicMaterial({ color, fog: false }),
    );
    this.ring.position.y = 0.25;
    this.group.add(this.pillar, this.ring);
    this.group.userData.beacon = true;
  }

  setPosition(x: number, z: number): void {
    this.group.position.set(x, 0, z);
  }

  /** A paler pillar, for a marker the player stands right next to. */
  faint(opacity: number): void { this.base = opacity; }

  set visible(v: boolean) { this.group.visible = v; }

  update(dt: number): void {
    this.t += dt;
    this.ring.scale.setScalar(1 + Math.sin(this.t * 3) * 0.05);
    this.pillar.rotation.y += dt * 0.8;
  }
}
