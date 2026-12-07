import * as THREE from 'three';
import { MeshBuilder, makeRng } from './geo';
import { patchSurface } from './surface';
import { bi } from './i18n';
import { ribbon, disc, sampleCurve, signTexture, type P } from './outhelp';
import { MTN } from './mountain';
import type { BoxCollider, CircleCollider, Lot, World } from './world';

/**
 * Willow Country: the open farmland west of Pinewood Heights. A short mountain pass leads out of the valley onto Route 9, which winds west past a
 * windmill, through the hamlet of Willow Creek (a creek with bridges, a shop street, a green), round to Mirror Lake with its dock and campsite.
 * A country loop road circles the hamlet; dirt lanes lead to six farms with paddocks and animals; there are orchards, sunflowers, patchwork fields,
 * forest belts and mountains all round. Built into the same world as the valley, behind invisible walls on every side but the pass.
 */
export const COUNTRY = { x0: -2000, x1: -890, z0: 90, z1: 550 };
/** The pass: Route 9 runs straight between two ridges from the valley's west edge to the open land. */
export const PASS = { x0: -1010, x1: -880, hz: 26 };
export const HC = { x: -1420, z: 330 };
export const LAKE = { x: -1900, z: 330, r: 85, block: 78 };

export interface Animal { kind: number; mounted?: boolean; fleeT?: number; pets?: number; g: THREE.Object3D; x: number; z: number; tx: number; tz: number; rect: { x0: number; x1: number; z0: number; z1: number }; speed: number; wait: number }
export interface CountryOut {
  group: THREE.Group;
  samples: { x: number; z: number; heading: number; ring: boolean }[];
  /** Closed routes for the country's own traffic: the loop road, and Route 9 out and back. */
  routes: P[][];
  parking: { x: number; z: number; heading: number }[];
  lots: Lot[];
  lamps: P[];
  places: { x: number; z: number; r: number; en: string; ko: string }[];
  waters: { x: number; z: number; r: number; block: number }[];
  windmill: THREE.Object3D;
  animals: Animal[];
  /** Real hills (walkable, drivable) and the lookout on top of the first. */
  hills: { x: number; z: number; r: number; h: number }[];
  lookout: { x: number; z: number; y: number };
  /** Door spots of the five real hamlet shops (general store, diner, bait shop, bakery, feed & seed). */
  fronts: { x: number; z: number; h: number; span: number }[];
  /** Where the campfire stories are told, and the windmill's foot. */
  camp: { x: number; z: number };
  mill: { x: number; z: number };
  /** Paints the country onto the shared minimap canvas. */
  paintMini: (c: CanvasRenderingContext2D, X: (x: number) => number, Z: (z: number) => number, MM: number) => void;
}

export interface CountryEnv { tz: number; HW: number; mainX1: number; winMat: THREE.Material; palMat: THREE.Material; rockMat: THREE.Material }

const HOUSE_COLORS = [0xf2e3c6, 0xe8c9b0, 0xc9dbe8, 0xd4e8c9, 0xf0d2d2, 0xf7e9a8, 0xe3b9a0, 0xb9d3c4, 0xd9c7e8, 0xf4cf9a];
const ROOF_COLORS = [0xb5543a, 0x7a5a45, 0x4a5a7a, 0x8c3b3b, 0x5d6b4a, 0x6b4a6b, 0x3f5f6b];
const FACE: [number, number][] = [[0, 1], [0, -1], [1, 0], [-1, 0]];
const HAMLET: [string, string][] = [['General Store', '잡화점'], ['Willow Diner', '버들 식당'], ['Feed & Seed', '농자재 가게'], ['Garage', '정비소'], ['Grange Hall', '마을회관'], ['Bakery', '빵집'], ['Post Box', '우체통'], ['Schoolhouse', '분교'], ['Bait & Tackle', '낚시 가게'], ['Hardware', '철물점']];
/** Hamlet building numbers (0..9, see HAMLET) that are real shops: general, diner, bait, bakery, feed. */
const REAL_HAMLET = [0, 1, 8, 5, 2];
const HAMLET_COLORS = ['#c9503a', '#2f7fd1', '#2fb87a', '#8a5cd6', '#e0a030', '#d6567a', '#3a8f8f', '#7a5a3a'];

