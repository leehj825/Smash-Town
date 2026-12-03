import * as THREE from 'three';
import { decodeCmf, type CmfModel } from './cmf';
import type { VehicleKind } from './vehicle';

/**
 * The vehicles' own models: textured meshes (public/models/vehicles/*.cmf, made in model_check with the wheels split off as parts) used for the cars and the
 * scooter the player drives. The body stays still, each wheel is its own mesh on its axle so it can spin and the front ones can steer. The paint colour
 * is changed by repainting the saturated (body) texels of the texture. Other vehicles, and cars that are not the player's, keep the low-poly procedural look.
 */

/** Vehicle kind -> file (without .cmf). (The taxi and the bus are not here: their built-in models have seats, a driver and passengers you can see through the windows.) */
export const VEHICLE_FILES: Partial<Record<VehicleKind, string>> = {
  sports: 'sports_car', supercar: 'supercar', muscle: 'musclecar', sedan: 'sedan', pickup: 'pickup_truck', limo: 'limo', scooter: 'scooter',
  // the second pack: the emergency vehicles, the bus and the two-wheelers (the armoured truck uses the SWAT truck's model)
  // (the monster truck wears the pickup's model, repainted)
  monster: 'pickup_truck', police: 'police_car', interceptor: 'interceptor', swat: 'swat_truck', armored: 'swat_truck', ambulance: 'ambulance', firetruck: 'fire_truck', motorbike: 'motorbike', bicycle: 'bicycle',
};

interface Wheel { geometry: THREE.BufferGeometry; center: THREE.Vector3; radius: number }

/** One loaded vehicle model, shared by every car of that kind. */
export class VehicleData {
  readonly body: THREE.BufferGeometry;
  readonly wheels: Wheel[] = [];
  readonly whole: THREE.BufferGeometry;
  readonly front: '+z' | '-z' | '+x' | '-x';
  readonly length: number; readonly width: number; readonly height: number;
  baseTexture: THREE.Texture | null = null;
  private image: ImageBitmap | null = null;
  private painted = new Map<number, THREE.Texture>();

  constructor(readonly kind: VehicleKind, readonly cmf: CmfModel) {
    const m = cmf;
    const v = m.vehicle!;
    this.front = v.front; this.length = v.length; this.width = v.width; this.height = v.height;
    // the whole vehicle (for the cheap model): the shared vertex streams and the whole index stream
    this.whole = new THREE.BufferGeometry();
    this.whole.setAttribute('position', new THREE.BufferAttribute(m.position, 3));
    this.whole.setAttribute('normal', new THREE.BufferAttribute(m.normal, 3));
    this.whole.setAttribute('uv', new THREE.BufferAttribute(m.uv, 2));
    this.whole.setIndex(new THREE.BufferAttribute(m.index, 1));
    const parts = m.parts!;
    const part = (p: { indexStart: number; indexCount: number }, offset?: THREE.Vector3): THREE.BufferGeometry => {
      // the vertices a part uses, renumbered from 0 (a wheel is re-centred on its axle, so it can turn in place)
      const used = new Map<number, number>();
      const idx: number[] = [];
      for (let i = p.indexStart; i < p.indexStart + p.indexCount; i++) {
        const o = m.index[i];
        let n = used.get(o);
        if (n === undefined) { n = used.size; used.set(o, n); }
        idx.push(n);
      }
      const pos = new Float32Array(used.size * 3), nor = new Float32Array(used.size * 3), uv = new Float32Array(used.size * 2);
      for (const [o, n] of used) {
        pos[n * 3] = m.position[o * 3] - (offset?.x ?? 0); pos[n * 3 + 1] = m.position[o * 3 + 1] - (offset?.y ?? 0); pos[n * 3 + 2] = m.position[o * 3 + 2] - (offset?.z ?? 0);
        nor[n * 3] = m.normal[o * 3]; nor[n * 3 + 1] = m.normal[o * 3 + 1]; nor[n * 3 + 2] = m.normal[o * 3 + 2];
        uv[n * 2] = m.uv[o * 2]; uv[n * 2 + 1] = m.uv[o * 2 + 1];
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
      g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      g.setIndex(idx);
      return g;
    };
    this.body = part(parts[0]);
    for (const p of parts.slice(1)) {
      const c = new THREE.Vector3(...p.center!);
      this.wheels.push({ geometry: part(p, c), center: c, radius: p.radius! });
    }
  }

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
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    return tex;
  }

