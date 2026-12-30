import * as THREE from 'three';
import { MeshoptSimplifier } from 'meshoptimizer';
import { decodeCmf, type CmfModel } from './cmf';
import { BONES, PARENT } from './characters';

/**
 * The people's own models: skinned, textured meshes (public/models/*.cmf, made in model_check from the game's .glb files) that stand in for the
 * box figure on the slots that have one: the hero, the named people, the gang members and the nearer pedestrians. Every model has the same 15
 * body joints as the box rig (plus finger bones), so the game's poses drive all of them unchanged; each model has its own rest offsets.
 * Until a file has loaded (or if it fails to) the box figure is used.
 */

/** Model key -> file name (without .cmf) in public/models. */
/** The custom textured people (public/models; the box figures in characters.ts stand in for far people and until a model has loaded). */
export const MODEL_FILES: Record<string, string> = {
  player: 'smashtown_player', mr_park: 'mr_park', donna: 'donna', bonnie: 'bonnie', kane: 'kane', mayor_bigsby: 'mayor_bigsby',
  wealthy_bodyguard: 'wealthy_bodyguard', street_brawler: 'street_brawler', civic: 'civic', ped_female: 'street_pedestrian_female', ped_male: 'street_pedestrian_male',
  gang0: 'gang0', gang1: 'gang1', gang2: 'gang2', gang3: 'gang3', gang4: 'gang4',
  // the second set: the town's people (each NPC has their own), the police, and the rest of the crowd
  police_officer: 'police_officer', dave: 'dave', rosa: 'rosa', old_pete: 'old_pete', jay: 'jay', captain_lou: 'captain_lou', grandma_may: 'grandma_may', kai: 'kai',
  leo: 'leo', ranger_ted: 'ranger_ted', hale: 'hale', mechanic: 'mechanic', student_girl: 'student_girl', taxi_passenger: 'taxi_passenger',
  // (the paramedic and the firefighter are not in the street yet)
  paramedic: 'paramedic', firefighter: 'firefighter',
};

const tmpColor = new THREE.Color();

/** One loaded model, shared by every character that uses it. */
export class AvatarData {
  readonly geometry = new THREE.BufferGeometry();
  /** The same vertices with a shorter index buffer (about a third of the triangles): the model of a person who is some way off. Null if it could not be made. */
  readonly lod: THREE.BufferGeometry | null;
  readonly rest: [number, number, number][];
  readonly hipsY: number;
  baseTexture: THREE.Texture | null = null;
  private image: ImageBitmap | null = null;
  private mask: Uint8Array | null | undefined;
  private tinted = new Map<number, THREE.Texture>();

  constructor(readonly key: string, readonly cmf: CmfModel) {
    const m = cmf;
    this.geometry.setAttribute('position', new THREE.BufferAttribute(m.position, 3));
    this.geometry.setAttribute('normal', new THREE.BufferAttribute(m.normal, 3));
    if (m.uv.length) this.geometry.setAttribute('uv', new THREE.BufferAttribute(m.uv, 2));
    this.geometry.setAttribute('skinIndex', new THREE.BufferAttribute(Uint16Array.from(m.skinIndex), 4));
    this.geometry.setAttribute('skinWeight', new THREE.BufferAttribute(m.skinWeight, 4));
    this.geometry.setIndex(new THREE.BufferAttribute(m.index, 1));
    const joint = (b: string): THREE.Vector3 => new THREE.Vector3(...m.joints[b]);
    this.rest = BONES.map((b) => {
      const p = PARENT[b];
      const v = joint(b).sub(p ? joint(p) : new THREE.Vector3());
      return [v.x, v.y, v.z];
    });
    this.hipsY = m.joints.hips[1];
    this.lod = AvatarData.reduce(this.geometry, m);
  }

