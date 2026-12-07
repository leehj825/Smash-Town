import * as THREE from 'three';
import { MeshBuilder, makeRng } from './geo';
import { patchSurface, worldMaterial } from './surface';
import { buildMountain, MTN } from './mountain';
import { buildNewRegions, type RegionOut } from './newregions';
import { REGIONS, regionAt, regionDist, type RegionId } from './regiondefs';
import { buildCountry, COUNTRY, type Animal } from './country';
import { ribbon, disc, sampleCurve, signTexture, glowTexture, type P } from './outhelp';
import { bi } from './i18n';
import { TrafficBrain } from './ai';
import { CIVILIAN_COLORS, CIVILIAN_KINDS } from './vehicle';
import type { Game } from './game';
import type { GameVehicle } from './vehicles';
import type { BoxCollider, CircleCollider, Lot, World } from './world';
import { rand01 } from './rng';

/**
 * Pinewood Heights: a second, very different town behind the mountains west of the city. A road tunnel runs through the ridge; at the far end
 * lies a valley with a winding ring road, scattered houses in all kinds of colours, a short main street of shops, a church, a gas station,
 * a farm, fields, a pond and forest all round. It is built into the same world (west of x = 0, behind invisible walls on every side but the
 * tunnel), so the car physics, the people, the police, the weather and the save all work there as they do in the city.
 */
export interface OutData {
  /** Road centre line samples (tunnel included): where traffic and police can be put. */
  samples: { x: number; z: number; heading: number; ring: boolean }[];
  /** The ring road as a closed list of points (the traffic loops on it). */
  ring: { x: number; z: number }[];
  tz: number;
  group: THREE.Group;
  glow: THREE.Points;
  lampMat: THREE.PointsMaterial;
  tunnelLamps: THREE.Points;
  /** Parking spots along the main street and the ring road (x, z, heading). */
  parking: { x: number; z: number; heading: number }[];
  mini: { canvas: HTMLCanvasElement; scale: number; x0: number; z0: number };
  /** Doors of the real (enterable) shops on the main street: where to stand, which way the door faces and how wide the front is. */
  fronts: { x: number; z: number; h: number; span: number }[];
  /** A spot in front of each house (for parcels). */
  houseDoors: P[];
  pond: { x: number; z: number; r: number };
  farm: { x: number; z: number };
  /** Places a lost cat can hide, and the tea house keeper's hints are about. */
  hideouts: P[];
  /** Willow Country, the open land behind the mountain pass west of the valley. */
  country: {
    group: THREE.Group; routes: P[][]; parking: { x: number; z: number; heading: number }[];
    places: { x: number; z: number; r: number; en: string; ko: string }[];
    windmill: THREE.Object3D; animals: Animal[]; fronts: { x: number; z: number; h: number; span: number }[]; lookout: { x: number; z: number; y: number }; camp: { x: number; z: number }; mill: { x: number; z: number };
  };
  /** Frostpeak, the ski valley behind the second tunnel. */
  mountain: {
    group: THREE.Group; routes: P[][]; parking: { x: number; z: number; heading: number }[];
    places: { x: number; z: number; r: number; en: string; ko: string }[]; top: P; bottom: P;
    mine: import('./mine').MineOut;
  };
  /** The newer regions in every direction (desert, airfield, isles). */
  regions: RegionOut[];
  /** Every map picture: the western strip first, then one per new region. */
  minis: { canvas: HTMLCanvasElement; scale: number; x0: number; z0: number }[];
  /** Every body of water you can fish in: the pond and the lake. */
  waters: { x: number; z: number; r: number; block: number }[];
}

export const PORTAL_X = -40, EXIT_X = -300, VALLEY_X = -345;
export const VALLEY = { x0: -880, x1: VALLEY_X, z0: 150, z1: 490 };
const C = { x: -650, z: 320 };

const ringR = (t: number): number => 105 + 12 * Math.sin(3 * t + 0.7) + 8 * Math.sin(5 * t + 2);

const HOUSE_COLORS = [0xf2e3c6, 0xe8c9b0, 0xc9dbe8, 0xd4e8c9, 0xf0d2d2, 0xf7e9a8, 0xe3b9a0, 0xb9d3c4, 0xd9c7e8, 0xf4cf9a];
const ROOF_COLORS = [0xb5543a, 0x7a5a45, 0x4a5a7a, 0x8c3b3b, 0x5d6b4a, 0x6b4a6b, 0x3f5f6b];
const SHOPS: [string, string][] = [
  ["Mom's Kitchen", '엄마 식당'], ['Pinewood Bakery', '솔숲 빵집'], ['Hardware', '철물점'], ['Laundry', '세탁소'], ['Pharmacy', '약국'], ['Corner Mart', '동네 슈퍼'],
  ['Barber', '이발소'], ['Tea House', '찻집'], ['Bookshop', '책방'], ['Fruit Stand', '과일가게'], ['Repair Shop', '수리점'], ['Flower Shop', '꽃집'], ['Noodles', '국수집'], ['Post Office', '우체국'],
];
const SHOP_COLORS = ['#c9503a', '#2f7fd1', '#2fb87a', '#8a5cd6', '#e0a030', '#d6567a', '#3a8f8f', '#7a5a3a'];

