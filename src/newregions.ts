import * as THREE from 'three';
import { MeshBuilder, makeRng,  } from './geo';
import { patchSurface, worldMaterial } from './surface';
import { bi } from './i18n';
import { ribbon, disc, sampleCurve, signTexture, type P } from './outhelp';
import { GATE, REGIONS, type RegionId } from './regiondefs';
import type { Lot, World } from './world';

/** A timed run: start at `start`, pass every gate in order before the clock runs out. */
export interface TimedJob { id: string; en: string; ko: string; start: P; gates: P[]; time: number; reward: number; boat?: boolean; gateR?: number }

export interface RegionOut {
  id: RegionId;
  group: THREE.Group;
  routes: P[][];
  parking: { x: number; z: number; heading: number }[];
  lots: Lot[];
  places: { x: number; z: number; r: number; en: string; ko: string }[];
  /** Shop doors (the interior of each is built in interiors.ts). */
  fronts: { kind: 'oasis' | 'aircafe' | 'reefshop'; x: number; z: number; h: number; span: number }[];
  jobs: TimedJob[];
  /** Road points (for the police to arrive on). */
  samples: { x: number; z: number; heading: number; ring: boolean }[];
  /** Spots where a fishing line can be cast (the end of a pier). */
  fish: { x: number; z: number; r: number }[];
  /** Aircraft parked for rent (airfield). */
  sky?: { kind: 'plane' | 'heli'; x: number; z: number; heading: number }[];
  /** Reef dives (isles): the beach flag, the reef disc offshore, and whether a sunken chest lies in it. */
  dives?: { x: number; z: number; reef: { x: number; z: number; r: number }; chest?: boolean; en: string; ko: string }[];
  /** The buggy rally (desert): the loop from its start line on, the start, and all 16 gates. */
  race?: { track: P[]; start: P; heading: number; gates: P[] };
  /** Trading posts: where goods are bought and sold (see trade.ts). */
  markets?: { id: string; x: number; z: number; sells: 'spice' | 'parts' | 'shells' }[];
  /** Where boats are moored (isles). */
  docks: { x: number; z: number; heading: number }[];
  /** Can people and cars stand here? (isles: land only). Absent = everywhere. */
  land?: (x: number, z: number) => boolean;
  mini: { canvas: HTMLCanvasElement; scale: number; x0: number; z0: number };
}

const MINI = 0.8;
type Paint = (c: CanvasRenderingContext2D, X: (x: number) => number, Z: (z: number) => number, MM: number) => void;

class Kit {
  readonly group = new THREE.Group();
  readonly pal = new MeshBuilder(); readonly rock = new MeshBuilder(); readonly roadB = new MeshBuilder(); readonly lineB = new MeshBuilder(); readonly groundB = new MeshBuilder();
  readonly signs: { x: number; y: number; z: number; ry: number; w: number; tex: THREE.CanvasTexture }[] = [];
  readonly roads: { pts: P[]; hw: number; color: string }[] = [];
  readonly paints: Paint[] = [];
  readonly samples: P[][] = [];
  constructor(readonly world: World, name: string) { this.group.name = name; }

  road(pts: P[], hw: number, closed = false, color = 0x4a4e58, line = true, css = '#9aa0a8'): void {
    this.roadB.add(ribbon(pts, hw, 0.12, closed), color);
    if (line) this.lineB.add(ribbon(pts, 0.13, 0.15, closed, 0, (i) => i % 4 < 2), 0xf0d060);
    this.roads.push({ pts, hw, color: css });
  }
  solid(x: number, z: number, w: number, d: number, h: number, color: number, roof?: number): void {
    this.world.boxes.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, h });
    this.pal.box(w, h, d, x, h / 2, z, color);
    if (roof !== undefined) this.pal.box(w + 0.8, 0.5, d + 0.8, x, h + 0.25, z, roof);
  }
  post(x: number, z: number, r: number): void { this.world.circles.push({ x, z, r }); }
  sign(text: [string, string], x: number, z: number, ry: number, y: number, bg: string, fg = '#ffffff', w = 7): void {
    this.signs.push({ x, y, z, ry, w, tex: signTexture(bi(text[0], text[1]), bg, fg) });
  }
  samplesOut(): RegionOut['samples'] {
    const out: RegionOut['samples'] = [];
    for (const r of this.roads) r.pts.forEach((p, i) => { const q = r.pts[(i + 1) % r.pts.length], pr = r.pts[(i - 1 + r.pts.length) % r.pts.length]; if (i % 3 === 0) out.push({ x: p.x, z: p.z, heading: Math.atan2(q.x - pr.x, q.z - pr.z), ring: false }); });
    return out;
  }
  roadDist(x: number, z: number): number {
    let d = Infinity;
    for (const r of this.roads) for (const p of r.pts) d = Math.min(d, Math.hypot(p.x - x, p.z - z));
    return d;
  }
  free(x: number, z: number, gap: number): boolean {
    const w = this.world;
    return !w.boxes.some((b) => x > b.minX - gap && x < b.maxX + gap && z > b.minZ - gap && z < b.maxZ + gap) && !w.circles.some((c) => Math.hypot(c.x - x, c.z - z) < c.r + gap);
  }
  finish(): void {
    const add = (b: MeshBuilder, m: THREE.Material, shadow = false): void => { if (b.isEmpty) return; const mesh = new THREE.Mesh(b.build(), m); mesh.castShadow = shadow; mesh.receiveShadow = true; this.group.add(mesh); };
    add(this.pal, worldMaterial(), true); add(this.rock, worldMaterial({ side: THREE.DoubleSide }), true);
    const rm = patchSurface(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
    this.world.roadMaterials.push(rm);
    add(this.roadB, rm);
    add(this.lineB, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
    add(this.groundB, patchSurface(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, polygonOffset: true, polygonOffsetFactor: -0.5, polygonOffsetUnits: -0.5 })));
    for (const s of this.signs) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(s.w, s.w / 4), new THREE.MeshBasicMaterial({ map: s.tex, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
      m.position.set(s.x, s.y, s.z); m.rotation.y = s.ry; this.group.add(m);
    }
    this.world.group.add(this.group);
  }
  mini(x0: number, x1: number, z0: number, z1: number, bg: string): RegionOut['mini'] {
    const canvas = document.createElement('canvas'); canvas.width = Math.ceil((x1 - x0) * MINI); canvas.height = Math.ceil((z1 - z0) * MINI);
    const c = canvas.getContext('2d')!; c.fillStyle = bg; c.fillRect(0, 0, canvas.width, canvas.height);
    const X = (x: number) => (x - x0) * MINI, Z = (z: number) => (z - z0) * MINI;
    for (const p of this.paints) p(c, X, Z, MINI);
    c.lineCap = 'round'; c.lineJoin = 'round';
    for (const r of this.roads) { c.strokeStyle = r.color; c.lineWidth = Math.max(3, r.hw * 2 * MINI); c.beginPath(); r.pts.forEach((p, i) => { if (i === 0) c.moveTo(X(p.x), Z(p.z)); else c.lineTo(X(p.x), Z(p.z)); }); c.stroke(); }
    return { canvas, scale: MINI, x0, z0 };
  }
}