  /** meshoptimizer keeps the vertices it does not remove as they are, so the reduced mesh shares the full one's attributes (uvs, bones, weights): only the index differs. */
  private static reduce(full: THREE.BufferGeometry, m: CmfModel): THREE.BufferGeometry | null {
    try {
      if (!MeshoptSimplifier.supported) return null;
      const nv = m.position.length / 3;
      const attr = new Float32Array(nv * 6);
      for (let i = 0; i < nv; i++) {
        if (m.uv.length) { attr[i * 6] = m.uv[i * 2]; attr[i * 6 + 1] = m.uv[i * 2 + 1]; }
        for (let k = 0; k < 4; k++) attr[i * 6 + 2 + k] = m.skinWeight[i * 4 + k] * 0.5;
      }
      const idx = Uint32Array.from(m.index as ArrayLike<number>);
      const want = Math.max(300, Math.floor(idx.length / 3 * 0.32) * 3);
      const [out] = MeshoptSimplifier.simplifyWithAttributes(idx, m.position, 3, attr, 6, [2, 2, 1, 1, 1, 1], null, want, 0.05, []);
      if (!out.length || out.length >= idx.length) return null;
      const g = new THREE.BufferGeometry();
      for (const name of ['position', 'normal', 'uv', 'skinIndex', 'skinWeight']) { const a = full.getAttribute(name); if (a) g.setAttribute(name, a); }
      g.setIndex(new THREE.BufferAttribute(nv < 65536 ? Uint16Array.from(out) : out, 1));
      return g;
    } catch { return null; }
  }

  get triangles(): number { return this.geometry.index!.count / 3; }

  /** Decode the base-colour image (async); the base texture is ready when this resolves. */
  async loadTexture(): Promise<void> {
    const t = this.cmf.textures.base;
    if (!t) return;
    this.image = await createImageBitmap(new Blob([t.bytes as BlobPart], { type: t.mime }));
    this.baseTexture = this.textureOf(this.image);
  }

  private textureOf(src: ImageBitmap | HTMLCanvasElement): THREE.Texture {
    const tex = new THREE.Texture(src as unknown as TexImageSource);
    tex.flipY = false;                           // glTF uvs (v = 0 at the top of the image)
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }

  /**
   * Which texels belong to the shirt: those of the triangles that hang from the torso, shoulders and elbows, and are light and without colour
   * (a white shirt: skin, trousers and shoes are left out). Null if the model has no such texels.
   */
  private shirtMask(w: number, h: number): Uint8Array | null {
    if (this.mask !== undefined) return this.mask;
    const m = this.cmf;
    const upper = new Set(['hips', 'torso', 'shL', 'shR', 'elL', 'elR'].map((b) => m.bones.indexOf(b)));
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d')!;
    g.fillStyle = '#fff'; g.strokeStyle = '#fff'; g.lineWidth = 1.5;
    const dominant = (v: number): number => {
      let best = 0, bw = -1;
      for (let k = 0; k < 4; k++) if (m.skinWeight[v * 4 + k] > bw) { bw = m.skinWeight[v * 4 + k]; best = m.skinIndex[v * 4 + k]; }
      return best;
    };
    for (let t = 0; t < m.nt; t++) {
      const a = m.index[t * 3], b = m.index[t * 3 + 1], d = m.index[t * 3 + 2];
      if (!upper.has(dominant(a)) || !upper.has(dominant(b)) || !upper.has(dominant(d))) continue;
      g.beginPath();
      g.moveTo(m.uv[a * 2] * w, m.uv[a * 2 + 1] * h); g.lineTo(m.uv[b * 2] * w, m.uv[b * 2 + 1] * h); g.lineTo(m.uv[d * 2] * w, m.uv[d * 2 + 1] * h);
      g.closePath(); g.fill(); g.stroke();
    }
    const px = g.getImageData(0, 0, w, h).data;
    const out = new Uint8Array(w * h);
    let n = 0;
    for (let i = 0; i < w * h; i++) if (px[i * 4] > 128) { out[i] = 1; n++; }
    this.mask = n > 0 ? out : null;
    return this.mask;
  }