export function buildOutskirts(world: World): OutData {
  const rng = makeRng(90210);
  const rand = (a: number, b: number) => a + (b - a) * rng();
  const pick = <T,>(a: readonly T[]): T => a[Math.floor(rng() * a.length)];
  const boxes = world.boxes, circles = world.circles;
  const group = new THREE.Group();
  group.name = 'outskirts';

  // the city street the tunnel starts from
  let tz = 319.5, hw0 = 6.5;
  let bestD = Infinity;
  for (const s of world.segments) if (s.dx === 1 && s.x - s.len / 2 < 2) { const d = Math.abs(s.z - 319); if (d < bestD) { bestD = d; tz = s.z; hw0 = s.hw; } }
  const HW = Math.min(hw0, 6.2);
  const HOLE = 8.5;                  // half width of the tunnel mouth

  // ------------------------------------------------------------------ chunked static geometry
  const winMat = world.windowMaterial;
  const palMat = worldMaterial();
  const winB = new Map<string, MeshBuilder>(), palB = new Map<string, MeshBuilder>();
  const chunk = (m: Map<string, MeshBuilder>, x: number, z: number): MeshBuilder => {
    const k = `${Math.floor(x / 80)},${Math.floor(z / 80)}`;
    let b = m.get(k); if (!b) { b = new MeshBuilder(); m.set(k, b); }
    return b;
  };
  const roadB = new MeshBuilder();    // asphalt
  const walkB = new MeshBuilder();    // pavements
  const lineB = new MeshBuilder();    // road paint
  const groundB = new MeshBuilder();  // fields, pond, paths: thin patches on the ground
  const rockB = new MeshBuilder();    // the ridge, mountains and hills
  const treeB = new Map<string, MeshBuilder>();

  const addBox = (m: Map<string, MeshBuilder>, w: number, h: number, d: number, x: number, y: number, z: number, color: number) => chunk(m, x, z).box(w, h, d, x, y, z, color);
  const pal = (w: number, h: number, d: number, x: number, y: number, z: number, color: number) => addBox(palB, w, h, d, x, y, z, color);
  /** A wall block with the window texture on its four sides (y0 = the foot). */
  const wall = (w: number, h: number, d: number, x: number, y0: number, z: number, color: number) => {
    const g = chunk(winB, x, z).box(w, h, d, x, y0 + h / 2, z, color);
    const uv = g.attributes.uv as THREE.BufferAttribute, nrm = g.attributes.normal as THREE.BufferAttribute;
    for (let n = 0; n < uv.count; n++) {
      if (Math.abs(nrm.getY(n)) > 0.5) uv.setXY(n, 0.02, 0.02);
      else uv.setXY(n, uv.getX(n) * ((Math.abs(nrm.getX(n)) > 0.5 ? d : w) / 8), uv.getY(n) * (h / 7));
    }
  };
  const addCircle = (x: number, z: number, r: number) => circles.push({ x, z, r } as CircleCollider);
  const addBoxCol = (x: number, z: number, w: number, d: number, h: number) => { const b: BoxCollider = { minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, h }; boxes.push(b); return b; };

  groundB.add(new THREE.PlaneGeometry(VALLEY_X - VALLEY.x0 + 20, VALLEY.z1 - VALLEY.z0 + 20).rotateX(-Math.PI / 2).translate((VALLEY.x0 + VALLEY_X) / 2 - 10, 0.03, (VALLEY.z0 + VALLEY.z1) / 2), 0x93c57c);

  // ------------------------------------------------------------------ roads
  const samples: OutData['samples'] = [];
  const roadPts: P[][] = [];          // every road's centre line (for "is this spot free" tests)
  const widths: number[] = [];
  const keepouts: { x0: number; x1: number; z0: number; z1: number }[] = [];
  const freeRect = (x: number, z: number, hx: number, hz: number, gap: number): boolean => {
    for (const k of keepouts) if (x + hx + gap > k.x0 && x - hx - gap < k.x1 && z + hz + gap > k.z0 && z - hz - gap < k.z1) return false;
    for (let r = 0; r < roadPts.length; r++) {
      const need = widths[r] + gap + Math.max(hx, hz) * 0.9;
      for (const p of roadPts[r]) if ((p.x - x) ** 2 + (p.z - z) ** 2 < need * need) return false;
    }
    return true;
  };
  const roadDist = (x: number, z: number): { d: number; p: P } => {
    let d = Infinity, bp: P = { x, z };
    for (const pts of roadPts) for (const p of pts) { const dd = Math.hypot(p.x - x, p.z - z); if (dd < d) { d = dd; bp = p; } }
    return { d, p: bp };
  };

  const addRoad = (pts: P[], hw: number, closed: boolean, opts: { walk?: boolean; line?: boolean; ring?: boolean; sampleToo?: boolean } = {}) => {
    roadB.add(ribbon(pts, hw, 0.12, closed), 0x3a3d45);
    if (opts.walk !== false) {
      walkB.add(ribbon(pts, 1.7, 0.2, closed, hw + 1.7), 0xcfc8b8);
      walkB.add(ribbon(pts, 1.7, 0.2, closed, -(hw + 1.7)), 0xcfc8b8);
      groundB.add(ribbon(pts, 1.2, 0.05, closed, hw + 3.9), 0x8fa86f);
      groundB.add(ribbon(pts, 1.2, 0.05, closed, -(hw + 3.9)), 0x8fa86f);
    }
    if (opts.line !== false) lineB.add(ribbon(pts, 0.13, 0.15, closed, 0, (i) => i % 4 < 2 && (closed || (i > 3 && i < pts.length - 5))), 0xf0d060);
    roadPts.push(pts); widths.push(hw);
    if (opts.sampleToo !== false) pts.forEach((p, i) => {
      const q = pts[(i + 1) % pts.length], pr = pts[(i - 1 + pts.length) % pts.length];
      samples.push({ x: p.x, z: p.z, heading: Math.atan2(q.x - pr.x, q.z - pr.z), ring: !!opts.ring });
    });
  };

  // the ring road round the village
  const ctrl: P[] = [];
  for (let k = 0; k < 20; k++) { const t = (k / 20) * Math.PI * 2; const r = ringR(t) + (k % 3 === 0 ? rand(-4, 4) : 0); ctrl.push({ x: C.x + Math.cos(t) * r, z: C.z + Math.sin(t) * r }); }
  const ring = sampleCurve(ctrl, true, 5);
  addRoad(ring, 5.4, true, { ring: true });

  // the long straight road: out of the city, through the tunnel, across the entrance cut and on through the village (the main street)
  const mainPts: P[] = [];
  const mainX0 = -6, mainX1 = C.x - ringR(Math.PI) - 2;
  for (let x = mainX0; x >= mainX1; x -= 5) mainPts.push({ x, z: tz });
  // (road paint and pavements are left out inside the tunnel and along the open cuts)
  roadB.add(ribbon(mainPts, HW, 0.12, false), 0x3a3d45);
  lineB.add(ribbon(mainPts, 0.13, 0.15, false, 0, (i) => i % 4 < 2 && i > 3 && mainPts[i].x > C.x - ringR(Math.PI) + 4), 0xf0d060);
  const wlk = (off: number) => walkB.add(ribbon(mainPts, 1.7, 0.2, false, off, (i) => mainPts[i].x < VALLEY_X), 0xcfc8b8);
  wlk(HW + 1.7); wlk(-(HW + 1.7));
  roadPts.push(mainPts.filter((p) => p.x < EXIT_X)); widths.push(HW);
  mainPts.forEach((p, i) => { const q = mainPts[Math.min(mainPts.length - 1, i + 1)], pr = mainPts[Math.max(0, i - 1)]; samples.push({ x: p.x, z: p.z, heading: Math.atan2(q.x - pr.x, q.z - pr.z), ring: false }); });

  // cul-de-sacs off the ring (outward) and two short lanes inward
  const spurs: { t: number; len: number; out: boolean }[] = [{ t: 0.75, len: 70, out: true }, { t: 2.2, len: 62, out: true }, { t: 3.9, len: 78, out: true }, { t: 5.25, len: 66, out: true }, { t: 1.35, len: 40, out: false }, { t: 4.55, len: 44, out: false }];
  const spurEnds: P[] = [];
  for (const s of spurs) {
    const r = ringR(s.t), sx = Math.cos(s.t) * (s.out ? 1 : -1), sz = Math.sin(s.t) * (s.out ? 1 : -1);
    const bx = C.x + Math.cos(s.t) * r, bz = C.z + Math.sin(s.t) * r;
    const bend = rand(-0.35, 0.35);
    const ca = Math.cos(bend), sa = Math.sin(bend);
    const mid = { x: bx + (sx * ca - sz * sa) * s.len * 0.5, z: bz + (sx * sa + sz * ca) * s.len * 0.5 };
    const end = { x: bx + (sx * ca - sz * sa) * s.len, z: bz + (sx * sa + sz * ca) * s.len };
    const pts = sampleCurve([{ x: bx - sx * 3, z: bz - sz * 3 }, { x: bx + sx * 8, z: bz + sz * 8 }, mid, end], false, 5);
    addRoad(pts, 4.2, false, { line: false, sampleToo: false });
    roadB.add(disc(end.x, end.z, 8.5, 0.12), 0x3a3d45);
    spurEnds.push(end);
  }

  // ------------------------------------------------------------------ the ridge and the tunnel
  {
    const L = PORTAL_X - EXIT_X;                                   // 260
    const half = 62;
    const shape = new THREE.Shape();
    const prof: [number, number][] = [[-half, 0], [-50, 20], [-30, 40], [-10, 50], [10, 50], [30, 40], [50, 20], [half, 0]];
    shape.moveTo(prof[0][0], prof[0][1]); for (let i = 1; i < prof.length; i++) shape.lineTo(prof[i][0], prof[i][1]);
    shape.lineTo(prof[0][0], prof[0][1]);
    const hole = new THREE.Path();
    hole.moveTo(-HOLE, 0.1); hole.lineTo(-HOLE, 4.6);
    for (let k = 1; k <= 7; k++) { const a = Math.PI - (k / 8) * Math.PI; hole.lineTo(Math.cos(a) * HOLE, 4.6 + Math.sin(a) * 4.0); }
    hole.lineTo(HOLE, 4.6); hole.lineTo(HOLE, 0.1); hole.lineTo(-HOLE, 0.1);
    shape.holes.push(hole);
    const g = new THREE.ExtrudeGeometry(shape, { depth: L, bevelEnabled: false });
    // extruded along z: turn so that the length runs along x (x from EXIT_X to PORTAL_X) and the profile's width across z
    g.rotateY(-Math.PI / 2);
    g.translate(PORTAL_X, 0, tz);
    rockB.add(g, 0x7d8b86);
    // dark inner lining colours: the lining is the same mesh, so tint the lower inside through a few liner boxes
    const lining = (x0: number, x1: number) => { const lx = (x0 + x1) / 2, ll = Math.abs(x1 - x0); for (const s of [-1, 1]) pal(ll, 4.7, 0.5, lx, 2.35, tz + s * (HOLE - 0.25), 0x8c9096); };
    lining(EXIT_X, PORTAL_X);
    // concrete portals
    for (const px of [PORTAL_X + 0.4, EXIT_X - 0.4]) {
      for (const s of [-1, 1]) pal(1.6, 9.5, 2.6, px, 4.75, tz + s * (HOLE + 0.6), 0xb9b4a8);
      pal(2.6, 2.2, HOLE * 2 + 3.4, px, 9.4, tz, 0xb9b4a8);
      // a red-white striped warning bar over each mouth
      for (let k = 0; k < 8; k++) pal(0.4, 0.6, 1.9, px + (px > -150 ? 1.4 : -1.4), 10.9, tz - 7.5 + k * 2.1, k % 2 ? 0xffffff : 0xd62d3a);
    }
    // the road under the tunnel gets a dim surface (lamps below)
    // open cuts either side of the tunnel: retaining walls
    for (const [x0, x1] of [[-8, PORTAL_X], [EXIT_X, VALLEY_X]] as [number, number][]) for (const s of [-1, 1]) {
      const lx = (x0 + x1) / 2, ll = Math.abs(x1 - x0);
      pal(ll, 3.6, 2.2, lx, 1.8, tz + s * (HOLE + 1.1), 0x9aa09a);
      pal(ll, 1.0, 3.4, lx, 4.1, tz + s * (HOLE + 1.7), 0x6b9a5a);
    }
    // invisible walls: the corridor is the only way through; the rest of the ground between the city and the valley is closed
    const wallH = 60;
    const addWall = (x0: number, x1: number, z0: number, z1: number) => boxes.push({ minX: x0, maxX: x1, minZ: z0, maxZ: z1, h: wallH });
    addWall(VALLEY_X, -8, -14, tz - HOLE);
    addWall(VALLEY_X, -8, tz + HOLE, 616);
    addWall(VALLEY.x0 - 80, VALLEY_X, -14, VALLEY.z0);
    addWall(VALLEY.x0 - 80, VALLEY_X, VALLEY.z1, 616);
    // (the west side is open: Route 9 leaves through the pass, which has its own walls, see country.ts)
    world.bounds.minX = COUNTRY.x0 - 80;
  }

  // the ring of mountains round the valley and low hills nearer in
  {
    const peak = (x: number, z: number, h: number, r: number, tone: number, snow: boolean) => {
      rockB.cylinder(0, r, h, 5, x, h / 2, z, tone, 0, rand(0, 3), 0);
      if (snow) rockB.cylinder(0, r * 0.28, h * 0.28, 5, x, h * 0.88, z, 0xf2f6f8, 0, 0, 0);
    };
    const tones = [0x6f8f86, 0x7a9a8a, 0x83a08f, 0x6b8794, 0x8aa59a];
    for (let n = 0; n < 16; n++) { const h = rand(60, 130), px = rand(VALLEY.x0 - 150, VALLEY.x0 - 40), pz = rand(VALLEY.z0 - 80, VALLEY.z1 + 80), tn = pick(tones), sr = h * rand(0.8, 1.1); if (Math.abs(pz - tz) < sr + 35) continue; peak(px, pz, h, sr, tn, h > 100); }
    for (let n = 0; n < 22; n++) { const h = rand(50, 120); peak(rand(VALLEY.x0 - 60, VALLEY_X + 40), rand(VALLEY.z0 - 120, VALLEY.z0 - 30), h, h * rand(0.8, 1.1), pick(tones), h > 95); }
    for (let n = 0; n < 22; n++) { const h = rand(50, 120); peak(rand(VALLEY.x0 - 60, VALLEY_X + 40), rand(VALLEY.z1 + 30, VALLEY.z1 + 120), h, h * rand(0.8, 1.1), pick(tones), h > 95); }
    // green hills in front of the mountains
    for (let n = 0; n < 40; n++) {
      const side = n % 4, x = side === 0 ? rand(VALLEY.x0 - 10, VALLEY.x0 + 30) : rand(VALLEY.x0, VALLEY_X - 20), z = side === 1 ? rand(VALLEY.z0 - 40, VALLEY.z0 + 2) : side === 2 ? rand(VALLEY.z1 - 2, VALLEY.z1 + 40) : rand(VALLEY.z0, VALLEY.z1);
      if (side >= 3 && x > VALLEY.x0 + 40) continue;
      const h = rand(8, 20), hr = h * rand(2.2, 3.2), hc = pick([0x7fae6a, 0x8fbf7a, 0x6e9e5e]), hy = rand(0, 3);
      if (Math.abs(z - tz) < hr + 30 && x < VALLEY.x0 + 90) continue;   // (the pass stays open)
      rockB.cylinder(0, hr, h, 6, x, h / 2, z, hc, 0, hy, 0);
    }
  }

  // ------------------------------------------------------------------ places
  const housesPlaced: { x: number; z: number; hx: number; hz: number }[] = [];
  const claim = (x: number, z: number, hx: number, hz: number) => { keepouts.push({ x0: x - hx, x1: x + hx, z0: z - hz, z1: z + hz }); };
  const parking: OutData['parking'] = [];
  const houseDoors: P[] = [];
  const realFronts: OutData['fronts'] = [];
  const shopCands: { door: OutData['fronts'][number]; sign: (typeof signs)[number] | null }[] = [];
  const signs: { x: number; y: number; z: number; ry: number; w: number; tex: THREE.CanvasTexture }[] = [];

  // the village green, the pond, the church, the playground, the water tower and the gas station, claimed first
  const GREEN = { x: C.x, z: 283 }, POND = { x: C.x - 55, z: 390 }, CHURCH = { x: C.x - 70, z: 262 }, PLAY = { x: C.x + 40, z: 385 }, TOWER = { x: C.x - 135, z: 255 }, GAS = { x: -430, z: tz - 30 };
  claim(GREEN.x, GREEN.z, 24, 18); claim(POND.x, POND.z, 22, 20); claim(CHURCH.x, CHURCH.z, 16, 20); claim(PLAY.x, PLAY.z, 20, 16); claim(TOWER.x, TOWER.z, 8, 8); claim(GAS.x, GAS.z, 18, 12);
  // the shopping street: both sides are for shop fronts (placed below)
  claim(C.x + 5, tz, 112, 22);

  // --- a gabled or flat roof on a footprint
  const roofOn = (x: number, z: number, ex: number, ez: number, h: number, color: number, ridgeAlongX: boolean, rh: number) => {
    const g = chunk(palB, x, z).box(ex + 0.9, rh, ez + 0.9, x, h + rh / 2, z, color, (p) => {
      for (let n = 0; n < p.count; n++) if (p.getY(n) > 0) { if (ridgeAlongX) p.setZ(n, 0); else p.setX(n, 0); }
    });
    void g;
  };

  // --- a house: facing 0:+z 1:-z 2:+x 3:-x
  const FACE: [number, number][] = [[0, 1], [0, -1], [1, 0], [-1, 0]];
  const house = (x: number, z: number, face: number, style: number) => {
    const [fx, fz] = FACE[face];
    const lw = rand(7, 10.5), dd = rand(6, 9), two = style === 2 || (style === 1 && rng() < 0.4);
    const h = two ? rand(6.2, 6.8) : rand(3.4, 4.2);
    const ex = fz !== 0 ? lw : dd, ez = fz !== 0 ? dd : lw;
    const col = pick(HOUSE_COLORS);
    wall(ex, h, ez, x, 0, z, col);
    pal(ex + 0.3, 0.6, ez + 0.3, x, 0.3, z, 0x8a8f99);                                     // stone foundation
    const rcol = pick(ROOF_COLORS);
    const ridgeAlongX = fz !== 0 ? rng() < 0.5 : rng() < 0.5;
    if (style === 3) pal(ex + 0.7, 0.4, ez + 0.7, x, h + 0.2, z, rcol);                   // flat roof
    else roofOn(x, z, ex, ez, h, rcol, ridgeAlongX, rand(2.0, 3.0));
    const lat = (a: number, b: number): P => ({ x: x + (fz !== 0 ? a : 0) + fx * b, z: z + (fx !== 0 ? a : 0) + fz * b });
    const dpos = lat(rand(-lw / 4, lw / 4), dd / 2 + 0.05);
    pal(fz !== 0 ? 1.2 : 0.2, 2.2, fz !== 0 ? 0.2 : 1.2, dpos.x, 1.1, dpos.z, pick([0x6b4a2e, 0x2f5f8f, 0x8f2f2f, 0x2f6b4a]));
    // porch roof and steps
    const pl = { x: x + (fz !== 0 ? (dpos.x - x) : fx * (dd / 2 + 0.9)), z: z + (fx !== 0 ? (dpos.z - z) : fz * (dd / 2 + 0.9)) };
    pal(fz !== 0 ? 2.8 : 1.8, 0.2, fz !== 0 ? 1.8 : 2.8, pl.x, 2.7, pl.z, rcol);
    pal(fz !== 0 ? 2.4 : 1.4, 0.25, fz !== 0 ? 1.4 : 2.4, pl.x, 0.2, pl.z, 0xcfc8b8);
    // chimney
    const ch = lat(lw * 0.3, -dd * 0.1);
    pal(0.7, 2.6, 0.7, ch.x, h + 1.8, ch.z, 0xb08968);
    // a small yard: low fence along the street side with a gap at the path, a flowerbed, a mailbox, a bush
    const fcol = pick([0xffffff, 0xcaa472, 0x8fa8c4]);
    for (const s of [-1, 1]) {
      const a = s * (lw / 2 + 1.4);
      const fp = lat(a * 0.5, dd / 2 + 4.0);
      pal(fz !== 0 ? Math.abs(a) - 1.2 : 0.12, 0.9, fz !== 0 ? 0.12 : Math.abs(a) - 1.2, fp.x + (fz !== 0 ? s * 0.6 : 0), 0.45, fp.z + (fx !== 0 ? s * 0.6 : 0), fcol);
    }
    const mb = lat(lw / 2 + 1.0, dd / 2 + 4.4);
    pal(0.12, 1.1, 0.12, mb.x, 0.55, mb.z, 0x6b4a2e); pal(0.5, 0.35, 0.3, mb.x, 1.2, mb.z, pick([0xd62d3a, 0x2f7fd1, 0x2fb87a]));
    const bed = lat(-lw / 2 + 1.5, dd / 2 + 0.7);
    pal(fz !== 0 ? 2.2 : 0.6, 0.35, fz !== 0 ? 0.6 : 2.2, bed.x, 0.2, bed.z, 0x7a4a2e); pal(fz !== 0 ? 2.0 : 0.4, 0.3, fz !== 0 ? 0.4 : 2.0, bed.x, 0.5, bed.z, pick([0xe85a4f, 0xf4a7b9, 0xffe36a, 0xb084ff]));
    if (rng() < 0.55) { const sh = lat(rand(-lw / 2, lw / 2), -dd / 2 - 1.5); pal(2.2, 1.6, 2.2, sh.x, 0.8, sh.z, 0x4f8f4f); }                         // a hedge at the back
    if (rng() < 0.4) { const sh = lat(lw / 2 + 2.2, dd * 0.1); pal(3.0, 2.4, 4.2, sh.x, 1.2, sh.z, 0xc9c2b0); pal(3.4, 0.3, 4.6, sh.x, 2.5, sh.z, rcol); }  // a carport / shed
    addBoxCol(x, z, ex + 0.4, ez + 0.4, h);
    housesPlaced.push({ x, z, hx: ex / 2, hz: ez / 2 });
    houseDoors.push({ x: x + fx * (dd / 2 + 3.2), z: z + fz * (dd / 2 + 3.2) });
    claim(x, z, ex / 2 + 5, ez / 2 + 5);
    if (rng() < 0.45) { const pk = lat(lw / 2 + 4.2, dd / 2 + 2); parking.push({ x: pk.x, z: pk.z, heading: Math.atan2(fx, fz) }); }
  };

  // --- the main street: shops on both sides of the straight road between the two ring crossings
  {
    const x0 = C.x - ringR(Math.PI) + 8, x1 = C.x + ringR(0) - 8;
    const gapA = C.x - 17, gapB = C.x + 17;                   // the green and the plaza take the middle
    let shopNo = 0;
    for (const side of [-1, 1]) {
      let x = x0 + 8;
      while (x < x1 - 8) {
        const w = rand(10, 13);
        if (x + w / 2 > gapA && x - w / 2 < gapB) { x = gapB + w / 2 + 1; continue; }
        const dpt = rand(8.5, 10.5), two = rng() < 0.7;
        const zc = tz + side * (10.5 + dpt / 2), h = two ? rand(6.6, 7.6) : rand(4.2, 4.8);
        const col = pick(HOUSE_COLORS);
        wall(w, h, dpt, x, 0, zc, col);
        pal(w + 0.3, 0.5, dpt + 0.3, x, 0.25, zc, 0x6b6e76);
        const flat = rng() < 0.55;
        if (flat) { pal(w + 0.6, 0.6, dpt + 0.6, x, h + 0.3, zc, 0xd6d0c2); } else roofOn(x, zc, w, dpt, h, pick(ROOF_COLORS), true, 2.4);
        const fz2 = tz + side * 10.45;                         // the shop face (toward the road)
        // shop window and door
        pal(w * 0.58, 2.1, 0.12, x - w * 0.12, 1.8, fz2 + side * 0.02 * -1, 0x2a3f55);
        pal(1.3, 2.4, 0.14, x + w * 0.3, 1.4, fz2, pick([0x6b4a2e, 0x2f5f8f, 0x8f2f2f]));
        // awning (a slanted slab in front)
        const ac = pick([0x2f7fd1, 0xe85a4f, 0x2fb87a, 0xf2a73b, 0x8a5cd6]);
        pal(w * 0.9, 0.18, 2.0, x, 3.35, tz + side * 9.5, ac);
        for (let k = 0; k < 6; k++) pal(w * 0.9 / 6, 0.2, 2.02, x - w * 0.45 + (k + 0.5) * w * 0.9 / 6, 3.37, tz + side * 9.5, k % 2 ? 0xffffff : ac);
        // a crate or two of goods out front
        if (rng() < 0.6) { pal(0.9, 0.6, 0.7, x - w * 0.35, 0.5, tz + side * 8.4, 0xb08968); pal(0.8, 0.3, 0.6, x - w * 0.35, 0.95, tz + side * 8.4, pick([0xe85a4f, 0xffd23a, 0x6fae5c])); }
        // name board above the awning
        let sg: (typeof signs)[number] | null = null;
        if (shopNo < 22) {
          const nm = SHOPS[shopNo % SHOPS.length]; const k = shopNo % SHOP_COLORS.length;
          sg = { x, y: 4.7, z: tz + side * 10.55, ry: side > 0 ? Math.PI : 0, w: Math.min(w * 0.8, 6), tex: signTexture(bi(nm[0], nm[1]), SHOP_COLORS[k], '#fff7e0') };
          signs.push(sg);
        }
        shopCands.push({ door: { x: x + w * 0.3, z: tz + side * 8.6, h: side > 0 ? Math.PI : 0, span: w }, sign: sg });
        shopNo++;
        addBoxCol(x, zc, w, dpt, h);
        housesPlaced.push({ x, z: zc, hx: w / 2, hz: dpt / 2 });
        x += w / 2 + rand(0.4, 2.2) + (rng() < 0.12 ? 8 : 0) + 0;
        x += w / 2;
      }
    }
    // five of the shops are real (enterable, see valleylife.ts): spread along the street, east (the entry) first; they get their name boards from the Interiors
    {
      const step = shopCands.length / 5;
      for (let i = 0; i < 5; i++) {
        const c = shopCands[Math.min(shopCands.length - 1, Math.floor(i * step + step / 2))];
        if (c.sign) signs.splice(signs.indexOf(c.sign), 1);
        realFronts.push(c.door);
      }
      realFronts.sort((a, b) => b.x - a.x);
    }
    // the plaza: a stone well in the middle of the street's gap, with a bus stop shelter
    const wx = C.x, wz = tz + 14;
    pal(3.4, 0.8, 3.4, wx, 0.4, wz, 0x9a9488); pal(2.4, 0.4, 2.4, wx, 0.9, wz, 0x4aa8d8);
    for (const s of [-1, 1]) pal(0.2, 2.6, 0.2, wx + s * 1.5, 2.0, wz, 0x6b4a2e);
    pal(3.8, 0.25, 2.2, wx, 3.4, wz, 0x8c3b3b);
    addCircle(wx, wz, 2.1);
    // bus stop shelter
    const bx = C.x + 11, bz = tz + 11.5;
    pal(3.4, 0.2, 1.4, bx, 2.7, bz, 0x2f7fd1); pal(3.2, 2.2, 0.12, bx, 1.5, bz + 0.6, 0x9ad0ea);
    for (const s of [-1, 1]) pal(0.12, 2.6, 0.12, bx + s * 1.6, 1.4, bz - 0.6, 0x4a4f58);
    pal(2.6, 0.18, 0.5, bx, 0.6, bz + 0.2, 0x9b6b3f);
    boxes.push({ minX: bx - 1.7, maxX: bx + 1.7, minZ: bz - 0.8, maxZ: bz + 0.8, h: 2.8 });
  }

  // --- the village green: a big oak, benches and flower beds
  {
    const oak = (x: number, z: number, s: number) => {
      const tb = chunk(treeB, x, z);
      tb.cylinder(0.4 * s, 0.6 * s, 4.5 * s, 7, x, 2.25 * s, z, 0x6b4a2e);
      for (const [dx, dy, dz, r] of [[0, 6.2, 0, 3.6], [-2.2, 5.2, 0.8, 2.6], [2.0, 5.4, -0.9, 2.8], [0.6, 7.6, 0.6, 2.4]] as const) {
        const g = new THREE.IcosahedronGeometry(r * s, 0); g.translate(x + dx * s, dy * s, z + dz * s); tb.add(g, pick([0x4f9a4a, 0x5fae52, 0x4a8f46]));
      }
      addCircle(x, z, 0.8 * s);
    };
    oak(GREEN.x, GREEN.z, 1.5);
    for (const [bx, bz, face] of [[-9, 6, 0], [9, 6, 0], [-9, -7, 1], [9, -7, 1]] as const) {
      const x = GREEN.x + bx, z = GREEN.z + bz;
      pal(2.0, 0.12, 0.6, x, 0.55, z, 0x9b6b3f); pal(2.0, 0.6, 0.12, x, 0.9, z + (face === 0 ? 0.3 : -0.3), 0x9b6b3f);
      for (const s of [-0.8, 0.8]) pal(0.1, 0.5, 0.5, x + s, 0.25, z, 0x4a4f58);
      boxes.push({ minX: x - 1, maxX: x + 1, minZ: z - 0.4, maxZ: z + 0.4, h: 1 });
    }
    for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; const x = GREEN.x + Math.cos(a) * 5.5, z = GREEN.z + Math.sin(a) * 4.5; pal(1.4, 0.3, 1.4, x, 0.2, z, 0x7a4a2e); pal(1.2, 0.35, 1.2, x, 0.5, z, pick([0xe85a4f, 0xf4a7b9, 0xffe36a, 0xb084ff, 0xffffff])); }
    groundB.add(disc(GREEN.x, GREEN.z, 21, 0.04), 0x7fc46a);
  }

  // --- the pond with reeds and a little jetty
  {
    groundB.add(disc(POND.x, POND.z, 16, 0.07), 0x3aa0d0);
    groundB.add(disc(POND.x, POND.z, 18.5, 0.05), 0xb8a77a);
    for (let k = 0; k < 14; k++) { const a = rand(0, Math.PI * 2), r = rand(15, 19); pal(0.12, rand(1.1, 1.8), 0.12, POND.x + Math.cos(a) * r, 0.7, POND.z + Math.sin(a) * r, 0x5f8f3a); }
    pal(1.6, 0.18, 7, POND.x, 0.5, POND.z - 12, 0x9b6b3f);
    for (const s of [-1, 1]) for (const k of [0, 1, 2]) pal(0.15, 0.7, 0.15, POND.x + s * 0.7, 0.2, POND.z - 15 + k * 3, 0x6b4a2e);
    circles.push({ x: POND.x, z: POND.z, r: 14 } as CircleCollider);
  }

  // --- the church: a nave, a tower with a spire, a cross and a little graveyard wall
  {
    const x = CHURCH.x, z = CHURCH.z;
    wall(10, 7, 16, x, 0, z, 0xf0e8d8); roofOn(x, z, 10, 16, 7, 0x6b4a3e, false, 3.4);
    wall(5, 12, 5, x, 0, z + 10.5, 0xe8dcc8);
    rockB.cylinder(0, 4.1, 5.5, 4, x, 14.8, z + 10.5, 0x3f4a6b, 0, Math.PI / 4, 0);
    pal(0.25, 2.0, 0.25, x, 18.5, z + 10.5, 0xf0d060); pal(1.2, 0.25, 0.25, x, 18.9, z + 10.5, 0xf0d060);
    pal(1.8, 3.2, 0.2, x, 1.6, z + 13.05, 0x5a3a2a);
    addBoxCol(x, z, 10.4, 16.4, 7); addBoxCol(x, z + 10.5, 5.4, 5.4, 12);
    for (let k = 0; k < 6; k++) { const gx = x - 11 + (k % 3) * 2.4 + 18, gz = z - 4 - Math.floor(k / 3) * 2.8; pal(0.8, 1.1, 0.25, gx, 0.55, gz, 0x9a9a9a); }
  }

  // --- the playground: a slide, a swing frame, a seesaw and a sandbox
  {
    const x = PLAY.x, z = PLAY.z;
    groundB.add(disc(x, z, 15, 0.05), 0xd9c9a0);
    pal(0.3, 3.2, 0.3, x - 4, 1.6, z, 0xd62d3a); pal(0.3, 3.2, 0.3, x - 4, 1.6, z + 3, 0xd62d3a); pal(0.3, 0.3, 3.3, x - 4, 3.1, z + 1.5, 0xd62d3a);
    pal(1.4, 0.15, 1.6, x + 3, 2.0, z - 3, 0x2f7fd1); pal(1.4, 0.15, 5.0, x + 3, 1.0, z - 0.4, 0xffd23a); pal(0.2, 2.0, 0.2, x + 3, 1.0, z - 3.5, 0x4a4f58);
    pal(5.0, 0.25, 0.6, x - 1, 0.6, z + 6, 0x2fb87a); pal(0.3, 0.6, 0.6, x - 1, 0.3, z + 6, 0x4a4f58);
    pal(4.0, 0.4, 4.0, x + 4, 0.2, z + 6, 0xe0c890);
    addBoxCol(x + 3, z, 2, 6, 2.2); addBoxCol(x - 4, z + 1.5, 1.2, 3.8, 3.2);
  }

  // --- the water tower on stilts
  {
    const x = TOWER.x, z = TOWER.z;
    for (const [sx, sz] of [[-2.2, -2.2], [2.2, -2.2], [-2.2, 2.2], [2.2, 2.2]] as const) pal(0.35, 13, 0.35, x + sx, 6.5, z + sz, 0x8c9096);
    rockB.cylinder(3.4, 3.4, 5.5, 10, x, 15.8, z, 0xb9b4a8, 0, 0, 0); rockB.cylinder(0, 3.4, 2.2, 10, x, 19.6, z, 0x6b4a3e, 0, 0, 0);
    addCircle(x, z, 3.2);
  }

  // --- the gas station on the entry road: canopy, two pumps and a kiosk
  {
    const x = GAS.x, z = GAS.z;
    pal(14, 0.5, 8, x, 5.2, z + 7, 0xe8e4d8); pal(14.2, 0.18, 8.2, x, 5.5, z + 7, 0xd62d3a);
    for (const sx of [-5.5, 5.5]) pal(0.5, 5, 0.5, x + sx, 2.5, z + 7, 0xb9b4a8);
    for (const sx of [-2.5, 2.5]) { pal(0.8, 1.6, 0.7, x + sx, 0.8, z + 7, 0xd62d3a); pal(0.6, 0.4, 0.5, x + sx, 1.75, z + 7, 0x2f3a4f); addBoxCol(x + sx, z + 7, 1, 0.9, 1.8); }
    wall(7, 3.8, 5, x - 4, 0, z - 4, 0xf0e8d8); pal(7.6, 0.4, 5.6, x - 4, 3.95, z - 4, 0x8c3b3b);
    addBoxCol(x - 4, z - 4, 7, 5, 3.8);
    signs.push({ x: x + 8.5, y: 6.4, z: z + 7, ry: Math.PI / 2, w: 4.5, tex: signTexture(bi('GAS', '주유소'), '#d62d3a', '#ffffff') });
    pal(0.3, 6, 0.3, x + 8.5, 3, z + 6, 0x4a4f58);
    parking.push({ x: x - 8, z: z + 9, heading: -Math.PI / 2 });
  }

  // --- a barn with a silo, a paddock and hay bales out in the east fields
  {
    const x = -420, z = 215;
    wall(14, 7, 20, x, 0, z, 0xb53a30); roofOn(x, z, 14, 20, 7, 0x4a3a3a, false, 4.6);
    pal(5, 5, 0.2, x, 2.6, z + 10.1, 0xf0e8d8);
    rockB.cylinder(2.6, 2.6, 12, 10, x + 11, 6, z - 4, 0xb9b4a8, 0, 0, 0); rockB.cylinder(0, 2.8, 2.2, 10, x + 11, 13, z - 4, 0x6b6b72, 0, 0, 0);
    addBoxCol(x, z, 14.4, 20.4, 7); addCircle(x + 11, z - 4, 2.7);
    claim(x, z, 22, 20);
    for (let k = 0; k < 6; k++) { const bx = x - 16 - (k % 3) * 2.4, bz = z - 6 + Math.floor(k / 3) * 2.4; rockB.cylinder(1.0, 1.0, 1.4, 8, bx, 0.7, bz, 0xd9c57a, Math.PI / 2, 0, 0); }
    // paddock fence
    const px0 = x - 26, px1 = x + 26, pz0 = z + 18, pz1 = z + 44;
    for (let a = px0; a <= px1; a += 2.2) { pal(0.14, 1.2, 0.14, a, 0.6, pz0, 0x9b6b3f); pal(0.14, 1.2, 0.14, a, 0.6, pz1, 0x9b6b3f); }
    for (let b = pz0; b <= pz1; b += 2.2) { pal(0.14, 1.2, 0.14, px0, 0.6, b, 0x9b6b3f); pal(0.14, 1.2, 0.14, px1, 0.6, b, 0x9b6b3f); }
    for (const yy of [0.5, 1.0]) { pal(px1 - px0, 0.1, 0.1, (px0 + px1) / 2, yy, pz0, 0x9b6b3f); pal(px1 - px0, 0.1, 0.1, (px0 + px1) / 2, yy, pz1, 0x9b6b3f); pal(0.1, 0.1, pz1 - pz0, px0, yy, (pz0 + pz1) / 2, 0x9b6b3f); pal(0.1, 0.1, pz1 - pz0, px1, yy, (pz0 + pz1) / 2, 0x9b6b3f); }
    claim((px0 + px1) / 2, (pz0 + pz1) / 2, 28, 14);
    groundB.add(disc((px0 + px1) / 2, (pz0 + pz1) / 2, 24, 0.04), 0x9fcf7a);
  }

  // --- fields: wheat and crop patches
  {
    const field = (x: number, z: number, w: number, d: number, c1: number, c2: number) => {
      const g = new THREE.PlaneGeometry(w, d); g.rotateX(-Math.PI / 2); g.translate(x, 0.045, z); groundB.add(g, c1);
      for (let k = 0; k < Math.floor(d / 3); k++) { const s = new THREE.PlaneGeometry(w - 1, 1.1); s.rotateX(-Math.PI / 2); s.translate(x, 0.055, z - d / 2 + 1.5 + k * 3); groundB.add(s, c2); }
      claim(x, z, w / 2, d / 2);
    };
    field(-470, 175, 70, 34, 0xd9c57a, 0xbfa950); field(-400, 175, 56, 30, 0x7fb26a, 0x5f9a50);
    field(-470, 450, 80, 36, 0x9a7a5a, 0x7a5a3a); field(-390, 455, 48, 34, 0xd9c57a, 0xbfa950);
  }

  // ------------------------------------------------------------------ houses all round (axis aligned, door toward the nearest road)
  {
    let count = 0;
    for (let tries = 0; tries < 3200 && count < 52; tries++) {
      const x = rand(VALLEY.x0 + 20, VALLEY.x1 - 14), z = rand(VALLEY.z0 + 18, VALLEY.z1 - 18);
      const r = roadDist(x, z);
      if (r.d < 15 || r.d > 30) continue;
      if (Math.hypot(x - C.x, z - C.z) < 20) continue;
      if (!freeRect(x, z, 6, 5.5, 4)) continue;
      const dx = r.p.x - x, dz = r.p.z - z;
      const face = Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? 2 : 3) : (dz > 0 ? 0 : 1);
      house(x, z, face, Math.floor(rand(0, 4)));
      count++;
    }
  }

  // ------------------------------------------------------------------ lamps along the roads and poles with wires
  const lampPts: P[] = [];
  const lamp = (x: number, z: number, side: number) => {
    pal(0.18, 5.4, 0.18, x, 2.7, z, 0x3a3f4a); pal(1.4, 0.14, 0.14, x + side * 0.6, 5.4, z, 0x3a3f4a); pal(0.45, 0.25, 0.45, x + side * 1.2, 5.28, z, 0xfff2c0);
    addCircle(x, z, 0.3);
    lampPts.push({ x: x + side * 1.2, z });
  };
  ring.forEach((p, i) => { if (i % 6 !== 0) return; const q = ring[(i + 1) % ring.length], pr = ring[(i - 1 + ring.length) % ring.length]; const t = Math.hypot(q.x - pr.x, q.z - pr.z) || 1; const nx = -(q.z - pr.z) / t, nz = (q.x - pr.x) / t; const sgn = (i / 6) % 2 ? 1 : -1; lamp(p.x + nx * 7.4 * sgn, p.z + nz * 7.4 * sgn, 0); });
  for (let x = C.x - ringR(Math.PI) + 12; x < C.x + ringR(0) - 10; x += 22) { lamp(x, tz - 7.6, 0); lamp(x + 11, tz + 7.6, 0); }
  for (let x = -350; x > C.x + ringR(0) + 4; x -= 34) lamp(x, tz + (Math.floor(x / 34) % 2 ? 7.4 : -7.4), 0);
  // utility poles along the entry road with sagging wires
  {
    const poles: P[] = [];
    for (let x = -345; x > C.x + ringR(0) + 10; x -= 40) poles.push({ x, z: tz - 10.5 });
    for (const p of poles) { pal(0.3, 9, 0.3, p.x, 4.5, p.z, 0x6b4a2e); pal(0.2, 0.2, 2.6, p.x, 8.4, p.z, 0x6b4a2e); addCircle(p.x, p.z, 0.3); }
    for (let i = 0; i + 1 < poles.length; i++) for (const o of [-1, 0, 1]) {
      const a = poles[i], b = poles[i + 1], L = Math.hypot(b.x - a.x, b.z - a.z);
      const g = new THREE.BoxGeometry(0.05, 0.05, L); g.rotateY(Math.atan2(b.x - a.x, b.z - a.z)); g.translate((a.x + b.x) / 2, 8.0, (a.z + b.z) / 2 + o * 1.0); chunk(palB, a.x, a.z).add(g, 0x23262f);
    }
  }
  // the welcome arch over the entry road
  {
    const x = -332;
    for (const s of [-1, 1]) pal(0.6, 7, 0.6, x, 3.5, tz + s * (HW + 2.2), 0x6b4a2e);
    pal(0.7, 1.4, HW * 2 + 5.4, x, 7.3, tz, 0x6b4a2e);
    signs.push({ x: x + 0.5, y: 7.3, z: tz, ry: Math.PI / 2, w: 12, tex: signTexture(bi('Welcome to Pinewood Heights', '솔숲마을에 어서 오세요'), '#3f6f4a', '#fff7e0') });
    signs.push({ x: x - 0.5, y: 7.3, z: tz, ry: -Math.PI / 2, w: 12, tex: signTexture(bi('Come back soon!', '또 오세요!'), '#3f6f4a', '#fff7e0') });
  }

  // ------------------------------------------------------------------ trees: pines and round trees, thick at the rim, scattered inside
  {
    const pine = (x: number, z: number, s: number) => {
      const tb = chunk(treeB, x, z);
      tb.cylinder(0.25 * s, 0.35 * s, 2.2 * s, 6, x, 1.1 * s, z, 0x6b4a2e);
      tb.cylinder(0, 2.0 * s, 3.6 * s, 7, x, 3.4 * s, z, 0x2f6b46); tb.cylinder(0, 1.6 * s, 3.2 * s, 7, x, 5.2 * s, z, 0x3a7f52); tb.cylinder(0, 1.1 * s, 2.6 * s, 7, x, 6.8 * s, z, 0x4a9460);
      addCircle(x, z, 0.5 * s);
    };
    const round = (x: number, z: number, s: number) => {
      const tb = chunk(treeB, x, z);
      tb.cylinder(0.3 * s, 0.4 * s, 2.6 * s, 6, x, 1.3 * s, z, 0x6b4a2e);
      const g = new THREE.IcosahedronGeometry(2.2 * s, 0); g.translate(x, 4.2 * s, z); tb.add(g, pick([0x5fae52, 0x7fbf5a, 0x4f9a4a, 0xc9a23a, 0xd9742a]));
      addCircle(x, z, 0.5 * s);
    };
    let n = 0;
    for (let tries = 0; tries < 4000 && n < 260; tries++) {
      const rim = rng() < 0.55;
      const x = rim ? (rng() < 0.5 ? rand(VALLEY.x0 + 2, VALLEY.x0 + 40) : rand(VALLEY.x0, VALLEY.x1)) : rand(VALLEY.x0 + 8, VALLEY.x1 - 8);
      const z = rim && rng() < 0.5 ? (rng() < 0.5 ? rand(VALLEY.z0 + 2, VALLEY.z0 + 34) : rand(VALLEY.z1 - 34, VALLEY.z1 - 2)) : rand(VALLEY.z0 + 4, VALLEY.z1 - 4);
      if (!freeRect(x, z, 1.2, 1.2, 2.5)) continue;
      if (roadDist(x, z).d < 16) continue;
      if (Math.hypot(x - C.x, z - tz) < 14 && Math.abs(z - tz) < 24) continue;
      if (rng() < 0.55) pine(x, z, rand(0.9, 1.5)); else round(x, z, rand(0.9, 1.4));
      n++;
    }
  }

  // ------------------------------------------------------------------ build the meshes
  const finish = (m: Map<string, MeshBuilder>, mat: THREE.Material, shadow: boolean) => {
    for (const b of m.values()) { if (b.isEmpty) continue; const mesh = new THREE.Mesh(b.build(), mat); mesh.castShadow = shadow; mesh.receiveShadow = true; group.add(mesh); }
  };
  finish(winB, winMat, true);
  finish(palB, palMat, true);
  finish(treeB, palMat, true);
  const plainMesh = (b: MeshBuilder, mat: THREE.Material, shadow = false, rec = true) => { if (b.isEmpty) return; const m = new THREE.Mesh(b.build(), mat); m.castShadow = shadow; m.receiveShadow = rec; group.add(m); return m; };
  const roadMat = patchSurface(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
  world.roadMaterials.push(roadMat);
  plainMesh(roadB, roadMat);
  plainMesh(walkB, patchSurface(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })));
  plainMesh(lineB, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
  plainMesh(groundB, patchSurface(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, polygonOffset: true, polygonOffsetFactor: -0.5, polygonOffsetUnits: -0.5 })));
  const rockMat = worldMaterial({ side: THREE.DoubleSide });
  plainMesh(rockB, rockMat, true);
  // shop and gate signs (unlit boards)
  for (const s of signs) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(s.w, s.w / 4), new THREE.MeshBasicMaterial({ map: s.tex, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
    m.position.set(s.x, s.y, s.z); m.rotation.y = s.ry; group.add(m);
  }

  // Willow Country, west of the valley behind the mountain pass
  const country = buildCountry(world, { tz, HW, mainX1, winMat, palMat, rockMat });
  samples.push(...country.samples);
  lampPts.push(...country.lamps);
  world.countryLots.push(...country.lots);
  world.hills.push(...country.hills);
  // Frostpeak, the ski valley behind the second tunnel at the far end of Route 10
  const mountain = buildMountain(world);
  samples.push(...mountain.samples);
  lampPts.push(...mountain.lamps);
  world.mountainLots.push(...mountain.lots);
  world.hills.push(...mountain.hills);
  country.fronts.push(...mountain.fronts);

  // street lamp glow (night) and tunnel lamps (always)
  const tex = glowTexture();
  const gpos = new Float32Array(lampPts.length * 3);
  lampPts.forEach((p, i) => { gpos[i * 3] = p.x; gpos[i * 3 + 1] = 5.1; gpos[i * 3 + 2] = p.z; });
  const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.BufferAttribute(gpos, 3));
  const lampMat = new THREE.PointsMaterial({ map: tex, color: 0xffe0a0, size: 5, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true });
  const glow = new THREE.Points(gg, lampMat); glow.frustumCulled = false; group.add(glow);
  const tl: number[] = [];
  for (let x = PORTAL_X - 6; x > EXIT_X + 6; x -= 12) for (const s of [-1, 1]) tl.push(x, 7.6, tz + s * 5);
  const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.Float32BufferAttribute(tl, 3));
  const tunnelLamps = new THREE.Points(tg, new THREE.PointsMaterial({ map: tex, color: 0xffc070, size: 4.2, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true }));
  tunnelLamps.frustumCulled = false; group.add(tunnelLamps);

  world.group.add(group);

  // ------------------------------------------------------------------ people: walking loops (the main street's two pavements, the green, the playground)
  const mkLot = (x0: number, x1: number, z0: number, z1: number): Lot => ({ i: -1, j: -1, x0, x1, z0, z1, district: 'suburb' });
  const x0m = C.x - ringR(Math.PI) + 6, x1m = C.x + ringR(0) - 6;
  world.outLots.push(mkLot(x0m, x1m, tz - 9.7, tz + 9.7), mkLot(GREEN.x - 22, GREEN.x + 22, GREEN.z - 14, GREEN.z + 14), mkLot(PLAY.x - 16, PLAY.x + 16, PLAY.z - 12, PLAY.z + 12));

  // ------------------------------------------------------------------ a minimap of the valley (the city's map does not reach here)
  const regions = buildNewRegions(world);
  samples.push(...regions.flatMap((r) => r.samples));
  const MM = 1.6, mx0 = MTN.x0 - 20, mz0 = COUNTRY.z0 - 20, mw = VALLEY_X - mx0 + 60, md = Math.max(VALLEY.z1, COUNTRY.z1, MTN.z1) - mz0 + 20;
  const mc = document.createElement('canvas'); mc.width = Math.ceil(mw * MM); mc.height = Math.ceil(md * MM);
  const mg = mc.getContext('2d')!;
  mg.fillStyle = '#4f8f4a'; mg.fillRect(0, 0, mc.width, mc.height);
  const X = (x: number) => (x - mx0) * MM, Z = (z: number) => (z - mz0) * MM;
  country.paintMini(mg, X, Z, MM);
  mountain.paintMini(mg, X, Z, MM);
  mg.fillStyle = '#3aa0d0'; mg.beginPath(); mg.arc(X(POND.x), Z(POND.z), 16 * MM, 0, Math.PI * 2); mg.fill();
  mg.fillStyle = '#d9c57a'; for (const f of [[-470, 175, 70, 34], [-390, 455, 48, 34]]) mg.fillRect(X(f[0] - f[2] / 2), Z(f[1] - f[3] / 2), f[2] * MM, f[3] * MM);
  mg.fillStyle = '#7fb26a'; mg.fillRect(X(-400 - 28), Z(175 - 15), 56 * MM, 30 * MM);
  mg.fillStyle = '#9a7a5a'; mg.fillRect(X(-470 - 40), Z(450 - 18), 80 * MM, 36 * MM);
  mg.fillStyle = '#7fc46a'; mg.beginPath(); mg.arc(X(GREEN.x), Z(GREEN.z), 21 * MM, 0, Math.PI * 2); mg.fill();
  mg.fillStyle = '#a89a86'; for (const h of housesPlaced) mg.fillRect(X(h.x - h.hx), Z(h.z - h.hz), h.hx * 2 * MM, h.hz * 2 * MM);
  mg.strokeStyle = '#b9b3a3'; mg.lineCap = 'round'; mg.lineJoin = 'round';
  roadPts.forEach((pts, r) => { mg.lineWidth = Math.max(3, widths[r] * 2 * MM); mg.beginPath(); pts.forEach((p, i) => { if (i === 0) mg.moveTo(X(p.x), Z(p.z)); else mg.lineTo(X(p.x), Z(p.z)); }); if (r === 0) mg.closePath(); mg.stroke(); });
  mg.beginPath(); mg.lineWidth = Math.max(3, HW * 2 * MM); mg.moveTo(X(VALLEY_X + 40), Z(tz)); mg.lineTo(X(C.x - ringR(Math.PI)), Z(tz)); mg.stroke();

  void bi;
  return { samples, ring, tz, group, glow, lampMat, tunnelLamps, parking, fronts: realFronts, houseDoors, waters: [{ x: POND.x, z: POND.z, r: 17, block: 14 }, ...country.waters], regions, minis: [{ canvas: mc, scale: MM, x0: mx0, z0: mz0 }, ...regions.map((r) => r.mini)], country: { group: country.group, routes: country.routes, parking: country.parking, places: country.places, windmill: country.windmill, animals: country.animals, fronts: country.fronts, lookout: country.lookout, camp: country.camp, mill: country.mill }, mountain: { group: mountain.group, routes: mountain.routes, parking: mountain.parking, places: mountain.places, top: mountain.top, bottom: mountain.bottom, mine: mountain.mine }, pond: { x: POND.x, z: POND.z, r: 17 }, farm: { x: -420, z: 215 }, hideouts: [{ x: CHURCH.x + 12, z: CHURCH.z - 14 }, { x: POND.x + 10, z: POND.z + 19 }, { x: -420 - 12, z: 215 + 14 }, { x: GAS.x + 6, z: GAS.z - 10 }, { x: PLAY.x - 9, z: PLAY.z + 10 }], mini: { canvas: mc, scale: MM, x0: mx0, z0: mz0 } };
}