export function buildCountry(world: World, e: CountryEnv): CountryOut {
  const rng = makeRng(31337);
  const rand = (a: number, b: number) => a + (b - a) * rng();
  const pick = <T,>(a: readonly T[]): T => a[Math.floor(rng() * a.length)];
  const { tz } = e;
  const boxes = world.boxes, circles = world.circles;
  const group = new THREE.Group(); group.name = 'country';

  // ---------------------------------------------------------------- builders
  const winB = new Map<string, MeshBuilder>(), palB = new Map<string, MeshBuilder>(), treeB = new Map<string, MeshBuilder>();
  const chunk = (m: Map<string, MeshBuilder>, x: number, z: number): MeshBuilder => {
    const k = `${Math.floor(x / 80)},${Math.floor(z / 80)}`;
    let b = m.get(k); if (!b) { b = new MeshBuilder(); m.set(k, b); }
    return b;
  };
  const roadB = new MeshBuilder(), walkB = new MeshBuilder(), lineB = new MeshBuilder(), groundB = new MeshBuilder(), rockB = new MeshBuilder();
  const pal = (w: number, h: number, d: number, x: number, y: number, z: number, color: number) => chunk(palB, x, z).box(w, h, d, x, y, z, color);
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
  const roofOn = (x: number, z: number, ex: number, ez: number, h: number, color: number, ridgeAlongX: boolean, rh: number) => {
    chunk(palB, x, z).box(ex + 0.9, rh, ez + 0.9, x, h + rh / 2, z, color, (p) => {
      for (let n = 0; n < p.count; n++) if (p.getY(n) > 0) { if (ridgeAlongX) p.setZ(n, 0); else p.setX(n, 0); }
    });
  };

  // ground: one big meadow under everything (with a wide margin so nothing shows behind the mountains)
  groundB.add(new THREE.PlaneGeometry(COUNTRY.x1 - COUNTRY.x0 + 160, COUNTRY.z1 - COUNTRY.z0 + 260).rotateX(-Math.PI / 2).translate((COUNTRY.x0 - 160 + COUNTRY.x1) / 2, 0.03, (COUNTRY.z0 + COUNTRY.z1) / 2), 0x9bcc7c);

  // ---------------------------------------------------------------- roads
  const samples: CountryOut['samples'] = [];
  const roadPts: P[][] = [], widths: number[] = [];
  const keepouts: { x0: number; x1: number; z0: number; z1: number }[] = [];
  const claim = (x: number, z: number, hx: number, hz: number) => { keepouts.push({ x0: x - hx, x1: x + hx, z0: z - hz, z1: z + hz }); };
  const roadDist = (x: number, z: number): { d: number; p: P } => {
    let d = Infinity, bp: P = { x, z };
    for (const pts of roadPts) for (const p of pts) { const dd = Math.hypot(p.x - x, p.z - z); if (dd < d) { d = dd; bp = p; } }
    return { d, p: bp };
  };
  const freeRect = (x: number, z: number, hx: number, hz: number, gap: number): boolean => {
    for (const k of keepouts) if (x + hx + gap > k.x0 && x - hx - gap < k.x1 && z + hz + gap > k.z0 && z - hz - gap < k.z1) return false;
    for (let r = 0; r < roadPts.length; r++) {
      const need = widths[r] + gap + Math.max(hx, hz) * 0.9;
      for (const p of roadPts[r]) if ((p.x - x) ** 2 + (p.z - z) ** 2 < need * need) return false;
    }
    return true;
  };
  const addRoad = (pts: P[], hw: number, closed: boolean, o: { line?: boolean; color?: number; verge?: boolean } = {}) => {
    roadB.add(ribbon(pts, hw, 0.12, closed), o.color ?? 0x3d4047);
    if (o.verge !== false) { groundB.add(ribbon(pts, 1.6, 0.05, closed, hw + 1.6), 0xb9ab7e); groundB.add(ribbon(pts, 1.6, 0.05, closed, -(hw + 1.6)), 0xb9ab7e); }
    if (o.line !== false) lineB.add(ribbon(pts, 0.13, 0.15, closed, 0, (i) => i % 4 < 2 && (closed || (i > 3 && i < pts.length - 5))), 0xf0d060);
    roadPts.push(pts); widths.push(hw);
    pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length], pr = pts[(i - 1 + pts.length) % pts.length]; samples.push({ x: p.x, z: p.z, heading: Math.atan2(q.x - pr.x, q.z - pr.z), ring: false }); });
  };
  const headingAt = (x: number, z: number): number => {
    let bd = Infinity, bh = 0;
    for (const s of samples) { const d = (s.x - x) ** 2 + (s.z - z) ** 2; if (d < bd) { bd = d; bh = s.heading; } }
    return bh;
  };

  // Route 9: out of the valley, straight through the pass, then winding west to the lake
  const r9c: P[] = ([[e.mainX1, 0], [-830, 0], [-900, 0], [-960, 0], [-1010, 0], [-1100, 22], [-1200, -28], [-1290, -8], [-1380, 4], [-1460, 0], [-1550, 16], [-1650, -18], [-1740, 8], [-1810, 0]] as [number, number][]).map(([x, d]) => ({ x, z: tz + d }));
  const r9 = sampleCurve(r9c, false, 5);
  addRoad(r9, 5, false);
  // Route 10: a branch south of Mirror Lake to the Frostpeak tunnel
  const b0 = r9.find((p) => p.x <= -1700)!;
  const r10 = sampleCurve([b0, { x: -1735, z: 400 }, { x: -1775, z: 462 }, { x: -1845, z: MTN.tz }, { x: -1940, z: MTN.tz + 4 }, { x: MTN.portalX, z: MTN.tz }], false, 5);
  addRoad(r10, 5, false);
  const zOn = (x: number): number => { let bd = Infinity, bz = tz; for (const p of r9) { const d = Math.abs(p.x - x); if (d < bd) { bd = d; bz = p.z; } } return bz; };
  // the country loop round the hamlet
  const lc: P[] = [];
  for (let k = 0; k < 18; k++) { const t = (k / 18) * Math.PI * 2; lc.push({ x: HC.x + Math.cos(t) * (205 + 14 * Math.sin(3 * t) + rand(-6, 6)), z: HC.z + Math.sin(t) * (135 + 10 * Math.sin(2 * t + 1) + rand(-5, 5)) }); }
  const loop = sampleCurve(lc, true, 6);
  addRoad(loop, 4.8, true);
  // turnarounds at both ends of the traffic stretch of Route 9
  const endE = r9.find((p) => p.x <= -1040)!, endW = r9[r9.length - 1];
  roadB.add(disc(endE.x, endE.z, 13, 0.12), 0x3d4047); roadB.add(disc(endW.x, endW.z, 17, 0.12), 0x3d4047);
  // traffic routes: the loop, and Route 9 forward and back
  const fwd = r9.filter((p) => p.x <= endE.x && p.x >= endW.x);
  const out2: P[] = [...fwd, ...[...fwd].reverse()];
  const lane = (from: P, to: P, bend: number): P[] => {
    const mx = (from.x + to.x) / 2, mz = (from.z + to.z) / 2, dx = to.x - from.x, dz = to.z - from.z, L = Math.hypot(dx, dz) || 1;
    const pts = sampleCurve([from, { x: mx - (dz / L) * bend, z: mz + (dx / L) * bend }, to], false, 5);
    addRoad(pts, 2.6, false, { line: false, color: 0x8a7656, verge: false });
    return pts;
  };

  // ---------------------------------------------------------------- the creek and its bridges
  const creekC: P[] = [[-1300, 80], [-1330, 160], [-1315, 240], [-1345, 320], [-1330, 400], [-1360, 470], [-1340, 560]].map(([x, z]) => ({ x, z }));
  const creek = sampleCurve(creekC, false, 5);
  groundB.add(ribbon(creek, 3.6, 0.07, false), 0x3aa0d0);
  groundB.add(ribbon(creek, 1.2, 0.055, false, 4.8), 0xb8a77a); groundB.add(ribbon(creek, 1.2, 0.055, false, -4.8), 0xb8a77a);
  const bridges: P[] = [];
  creek.forEach((p, i) => {
    const rd = roadDist(p.x, p.z);
    if (rd.d < 9) { if (!bridges.some((b) => Math.hypot(b.x - rd.p.x, b.z - rd.p.z) < 14) && rd.d < 5) bridges.push({ x: rd.p.x, z: rd.p.z }); }
    else if (i % 2 === 0) addCircle(p.x, p.z, 2.9);
  });
  for (const b of bridges) {
    const h = headingAt(b.x, b.z), hw = 5;
    for (const s of [-1, 1]) {
      const ox = Math.cos(h) * s * (hw + 0.5), oz = -Math.sin(h) * s * (hw + 0.5);
      chunk(palB, b.x, b.z).rotatedBox(0.3, 0.9, 14, b.x + ox, 0.6, b.z + oz, 0, h, 0, 0x8b6a4a);
      chunk(palB, b.x, b.z).rotatedBox(0.45, 0.25, 14, b.x + ox, 1.1, b.z + oz, 0, h, 0, 0x6b4a2e);
    }
  }

  // ---------------------------------------------------------------- claimed places
  const SITES = { green: { x: HC.x, z: 258 }, orchard: { x: -1700, z: 190 }, sun: { x: -1600, z: 440 }, mill: { x: -1105, z: 262 }, camp: { x: -1835, z: 432 }, cabins: { x: -1985, z: 250 } };
  claim(SITES.green.x, SITES.green.z, 26, 18); claim(SITES.orchard.x, SITES.orchard.z, 38, 26); claim(SITES.sun.x, SITES.sun.z, 24, 16);
  claim(SITES.mill.x, SITES.mill.z, 26, 22); claim(-1045, 268, 36, 36); claim(SITES.camp.x, SITES.camp.z, 28, 22); claim(LAKE.x, LAKE.z, LAKE.r + 14, LAKE.r + 14);
  claim(-1420, tz, 92, 22);                      // the hamlet street
  claim(-1815, tz, 28, 24);                      // the lakeside car park
  claim(SITES.cabins.x, SITES.cabins.z, 20, 24);

  const lamps: P[] = [];
  const lamp = (x: number, z: number) => {
    pal(0.18, 5.4, 0.18, x, 2.7, z, 0x3a3f4a); pal(1.4, 0.14, 0.14, x, 5.4, z, 0x3a3f4a); pal(0.45, 0.25, 0.45, x + 0.6, 5.28, z, 0xfff2c0);
    addCircle(x, z, 0.3); lamps.push({ x: x + 0.6, z });
  };
  const bldgs: { x: number; z: number; hx: number; hz: number }[] = [];
  const parking: CountryOut['parking'] = [];
  const fronts: CountryOut['fronts'] = [];
  const signs: { x: number; y: number; z: number; ry: number; w: number; tex: THREE.CanvasTexture }[] = [];
  signs.push({ x: b0.x + 8, y: 3.4, z: b0.z + 9, ry: 0, w: 4.6, tex: signTexture(bi('Frostpeak Ski Resort', '서리봉 스키장'), '#2f6b9a', '#ffffff') });
  const places: CountryOut['places'] = [
    { x: -945, z: tz, r: 45, en: 'Pine Pass', ko: '솔고개' }, { x: SITES.mill.x, z: SITES.mill.z, r: 60, en: 'Old Windmill', ko: '오래된 풍차' },
    { x: HC.x, z: tz, r: 90, en: 'Willow Creek', ko: '버들개울 마을' }, { x: SITES.orchard.x, z: SITES.orchard.z, r: 55, en: 'Apple Orchard', ko: '사과 과수원' },
    { x: -1045, z: 268, r: 34, en: 'Lookout Hill', ko: '전망 언덕' }, { x: LAKE.x + 40, z: LAKE.z, r: 110, en: 'Mirror Lake', ko: '거울 호수' },
  ];
  const fieldRects: { x: number; z: number; w: number; d: number; c: string }[] = [];

  // ---------------------------------------------------------------- the pass: two ridges and a straight road between them
  {
    const wallH = 60;
    const addWall = (x0: number, x1: number, z0: number, z1: number) => boxes.push({ minX: x0, maxX: x1, minZ: z0, maxZ: z1, h: wallH });
    addWall(PASS.x0, PASS.x1, -14, tz - PASS.hz); addWall(PASS.x0, PASS.x1, tz + PASS.hz, 616);
    addWall(COUNTRY.x0 - 80, PASS.x0, -14, COUNTRY.z0); addWall(COUNTRY.x0 - 80, PASS.x0, COUNTRY.z1, 616);
    addWall(COUNTRY.x0 - 80, COUNTRY.x0, -14, MTN.tz - MTN.hole); addWall(COUNTRY.x0 - 80, COUNTRY.x0, MTN.tz + MTN.hole, 616);   // (the gap is the Frostpeak tunnel's mouth)
    for (let n = 0; n < 22; n++) {
      const side = n % 2 ? 1 : -1, r = rand(22, 46), h = rand(26, 64);
      const x = rand(PASS.x0 + 10, PASS.x1 - 6), z = tz + side * (PASS.hz + r * 0.85 + rand(2, 14));
      rockB.cylinder(0, r, h, 5, x, h / 2, z, pick([0x6f8f86, 0x7a9a8a, 0x83a08f, 0x6b8794]), 0, rand(0, 3), 0);
    }
    // a stone arch sign at each end of the pass, and a speed-limit board
    signs.push({ x: -905, y: 4.4, z: tz - 7.5, ry: Math.PI / 2, w: 6, tex: signTexture(bi('Route 9 - Willow Country', '9번 국도 - 버들 들판'), '#2f6b4a', '#fff7e0') });
    signs.push({ x: -1000, y: 4.4, z: tz + 7.5, ry: -Math.PI / 2, w: 6, tex: signTexture(bi('Pinewood Heights', '솔숲마을'), '#2f6b4a', '#fff7e0') });
    for (const px of [-905, -1000]) pal(0.25, 4.4, 0.25, px, 2.2, px === -905 ? tz - 7.5 : tz + 7.5, 0x6b4a2e);
  }

  // ---------------------------------------------------------------- cottages and farms
  const cottage = (x: number, z: number, face: number, style: number, tall = false) => {
    const [fx, fz] = FACE[face];
    const lw = rand(7.5, 10.5), dd = rand(6, 8.5), two = tall || style === 2 || (style === 1 && rng() < 0.4);
    const h = two ? rand(6.2, 6.8) : rand(3.4, 4.2);
    const ex = fz !== 0 ? lw : dd, ez = fz !== 0 ? dd : lw;
    wall(ex, h, ez, x, 0, z, pick(HOUSE_COLORS));
    pal(ex + 0.3, 0.6, ez + 0.3, x, 0.3, z, 0x8a8f99);
    const rcol = pick(ROOF_COLORS);
    roadOrFlat(x, z, ex, ez, h, rcol, style);
    pal(fz !== 0 ? 1.2 : 0.2, 2.2, fz !== 0 ? 0.2 : 1.2, x + fx * (dd / 2 + 0.05), 1.1, z + fz * (dd / 2 + 0.05), pick([0x6b4a2e, 0x2f5f8f, 0x8f2f2f, 0x2f6b4a]));
    pal(fz !== 0 ? 2.8 : 1.8, 0.2, fz !== 0 ? 1.8 : 2.8, x + fx * (dd / 2 + 0.9), 2.7, z + fz * (dd / 2 + 0.9), rcol);
    pal(fz !== 0 ? 2.4 : 1.4, 0.25, fz !== 0 ? 1.4 : 2.4, x + fx * (dd / 2 + 0.9), 0.2, z + fz * (dd / 2 + 0.9), 0xcfc8b8);
    pal(0.7, 2.6, 0.7, x - fx * 0.5 + (fz !== 0 ? lw * 0.3 : 0), h + 1.8, z - fz * 0.5 + (fx !== 0 ? lw * 0.3 : 0), 0xb08968);
    const mx = x + fx * (dd / 2 + 6) + (fz !== 0 ? lw / 2 + 2 : 0), mz = z + fz * (dd / 2 + 6) + (fx !== 0 ? lw / 2 + 2 : 0);
    pal(0.12, 1.0, 0.12, mx, 0.5, mz, 0x6b4a2e); pal(0.5, 0.3, 0.35, mx, 1.1, mz, pick([0xd62d3a, 0x2f7fd1, 0x2fb87a]));
    addBoxCol(x, z, ex + 0.4, ez + 0.4, h);
    bldgs.push({ x, z, hx: ex / 2, hz: ez / 2 });
    claim(x, z, ex / 2 + 4, ez / 2 + 4);
    if (rng() < 0.5) parking.push({ x: x + fx * (dd / 2 + 7) - (fz !== 0 ? lw / 2 + 4 : 0), z: z + fz * (dd / 2 + 7) - (fx !== 0 ? lw / 2 + 4 : 0), heading: Math.atan2(fx, fz) });
    return { ex, ez, dd, lw };
  };
  function roadOrFlat(x: number, z: number, ex: number, ez: number, h: number, color: number, style: number): void {
    if (style === 3) pal(ex + 0.7, 0.4, ez + 0.7, x, h + 0.2, z, color); else roofOn(x, z, ex, ez, h, color, rng() < 0.5, rand(2, 3));
  }
  const fenceRect = (x0: number, z0: number, x1: number, z1: number, gate = -1) => {
    const post = (x: number, z: number) => pal(0.14, 1.2, 0.14, x, 0.6, z, 0x9b6b3f);
    for (let a = x0; a <= x1; a += 2.4) { post(a, z0); if (gate !== 0 || Math.abs(a - (x0 + x1) / 2) > 3) post(a, z1); }
    for (let b = z0; b <= z1; b += 2.4) { post(x0, b); post(x1, b); }
    for (const yy of [0.5, 1.0]) { pal(x1 - x0, 0.1, 0.1, (x0 + x1) / 2, yy, z0, 0x9b6b3f); pal(x1 - x0, 0.1, 0.1, (x0 + x1) / 2, yy, z1, 0x9b6b3f); pal(0.1, 0.1, z1 - z0, x0, yy, (z0 + z1) / 2, 0x9b6b3f); pal(0.1, 0.1, z1 - z0, x1, yy, (z0 + z1) / 2, 0x9b6b3f); }
  };
  const animals: Animal[] = [];
  const cowMat = [new THREE.MeshStandardMaterial({ color: 0xf2efe6, roughness: 0.9 }), new THREE.MeshStandardMaterial({ color: 0x4a3a30, roughness: 0.9 }), new THREE.MeshStandardMaterial({ color: 0xc58a55, roughness: 0.9 })];
  const bx = new THREE.BoxGeometry(1, 1, 1);
  const part = (g: THREE.Group, m: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number) => { const o = new THREE.Mesh(bx, m); o.scale.set(w, h, d); o.position.set(x, y, z); o.castShadow = true; g.add(o); };
  const makeAnimal = (kind: number): THREE.Group => {
    const g = new THREE.Group();
    if (kind === 0) {               // a cow
      const c = pick(cowMat), dark = cowMat[1];
      part(g, c, 0.9, 0.9, 1.9, 0, 1.15, 0); part(g, c, 0.55, 0.55, 0.6, 0, 1.45, 1.1); part(g, dark, 0.5, 0.35, 0.3, 0, 1.3, 1.5);
      for (const sx of [-0.3, 0.3]) for (const sz of [-0.7, 0.7]) part(g, c, 0.2, 0.75, 0.2, sx, 0.4, sz);
      part(g, dark, 0.5, 0.4, 0.5, 0.2, 1.4, -0.2);
    } else if (kind === 2) {        // a chicken
      const w = new THREE.MeshStandardMaterial({ color: 0xf4efe0, roughness: 0.9 }), r = new THREE.MeshStandardMaterial({ color: 0xd62d3a, roughness: 0.9 }), y = new THREE.MeshStandardMaterial({ color: 0xf2a73b, roughness: 0.9 });
      part(g, w, 0.35, 0.35, 0.5, 0, 0.45, 0); part(g, w, 0.22, 0.25, 0.22, 0, 0.75, 0.25); part(g, r, 0.06, 0.12, 0.14, 0, 0.92, 0.25); part(g, y, 0.08, 0.06, 0.12, 0, 0.72, 0.4); part(g, w, 0.3, 0.3, 0.12, 0, 0.62, -0.3);
      for (const sx of [-0.08, 0.08]) part(g, y, 0.04, 0.3, 0.04, sx, 0.15, 0);
    } else if (kind === 3) {        // a horse
      const c = pick([0x6b4a2e, 0x3a2a20, 0xa8743a, 0xd8d0c0]); const hm = new THREE.MeshStandardMaterial({ color: c, roughness: 0.9 }), mane = cowMat[1];
      part(g, hm, 0.7, 0.8, 1.9, 0, 1.45, 0); part(g, hm, 0.35, 0.9, 0.5, 0, 2.0, 0.95); part(g, hm, 0.3, 0.35, 0.7, 0, 2.35, 1.35); part(g, mane, 0.12, 0.7, 0.9, 0, 2.05, 0.6); part(g, mane, 0.12, 0.6, 0.2, 0, 1.3, -1.05);
      for (const sx of [-0.25, 0.25]) for (const sz of [-0.75, 0.75]) part(g, hm, 0.18, 1.1, 0.18, sx, 0.55, sz);
    } else {                        // a sheep
      part(g, cowMat[0], 0.8, 0.7, 1.1, 0, 0.85, 0); part(g, cowMat[1], 0.35, 0.35, 0.4, 0, 1.0, 0.7);
      for (const sx of [-0.25, 0.25]) for (const sz of [-0.35, 0.35]) part(g, cowMat[1], 0.12, 0.5, 0.12, sx, 0.25, sz);
    }
    return g;
  };
  const populate = (rect: Animal['rect'], kind: number, n: number) => {
    for (let k = 0; k < n; k++) {
      const g = makeAnimal(kind), x = rand(rect.x0 + 3, rect.x1 - 3), z = rand(rect.z0 + 3, rect.z1 - 3);
      g.position.set(x, 0, z); g.rotation.y = rand(0, 6.28); group.add(g);
      animals.push({ kind, g, x, z, tx: x, tz: z, rect, speed: kind === 0 ? 0.7 : kind === 3 ? 1.0 : kind === 2 ? 0.8 : 0.9, wait: rand(0, 6) });
    }
  };
  const farm = (x: number, z: number, kind: number, tractor: boolean, extra = -1) => {
    const rd = roadDist(x, z), dx = rd.p.x - x, dz = rd.p.z - z;
    const face = Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? 2 : 3) : (dz > 0 ? 0 : 1);
    const [fx, fz] = FACE[face], sx = -fz, sz = fx;                     // forward (to the road) and sideways
    const hs = cottage(x, z, face, 2, true);
    // lane from the road to the farmhouse gate
    const gate: P = { x: x + fx * (hs.dd / 2 + 7), z: z + fz * (hs.dd / 2 + 7) };
    lane(rd.p, gate, rand(-10, 10));
    // the barn and silo to one side, a hay stack, the paddock behind
    const bxp = x + sx * 28 - fx * 4, bzp = z + sz * 28 - fz * 4;
    const along = fz !== 0;
    const bw = along ? 12 : 16, bd = along ? 16 : 12;
    wall(bw, 7, bd, bxp, 0, bzp, 0xb53a30); roofOn(bxp, bzp, bw, bd, 7, 0x4a3a3a, !along, 4.4);
    pal(along ? 5 : 0.2, 5, along ? 0.2 : 5, bxp + (along ? 0 : fx * 6.1), 2.6, bzp + (along ? fz * 8.1 : 0), 0xf0e8d8);
    addBoxCol(bxp, bzp, bw + 0.4, bd + 0.4, 7); claim(bxp, bzp, 14, 14);
    const sxp = bxp + sx * 11, szp = bzp + sz * 11;
    rockB.cylinder(2.6, 2.6, 12, 10, sxp, 6, szp, 0xb9b4a8, 0, 0, 0); rockB.cylinder(0, 2.8, 2.2, 10, sxp, 13, szp, 0x6b6b72, 0, 0, 0); addCircle(sxp, szp, 2.7);
    for (let k = 0; k < 5; k++) rockB.cylinder(1.0, 1.0, 1.4, 8, bxp - fx * 12 - sx * (k % 3) * 2.4, 0.7, bzp - fz * 12 - sz * (k % 3) * 2.4 + (k > 2 ? 2.4 : 0), 0xd9c57a, Math.PI / 2, 0, 0);
    const pcx = x - fx * 36 + sx * 4, pcz = z - fz * 36 + sz * 4, phx = along ? 22 : 15, phz = along ? 15 : 22;
    fenceRect(pcx - phx, pcz - phz, pcx + phx, pcz + phz);
    groundB.add(disc(pcx, pcz, Math.min(phx, phz) + 5, 0.04), 0xa6d584);
    claim(pcx, pcz, phx + 2, phz + 2); claim(x, z, 26, 26);
    populate({ x0: pcx - phx, x1: pcx + phx, z0: pcz - phz, z1: pcz + phz }, kind, 4);
    if (extra >= 0) populate({ x0: pcx - phx, x1: pcx + phx, z0: pcz - phz, z1: pcz + phz }, extra, extra === 2 ? 6 : 2);
    if (tractor) {
      const tx = x + sx * 14 + fx * 14, tzp = z + sz * 14 + fz * 14;
      pal(1.6, 1.1, 3, tx, 1.0, tzp, 0xd62d3a); pal(1.4, 1.2, 1.4, tx, 2.0, tzp - 0.6, 0x2f7fd1);
      for (const s of [-1, 1]) { rockB.cylinder(0.9, 0.9, 0.5, 10, tx + s * 1.0, 0.9, tzp - 0.9, 0x222226, 0, 0, Math.PI / 2); rockB.cylinder(0.55, 0.55, 0.4, 10, tx + s * 0.9, 0.55, tzp + 1.0, 0x222226, 0, 0, Math.PI / 2); }
      addBoxCol(tx, tzp, 2.6, 3.6, 2.4);
    }
    parking.push({ x: gate.x + sx * 4, z: gate.z + sz * 4, heading: Math.atan2(fx, fz) });
  };
  ([[-1250, 135, 0, true], [-1600, 130, 1, false], [-1200, 520, 0, false], [-1560, 515, 1, true], [-1085, 430, 0, false], [-1090, 215, 1, false]] as [number, number, number, boolean][]).forEach(([fx0, fz0, kind, tr], i) => farm(fx0, fz0, kind, tr, [3, 2, 2, 3, 2, 2][i]));

  // ---------------------------------------------------------------- the hamlet: a shop street along Route 9 (west of the creek)
  {
    const row = [-1486, -1459, -1432, -1405, -1378];
    let no = 0;
    for (const side of [-1, 1]) for (const cx of row) {
      const zr = zOn(cx), w = 11, dpt = rand(8.5, 10), two = rng() < 0.55, h = two ? rand(6.4, 7.4) : rand(4.2, 4.8);
      const zc = zr + side * (5 + 5.6 + dpt / 2), face = zr + side * 10.6;
      wall(w, h, dpt, cx, 0, zc, pick(HOUSE_COLORS)); pal(w + 0.3, 0.5, dpt + 0.3, cx, 0.25, zc, 0x6b6e76);
      if (rng() < 0.5) pal(w + 0.6, 0.6, dpt + 0.6, cx, h + 0.3, zc, 0xd6d0c2); else roofOn(cx, zc, w, dpt, h, pick(ROOF_COLORS), true, 2.4);
      pal(w * 0.58, 2.0, 0.12, cx - w * 0.12, 1.8, face - side * 0.05, 0x2a3f55); pal(1.3, 2.4, 0.14, cx + w * 0.3, 1.4, face - side * 0.05, pick([0x6b4a2e, 0x2f5f8f, 0x8f2f2f]));
      const ac = pick([0x2f7fd1, 0xe85a4f, 0x2fb87a, 0xf2a73b, 0x8a5cd6]);
      pal(w * 0.9, 0.18, 2.0, cx, 3.3, zr + side * 9.6, ac);
      for (let k = 0; k < 6; k++) pal(w * 0.9 / 6, 0.2, 2.02, cx - w * 0.45 + (k + 0.5) * w * 0.9 / 6, 3.32, zr + side * 9.6, k % 2 ? 0xffffff : ac);
      if (rng() < 0.6) { pal(0.9, 0.6, 0.7, cx - w * 0.35, 0.5, zr + side * 8.6, 0xb08968); pal(0.8, 0.3, 0.6, cx - w * 0.35, 0.95, zr + side * 8.6, pick([0xe85a4f, 0xffd23a, 0x6fae5c])); }
      const nm = HAMLET[no % HAMLET.length];
      const real = REAL_HAMLET.indexOf(no);
      if (real >= 0) fronts[real] = { x: cx + w * 0.3, z: zr + side * 8.6, h: side > 0 ? Math.PI : 0, span: w };
      else signs.push({ x: cx, y: 4.7, z: zr + side * 10.7, ry: side > 0 ? Math.PI : 0, w: 6, tex: signTexture(bi(nm[0], nm[1]), HAMLET_COLORS[no % HAMLET_COLORS.length], '#fff7e0') });
      no++;
      addBoxCol(cx, zc, w, dpt, h); bldgs.push({ x: cx, z: zc, hx: w / 2, hz: dpt / 2 });
    }
    for (let x = -1496; x < -1372; x += 22) { lamp(x, zOn(x) - 7.6); lamp(x + 11, zOn(x + 11) + 7.6); }
    for (const x of [-1470, -1440, -1410, -1380]) parking.push({ x, z: zOn(x) + 3.0, heading: -Math.PI / 2 }, { x: x + 12, z: zOn(x + 12) - 3.0, heading: Math.PI / 2 });
    // the hamlet green north of the street: a gazebo, benches and a big tree
    const g0 = SITES.green;
    groundB.add(disc(g0.x, g0.z, 22, 0.04), 0x7fc46a);
    for (const [sx, sz] of [[-2.6, -2.6], [2.6, -2.6], [-2.6, 2.6], [2.6, 2.6]]) pal(0.3, 3.2, 0.3, g0.x + sx, 1.6, g0.z + sz, 0xf0e8d8);
    pal(7.4, 0.4, 7.4, g0.x, 3.4, g0.z, 0x8c3b3b); pal(5.6, 0.4, 5.6, g0.x, 3.8, g0.z, 0x8c3b3b); pal(7, 0.3, 7, g0.x, 0.15, g0.z, 0xcfc8b8);
    for (const s of [-1, 1]) { pal(2.4, 0.5, 0.6, g0.x + s * 9, 0.4, g0.z + 8, 0x9b6b3f); pal(2.4, 0.5, 0.6, g0.x - s * 9, 0.4, g0.z - 8, 0x9b6b3f); }
    addCircle(g0.x, g0.z, 3.9);
    // a stone well and a bus-stop shelter by the street
    pal(3.4, 0.8, 3.4, -1445, 0.4, tz - 14.5, 0x9a9488); pal(2.4, 0.4, 2.4, -1445, 0.9, tz - 14.5, 0x4aa8d8); addCircle(-1445, tz - 14.5, 2.1);
  }

  // ---------------------------------------------------------------- Lookout Hill: a real hill east of the windmill
  const HILL = { x: -1045, z: 268, r: 32, h: 8 };
  const hills = [HILL];
  // four more green rises in empty farmland (walkable and drivable like Lookout Hill), each with a stone cairn on top
  for (const H of [{ x: -1700, z: 125, r: 26, h: 10 }, { x: -1000, z: 500, r: 30, h: 9 }, { x: -1150, z: 130, r: 26, h: 7 }, { x: -1750, z: 500, r: 22, h: 8 }]) {
    hills.push(H);
    const g = new THREE.PlaneGeometry(H.r * 2, H.r * 2, 30, 30).rotateX(-Math.PI / 2);
    const pa = g.attributes.position;
    for (let k = 0; k < pa.count; k++) { const d = Math.hypot(pa.getX(k), pa.getZ(k)); pa.setY(k, 0.06 + (d < H.r ? H.h * 0.5 * (1 + Math.cos((Math.PI * d) / H.r)) : 0)); }
    g.translate(H.x, 0, H.z);
    groundB.add(g, 0x92d17c);
    pal(1.6, 0.6, 1.6, H.x, H.h + 0.36, H.z, 0x9a9488); pal(1.0, 0.5, 1.0, H.x, H.h + 0.9, H.z, 0xa8a398); pal(0.5, 0.4, 0.5, H.x, H.h + 1.35, H.z, 0xb8b3a8);
  }
  const lookout = { x: HILL.x, z: HILL.z, y: HILL.h };
  {
    const g = new THREE.PlaneGeometry(HILL.r * 2, HILL.r * 2, 36, 36).rotateX(-Math.PI / 2);
    const pa = g.attributes.position;
    for (let k = 0; k < pa.count; k++) {
      const dx = pa.getX(k), dz = pa.getZ(k), d = Math.hypot(dx, dz);
      pa.setY(k, 0.06 + (d < HILL.r ? HILL.h * 0.5 * (1 + Math.cos((Math.PI * d) / HILL.r)) : 0));
    }
    g.translate(HILL.x, 0, HILL.z);
    groundB.add(g, 0x8fcf7a);
    const top = HILL.h + 0.06;
    // a little summit: a bench, a coin telescope and a flagpole (small, so the top stays open)
    pal(2.2, 0.5, 0.7, HILL.x - 3, top + 0.4, HILL.z + 2, 0x9b6b3f); pal(0.2, 1.2, 0.2, HILL.x - 3.8, top + 0.6, HILL.z + 2, 0x6b4a2e);
    pal(0.25, 1.5, 0.25, HILL.x + 2, top + 0.75, HILL.z - 2, 0x4a4e58); pal(0.4, 0.4, 1.2, HILL.x + 2, top + 1.6, HILL.z - 2, 0x2f7fd1);
    pal(0.12, 6, 0.12, HILL.x, top + 3, HILL.z, 0xd8d8d8); pal(1.8, 1.0, 0.05, HILL.x + 0.95, top + 5.4, HILL.z, 0xe85a4f);
    signs.push({ x: HILL.x - 25, y: 3.2, z: HILL.z + 20, ry: Math.PI / 2, w: 4.4, tex: signTexture(bi('Lookout Hill', '전망 언덕'), '#2f6b4a', '#fff7e0') });
  }

  // ---------------------------------------------------------------- the windmill
  const windmill = new THREE.Group();
  {
    const m = SITES.mill;
    rockB.cylinder(2.4, 3.6, 12, 8, m.x, 6, m.z, 0xe8e0d0, 0, 0, 0); rockB.cylinder(0, 3.4, 3.2, 8, m.x, 13.6, m.z, 0x8c3b3b, 0, 0, 0);
    pal(1.4, 2.4, 0.3, m.x, 1.2, m.z + 3.5, 0x5a3a2a);
    addCircle(m.x, m.z, 3.8);
    const mat = new THREE.MeshStandardMaterial({ color: 0xf4efe0, roughness: 0.9 }), dark = new THREE.MeshStandardMaterial({ color: 0x6b4a2e, roughness: 0.9 });
    for (let k = 0; k < 4; k++) {
      const arm = new THREE.Group(); arm.rotation.z = (k * Math.PI) / 2;
      const spar = new THREE.Mesh(bx, dark); spar.scale.set(0.35, 11, 0.25); spar.position.y = 5.5; arm.add(spar);
      const sail = new THREE.Mesh(bx, mat); sail.scale.set(2.2, 7, 0.1); sail.position.set(1.4, 6.5, 0.1); arm.add(sail);
      windmill.add(arm);
    }
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.9, 8), dark); hub.rotation.x = Math.PI / 2; windmill.add(hub);
    windmill.position.set(m.x, 11.4, m.z + 4.0);
    group.add(windmill);
    for (let k = 0; k < 4; k++) pal(1.2, 1.0, 1.2, m.x + (k % 2) * 3 - 6, 0.5, m.z + 9 + Math.floor(k / 2) * 2, 0xd9c57a);   // sacks of grain
  }

  // ---------------------------------------------------------------- Mirror Lake: shore, dock, boat, car park, campsite and cabins
  {
    groundB.add(disc(LAKE.x, LAKE.z, LAKE.r, 0.07), 0x3a9fd0); groundB.add(disc(LAKE.x, LAKE.z, LAKE.r + 4, 0.05), 0xc8b88a);
    circles.push({ x: LAKE.x, z: LAKE.z, r: LAKE.block } as CircleCollider);
    for (let k = 0; k < 40; k++) { const a = rand(0, Math.PI * 2), r = LAKE.r + rand(-1, 6); if (Math.cos(a) > 0.82) continue; pal(0.12, rand(1.1, 1.9), 0.12, LAKE.x + Math.cos(a) * r, 0.7, LAKE.z + Math.sin(a) * r, 0x5f8f3a); }
    // a dock on the east shore with a rowboat
    pal(3, 0.3, LAKE.r - LAKE.block + 12, LAKE.x + (LAKE.r + LAKE.block) / 2 + 6, 0.5, LAKE.z - 12, 0x9b6b3f);
    for (let k = 0; k < 6; k++) for (const s of [-1, 1]) pal(0.2, 0.9, 0.2, LAKE.x + (LAKE.r + LAKE.block) / 2 + 6 + s * 1.4, 0.2, LAKE.z - 18 + k * 2.6, 0x6b4a2e);
    pal(1.6, 0.5, 4, LAKE.x + LAKE.r - 14, 0.35, LAKE.z - 8, 0xb5453a); pal(1.2, 0.2, 3.4, LAKE.x + LAKE.r - 14, 0.62, LAKE.z - 8, 0xe9dcc6);
    // the car park at the end of Route 9
    groundB.add(disc(-1815, tz, 22, 0.09), 0x4a4d54);
    for (const k of [-2, -1, 0, 1, 2]) pal(0.12, 0.02, 4.2, -1815 + k * 3.4, 0.14, tz + 15, 0xf4f4f4);
    for (const k of [-1, 0, 1]) { lamp(-1815 + k * 14, tz + 19); parking.push({ x: -1815 + k * 8, z: tz + 12, heading: Math.PI }); }
    signs.push({ x: -1775, y: 3.4, z: tz - 8, ry: Math.PI / 2, w: 4.4, tex: signTexture(bi('Mirror Lake', '거울 호수'), '#2f7fb0', '#ffffff') });
    pal(0.2, 3.4, 0.2, -1775, 1.7, tz - 8, 0x6b4a2e);
    // the campsite: tents, a fire ring, benches
    const cm = SITES.camp;
    groundB.add(disc(cm.x, cm.z, 20, 0.05), 0xb6a972);
    [[-9, -4, 0xd9742a], [-3, 6, 0x2f7fd1], [7, -3, 0xd62d3a], [12, 7, 0x2fb87a]].forEach(([dx, dz, col]) => { rockB.cylinder(0, 2.6, 2.4, 4, cm.x + dx, 1.2, cm.z + dz, col, 0, Math.PI / 4, 0); addBoxCol(cm.x + dx, cm.z + dz, 3.4, 3.4, 2.4); });
    for (let k = 0; k < 7; k++) rockB.cylinder(0.3, 0.3, 0.35, 6, cm.x + Math.cos(k * 0.9) * 1.1, 0.18, cm.z + Math.sin(k * 0.9) * 1.1, 0x8c9096, 0, 0, 0);
    rockB.cylinder(0.3, 0.55, 0.6, 6, cm.x, 0.4, cm.z, 0xff8a2a, 0, 0, 0);
    for (const s of [-1, 1]) pal(2.6, 0.5, 0.6, cm.x + s * 3.6, 0.35, cm.z + 3, 0x9b6b3f);
    // two cabins in the pines on the north-west shore
    const cb = SITES.cabins;
    for (const [dx, dz, face] of [[-6, -14, 0], [6, 12, 1]] as [number, number, number][]) { cottage(cb.x + dx, cb.z + dz, face, 0); }
    // a lookout picnic area
    for (const s of [-1, 1]) pal(2.2, 0.8, 0.8, -1790, 0.4, tz + s * 20, 0x9b6b3f);
  }

  // ---------------------------------------------------------------- orchard and sunflower field
  const treeAt = (x: number, z: number, kind: 'pine' | 'round' | 'apple', s: number, col: boolean) => {
    const tb = chunk(treeB, x, z);
    if (kind === 'pine') {
      tb.cylinder(0.25 * s, 0.35 * s, 2.2 * s, 6, x, 1.1 * s, z, 0x6b4a2e);
      tb.cylinder(0, 2.0 * s, 3.6 * s, 7, x, 3.4 * s, z, 0x2f6b46); tb.cylinder(0, 1.6 * s, 3.2 * s, 7, x, 5.2 * s, z, 0x3a7f52); tb.cylinder(0, 1.1 * s, 2.6 * s, 7, x, 6.8 * s, z, 0x4a9460);
    } else {
      tb.cylinder(0.3 * s, 0.4 * s, 2.6 * s, 6, x, 1.3 * s, z, 0x6b4a2e);
      const g = new THREE.IcosahedronGeometry(2.2 * s, 0); g.translate(x, 4.2 * s, z);
      tb.add(g, kind === 'apple' ? 0x5fae52 : pick([0x5fae52, 0x7fbf5a, 0x4f9a4a, 0xc9a23a, 0xd9742a]));
      if (kind === 'apple') for (let k = 0; k < 4; k++) { const f = new THREE.IcosahedronGeometry(0.28, 0); f.translate(x + rand(-1.6, 1.6), 3.4 * s + rand(-0.4, 0.8), z + rand(-1.6, 1.6)); tb.add(f, 0xd62d3a); }
    }
    if (col) addCircle(x, z, 0.5 * s);
  };
  {
    const o = SITES.orchard;
    groundB.add(new THREE.PlaneGeometry(76, 52).rotateX(-Math.PI / 2).translate(o.x, 0.045, o.z), 0xa8d587);
    for (let i = 0; i < 8; i++) for (let j = 0; j < 5; j++) treeAt(o.x - 31.5 + i * 9, o.z - 20 + j * 10, 'apple', rand(0.85, 1.05), true);
    fieldRects.push({ x: o.x, z: o.z, w: 76, d: 52, c: '#8fc46a' });
    const s0 = SITES.sun;
    groundB.add(new THREE.PlaneGeometry(46, 30).rotateX(-Math.PI / 2).translate(s0.x, 0.045, s0.z), 0x8a7a4a);
    for (let i = 0; i < 14; i++) for (let j = 0; j < 8; j++) {
      const fx = s0.x - 20 + i * 3.1, fz = s0.z - 12 + j * 3.3;
      pal(0.1, 1.9, 0.1, fx, 0.95, fz, 0x4f8f3a); pal(0.9, 0.9, 0.18, fx, 2.0, fz, 0xf4c20d); pal(0.4, 0.4, 0.22, fx, 2.0, fz, 0x5a3a1a);
    }
    addBoxCol(s0.x, s0.z, 46, 30, 2.2);
    fieldRects.push({ x: s0.x, z: s0.z, w: 46, d: 30, c: '#d9b830' });
  }

  // ---------------------------------------------------------------- patchwork fields, scattered cottages, hay bales, scarecrows
  {
    const palette: [number, number, string][] = [[0xd9c57a, 0xbfa950, '#d9c57a'], [0x7fb26a, 0x5f9a50, '#7fb26a'], [0x9a7a5a, 0x7a5a3a, '#9a7a5a'], [0xb7d27a, 0x93b15a, '#b7d27a'], [0xe4cf7c, 0xc9b25a, '#e4cf7c']];
    let n = 0;
    for (let tries = 0; tries < 900 && n < 30; tries++) {
      const w = rand(38, 72), d = rand(26, 46), x = rand(COUNTRY.x0 + 70, PASS.x0 - 40), z = rand(COUNTRY.z0 + 50, COUNTRY.z1 - 50);
      if (Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.r + 30 + w / 2) continue;
      if (!freeRect(x, z, w / 2, d / 2, 6)) continue;
      const [c1, c2, css] = pick(palette);
      groundB.add(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate(x, 0.045, z), c1);
      for (let k = 0; k < Math.floor(d / 3); k++) groundB.add(new THREE.PlaneGeometry(w - 1, 1.1).rotateX(-Math.PI / 2).translate(x, 0.055, z - d / 2 + 1.5 + k * 3), c2);
      claim(x, z, w / 2, d / 2); fieldRects.push({ x, z, w, d, c: css }); n++;
      if (rng() < 0.4) rockB.cylinder(1.0, 1.0, 1.4, 8, x + w / 2 - 3, 0.7, z - d / 2 + 2, 0xd9c57a, Math.PI / 2, rand(0, 3), 0);
      if (rng() < 0.3) { pal(0.14, 2.6, 0.14, x, 1.3, z, 0x6b4a2e); pal(1.9, 0.14, 0.14, x, 2.2, z, 0x6b4a2e); pal(0.5, 0.6, 0.4, x, 2.8, z, 0xd9a273); pal(0.7, 0.14, 0.7, x, 3.15, z, 0x4a3a2a); }
    }
    let cn = 0;
    for (let tries = 0; tries < 3500 && cn < 26; tries++) {
      const x = rand(COUNTRY.x0 + 40, PASS.x0 - 30), z = rand(COUNTRY.z0 + 30, COUNTRY.z1 - 30), r = roadDist(x, z);
      if (r.d < 15 || r.d > 28 || !freeRect(x, z, 6, 5.5, 4)) continue;
      const dx = r.p.x - x, dz = r.p.z - z;
      cottage(x, z, Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? 2 : 3) : (dz > 0 ? 0 : 1), Math.floor(rand(0, 4)));
      cn++;
    }
  }

  // ---------------------------------------------------------------- poles with wires, fences along Route 9, road boards
  {
    const poles: P[] = [];
    for (let x = -1030; x > -1800; x -= 40) poles.push({ x, z: zOn(x) - 9.5 });
    for (const p of poles) { pal(0.3, 9, 0.3, p.x, 4.5, p.z, 0x6b4a2e); pal(0.2, 0.2, 2.6, p.x, 8.4, p.z, 0x6b4a2e); addCircle(p.x, p.z, 0.3); }
    for (let i = 0; i + 1 < poles.length; i++) for (const o of [-1, 0, 1]) {
      const a = poles[i], b = poles[i + 1], L = Math.hypot(b.x - a.x, b.z - a.z);
      const g = new THREE.BoxGeometry(0.05, 0.05, L); g.rotateY(Math.atan2(b.x - a.x, b.z - a.z)); g.translate((a.x + b.x) / 2, 8.0, (a.z + b.z) / 2 + o * 1.0); chunk(palB, a.x, a.z).add(g, 0x23262f);
    }
    signs.push({ x: -1100, y: 3.3, z: zOn(-1100) + 8, ry: Math.PI / 2, w: 4.6, tex: signTexture(bi('Willow Creek 400 m', '버들개울 400m'), '#2f6b4a', '#fff7e0') });
    pal(0.2, 3.3, 0.2, -1100, 1.65, zOn(-1100) + 8, 0x6b4a2e);
    signs.push({ x: -1560, y: 3.3, z: zOn(-1560) - 8, ry: Math.PI / 2, w: 4.6, tex: signTexture(bi('Mirror Lake 250 m', '거울 호수 250m'), '#2f7fb0', '#ffffff') });
    pal(0.2, 3.3, 0.2, -1560, 1.65, zOn(-1560) - 8, 0x6b4a2e);
    // a white fence along the road in front of a stretch of meadow
    for (const [xa, xb, side] of [[-1130, -1200, 1], [-1580, -1660, -1]] as [number, number, number][]) {
      for (let x = Math.min(xa, xb); x <= Math.max(xa, xb); x += 2.4) pal(0.14, 1.0, 0.14, x, 0.5, zOn(x) + side * 8.2, 0xf4f4f4);
      for (const yy of [0.4, 0.8]) pal(Math.abs(xa - xb), 0.08, 0.08, (xa + xb) / 2, yy, zOn((xa + xb) / 2) + side * 8.2, 0xf4f4f4);
    }
  }

  // ---------------------------------------------------------------- mountains and forest
  {
    const peak = (x: number, z: number, h: number, r: number, tone: number, snow: boolean) => {
      const rot = rand(0, 3);
      // keep the cones off Route 10 and the tunnel mouth
      const dxs = x < -2260 ? -2260 - x : x > -1700 ? x + 1700 : 0;
      if (Math.hypot(dxs, z - MTN.tz) < r * 0.95 + 30) return;
      rockB.cylinder(0, r, h, 5, x, h / 2, z, tone, 0, rot, 0);
      if (snow) rockB.cylinder(0, r * 0.28, h * 0.28, 5, x, h * 0.88, z, 0xf2f6f8, 0, 0, 0);
    };
    const tones = [0x6f8f86, 0x7a9a8a, 0x83a08f, 0x6b8794, 0x8aa59a];
    const ring = (n: number, xa: number, xb: number, za: number, zb: number) => { for (let k = 0; k < n; k++) { const h = rand(60, 135); peak(rand(xa, xb), rand(za, zb), h, h * rand(0.8, 1.1), pick(tones), h > 100); } };
    ring(34, COUNTRY.x0 - 150, PASS.x0 - 50, COUNTRY.z0 - 190, COUNTRY.z0 - 50);
    ring(34, COUNTRY.x0 - 150, PASS.x0 - 50, COUNTRY.z1 + 50, COUNTRY.z1 + 190);
    ring(22, COUNTRY.x0 - 200, COUNTRY.x0 - 70, COUNTRY.z0 - 60, COUNTRY.z1 + 60);
    for (let n = 0; n < 60; n++) {
      const side = n % 3, h = rand(8, 20);
      const x = side === 2 ? rand(COUNTRY.x0 + 5, COUNTRY.x0 + 60) : rand(COUNTRY.x0, PASS.x0 - 60), z = side === 0 ? rand(COUNTRY.z0 - 30, COUNTRY.z0 + 20) : side === 1 ? rand(COUNTRY.z1 - 20, COUNTRY.z1 + 30) : rand(COUNTRY.z0, COUNTRY.z1);
      if (!freeRect(x, z, 4, 4, 6)) continue;
      rockB.cylinder(0, h * rand(2.2, 3.2), h, 6, x, h / 2, z, pick([0x7fae6a, 0x8fbf7a, 0x6e9e5e]), 0, rand(0, 3), 0);
    }
    let n = 0;
    for (let tries = 0; tries < 9000 && n < 700; tries++) {
      const rim = rng() < 0.6;
      const x = rim && rng() < 0.45 ? rand(COUNTRY.x0 + 2, COUNTRY.x0 + 80) : rand(COUNTRY.x0 + 6, PASS.x0 - 36);
      const z = rim && rng() < 0.55 ? (rng() < 0.5 ? rand(COUNTRY.z0 + 2, COUNTRY.z0 + 50) : rand(COUNTRY.z1 - 50, COUNTRY.z1 - 2)) : rand(COUNTRY.z0 + 4, COUNTRY.z1 - 4);
      if (!freeRect(x, z, 1.2, 1.2, 2.5)) continue;
      const rd = roadDist(x, z).d;
      if (rd < 16) continue;
      if (Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.r + 8) continue;
      if (creek.some((c) => Math.abs(c.x - x) < 9 && Math.abs(c.z - z) < 9)) continue;
      treeAt(x, z, rng() < 0.6 ? 'pine' : 'round', rand(0.9, 1.5), rd < 60);
      n++;
    }
  }

  // ---------------------------------------------------------------- the meshes
  for (const m of winB.values()) { if (m.isEmpty) continue; const mesh = new THREE.Mesh(m.build(), e.winMat); mesh.castShadow = true; mesh.receiveShadow = true; group.add(mesh); }
  for (const map of [palB, treeB]) for (const m of map.values()) { if (m.isEmpty) continue; const mesh = new THREE.Mesh(m.build(), e.palMat); mesh.castShadow = true; mesh.receiveShadow = true; group.add(mesh); }
  const plain = (b: MeshBuilder, mat: THREE.Material, shadow = false) => { if (b.isEmpty) return; const m = new THREE.Mesh(b.build(), mat); m.castShadow = shadow; m.receiveShadow = true; group.add(m); };
  const roadMat = patchSurface(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
  world.roadMaterials.push(roadMat);
  plain(roadB, roadMat);
  plain(walkB, patchSurface(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })));
  plain(lineB, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
  plain(groundB, patchSurface(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, polygonOffset: true, polygonOffsetFactor: -0.5, polygonOffsetUnits: -0.5 })));
  plain(rockB, e.rockMat, true);
  for (const s of signs) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(s.w, s.w / 4), new THREE.MeshBasicMaterial({ map: s.tex, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
    m.position.set(s.x, s.y, s.z); m.rotation.y = s.ry; group.add(m);
  }
  world.group.add(group);

  // ---------------------------------------------------------------- people, and the minimap
  const mkLot = (x0: number, x1: number, z0: number, z1: number): Lot => ({ i: -1, j: -1, x0, x1, z0, z1, district: 'suburb' });
  const lots = [mkLot(-1500, -1366, tz - 9.7, tz + 9.7), mkLot(SITES.green.x - 22, SITES.green.x + 22, SITES.green.z - 14, SITES.green.z + 14), mkLot(-1840, -1790, tz - 14, tz + 14)];
  const paintMini = (c: CanvasRenderingContext2D, X: (x: number) => number, Z: (z: number) => number, MM: number): void => {
    c.fillStyle = '#5f9c52'; c.fillRect(X(COUNTRY.x0 - 20), Z(COUNTRY.z0 - 20), (COUNTRY.x1 - COUNTRY.x0 + 20) * MM, (COUNTRY.z1 - COUNTRY.z0 + 40) * MM);
    for (const f of fieldRects) { c.fillStyle = f.c; c.fillRect(X(f.x - f.w / 2), Z(f.z - f.d / 2), f.w * MM, f.d * MM); }
    c.fillStyle = '#3aa0d0'; c.beginPath(); c.arc(X(LAKE.x), Z(LAKE.z), LAKE.r * MM, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#3aa0d0'; c.lineWidth = 7 * MM; c.lineJoin = 'round'; c.beginPath(); creek.forEach((p, i) => { if (i === 0) c.moveTo(X(p.x), Z(p.z)); else c.lineTo(X(p.x), Z(p.z)); }); c.stroke();
    c.fillStyle = '#7fc46a'; c.beginPath(); c.arc(X(SITES.green.x), Z(SITES.green.z), 22 * MM, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#a89a86'; for (const h of bldgs) c.fillRect(X(h.x - h.hx), Z(h.z - h.hz), h.hx * 2 * MM, h.hz * 2 * MM);
    c.strokeStyle = '#b9b3a3'; c.lineCap = 'round'; c.lineJoin = 'round';
    roadPts.forEach((pts, r) => { c.strokeStyle = widths[r] < 3 ? '#a89874' : '#b9b3a3'; c.lineWidth = Math.max(3, widths[r] * 2 * MM); c.beginPath(); pts.forEach((p, i) => { if (i === 0) c.moveTo(X(p.x), Z(p.z)); else c.lineTo(X(p.x), Z(p.z)); }); if (pts === loop) c.closePath(); c.stroke(); });
    c.fillStyle = '#6b6f76'; c.beginPath(); c.arc(X(endW.x), Z(endW.z), 17 * MM, 0, Math.PI * 2); c.fill();
  };

  return { group, samples, routes: [loop, out2], parking, lots, lamps, places, waters: [{ x: LAKE.x, z: LAKE.z, r: LAKE.r, block: LAKE.block }], windmill, animals, hills, lookout, fronts, camp: SITES.camp, mill: SITES.mill, paintMini };
}
