import * as THREE from 'three';
import { decodeCmf, type CmfModel } from './cmf';
import { BONES, PARENT } from './characters';

/**
 * The hero's own model: a skinned, textured mesh (public/models/smashtown_player.cmf, made in model_check) that stands in for the box figure
 * on the player's slot. It has the same 15 body joints as the box rig (plus finger bones that stay still), so the game's poses drive it
 * unchanged: the joints' rest offsets come from the model, and each frame the pose's rotations are written onto its bones.
 * Until the file has loaded (or if it fails to) the box figure is used.
 */
export class HeroModel {
  /** Holds the skeleton and the mesh; its matrix is the character's base transform. */
  readonly root = new THREE.Group();
  ready = false;
  /** Rest offset of each of the 15 body joints from its parent (metres), and the hips' height: what the renderer's FK uses for the hero. */
  rest: [number, number, number][] = [];
  hipsY = 0.9;
  private bones: THREE.Bone[] = [];
  private mesh: THREE.SkinnedMesh | null = null;
  /** How closed each hand is (0 open and relaxed, 1 a tight fist): the target the renderer sets, and the value eased toward it. */
  want = { L: 0.3, R: 0.3 };
  private curl = { L: 0.3, R: 0.3 };
  private last = 0;
  /** The finger bones by side and finger: three joints each, from the knuckle out. */
  private fingerBones: Record<'L' | 'R', Record<string, THREE.Bone[]>> = { L: {}, R: {} };
  private material: THREE.MeshStandardMaterial | null = null;

  constructor() {
    this.root.matrixAutoUpdate = false;
    this.root.visible = false;
  }

  /** Fetch and build the model. Resolves true when it is ready. */
  async load(url: string): Promise<boolean> {
    try {
      const res = await fetch(url);
      if (!res.ok) return false;
      this.build(decodeCmf(await res.arrayBuffer()));
      return true;
    } catch {
      return false;
    }
  }

  build(m: CmfModel): void {
    // the bones: parents before children, each at its rest offset from its parent
    const byName = new Map<string, THREE.Bone>();
    const joint = (b: string): THREE.Vector3 => new THREE.Vector3(...m.joints[b]);
    for (const name of m.bones) {
      const bone = new THREE.Bone();
      bone.name = name;
      const parent = m.parents[name];
      bone.position.copy(joint(name)).sub(parent ? joint(parent) : new THREE.Vector3());
      if (parent) byName.get(parent)!.add(bone);
      byName.set(name, bone);
      this.bones.push(bone);
    }
    for (const side of ['L', 'R'] as const) for (const f of ['thumb', 'index', 'middle', 'ring', 'pinky']) {
      const chain = [1, 2, 3].map((k) => byName.get(`${f}${side}${k}`)).filter((b): b is THREE.Bone => !!b);
      if (chain.length === 3) this.fingerBones[side][f] = chain;
    }
    this.root.add(this.bones[0]);
    this.rest = BONES.map((b) => {
      const p = PARENT[b];
      const v = joint(b).sub(p ? joint(p) : new THREE.Vector3());
      return [v.x, v.y, v.z];
    });
    this.hipsY = m.joints.hips[1];

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(m.position, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(m.normal, 3));
    if (m.uv.length) geo.setAttribute('uv', new THREE.BufferAttribute(m.uv, 2));
    geo.setAttribute('skinIndex', new THREE.BufferAttribute(Uint16Array.from(m.skinIndex), 4));
    geo.setAttribute('skinWeight', new THREE.BufferAttribute(m.skinWeight, 4));
    geo.setIndex(new THREE.BufferAttribute(m.index, 1));

    const mat = new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0 });
    const tex = (t?: { mime: string; bytes: Uint8Array }): THREE.Texture | null => {
      if (!t) return null;
      const url = URL.createObjectURL(new Blob([t.bytes as BlobPart], { type: t.mime }));
      const loaded = new THREE.TextureLoader().load(url, () => URL.revokeObjectURL(url));
      loaded.flipY = false; // glTF uvs (v = 0 at the top of the image)
      loaded.colorSpace = THREE.SRGBColorSpace;
      return loaded;
    };
    mat.map = tex(m.textures.base);
    this.material = mat;

    const mesh = new THREE.SkinnedMesh(geo, mat);
    mesh.frustumCulled = false;
    mesh.castShadow = true;
    this.root.add(mesh);
    this.root.updateMatrixWorld(true);                     // the rest pose
    mesh.bind(new THREE.Skeleton(this.bones));
    this.mesh = mesh;
    this.ready = true;
  }

  /** Put the model where the renderer's base transform is, with this frame's pose (15 quaternions in BONES order; hips offset in y and z). */
  pose(base: THREE.Matrix4, pose: Float32Array, hipsOffY: number, hipsOffZ: number): void {
    this.root.visible = true;
    this.fingers();
    this.root.matrix.copy(base);
    this.root.matrixWorldNeedsUpdate = true;
    for (let i = 0; i < BONES.length; i++) {
      const b = this.bones[i];
      b.quaternion.fromArray(pose, i * 4);
      const r = this.rest[i];
      if (i === 0) b.position.set(r[0], r[1] + hipsOffY, r[2] + hipsOffZ); // (the others stay at their rest offsets)
    }
  }

  /** Ease the hands toward the wanted grip and curl the finger bones. The fingers hang down the hand; they close toward the palm, which faces the body. */
  private fingers(): void {
    const now = performance.now();
    const k = this.last ? Math.min(1, (now - this.last) / 1000 * 14) : 1;   // about a tenth of a second to close
    this.last = now;
    const axis = new THREE.Vector3(0, 0, 1);
    for (const side of ['L', 'R'] as const) {
      this.curl[side] += (this.want[side] - this.curl[side]) * k;
      const sign = side === 'L' ? -1 : 1;   // the left palm faces -x, the right palm +x
      for (const [name, chain] of Object.entries(this.fingerBones[side])) {
        const thumb = name === 'thumb';
        const angles = thumb ? [0.35, 0.5, 0.4] : name === 'pinky' ? [1.15, 1.25, 0.85] : [1.1, 1.3, 0.9];
        chain.forEach((bone, i) => bone.quaternion.setFromAxisAngle(axis, sign * angles[i] * this.curl[side]));
      }
    }
  }

  hide(): void { this.root.visible = false; }

  /** A white flash when the hero is hit (0 to 1), and a tint for a changed outfit (null: the model's own colours). */
  look(flash: number, tint: number | null): void {
    const mat = this.material;
    if (!mat) return;
    mat.emissive.setRGB(flash, flash, flash);
    mat.color.setHex(tint ?? 0xffffff);
  }

  get triangles(): number { return this.mesh ? this.mesh.geometry.index!.count / 3 : 0; }
}
