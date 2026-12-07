import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MeshBuilder, makeRng, paletteMaterial } from './geo';
import { patchSurface, setDistrictMap, worldMaterial } from './surface';
import { REGIONS } from './regiondefs';
import { rand01 } from './rng';

export type District = 'beach' | 'oldtown' | 'downtown' | 'harbor' | 'suburb' | 'park' | 'plaza' | 'water' | 'forest';

/** A 2D footprint the player and cars cannot enter. `h` (when known) is the building's height, so a shot or the camera can pass over a low roof. */
export interface BoxCollider { minX: number; maxX: number; minZ: number; maxZ: number; h?: number }
export interface SmashRef { type: 'hydrant' | 'lamp' | 'palm' | 'bench' | 'newsstand' | 'trash' | 'barrier' | 'dumpster' | 'planter' | 'mailbox' | 'bollard' | 'bikerack' | 'busstop' | 'sign' | 'crane' | 'tree' | 'pine'; index: number; value: number }
export interface CircleCollider { x: number; z: number; r: number; smash?: SmashRef; dead?: boolean }
/** Climbable wedge (no longer placed in the city; kept so the physics code stays generic). */
export interface Ramp { x: number; z: number; dx: number; dz: number; len: number; width: number; h: number }
export interface Spot { x: number; z: number; y?: number; /** Garages only: where you stand to go in (on the curb, in front of the shutter), and its heading. */ door?: { x: number; z: number; h: number } }
/** A building the player can climb: ladder on one face, flat roof at height `h`. */
export interface Roof { box: BoxCollider; minX: number; maxX: number; minZ: number; maxZ: number; h: number; ladder: { x: number; z: number; nx: number; nz: number } }

export interface Lot {
  i: number; j: number;
  x0: number; x1: number; z0: number; z1: number;
  district: District;
  /** Water lots: sand rim width around the water. */
  rim?: number;
  /** Part of the river that runs through the city (flat water under the bridges, no sand rim). */
  river?: boolean;
}

/**
 * The road network: vertical lines at xs[i] and horizontal lines at zs[j] with individual spacing and half widths
 * (alleys, streets, avenues, a highway). Some segments are removed (pedestrian streets, superblocks, dead ends).
 */
export interface RoadNet {
  nx: number; nz: number;
  xs: number[]; zs: number[];
  hwX: number[]; hwZ: number[];
  /** segH[j][i]: the road along line j between xs[i] and xs[i+1] exists. */
  segH: boolean[][];
  /** segV[i][j]: the road along line i between zs[j] and zs[j+1] exists. */
  segV: boolean[][];
}
/** A drivable road segment (midpoint, unit direction, length, half width). */
export interface RoadSegment { x: number; z: number; dx: number; dz: number; len: number; hw: number }
export interface Bounds { minX: number; maxX: number; minZ: number; maxZ: number }

export interface Landmarks {
  garages: Spot[];
  gigs: { rampage: Spot; delivery: Spot; hijack: Spot; brawl: Spot };
  checkpoints: Spot[];
  hijackSpots: { x: number; z: number; h: number }[];
  /** Story locations (all on drivable roads) and the mayor's limo (curb spot with heading). */
  story: { donna: Spot; motel: Spot; hall: Spot; gate: Spot; crates: Spot[]; limo: { x: number; z: number; h: number } };
  /** Golden stars to find while exploring. */
  collectibles: Spot[];
}

export interface Hill { x: number; z: number; r: number; h: number }

/** Ground height from the hills (0 away from every hill). */
export function hillHeight(w: { hills: Hill[] }, x: number, z: number): number {
  let y = 0;
  for (const h of w.hills) {
    const d = Math.hypot(x - h.x, z - h.z);
    if (d < h.r) y = Math.max(y, h.h * 0.5 * (1 + Math.cos((Math.PI * d) / h.r)));
  }
  return y;
}

export interface World {
  /** The water surfaces boats can sail on (the sea, the harbour basin and the river). */
  waterRects: BoxCollider[];
  /** Houses for sale: where you stand at the front door. */
  homes: Spot[];
  group: THREE.Group;
  /** Fine building detail; hidden on lower quality settings. */
  detail: THREE.Group;
  /** The road surfaces (the game darkens and polishes them as the ground gets wet). */
  roadMaterials: THREE.MeshStandardMaterial[];
  /** The shimmer on the water: its `time` uniform is advanced by the game. */
  waterShimmer: THREE.ShaderMaterial;
  /** The chunks of the buildings and of their detail (about 200 m each): the game leaves out the ones far from the player (see `cullChunks`). */
  chunks: THREE.Mesh[];
  /** Show only the chunks within `r` metres of (x, z) (a chunk counts by its bounding sphere). */
  cullChunks(x: number, z: number, r: number): void;
  lots: Lot[];
  /** Walking loops of the Outskirts (see outskirts.ts): people there stroll round these rectangles like the city's walkers do round the lots. */
  outLots: Lot[];
  /** The walking loops of Willow Country (the hamlet street, its green, the lake car park). */
  countryLots: Lot[];
  mountainLots: Lot[];
  /** Real hills you can walk and drive over (a smooth cosine mound). */
  hills: Hill[];
  /** The tunnel and the valley behind it (set after the city is built: see outskirts.ts). */
  out?: import('./outskirts').OutData;
  /** The ground floors with a shop front that face a road in the downtown towers: where the street shops put their doors. dirX/dirZ point out of the front. */
  storefronts: { x: number; z: number; w: number; d: number; dirX: number; dirZ: number }[];
  boxes: BoxCollider[];
  circles: CircleCollider[];
  ramps: Ramp[];
  garages: Spot[];
  landmarks: Landmarks;
  roofs: Roof[];
  segments: RoadSegment[];
  bounds: Bounds;
  width: number;
  depth: number;
  windowMaterial: THREE.MeshStandardMaterial;
  signMaterial: THREE.MeshStandardMaterial;
  spawn: { x: number; z: number; heading: number };
  /** Top-down image of the city for the minimap: `scale` pixels per metre, `pad` metres of margin on every side. */
  minimap: { canvas: HTMLCanvasElement; scale: number; pad: number };
}

/** The live road network (set by buildWorld; the traffic AI reads it). */
export let net: RoadNet = { nx: 0, nz: 0, xs: [], zs: [], hwX: [], hwZ: [], segH: [], segV: [] };

const HOUSE_COLORS = [0xf2e3c6, 0xe8c9b0, 0xc9dbe8, 0xd4e8c9, 0xf0d2d2, 0xf7e9a8];
const ROOF_COLORS = [0xb5543a, 0x7a5a45, 0x4a5a7a, 0x8c3b3b];

const PASTELS = [0xf4a7b9, 0xa8d8b9, 0xf7e3af, 0xa9d3f5, 0xd8c2f0, 0xf9c9a0, 0xb9e6e0];
const AWNINGS = [0x2f7fd1, 0xe85a4f, 0x2fb87a, 0xf2a73b, 0x8a5cd6];
const CONTAINER_COLORS = [0xd9534f, 0x2e86c1, 0xf39c12, 0x27ae60, 0x8e44ad, 0xecf0f1, 0x16a085];

function windowTextures(): { map: THREE.CanvasTexture; emissive: THREE.CanvasTexture } {
  const S = 256;
  const mk = () => {
    const c = document.createElement('canvas');
    c.width = c.height = S;
    return c;
  };
  const wall = mk();
  const glow = mk();
  const wg = wall.getContext('2d')!;
  const gg = glow.getContext('2d')!;
  wg.fillStyle = '#ffffff';
  wg.fillRect(0, 0, S, S);
  gg.fillStyle = '#000000';
  gg.fillRect(0, 0, S, S);
  // 2x2 window bays per tile; the tile border stays plain wall. Each bay: stone frame, recessed two-leaf window with a transom,
  // a protruding sill, and a room behind it (lit and curtained, dark, or half-blinded).
  const kinds = ['lit', 'dark', 'blind', 'lit'];
  for (let n = 0; n < 4; n++) {
    const cx = (n % 2) * 128;
    const cy = Math.floor(n / 2) * 128;
    const x0 = cx + 22, y0 = cy + 18, w = 84, h = 86;
    wg.fillStyle = '#c9c5bd'; wg.fillRect(x0 - 4, y0 - 4, w + 8, h + 8);               // frame
    wg.fillStyle = '#8f8b84'; wg.fillRect(x0 - 4, y0 + h + 2, w + 8, 3);               // sill shadow
    wg.fillStyle = '#e4e0d8'; wg.fillRect(x0 - 8, y0 + h + 4, w + 16, 6);              // sill
    const k = kinds[n];
    wg.fillStyle = k === 'lit' ? '#f2d9a0' : '#56667f'; wg.fillRect(x0, y0, w, h);      // pane / room behind
    if (k !== 'lit') { wg.fillStyle = '#8fa6c8'; wg.fillRect(x0, y0, w, 26); }          // sky reflection
    if (k === 'lit') { wg.fillStyle = '#e8b86c'; wg.fillRect(x0, y0 + 30, 16, h - 30); wg.fillRect(x0 + w - 16, y0 + 30, 16, h - 30); } // curtains
    if (k === 'blind') { wg.fillStyle = '#d8d2c4'; wg.fillRect(x0, y0, w, 38); wg.fillStyle = '#b8b2a4'; for (let b = 6; b < 38; b += 8) wg.fillRect(x0, y0 + b, w, 2); }
    wg.fillStyle = '#4a4742'; wg.fillRect(x0, y0, w, 3); wg.fillRect(x0, y0, 3, h);     // recess shadow (top and left)
    wg.fillStyle = '#d9d5cc'; wg.fillRect(x0 + w / 2 - 2, y0, 4, h);                    // mullion
    wg.fillRect(x0, y0 + 30, w, 3);                                                     // transom bar
    if (k === 'lit') { gg.fillStyle = '#ffd98a'; gg.fillRect(x0 + 3, y0 + 3, w - 3, h - 3); }
  }
  const map = new THREE.CanvasTexture(wall);
  const emissive = new THREE.CanvasTexture(glow);
  for (const t of [map, emissive]) {
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 4;
  }
  return { map, emissive };
}

const SIGN_TEXTS = ['24h MOTEL', 'DONUTS', 'PIZZA', 'CAFE', 'BAR', 'ARCADE', 'BOOKS', 'SUSHI', 'PHARMACY', 'GYM', 'TACOS', 'NOODLES', 'TATTOO', 'MUSIC', 'VIDEO', 'FLOWERS'];
const SIGN_COLORS = [['#2a2f7a', '#ffd34d'], ['#ff7eb6', '#ffffff'], ['#c0392b', '#fff3c4'], ['#1f7a5a', '#ffffff'], ['#3a2a5a', '#7fe0ff'], ['#101a40', '#ff4d9a'], ['#7a4a1f', '#ffe9b0'], ['#e8f4ff', '#d62828'], ['#ffffff', '#1f9d55'], ['#222831', '#ff7a1a'], ['#f2a73b', '#3b1d0a'], ['#8e1b1b', '#ffe9b0'], ['#111111', '#d6d6d6'], ['#4a1a6b', '#ffd23a'], ['#1c3b6b', '#ffffff'], ['#ffb3d1', '#7a1a4a']];