const wrapA = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
const clampN = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));

/** Traffic for the valley's ring road: follows the closed loop in the right-hand lane, stops for cars and people ahead. */
export class OutBrain extends TrafficBrain {
  private idx: number; private dirn: number; private speedWant: number;
  private stuckT = 0; private revT = 0;
  constructor(rng: () => number, private loop: P[], start: number, dir: number) {
    super(rng);
    this.idx = start; this.dirn = dir; this.speedWant = 8 + rng() * 4;
  }
  attach(): void { /* the ring is the only road these cars know */ }
  attachNearest(): void { /* (a police car that stands down goes through here: nothing to do) */ }

  update(dt: number, v: GameVehicle, others: GameVehicle[], _rng: () => number, people: readonly { x: number; z: number; active: boolean }[]): void {
    const c = v.ctrl, n = this.loop.length;
    const px = c.position.x, pz = c.position.z;
    const at = (k: number) => this.loop[((k % n) + n) % n];
    for (let k = 0; k < 6; k++) { const p = at(this.idx); if ((p.x - px) ** 2 + (p.z - pz) ** 2 < 49) this.idx += this.dirn; else break; }
    const a = at(this.idx + this.dirn * 2), b = at(this.idx + this.dirn * 3);
    let tx = b.x - a.x, tz = b.z - a.z; const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl;
    const gx = a.x - tz * 2.7, gz = a.z + tx * 2.7;                  // the right-hand lane (as in the city)
    const diff = wrapA(Math.atan2(gx - px, gz - pz) - c.heading);
    const ctl = v.control;
    ctl.steer = clampN(-diff * 2.4, -1, 1); ctl.handbrake = false; ctl.nitro = false;
    let target = Math.abs(diff) > 0.5 ? 6 : this.speedWant;
    if (v.hold) target = 0;
    const fx = Math.sin(c.heading), fz = Math.cos(c.heading);
    for (const o of others) {
      if (o === v) continue;
      const rx = o.x - px, rz = o.z - pz;
      if (rx > 22 || rx < -22 || rz > 22 || rz < -22) continue;
      const ahead = rx * fx + rz * fz;
      if (ahead < 0 || ahead > 16) continue;
      if (Math.abs(rx * fz - rz * fx) < 2.7) target = Math.min(target, Math.max(0, (ahead - 6.5) * 1.1));
    }
    for (const p of people) {
      if (!p.active) continue;
      const rx = p.x - px, rz = p.z - pz;
      if (rx > 20 || rx < -20 || rz > 20 || rz < -20) continue;
      const ahead = rx * fx + rz * fz;
      if (ahead < 0 || ahead > 16) continue;
      if (Math.abs(rx * fz - rz * fx) < 2.2) target = Math.min(target, Math.max(0, (ahead - 7.5) * 1.2));
    }
    if (this.revT > 0) { this.revT -= dt; ctl.throttle = -1; ctl.steer = -ctl.steer; return; }
    const sp = c.forwardSpeed;
    ctl.throttle = sp < target - 1 ? 1 : sp > target + 1.5 ? -1 : 0;
    if (c.speed < 0.7 && target > 2) { this.stuckT += dt; if (this.stuckT > 2.2) { this.stuckT = 0; this.revT = 1.1; } } else this.stuckT = Math.max(0, this.stuckT - dt);
  }
}

