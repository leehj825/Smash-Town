import * as THREE from 'three';

/**
 * The weapons' own models (public/models/weapons/*.wpn, packed by tools/pack_weapons.py from the weapons pack): flat-coloured triangles in metres, the origin at the point
 * the weapon is held by (the grip, or the middle of the two grips of a two-handed one), the barrel along +x for the guns and the stick along +y for the bat and nightstick.
 */
export interface WeaponSpec {
  /** Held in both hands (the support hand rests on the front of the weapon). */
  two: boolean;
  /** A stick: held like the old boxy bat and nightstick (its long axis +y). */
  stick: boolean;
}

/** Which model each weapon of the game uses: 1 bat, 2 nightstick, 3 pistol, 4 SMG, 5 shotgun, 6 rocket launcher, 7 paintball gun, 8 grenade. */
export const WEAPON_MODELS: Record<number, { key: string } & WeaponSpec> = {
  1: { key: 'bat', two: false, stick: true },
  2: { key: 'baton', two: false, stick: true },
  3: { key: 'pistol', two: false, stick: false },
  4: { key: 'smg', two: true, stick: false },
  5: { key: 'shotgun', two: true, stick: false },
  6: { key: 'rocket_launcher', two: true, stick: false },
  7: { key: 'paintball_gun', two: true, stick: false },
  8: { key: 'grenade', two: false, stick: false },
};

export function parseWeapon(buf: ArrayBuffer): THREE.BufferGeometry | null {
  const dv = new DataView(buf);
  if (buf.byteLength < 8 || dv.getUint32(0, true) !== 0x314e5057) return null;   // 'WPN1'
  const n = dv.getUint32(4, true);
  if (buf.byteLength < 8 + n * 9 * 4 + n * 3) return null;
  const pos = new Float32Array(buf.slice(8, 8 + n * 36));
  const rgb = new Uint8Array(buf, 8 + n * 36, n * 3);
  const col = new Float32Array(n * 9);
  const c = new THREE.Color();
  for (let t = 0; t < n; t++) {
    c.setRGB(rgb[t * 3] / 255, rgb[t * 3 + 1] / 255, rgb[t * 3 + 2] / 255, THREE.SRGBColorSpace);
    for (let k = 0; k < 3; k++) { col[t * 9 + k * 3] = c.r; col[t * 9 + k * 3 + 1] = c.g; col[t * 9 + k * 3 + 2] = c.b; }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  g.userData.model = true;   // (a packed model, not one of the boxy stand-ins)
  return g;
}

/** Load every weapon model (those that fail keep the boxy stand-in); `onReady` once, when they have all been tried. */
export async function loadWeaponModels(baseUrl: string, onReady: (geo: Map<number, THREE.BufferGeometry>) => void): Promise<void> {
  const out = new Map<number, THREE.BufferGeometry>();
  await Promise.all(Object.entries(WEAPON_MODELS).map(async ([slot, w]) => {
    try {
      const r = await fetch(`${baseUrl}weapons/${w.key}.wpn`);
      if (!r.ok) return;
      const g = parseWeapon(await r.arrayBuffer());
      if (g) out.set(Number(slot), g);
    } catch { /* keep the stand-in */ }
  }));
  if (out.size) onReady(out);
}
