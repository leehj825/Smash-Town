import type * as THREE from 'three';
import { MeshBuilder } from './geo';

/** What an open-cabin vehicle adds to its plain body: tinted glass, a driver, and groups of passengers (shown by `GameVehicle.setPassengers`). */
/** A seat in an open cabin, in the vehicle's own axes: `y` is the top of the cushion, `k` how big a person sitting there is (a low cabin takes smaller people). */
export interface Seat { x: number; y: number; z: number; k: number; driver?: boolean }

export interface Crew {
  /** Where a real person can sit (see occupants.ts): the people drawn into the model below are only stand-ins for when nobody does. */
  seats: Seat[];
  glass: THREE.BufferGeometry | null;
  driver: THREE.BufferGeometry | null;
  /** Each entry is a group of figures: the taxi has one per rear seat, the bus has one group for everybody. */
  riders: THREE.BufferGeometry[];
}

const SHIRTS = [0xe85a4f, 0x3b82f6, 0x2fb87a, 0xf2a73b, 0x8a5cd6, 0xf4a7b9, 0x66d1c9, 0xeceff4];
const SKINS = [0xf0c9a0, 0xd9a577, 0x9a6a45, 0xf5d5b8, 0x7a4f33];
const HAIR = [0x2a1d12, 0x5a3a1c, 0x161616, 0xb98a3c, 0x777777];
const PANTS = [0x2c3a5a, 0x3a3a44, 0x5a4a3a, 0x24303a];

/** A seated (or standing) blocky person; `seat` is the top of the cushion they sit on. */
function person(b: MeshBuilder, x: number, seat: number, z: number, n: number, o: { stand?: boolean; shirt?: number; cap?: number; k?: number } = {}): void {
  const k = o.k ?? 1;   // a smaller person for a low cabin
  const shirt = o.shirt ?? SHIRTS[n % SHIRTS.length], skin = SKINS[(n * 3) % SKINS.length], hair = HAIR[(n * 5) % HAIR.length], pants = PANTS[n % PANTS.length];
  if (o.stand) {
    b.box(0.13, 0.72, 0.15, x - 0.08, seat + 0.36, z, pants); b.box(0.13, 0.72, 0.15, x + 0.08, seat + 0.36, z, pants);
    b.box(0.3, 0.52, 0.19, x, seat + 0.98, z, shirt);
    b.box(0.17, 0.17, 0.17, x, seat + 1.36, z, skin); b.box(0.18, 0.07, 0.18, x, seat + 1.46, z - 0.01, hair);
    return;
  }
  b.box(0.3 * k, 0.12 * k, 0.34 * k, x, seat + 0.07 * k, z + 0.16 * k, pants);                       // thighs
  b.box(0.12 * k, 0.34 * k, 0.12 * k, x - 0.08 * k, seat - 0.12 * k, z + 0.32 * k, pants); b.box(0.12 * k, 0.34 * k, 0.12 * k, x + 0.08 * k, seat - 0.12 * k, z + 0.32 * k, pants); // shins
  b.box(0.32 * k, 0.44 * k, 0.19 * k, x, seat + 0.3 * k, z - 0.02 * k, shirt);                       // torso
  b.box(0.17 * k, 0.17 * k, 0.17 * k, x, seat + 0.64 * k, z, skin);                                  // head
  if (o.cap !== undefined) { b.box(0.19 * k, 0.06 * k, 0.19 * k, x, seat + 0.75 * k, z - 0.005, o.cap); b.box(0.19 * k, 0.02, 0.1 * k, x, seat + 0.73 * k, z + 0.12 * k, o.cap); }
  else b.box(0.18 * k, 0.07 * k, 0.18 * k, x, seat + 0.75 * k, z - 0.012, hair);
  for (const sx of [-1, 1]) b.rotatedBox(0.08 * k, 0.08 * k, 0.34 * k, x + sx * 0.2 * k, seat + 0.32 * k, z + 0.14 * k, 0.7, 0, 0, shirt); // arms forward
}