/** The valley and the country at run time: which zone you are in, the welcome banners, the traffic, parked cars and strollers, the animals and the windmill, the lamps at night, and where the police come from. */
export class Outskirts {
  zone: 'city' | 'tunnel' | 'valley' | 'country' | 'mountain' | RegionId = 'city';
  /** Times you have gone up to Frostpeak. */
  mountainVisits = 0;
  /** Times you have driven or walked into the valley (for tests). */
  visits = 0;
  /** Times you have gone out into the country. */
  countryVisits = 0;
  private cars: GameVehicle[] = [];
  private parked: GameVehicle[] = [];
  private seen = new Set<string>();
  private placeT = 0;

  constructor(private game: Game, readonly data: OutData) {}

  get inValley(): boolean { return this.zone === 'valley'; }
  get inCountry(): boolean { return this.zone === 'country'; }
  get inMountain(): boolean { return this.zone === 'mountain'; }
  /** Is this one of the valley's own cars (they stay out of the city's traffic bookkeeping)? */
  isOurs(v: GameVehicle): boolean { return v.traffic instanceof OutBrain; }

  private zoneAt(x: number, z = 0): 'city' | 'tunnel' | 'valley' | 'country' | 'mountain' | RegionId { const rg = regionAt(x, z); if (rg) return rg.id; return x > -10 ? 'city' : x > VALLEY_X ? 'tunnel' : x > VALLEY.x0 - 30 ? 'valley' : x > MTN.exitX ? 'country' : 'mountain'; }

