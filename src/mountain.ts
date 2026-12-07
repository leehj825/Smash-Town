import * as THREE from 'three';
import { MeshBuilder, makeRng,  } from './geo';
import { patchSurface, worldMaterial } from './surface';
import { bi } from './i18n';
import { ribbon, disc, sampleCurve, signTexture, type P } from './outhelp';
import { buildMine, type MineOut } from './mine';
import type { Lot, World } from './world';

/** Frostpeak: the ski valley beyond the second tunnel (west of Willow Country). */
export const MTN = { tz: 500, portalX: -2030, exitX: -2215, x0: -3150, x1: -2230, z0: 390, z1: 620, hole: 8.5 };
export const FROST_HILL = { x: -2990, z: 500, r: 85, h: 24 };
const V = { x: -2680, z: 500 };

export interface MountainOut {
  group: THREE.Group;
  samples: { x: number; z: number; heading: number; ring: boolean }[];
  routes: P[][];
  parking: { x: number; z: number; heading: number }[];
  lots: Lot[];
  lamps: P[];
  places: { x: number; z: number; r: number; en: string; ko: string }[];
  hills: { x: number; z: number; r: number; h: number }[];
  /** The lodge door spot, and the top and bottom of the slope run. */
  fronts: { x: number; z: number; h: number; span: number }[];
  top: P; bottom: P;
  mine: MineOut;
  paintMini: (c: CanvasRenderingContext2D, X: (x: number) => number, Z: (z: number) => number, MM: number) => void;
}