/** A city bus: hollow, with a floor, seat rows, grab poles, a driver's seat and wheel, big windows (tinted glass) and a roof. Coordinates match SPECS.bus (w 2.7, len 10.2). */
export function busBody(b: MeshBuilder, color: number, w: number, len: number, lights: MeshBuilder): Crew {
  const g = new MeshBuilder(), d = new MeshBuilder(), r = new MeshBuilder();
  const floor = 1.0, roof = 2.72, hw = w / 2;
  const dark = 0x2a2f3a, steel = 0xc9ccd6, seat = 0x274c8c, seatBack = 0x2f5fb0;
  b.box(w, 0.55, len, 0, 0.725, 0, color);                                           // lower body (0.45 - 1.0)
  b.box(w - 0.1, 0.04, len - 0.1, 0, floor + 0.02, 0, 0x3a3f4a);                    // the floor
  for (const sx of [-1, 1]) {
    b.box(0.08, 0.55, len, sx * (hw - 0.04), 1.275, 0, color);                      // sills under the windows
    b.box(0.04, 0.14, len * 0.9, sx * (hw + 0.02), 0.8, 0, 0xf2f2f2);               // white stripe
    g.box(0.02, 1.05, len - 0.3, sx * (hw - 0.04), 2.1, 0, 0x9fd2ff);               // side glass (one long pane)
    for (let k = 0; k < 9; k++) {                                                     // pillars between the windows
      const z = -4.85 + k * 1.15;
      b.box(0.1, 1.17, 0.13, sx * (hw - 0.05), 2.1, z, color);
    }
  }
  b.box(0.04, 1.4, 0.05, -hw + 0.02, 1.75, 3.2, 0x1c2a40);                          // the door seam (the entrance is on the right)
  b.box(w, 0.55, 0.12, 0, 1.275, len / 2 - 0.06, color);                            // front sill
  g.box(w - 0.2, 1.08, 0.02, 0, 2.1, len / 2 - 0.05, 0x9fd2ff);                     // windscreen
  b.box(w, 0.55, 0.12, 0, 1.275, -len / 2 + 0.06, color);                           // rear sill
  g.box(w - 0.2, 1.08, 0.02, 0, 2.1, -len / 2 + 0.05, 0x9fd2ff);                    // rear window
  for (const sx of [-1, 1]) b.box(0.12, 1.15, 0.12, sx * (hw - 0.07), 2.1, len / 2 - 0.07, color);        // corner posts
  for (const sx of [-1, 1]) b.box(0.12, 1.15, 0.12, sx * (hw - 0.07), 2.1, -len / 2 + 0.07, color);
  b.box(w + 0.02, 0.12, len + 0.02, 0, roof, 0, color);                              // the roof
  b.box(1.6, 0.2, 2.2, 0, roof + 0.16, -1.5, 0xd9dde4);                              // air conditioner
  b.box(0.9, 0.18, 0.05, 0, roof - 0.14, len / 2 - 0.1, 0xffd23a);                   // destination sign
  lights.box(0.9, 0.12, 0.04, 0, roof - 0.14, len / 2 - 0.12, 0xffb63a);
  // ceiling lights (they glow with the rest of the unlit lights of traffic cars)
  for (const z of [-3.6, -1.2, 1.2]) lights.box(0.4, 0.03, 1.2, 0, roof - 0.07, z, 0xfff1c9);
  // the driver's cab: a dashboard, a seat and the big flat wheel
  b.box(w - 0.3, 0.3, 0.34, 0, floor + 0.3, len / 2 - 0.3, dark);
  b.box(0.54, 0.12, 0.5, 0.7, floor + 0.38, 4.2, dark); b.box(0.54, 0.6, 0.1, 0.7, floor + 0.72, 3.95, dark);
  b.cylinder(0.24, 0.24, 0.035, 12, 0.7, floor + 0.78, 4.62, 0x1c1c22, 1.0, 0, 0);
  b.box(0.05, 0.4, 0.05, 0.7, floor + 0.6, 4.62, 0x1c1c22);
  person(d, 0.7, floor + 0.44, 4.2, 4, { cap: 0x1e2a5a, shirt: 0x6b7a99 });
  // passenger seats: two and two, facing forward, with an aisle between
  const spots: { x: number; z: number; n: number }[] = [];
  for (let k = 0; k < 7; k++) {
    const z = -4.2 + k * 0.95;
    for (const sx of [-1, 1]) for (const x of [0.62, 1.02]) {
      b.box(0.38, 0.12, 0.44, sx * x, floor + 0.4, z, seat);
      b.box(0.38, 0.52, 0.08, sx * x, floor + 0.7, z - 0.2, seatBack);
      b.box(0.26, 0.1, 0.06, sx * x, floor + 1.02, z - 0.2, seatBack);
      const n = k * 4 + (sx > 0 ? 0 : 2) + (x > 0.8 ? 1 : 0);
      if ((n * 7 + 3) % 5 < 3) spots.push({ x: sx * x, z, n });
    }
  }
  for (const z of [-3.2, -1.3, 0.6]) for (const sx of [-1, 1]) b.cylinder(0.025, 0.025, 1.6, 6, sx * 0.44, floor + 0.82, z, steel, 0, 0, 0);
  for (const sx of [-1, 1]) b.box(0.035, 0.035, len - 2, sx * 0.44, roof - 0.14, -0.3, steel);                // the rail along the ceiling
  for (const z of [2.75, 3.7]) b.cylinder(0.025, 0.025, 1.6, 6, -hw + 0.28, floor + 0.82, z, steel, 0, 0, 0); // handrails at the door
  for (const s of spots) person(r, s.x, floor + 0.46, s.z, s.n);
  person(r, 0.0, floor + 0.04, -2.0, 11, { stand: true }); person(r, -0.05, floor + 0.04, 0.9, 14, { stand: true });
  const seats: Seat[] = [{ x: 0.7, y: floor + 0.44, z: 4.2, k: 1, driver: true }, ...spots.map((s) => ({ x: s.x, y: floor + 0.46, z: s.z, k: 1 }))];
  return { seats, glass: g.build(), driver: d.build(), riders: [r.build()] };
}

