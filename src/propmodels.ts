import * as THREE from 'three';
import { parseWeapon } from './weaponmodels';

/** The props with models of their own (public/models/props/*.wpn, packed by tools/pack_props.py from the urban, street and nature packs). */
export const PROP_KEYS = [
  'palm', 'tree', 'pine', 'lamp', 'hydrant', 'bench', 'newsstand', 'trash',
  'barrier', 'dumpster', 'crane', 'bush', 'flower', 'grass', 'planter', 'mailbox', 'bollard', 'bikerack', 'busstop', 'cone', 'sign',
] as const;

/** Fetch them all; `onReady` once with whichever arrived (a prop whose file is missing keeps its boxy stand-in). */
export async function loadPropModels(baseUrl: string, onReady: (geo: Map<string, THREE.BufferGeometry>) => void): Promise<number> {
  const out = new Map<string, THREE.BufferGeometry>();
  await Promise.all(PROP_KEYS.map(async (k) => {
    try {
      const r = await fetch(`${baseUrl}props/${k}.wpn`);
      if (!r.ok) return;
      const g = parseWeapon(await r.arrayBuffer());
      if (g) out.set(k, g);
    } catch { /* keep the stand-in */ }
  }));
  if (out.size) onReady(out);
  return out.size;
}