export function buildMountain(world: World): MountainOut {
  const rng = makeRng(777);
  const rand = (a: number, b: number) => a + (b - a) * rng();
  const pick = <T,>(a: readonly T[]): T => a[Math.floor(rng() * a.length)];
  const group = new THREE.Group(); group.name = 'mountain';
  const pal = new MeshBuilder(), rock = new MeshBuilder(), roadB = new MeshBuilder(), lineB = new MeshBuilder(), groundB = new MeshBuilder(), tree = new MeshBuilder();
  const boxes = world.boxes, circles = world.circles;
  const samples: MountainOut['samples'] = [];
  const roads: { pts: P[]; hw: number }[] = [];
  const lamps: P[] = [];
  const signs: { x: number; y: number; z: number; ry: number; w: number; tex: THREE.CanvasTexture }[] = [];
  const keep: { x0: number; x1: number; z0: number; z1: number }[] = [];
  const hills = [FROST_HILL];
  const tz = MTN.tz, HOLE = MTN.hole;

  const addRoad = (pts: P[], hw: number, closed: boolean, line = true): void => {
    roadB.add(ribbon(pts, hw, 0.12, closed), 0x4a4e58);
    groundB.add(ribbon(pts, 1.5, 0.06, closed, hw + 1.5), 0xdfe8ec); groundB.add(ribbon(pts, 1.5, 0.06, closed, -(hw + 1.5)), 0xdfe8ec);
    if (line) lineB.add(ribbon(pts, 0.13, 0.15, closed, 0, (i) => i % 4 < 2), 0xf0d060);
    roads.push({ pts, hw });
    pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length], pr = pts[(i - 1 + pts.length) % pts.length]; samples.push({ x: p.x, z: p.z, heading: Math.atan2(q.x - pr.x, q.z - pr.z), ring: false }); });
  };
  const solid = (x: number, z: number, w: number, d: number, h: number): void => { boxes.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, h }); keep.push({ x0: x - w / 2 - 4, x1: x + w / 2 + 4, z0: z - d / 2 - 4, z1: z + d / 2 + 4 }); };
  const wall = (w: number, h: number, d: number, x: number, z: number, color: number): void => { pal.box(w, h, d, x, h / 2, z, color); };

  // ---------------------------------------------------------------- the tunnel under the ridge and the road to the village
  const main = sampleCurve([{ x: MTN.portalX, z: tz }, { x: MTN.exitX, z: tz }, { x: -2330, z: tz }, { x: -2440, z: tz + 6 }, { x: V.x + 150, z: tz }], false, 5);
  addRoad(main, 5, false);
  const loopC: P[] = [];
  for (let k = 0; k < 16; k++) { const t = (k / 16) * Math.PI * 2; loopC.push({ x: V.x + Math.cos(t) * (150 + 6 * Math.sin(2 * t)), z: V.z + Math.sin(t) * (72 + 5 * Math.sin(3 * t)) }); }
  const loop = sampleCurve(loopC, true, 6);
  addRoad(loop, 4.6, true);
  addRoad(sampleCurve([{ x: V.x, z: V.z + 72 }, { x: V.x, z: V.z + 36 }, { x: V.x, z: V.z + 22 }], false, 5), 2.6, false, false);
  roadB.add(disc(V.x, V.z + 18, 11, 0.12), 0x4a4e58);
  {
    const L = MTN.portalX - MTN.exitX, half = 62;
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
    g.rotateY(-Math.PI / 2); g.translate(MTN.portalX, 0, tz);
    rock.add(g, 0xaab6bc);
    for (const px of [MTN.portalX + 0.4, MTN.exitX - 0.4]) {
      for (const s of [-1, 1]) pal.box(1.6, 9.5, 2.6, px, 4.75, tz + s * (HOLE + 0.6), 0xb9b4a8);
      pal.box(2.6, 2.2, HOLE * 2 + 3.4, px, 9.4, tz, 0xb9b4a8);
      for (let k = 0; k < 8; k++) pal.box(0.4, 0.6, 1.9, px + (px > -2100 ? 1.4 : -1.4), 10.9, tz - 7.5 + k * 2.1, k % 2 ? 0xffffff : 0xd62d3a);
    }
    signs.push({ x: MTN.exitX - 8, y: 4.4, z: tz - 9, ry: Math.PI / 2, w: 6, tex: signTexture(bi('Frostpeak Ski Resort', '서리봉 스키장'), '#2f6b9a', '#ffffff') });
    signs.push({ x: MTN.portalX + 8, y: 4.4, z: tz + 9, ry: -Math.PI / 2, w: 6, tex: signTexture(bi('Willow Country', '버들 들판'), '#2f6b4a', '#fff7e0') });
  }
  // invisible walls: only the tunnel corridor connects the country and the valley; the rest is closed
  const wallH = 60, addWall = (x0: number, x1: number, z0: number, z1: number): void => { boxes.push({ minX: x0, maxX: x1, minZ: z0, maxZ: z1, h: wallH }); };
  addWall(MTN.exitX, MTN.portalX, -14, tz - HOLE); addWall(MTN.exitX, MTN.portalX, tz + HOLE, 760);
  addWall(MTN.x0 - 90, MTN.exitX, -14, MTN.z0); addWall(MTN.x0 - 90, MTN.exitX, MTN.z1, 760);
  addWall(MTN.x0 - 90, MTN.x0, -14, tz - HOLE); addWall(MTN.x0 - 90, MTN.x0, tz + HOLE, 760);   // (a gap for the third tunnel, to the mine)
  world.bounds.minX = MTN.x0 - 80; world.bounds.maxZ = Math.max(world.bounds.maxZ, 700);

  // ---------------------------------------------------------------- the village: lodge, chalets, a frozen lake, the lift
  const places: MountainOut['places'] = [{ x: V.x, z: V.z, r: 100, en: 'Frostpeak Village', ko: '서리봉 마을' }, { x: FROST_HILL.x, z: FROST_HILL.z, r: 80, en: 'Frost Slope', ko: '서리 슬로프' }];
  const lodge = { x: V.x, z: V.z - 6, w: 22, d: 14 };
  wall(lodge.w, 7, lodge.d, lodge.x, lodge.z, 0x8b5a3a); pal.box(lodge.w + 2, 0.6, lodge.d + 2, lodge.x, 7.3, lodge.z, 0xf4f4f4); pal.box(lodge.w - 2, 1.4, lodge.d - 2, lodge.x, 8.3, lodge.z, 0xfafafa);
  pal.box(lodge.w * 0.7, 2.0, 0.12, lodge.x, 2.4, lodge.z + lodge.d / 2 + 0.05, 0x2a3f55); pal.box(1.6, 2.6, 0.14, lodge.x + 6, 1.4, lodge.z + lodge.d / 2 + 0.06, 0x6b4a2e);
  pal.box(lodge.w, 0.18, 2.4, lodge.x, 3.4, lodge.z + lodge.d / 2 + 1.2, 0xd62d3a);
  pal.box(1.2, 5, 1.2, lodge.x - 6, 9.5, lodge.z - 3, 0x8c8c94);   // chimney
  solid(lodge.x, lodge.z, lodge.w, lodge.d, 9);
  const fronts: MountainOut['fronts'] = [{ x: lodge.x, z: lodge.z + lodge.d / 2 + 2.6, h: 0, span: lodge.w }];
  const chalet = (x: number, z: number, ry: number): void => {
    const w = 9, d = 8;
    wall(w, 4.6, d, x, z, pick([0x9a6a46, 0xb98a5a, 0x7a5a3a, 0xa87b4f]));
    rock.cylinder(0, w * 0.78, 3.4, 4, x, 4.6 + 1.7, z, 0xf2f6f8, 0, Math.PI / 4, 0);
    pal.box(1.2, 2.2, 0.14, x, 1.1, z + d / 2 + 0.06, 0x4a2f1c);
    void ry; solid(x, z, w, d, 7);
  };
  for (let k = 0; k < 9; k++) {
    const t = (k / 9) * Math.PI * 2 + 0.3, cx = V.x + Math.cos(t) * 205, cz = V.z + Math.sin(t) * 112;
    if (Math.abs(cz - tz) < 24 && cx > V.x) continue;
    chalet(cx, cz, 0);
  }
  for (let k = 0; k < 4; k++) chalet(V.x - 70 + k * 46, V.z + 30 + (k % 2) * 10, 0);
  // the frozen lake with a pier
  const ICE = { x: -2540, z: 430, r: 36 };
  groundB.add(disc(ICE.x, ICE.z, ICE.r, 0.08), 0xcfe8f5); groundB.add(disc(ICE.x, ICE.z, ICE.r + 3, 0.06), 0xf2f8fa);
  pal.box(2, 0.3, 10, ICE.x + ICE.r - 3, 0.35, ICE.z, 0x7a5a3a);
  keep.push({ x0: ICE.x - ICE.r - 6, x1: ICE.x + ICE.r + 6, z0: ICE.z - ICE.r - 6, z1: ICE.z + ICE.r + 6 });
  places.push({ x: ICE.x, z: ICE.z, r: 50, en: 'Frozen Lake', ko: '얼어붙은 호수' });
  // the chairlift: poles up the slope with a cable and seats
  const liftPts: P[] = []; for (let k = 0; k <= 7; k++) liftPts.push({ x: V.x - 170 - k * 24, z: 470 });
  for (const p of liftPts) { pal.box(0.5, 9, 0.5, p.x, 4.5, p.z, 0x4a4e58); pal.box(3.6, 0.3, 0.3, p.x, 9, p.z, 0x4a4e58); circles.push({ x: p.x, z: p.z, r: 0.6 }); }
  pal.box(liftPts[0].x - liftPts[7].x, 0.08, 0.08, (liftPts[0].x + liftPts[7].x) / 2, 8.9, 470 - 1.6, 0x2a2a30); pal.box(liftPts[0].x - liftPts[7].x, 0.08, 0.08, (liftPts[0].x + liftPts[7].x) / 2, 8.9, 470 + 1.6, 0x2a2a30);
  for (let k = 0; k < 5; k++) { const sx = liftPts[1].x - k * 32; pal.box(1.6, 0.2, 0.8, sx, 6.6, 468.4, 0xd62d3a); pal.box(0.08, 2.2, 0.08, sx, 7.8, 468.4, 0x2a2a30); }
  pal.box(8, 4, 6, liftPts[0].x + 6, 2, 470, 0x6b6e76); solid(liftPts[0].x + 6, 470, 8, 6, 5);
  keep.push({ x0: V.x - 360, x1: V.x - 160, z0: 462, z1: 478 });
  // the slope: a real hill, a white ground sheet displaced by it, red/white gates down the run
  {
    const H = FROST_HILL;
    const g = new THREE.PlaneGeometry(H.r * 2, H.r * 2, 40, 40).rotateX(-Math.PI / 2);
    const pa = g.attributes.position;
    for (let k = 0; k < pa.count; k++) { const d = Math.hypot(pa.getX(k), pa.getZ(k)); pa.setY(k, 0.1 + (d < H.r ? H.h * 0.5 * (1 + Math.cos((Math.PI * d) / H.r)) : 0)); }
    g.translate(H.x, 0, H.z);
    groundB.add(g, 0xf7fbfd);
    keep.push({ x0: H.x - H.r, x1: H.x + H.r, z0: H.z - H.r, z1: H.z + H.r });
    pal.box(0.2, 3, 0.2, H.x, H.h + 1.6, H.z, 0x4a4e58); pal.box(2.2, 1.2, 0.1, H.x, H.h + 2.8, H.z, 0xd62d3a);   // the start flag
    for (let k = 1; k <= 6; k++) { const gx = H.x + k * 11, hh = H.h * 0.5 * (1 + Math.cos((Math.PI * (k * 11)) / H.r)); for (const s of [-1, 1]) pal.box(0.15, 2, 0.15, gx, hh + 1.1, H.z + s * 6, k % 2 ? 0xd62d3a : 0x2f6fd1); }
  }
  // lamps and parking
  const parking: MountainOut['parking'] = [];
  for (let k = 0; k < loop.length; k += 5) { const p = loop[k]; lamps.push({ x: p.x, z: p.z + 6.5 }); pal.box(0.2, 5.2, 0.2, p.x, 2.6, p.z + 6.5, 0x4a4e58); pal.box(0.7, 0.3, 0.7, p.x, 5.2, p.z + 6.5, 0xffe0a0); }
  for (let k = 0; k < 8; k++) parking.push({ x: V.x - 40 + k * 12, z: V.z + 62, heading: Math.PI / 2 }, { x: MTN.exitX - 70 - k * 8, z: tz + 9, heading: Math.PI / 2 });

  // ---------------------------------------------------------------- pines and peaks
  const nearRoad = (x: number, z: number, r: number): boolean => roads.some((rd) => rd.pts.some((p) => Math.hypot(p.x - x, p.z - z) < rd.hw + r));
  const blocked = (x: number, z: number): boolean => keep.some((k) => x > k.x0 && x < k.x1 && z > k.z0 && z < k.z1) || nearRoad(x, z, 12);
  let n = 0;
  for (let tries = 0; tries < 5000 && n < 320; tries++) {
    const x = rand(MTN.x0 + 4, MTN.x1 - 4), z = rand(MTN.z0 + 4, MTN.z1 - 4);
    if (blocked(x, z)) continue;
    const h = rand(6, 12);
    tree.cylinder(0.25, 0.4, 2, 5, x, 1, z, 0x5a3a22);
    tree.cylinder(0, h * 0.34, h, 6, x, 2 + h / 2, z, 0x2f5f45); tree.cylinder(0, h * 0.2, h * 0.5, 6, x, 2 + h * 0.8, z, 0xf2f6f8);
    circles.push({ x, z, r: 0.8 }); n++;
  }
  const tones = [0x8fa4ae, 0x9bb0ba, 0x7f97a3, 0xa6b8c0];
  const peak = (x: number, z: number, h: number, r: number): void => {
    const rot = rand(0, 3);
    rock.cylinder(0, r, h, 5, x, h / 2, z, pick(tones), 0, rot, 0); rock.cylinder(0, r * 0.3, h * 0.3, 5, x, h * 0.88, z, 0xf7fafc, 0, 0, 0);
  };
  const ring = (cnt: number, xa: number, xb: number, za: number, zb: number): void => { for (let k = 0; k < cnt; k++) { const h = rand(70, 150); const px = rand(xa, xb), pz = rand(za, zb), r = h * rand(0.8, 1.1); if (px > MTN.exitX - 140 && Math.abs(pz - tz) < r * 0.9 + 60 && px > MTN.exitX - r) continue; peak(px, pz, h, r); } };
  ring(26, MTN.x0 - 120, MTN.exitX - 30, MTN.z0 - 210, MTN.z0 - 60);
  ring(26, MTN.x0 - 120, MTN.exitX - 30, MTN.z1 + 60, MTN.z1 + 210);
  ring(9, MTN.x0 - 240, MTN.x0 - 80, MTN.z0 - 80, MTN.z0 + 30); ring(9, MTN.x0 - 240, MTN.x0 - 80, MTN.z1 - 40, MTN.z1 + 80);   // (the middle is the mine hall)
  // the ground sheet
  groundB.add(new THREE.PlaneGeometry(MTN.x1 - MTN.x0 + 300, MTN.z1 - MTN.z0 + 400).rotateX(-Math.PI / 2).translate((MTN.x0 - 150 + MTN.x1 + 150) / 2 - 10, 0.035, (MTN.z0 + MTN.z1) / 2), 0xe8f0f4);

  // ---------------------------------------------------------------- meshes
  const mat = worldMaterial({ side: THREE.DoubleSide });
  const add = (b: MeshBuilder, m: THREE.Material, shadow = false): void => { if (b.isEmpty) return; const mesh = new THREE.Mesh(b.build(), m); mesh.castShadow = shadow; mesh.receiveShadow = true; group.add(mesh); };
  add(pal, worldMaterial(), true); add(rock, mat, true); add(tree, mat, true);
  const roadMat = patchSurface(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
  world.roadMaterials.push(roadMat);
  add(roadB, roadMat);
  add(lineB, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
  add(groundB, patchSurface(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, polygonOffset: true, polygonOffsetFactor: -0.5, polygonOffsetUnits: -0.5 })));
  for (const s of signs) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(s.w, s.w / 4), new THREE.MeshBasicMaterial({ map: s.tex, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
    m.position.set(s.x, s.y, s.z); m.rotation.y = s.ry; group.add(m);
  }

  const mkLot = (x0: number, x1: number, z0: number, z1: number): Lot => ({ i: -1, j: -1, x0, x1, z0, z1, district: 'suburb' });
  const lots = [mkLot(V.x - 110, V.x + 110, V.z - 55, V.z - 20), mkLot(V.x - 110, V.x + 110, V.z + 25, V.z + 55), mkLot(MTN.exitX - 120, MTN.exitX - 20, tz + 8, tz + 14)];

  const mine = buildMine(world, group, MTN.x0);
  places.push(...mine.places);
  world.group.add(group);
  const paintMini = (c: CanvasRenderingContext2D, X: (x: number) => number, Z: (z: number) => number, MM: number): void => {
    c.fillStyle = '#dbe6ec'; c.fillRect(X(MTN.x0 - 20), Z(MTN.z0 - 20), (MTN.x1 - MTN.x0 + 60) * MM, (MTN.z1 - MTN.z0 + 40) * MM);
    c.fillStyle = '#bfe0f0'; c.beginPath(); c.arc(X(ICE.x), Z(ICE.z), ICE.r * MM, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#f7fbfd'; c.beginPath(); c.arc(X(FROST_HILL.x), Z(FROST_HILL.z), FROST_HILL.r * MM, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#8b5a3a'; c.fillRect(X(lodge.x - lodge.w / 2), Z(lodge.z - lodge.d / 2), lodge.w * MM, lodge.d * MM);
    c.strokeStyle = '#9aa0a8'; c.lineCap = 'round'; c.lineJoin = 'round';
    for (const r of roads) { c.lineWidth = Math.max(3, r.hw * 2 * MM); c.beginPath(); r.pts.forEach((p, i) => { if (i === 0) c.moveTo(X(p.x), Z(p.z)); else c.lineTo(X(p.x), Z(p.z)); }); c.stroke(); }
  };

  return { group, samples, routes: [loop], parking, lots, lamps, places, hills, fronts, top: { x: FROST_HILL.x, z: FROST_HILL.z }, bottom: { x: FROST_HILL.x + 70, z: FROST_HILL.z + 4 }, mine, paintMini };
}