/** The open cabin of a car (taxi): pillars, a roof, tinted glass, two front seats and a rear bench, a dashboard and wheel, and the people. */
export function carCabin(b: MeshBuilder, o: { w: number; top: number; cabinH: number; cabinZ: number; cabinLen: number; body: number; cap?: number }): Crew {
  const g = new MeshBuilder(), d = new MeshBuilder();
  const riders: THREE.BufferGeometry[] = [];
  const { w, top, cabinH, cabinZ, cabinLen, body } = o;
  const cabinTop = top + cabinH, dark = 0x1c1c22, seat = 0x3a3d48, tint = 0x9fd2ff;
  const z1 = cabinZ + cabinLen / 2 * 0.9, z0 = cabinZ - cabinLen / 2 * 0.9;
  const px = w * 0.43 * 0.85;
  b.box(w * 0.86 * 0.82, 0.06, cabinLen * 0.84, 0, cabinTop, cabinZ - 0.04, body);               // roof
  for (const sx of [-1, 1]) {
    b.rotatedBox(0.07, cabinH * 1.08, 0.07, sx * px, top + cabinH / 2, z1 - 0.16, -0.38, 0, 0, body);   // A pillars
    b.rotatedBox(0.07, cabinH * 1.08, 0.07, sx * px, top + cabinH / 2, z0 + 0.16, 0.38, 0, 0, body);    // C pillars
    b.box(0.06, cabinH, 0.08, sx * px, top + cabinH / 2, cabinZ - 0.1, body);                           // B pillars
    g.box(0.02, cabinH * 0.8, cabinLen * 0.72, sx * (px + 0.02), top + cabinH * 0.5, cabinZ - 0.02, tint);
  }
  g.rotatedBox(w * 0.74, cabinH * 1.06, 0.02, 0, top + cabinH / 2, z1 - 0.16, -0.38, 0, 0, tint);        // windscreen
  g.rotatedBox(w * 0.74, cabinH * 1.06, 0.02, 0, top + cabinH / 2, z0 + 0.16, 0.38, 0, 0, tint);         // rear window
  const sy = top + 0.16;
  for (const sx of [-1, 1]) {
    b.box(0.44, 0.12, 0.46, sx * 0.4, top + 0.1, cabinZ + 0.45, seat);
    b.box(0.44, 0.46, 0.08, sx * 0.4, top + 0.36, cabinZ + 0.18, seat);
    b.box(0.22, 0.1, 0.06, sx * 0.4, top + 0.66, cabinZ + 0.18, seat);
  }
  b.box(1.5, 0.12, 0.5, 0, top + 0.1, cabinZ - 0.7, seat);                                           // the rear bench
  b.box(1.5, 0.46, 0.08, 0, top + 0.36, cabinZ - 0.95, seat);
  b.box(w * 0.8, 0.16, 0.28, 0, top + 0.1, z1 - 0.12, dark);                                         // dashboard
  b.cylinder(0.2, 0.2, 0.03, 10, 0.4, top + 0.36, cabinZ + 0.86, dark, 1.1, 0, 0);                    // steering wheel
  b.box(0.04, 0.2, 0.04, 0.4, top + 0.24, cabinZ + 0.9, dark);
  person(d, 0.4, sy, cabinZ + 0.38, 2, { cap: o.cap ?? 0x1c1c22, shirt: 0xe6e9f0, k: 0.75 });
  for (const sx of [-1, 1]) { const r = new MeshBuilder(); person(r, sx * 0.4, sy, cabinZ - 0.78, sx > 0 ? 3 : 6, { k: 0.75 }); riders.push(r.build()); }
  const seats: Seat[] = [{ x: 0.4, y: sy, z: cabinZ + 0.38, k: 0.75, driver: true }, { x: 0.4, y: sy, z: cabinZ - 0.78, k: 0.75 }, { x: -0.4, y: sy, z: cabinZ - 0.78, k: 0.75 }];
  return { seats, glass: g.build(), driver: d.build(), riders };
}