/** An open road as a closed loop (out along it, back the other way) so the traffic can run it. */
const pingpong = (pts: P[]): P[] => [...pts, ...pts.slice(1, -1).reverse()];
/** A straight run as evenly spaced points (a ribbon needs at least three to get its width right). */
const seg = (a: P, b: P, step = 20): P[] => { const n = Math.max(2, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / step)); return Array.from({ length: n + 1 }, (_, i) => ({ x: a.x + ((b.x - a.x) * i) / n, z: a.z + ((b.z - a.z) * i) / n })); };
const rectOf = (id: RegionId) => REGIONS.find((r) => r.id === id)!;
const mkLot = (x0: number, x1: number, z0: number, z1: number): Lot => ({ i: -1, j: -1, x0, x1, z0, z1, district: 'suburb' });

/** A trading post: a little stack of crates under a board. */
function tradePost(k: Kit, x: number, z: number, accent: number): void {
  k.solid(x, z, 2.6, 2.6, 1.3, 0x9a7a52);
  k.pal.box(1.6, 1.0, 1.6, x - 0.2, 1.8, z, 0xb5935f); k.pal.box(1.8, 0.2, 1.8, x - 0.2, 2.4, z, accent);
  k.sign(['Trading Post', '거래소'], x, z + 2.2, 0, 3.2, '#8a5a1a', '#ffffff', 5);
}