/** One 2x4 atlas holding every shop signboard (a single draw call). Cell (c, r) -> uv rect. */
function signAtlas(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 1024;
  const g = c.getContext('2d')!;
  g.fillStyle = '#1b1b22';
  g.fillRect(0, 0, 1024, 1024);
  SIGN_TEXTS.forEach((text, i) => {
    const cx = (i % 2) * 512, cy = Math.floor(i / 2) * 128;
    const [bg, fg] = SIGN_COLORS[i];
    g.fillStyle = bg; g.fillRect(cx + 6, cy + 6, 500, 116);
    g.lineWidth = 8; g.strokeStyle = fg; g.strokeRect(cx + 14, cy + 14, 484, 100);
    g.font = '900 64px Montserrat, "Noto Sans KR", sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = fg;
    g.fillText(text, cx + 256, cy + 68, 450);
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Procedural asphalt with lane markings. Texture u = across the road, v = along it. */
function roadTexture(avenue: boolean): THREE.CanvasTexture {
  const W = 256;
  const H = 256;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;
  g.fillStyle = '#4a4e59';
  g.fillRect(0, 0, W, H);
  for (let n = 0; n < 1400; n++) {
    g.fillStyle = rand01() < 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.06)';
    g.fillRect(rand01() * W, rand01() * H, 2, 2);
  }
  g.fillStyle = '#f2c230';
  g.fillRect(W / 2 - 8, 0, 4, H);
  g.fillRect(W / 2 + 4, 0, 4, H);
  g.fillStyle = '#ffffff';
  g.fillRect(8, 0, 4, H); // edge lines
  g.fillRect(W - 12, 0, 4, H);
  if (avenue) {
    for (const x of [W * 0.27, W * 0.73]) g.fillRect(x - 2, 0, 4, H * 0.5);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

function asphaltTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  g.fillStyle = '#4a4e59';
  g.fillRect(0, 0, 64, 64);
  for (let n = 0; n < 200; n++) {
    g.fillStyle = rand01() < 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.06)';
    g.fillRect(rand01() * 64, rand01() * 64, 2, 2);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}


/** Concrete paving slabs with joints (one slab per tile). */
function pavingTexture(): THREE.CanvasTexture {
  const S = 128, c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!;
  g.fillStyle = '#d6d0c2'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 260; i++) { g.fillStyle = rand01() < 0.5 ? 'rgba(120,112,98,0.10)' : 'rgba(255,255,255,0.10)'; g.fillRect(rand01() * S, rand01() * S, 2 + rand01() * 4, 2); }
  g.fillStyle = '#8a8374'; g.fillRect(0, 0, S, 3); g.fillRect(0, 0, 3, S);        // joints
  g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(3, 3, S - 3, 2); g.fillRect(3, 3, 2, S - 3);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
  return t;
}
/** A storm-drain grate. */
function grateTexture(): THREE.CanvasTexture {
  const S = 128, c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!;
  g.fillStyle = '#6b6558'; g.fillRect(0, 0, S, S);
  g.fillStyle = '#17171b'; for (let i = 0; i < 7; i++) g.fillRect(10 + i * 16, 12, 9, S - 24);
  g.strokeStyle = '#3c382f'; g.lineWidth = 6; g.strokeRect(3, 3, S - 6, S - 6);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Axis-aligned flat quad batch (roads segments, crosswalk stripes). */
class QuadBatch {
  pos: number[] = [];
  uv: number[] = [];
  /** u spans 0..1 across `across`; v is distance along / tileLen. */
  add(x0: number, x1: number, z0: number, z1: number, y: number, alongX: boolean, tileLen: number): void {
    const lenV = ((alongX ? x1 - x0 : z1 - z0)) / tileLen;
    // two triangles, facing up (+Y)
    const v = [
      [x0, z0], [x0, z1], [x1, z1],
      [x0, z0], [x1, z1], [x1, z0],
    ];
    for (const [x, z] of v) {
      this.pos.push(x, y, z);
      const fx = (x - x0) / (x1 - x0 || 1);
      const fz = (z - z0) / (z1 - z0 || 1);
      if (alongX) this.uv.push(fz, fx * lenV);
      else this.uv.push(fx, fz * lenV);
    }
  }
  geometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.computeVertexNormals();
    return g;
  }
}

/** Half-depth of a garage facade, measured along the outward normal (the facade is wide along the road). */
function d_half(along: boolean, w: number, d: number): number {
  return along ? d / 2 : w / 2;
}

export function buildWorld(): World {
  const rng = makeRng(20240601);
  const rand = (a: number, b: number) => a + (b - a) * rng();
  const pick = <T,>(arr: readonly T[]): T => arr[Math.floor(rng() * arr.length)];

  const group = new THREE.Group();
  const boxes: BoxCollider[] = [];
  const circles: CircleCollider[] = [];

  // ================================================================ road network
  const NX = 12;
  const NZ = 11;
  // half widths per line: 4.2 alley, 6.5 street, 8-9 avenue, 11 coastal highway
  const hwX = [6.5, 6.5, 4.2, 6.5, 9, 6.5, 6.5, 6.5, 9, 6.5, 4.2, 6.5, 8];
  const hwZ = [6.5, 6.5, 4.2, 6.5, 9, 6.5, 6.5, 9, 6.5, 4.2, 6.5, 11];
  const xs: number[] = [0];
  const zs: number[] = [0];
  for (let i = 0; i < NX; i++) xs.push(xs[i] + Math.max(hwX[i] + hwX[i + 1] + 22, rand(36, 66)));
  for (let j = 0; j < NZ; j++) zs.push(zs[j] + Math.max(hwZ[j] + hwZ[j + 1] + 22, rand(36, 66)));
  const W = xs[NX];
  const D = zs[NZ];
  const SLAB_H = 0.14;

  // ---- districts per cell
  const cellX = (i: number) => (xs[i] + xs[i + 1]) / 2;
  const cellZ = (j: number) => (zs[j] + zs[j + 1]) / 2;
  const districtOf = (i: number, j: number): District => {
    if (j === NZ - 1) return 'beach';
    if (i >= NX - 3) return 'harbor';
    if (i <= 3 && j >= 3) return 'oldtown';
    if (j <= 2 && i <= 7) return 'suburb';
    return 'downtown';
  };
  const cell: District[][] = [];
  for (let i = 0; i < NX; i++) { cell.push([]); for (let j = 0; j < NZ; j++) cell[i].push(districtOf(i, j)); }

  // merged areas: one big lot with no roads inside (harbor basin, forest corners that break up the square outline)
  interface Group { i0: number; i1: number; j0: number; j1: number; district: 'water' | 'forest' }
  const groups: Group[] = [
    { i0: NX - 3, i1: NX - 1, j0: NZ - 3, j1: NZ - 2, district: 'water' },  // harbor basin
    { i0: 0, i1: 1, j0: 0, j1: 1, district: 'forest' },                      // north-west woods
    { i0: NX - 2, i1: NX - 1, j0: 0, j1: 1, district: 'forest' },            // north-east woods
  ];
  const cellGroup: number[][] = Array.from({ length: NX }, () => Array<number>(NZ).fill(-1));
  groups.forEach((g, gi) => {
    for (let i = g.i0; i <= g.i1; i++) for (let j = g.j0; j <= g.j1; j++) { cellGroup[i][j] = gi; cell[i][j] = g.district; }
  });
  const inCells = (i: number, j: number) => i >= 0 && i < NX && j >= 0 && j < NZ;
  const grp = (i: number, j: number) => (inCells(i, j) ? cellGroup[i][j] : -1);
  const sameGroup = (i0: number, j0: number, i1: number, j1: number) => grp(i0, j0) >= 0 && grp(i0, j0) === grp(i1, j1);

  // a river runs north-south through the city; horizontal roads cross it on bridges
  const riverI = 6;
  for (let j = 0; j < NZ; j++) if (cellGroup[riverI][j] < 0) cell[riverI][j] = 'water';
  const isRiver = (i: number, j: number) => inCells(i, j) && i === riverI && cellGroup[i][j] < 0;

  const nearestCell = (tx: number, tz: number, allowed: District[]): [number, number] => {
    let best: [number, number] = [0, 0], bd = Infinity;
    for (let i = 0; i < NX; i++) for (let j = 0; j < NZ; j++) {
      if (!allowed.includes(cell[i][j]) || i === riverI) continue;
      const d = Math.hypot(cellX(i) - tx, cellZ(j) - tz);
      if (d < bd) { bd = d; best = [i, j]; }
    }
    return best;
  };
  const [plazaI, plazaJ] = nearestCell(W * 0.5, D * 0.45, ['downtown']);
  const [lakeI, lakeJ] = nearestCell(W * 0.3, D * 0.1, ['suburb']);
  for (let i = 0; i < NX; i++) for (let j = 0; j < NZ; j++) {
    const dcur = cell[i][j];
    if (dcur === 'beach' || dcur === 'harbor' || dcur === 'water' || dcur === 'forest') continue;
    if (i === plazaI && j === plazaJ) cell[i][j] = 'plaza';
    else if (i === lakeI && j === lakeJ) cell[i][j] = 'water';
    else if (rng() < 0.11) cell[i][j] = 'park';
  }

  // ---- which road segments exist
  const segH: boolean[][] = Array.from({ length: NZ + 1 }, () => Array<boolean>(NX).fill(true));
  const segV: boolean[][] = Array.from({ length: NX + 1 }, () => Array<boolean>(NZ).fill(true));
  for (let j = 0; j <= NZ; j++) for (let i = 0; i < NX; i++) if (sameGroup(i, j - 1, i, j)) segH[j][i] = false;
  for (let i = 0; i <= NX; i++) for (let j = 0; j < NZ; j++) if (sameGroup(i - 1, j, i, j)) segV[i][j] = false;
  // the ring road is dropped around the forest corners so the outline is not a square
  groups.forEach((g) => {
    if (g.district !== 'forest') return;
    for (let i = g.i0; i <= g.i1; i++) { if (g.j0 === 0) segH[0][i] = false; }
    for (let j = g.j0; j <= g.j1; j++) { if (g.i0 === 0) segV[0][j] = false; if (g.i1 === NX - 1) segV[NX][j] = false; }
  });

  const drivable = (hw: number) => hw >= 5.5;
  /** Are all nodes that have a drivable arm reachable from the central avenue crossing? */
  const connected = (): boolean => {
    const arms = (i: number, j: number): [number, number][] => {
      const r: [number, number][] = [];
      if (i < NX && segH[j][i] && drivable(hwZ[j])) r.push([i + 1, j]);
      if (i > 0 && segH[j][i - 1] && drivable(hwZ[j])) r.push([i - 1, j]);
      if (j < NZ && segV[i][j] && drivable(hwX[i])) r.push([i, j + 1]);
      if (j > 0 && segV[i][j - 1] && drivable(hwX[i])) r.push([i, j - 1]);
      return r;
    };
    let total = 0;
    for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) if (arms(i, j).length) total++;
    const seen = new Set<number>();
    const stack: [number, number][] = [[4, 4]];
    seen.add(4 * 100 + 4);
    while (stack.length) {
      const [i, j] = stack.pop()!;
      for (const [a, b] of arms(i, j)) {
        const k = a * 100 + b;
        if (!seen.has(k)) { seen.add(k); stack.push([a, b]); }
      }
    }
    return seen.size === total;
  };
  if (!connected()) console.warn('road network: base network is not connected');
  // remove ~20 % of the ordinary interior segments (pedestrian streets, superblocks, dead ends) without splitting the city;
  // bridges over the river and roads next to merged areas are kept
  for (let j = 1; j < NZ; j++) for (let i = 0; i < NX; i++) {
    if (hwZ[j] >= 9 || grp(i, j - 1) >= 0 || grp(i, j) >= 0 || isRiver(i, j - 1) || isRiver(i, j)) continue;
    if (rng() < 0.2) { segH[j][i] = false; if (!connected()) segH[j][i] = true; }
  }
  for (let i = 1; i < NX; i++) for (let j = 0; j < NZ; j++) {
    if (hwX[i] >= 9 || grp(i - 1, j) >= 0 || grp(i, j) >= 0) continue;
    if (rng() < 0.2) { segV[i][j] = false; if (!connected()) segV[i][j] = true; }
  }
  net = { nx: NX, nz: NZ, xs, zs, hwX, hwZ, segH, segV };

  const bounds: Bounds = { minX: -12, maxX: W + 12, minZ: -12, maxZ: D + 34 };

  // ================================================================ ground, sea, backdrop
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(3200, 3200).rotateX(-Math.PI / 2),
    patchSurface(new THREE.MeshStandardMaterial({ color: 0xa9b894, roughness: 1 }), { grass: true }),
  );
  ground.position.set(W / 2, 0, D / 2);
  ground.receiveShadow = true;
  group.add(ground);

  const sand = new THREE.Mesh(
    new THREE.PlaneGeometry(W + 700, 44).rotateX(-Math.PI / 2),
    patchSurface(new THREE.MeshStandardMaterial({ color: 0xedd9a3, roughness: 1 }), { sand: true }),
  );
  sand.position.set(W / 2, 0.01, D + 32);
  sand.receiveShadow = true;
  group.add(sand);

  const ocean = new THREE.Mesh(
    new THREE.PlaneGeometry(3200, 900).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0x2aa7d8, roughness: 0.35, metalness: 0.1 }),
  );
  ocean.position.set(W / 2, -0.05, D + 54 + 450);
  group.add(ocean);

  // low-poly mountain ring on the north, west and east horizons
  {
    const mb = new MeshBuilder();
    const peak = (x: number, z: number) => {
      const h = rand(55, 150);
      const r = h * rand(0.7, 1.1);
      const tone = pick([0x6f8f86, 0x7a9a8a, 0x83a08f, 0x6b8794, 0x8aa59a]);
      const rot = rand(0, 3);
      // (the tunnel ridge and the valley behind it are built by outskirts.ts: no random peaks there)
      if ((x < -6 && x > -470 && Math.abs(z - 319) < 75) || (x < -300 && z > 40 && z < 600)) return;
      if (REGIONS.some((r) => x > r.x0 - 60 && x < r.x1 + 60 && z > r.z0 - 60 && z < r.z1 + 60)) return;   // (the desert and the airfield are built by newregions.ts)
      mb.cylinder(0, r, h, 5, x, h / 2, z, tone, 0, rot, 0);
      if (h > 105) mb.cylinder(0, r * 0.28, h * 0.28, 5, x, h * 0.88, z, 0xf2f6f8, 0, 0, 0);
    };
    for (let n = 0; n < 34; n++) peak(rand(-420, W + 420), rand(-430, -170));       // north
    for (let n = 0; n < 18; n++) peak(rand(-430, -170), rand(-150, D));            // west
    for (let n = 0; n < 18; n++) peak(rand(W + 170, W + 430), rand(-150, D));      // east
    // far peaks behind the desert and the airfield: their own random stream, so the city that is built after this stays exactly as it was
    const far = makeRng(9001), fr = (lo: number, hi: number) => lo + (hi - lo) * far();
    const farPeak = (x: number, z: number) => {
      const h = fr(55, 150), r = h * fr(0.7, 1.1), tone = [0x6f8f86, 0x7a9a8a, 0x83a08f, 0x6b8794, 0x8aa59a][Math.floor(far() * 5)];
      mb.cylinder(0, r, h, 5, x, h / 2, z, tone, 0, fr(0, 3), 0);
      if (h > 105) mb.cylinder(0, r * 0.28, h * 0.28, 5, x, h * 0.88, z, 0xf2f6f8, 0, 0, 0);
    };
    for (let n = 0; n < 30; n++) farPeak(fr(-200, 1100), fr(-1100, -850));         // far north, behind the desert
    for (let n = 0; n < 16; n++) farPeak(fr(1560, 1850), fr(-200, 700));          // far east, behind the airfield
    const mm = new THREE.Mesh(mb.build(), worldMaterial());
    group.add(mm);
  }

  // ================================================================ lots
  const lots: Lot[] = [];
  for (let j = 0; j < NZ; j++) {
    for (let i = 0; i < NX; i++) {
      if (grp(i, j) >= 0) continue;
      const river = isRiver(i, j);
      lots.push({
        i, j,
        x0: xs[i] + hwX[i], x1: xs[i + 1] - hwX[i + 1],
        z0: zs[j] + hwZ[j], z1: zs[j + 1] - hwZ[j + 1],
        district: cell[i][j],
        rim: cell[i][j] === 'water' ? (river ? 0 : 2) : undefined,
        river: river || undefined,
      });
    }
  }
  groups.forEach((g) => {
    lots.push({
      i: g.i0, j: g.j0,
      x0: xs[g.i0] + hwX[g.i0], x1: xs[g.i1 + 1] - hwX[g.i1 + 1],
      z0: zs[g.j0] + hwZ[g.j0], z1: zs[g.j1 + 1] - hwZ[g.j1 + 1],
      district: g.district, rim: g.district === 'water' ? 0 : undefined,
    });
  });

  // chunked meshes so the far parts of the larger city can be frustum-culled
  const CH = 200;
  const slabChunks = new Map<string, MeshBuilder>();
  const bldChunks = new Map<string, MeshBuilder>();
  /** Fine architectural detail (trim, shop fronts, roof kit, house porches) lives in its own meshes so lower quality settings can drop it. */
  const detChunks = new Map<string, MeshBuilder>();
  const chunkOf = (m: Map<string, MeshBuilder>, x: number, z: number): MeshBuilder => {
    const k = `${Math.floor(x / CH)},${Math.floor(z / CH)}`;
    let b = m.get(k);
    if (!b) { b = new MeshBuilder(); m.set(k, b); }
    return b;
  };

  // ================================================================ roads
  const street = new QuadBatch();
  const avenue = new QuadBatch();
  const junction = new QuadBatch(); // junction squares and alleys (plain asphalt)
  const crosswalk = new QuadBatch();
  const ROAD_Y = 0.03;
  const PAVED = 0xd2cbb9;
  const segments: RoadSegment[] = [];
  const surroundedByGroup = (i: number, j: number) => grp(i - 1, j - 1) >= 0 && grp(i - 1, j - 1) === grp(i, j - 1) && grp(i, j - 1) === grp(i - 1, j) && grp(i - 1, j) === grp(i, j);

  for (let j = 0; j <= NZ; j++) {
    for (let i = 0; i <= NX; i++) {
      const cx = xs[i], cz = zs[j];
      const east = i < NX && segH[j][i];
      const west = i > 0 && segH[j][i - 1];
      const south = j < NZ && segV[i][j];
      const north = j > 0 && segV[i][j - 1];
      const degree = +east + +west + +south + +north;
      if (degree > 0) {
        junction.add(cx - hwX[i], cx + hwX[i], cz - hwZ[j], cz + hwZ[j], ROAD_Y, false, 8);
      } else if (!surroundedByGroup(i, j)) {
        chunkOf(slabChunks, cx, cz).box(hwX[i] * 2, SLAB_H, hwZ[j] * 2, cx, SLAB_H / 2, cz, PAVED);
      }
      // crosswalks on the arms of real intersections
      if (degree >= 3) {
        const stripes = (alongX: boolean, sign: number) => {
          const half = alongX ? hwZ[j] : hwX[i];
          if (half < 5.5) return;
          const n = Math.floor((half * 2) / 1.6);
          for (let s = 0; s < n; s++) {
            const off = -half + 0.9 + s * 1.6;
            if (alongX) {
              const px = cx + sign * (hwX[i] + 1.6);
              crosswalk.add(px - 0.9, px + 0.9, cz + off - 0.45, cz + off + 0.45, ROAD_Y + 0.012, true, 1);
            } else {
              const pz = cz + sign * (hwZ[j] + 1.6);
              crosswalk.add(cx + off - 0.45, cx + off + 0.45, pz - 0.9, pz + 0.9, ROAD_Y + 0.012, false, 1);
            }
          }
        };
        if (east) stripes(true, 1);
        if (west) stripes(true, -1);
        if (south) stripes(false, 1);
        if (north) stripes(false, -1);
      }
    }
  }
  const batchFor = (hw: number) => (hw >= 9 ? avenue : hw <= 4.5 ? junction : street);
  for (let j = 0; j <= NZ; j++) {
    for (let i = 0; i < NX; i++) {
      const x0 = xs[i] + hwX[i], x1 = xs[i + 1] - hwX[i + 1];
      const hw = hwZ[j];
      if (segH[j][i]) {
        batchFor(hw).add(x0, x1, zs[j] - hw, zs[j] + hw, ROAD_Y, true, 8);
        if (drivable(hw)) segments.push({ x: (xs[i] + xs[i + 1]) / 2, z: zs[j], dx: 1, dz: 0, len: xs[i + 1] - xs[i], hw });
        if (isRiver(i, j - 1) || isRiver(i, j)) {
          // bridge over the river: low railings along both edges that also keep cars on the deck
          for (const side of [-1, 1]) {
            const rz = zs[j] + side * (hw - 0.15);
            chunkOf(slabChunks, (x0 + x1) / 2, rz).box(x1 - x0, 0.9, 0.3, (x0 + x1) / 2, 0.45, rz, 0xb9b3a3);
            boxes.push({ minX: x0, maxX: x1, minZ: rz - 0.15, maxZ: rz + 0.15 });
          }
        }
        if (hw >= 11) chunkOf(slabChunks, (x0 + x1) / 2, zs[j]).box(x1 - x0, 0.25, 1.4, (x0 + x1) / 2, 0.125, zs[j], 0x8aa073); // highway median
      } else if (!sameGroup(i, j - 1, i, j)) {
        chunkOf(slabChunks, (x0 + x1) / 2, zs[j]).box(x1 - x0, SLAB_H, hw * 2, (x0 + x1) / 2, SLAB_H / 2, zs[j], PAVED); // pedestrian street
      }
    }
  }
  for (let i = 0; i <= NX; i++) {
    for (let j = 0; j < NZ; j++) {
      const z0 = zs[j] + hwZ[j], z1 = zs[j + 1] - hwZ[j + 1];
      const hw = hwX[i];
      if (segV[i][j]) {
        batchFor(hw).add(xs[i] - hw, xs[i] + hw, z0, z1, ROAD_Y, false, 8);
        if (drivable(hw)) segments.push({ x: xs[i], z: (zs[j] + zs[j + 1]) / 2, dx: 0, dz: 1, len: zs[j + 1] - zs[j], hw });
      } else if (!sameGroup(i - 1, j, i, j)) {
        chunkOf(slabChunks, xs[i], (z0 + z1) / 2).box(hw * 2, SLAB_H, z1 - z0, xs[i], SLAB_H / 2, (z0 + z1) / 2, PAVED);
      }
    }
  }
  const roadMaterials: THREE.MeshStandardMaterial[] = [];
  const roadMat = (tex: THREE.Texture) => { const m = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95 }); roadMaterials.push(m); return m; };
  for (const [batch, mat] of [
    [street, roadMat(roadTexture(false))],
    [avenue, roadMat(roadTexture(true))],
    [junction, roadMat(asphaltTexture())],
  ] as const) {
    const m = new THREE.Mesh(batch.geometry(), mat);
    m.receiveShadow = true;
    group.add(m);
  }
  const cwMesh = new THREE.Mesh(crosswalk.geometry(), new THREE.MeshStandardMaterial({ color: 0xf4f4f4, roughness: 0.9 }));
  cwMesh.receiveShadow = true;
  group.add(cwMesh);

  // ================================================================ sidewalk slabs (per district colour)
  const slabColor: Record<District, number> = {
    beach: 0xe9d6a0, harbor: 0xa7a7a4, oldtown: 0xd9d4c7, downtown: 0xd9d4c7,
    suburb: 0x9ccf86, park: 0x8fc77a, plaza: 0xd2cbb9, water: 0xe9d6a0, forest: 0x5f9a58,
  };
  const waterB = new MeshBuilder();
  const waterRects: BoxCollider[] = [];
  for (const lot of lots) {
    const lx = (lot.x0 + lot.x1) / 2, lz = (lot.z0 + lot.z1) / 2;
    if (!lot.river) chunkOf(slabChunks, lx, lz).box(lot.x1 - lot.x0, SLAB_H, lot.z1 - lot.z0, lx, SLAB_H / 2, lz, slabColor[lot.district]);
    if (lot.district === 'park') {
      // crossing footpaths
      const sb = chunkOf(slabChunks, lx, lz);
      sb.box(lot.x1 - lot.x0, 0.02, 2.4, lx, SLAB_H + 0.01, lz, 0xe3d8bc);
      sb.box(2.4, 0.02, lot.z1 - lot.z0, lx, SLAB_H + 0.01, lz, 0xe3d8bc);
    }
    if (lot.district === 'water') {
      const r = lot.rim ?? 0;
      if (lot.river) waterB.box(lot.x1 - lot.x0, 0.05, lot.z1 - lot.z0, lx, 0.0, lz, 0x2a9fd0);
      else waterB.box(lot.x1 - lot.x0 - r * 2, 0.05, lot.z1 - lot.z0 - r * 2, lx, SLAB_H + 0.03, lz, 0x2aa7d8);
      boxes.push({ minX: lot.x0 + r * 0.5, maxX: lot.x1 - r * 0.5, minZ: lot.z0 + r * 0.5, maxZ: lot.z1 - r * 0.5 }); // no driving into the water
      waterRects.push(lot.river ? { minX: lot.x0, maxX: lot.x1, minZ: lot.z0, maxZ: lot.z1 } : { minX: lot.x0 + r, maxX: lot.x1 - r, minZ: lot.z0 + r, maxZ: lot.z1 - r });
    }
  }
  // ---- paved sidewalk bands, curb stones and storm drains round the hard-surfaced lots
  {
    const paving = new QuadBatch(), grates = new QuadBatch();
    const BAND = 3, WY = SLAB_H + 0.012;
    for (const lot of lots) {
      if (!['downtown', 'oldtown', 'plaza', 'harbor', 'beach'].includes(lot.district) || lot.river) continue;
      const { x0, x1, z0, z1 } = lot;
      const lx = (x0 + x1) / 2, lz = (z0 + z1) / 2;
      paving.add(x0, x1, z0, z0 + BAND, WY, true, 3); paving.add(x0, x1, z1 - BAND, z1, WY, true, 3);
      paving.add(x0, x0 + BAND, z0 + BAND, z1 - BAND, WY, false, 3); paving.add(x1 - BAND, x1, z0 + BAND, z1 - BAND, WY, false, 3);
      const sb = chunkOf(slabChunks, lx, lz), curb = 0xb9b3a4;
      sb.box(x1 - x0, 0.1, 0.28, lx, SLAB_H + 0.04, z0 + 0.14, curb); sb.box(x1 - x0, 0.1, 0.28, lx, SLAB_H + 0.04, z1 - 0.14, curb);
      sb.box(0.28, 0.1, z1 - z0, x0 + 0.14, SLAB_H + 0.04, lz, curb); sb.box(0.28, 0.1, z1 - z0, x1 - 0.14, SLAB_H + 0.04, lz, curb);
      for (const f of [0.3, 0.72]) {
        grates.add(x0 + (x1 - x0) * f - 0.5, x0 + (x1 - x0) * f + 0.5, z0 - 0.75, z0 - 0.25, ROAD_Y + 0.01, true, 1);
        grates.add(x0 + (x1 - x0) * (1 - f) - 0.5, x0 + (x1 - x0) * (1 - f) + 0.5, z1 + 0.25, z1 + 0.75, ROAD_Y + 0.01, true, 1);
      }
    }
    const pm = new THREE.Mesh(paving.geometry(), new THREE.MeshStandardMaterial({ map: pavingTexture(), roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
    pm.receiveShadow = true; group.add(pm);
    const gm = new THREE.Mesh(grates.geometry(), new THREE.MeshStandardMaterial({ map: grateTexture(), roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
    gm.receiveShadow = true; group.add(gm);
  }
  const waterMesh = new THREE.Mesh(waterB.build(), paletteMaterial({ roughness: 0.3, metalness: 0.1 }));
  waterMesh.receiveShadow = true;
  group.add(waterMesh);
  // soft bright streaks drifting over the water (a second, additive layer on the same shape, a hair above it; the pattern comes from the world position)
  const waterShimmer = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending,
    uniforms: { time: { value: 0 } },
    vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform float time; varying vec3 vW;
      void main(){
        float a = sin(vW.x * 0.33 + time * 0.8 + sin(vW.z * 0.21 + time * 0.5) * 1.6);
        float b = sin(vW.z * 0.41 - time * 0.65 + sin(vW.x * 0.27 - time * 0.4) * 1.4);
        float s = smoothstep(0.62, 0.95, a * b * 0.5 + 0.5 * (a + b) * 0.5);
        gl_FragColor = vec4(vec3(0.75, 0.92, 1.0) * s * 0.22, 1.0);
      }`,
  });
  const shimmerMesh = new THREE.Mesh(waterMesh.geometry, waterShimmer);
  shimmerMesh.position.y = 0.04; shimmerMesh.frustumCulled = false; shimmerMesh.renderOrder = 1;
  group.add(shimmerMesh);
  for (const sb of slabChunks.values()) {
    const m = new THREE.Mesh(sb.build(), worldMaterial());
    m.receiveShadow = true;
    group.add(m);
  }

  setDistrictMap(lots, bounds.minX, bounds.minZ, bounds.maxX, bounds.maxZ);

  // ================================================================ buildings
  const tex = windowTextures();
  const windowMaterial = patchSurface(new THREE.MeshStandardMaterial({
    vertexColors: true, flatShading: true, roughness: 0.85,
    map: tex.map, emissiveMap: tex.emissive, emissive: new THREE.Color(0xffffff), emissiveIntensity: 0,
  }));
  let bld = new MeshBuilder();
  const TILE_W = 8;
  const TILE_H = 7;
  const WALL_UV = 0.02;

  /** A building box. Side faces get a window grid; top/bottom use plain wall color. */
  const building = (w: number, h: number, d: number, x: number, y0: number, z: number, color: number, windows = true) => {
    const g = bld.box(w, h, d, x, y0 + h / 2, z, color);
    const uv = g.attributes.uv as THREE.BufferAttribute;
    const nrm = g.attributes.normal as THREE.BufferAttribute;
    for (let n = 0; n < uv.count; n++) {
      const ny = nrm.getY(n);
      if (!windows || Math.abs(ny) > 0.5) uv.setXY(n, WALL_UV, WALL_UV);
      else {
        const faceW = Math.abs(nrm.getX(n)) > 0.5 ? d : w;
        uv.setXY(n, uv.getX(n) * (faceW / TILE_W), uv.getY(n) * (h / TILE_H));
      }
    }
    return g;
  };
  const plain = (w: number, h: number, d: number, x: number, y: number, z: number, color: number) =>
    building(w, h, d, x, y - h / 2, z, color, false);
  /** A plain-coloured cylinder (UVs parked on the wall texel so the window texture doesn't show). */
  const plainCyl = (rTop: number, rBot: number, h: number, x: number, y: number, z: number, color: number) => {
    const g = bld.cylinder(rTop, rBot, h, 16, x, y, z, color);
    const uv = g.attributes.uv as THREE.BufferAttribute;
    for (let n = 0; n < uv.count; n++) uv.setXY(n, WALL_UV, WALL_UV);
  };
  const addBoxCollider = (x: number, z: number, w: number, d: number): BoxCollider => {
    const bx = { minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2 };
    boxes.push(bx);
    return bx;
  };

  const signs: { x: number; z: number; dirX: number; dirZ: number; w: number; idx: number }[] = [];
  let signCount = 0;
  const addSign = (x: number, z: number, dirX: number, dirZ: number, w: number) => {
    if (signCount >= 36) return;
    signs.push({ x, z, dirX, dirZ, w: Math.min(5.6, w * 0.7), idx: signCount % SIGN_TEXTS.length });
    signCount++;
  };

  const awning = (cx: number, cz: number, dirX: number, dirZ: number, len: number) => {
    const color = pick(AWNINGS);
    const strips = 6;
    const sl = len / strips;
    for (let s = 0; s < strips; s++) {
      const off = -len / 2 + sl * (s + 0.5);
      const c = s % 2 === 0 ? color : 0xffffff;
      if (dirZ !== 0) bld.rotatedBox(sl, 0.12, 2.2, cx + off, 3.7, cz + dirZ * 1.0, dirZ * 0.38, 0, 0, c);
      else bld.rotatedBox(2.2, 0.12, sl, cx + dirX * 1.0, 3.7, cz + off, 0, 0, -dirX * 0.38, c);
    }
  };
  const shade = (c: number, f: number): number => {
    const r = Math.min(255, Math.round(((c >> 16) & 255) * f)), g = Math.min(255, Math.round(((c >> 8) & 255) * f)), b = Math.min(255, Math.round((c & 255) * f));
    return (r << 16) | (g << 8) | b;
  };
  /**
   * Architectural trim for one block of a building: a dark plinth at the foot (ground blocks only), a stone cornice at the top,
   * pilasters up the corners, and a string course every few floors. All of it hugs the footprint so colliders stay valid.
   */
  const trim = (w: number, h: number, d: number, x: number, y0: number, z: number, color: number, ground: boolean) => {
    const keep = bld; bld = chunkOf(detChunks, x, z);
    const light = shade(color, 1.18), dark = shade(color, 0.62);
    if (ground) plain(w + 0.3, 1.0, d + 0.3, x, y0 + 0.5, z, dark);
    plain(w + 0.5, 0.4, d + 0.5, x, y0 + h - 0.2, z, light);
    plain(w + 0.3, 0.2, d + 0.3, x, y0 + h - 0.5, z, dark);
    if (w > 5 && d > 5 && h > 6) for (const sx of [-1, 1]) for (const sz of [-1, 1]) plain(0.5, h - 0.4, 0.5, x + sx * (w / 2), y0 + h / 2, z + sz * (d / 2), light);
    for (let yy = TILE_H * 2; yy < h - 2; yy += TILE_H * 2) plain(w + 0.2, 0.22, d + 0.2, x, y0 + yy, z, light);
    bld = keep;
  };
  /** A glowing box (neon): UVs parked on a lit window texel so the night emissive map lights it. */
  const neon = (w: number, h: number, d: number, x: number, y: number, z: number, color: number) => {
    const g = bld.box(w, h, d, x, y, z, color);
    const uv = g.attributes.uv as THREE.BufferAttribute;
    for (let n = 0; n < uv.count; n++) uv.setXY(n, 0.234, 0.766);
  };
  /** A shop front on the ground floor of one face: a frame, a glass door and display windows, a step and a little lamp. */
  const shopFront = (x: number, z: number, w: number, d: number, dirX: number, dirZ: number, color: number) => {
    const keep = bld; bld = chunkOf(detChunks, x, z);
    const frame = shade(color, 0.55), glass = 0x35506b, span = dirZ !== 0 ? w : d;
    const along = (o: number, y: number, ww: number, hh: number, dd: number, c: number) => {
      if (dirZ !== 0) plain(ww, hh, dd, x + o, y, z + dirZ * (d / 2 + dd / 2 - 0.02), c);
      else plain(dd, hh, ww, x + dirX * (w / 2 + dd / 2 - 0.02), y, z + o, c);
      bld = keep;
  };
    const winW = Math.min(3.4, span * 0.26);
    for (const s of [-1, 1]) {
      const o = s * Math.min(span * 0.28, 5);
      along(o, 1.75, winW + 0.3, 2.1, 0.14, frame);
      along(o, 1.75, winW, 1.8, 0.2, glass);
      along(o, 0.9, winW + 0.3, 0.12, 0.34, 0xe9e4d6); // sill
    }
    along(0, 1.3, 1.6, 2.6, 0.16, frame);
    along(0, 1.25, 1.2, 2.4, 0.22, glass);
    along(0, 0.1, 2.2, 0.2, 0.7, 0xb9b4a8); // step
    {
      // a neon strip over the door and one over each window, and a door lamp
      const neonCol = [0xff5db1, 0x35e0ff, 0x7dff6a, 0xffb347][Math.floor(rng() * 4)];
      const nd = (o: number, y: number, ww: number, hh: number, dd: number, c: number) => {
        if (dirZ !== 0) neon(ww, hh, dd, x + o, y, z + dirZ * (d / 2 + dd / 2 - 0.02), c);
        else neon(dd, hh, ww, x + dirX * (w / 2 + dd / 2 - 0.02), y, z + o, c);
      };
      nd(0, 3.05, 2.2, 0.1, 0.12, neonCol);
      for (const s of [-1, 1]) nd(s * Math.min(span * 0.28, 5), 2.85, winW, 0.07, 0.12, neonCol);
      nd(1.45, 2.3, 0.18, 0.18, 0.3, 0xffe9a6);
    }
  };
  /** A zig-zag steel fire escape on one face: a landing and railing per floor, with a sloped stair between landings. */
  const fireEscape = (x: number, z: number, w: number, d: number, h: number, dirX: number, dirZ: number) => {
    const keep = bld; bld = chunkOf(detChunks, x, z);
    const steel = 0x3a3d46, FL = 3.5, floors = Math.min(5, Math.floor((h - 3) / FL));
    const span = dirZ !== 0 ? w : d;
    const along = rand(-span * 0.25, span * 0.25);
    const put = (o: number, y: number, ww: number, hh: number, dd: number, c: number) => {
      if (dirZ !== 0) plain(ww, hh, dd, x + along + o, y, z + dirZ * (d / 2 + dd / 2), c);
      else plain(dd, hh, ww, x + dirX * (w / 2 + dd / 2), y, z + along + o, c);
    };
    for (let f = 1; f <= floors; f++) {
      const y = f * FL + 0.4;
      put(0, y, 2.4, 0.08, 1.2, steel);
      put(0, y + 0.55, 2.4, 0.05, 0.05, steel);
      put(-1.17, y + 0.5, 0.05, 1.0, 1.2, steel); put(1.17, y + 0.5, 0.05, 1.0, 1.2, steel);
      put(0, y + 0.5, 2.4, 0.05, 0.05, steel);
      if (f < floors) {
        const sgn = f % 2 ? 1 : -1, slope = Math.atan2(FL, 2.0), len = Math.hypot(FL, 2.0);
        if (dirZ !== 0) bld.rotatedBox(len, 0.06, 0.6, x + along, y + FL / 2, z + dirZ * (d / 2 + 0.7), 0, 0, sgn * slope, steel);
        else bld.rotatedBox(0.6, 0.06, len, x + dirX * (w / 2 + 0.7), y + FL / 2, z + along, -sgn * slope, 0, 0, steel);
      }
    }
    bld = keep;
  };
  /** A railing round the edge of a flat roof. */
  const roofRail = (x: number, z: number, w: number, d: number, top: number) => {
    const keep = bld; bld = chunkOf(detChunks, x, z);
    const c = 0x6b7280;
    plain(w, 0.05, 0.05, x, top + 0.9, z + d / 2 - 0.2, c); plain(w, 0.05, 0.05, x, top + 0.9, z - d / 2 + 0.2, c);
    plain(0.05, 0.05, d, x + w / 2 - 0.2, top + 0.9, z, c); plain(0.05, 0.05, d, x - w / 2 + 0.2, top + 0.9, z, c);
    plain(w, 0.04, 0.04, x, top + 0.45, z + d / 2 - 0.2, c); plain(w, 0.04, 0.04, x, top + 0.45, z - d / 2 + 0.2, c);
    for (let p = -w / 2 + 0.2; p <= w / 2; p += 2.5) { plain(0.06, 0.9, 0.06, x + p, top + 0.45, z + d / 2 - 0.2, c); plain(0.06, 0.9, 0.06, x + p, top + 0.45, z - d / 2 + 0.2, c); }
    bld = keep;
  };
  /** Things on a flat roof: a stair bulkhead, vents, an antenna, solar panels, a water tank or a satellite dish. */
  const roofKit = (x: number, z: number, w: number, d: number, top: number) => {
    const keep = bld; bld = chunkOf(detChunks, x, z);
    const sp = (f: number) => (rng() - 0.5) * f;
    const n = 1 + Math.floor(rng() * 3);
    for (let i = 0; i < n; i++) {
      const px = x + sp(w * 0.55), pz = z + sp(d * 0.55);
      const k = Math.floor(rng() * 5);
      if (k === 0) { plain(2.4, 2.2, 2.2, px, top + 1.1, pz, 0xb7bcc7); plain(0.9, 1.6, 0.1, px, top + 0.8, pz + 1.15, 0x3c4a6b); }
      else if (k === 1) { plainCyl(0.25, 0.25, 1.6, px, top + 0.8, pz, 0x8d95a3); plainCyl(0.45, 0.25, 0.3, px, top + 1.7, pz, 0x8d95a3); }
      else if (k === 2) { plainCyl(0.06, 0.06, 5, px, top + 2.5, pz, 0x6b7280); plain(0.2, 0.2, 0.2, px, top + 5.1, pz, 0xff4d4d); plain(1.4, 0.05, 0.05, px, top + 4.2, pz, 0x6b7280); }
      else if (k === 3) { for (let j = 0; j < 3; j++) bld.rotatedBox(2.0, 0.08, 1.2, px + j * 2.2 - 2.2, top + 0.55, pz, -0.5, 0, 0, 0x27406b); }
      else { for (const lx of [-0.9, 0.9]) for (const lz of [-0.9, 0.9]) plain(0.15, 1.6, 0.15, px + lx, top + 0.8, pz + lz, 0x5a4632); plainCyl(1.2, 1.2, 1.8, px, top + 2.5, pz, 0x9a6b44); plainCyl(0.1, 1.3, 0.7, px, top + 3.7, pz, 0x6b4a2e); }
    }
    bld = keep;
  };
  const roofExtras = (x: number, z: number, w: number, d: number, h: number) => {
    plain(w + 0.5, 0.55, d + 0.5, x, h + 0.55, z, 0xece6d8); // parapet trim
    if (rng() < 0.8) plain(1.8, 1.0, 1.4, x + rand(-w / 3, w / 3), h + 1.05, z + rand(-d / 3, d / 3), 0x9aa0ad); // AC unit
  };
  /** A suburban house with a pitched roof (a box whose top edge is collapsed into a ridge). */
  const homes: Spot[] = [];
  const house = (x: number, z: number, w: number, d: number, dirZ: number) => {
    if (homes.length < 4) homes.push({ x, z: z + dirZ * (d / 2 + 2.6), door: { x, z: z + dirZ * (d / 2 + 2.6), h: dirZ > 0 ? Math.PI : 0 } });
    const h = rand(3.6, 4.6);
    building(w, h, d, x, 0, z, pick(HOUSE_COLORS));
    const rh = rand(2.2, 3.0);
    bld.box(w + 0.8, rh, d + 0.8, x, h + rh / 2, z, pick(ROOF_COLORS), (p) => {
      for (let n = 0; n < p.count; n++) if (p.getY(n) > 0) p.setX(n, 0);
    });
    plain(1.1, 2.1, 0.2, x + rand(-w / 4, w / 4), 2.1, z + dirZ * (d / 2 + 0.05), 0x6b4a2e); // front door
    plain(0.5, 2.6, 0.5, x + w / 2 - 1, h + 3.1, z, 0xb08968);                                  // chimney
    const keepB = bld; bld = chunkOf(detChunks, x, z);
    plain(0.7, 0.3, 0.7, x + w / 2 - 1, h + rh + 0.9, z, 0x6b5a4a);                             // chimney cap
    houseDetail(x, z, w, d, h, rh, dirZ);
    plain(w + 0.3, 0.7, d + 0.3, x, 0.35, z, 0x8a8f99);                                          // stone foundation
    // a porch over the front door: slab, roof, two posts, steps
    const fz = z + dirZ * (d / 2);
    plain(3.2, 0.25, 1.8, x, 0.3, fz + dirZ * 0.9, 0xcfc8b8);
    plain(3.6, 0.2, 2.2, x, 2.9, fz + dirZ * 1.0, 0x6b4a3e);
    for (const sx of [-1.4, 1.4]) plain(0.18, 2.6, 0.18, x + sx, 1.6, fz + dirZ * 1.8, 0xffffff);
    plain(1.6, 0.18, 0.5, x, 0.12, fz + dirZ * 2.2, 0xb9b4a8);
    // windows with shutters on both long faces and the sides
    for (const wx of [-w * 0.3, w * 0.3]) for (const f of [1, -1]) {
      const wz = z + f * (d / 2 + 0.05);
      if (f === dirZ && Math.abs(wx) < 2) continue;
      plain(1.5, 1.3, 0.12, x + wx, 2.5, wz, 0xffffff);
      plain(1.2, 1.0, 0.16, x + wx, 2.5, wz + f * 0.02, 0x4b6a8a);
      for (const s of [-1, 1]) plain(0.35, 1.2, 0.1, x + wx + s * 0.95, 2.5, wz + f * 0.04, 0x3f6b4a);
    }
    for (const sx of [-1, 1]) { plain(0.12, 1.3, 1.5, x + sx * (w / 2 + 0.05), 2.5, z, 0xffffff); plain(0.16, 1.0, 1.2, x + sx * (w / 2 + 0.05), 2.5, z, 0x4b6a8a); }
    // a garage door and a short drive
    plain(2.6, 2.1, 0.12, x - w * 0.32, 1.1, z - dirZ * (d / 2 + 0.04), 0xd9d9de);
    for (let g = 0; g < 4; g++) plain(2.6, 0.06, 0.14, x - w * 0.32, 0.5 + g * 0.5, z - dirZ * (d / 2 + 0.05), 0xaeb2bd);
    // a picket fence along the front of the garden, a mailbox and a bush
    const gz = z + dirZ * (d / 2 + 3.4);
    for (let p = -w / 2 - 1; p <= w / 2 + 1; p += 0.7) { if (Math.abs(p) < 1.4) continue; plain(0.12, 0.9, 0.08, x + p, 0.45, gz, 0xffffff); }
    plain(w + 2.4, 0.08, 0.06, x, 0.7, gz, 0xffffff);
    plain(0.08, 1.1, 0.08, x + 2.4, 0.55, gz + dirZ * 0.7, 0x5a4632); plain(0.4, 0.3, 0.25, x + 2.4, 1.2, gz + dirZ * 0.7, 0x2e5fa8);
    for (const sx of [-1, 1]) plainCyl(0.5, 0.65, 0.8, x + sx * (w / 2 - 0.5), 0.4, fz + dirZ * 0.7, 0x2f7a3b);
    bld = keepB;
    addBoxCollider(x, z, w, d).h = h + rh + 1;
  };

  // ================================================================ facade details per style (all from a position hash, so the town's random layout is untouched)
  const hsh = (x: number, z: number, k: number): number => { const s = Math.sin(x * 12.9898 + z * 78.233 + k * 37.719) * 43758.5453; return s - Math.floor(s); };
  /** A placer on one face of a block: `o` along the face, `y` height, `out` how far the middle of the part is in front of the wall. */
  const faceOf = (x: number, z: number, w: number, d: number, dirX: number, dirZ: number) => (o: number, y: number, ww: number, hh: number, dd: number, c: number, out = 0, glow = false) => {
    const keep = bld; bld = chunkOf(detChunks, x, z);
    const put = glow ? neon : plain;
    if (dirZ !== 0) put(ww, hh, dd, x + o, y, z + dirZ * (d / 2 + dd / 2 + out), c);
    else put(dd, hh, ww, x + dirX * (w / 2 + dd / 2 + out), y, z + o, c);
    bld = keep;
  };
  /** What kind of shop a street-level front is (bakery, cafe, florist, newsstand): sidewalk goods, a blade sign and a lamp, so no two fronts look alike. */
  const shopStyle = (x: number, z: number, w: number, d: number, dirX: number, dirZ: number, color: number) => {
    const f = faceOf(x, z, w, d, dirX, dirZ);
    const span = dirZ !== 0 ? w : d;
    const kind = Math.floor(hsh(x, z, 1) * 4);
    const G0 = SLAB_H;
    const wood = 0x8a6a45, dark = 0x3a2f28;
    const reach = Math.min(span * 0.28, 5);
    if (kind === 0) {
      // a bakery: a chalkboard, bread crates and a striped bread-basket by each window
      f(-reach - 2.1, G0 + 0.55, 0.7, 1.1, 0.06, 0x2b3a36, 0.4); f(-reach - 2.1, G0 + 0.85, 0.5, 0.06, 0.07, 0xf2f2f2, 0.4); f(-reach - 2.1, G0 + 0.6, 0.5, 0.06, 0.07, 0xf2f2f2, 0.4);
      for (let i = 0; i < 3; i++) { f(reach + 2.0 + i * 0.5, G0 + 0.25, 0.45, 0.5, 0.45, wood, 0.55); f(reach + 2.0 + i * 0.5, G0 + 0.55, 0.38, 0.14, 0.38, [0xd9a45b, 0xc98a3f, 0xe8c27a][i], 0.55); }
      f(0, 3.35, 1.8, 0.45, 0.08, 0xf2e6c8, 0.02); f(0, 3.35, 1.5, 0.3, 0.1, 0xb5651d, 0.02);   // a bread board sign
    } else if (kind === 1) {
      // a cafe: two round tables and chairs on the pavement, a small parasol
      for (const s of [-1, 1]) {
        const o = s * (reach + 1.4);
        f(o, G0 + 0.72, 0.8, 0.06, 0.8, 0xeeeeee, 1.0); f(o, G0 + 0.36, 0.1, 0.72, 0.1, dark, 1.0);
        f(o - 0.65, G0 + 0.45, 0.4, 0.06, 0.4, 0xb5651d, 1.0); f(o + 0.65, G0 + 0.45, 0.4, 0.06, 0.4, 0xb5651d, 1.0);
        f(o - 0.65, G0 + 0.22, 0.06, 0.44, 0.06, dark, 1.0); f(o + 0.65, G0 + 0.22, 0.06, 0.44, 0.06, dark, 1.0);
        f(o - 0.8, G0 + 0.8, 0.06, 0.7, 0.4, 0xb5651d, 1.0); f(o + 0.8, G0 + 0.8, 0.06, 0.7, 0.4, 0xb5651d, 1.0);
      }
      f(reach + 1.4, G0 + 2.0, 0.07, 2.0, 0.07, dark, 1.0); f(reach + 1.4, G0 + 2.9, 2.2, 0.1, 2.2, color, 1.0);
    } else if (kind === 2) {
      // a florist: buckets of flowers lined up under the windows and a hanging basket
      for (let i = 0; i < 6; i++) {
        const o = (i < 3 ? -1 : 1) * (reach + (i % 3) * 0.55 - 0.5);
        f(o, G0 + 0.22, 0.4, 0.44, 0.4, 0x5b7d8a, 0.5);
        f(o, G0 + 0.58, 0.34, 0.3, 0.34, [0xe85a4f, 0xf2a73b, 0xf4a7b9, 0xffe36a, 0xd8c2f0, 0xffffff][i], 0.5);
      }
      f(1.4, 3.0, 0.5, 0.3, 0.5, 0x2f7a3b, 0.2); f(1.4, 3.2, 0.1, 0.4, 0.04, 0x555a66, 0.2);
    } else {
      // a newsstand corner: a magazine rack, a newspaper box and a bench
      f(-reach - 1.9, G0 + 0.9, 1.2, 1.8, 0.4, 0x4a5a6a, 0.45);
      for (let r = 0; r < 4; r++) f(-reach - 1.9, G0 + 0.45 + r * 0.38, 1.0, 0.28, 0.06, [0xe85a4f, 0xf2a73b, 0x2f7fd1, 0xffffff][r], 0.67);
      f(reach + 1.8, G0 + 0.5, 0.5, 1.0, 0.45, 0xd33a3a, 0.5); f(reach + 1.8, G0 + 0.78, 0.38, 0.3, 0.02, 0xf2f2f2, 0.75);
      f(reach + 3.0, G0 + 0.45, 1.5, 0.08, 0.5, wood, 0.5); f(reach + 3.0, G0 + 0.8, 1.5, 0.5, 0.08, wood, 0.28);
    }
    // all of them: a hanging blade sign, a wall lamp each side of the door, and a drain pipe at the corner
    f(span * 0.36, 3.4, 0.08, 0.9, 0.9, shade(color, 0.5), 0.0);
    f(span * 0.36, 3.4, 0.05, 0.65, 0.7, 0xfff3d0, 0.45, true);
    for (const s of [-1, 1]) { f(s * 1.2, 2.55, 0.16, 0.26, 0.2, 0xffe9a6, 0.0, true); f(s * 1.2, 2.45, 0.05, 0.2, 0.05, dark, 0.0); }
    f(-span / 2 + 0.2, 4.0, 0.12, 8, 0.12, 0x5d6370, 0.0);
  };
  /** The upper floors of an old-town block: planter boxes with flowers under some windows, small balconies and an AC unit on the wall. */
  const oldTownDetail = (x: number, z: number, w: number, d: number, h: number, dirX: number, dirZ: number) => {
    const f = faceOf(x, z, w, d, dirX, dirZ);
    const span = dirZ !== 0 ? w : d;
    const floors = Math.min(3, Math.floor((h - 5) / 3.5));
    for (let fl = 1; fl <= floors; fl++) {
      const y = fl * 3.5 + 1.6;
      for (let i = 0; i < 3; i++) {
        const o = (i - 1) * span * 0.28;
        const k = hsh(x + fl, z + i, 3);
        if (k < 0.35) { f(o, y, 2.0, 0.24, 0.4, 0x7a4a2e, 0.0); f(o, y + 0.26, 1.8, 0.24, 0.3, [0x2f7a3b, 0xe85a4f, 0xf4a7b9, 0xffe36a][Math.floor(hsh(x, z + i, fl) * 4)], 0.0); }
        else if (k < 0.55 && fl > 1) { f(o, y - 0.25, 2.2, 0.14, 1.0, 0xd8d2c4, 0.0); for (let r = -1; r <= 1; r += 0.5) f(o + r * 0.95, y + 0.25, 0.06, 0.9, 0.06, 0x2a2d35, 0.9); f(o, y + 0.7, 2.2, 0.06, 0.06, 0x2a2d35, 0.9); }
        else if (k > 0.85) { f(o + 0.3, y - 0.2, 0.9, 0.6, 0.55, 0x9aa0ad, 0.0); }
      }
    }
    // laundry line across a gap on the top floor of some blocks
    if (floors >= 2 && hsh(x, z, 9) < 0.4) { f(0, h - 2.0, span * 0.5, 0.04, 0.04, 0x555a66, 0.4); for (let i = -2; i <= 2; i++) f(i * span * 0.1, h - 2.4, 0.5, 0.7, 0.04, [0xe85a4f, 0xffffff, 0x2f7fd1, 0xf2a73b, 0xffe36a][i + 2], 0.4); }
  };
  /** A lobby for the towers: a canopy, a revolving door, a name plate with a lit bar, and vertical fins up the front. */
  const towerDetail = (x: number, z: number, w: number, d: number, h: number, dirX: number, dirZ: number, color: number) => {
    const f = faceOf(x, z, w, d, dirX, dirZ);
    const span = dirZ !== 0 ? w : d;
    const metal = 0x8a909c, glass = 0x2c4660;
    f(0, 3.9, Math.min(span * 0.5, 7), 0.18, 2.6, 0x3a4150, 0.3);                       // canopy
    for (const s of [-1, 1]) f(s * Math.min(span * 0.25, 3.4), 2.0, 0.14, 3.9, 0.14, metal, 2.2); // its posts
    f(0, 1.4, 2.6, 2.7, 0.2, glass, 0.0); f(0, 1.4, 0.12, 2.7, 0.24, metal, 0.0);     // glass doors
    f(0, 4.5, Math.min(span * 0.4, 6), 0.7, 0.2, 0x1d2230, 0.02); f(0, 4.5, Math.min(span * 0.34, 5), 0.12, 0.24, 0xcfe8ff, 0.02, true);
    for (const s of [-1, 1]) f(s * (Math.min(span * 0.25, 3.4) + 1.3), 0.5, 0.9, 1.0, 0.9, 0x6b7280, 1.0);   // stone planters
    // fins: thin vertical ribs every few metres on the upper face
    const top = Math.min(h - 1, 40);
    for (let o = -span / 2 + 2; o < span / 2 - 1; o += 3.2) f(o, 5 + (top - 5) / 2, 0.2, top - 5, 0.35, shade(color, 0.85), 0.0);
    // a band of dark spandrel at every fourth floor
    for (let yy = 14; yy < top; yy += 14) f(0, yy, span - 0.4, 0.5, 0.22, shade(color, 0.55), 0.0);
  };
  /** A harbor warehouse: roll-up doors with ribs, a loading dock, pipes, and floodlights. */
  const warehouseDetail = (x: number, z: number, w: number, d: number, h: number, dirX: number, dirZ: number) => {
    const f = faceOf(x, z, w, d, dirX, dirZ);
    const span = dirZ !== 0 ? w : d;
    const n = Math.max(1, Math.min(3, Math.floor(span / 9)));
    for (let i = 0; i < n; i++) {
      const o = (i - (n - 1) / 2) * 8;
      f(o, 2.1, 4.2, 4.2, 0.14, 0x9aa5b4, 0.0);
      for (let r = 0; r < 8; r++) f(o, 0.45 + r * 0.5, 4.2, 0.06, 0.18, 0x7a8494, 0.0);
      f(o, 4.55, 4.5, 0.25, 0.3, 0x5d6370, 0.0);
      f(o, 0.45, 4.6, 0.9, 1.6, 0xb9b4a8, 0.2);                                      // dock slab
      f(o + 2.5, 4.9, 0.3, 0.2, 0.4, 0xfff0b0, 0.2, true);
    }
    f(0, h - 1.6, span - 1, 0.5, 0.22, 0xf2b01e, 0.0);                              // safety stripe
    f(-span / 2 + 0.6, h / 2, 0.2, h, 0.2, 0x6b7280, 0.1);
    f(span / 2 - 0.6, h / 2, 0.2, h * 0.7, 0.2, 0x6b7280, 0.1);
    f(0, h - 0.5, span * 0.6, 0.2, 0.2, 0x6b7280, 0.2);
  };
  /** A beach shack: surfboards in a rack, a parasol, a buoy and a striped cooler on the sand side. */
  const beachDetail = (x: number, z: number, w: number, d: number, dirX: number, dirZ: number) => {
    const f = faceOf(x, z, w, d, dirX, dirZ);
    const span = dirZ !== 0 ? w : d;
    for (let i = 0; i < 4; i++) f(-span * 0.3 + i * 0.4, 1.2, 0.3, 2.4, 0.08, [0xe85a4f, 0x2f7fd1, 0xffe36a, 0x2fb87a][i], 0.55);
    f(-span * 0.3 + 0.6, 0.15, 1.8, 0.3, 0.1, 0x8a6a45, 0.5);
    f(span * 0.3, 1.2, 0.08, 2.4, 0.08, 0xffffff, 1.6); f(span * 0.3, 2.45, 2.6, 0.1, 2.6, 0xe85a4f, 1.6); f(span * 0.3, 2.4, 1.3, 0.1, 1.3, 0xffffff, 1.6);
    f(span * 0.3, 0.3, 0.9, 0.6, 0.6, 0x2f7fd1, 2.2); f(span * 0.3, 0.64, 0.95, 0.08, 0.65, 0xffffff, 2.2);
    f(span * 0.18, 3.5, 0.6, 0.6, 0.12, 0xf2f2f2, 0.0); f(span * 0.18, 3.5, 0.3, 0.3, 0.14, 0xe85a4f, 0.02);
  };
  /** Extras for a suburban house: a dormer, flower beds, a lamp, bins, a bird house and a doormat. */
  const houseDetail = (x: number, z: number, w: number, d: number, h: number, rh: number, dirZ: number) => {
    const keep = bld; bld = chunkOf(detChunks, x, z);
    const fz = z + dirZ * (d / 2);
    plain(1.6, 1.2, 0.9, x - w * 0.25, h + rh * 0.55, fz - dirZ * 0.5, 0xffffff); plain(1.1, 0.8, 0.12, x - w * 0.25, h + rh * 0.55, fz - dirZ * 0.02, 0x4b6a8a); plain(1.9, 0.15, 1.1, x - w * 0.25, h + rh * 0.55 + 0.65, fz - dirZ * 0.5, 0x6b4a3e);
    for (const s of [-1, 1]) { plain(1.4, 0.35, 0.5, x + s * (w * 0.22 + 0.8), 0.35, fz + dirZ * 0.4, 0x7a4a2e); plain(1.2, 0.3, 0.4, x + s * (w * 0.22 + 0.8), 0.7, fz + dirZ * 0.4, [0xe85a4f, 0xf4a7b9, 0xffe36a][Math.floor(hsh(x, z, s + 5) * 3)]); }
    plain(0.18, 0.3, 0.18, x + 1.5, 2.2, fz + dirZ * 0.1, 0xffe9a6);
    plain(0.5, 0.8, 0.5, x - w / 2 + 0.6, 0.5, z - dirZ * (d / 2 + 0.5), 0x3a6b4a); plain(0.5, 0.8, 0.5, x - w / 2 + 1.3, 0.5, z - dirZ * (d / 2 + 0.5), 0x2f3a4f);
    plain(1.0, 0.04, 0.6, x, 0.17, fz + dirZ * 0.4, 0x7a2a2a);
    plain(0.4, 0.4, 0.4, x + w / 2 - 0.6, 2.2, fz - dirZ * 0.2, 0xffffff);
    bld = keep;
  };

  const storefronts: World['storefronts'] = [];
  const roofCands: { box: BoxCollider; h: number; x: number; z: number; w: number; d: number; nx: number; nz: number; off: number }[] = [];
  const downtownCx = W * 0.5, downtownCz = D * 0.4;
  for (const lot of lots) {
    const lx = (lot.x0 + lot.x1) / 2, lz = (lot.z0 + lot.z1) / 2;
    bld = chunkOf(bldChunks, lx, lz);
    const inset = 3;
    const fx0 = lot.x0 + inset, fx1 = lot.x1 - inset, fz0 = lot.z0 + inset, fz1 = lot.z1 - inset;
    const fw = fx1 - fx0, fd = fz1 - fz0;
    const cx = (fx0 + fx1) / 2, cz = (fz0 + fz1) / 2;

    switch (lot.district) {
      case 'downtown': {
        const dist = Math.hypot(lx - downtownCx, lz - downtownCz) / (W * 0.5);
        const heightScale = Math.max(0.42, 1.4 - dist * 1.5);
        const split = fw > 24 && rng() < 0.3;
        const towers = split
          ? [{ x: fx0 + fw * 0.25, z: cz, w: fw * 0.46, d: fd }, { x: fx0 + fw * 0.75, z: cz, w: fw * 0.46, d: fd }]
          : [{ x: cx, z: cz, w: fw, d: fd }];
        for (const t of towers) {
          const color = pick(PASTELS);
          let y = 0;
          const h1 = rand(14, 26) * heightScale;
          building(t.w, h1, t.d, t.x, y, t.z, color);
          trim(t.w, h1, t.d, t.x, y, t.z, color, true);
          const sdz = rng() < 0.5 ? -1 : 1;
          shopFront(t.x, t.z, t.w, t.d, 0, sdz, color);
          shopStyle(t.x, t.z, t.w, t.d, 0, sdz, color);
          towerDetail(t.x, t.z, t.w, t.d, h1, 0, sdz, color);
          storefronts.push({ x: t.x, z: t.z, w: t.w, d: t.d, dirX: 0, dirZ: sdz });
          const towerBox = addBoxCollider(t.x, t.z, t.w, t.d);
          y += h1;
          const h2 = rand(12, 34) * heightScale;
          building(t.w * 0.8, h2, t.d * 0.8, t.x, y, t.z, color);
          trim(t.w * 0.8, h2, t.d * 0.8, t.x, y, t.z, color, false);
          y += h2;
          if (heightScale > 0.8 && rng() < 0.75) {
            const h3 = rand(10, 26) * heightScale;
            building(t.w * 0.55, h3, t.d * 0.55, t.x, y, t.z, color);
            trim(t.w * 0.55, h3, t.d * 0.55, t.x, y, t.z, color, false);
            y += h3;
          }
          plain(t.w * 0.3, 2.2, t.d * 0.3, t.x, y + 2.2, t.z, 0x9aa0ad);
          if (t.w * 0.3 > 2) roofKit(t.x, t.z, t.w * 0.4, t.d * 0.4, y + 0.1);
          plainCyl(0.07, 0.07, 6, t.x, y + 4.4 + 3, t.z, 0x6b7280);
          plain(0.22, 0.22, 0.22, t.x, y + 10.5, t.z, 0xff3b3b);
          towerBox.h = y + 4.4;
        }
        break;
      }
      case 'oldtown': {
        const alongX = fw >= fd;
        const n = fw * fd > 700 ? 2 : 1;
        for (let s = 0; s < n; s++) {
          const gap = 0.6;
          const w = alongX ? (fw - gap * (n - 1)) / n : fw;
          const d = alongX ? fd : (fd - gap * (n - 1)) / n;
          const x = alongX ? fx0 + w / 2 + s * (w + gap) : cx;
          const z = alongX ? cz : fz0 + d / 2 + s * (d + gap);
          const h = rand(7, 11);
          const oc = pick(PASTELS);
          building(w, h, d, x, 0, z, oc);
          const colBox = addBoxCollider(x, z, w, d);
          colBox.h = h + 1.2;
          trim(w, h, d, x, 0, z, oc, true);
          roofExtras(x, z, w, d, h);
          roofKit(x, z, w, d, h + 0.55);
          roofRail(x, z, w, d, h + 0.55);
          fireEscape(x, z, w, d, h, alongX ? 1 : 0, alongX ? 0 : 1);
          if (alongX) {
            const dirZ = rng() < 0.5 ? -1 : 1;
            shopFront(x, z, w, d, 0, dirZ, oc);
            shopStyle(x, z, w, d, 0, dirZ, oc);
            oldTownDetail(x, z, w, d, h, 0, dirZ);
            roofCands.push({ box: colBox, h, x, z, w, d, nx: 0, nz: dirZ, off: w * 0.36 });
            awning(x, z + dirZ * d / 2, 0, dirZ, w * 0.82);
            addSign(x, z + dirZ * d / 2, 0, dirZ, w);
          } else {
            const dirX = rng() < 0.5 ? -1 : 1;
            shopFront(x, z, w, d, dirX, 0, oc);
            shopStyle(x, z, w, d, dirX, 0, oc);
            oldTownDetail(x, z, w, d, h, dirX, 0);
            roofCands.push({ box: colBox, h, x, z, w, d, nx: dirX, nz: 0, off: d * 0.36 });
            awning(x + dirX * w / 2, z, dirX, 0, d * 0.82);
            addSign(x + dirX * w / 2, z, dirX, 0, d);
          }
        }
        break;
      }
      case 'harbor': {
        if (rng() < 0.4) {
          const h = rand(9, 13);
          building(fw, h, fd, cx, 0, cz, pick([0xc9ced8, 0xe2c48f, 0xa9bdd1]), false);
          bld.box(fw + 0.6, 2.2, fd * 0.55, cx, h + 1.1, cz, 0x7d8696, (p) => {
            for (let n = 0; n < p.count; n++) if (p.getY(n) > 0) p.setX(n, p.getX(n) * 0.55);
          });
          warehouseDetail(cx, cz, fw, fd, h, 0, 1); warehouseDetail(cx, cz, fw, fd, h, 0, -1);
          addBoxCollider(cx, cz, fw, fd).h = h + 2.2;
        } else {
          const cw = 6, ch = 2.4, cd = 2.6, gap = 1.6;
          const nx = Math.max(1, Math.floor((fw + gap) / (cw + gap)));
          const nz = Math.max(1, Math.floor((fd + gap) / (cd + gap)));
          const totalW = nx * cw + (nx - 1) * gap;
          const totalD = nz * cd + (nz - 1) * gap;
          for (let ix = 0; ix < nx; ix++) for (let iz = 0; iz < nz; iz++) {
            const stack = 1 + Math.floor(rng() * 3);
            const px = cx - totalW / 2 + cw / 2 + ix * (cw + gap);
            const pz = cz - totalD / 2 + cd / 2 + iz * (cd + gap);
            for (let s = 0; s < stack; s++) {
              bld.box(cw, ch, cd, px, ch / 2 + s * ch, pz, pick(CONTAINER_COLORS));
              bld.box(cw + 0.05, 0.12, cd + 0.05, px, ch * (s + 1) - 0.06, pz, 0x555a66);
            }
            addBoxCollider(px, pz, cw, cd).h = ch * 2;
          }
        }
        break;
      }
      case 'suburb': {
        // one or two houses with gardens, front doors toward the nearer horizontal road
        const dirZ = lz < D * 0.5 ? 1 : -1;
        const count = fw > 28 ? 2 : 1;
        for (let s = 0; s < count; s++) {
          const w = Math.min(11, fw / count - 3), d = Math.min(9, fd - 6);
          if (w < 6 || d < 5) continue;
          const x = count === 1 ? cx + rand(-2, 2) : fx0 + (fw / count) * (s + 0.5);
          house(x, cz + rand(-2, 2), w, d, dirZ);
        }
        break;
      }
      case 'plaza': {
        // a stone square with a fountain in the middle
        plainCyl(4.6, 4.8, 0.7, lx, 0.35 + SLAB_H, lz, 0xcfc8b8);
        plainCyl(4.0, 4.0, 0.5, lx, 0.62 + SLAB_H, lz, 0x5ec4ff);
        plainCyl(0.55, 0.7, 2.4, lx, 1.2 + SLAB_H, lz, 0xcfc8b8);
        plainCyl(1.5, 1.2, 0.35, lx, 2.5 + SLAB_H, lz, 0xcfc8b8);
        plainCyl(0.18, 0.5, 1.4, lx, 3.2 + SLAB_H, lz, 0xb6e6ff);
        circles.push({ x: lx, z: lz, r: 4.9 });
        break;
      }
      case 'beach': {
        if (rng() < 0.55) {
          const w = fw * rand(0.5, 0.75);
          const d = fd * 0.4;
          const x = cx + rand(-2, 2);
          const z = lot.z0 + inset + d / 2 + 0.5;
          const h = rand(4, 6);
          building(w, h, d, x, 0, z, pick(PASTELS));
          addBoxCollider(x, z, w, d).h = h + 1.2;
          trim(w, h, d, x, 0, z, 0xf2ead8, true);
          shopFront(x, z, w, d, 0, 1, 0xf2ead8);
          beachDetail(x, z, w, d, 0, 1);
          roofExtras(x, z, w, d, h);
          awning(x, z + d / 2, 0, 1, w * 0.8);
        }
        break;
      }
      case 'water': {
        if (lot.rim === 0 && !lot.river) {
          // harbor basin: a few moored boats
          for (let n = 0; n < 5; n++) {
            const bx = rand(lot.x0 + 12, lot.x1 - 12), bz = rand(lot.z0 + 10, lot.z1 - 10);
            building(7, 1.3, 2.6, bx, 0, bz, pick([0xd9534f, 0x2e86c1, 0xf2f2f2, 0xf39c12]), false);
            building(2.6, 1.4, 2.2, bx - 0.8, 1.3, bz, 0xffffff, false);
          }
        }
        break;
      }
      default:
        break; // parks: only trees, benches and paths
    }
  }
  // ================================================================ climbable roofs: up to 10 old-town buildings get a ladder
  const roofs: Roof[] = [];
  {
    const order = roofCands.map((c, i) => ({ c, k: rng(), i })).sort((a, b) => a.k - b.k).map((q) => q.c);
    for (const c of order) {
      if (roofs.length >= 10) break;
      const fx = c.x + c.nx * c.w / 2, fz = c.z + c.nz * c.d / 2;
      const lx = c.nz !== 0 ? c.x + c.off : fx, lz = c.nz !== 0 ? fz : c.z + c.off;
      if (roofs.some((r) => Math.hypot(r.ladder.x - lx, r.ladder.z - lz) < 70)) continue;
      const bx = lx + c.nx * 0.55, bz = lz + c.nz * 0.55;
      // the ladder foot must be on open ground (not inside another building)
      if (boxes.some((b) => b !== c.box && bx > b.minX - 0.4 && bx < b.maxX + 0.4 && bz > b.minZ - 0.4 && bz < b.maxZ + 0.4)) continue;
      const lb = chunkOf(bldChunks, lx, lz);
      const across = c.nz !== 0 ? 1 : 0; // rails spread along x when the face runs along x
      for (const s of [-0.3, 0.3]) lb.box(across ? 0.07 : 0.07, c.h + 0.9, across ? 0.07 : 0.07, lx + (across ? s : 0) + c.nx * 0.12, (c.h + 0.9) / 2, lz + (across ? 0 : s) + c.nz * 0.12, 0xd8b44a);
      for (let y = 0.4; y < c.h + 0.6; y += 0.5) lb.box(across ? 0.62 : 0.06, 0.06, across ? 0.06 : 0.62, lx + c.nx * 0.12, y, lz + c.nz * 0.12, 0xc9a23c);
      roofs.push({ box: c.box, minX: c.box.minX, maxX: c.box.maxX, minZ: c.box.minZ, maxZ: c.box.maxZ, h: c.h, ladder: { x: bx, z: bz, nx: c.nx, nz: c.nz } });
    }
  }
  const chunkMeshes: THREE.Mesh[] = [];
  for (const bb of bldChunks.values()) {
    const m = new THREE.Mesh(bb.build(), windowMaterial);
    m.castShadow = true;
    m.receiveShadow = true;
    group.add(m);
    chunkMeshes.push(m);
  }
  const detail = new THREE.Group();
  for (const bb of detChunks.values()) {
    const m = new THREE.Mesh(bb.build(), windowMaterial);
    m.castShadow = true;
    m.receiveShadow = true;
    detail.add(m);
    chunkMeshes.push(m);
  }
  group.add(detail);
  const ramps: Ramp[] = []; // no jump ramps: the city has no stunt wedges on its roads

  // ================================================================ shop signboards
  const signMaterial = new THREE.MeshStandardMaterial({
    map: signAtlas(), flatShading: true, roughness: 0.7, emissive: new THREE.Color(0xffffff), emissiveIntensity: 0.15,
  });
  signMaterial.emissiveMap = signMaterial.map;
  {
    const geos: THREE.BufferGeometry[] = [];
    for (const sg of signs) {
      const along = sg.dirZ !== 0;
      const g = new THREE.BoxGeometry(along ? sg.w : 0.3, 1.5, along ? 0.3 : sg.w);
      const uv = g.attributes.uv as THREE.BufferAttribute;
      const front = along ? (sg.dirZ > 0 ? 4 : 5) : (sg.dirX > 0 ? 0 : 1);
      const col = sg.idx % 2, row = Math.floor(sg.idx / 2);
      for (let f = 0; f < 6; f++) {
        for (let v = 0; v < 4; v++) {
          const i = f * 4 + v;
          if (f === front) uv.setXY(i, col * 0.5 + uv.getX(i) * 0.5, 1 - row * 0.125 - 0.125 + uv.getY(i) * 0.125);
          else uv.setXY(i, 0.5 * col + 0.003, 1 - row * 0.125 - 0.005);
        }
      }
      g.translate(sg.x + sg.dirX * 0.2, 5.6, sg.z + sg.dirZ * 0.2);
      geos.push(g);
    }
    if (geos.length) {
      const mesh = new THREE.Mesh(mergeGeometries(geos, false)!, signMaterial);
      mesh.castShadow = true;
      group.add(mesh);
    }
  }

  // ================================================================ landmarks (garages, gigs, spawn) on real roads
  const pickSeg = (tx: number, tz: number, avoid: Spot[] = [], avoidDist = 60, minLen = 34): RoadSegment => {
    let best = segments[0], bd = Infinity;
    for (const s of segments) {
      if (s.len < minLen) continue;
      if (avoid.some((a) => Math.hypot(a.x - s.x, a.z - s.z) < avoidDist)) continue;
      const d = Math.hypot(s.x - tx, s.z - tz);
      if (d < bd) { bd = d; best = s; }
    }
    return best;
  };
  const garages: Spot[] = [];
  for (const [u, v] of [[0.14, 0.62], [0.9, 0.4], [0.5, 0.42], [0.28, 0.16], [0.45, 0.9]] as const) {
    const s = pickSeg(W * u, D * v, garages, 70);
    const spot: Spot = { x: s.x, z: s.z };
    // a garage front on the sidewalk: 10 m wide, 2.6 m deep, with a big roll-up door facing the road
    const gb = new MeshBuilder();
    for (const side of [1, -1]) {
      const nx = -s.dz * side, nz = s.dx * side;
      const cx = s.x + nx * (s.hw + 2.0), cz = s.z + nz * (s.hw + 2.0);
      const along = Math.abs(s.dx) > 0.5;                       // road runs along x: the facade is wide in x
      const w = along ? 10 : 2.6, d = along ? 2.6 : 10;
      if (boxes.some((b) => cx + w / 2 > b.minX - 0.3 && cx - w / 2 < b.maxX + 0.3 && cz + d / 2 > b.minZ - 0.3 && cz - d / 2 < b.maxZ + 0.3)) continue;
      const h = 4.6;
      gb.box(w, h, d, cx, h / 2, cz, 0x7b8494);
      gb.box(w + 0.4, 0.4, d + 0.4, cx, h + 0.2, cz, 0x4a4f5a);                            // roof trim
      const fx = (a: number, y: number, ww: number, hh: number, dd: number, c: number) => {      // a flat detail on the road-facing face
        const px = cx - nx * (d_half(along, w, d) + dd / 2) + (along ? a : 0), pz = cz - nz * (d_half(along, w, d) + dd / 2) + (along ? 0 : a);
        gb.box(along ? ww : dd, hh, along ? dd : ww, px, y, pz, c);
      };
      fx(0, 1.8, 6.4, 3.6, 0.2, 0x2b2f3a);                                                // door frame
      for (let k = 0; k < 8; k++) fx(0, 0.25 + k * 0.42, 6.0, 0.34, 0.26, k % 2 ? 0xc3c8d2 : 0xaab0bc);   // roll-up slats
      fx(0, 4.15, 7.4, 0.5, 0.24, 0x1f7a4a); fx(0, 4.15, 6.4, 0.16, 0.28, 0xffffff);         // GARAGE sign band
      for (const a of [-4.1, 4.1]) { fx(a, 1.6, 0.9, 1.1, 0.16, 0x4a6b8a); fx(a, 1.6, 1.0, 1.2, 0.12, 0xe4e0d8); }   // side windows
      for (let k = 0; k < 6; k++) fx(-3.4 + k * 1.36, 0.1, 0.65, 0.2, 0.3, k % 2 ? 0xffd23a : 0x222222);  // hazard strip
      boxes.push({ minX: cx - w / 2, maxX: cx + w / 2, minZ: cz - d / 2, maxZ: cz + d / 2, h });
      spot.door = { x: s.x + nx * (s.hw + 0.3), z: s.z + nz * (s.hw + 0.3), h: Math.atan2(nx, nz) };
      const m = new THREE.Mesh(gb.build(), worldMaterial());
      m.castShadow = true; m.receiveShadow = true;
      group.add(m);
      break;
    }
    garages.push(spot);
  }
  const used: Spot[] = [...garages];
  const gigSpot = (u: number, v: number): Spot => { const s = pickSeg(W * u, D * v, used, 45); const p = { x: s.x, z: s.z }; used.push(p); return p; };
  const gigs = { rampage: gigSpot(0.1, 0.75), delivery: gigSpot(0.62, 0.1), hijack: gigSpot(0.82, 0.7), brawl: gigSpot(0.38, 0.55) };
  const checkpoints: Spot[] = [gigSpot(0.72, 0.2), gigSpot(0.2, 0.82), gigSpot(0.7, 0.78)];
  const curb = (u: number, v: number): { x: number; z: number; h: number } => {
    const s = pickSeg(W * u, D * v, used, 40);
    used.push({ x: s.x, z: s.z });
    const off = s.hw - 2.2;
    return { x: s.x + -s.dz * off, z: s.z + s.dx * off, h: Math.atan2(s.dx, s.dz) };
  };
  const hijackSpots = [curb(0.45, 0.3), curb(0.12, 0.45), curb(0.78, 0.35)];
  // story locations: Donna's donut shop and the 24h motel (Old Town), City Hall by the plaza, the harbor gate and three crates
  const plazaLot = lots.find((l) => l.district === 'plaza');
  const hallSeg = plazaLot ? pickSeg((plazaLot.x0 + plazaLot.x1) / 2, plazaLot.z1 + 6, [], 0, 30) : pickSeg(W * 0.5, D * 0.45, [], 0, 30);
  const hall: Spot = { x: hallSeg.x, z: hallSeg.z };
  used.push(hall);
  const story = {
    donna: gigSpot(0.18, 0.72),
    motel: gigSpot(0.07, 0.5),
    hall,
    gate: gigSpot(0.86, 0.16),
    crates: [gigSpot(0.9, 0.42), gigSpot(0.8, 0.28), gigSpot(0.93, 0.6)],
    limo: curb(0.6, 0.27),
  };
  // golden stars scattered along the drivable roads
  const collectibles: Spot[] = [];
  for (let tries = 0; tries < 400 && collectibles.length < 12; tries++) {
    const s = segments[Math.floor(rng() * segments.length)];
    if (s.len < 34) continue;
    const t = rand(-s.len * 0.3, s.len * 0.3), lat = rand(-s.hw * 0.6, s.hw * 0.6);
    const p = { x: s.x + s.dx * t + -s.dz * lat, z: s.z + s.dz * t + s.dx * lat };
    if (used.some((u) => Math.hypot(u.x - p.x, u.z - p.z) < 30) || collectibles.some((c) => Math.hypot(c.x - p.x, c.z - p.z) < 60)) continue;
    collectibles.push(p);
  }
  // rooftop stars: four of the golden stars sit on climbable roofs
  for (const r of roofs.slice(0, 4)) collectibles.push({ x: (r.minX + r.maxX) / 2, z: (r.minZ + r.maxZ) / 2, y: r.h });
  const landmarks: Landmarks = { garages, gigs, checkpoints, hijackSpots, story, collectibles };

  const sp = pickSeg(W * 0.5, D * 0.58, [], 0, 60);
  const lane = Math.min(3.3, sp.hw * 0.52);
  const spawn = { x: sp.x + -sp.dz * lane, z: sp.z + sp.dx * lane, heading: Math.atan2(sp.dx, sp.dz) };

  // ================================================================ minimap image
  const MM = 2; // px per metre
  const PAD = 60;
  const mm = document.createElement('canvas');
  mm.width = Math.ceil((W + PAD * 2) * MM);
  mm.height = Math.ceil((D + PAD * 2) * MM);
  const mg = mm.getContext('2d')!;
  mg.fillStyle = '#2d3b4a';
  mg.fillRect(0, 0, mm.width, mm.height);
  mg.translate(PAD * MM, PAD * MM);
  mg.fillStyle = '#1f6f8f';
  mg.fillRect(-PAD * MM, (D + 40) * MM, mm.width, 80 * MM);
  mg.fillStyle = '#c8b983';
  mg.fillRect(-PAD * MM, (D + 8) * MM, mm.width, 32 * MM);
  const mapColor: Record<District, string> = {
    beach: '#cdbb86', oldtown: '#a7826f', downtown: '#7f8da1', harbor: '#7c7f7a',
    suburb: '#8fb27a', park: '#6fae5c', plaza: '#c9c2b0', water: '#1f8fc0', forest: '#4f8f4a',
  };
  for (const lot of lots) {
    mg.fillStyle = mapColor[lot.district];
    mg.fillRect(lot.x0 * MM, lot.z0 * MM, (lot.x1 - lot.x0) * MM, (lot.z1 - lot.z0) * MM);
  }
  mg.fillStyle = '#b9b3a3'; // pedestrian streets where a road segment was removed
  for (let j = 0; j <= NZ; j++) for (let i = 0; i < NX; i++) {
    if (!segH[j][i] && !sameGroup(i, j - 1, i, j)) mg.fillRect((xs[i] + hwX[i]) * MM, (zs[j] - hwZ[j]) * MM, (xs[i + 1] - hwX[i + 1] - xs[i] - hwX[i]) * MM, hwZ[j] * 2 * MM);
  }
  for (let i = 0; i <= NX; i++) for (let j = 0; j < NZ; j++) {
    if (!segV[i][j] && !sameGroup(i - 1, j, i, j)) mg.fillRect((xs[i] - hwX[i]) * MM, (zs[j] + hwZ[j]) * MM, hwX[i] * 2 * MM, (zs[j + 1] - hwZ[j + 1] - zs[j] - hwZ[j]) * MM);
  }
  mg.fillStyle = '#9aa3b5';
  for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) {
    const hasArm = (i < NX && segH[j][i]) || (i > 0 && segH[j][i - 1]) || (j < NZ && segV[i][j]) || (j > 0 && segV[i][j - 1]);
    if (hasArm) mg.fillRect((xs[i] - hwX[i]) * MM, (zs[j] - hwZ[j]) * MM, hwX[i] * 2 * MM, hwZ[j] * 2 * MM);
  }
  for (let j = 0; j <= NZ; j++) for (let i = 0; i < NX; i++) {
    if (segH[j][i]) mg.fillRect((xs[i] + hwX[i]) * MM, (zs[j] - hwZ[j]) * MM, (xs[i + 1] - hwX[i + 1] - xs[i] - hwX[i]) * MM, hwZ[j] * 2 * MM);
  }
  for (let i = 0; i <= NX; i++) for (let j = 0; j < NZ; j++) {
    if (segV[i][j]) mg.fillRect((xs[i] - hwX[i]) * MM, (zs[j] + hwZ[j]) * MM, hwX[i] * 2 * MM, (zs[j + 1] - hwZ[j + 1] - zs[j] - hwZ[j]) * MM);
  }

  return {
    group, detail, roadMaterials, waterShimmer, chunks: chunkMeshes, cullChunks: (x: number, z: number, r: number) => {
      for (const m of chunkMeshes) {
        const g = m.geometry; if (!g.boundingSphere) g.computeBoundingSphere();
        const s = g.boundingSphere!;
        m.visible = Math.hypot(s.center.x - x, s.center.z - z) < r + s.radius;
      }
    }, homes, waterRects, lots, outLots: [], countryLots: [], mountainLots: [], hills: [], storefronts, boxes, circles, ramps, garages, landmarks, roofs, segments, bounds, width: W, depth: D,
    windowMaterial, signMaterial, spawn, minimap: { canvas: mm, scale: MM, pad: PAD },
  };
}