  update(dt: number): void {
    const G = this.game, d = this.data;
    const x = G.focusX;
    d.group.visible = x < 220;
    d.country.group.visible = x < -300;
    d.mountain.group.visible = x < -1900;
    for (const r of d.regions) r.group.visible = regionDist(REGIONS.find((q) => q.id === r.id)!, x, G.focusZ) < 520;
    const night = G.env.night;
    d.lampMat.opacity = Math.min(0.95, night * 1.2);
    if (G.inside) return;
    const z = this.zoneAt(x, G.focusZ);
    if (z !== this.zone) {
      const was = this.zone; this.zone = z;
      if (was === 'valley') this.leaveArea(G.world.outLots);
      if (was === 'country') this.leaveArea(G.world.countryLots);
      if (was === 'mountain') this.leaveArea(G.world.mountainLots);
      const wasReg = d.regions.find((r) => r.id === was); if (wasReg) this.leaveArea(wasReg.lots);
      if (z === 'valley') { this.enterValley(); (G.save.flags ??= {}).reachedValley = 1; G.saveDirty = true; }
      if (z === 'mountain') { this.enterMountain(); (G.save.flags ??= {}).reachedMountain = 1; G.saveDirty = true; }
      if (z === 'country') { this.enterCountry(); (G.save.flags ??= {}).reachedCountry = 1; G.saveDirty = true; }
      const nowReg = d.regions.find((r) => r.id === z);
      if (nowReg) this.enterRegion(nowReg);
      if (z === 'tunnel' && was === 'city') G.hud.toast(bi('The tunnel through the mountain', '산을 뚫은 터널'), 2200);
      if (z === 'city' && was !== 'city') G.hud.toast(bi('Back in the city', '도시로 돌아왔어요'), 2200);
    }
    const reg = this.region;
    if (z === 'valley' || z === 'country' || z === 'mountain' || reg) this.keepCars();
    if (reg) {
      this.placeT -= dt;
      if (this.placeT <= 0) {
        this.placeT = 1;
        for (const p of reg.places) if (!this.seen.has(p.en) && Math.hypot(p.x - G.focusX, p.z - G.focusZ) < p.r) { this.seen.add(p.en); G.hud.toast(bi(p.en, p.ko), 2400); }
      }
      if (reg.land) this.landGuard(reg.land);
    }
    if (z === 'mountain') {
      this.placeT -= dt;
      if (this.placeT <= 0) {
        this.placeT = 1;
        for (const p of d.mountain.places) if (!this.seen.has(p.en) && Math.hypot(p.x - G.focusX, p.z - G.focusZ) < p.r) { this.seen.add(p.en); G.hud.toast(bi(p.en, p.ko), 2400); }
      }
    }
    if (z === 'country') {
      this.animate(dt);
      this.placeT -= dt;
      if (this.placeT <= 0) {
        this.placeT = 1;
        for (const p of d.country.places) if (!this.seen.has(p.en) && Math.hypot(p.x - G.focusX, p.z - G.focusZ) < p.r) { this.seen.add(p.en); G.hud.toast(bi(p.en, p.ko), 2400); }
      }
    }
  }