// ===================================================================================== the desert, north of the city
function buildDesert(world: World): RegionOut {
  const R = rectOf('desert'), rng = makeRng(4242), rand = (a: number, b: number) => a + (b - a) * rng();
  const k = new Kit(world, 'desert');
  k.groundB.add(new THREE.PlaneGeometry(R.x1 - R.x0, R.z1 - R.z0).rotateX(-Math.PI / 2).translate((R.x0 + R.x1) / 2, 0.035, (R.z0 + R.z1) / 2), 0xe2c487);
  // Route 1: out of the city's north ring at x 373 and up through the canyon
  const main = sampleCurve([{ x: GATE.north, z: 6 }, { x: GATE.north, z: -60 }, { x: 380, z: -150 }, { x: 420, z: -240 }, { x: 470, z: -340 }, { x: 520, z: -430 }, { x: 565, z: -530 }, { x: 540, z: -630 }, { x: 480, z: -720 }], false, 6);
  k.road(main, 6, false);
  // the canyon time-trial loop: a dirt track east of the road
  const LC = { x: 640, z: -400 };
  const loopC: P[] = [];
  for (let i = 0; i < 16; i++) { const t = (i / 16) * Math.PI * 2; loopC.push({ x: LC.x + Math.cos(t) * (115 + 12 * Math.sin(2 * t)), z: LC.z + Math.sin(t) * (92 + 10 * Math.sin(3 * t)) }); }
  const loop = sampleCurve(loopC, true, 6);
  k.road(loop, 5.5, true, 0x9a7a52, false, '#b89a6a');
  const gates: P[] = []; for (let i = 2; i < 16; i += 2) gates.push(loop[Math.floor((i / 16) * loop.length)]);
  gates.push(loop[0]);
  const start = loop[0];
  for (let i = -1; i <= 1; i += 2) { k.pal.box(0.3, 5, 0.3, start.x, 2.5, start.z + i * 6.5, 0xf4f4f4); }
  k.pal.box(0.3, 1.2, 13.6, start.x, 5.4, start.z, 0xd62d3a); 
  k.sign(['Canyon Time Trial', '협곡 타임 트라이얼'], start.x + 3, start.z - 9, Math.PI / 2, 4, '#b5603a');
  // the buggy rally: a start line on the far side of the loop, two laps of eight gates, three dirt jumps
  const si = Math.floor(loop.length / 2), N = loop.length;
  const track = loop.slice(si).concat(loop.slice(0, si));
  const rStart = track[0], rHeading = Math.atan2(track[2].x - track[0].x, track[2].z - track[0].z);
  const rGates: P[] = []; for (let lap = 0; lap < 2; lap++) for (let q = 1; q <= 8; q++) rGates.push(track[Math.floor((q / 8) * N) % N]);
  for (let i = -1; i <= 1; i += 2) { const fx = Math.cos(rHeading), fz = -Math.sin(rHeading); k.pal.box(0.3, 5, 0.3, rStart.x + fx * i * 6.5, 2.5, rStart.z + fz * i * 6.5, 0xf4f4f4); }
  k.sign(['Buggy Rally', '버기 랠리'], rStart.x + Math.cos(rHeading) * 9, rStart.z - Math.sin(rHeading) * 9, rHeading, 4, '#d62d3a');
  const rampMat = worldMaterial();
  for (const f of [0.2, 0.45, 0.72]) {
    const i = Math.floor(f * N), a = track[i], b = track[(i + 2) % N], l = Math.hypot(b.x - a.x, b.z - a.z) || 1, dx = (b.x - a.x) / l, dz = (b.z - a.z) / l;
    const ramp = { x: a.x, z: a.z, dx, dz, len: 12, width: 7, h: 2.4 };
    world.ramps.push(ramp);
    const rb = new MeshBuilder();
    rb.box(ramp.width, ramp.h, ramp.len, 0, ramp.h / 2, 0, 0xb5603a, (p) => { for (let q = 0; q < p.count; q++) if (p.getZ(q) < 0 && p.getY(q) > 0) p.setY(q, -p.getY(q)); });
    rb.box(ramp.width + 0.1, 0.05, 0.6, 0, 0.1, -ramp.len / 2 + 0.3, 0xffd23a);
    const m = new THREE.Mesh(rb.build(), rampMat); m.position.set(a.x, 0, a.z); m.rotation.y = Math.atan2(dx, dz); m.castShadow = true; m.receiveShadow = true; k.group.add(m);
  }
  // a roadside stop: a diner box, a pump and a few parking spots
  const stop = { x: 345, z: -150 };
  k.solid(stop.x, stop.z, 16, 10, 5, 0xe8d9b0, 0xb5603a);
  k.pal.box(10, 1.4, 0.2, stop.x, 3.2, stop.z + 5.05, 0x6aa0c8);
  k.sign(['Dusty Oasis', '더스티 오아시스'], stop.x, stop.z + 5.4, 0, 6, '#2f6b9a');
  k.solid(stop.x + 14, stop.z + 4, 1.2, 0.8, 1.6, 0xd62d3a);
  const parking = [-1, 0, 1].map((i) => ({ x: stop.x + 18, z: stop.z - 10 + i * 5.5 + 12, heading: Math.PI / 2 }));
  tradePost(k, stop.x - 12, stop.z + 9, 0xc9754a);
  // entrance sign
  k.sign(['Redrock Desert', '붉은바위 사막'], GATE.north + 13, -40, -Math.PI / 2, 4.4, '#b5603a');
  // mesas, a canyon corridor, cacti
  const mesaCols = [0xb5603a, 0xc9754a, 0xa8512e, 0xd08a58];
  const mesa = (x: number, z: number, r: number, h: number): void => {
    k.rock.cylinder(r * 0.7, r, h, 7, x, h / 2, z, mesaCols[Math.floor(rng() * 4)], 0, rand(0, 3), 0);
    k.rock.cylinder(r * 0.72, r * 0.72, h * 0.12, 7, x, h * 0.94, z, 0xe2a070, 0, rand(0, 3), 0);
    k.post(x, z, r * 0.88);
  };
  for (let z = -560; z > -760; z -= 24) for (const s of [-1, 1]) {
    const rp = main.reduce((b, p) => Math.abs(p.z - z) < Math.abs(b.z - z) ? p : b, main[0]);
    mesa(rp.x + s * (36 + rand(0, 6)), z + rand(-4, 4), rand(14, 20), rand(40, 60));
  }
  let n = 0;
  for (let tries = 0; tries < 400 && n < 34; tries++) {
    const x = rand(R.x0 + 30, R.x1 - 30), z = rand(R.z0 + 30, R.z1 - 30), r = rand(9, 20);
    if (k.roadDist(x, z) < r + 28 || !k.free(x, z, r + 6) || Math.hypot(x - LC.x, z - LC.z) < 140) continue;
    mesa(x, z, r, rand(14, 44)); n++;
  }
  n = 0;
  for (let tries = 0; tries < 900 && n < 90; tries++) {
    const x = rand(R.x0 + 10, R.x1 - 10), z = rand(R.z0 + 10, R.z1 - 10);
    if (k.roadDist(x, z) < 14 || !k.free(x, z, 3)) continue;
    const h = rand(2.2, 3.6);
    k.pal.box(0.55, h, 0.55, x, h / 2, z, 0x4f8f4a); k.pal.box(0.9, 0.4, 0.4, x + 0.6, h * 0.55, z, 0x4f8f4a); k.pal.box(0.4, 1.0, 0.4, x + 0.9, h * 0.55 + 0.5, z, 0x4f8f4a);
    k.post(x, z, 0.5); n++;
  }
  k.finish();
  k.paints.push((c, X, Z, MM) => { c.fillStyle = '#e2c487'; c.fillRect(X(R.x0), Z(R.z0), (R.x1 - R.x0) * MM, (R.z1 - R.z0) * MM); });
  k.paints.push((c, X, Z, MM) => { c.fillStyle = '#c9754a'; for (const ci of world.circles) if (ci.r > 6 && ci.x > R.x0 && ci.x < R.x1 && ci.z > R.z0 && ci.z < R.z1) { c.beginPath(); c.arc(X(ci.x), Z(ci.z), ci.r * MM, 0, Math.PI * 2); c.fill(); } });
  const mini = k.mini(R.x0, R.x1, R.z0, R.z1, '#e2c487');
  return {
    id: 'desert', markets: [{ id: 'oasis', x: stop.x - 12, z: stop.z + 9, sells: 'spice' }], race: { track, start: rStart, heading: rHeading, gates: rGates }, group: k.group, fronts: [{ kind: 'oasis', x: stop.x, z: stop.z + 7.6, h: 0, span: 16 }], routes: [pingpong(main), loop], parking, lots: [mkLot(stop.x - 20, stop.x + 20, stop.z - 12, stop.z + 12)],
    places: [{ x: GATE.north, z: -120, r: 160, en: R.en, ko: R.ko }, { x: LC.x, z: LC.z, r: 150, en: 'Canyon Track', ko: '협곡 트랙' }, { x: stop.x, z: stop.z, r: 40, en: 'Dusty Oasis', ko: '더스티 오아시스' }, { x: 520, z: -650, r: 140, en: 'Redrock Canyon', ko: '붉은바위 협곡' }],
    jobs: [{ id: 'canyon', en: 'Canyon Time Trial', ko: '협곡 타임 트라이얼', start: { x: start.x, z: start.z }, gates, time: 100, reward: 520 }],
    fish: [], docks: [], mini, samples: k.samplesOut(),
  };
}

