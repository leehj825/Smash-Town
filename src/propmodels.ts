import * as THREE from 'three';

/**
 * The props with models of their own (public/models/props/*.prp + the packs' textures, made by tools/pack_props.py and tools/simplify_props.mjs from the urban,
 * street and nature packs): real geometry with the pack's own uvs, so they look as they do in the pack. The props of a pack share its texture.
 */
export const PROP_PACK: Record<string, 'urban' | 'street' | 'nature'> = {
  crane: 'urban', newsstand: 'urban', barrier: 'urban', trash: 'urban', cone: 'urban', dumpster: 'urban',
  hydrant: 'street', lamp: 'street', mailbox: 'street', bollard: 'street', sign: 'street', busstop: 'street', bikerack: 'street',
  flower: 'nature', palm: 'nature', tree: 'nature', grass: 'nature', planter: 'nature', pine: 'nature', bush: 'nature', bench: 'nature',
};
export const PROP_KEYS = Object.keys(PROP_PACK);

export function parseProp(buf: ArrayBuffer): THREE.BufferGeometry | null {
  const dv = new DataView(buf);
  if (buf.byteLength < 16 || dv.getUint32(0, true) !== 0x31505250) return null;   // 'PRP1'
  const nv = dv.getUint32(4, true), ni = dv.getUint32(8, true), wide = dv.getUint8(12) === 4;
  const pos = new Float32Array(buf.slice(16, 16 + nv * 12));
  const uv = new Float32Array(buf.slice(16 + nv * 12, 16 + nv * 20));
  const at = 16 + nv * 20;
  const idx = wide ? new Uint32Array(buf.slice(at, at + ni * 4)) : new Uint16Array(buf.slice(at, at + ni * 2));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.computeVertexNormals();
  g.userData.model = true;   // (a packed model, not one of the boxy stand-ins)
  return g;
}

/** Fetch them all; `onReady` once with the geometries and the material of each (a prop whose file is missing keeps its boxy stand-in). Returns how many arrived. */
export async function loadPropModels(baseUrl: string, onReady: (geo: Map<string, THREE.BufferGeometry>, mat: Map<string, THREE.Material>, far: Map<string, THREE.BufferGeometry>) => void): Promise<number> {
  const out = new Map<string, THREE.BufferGeometry>();
  const far = new Map<string, THREE.BufferGeometry>();
  const mats = new Map<string, THREE.Material>();
  const textures = new Map<string, THREE.Texture>();
  const texture = async (pack: string): Promise<THREE.Texture | null> => {
    if (textures.has(pack)) return textures.get(pack)!;
    try {
      const r = await fetch(`${baseUrl}props/${pack}.jpg`);
      if (!r.ok) return null;
      const bmp = await createImageBitmap(await r.blob());
      const t = new THREE.Texture(bmp as unknown as TexImageSource);
      t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.needsUpdate = true;
      textures.set(pack, t);
      return t;
    } catch { return null; }
  };
  await Promise.all(PROP_KEYS.map(async (k) => {
    try {
      const [r, tex, rl] = await Promise.all([fetch(`${baseUrl}props/${k}.prp`), texture(PROP_PACK[k]), fetch(`${baseUrl}props/${k}.lod.prp`).catch(() => null)]);
      if (!r.ok || !tex) return;
      const g = parseProp(await r.arrayBuffer());
      if (!g) return;
      out.set(k, g);
      if (rl && rl.ok) { const lg = parseProp(await rl.arrayBuffer()); if (lg) far.set(k, lg); }
      if (!mats.has(PROP_PACK[k])) mats.set(PROP_PACK[k], new THREE.MeshLambertMaterial({ map: tex, side: THREE.DoubleSide }));
    } catch { /* keep the stand-in */ }
  }));
  if (out.size) onReady(out, mats, far);
  return out.size;
}