  /** The windmill turns and the farm animals wander about (only while you are in the country, and only the ones near you). */
  private animate(dt: number): void {
    const d = this.data.country, px = this.game.focusX, pz = this.game.focusZ;
    d.windmill.children.forEach((c) => { if (c.type === 'Group') c.rotation.z += dt * 0.5; });
    for (const a of d.animals) {
      if (a.mounted) continue;
      if ((a.x - px) ** 2 + (a.z - pz) ** 2 > 170 * 170) continue;
      if (a.fleeT) a.fleeT = Math.max(0, a.fleeT - dt);
      a.wait -= dt;
      if (a.wait > 0) continue;
      const dx = a.tx - a.x, dz = a.tz - a.z, L = Math.hypot(dx, dz);
      if (L < 0.6) { a.wait = 2 + rand01() * 7; a.tx = a.rect.x0 + 3 + rand01() * (a.rect.x1 - a.rect.x0 - 6); a.tz = a.rect.z0 + 3 + rand01() * (a.rect.z1 - a.rect.z0 - 6); continue; }
      const sp = a.speed * (a.fleeT ? 5.5 : 1); a.x += (dx / L) * sp * dt; a.z += (dz / L) * sp * dt;
      a.g.position.set(a.x, 0, a.z);
      const want = Math.atan2(dx, dz); a.g.rotation.y += wrapA(want - a.g.rotation.y) * Math.min(1, dt * 3);
    }
  }