// ===================================================================================== the airfield and industrial yard, east of the city
function buildAirfield(world: World): RegionOut {
  const R = rectOf('airfield'), rng = makeRng(777), pick = <T,>(a: readonly T[]): T => a[Math.floor(rng() * a.length)];
  const k = new Kit(world, 'airfield');
  k.groundB.add(new THREE.PlaneGeometry(R.x1 - R.x0, R.z1 - R.z0).rotateX(-Math.PI / 2).translate((R.x0 + R.x1) / 2, 0.035, (R.z0 + R.z1) / 2), 0xb9b7a6);
  const ez = GATE.east;
  const entry = sampleCurve([{ x: 600, z: ez }, { x: 700, z: ez }, { x: 790, z: ez + 10 }, { x: 880, z: 410 }], false, 6);
  k.road(entry, 7, false);
  const park = sampleCurve([{ x: 880, z: 410 }, { x: 1000, z: 385 }, { x: 1150, z: 385 }, { x: 1300, z: 385 }, { x: 1430, z: 385 }], false, 6);
  k.road(park, 6, false);
  const indus = sampleCurve([{ x: 800, z: ez + 8 }, { x: 900, z: 300 }, { x: 1000, z: 235 }, { x: 1200, z: 235 }, { x: 1440, z: 235 }], false, 6);
  k.road(indus, 6, false);
  const yardRd = sampleCurve([{ x: 700, z: ez }, { x: 735, z: 300 }, { x: 750, z: 200 }, { x: 760, z: 130 }], false, 6);
  k.road(yardRd, 5.5, false);
  // the runway (south), a taxiway and the apron
  const rwy = { x0: 800, x1: 1440, z: 565 };
  k.roadB.add(ribbon(seg({ x: rwy.x0 - 20, z: rwy.z }, { x: rwy.x1 + 20, z: rwy.z }), 21, 0.12, false), 0x2f3238);
  k.lineB.add(ribbon(seg({ x: rwy.x0 + 20, z: rwy.z }, { x: rwy.x1 - 20, z: rwy.z }), 0.5, 0.15, false, 0, (i) => i % 4 < 2), 0xf4f4f4);
  for (let s = 0; s < 8; s++) k.lineB.add(ribbon(seg({ x: rwy.x0 - 14, z: rwy.z - 17 + s * 4.8 }, { x: rwy.x0 - 4, z: rwy.z - 17 + s * 4.8 }), 0.9, 0.15, false), 0xf4f4f4);
  k.roadB.add(ribbon(seg({ x: 830, z: 500 }, { x: 1410, z: 500 }), 7, 0.12, false), 0x3a3d44);
  for (const x of [880, 1000, 1120, 1240, 1360]) k.roadB.add(ribbon(seg({ x, z: 505 }, { x, z: 543 }), 6, 0.12, false), 0x3a3d44);
  k.groundB.add(new THREE.PlaneGeometry(600, 96).rotateX(-Math.PI / 2).translate(1120, 0.07, 450), 0xd2d0c4);
  // terminal, tower, hangars
  k.solid(930, 440, 70, 26, 13, 0xe9e4d6, 0x4b6a99); k.pal.box(60, 5, 0.3, 930, 8.5, 453.2, 0x7ab6d8);
  k.sign(['Eastfield Airfield', '이스트필드 공항'], 930, 453.6, 0, 11.5, '#2f6b9a', '#ffffff', 10);
  k.solid(1010, 440, 6, 6, 28, 0xd8d2c4); k.pal.box(11, 5, 11, 1010, 30.5, 440, 0x7ab6d8); k.pal.box(12.4, 0.8, 12.4, 1010, 33.4, 440, 0x2f3a4f);
  for (const x of [1120, 1210, 1300]) { k.solid(x, 440, 38, 30, 12, 0x8a8f99, 0x5a6270); k.pal.box(20, 8, 0.3, x, 4.5, 455.2, 0x3a3f4a); }
  // a helipad
  k.groundB.add(disc(840, 330, 15, 0.1), 0x4a4e58);
  k.lineB.add(ribbon(seg({ x: 833, z: 330 }, { x: 847, z: 330 }), 1, 0.16, false), 0xf4f4f4); k.lineB.add(ribbon(seg({ x: 833, z: 324 }, { x: 833, z: 336 }), 0.9, 0.16, false), 0xf4f4f4); k.lineB.add(ribbon(seg({ x: 847, z: 324 }, { x: 847, z: 336 }), 0.9, 0.16, false), 0xf4f4f4);
  // the cargo yard: stacks of containers with drivable aisles, and the cargo office
  const conCols = [0xd62d3a, 0x2f7fd1, 0xe0a030, 0x2fb87a, 0xe8e4d8, 0x8a5a9a];
  for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) {
    const x = 690 + i * 30 + (j % 2) * 4, z = 100 + j * 36;
    if (Math.hypot(x - 750, z - 130) < 14) continue;
    k.solid(x, z, 14, 5.8, 2.6 * (1 + (i + j) % 2), pick(conCols));
  }
  k.solid(790, 345, 12, 8, 4, 0xc9b88a, 0x7a5a38);
  tradePost(k, 772, 356, 0x4b6a99);
  k.sign(['Cargo Office', '화물 사무소'], 790, 349.3, 0, 5, '#7a4a28');
  // the industrial strip: warehouses, silos, tanks
  for (const [x, z, w, d] of [[1040, 150, 46, 28], [1110, 150, 46, 28], [1180, 150, 40, 28], [1260, 150, 46, 28], [1340, 160, 50, 30]] as number[][]) k.solid(x, z, w, d, 10, pick([0x8a8f99, 0xa8896a, 0x7a8a9a]), 0x4a4e58);
  for (const [x, z] of [[1150, 305], [1175, 305], [1200, 305]]) { k.pal.cylinder(6, 6, 22, 12, x, 11, z, 0xcfd3da); k.post(x, z, 6.2); }
  for (const x of [1270, 1310]) { k.pal.cylinder(8, 8, 9, 14, x, 4.5, 310, 0xc0c4cc); k.post(x, 310, 8.2); }
  k.pal.cylinder(2, 2.6, 36, 10, 1400, 18, 300, 0x9a6a5a); k.post(1400, 300, 3);
  k.sign(['Eastfield Industrial', '이스트필드 공업단지'], 1010, 270, 0, 5, '#4a4e58');
  k.sign(['Runway - no parking', '활주로 - 주차 금지'], 790, 520, 0, 3.5, '#d62d3a');
  const parking = [0, 1, 2, 3, 4, 5].map((i) => ({ x: 880 + i * 8, z: 462, heading: 0 }));
  k.finish();
  k.paints.push((c, X, Z, MM) => {
    c.fillStyle = '#b9b7a6'; c.fillRect(X(R.x0), Z(R.z0), (R.x1 - R.x0) * MM, (R.z1 - R.z0) * MM);
    c.fillStyle = '#2f3238'; c.fillRect(X(rwy.x0 - 20), Z(rwy.z - 21), (rwy.x1 - rwy.x0 + 40) * MM, 42 * MM);
    c.fillStyle = '#d2d0c4'; c.fillRect(X(820), Z(402), 600 * MM, 96 * MM);
    c.fillStyle = '#e9e4d6'; c.fillRect(X(895), Z(427), 70 * MM, 26 * MM);
    c.fillStyle = '#8a8f99'; for (const x of [1120, 1210, 1300]) c.fillRect(X(x - 19), Z(425), 38 * MM, 30 * MM);
    c.fillStyle = '#8a8f99'; for (const w of world.boxes) if (w.minX > 1000 && w.maxX < 1400 && w.minZ > 120 && w.maxZ < 190) c.fillRect(X(w.minX), Z(w.minZ), (w.maxX - w.minX) * MM, (w.maxZ - w.minZ) * MM);
    c.fillStyle = '#d62d3a'; for (const w of world.boxes) if (w.minX > 680 && w.maxX < 790 && w.minZ > 90 && w.maxZ < 250) c.fillRect(X(w.minX), Z(w.minZ), (w.maxX - w.minX) * MM, (w.maxZ - w.minZ) * MM);
  });
  const mini = k.mini(R.x0, R.x1, R.z0, R.z1, '#b9b7a6');
  return {
    id: 'airfield', markets: [{ id: 'airfield', x: 772, z: 356, sells: 'parts' }], sky: [{ kind: 'plane', x: 850, z: 565, heading: Math.PI / 2 }, { kind: 'heli', x: 840, z: 330, heading: 0 }], group: k.group, fronts: [{ kind: 'aircafe', x: 930, z: 456.2, h: 0, span: 40 }], routes: [pingpong(park), pingpong(indus), pingpong(entry)], parking, lots: [mkLot(860, 1000, 468, 482), mkLot(1000, 1400, 420, 436)],
    places: [{ x: 930, z: 440, r: 90, en: R.en, ko: R.ko }, { x: 1120, z: 565, r: 330, en: 'The Runway', ko: '활주로' }, { x: 730, z: 170, r: 90, en: 'Cargo Yard', ko: '화물 야적장' }, { x: 1230, z: 200, r: 150, en: 'Eastfield Industrial', ko: '이스트필드 공업단지' }],
    jobs: [
      { id: 'cargo', en: 'Air cargo run', ko: '항공 화물 배송', start: { x: 790, z: 357 }, gates: [{ x: 1010, z: 240 }, { x: 1300, z: 235 }, { x: 1210, z: 410 }], time: 95, reward: 420 },
      { id: 'runway', en: 'Runway sprint', ko: '활주로 질주', start: { x: 818, z: rwy.z }, gates: [{ x: 1420, z: rwy.z }], time: 40, reward: 300, gateR: 14 },
    ],
    fish: [], docks: [], mini, samples: k.samplesOut(),
  };
}