  /** The texture repainted in `color`: the body's saturated texels take its colour and keep their shading; windows, tyres, stripes and chrome stay. Cached. */
  paintedTexture(color: number): THREE.Texture | null {
    if (!this.image) return this.baseTexture;
    const hit = this.painted.get(color);
    if (hit) return hit;
    const w = this.image.width, h = this.image.height;
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d')!;
    g.drawImage(this.image, 0, 0);
    const img = g.getImageData(0, 0, w, h), d = img.data;
    const target = new THREE.Color(color);
    const tr = target.r * 255, tg = target.g * 255, tb = target.b * 255;
    // the body's own brightness (mean value of its saturated texels), so the shading is kept relative to it
    let sum = 0, n = 0;
    for (let i = 0; i < w * h; i++) {
      const hi = Math.max(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]), lo = Math.min(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]);
      if (hi > 76 && (hi - lo) / hi > 0.5) { sum += hi / 255; n++; }
    }
    const ref = n > 50 ? Math.max(0.35, sum / n) : 0.8;
    for (let i = 0; i < w * h; i++) {
      const r = d[i * 4], gg = d[i * 4 + 1], b = d[i * 4 + 2];
      const hi = Math.max(r, gg, b), lo = Math.min(r, gg, b);
      if (hi <= 60) continue;
      const s = (hi - lo) / hi;
      const k = Math.min(1, Math.max(0, (s - 0.38) / 0.17));    // 0 below saturation 0.38, 1 above 0.55: a soft edge
      if (k <= 0) continue;
      const f = Math.min(1.25, hi / 255 / ref);
      d[i * 4] += (Math.min(255, tr * f) - r) * k; d[i * 4 + 1] += (Math.min(255, tg * f) - gg) * k; d[i * 4 + 2] += (Math.min(255, tb * f) - b) * k;
    }
    g.putImageData(img, 0, 0);
    const tex = this.textureOf(c);
    this.painted.set(color, tex);
    return tex;
  }
}

/** The everyday cars: they are loaded before the game opens; the rest (the emergency vehicles, the bus, the two-wheelers) arrive while you play. */
export const FIRST_WAVE = new Set<VehicleKind>(['sports', 'supercar', 'muscle', 'sedan', 'pickup', 'limo', 'scooter']);

/** All the vehicle models, loaded in the background. */
export class VehicleLibrary {
  readonly data = new Map<VehicleKind, VehicleData>();

  /** The everyday cars first (they are what the street is full of), then the second pack, one wave after the other so the first ones are not slowed by the rest. A file two kinds share is fetched once. */
  async loadAll(baseUrl: string, onReady: () => void): Promise<void> {
    const entries = Object.entries(VEHICLE_FILES) as [VehicleKind, string][];
    const first = FIRST_WAVE;
    const buffers = new Map<string, Promise<ArrayBuffer | null>>();
    const fetchFile = (file: string): Promise<ArrayBuffer | null> => {
      let p = buffers.get(file);
      if (!p) { p = fetch(`${baseUrl}${file}.cmf`).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null); buffers.set(file, p); }
      return p;
    };
    const one = async ([kind, file]: [VehicleKind, string]): Promise<void> => {
      try {
        const buf = await fetchFile(file);
        if (!buf) return;                          // (a model that is not there: that vehicle keeps its low-poly look)
        const d = new VehicleData(kind, decodeCmf(buf.slice(0)));
        await d.loadTexture();
        this.data.set(kind, d);
        onReady();
      } catch { /* the low-poly vehicle stays */ }
    };
    await Promise.all(entries.filter(([k]) => first.has(k)).map(one));
    // (the second wave is not waited for: the loading bar and the title do not hold for it, the cars are dressed as each one arrives)
    void Promise.all(entries.filter(([k]) => !first.has(k)).map(one));
  }

  get(kind: VehicleKind): VehicleData | null { return this.data.get(kind) ?? null; }
}