  /** The base texture with the shirt recoloured (multiplied by the colour, so white becomes the colour and the shading stays). Cached. */
  shirtTexture(color: number): THREE.Texture | null {
    if (!this.image) return this.baseTexture;
    const hit = this.tinted.get(color);
    if (hit) return hit;
    const w = this.image.width, h = this.image.height;
    const mask = this.shirtMask(w, h);
    if (!mask) return this.baseTexture;
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d')!;
    g.drawImage(this.image, 0, 0);
    const img = g.getImageData(0, 0, w, h), d = img.data;
    tmpColor.setHex(color);
    const tr = tmpColor.r * 255, tg = tmpColor.g * 255, tb = tmpColor.b * 255;
    for (let i = 0; i < w * h; i++) {
      if (!mask[i]) continue;
      const r = d[i * 4], gg = d[i * 4 + 1], b = d[i * 4 + 2];
      const hi = Math.max(r, gg, b), lo = Math.min(r, gg, b);
      if (hi < 120 || hi - lo > 60) continue;                // only light, colourless texels: the shirt (not skin, not shadow)
      d[i * 4] = (r * tr) / 255; d[i * 4 + 1] = (gg * tg) / 255; d[i * 4 + 2] = (b * tb) / 255;
    }
    g.putImageData(img, 0, 0);
    const tex = this.textureOf(c);
    this.tinted.set(color, tex);
    return tex;
  }
}

/** All the models, loaded in the background. */
export class AvatarLibrary {
  readonly data = new Map<string, AvatarData>();

  /** Fetch every model; each becomes available as it arrives. `onReady` is called after each one. */
  async loadAll(baseUrl: string, onReady: () => void): Promise<void> {
    // the ones you see first come first: the hero, the police and the crowd, then the named people, then the rest (a phone does not have to wait for all of them)
    const first = ['player', 'police_officer', 'ped_female', 'ped_male', 'civic', 'gang0', 'gang1', 'gang2', 'gang3', 'gang4'];
    const entries = Object.entries(MODEL_FILES);
    const early = entries.filter(([k]) => first.includes(k)), late = entries.filter(([k]) => !first.includes(k));
    await MeshoptSimplifier.ready.catch(() => undefined);
    await this.fetchSome(early, baseUrl, onReady);
    await this.fetchSome(late, baseUrl, onReady);
  }

  private async fetchSome(list: [string, string][], baseUrl: string, onReady: () => void): Promise<void> {
    await Promise.all(list.map(async ([key, file]) => {
      try {
        const res = await fetch(`${baseUrl}${file}.cmf`);
        if (!res.ok) return;                      // (a model that is not there yet: its people keep their box figure)
        const d = new AvatarData(key, decodeCmf(await res.arrayBuffer()));
        await d.loadTexture();
        this.data.set(key, d);
        onReady();
      } catch { /* the box figure stays */ }
    }));
  }

  get(key: string | undefined): AvatarData | null { return key ? this.data.get(key) ?? null : null; }
}