export interface Piece { chassis: THREE.BufferGeometry; crew: Crew; head: THREE.BufferGeometry; tail: THREE.BufferGeometry; lights: THREE.BufferGeometry }

function lamps(len: number, w: number, y: number, x: number, hs: number, headPair = true): { head: THREE.BufferGeometry; tail: THREE.BufferGeometry; lights: THREE.BufferGeometry } {
  const hb = new MeshBuilder(), tb = new MeshBuilder(), lb = new MeshBuilder();
  const xs = headPair ? [-1, 1] : [0];
  for (const sx of xs) { hb.box(hs, 0.13, 0.06, sx * x, y, len / 2 + 0.04, 0xffffff); lb.box(hs, 0.13, 0.06, sx * x, y, len / 2 + 0.04, 0xfff3c4); }
  tb.box(w * 0.8, 0.1, 0.06, 0, y + 0.1, -len / 2 - 0.04, 0xffffff); lb.box(w * 0.8, 0.1, 0.06, 0, y + 0.1, -len / 2 - 0.04, 0xff2a3a);
  return { head: hb.build(), tail: tb.build(), lights: lb.build() };
}

/** A delivery van (a cab and a tall white box), or with `food` a food truck: a serving window, a striped awning, a counter, a stove and a cook inside. */
export function vanBody(color: number, food: boolean, bakeWheels: boolean): Piece {
  const w = food ? 2.2 : 2.0, len = food ? 6.4 : 5.4, clr = 0.35, bodyH = 0.75, top = clr + bodyH;
  const b = new MeshBuilder(), g = new MeshBuilder(), d = new MeshBuilder(), r = new MeshBuilder();
  const dark = 0x1c1c22, seat = 0x3a3d48, tint = 0x9fd2ff, cream = food ? 0xf3ecd9 : 0xf4f4f0, hw = w / 2;
  const cabZ = len / 2 - 1.55, cabLen = 1.25;     // the cab sits at the front
  const boxFront = cabZ - cabLen / 2, boxBack = -len / 2, boxLen = boxFront - boxBack, boxZ = (boxFront + boxBack) / 2, boxH = food ? 1.7 : 1.6;
  b.box(w, bodyH, len, 0, clr + bodyH / 2, 0, food ? color : 0xe9ecf1);                // the chassis and lower body
  b.box(w - 0.06, 0.3, 0.9, 0, top + 0.12, len / 2 - 0.55, food ? color : 0xe9ecf1);   // the short hood
  // the cab (open so you can see the seats)
  const cabTop = top + 0.95;
  b.box(w * 0.88, 0.06, cabLen, 0, cabTop, cabZ, food ? color : 0xe9ecf1);
  for (const sx of [-1, 1]) {
    b.rotatedBox(0.08, 1.0, 0.08, sx * hw * 0.84, top + 0.47, cabZ + cabLen / 2, -0.3, 0, 0, dark);
    b.box(0.08, 0.95, 0.08, sx * hw * 0.84, top + 0.47, cabZ - cabLen / 2 + 0.04, dark);
    g.box(0.02, 0.7, cabLen * 0.8, sx * hw * 0.86, top + 0.5, cabZ, tint);
    b.box(0.46, 0.12, 0.46, sx * 0.45, top + 0.1, cabZ + 0.05, seat); b.box(0.46, 0.5, 0.08, sx * 0.45, top + 0.38, cabZ - 0.22, seat);
  }
  g.rotatedBox(w * 0.78, 0.98, 0.02, 0, top + 0.47, cabZ + cabLen / 2, -0.3, 0, 0, tint);
  b.box(w * 0.82, 0.18, 0.3, 0, top + 0.1, cabZ + cabLen / 2 - 0.18, dark);
  b.cylinder(0.2, 0.2, 0.03, 10, 0.45, top + 0.42, cabZ + 0.5, dark, 1.0, 0, 0);
  person(d, 0.45, top + 0.16, cabZ + 0.0, 5, { cap: food ? 0xf2f2f2 : color, k: 0.85 });
  // the cargo box
  const bt = top + boxH;
  b.box(w, 0.1, boxLen, 0, top + 0.05, boxZ, 0x3a3f4a);                               // its floor
  b.box(w, 0.12, boxLen, 0, bt, boxZ, food ? cream : 0xf4f4f0);                       // its roof
  b.box(w, boxH, 0.1, 0, top + boxH / 2, boxFront - 0.05, cream);                     // the wall behind the cab
  b.box(w, boxH, 0.1, 0, top + boxH / 2, boxBack + 0.05, cream);                      // the back wall (doors)
  b.box(0.03, boxH * 0.9, 0.04, 0, top + boxH / 2, boxBack - 0.01, 0x8a8f99);         // the door seam
  b.box(0.1, 0.1, 0.06, 0.4, top + 0.9, boxBack - 0.02, 0x8a8f99); b.box(0.1, 0.1, 0.06, -0.4, top + 0.9, boxBack - 0.02, 0x8a8f99);
  b.box(w - 0.1, 0.16, 0.3, 0, clr + 0.18, boxBack - 0.1, dark);                      // a step bumper
  if (!food) {
    for (const sx of [-1, 1]) {
      b.box(0.06, boxH, boxLen, sx * (hw - 0.03), top + boxH / 2, boxZ, cream);       // closed side walls
      b.box(0.03, 0.5, boxLen * 0.55, sx * (hw + 0.015), top + boxH * 0.55, boxZ, color);  // a company stripe
      b.box(0.03, 0.14, boxLen * 0.9, sx * (hw + 0.015), top + 0.18, boxZ, color);
    }
    b.box(0.9, 0.5, 0.06, 0, top + boxH * 0.6, boxBack - 0.03, color);                // a logo on the rear doors
  } else {
    // the left wall is solid; the right wall has a serving window
    b.box(0.06, boxH, boxLen, hw - 0.03, top + boxH / 2, boxZ, cream);
    const wz0 = boxBack + 0.5, wz1 = boxFront - 0.4, wzc = (wz0 + wz1) / 2, wl = wz1 - wz0;
    b.box(0.06, 0.55, boxLen, -hw + 0.03, top + 0.275, boxZ, color);                  // under the window
    b.box(0.06, boxH - 1.25, boxLen, -hw + 0.03, top + 1.25 + (boxH - 1.25) / 2, boxZ, color);  // above the window
    b.box(0.06, 0.7, wz0 - boxBack, -hw + 0.03, top + 0.9, (wz0 + boxBack) / 2, color);   // the posts either side
    b.box(0.06, 0.7, boxFront - wz1, -hw + 0.03, top + 0.9, (wz1 + boxFront) / 2, color);
    b.box(0.34, 0.05, wl + 0.1, -hw - 0.14, top + 0.58, wzc, 0xd9dde4);               // the counter ledge outside
    // the awning, in stripes, and the bulbs along its edge
    for (let k = 0; k < 6; k++) b.rotatedBox(0.95, 0.04, wl / 6 + 0.01, -hw - 0.45, top + 1.52, wz0 + (k + 0.5) * wl / 6, 0, 0, 0.38, k % 2 ? 0xffffff : 0xe0243c);
    for (let k = 0; k < 7; k++) b.box(0.06, 0.06, 0.06, -hw - 0.9, top + 1.3, wz0 + k * wl / 6, 0xffe14d);
    b.box(0.04, 0.5, 1.1, -hw - 0.04, top + 0.3, wzc, 0x1c2a1c); for (let k = 0; k < 3; k++) b.box(0.05, 0.05, 0.8, -hw - 0.07, top + 0.42 - k * 0.12, wzc, [0xffe14d, 0xff8a7a, 0xffffff][k]);   // the menu board
    // inside: a counter, a stove with a hood, a fridge and shelves, and the cook
    b.box(0.5, 0.58, wl, -hw + 0.4, top + 0.29 + 0.1, wzc, 0xb8bdc7);
    b.box(0.6, 0.6, 0.7, hw - 0.4, top + 0.4, boxBack + 1.0, 0x8a8f99); b.box(0.5, 0.06, 0.5, hw - 0.4, top + 0.72, boxBack + 1.0, 0x23262f);
    b.box(0.7, 0.3, 0.7, hw - 0.4, top + 1.3, boxBack + 1.0, 0xc9ccd6);
    b.box(0.6, 1.3, 0.6, hw - 0.4, top + 0.75, boxFront - 0.5, 0xdfe6ee);
    for (let k = 0; k < 3; k++) b.box(0.05, 0.05, wl * 0.6, hw - 0.1, top + 0.8 + k * 0.3, wzc, 0xb98a3c);
    // the sign on the roof
    b.box(0.12, 0.5, 2.0, -hw * 0.5, bt + 0.3, boxZ, 0xffd23a); b.box(0.14, 0.34, 1.7, -hw * 0.5, bt + 0.3, boxZ, 0xe0243c);
    b.box(0.9, 0.2, 0.7, hw * 0.3, bt + 0.16, boxBack + 1.3, 0xd9dde4);                // roof vent
    person(r, -hw + 0.85, top + 0.05, wzc, 7, { stand: true, shirt: 0xffffff });       // the cook
  }
  // lights, details
  for (const sx of [-1, 1]) {
    b.box(0.22, 0.12, 0.14, sx * (hw + 0.1), top + 0.5, cabZ + cabLen / 2 - 0.1, food ? color : 0xe9ecf1);
    for (const sz of [-1, 1]) b.box(0.04, 0.55, 1.0, sx * (hw + 0.012), clr + 0.4, sz * (len / 2 - 1.2), 0x15151a);      // wheel arches
  }
  b.box(w * 0.5, 0.16, 0.04, 0, clr + 0.3, len / 2 + 0.01, dark);
  b.box(w + 0.05, 0.22, 0.25, 0, clr + 0.1, len / 2, dark);
  if (bakeWheels) for (const [x, z] of [[1, 1], [-1, 1], [1, -1], [-1, -1]] as const) {
    b.cylinder(0.42, 0.42, 0.3, 8, x * (hw - 0.05), 0.42, z * (len / 2 - 1.2), 0x1a1a1f, 0, 0, Math.PI / 2);
    b.cylinder(0.24, 0.24, 0.32, 6, x * (hw - 0.05), 0.42, z * (len / 2 - 1.2), 0xc9ccd6, 0, 0, Math.PI / 2);
  }
  const L = lamps(len, w, clr + bodyH * 0.65, hw - 0.4, 0.5);
  return { chassis: b.build(), crew: { seats: [{ x: 0.45, y: top + 0.16, z: cabZ, k: 0.85, driver: true }], glass: g.build(), driver: d.build(), riders: r.isEmpty ? [] : [r.build()] }, ...L };
}