  /** The region you are in now, if it is one of the newer ones. */
  get region(): RegionOut | null { return this.data.regions.find((r) => r.id === this.zone) ?? null; }

  private enterRegion(r: RegionOut): void {
    const G = this.game, def = REGIONS.find((q) => q.id === r.id)!;
    (G.save.flags ??= {})[def.flag] = 1; G.saveDirty = true;
    this.visitsOf[r.id] = (this.visitsOf[r.id] ?? 0) + 1;
    G.hud.toast(bi(def.welcome[0], def.welcome[1]), 3600);
    this.keepCars();
    this.parkCars(r.parking, 6);
    G.humans.sendToLots(r.lots, 8);
  }
  /** Times each new region has been entered (tests). */
  visitsOf: Partial<Record<RegionId, number>> = {};

  private lastLand: { x: number; z: number } | null = null;
  /** On the isles only land is walkable and drivable: step back onto it (boats are free to sail). */
  private landGuard(land: (x: number, z: number) => boolean): void {
    const G = this.game, v = G.driving;
    if (v && !G.onFoot && v.ctrl.boat) { this.lastLand = null; return; }
    if (G.isleAdventure?.diving) return;   // swimming a reef
    const x = G.focusX, z = G.focusZ;
    if (land(x, z)) { this.lastLand = { x, z }; return; }
    if (!this.lastLand) return;
    if (v && !G.onFoot) { v.ctrl.position.x = this.lastLand.x; v.ctrl.position.z = this.lastLand.z; v.ctrl.vx = 0; v.ctrl.vz = 0; }
    else if (G.onFoot) { const p = G.humans.player; p.x = this.lastLand.x; p.z = this.lastLand.z; }
  }