/** One character wearing a model: its own skeleton and material over the shared geometry. */
export class Avatar {
  /** Holds the skeleton and the mesh; its matrix is the character's base transform. */
  readonly root = new THREE.Group();
  readonly ready = true;
  /** How closed each hand is (0 open and relaxed, 1 a tight fist): the target the renderer sets, and the value eased toward it. */
  want = { L: 0.3, R: 0.3 };
  curl = { L: 0.3, R: 0.3 };
  private last = 0;
  readonly bones: THREE.Bone[] = [];
  private fingerBones: Record<'L' | 'R', THREE.Bone[][]> = { L: [], R: [] };
  private fingerAngles: Record<'L' | 'R', number[][]> = { L: [], R: [] };
  private material = new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0 });
  private mesh: THREE.SkinnedMesh | null = null;
  private shirt: number | null = null;
  private multiply: number | null = null;
  private flash = 0;
  private lift = 0;
  private glow(): void { const f = this.flash, l = this.lift; this.material.emissive.setRGB(f + l * 0.8, f + l * 0.9, f + l * 1.15); }
  /** A little light of their own, so the one you play does not turn into a black shape at night. */
  brighten(l: number): void { if (Math.abs(l - this.lift) > 0.002) { this.lift = l; this.glow(); } }

  constructor(readonly data: AvatarData) {
    this.root.matrixAutoUpdate = false;
    this.root.visible = false;
    const m = data.cmf;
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
    const ANGLES: Record<string, number[]> = { thumb: [0.35, 0.5, 0.4], index: [1.1, 1.3, 0.9], middle: [1.1, 1.3, 0.9], ring: [1.1, 1.3, 0.9], pinky: [1.15, 1.25, 0.85] };
    for (const side of ['L', 'R'] as const) for (const f of Object.keys(ANGLES)) {
      const chain = [1, 2, 3].map((k) => byName.get(`${f}${side}${k}`)).filter((b): b is THREE.Bone => !!b);
      if (chain.length === 3) { this.fingerBones[side].push(chain); this.fingerAngles[side].push(ANGLES[f]); }
    }
    this.root.add(this.bones[0]);
    const mesh = new THREE.SkinnedMesh(data.geometry, this.material);
    mesh.frustumCulled = false;
    mesh.castShadow = true;
    this.mesh = mesh;
    this.root.add(mesh);
    this.root.updateMatrixWorld(true);              // the rest pose
    mesh.bind(new THREE.Skeleton(this.bones));
    this.material.map = data.baseTexture;
  }

  get rest(): [number, number, number][] { return this.data.rest; }
  get hipsY(): number { return this.data.hipsY; }
  get triangles(): number { return this.data.triangles; }

  /** Ease the hands toward the wanted grip and curl the finger bones (they hang down the hand and close toward the palm, which faces the body). */
  private fingers(): void {
    const now = performance.now();
    const k = this.last ? Math.min(1, (now - this.last) / 1000 * 14) : 1;   // about a tenth of a second to close
    this.last = now;
    const axis = new THREE.Vector3(0, 0, 1);
    for (const side of ['L', 'R'] as const) {
      this.curl[side] += (this.want[side] - this.curl[side]) * k;
      const sign = side === 'L' ? -1 : 1;   // the left palm faces -x, the right palm +x
      this.fingerBones[side].forEach((chain, n) => chain.forEach((bone, i) => bone.quaternion.setFromAxisAngle(axis, sign * this.fingerAngles[side][n][i] * this.curl[side])));
    }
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
      if (i === 0) { const r = this.data.rest[0]; b.position.set(r[0], r[1] + hipsOffY, r[2] + hipsOffZ); }
    }
  }

  hide(): void { this.root.visible = false; }

  /** The reduced model for a person some way off (true), or the full one. */
  detail(far: boolean): void {
    const g = far && this.data.lod ? this.data.lod : this.data.geometry;
    if (this.mesh && this.mesh.geometry !== g) this.mesh.geometry = g;
  }

  /** Casting a shadow doubles the triangles drawn: only the people near enough to be seen in it do. */
  shadow(on: boolean): void { if (this.mesh && this.mesh.castShadow !== on) this.mesh.castShadow = on; }

  /**
   * A white flash when hit (0 to 1), a colour multiplied over the whole model (null: none), and a recoloured shirt (null: the model's own).
   * Only touches the material when something changed.
   */
  look(flash: number, multiply: number | null, shirt: number | null): void {
    const mat = this.material;
    this.flash = flash; this.glow();
    if (multiply !== this.multiply) { mat.color.setHex(multiply ?? 0xffffff); this.multiply = multiply; }
    if (shirt !== this.shirt) {
      this.shirt = shirt;
      mat.map = shirt === null ? this.data.baseTexture : this.data.shirtTexture(shirt);
      mat.needsUpdate = true;
    }
  }

  dispose(): void {
    this.root.removeFromParent();
    this.material.dispose();
  }
}