/** A tuk-tuk: a three-wheeler with a driver's bench, a rear bench for two, a canopy on posts, a small windscreen and handlebars. */
export function tukBody(color: number, bakeWheels: boolean): Piece {
  const b = new MeshBuilder(), g = new MeshBuilder(), d = new MeshBuilder();
  const riders: THREE.BufferGeometry[] = [];
  const dark = 0x1c1c22, seat = 0x8a3a2a, steel = 0xc9ccd6;
  b.box(1.2, 0.12, 2.1, 0, 0.4, -0.1, color);                                         // floor
  b.box(0.82, 0.5, 0.75, 0, 0.58, 1.12, color, (p) => { for (let i = 0; i < p.count; i++) if (p.getZ(i) > 0) p.setX(i, p.getX(i) * 0.7); });   // the nose
  b.box(0.38, 0.06, 0.62, 0, 0.9, 1.0, color);                                        // front mudguard
  for (const sx of [-1, 1]) { b.box(0.06, 0.42, 1.5, sx * 0.62, 0.66, -0.6, color); b.box(0.2, 0.06, 0.66, sx * 0.62, 0.42, -0.85, dark); }   // low side panels, mudguards over the rear wheels
  b.box(1.2, 0.45, 0.06, 0, 0.66, -1.4, color);                                       // rear panel
  b.box(0.42, 0.12, 0.42, 0, 0.55, 0.1, seat); b.box(0.42, 0.36, 0.07, 0, 0.78, -0.1, seat);   // the driver's seat
  b.box(1.05, 0.12, 0.5, 0, 0.56, -0.95, seat); b.box(1.05, 0.46, 0.08, 0, 0.84, -1.27, seat); // the rear bench
  b.box(0.05, 0.55, 0.05, 0, 0.9, 0.7, dark); b.box(0.8, 0.045, 0.045, 0, 1.17, 0.7, dark);  // handlebars
  for (const sx of [-1, 1]) b.box(0.05, 0.05, 0.14, sx * 0.4, 1.17, 0.7, steel);
  g.rotatedBox(1.1, 0.55, 0.02, 0, 1.38, 0.82, -0.3, 0, 0, 0x9fd2ff);                  // windscreen
  for (const sx of [-1, 1]) for (const z of [0.78, -1.3]) b.box(0.045, 1.05, 0.045, sx * 0.6, 1.08, z, steel);   // canopy posts
  b.box(1.45, 0.07, 2.35, 0, 1.62, -0.28, color); b.box(1.47, 0.03, 2.37, 0, 1.66, -0.28, 0xffffff);          // canopy
  b.box(1.4, 0.1, 0.06, 0, 1.52, 0.9, 0xffd23a);                                      // a fringe at the front
  person(d, 0, 0.61, 0.12, 8, { cap: 0xf2f2f2 });
  for (const sx of [-1, 1]) { const r = new MeshBuilder(); person(r, sx * 0.27, 0.62, -0.98, sx > 0 ? 3 : 9); riders.push(r.build()); }
  if (bakeWheels) { for (const [x, z] of [[0, 1.0], [0.62, -0.8], [-0.62, -0.8]] as const) { b.cylinder(0.3, 0.3, 0.16, 8, x, 0.3, z, 0x1a1a1f, 0, 0, Math.PI / 2); b.cylinder(0.17, 0.17, 0.18, 6, x, 0.3, z, 0xc9ccd6, 0, 0, Math.PI / 2); } }
  b.box(0.3, 0.2, 0.05, 0, 0.62, 1.52, 0x15151a);
  const hb = new MeshBuilder(), tb = new MeshBuilder(), lb = new MeshBuilder();
  hb.box(0.26, 0.18, 0.06, 0, 0.7, 1.5, 0xffffff); lb.box(0.26, 0.18, 0.06, 0, 0.7, 1.5, 0xfff3c4);
  tb.box(0.9, 0.1, 0.05, 0, 0.78, -1.45, 0xffffff); lb.box(0.9, 0.1, 0.05, 0, 0.78, -1.45, 0xff2a3a);
  return { chassis: b.build(), crew: { seats: [{ x: 0, y: 0.61, z: 0.12, k: 1, driver: true }, { x: 0.27, y: 0.62, z: -0.98, k: 1 }, { x: -0.27, y: 0.62, z: -0.98, k: 1 }], glass: g.build(), driver: d.build(), riders }, head: hb.build(), tail: tb.build(), lights: lb.build() };
}