  private enterValley(): void {
    const G = this.game;
    this.visits++;
    (G.save.flags ??= {}).outskirts = 1; G.saveDirty = true;
    G.hud.toast(bi('Pinewood Heights - a quiet town beyond the tunnel', '솔숲마을 - 터널 너머의 조용한 동네'), 3600);
    this.keepCars();
    this.parkCars(this.data.parking, 9);
    // the villagers: some of the city's walkers are moved to the village's walking loops
    G.humans.sendToLots(G.world.outLots, 16);
  }

  private enterCountry(): void {
    const G = this.game;
    this.countryVisits++;
    (G.save.flags ??= {}).country = 1; G.saveDirty = true;
    G.hud.toast(bi('Willow Country - farms, a creek and a lake along Route 9', '버들 들판 - 9번 국도를 따라 농장, 개울, 호수'), 3600);
    this.keepCars();
    this.parkCars(this.data.country.parking, 10);
    G.humans.sendToLots(G.world.countryLots, 12);
  }

  private enterMountain(): void {
    const G = this.game;
    this.mountainVisits++;
    G.hud.toast(bi('Frostpeak Ski Resort - a lodge, a slope and a frozen lake', '서리봉 스키장 - 산장, 슬로프, 얼어붙은 호수'), 3600);
    this.keepCars();
    this.parkCars(this.data.mountain.parking, 8);
    G.humans.sendToLots(G.world.mountainLots, 8);
  }

  private parkCars(spots: OutData['parking'], n: number): void {
    const G = this.game;
    for (const s of [...spots].sort(() => G.rng() - 0.5).slice(0, n)) {
      const kind = CIVILIAN_KINDS[Math.floor(G.rng() * CIVILIAN_KINDS.length)];
      if (kind === 'bus') continue;
      const v = G.spawnVehicle(kind, CIVILIAN_COLORS[Math.floor(G.rng() * CIVILIAN_COLORS.length)], s.x, s.z, s.heading, 'parked');
      this.parked.push(v);
    }
  }

  private leaveArea(lots: Lot[]): void {
    const G = this.game;
    for (const v of [...this.cars, ...this.parked]) if (G.vehicles.includes(v) && v !== G.driving) G.removeVehicle(v);
    this.cars = []; this.parked = [];
    G.humans.returnFromLots(lots);
  }

  private keepCars(): void {
    const G = this.game;
    const reg = this.region;
    const routes = reg ? reg.routes : this.zone === 'country' ? this.data.country.routes : this.zone === 'mountain' ? this.data.mountain.routes : [this.data.ring];
    const want = reg ? 5 : this.zone === 'country' ? 8 : this.zone === 'mountain' ? 4 : 6;
    this.cars = this.cars.filter((v) => G.vehicles.includes(v) && v.traffic instanceof OutBrain);
    for (let tries = 0; this.cars.length < want && tries < 40; tries++) {
      const route = routes[this.cars.length % routes.length];
      const k = Math.floor(G.rng() * route.length), dir = this.zone === 'country' && routes.length > 1 && route === routes[1] ? 1 : G.rng() < 0.5 ? 1 : -1;
      const p = route[k], q = route[(k + dir + route.length) % route.length];
      if (Math.hypot(p.x - G.focusX, p.z - G.focusZ) < 40 || Math.hypot(p.x - G.focusX, p.z - G.focusZ) > 380) continue;
      const tx = q.x - p.x, tz = q.z - p.z, tl = Math.hypot(tx, tz) || 1;
      const x = p.x - (tz / tl) * 2.7, z = p.z + (tx / tl) * 2.7;
      if (G.vehicles.some((o) => Math.hypot(o.x - x, o.z - z) < 8)) continue;
      let kind = CIVILIAN_KINDS[Math.floor(G.rng() * CIVILIAN_KINDS.length)]; if (kind === 'bus') kind = 'sedan';
      const v = G.spawnVehicle(kind, CIVILIAN_COLORS[Math.floor(G.rng() * CIVILIAN_COLORS.length)], x, z, Math.atan2(tx, tz), 'traffic');
      v.traffic = new OutBrain(G.rng, route, k, dir);
      this.cars.push(v);
    }
  }

  /** A road spot a good way from the player (for the police): along the ring, the main street or the tunnel. */
  roadPoint(px: number, pz: number, minD: number, maxD: number): { x: number; z: number; heading: number } | null {
    const ok = this.data.samples.filter((s) => { const d = Math.hypot(s.x - px, s.z - pz); return d >= minD && d <= maxD; });
    const pool = ok.length ? ok : this.data.samples.filter((s) => Math.hypot(s.x - px, s.z - pz) >= minD * 0.5);
    if (!pool.length) return null;
    const s = pool[Math.floor(this.game.rng() * pool.length)];
    return { x: s.x, z: s.z, heading: s.heading };
  }
}
