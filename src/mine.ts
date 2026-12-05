import * as THREE from 'three';
import { MeshBuilder, paletteMaterial } from './geo';
import { bi } from './i18n';
import { signTexture } from './outhelp';
import type { World } from './world';

/** Silverhollow: the abandoned mine town behind a third tunnel in Frostpeak's west wall. */
export const MINE = { x0: -3740, x1: -3240, z0: 440, z1: 560, tz: 500, portalX: -3150, hole: 8.5 };

export interface MineOut {
  veins: { x: number; z: number; mesh: THREE.Object3D }[];
  office: { x: number; z: number };
  places: { x: number; z: number; r: number; en: string; ko: string }[];
}

export function buildMine(world: World, group: THREE.Group, x0Frost: number): MineOut {
  const { tz, hole } = MINE, boxes = world.boxes;
  const pal = new MeshBuilder();
  const solid = (x: number, z: number, w: number, d: number, h: number, color: number, y0 = 0): void => { boxes.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, h }); pal.box(w, h, d, x, y0 + h / 2, z, color); };
  // the hall is a dark cave: a floor, side walls (solid and visible), and the walled corridor that joins it to Frostpeak
  const cx = (MINE.x0 + MINE.x1) / 2, w = MINE.x1 - MINE.x0;
  pal.box(w + 100, 0.1, MINE.z1 - MINE.z0, cx - 45, 0.02, tz, 0x3a3632);
  pal.box(120, 0.1, hole * 2, x0Frost - 45, 0.02, tz, 0x3a3632);
  solid(cx, MINE.z0 - 20, w + 40, 40, 14, 0x2a2724); solid(cx, MINE.z1 + 20, w + 40, 40, 14, 0x2a2724);
  solid(MINE.x0 - 10, tz, 20, 200, 14, 0x2a2724);
  const nx = (MINE.x1 + x0Frost) / 2;
  solid(nx, tz - hole - 20, x0Frost - MINE.x1, 40, 12, 0x2a2724);
  solid(nx, tz + hole + 20, x0Frost - MINE.x1, 40, 12, 0x2a2724);
  world.bounds.minX = Math.min(world.bounds.minX, MINE.x0 - 14);
  // rails and sleepers along the main street, with an old cart
  for (const dz of [-0.9, 0.9]) pal.box(MINE.x1 - MINE.x0 - 20, 0.12, 0.14, cx - 10, 0.14, tz + dz, 0x6a5a4a);
  for (let x = MINE.x1 - 6; x > MINE.x0 + 14; x -= 3) pal.box(0.4, 0.1, 2.6, x, 0.1, tz, 0x4a3a28);
  pal.box(1.8, 0.9, 1.2, MINE.x0 + 60, 0.65, tz, 0x7a5a3a); pal.box(1.9, 0.12, 1.3, MINE.x0 + 60, 1.12, tz, 0x4a3a28);
  // ten boarded-up houses, five on each side of the street, and a dead lamp between each pair
  for (let k = 0; k < 5; k++) {
    const x = -3330 - k * 76 - 30 * (k === 0 ? -1 : 0);
    for (const s of [-1, 1]) {
      if (k === 0 && s === -1) continue; // the ore office goes here
      const z = tz + s * 17;
      solid(x, z, 11, 10, 5, [0x6a5a48, 0x5a4a3a, 0x70604a][k % 3]);
      pal.box(11.8, 0.5, 10.8, x, 5.25, z, 0x3a2e24);                 // roof
      pal.box(1.8, 3, 0.2, x, 1.5, z - s * 5.05, 0x1f1812);           // the door
      for (const o of [-3.4, 3.4]) { pal.box(1.4, 1.2, 0.15, x + o, 2.6, z - s * 5.05, 0x2a1f16); pal.box(1.5, 0.12, 0.2, x + o, 2.6, z - s * 5.1, 0x8a6a42); }
    }
    pal.box(0.2, 4, 0.2, x - 38, 2, tz + 9.5, 0x3a3a3a); pal.box(0.7, 0.3, 0.7, x - 38, 4.1, tz + 9.5, 0x555555);
  }
  // the ore office at the east end
  const office = { x: -3300, z: tz - 17 };
  solid(office.x, office.z, 13, 10, 5, 0x7a5a38); pal.box(13.8, 0.5, 10.8, office.x, 5.25, office.z, 0x4a3524); pal.box(2.2, 3, 0.2, office.x, 1.5, office.z + 5.05, 0x2a1f16);
  // the arch at the Frostpeak side
  const px = MINE.portalX;
  for (const s of [-1, 1]) solid(px, tz + s * (hole + 1), 2, 2, 8, 0x4a4a52);
  pal.box(2.4, 1.6, hole * 2 + 4.4, px, 8.4, tz, 0x3a3a42);
  const veins: MineOut['veins'] = [];
  const crystal = new THREE.MeshStandardMaterial({ color: 0x66b8ff, emissive: 0x2a78d0, emissiveIntensity: 1.1, roughness: 0.3, metalness: 0.5 });
  for (const x of [-3690, -3640, -3590, -3540]) for (const s of [-1, 1]) {
    const z = tz + s * 55.5;
    const m = new THREE.Group();
    for (let i = 0; i < 3; i++) { const c = new THREE.Mesh(new THREE.OctahedronGeometry(0.5 + i * 0.12), crystal); c.position.set((i - 1) * 0.7, 0.9 + (i % 2) * 0.35, -s * (0.4 + i * 0.2)); m.add(c); }
    m.position.set(x, 0, z); group.add(m);
    veins.push({ x, z: tz + s * 52, mesh: m });
  }
  const mat = paletteMaterial();
  const mesh = new THREE.Mesh(pal.build(), mat); mesh.castShadow = true; mesh.receiveShadow = true; group.add(mesh);
  const sign = (text: [string, string], x: number, z: number, ry: number, y: number, col: string): void => {
    const s = new THREE.Mesh(new THREE.PlaneGeometry(6, 1.5), new THREE.MeshBasicMaterial({ map: signTexture(bi(text[0], text[1]), col, '#e8e0c8'), toneMapped: false }));
    s.position.set(x, y, z); s.rotation.y = ry; group.add(s);
  };
  sign(['Old Silverhollow Mine', '옛 실버할로 광산'], px + 1.3, tz, Math.PI / 2, 9.6, '#4a3a28');
  sign(['Ore Office', '광석 사무소'], office.x, office.z + 5.3, 0, 4.2, '#7a4a28');
  sign(['Silverhollow - closed 1962', '실버할로 - 1962년 폐광'], MINE.x1 - 4, tz + 6, Math.PI / 2, 5, '#3a3228');
  const places = [{ x: (MINE.x0 + MINE.x1) / 2, z: tz, r: 270, en: 'Silverhollow (abandoned mine town)', ko: '실버할로 (폐광 마을)' }];
  return { veins, office, places };
}