// ===================================================================================== the coral isles, south across the sea
function buildIsles(world: World): RegionOut {
  const R = rectOf('isles'), rng = makeRng(31337), rand = (a: number, b: number) => a + (b - a) * rng();
  const k = new Kit(world, 'isles');
  const isl = [{ x: 373, z: 880, r: 120 }, { x: 640, z: 1010, r: 85 }, { x: 230, z: 1060, r: 70 }];
  const bridges: P[][] = [[{ x: 462, z: 925 }, { x: 520, z: 960 }, { x: 570, z: 985 }], [{ x: 300, z: 935 }, { x: 262, z: 985 }, { x: 240, z: 1020 }]];
  const cause: P[] = [{ x: GATE.south, z: 580 }, { x: GATE.south, z: 650 }, { x: GATE.south, z: 720 }, { x: GATE.south, z: 780 }];
  // causeway deck, islands
  k.groundB.add(ribbon(cause, 9, 0.07, false), 0xd9c88a);
  k.road(cause, 6, false);
  for (const s of [-1, 1]) for (let z = 600; z < 770; z += 8) k.pal.box(0.35, 1.1, 0.35, GATE.south + s * 8.3, 0.65, z, 0x8b6a3a);
  for (const i of isl) { k.groundB.add(disc(i.x, i.z, i.r + 8, 0.06), 0xedd9a3); k.groundB.add(disc(i.x, i.z, i.r, 0.08), 0x7fc46a); }
  for (const b of bridges) { const pts = sampleCurve(b, false, 5); k.groundB.add(ribbon(pts, 3.6, 0.1, false), 0x9a7a52); k.road(pts, 2.8, false, 0x9a7a52, false, '#9a7a52'); for (const s of [-1, 1]) for (let q = 0; q < pts.length; q += 2) k.pal.box(0.3, 0.9, 0.3, pts[q].x + s * 3.5, 0.55, pts[q].z, 0x6b4a2e); }
  // island A: the village on a ring road, a plaza, cottages, the lighthouse
  const A = isl[0];
  const ringA: P[] = []; for (let i = 0; i < 20; i++) { const t = (i / 20) * Math.PI * 2; ringA.push({ x: A.x + Math.cos(t) * 62, z: A.z + Math.sin(t) * 62 }); }
  k.road(ringA, 5, true, 0x6a6258, false, '#8a8478');
  k.road(sampleCurve([{ x: GATE.south, z: 780 }, { x: GATE.south, z: 800 }, { x: A.x, z: A.z - 62 }], false, 5), 5, false);
  k.groundB.add(disc(A.x, A.z, 22, 0.1), 0xcfc8b8);
  k.pal.cylinder(1.4, 1.6, 1.2, 10, A.x, 0.6, A.z, 0x9a9488); k.pal.cylinder(1.0, 1.0, 0.2, 10, A.x, 1.3, A.z, 0x4aa8d8); k.post(A.x, A.z, 1.7);
  const roofs = [0xd62d3a, 0x2f7fd1, 0xe0a030, 0x2fb87a, 0xb084ff, 0xff7fb0];
  for (let i = 0; i < 9; i++) {
    const t = (i / 9) * Math.PI * 2 + 0.3, x = A.x + Math.cos(t) * 84, z = A.z + Math.sin(t) * 84;
    if (Math.hypot(x - GATE.south, z - 780) < 22) continue;
    k.solid(x, z, 8, 7, 4.2, pick2(i, [0xf2e8d0, 0xcfe8f0, 0xf0d8c8]), roofs[i % roofs.length]);
  }
  k.solid(A.x, A.z + 38, 12, 8, 4.4, 0x6fd0c4, 0xff7fb0); k.pal.box(8, 1.4, 0.2, A.x, 2.6, A.z + 42.05, 0x6aa0c8);
  k.sign(['Reef Shack', '산호 오두막'], A.x, A.z + 42.4, 0, 6, '#1fb8a8');
  tradePost(k, A.x - 14, A.z + 46, 0x1fb8a8);
  const lh = { x: A.x - 30, z: A.z + 95 };
  k.pal.cylinder(3.2, 4.4, 14, 10, lh.x, 7, lh.z, 0xf4f4f4); k.pal.cylinder(2.4, 3.2, 8, 10, lh.x, 18, lh.z, 0xd62d3a); k.pal.cylinder(2.4, 2.4, 3, 10, lh.x, 23.5, lh.z, 0xffe27a); k.pal.cylinder(0, 3.2, 2, 10, lh.x, 26, lh.z, 0x3a3f4a); k.post(lh.x, lh.z, 4.6);
  k.sign(['Coral Isles', '산호 섬'], GATE.south + 11, 640, Math.PI / 2, 4.4, '#2f7fb0');
  // the pier with two boats and a fishing spot
  const pier = { x0: 480, x1: 560, z: 880 };
  k.pal.box(pier.x1 - pier.x0, 0.4, 8, (pier.x0 + pier.x1) / 2, 0.2, pier.z, 0x9a7a52);
  for (let x = pier.x0 + 4; x <= pier.x1; x += 8) for (const s of [-1, 1]) k.pal.box(0.4, 1.4, 0.4, x, 0.3, pier.z + s * 3.8, 0x6b4a2e);
  k.sign(['Boat rental dock', '보트 선착장'], pier.x0 + 6, pier.z - 4.6, 0, 3.6, '#2f7fb0', '#ffffff', 5);
  const docks = [{ x: pier.x1 - 10, z: pier.z - 10, heading: Math.PI / 2 }, { x: pier.x1 - 10, z: pier.z + 10, heading: Math.PI / 2 }];
  const fish = [{ x: pier.x1 - 3, z: pier.z, r: 10 }, { x: lh.x, z: lh.z + 14, r: 8 }];
  // palms and boulders
  let n = 0;
  for (let tries = 0; tries < 800 && n < 70; tries++) {
    const i = isl[Math.floor(rng() * 3)], t = rand(0, Math.PI * 2), d = rand(0.2, 0.96) * i.r;
    const x = i.x + Math.cos(t) * d, z = i.z + Math.sin(t) * d;
    if (!k.free(x, z, 4) || k.roadDist(x, z) < 9 || (Math.hypot(x - A.x, z - A.z) < 28 && i === A)) continue;
    const h = rand(4.5, 7);
    k.pal.cylinder(0.25, 0.4, h, 6, x, h / 2, z, 0x8a6a3a);
    for (let q = 0; q < 4; q++) { const a = q * Math.PI / 2 + rand(0, 1); k.pal.box(0.5, 0.15, 2.8, x + Math.sin(a) * 1.4, h + 0.1, z + Math.cos(a) * 1.4, 0x3a9a4a); }
    k.post(x, z, 0.5); n++;
  }
  // a little camp on island B and a crashed-boat wreck on island C
  const B = isl[1], C = isl[2];
  k.solid(B.x - 8, B.z, 4, 4, 2.2, 0xd9742a); k.solid(B.x + 6, B.z + 6, 4, 4, 2.2, 0x2f7fd1);
  k.sign(['Wreck Cove', '난파선 해변'], C.x, C.z - 20, 0, 3.6, '#7a4a28', '#ffffff', 5);
  k.pal.box(10, 1.8, 3.4, C.x + 6, 0.9, C.z + 5, 0x7a4a28); k.pal.box(1, 4, 0.5, C.x + 6, 3.6, C.z + 5, 0x4a3a28);
  world.circles.push({ x: C.x + 6, z: C.z + 5, r: 5 });
  // the sea (the city's own ocean lies under its ground, so the isles bring their own) and the water the boats sail on
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(2400, 1500).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x2aa7d8, roughness: 0.35, metalness: 0.1 }));
  sea.position.set(500, 0.04, 623 + 750); sea.receiveShadow = true; k.group.add(sea);
  world.waterRects.push({ minX: 150, maxX: 890, minZ: 648, maxZ: 1310 });
  k.finish();
  k.paints.push((c, X, Z, MM) => {
    c.fillStyle = '#2aa7d8'; c.fillRect(X(R.x0), Z(R.z0), (R.x1 - R.x0) * MM, (R.z1 - R.z0) * MM);
    for (const i of isl) { c.fillStyle = '#edd9a3'; c.beginPath(); c.arc(X(i.x), Z(i.z), (i.r + 8) * MM, 0, Math.PI * 2); c.fill(); c.fillStyle = '#7fc46a'; c.beginPath(); c.arc(X(i.x), Z(i.z), i.r * MM, 0, Math.PI * 2); c.fill(); }
    c.fillStyle = '#d9c88a'; c.fillRect(X(GATE.south - 9), Z(R.z0), 18 * MM, (780 - R.z0) * MM);
    c.fillStyle = '#9a7a52'; c.fillRect(X(pier.x0), Z(pier.z - 4), (pier.x1 - pier.x0) * MM, 8 * MM);
  });
  const mini = k.mini(R.x0, R.x1, R.z0, R.z1, '#2aa7d8');
  const nearSeg = (x: number, z: number, pts: P[], w: number): boolean => { for (let i = 0; i + 1 < pts.length; i++) { const a = pts[i], b = pts[i + 1], dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz || 1; const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / l2)); if (Math.hypot(a.x + dx * t - x, a.z + dz * t - z) < w) return true; } return false; };
  const bridgePts = bridges.map((b) => sampleCurve(b, false, 5));
  const land = (x: number, z: number): boolean =>
    z < 640 || isl.some((i) => Math.hypot(x - i.x, z - i.z) < i.r + 6) || (Math.abs(x - GATE.south) < 10 && z < 800) || bridgePts.some((b) => nearSeg(x, z, b, 5)) || (x > pier.x0 - 4 && x < pier.x1 + 3 && Math.abs(z - pier.z) < 5);
  return {
    id: 'isles', markets: [{ id: 'isles', x: A.x - 14, z: A.z + 46, sells: 'shells' }], dives: [
      { x: A.x + Math.cos(-0.6) * 112, z: A.z + Math.sin(-0.6) * 112, reef: { x: A.x + Math.cos(-0.6) * 152, z: A.z + Math.sin(-0.6) * 152, r: 26 }, en: 'Palm Reef', ko: '야자 산호초' },
      { x: A.x + Math.cos(2.3) * 112, z: A.z + Math.sin(2.3) * 112, reef: { x: A.x + Math.cos(2.3) * 152, z: A.z + Math.sin(2.3) * 152, r: 26 }, en: 'Lighthouse Reef', ko: '등대 산호초' },
      { x: C.x + 68, z: C.z, reef: { x: C.x + 102, z: C.z, r: 26 }, chest: true, en: 'Wreck Cove (captain\'s chest)', ko: '난파선 해변 (선장의 보물상자)' },
    ], group: k.group, fronts: [{ kind: 'reefshop', x: A.x, z: A.z + 43.6, h: 0, span: 12 }], routes: [ringA], parking: [-2, -1, 1, 2].map((i) => ({ x: A.x + i * 8, z: A.z + 100 - Math.abs(i) * 6, heading: 0 })).filter((p) => land(p.x, p.z)),
    lots: [mkLot(A.x - 40, A.x + 40, A.z - 10, A.z + 10), mkLot(GATE.south - 6, GATE.south + 6, 600, 770)],
    places: [{ x: GATE.south, z: 690, r: 80, en: 'The Causeway', ko: '둑길' }, { x: A.x, z: A.z, r: 140, en: R.en, ko: R.ko }, { x: B.x, z: B.z, r: 90, en: 'Camp Island', ko: '캠프 섬' }, { x: C.x, z: C.z, r: 80, en: 'Wreck Cove', ko: '난파선 해변' }],
    jobs: [{ id: 'boatlap', en: 'Isles boat race', ko: '섬 보트 경주', start: { x: 520, z: 780 }, gates: [{ x: 700, z: 860 }, { x: 800, z: 1000 }, { x: 700, z: 1130 }, { x: 500, z: 1150 }, { x: 330, z: 1130 }, { x: 190, z: 930 }, { x: 280, z: 760 }, { x: 520, z: 780 }], time: 135, reward: 650, boat: true, gateR: 13 }],
    fish, docks, land, mini, samples: k.samplesOut(),
  };
}
const pick2 = <T,>(i: number, a: readonly T[]): T => a[i % a.length];

// ===================================================================================== walls round the new world, then every region
export function buildNewRegions(world: World): RegionOut[] {
  const b = world.bounds, W = world.width;
  b.minZ = -814; b.maxZ = 1334; b.maxX = Math.max(b.maxX, 1514);
  const wall = (x0: number, x1: number, z0: number, z1: number): void => { world.boxes.push({ minX: x0, maxX: x1, minZ: z0, maxZ: z1, h: 60 }); };
  const gx = GATE.south;
  wall(-3800, -20, -814, -14);               // north of everything west
  wall(900, 1520, -814, 60);                 // north-east, beside the desert
  wall(W + 1, 900, -12, 60);                 // the strip north of the airfield road
  wall(W + 1, 1520, 600, 620);               // between the airfield and the isles
  wall(900, 1520, 618, 1334);                // east of the isles
  wall(-3800, 140, 612, 1334);               // south-west
  wall(140, gx - 12, 618, 640); wall(gx + 12, 900, 618, 640);   // the sea shore, open at the causeway
  const out = [buildDesert(world), buildAirfield(world), buildIsles(world)];
  return out;
}
