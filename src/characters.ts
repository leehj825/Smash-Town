import { WEAPON_MODELS } from './weaponmodels';
import * as THREE from 'three';
import { MeshBuilder } from './geo';
import { Avatar, type AvatarLibrary } from './avatars';
import { styleFor, lookKey, type Style } from './peoplestyle';

// ---------------------------------------------------------------------------------------------
// Humanoid rig. Same 15 joints, parents-first order and Left = +x convention as the `model_check`
// rig (src/rig.js): hips, torso, head, hip/knee/ank L/R, sh/el/wr L/R. Joint rotations are driven
// procedurally (no clips). Negative rotation.x swings a limb FORWARD (+z), positive bends knees back.
// ---------------------------------------------------------------------------------------------
export const BONES = ['hips', 'torso', 'head', 'hipL', 'kneeL', 'ankL', 'hipR', 'kneeR', 'ankR', 'shL', 'elL', 'wrL', 'shR', 'elR', 'wrR'] as const;
export const PARENT: Record<string, string> = {
  torso: 'hips', head: 'torso', hipL: 'hips', kneeL: 'hipL', ankL: 'kneeL', hipR: 'hips', kneeR: 'hipR', ankR: 'kneeR',
  shL: 'torso', elL: 'shL', wrL: 'elL', shR: 'torso', elR: 'shR', wrR: 'elR',
};
export const J = {
  hips: 0, torso: 1, head: 2, hipL: 3, kneeL: 4, ankL: 5, hipR: 6, kneeR: 7, ankR: 8, shL: 9, elL: 10, wrL: 11, shR: 12, elR: 13, wrR: 14,
} as const;
const PARENT_IDX: number[] = BONES.map((b) => (PARENT[b] ? BONES.indexOf(PARENT[b] as typeof BONES[number]) : -1));

/** Rest offsets of each joint relative to its parent (metres; 1.81 m tall, blocky proportions). */
const REST: [number, number, number][] = [
  [0, 0.83, 0], [0, 0.14, 0], [0, 0.5, 0],
  [0.12, 0, 0], [0, -0.4, 0], [0, -0.38, 0],
  [-0.12, 0, 0], [0, -0.4, 0], [0, -0.38, 0],
  [0.3, 0.5, 0], [0, -0.3, 0], [0, -0.3, 0],
  [-0.3, 0.5, 0], [0, -0.3, 0], [0, -0.3, 0],
];
export const HIPS_Y = 0.83;
/** A pose is one local quaternion (x,y,z,w) per joint in BONES order, then the pelvis height offset and forward shift. */
export const POSE_LEN = 15 * 4 + 2;
const HIPS_OFF_Y = 60;
const HIPS_OFF_Z = 61;
export type Pose = Float32Array;
export const POSE_HIPS_Y = HIPS_OFF_Y;
export const POSE_HIPS_Z = HIPS_OFF_Z;
/** All joints at rest (identity rotations, no pelvis offset). */
export function resetPose(p: Pose): Pose {
  p.fill(0);
  for (let i = 0; i < 15; i++) p[i * 4 + 3] = 1;
  return p;
}
export const newPose = (): Pose => resetPose(new Float32Array(POSE_LEN));

// ---------------------------------------------------------------------------------------------
// Instanced renderer: one InstancedMesh per rigid joint group (so ~13 draw calls for every human).
// ---------------------------------------------------------------------------------------------
interface PartSpec { c: [number, number, number]; s: [number, number, number]; color?: number; t?: (p: THREE.BufferAttribute) => void; k?: 'sphere' | 'cyl'; bot?: number; r?: [number, number, number] }
const cyl = (c: [number, number, number], s: [number, number, number], bot = 1, color?: number, r?: [number, number, number]): PartSpec => ({ c, s, k: 'cyl', bot, color, r });
const ball = (c: [number, number, number], s: [number, number, number], color?: number): PartSpec => ({ c, s, k: 'sphere', color });
/** Narrower at the bottom (a chest over a waist, a jaw under a head, a forearm to the wrist). */
const narrowBelow = (kx: number, kz: number) => (p: THREE.BufferAttribute): void => { for (let i = 0; i < p.count; i++) if (p.getY(i) < 0) { p.setX(i, p.getX(i) * kx); p.setZ(i, p.getZ(i) * kz); } };
/** `on`: who wears it (the style); `col`: the colour of its instance (default white); `face`: a flat face with this expression instead of boxes. */
interface MeshSpec { name: string; joints: number[]; parts: PartSpec[]; shared?: boolean; on?: (s: Style) => boolean; col?: (l: Look, s: Style, slot: number) => number; face?: number; shadow?: boolean }
const longSleeve = (s: Style): boolean => s.outfit === 1 || s.outfit === 2 || s.outfit === 4 || s.outfit === 7;
const jacketed = (s: Style): boolean => s.outfit === 2 || s.outfit === 4;
const sleeveCol = (l: Look, s: Style): number => (jacketed(s) ? s.accent : l.shirt);
const bare = (s: Style): boolean => s.outfit === 5 || s.outfit === 6;

const SHORT_HAIR: PartSpec[] = [ball([0, 0.29, -0.01], [0.35, 0.27, 0.34]), ball([0, 0.2, -0.045], [0.34, 0.3, 0.26]), { c: [0, 0.325, 0.125], s: [0.27, 0.05, 0.03] }, { c: [-0.14, 0.2, 0.04], s: [0.03, 0.12, 0.08] }, { c: [0.14, 0.2, 0.04], s: [0.03, 0.12, 0.08] }];
const hairOn = (n: number) => (s: Style): boolean => s.hair === n && s.hat !== 1;
const hairCol = (l: Look): number => l.hair;
const hatOn = (n: number) => (s: Style): boolean => s.hat === n;
const MESHES: MeshSpec[] = [
  { name: 'pelvis', joints: [J.hips], parts: [cyl([0, -0.02, 0], [0.36, 0.2, 0.24], 0.96), { c: [0, 0.07, 0.102], s: [0.06, 0.05, 0.02], color: 0xe6d28a }], col: (l) => l.pants },
  { name: 'torso', joints: [J.torso], parts: [
    cyl([0, -0.07, 0], [0.36, 0.14, 0.23], 1.0), cyl([0, 0.25, 0], [0.52, 0.5, 0.29], 0.78), cyl([0, 0.43, 0], [0.16, 0.5, 0.25], 1, undefined, [0, 0, Math.PI / 2]),
    { c: [0, 0.505, 0.02], s: [0.18, 0.04, 0.18], color: 0xe4e4e4 }, { c: [0, 0.22, 0.143], s: [0.025, 0.42, 0.012], color: 0xc4c4c4 },
    { c: [0.1, 0.34, 0.138], s: [0.09, 0.08, 0.012], color: 0xd2d2d2 }, cyl([0, 0.015, 0], [0.4, 0.03, 0.235], 1, 0xdadada),
    cyl([0, -0.1, 0], [0.37, 0.06, 0.245], 1, 0x3a3a3a), // utility belt
  ], col: (l, s) => (s.outfit === 4 ? 0xeeeeee : l.shirt) },
  // the head: skull, jaw, ears and nose (the face itself is a flat texture on the front, see the face meshes)
  { name: 'head', joints: [J.head], parts: [{ c: [0, 0.03, 0], s: [0.09, 0.06, 0.09] }, { c: [0, 0.2, 0], s: [0.26, 0.22, 0.26], t: narrowBelow(0.88, 0.94) },
    { c: [0, 0.2, 0], s: [0.22, 0.27, 0.258], t: narrowBelow(0.9, 0.96) }, { c: [0, 0.2, 0], s: [0.258, 0.27, 0.22] }, { c: [0, 0.2, 0], s: [0.24, 0.255, 0.252] },
    { c: [-0.135, 0.19, 0.01], s: [0.02, 0.06, 0.04] }, { c: [0.135, 0.19, 0.01], s: [0.02, 0.06, 0.04] }, { c: [0, 0.17, 0.14], s: [0.05, 0.06, 0.04] },
  ], col: (l) => l.skin },
  { name: 'face0', joints: [J.head], parts: [], face: 0, on: (s) => s.face === 0, col: (l) => l.skin },
  { name: 'face1', joints: [J.head], parts: [], face: 1, on: (s) => s.face === 1, col: (l) => l.skin },
  { name: 'face2', joints: [J.head], parts: [], face: 2, on: (s) => s.face === 2, col: (l) => l.skin },
  // hair
  { name: 'hair', joints: [J.head], parts: SHORT_HAIR, on: hairOn(1), col: hairCol, shadow: false },
  { name: 'hairLong', joints: [J.head], parts: [...SHORT_HAIR, { c: [0, -0.02, -0.14], s: [0.3, 0.5, 0.07] }, { c: [-0.15, 0.06, -0.04], s: [0.04, 0.34, 0.16] }, { c: [0.15, 0.06, -0.04], s: [0.04, 0.34, 0.16] }], on: hairOn(2), col: hairCol, shadow: false },
  { name: 'hairPony', joints: [J.head], parts: [...SHORT_HAIR, { c: [0, 0.27, -0.17], s: [0.07, 0.07, 0.07], color: 0xe85a8f }, { c: [0, 0.1, -0.2], s: [0.09, 0.3, 0.08] }], on: hairOn(3), col: hairCol, shadow: false },
  { name: 'hairBob', joints: [J.head], parts: [...SHORT_HAIR, { c: [-0.155, 0.17, -0.02], s: [0.05, 0.28, 0.28] }, { c: [0.155, 0.17, -0.02], s: [0.05, 0.28, 0.28] }, { c: [0, 0.14, -0.145], s: [0.3, 0.3, 0.06] }], on: hairOn(4), col: hairCol, shadow: false },
  { name: 'hairCurly', joints: [J.head], parts: [{ c: [0, 0.37, -0.005], s: [0.34, 0.14, 0.34] }, { c: [-0.17, 0.26, -0.01], s: [0.06, 0.22, 0.3] }, { c: [0.17, 0.26, -0.01], s: [0.06, 0.22, 0.3] }, { c: [0, 0.25, -0.155], s: [0.34, 0.28, 0.1] }, { c: [0, 0.335, 0.13], s: [0.3, 0.06, 0.04] }], on: hairOn(5), col: hairCol, shadow: false },
  { name: 'hairBun', joints: [J.head], parts: [...SHORT_HAIR, { c: [0, 0.43, -0.08], s: [0.14, 0.12, 0.14] }, { c: [0, 0.36, -0.1], s: [0.08, 0.05, 0.08] }], on: hairOn(6), col: hairCol, shadow: false },
  { name: 'hairQuiff', joints: [J.head], parts: [...SHORT_HAIR, ball([0, 0.4, 0.06], [0.26, 0.14, 0.2]), ball([0.03, 0.44, 0.02], [0.2, 0.1, 0.18]), { c: [-0.04, 0.33, 0.13], s: [0.15, 0.06, 0.03] }, ball([0, 0.1, -0.13], [0.2, 0.14, 0.14], 0x9a9a9a)], on: hairOn(8), col: hairCol, shadow: false },
  { name: 'hairSpiky', joints: [J.head], parts: [{ c: [0, 0.33, -0.01], s: [0.28, 0.06, 0.28] }, { c: [0, 0.22, -0.12], s: [0.28, 0.22, 0.06] }, { c: [-0.137, 0.27, -0.01], s: [0.03, 0.16, 0.24] }, { c: [0.137, 0.27, -0.01], s: [0.03, 0.16, 0.24] },
    { c: [-0.09, 0.42, 0.02], s: [0.07, 0.14, 0.07] }, { c: [0, 0.45, 0], s: [0.07, 0.2, 0.07] }, { c: [0.09, 0.42, 0.02], s: [0.07, 0.14, 0.07] }, { c: [-0.05, 0.4, -0.08], s: [0.07, 0.12, 0.07] }, { c: [0.05, 0.4, -0.08], s: [0.07, 0.12, 0.07] }], on: hairOn(7), col: hairCol, shadow: false },
  // hats
  { name: 'cap', joints: [J.head], parts: [{ c: [0, 0.35, 0], s: [0.3, 0.1, 0.3] }, { c: [0, 0.29, 0.17], s: [0.26, 0.025, 0.14], color: 0x2a2a2a }], on: hatOn(1), col: (l, s) => (l.cap ? 0x23386b : s.hatCol), shadow: false },
  { name: 'beanie', joints: [J.head], parts: [{ c: [0, 0.345, 0], s: [0.3, 0.12, 0.3] }, { c: [0, 0.29, 0], s: [0.315, 0.04, 0.315], color: 0xcccccc }, { c: [0, 0.43, 0], s: [0.07, 0.06, 0.07], color: 0xeeeeee }], on: hatOn(2), col: (_l, s) => s.hatCol, shadow: false },
  { name: 'straw', joints: [J.head], parts: [{ c: [0, 0.325, 0], s: [0.64, 0.025, 0.64], color: 0xd8b86a }, { c: [0, 0.375, 0], s: [0.3, 0.1, 0.3], color: 0xe0c27a }, { c: [0, 0.345, 0], s: [0.31, 0.03, 0.31], color: 0xa03a2a }], on: hatOn(3), shadow: false },
  { name: 'hard', joints: [J.head], parts: [{ c: [0, 0.36, 0], s: [0.3, 0.1, 0.3] }, { c: [0, 0.32, 0.05], s: [0.32, 0.02, 0.38] }, { c: [0, 0.42, 0], s: [0.06, 0.03, 0.3], color: 0xdddddd }], on: hatOn(4), col: (_l, s) => s.hatCol, shadow: false },
  { name: 'fedora', joints: [J.head], parts: [{ c: [0, 0.325, 0], s: [0.44, 0.02, 0.44] }, { c: [0, 0.385, 0], s: [0.26, 0.11, 0.26] }, { c: [0, 0.35, 0], s: [0.268, 0.03, 0.268], color: 0x666666 }], on: hatOn(5), col: (_l, s) => s.hatCol, shadow: false },
  // glasses, beard
  { name: 'glasses', joints: [J.head], parts: [
    ...[-1, 1].flatMap((sx): PartSpec[] => [{ c: [sx * 0.07, 0.262, 0.14], s: [0.095, 0.012, 0.012] }, { c: [sx * 0.07, 0.208, 0.14], s: [0.095, 0.012, 0.012] }, { c: [sx * 0.115, 0.235, 0.14], s: [0.012, 0.06, 0.012] }, { c: [sx * 0.025, 0.235, 0.14], s: [0.012, 0.06, 0.012] }, { c: [sx * 0.135, 0.235, 0.07], s: [0.012, 0.012, 0.14] }]),
    { c: [0, 0.24, 0.14], s: [0.04, 0.012, 0.012] }], on: (s) => s.glasses === 1, col: () => 0x23262f, shadow: false },
  { name: 'shades', joints: [J.head], parts: [
    ...[-1, 1].flatMap((sx): PartSpec[] => [{ c: [sx * 0.07, 0.235, 0.14], s: [0.1, 0.06, 0.014] }, { c: [sx * 0.135, 0.245, 0.07], s: [0.012, 0.02, 0.14] }]), { c: [0, 0.25, 0.14], s: [0.04, 0.014, 0.014] }], on: (s) => s.glasses === 2, col: () => 0x15151a, shadow: false },
  { name: 'beard', joints: [J.head], parts: [{ c: [0, 0.085, 0.12], s: [0.2, 0.06, 0.06] }, { c: [-0.115, 0.14, 0.08], s: [0.04, 0.17, 0.1] }, { c: [0.115, 0.14, 0.08], s: [0.04, 0.17, 0.1] }, { c: [0, 0.155, 0.138], s: [0.13, 0.03, 0.025] }, { c: [-0.06, 0.1, 0.14], s: [0.05, 0.05, 0.03] }, { c: [0.06, 0.1, 0.14], s: [0.05, 0.05, 0.03] }], on: (s) => s.beard === 1, col: hairCol, shadow: false },
  { name: 'stache', joints: [J.head], parts: [{ c: [0, 0.155, 0.138], s: [0.14, 0.03, 0.025] }, { c: [-0.07, 0.14, 0.136], s: [0.03, 0.03, 0.02] }, { c: [0.07, 0.14, 0.136], s: [0.03, 0.03, 0.02] }], on: (s) => s.beard === 2, col: hairCol, shadow: false },
  { name: 'phones', joints: [J.head], parts: [{ c: [0, 0.345, 0], s: [0.3, 0.025, 0.05] }, { c: [-0.152, 0.2, 0], s: [0.05, 0.13, 0.11] }, { c: [0.152, 0.2, 0], s: [0.05, 0.13, 0.11] }, { c: [-0.152, 0.285, 0], s: [0.03, 0.1, 0.04] }, { c: [0.152, 0.285, 0], s: [0.03, 0.1, 0.04] }], on: (s) => s.phones, col: () => 0x1d1d22, shadow: false },
  // clothes over the torso
  { name: 'belly', joints: [J.torso], parts: [{ c: [0, 0.06, 0.04], s: [0.43, 0.28, 0.3], t: narrowBelow(0.9, 0.9) }], on: (s) => s.belly, col: (l, s) => (s.outfit === 4 ? s.accent : l.shirt), shadow: false },
  { name: 'jacket', joints: [J.torso], parts: [
    { c: [0, 0.25, -0.118], s: [0.43, 0.5, 0.03] }, { c: [-0.135, 0.25, 0.12], s: [0.16, 0.5, 0.03] }, { c: [0.135, 0.25, 0.12], s: [0.16, 0.5, 0.03] },
    { c: [-0.21, 0.25, 0], s: [0.025, 0.5, 0.25] }, { c: [0.21, 0.25, 0], s: [0.025, 0.5, 0.25] }, { c: [0, 0.455, 0], s: [0.44, 0.04, 0.25] },
    { c: [-0.085, 0.4, 0.125], s: [0.05, 0.14, 0.015], color: 0xeeeeee }, { c: [0.085, 0.4, 0.125], s: [0.05, 0.14, 0.015], color: 0xeeeeee },
    { c: [0.14, 0.12, 0.138], s: [0.07, 0.05, 0.012], color: 0xcccccc },
  ], on: jacketed, col: (_l, s) => s.accent, shadow: false },
  { name: 'tie', joints: [J.torso], parts: [{ c: [0, 0.3, 0.128], s: [0.05, 0.32, 0.012] }, { c: [0, 0.46, 0.126], s: [0.065, 0.055, 0.02] }], on: (s) => s.outfit === 4, col: () => 0xa02a35, shadow: false },
  { name: 'hood', joints: [J.torso], parts: [cyl([0, 0.53, -0.02], [0.36, 0.1, 0.28], 0.9), ball([0, 0.56, -0.14], [0.28, 0.2, 0.18]), { c: [0, 0.06, 0.128], s: [0.3, 0.13, 0.03] }, { c: [-0.04, 0.38, 0.125], s: [0.012, 0.16, 0.012], color: 0xdddddd }, { c: [0.04, 0.38, 0.125], s: [0.012, 0.16, 0.012], color: 0xdddddd }], on: (s) => s.outfit === 1, col: (l) => l.shirt, shadow: false },
  { name: 'apron', joints: [J.torso], parts: [{ c: [0, 0.15, 0.127], s: [0.34, 0.42, 0.016] }, { c: [0, 0.04, 0.138], s: [0.2, 0.1, 0.014], color: 0xdddddd }, { c: [0, 0.46, 0.1], s: [0.04, 0.05, 0.14] }, { c: [0, -0.04, 0], s: [0.43, 0.04, 0.25] }], on: (s) => s.outfit === 3, col: (_l, s) => s.accent, shadow: false },
  { name: 'skirt', joints: [J.hips], parts: [{ c: [0, -0.1, 0], s: [0.38, 0.36, 0.27], t: (p) => { for (let i = 0; i < p.count; i++) if (p.getY(i) < 0) { p.setX(i, p.getX(i) * 1.12); p.setZ(i, p.getZ(i) * 1.12); } } }, { c: [0, 0.07, 0], s: [0.34, 0.03, 0.23], color: 0x222222 }], on: (s) => s.outfit === 5, col: (_l, s) => s.accent, shadow: false },
  { name: 'scarf', joints: [J.torso], parts: [{ c: [0, 0.52, 0], s: [0.34, 0.09, 0.28] }, { c: [0.1, 0.4, 0.14], s: [0.08, 0.24, 0.03] }], on: (s) => s.scarf, col: (_l, s) => s.accent, shadow: false },
  { name: 'pack', joints: [J.torso], parts: [{ c: [0, 0.25, -0.19], s: [0.3, 0.4, 0.14] }, { c: [0, 0.45, -0.19], s: [0.31, 0.04, 0.15], color: 0x999999 }, { c: [0, 0.15, -0.265], s: [0.2, 0.16, 0.03], color: 0xbbbbbb }, { c: [-0.14, 0.3, 0.0], s: [0.04, 0.3, 0.22], color: 0x555555 }, { c: [0.14, 0.3, 0.0], s: [0.04, 0.3, 0.22], color: 0x555555 }], on: (s) => s.bag === 1, col: (_l, s) => s.accent, shadow: false },
  { name: 'shoulder', joints: [J.torso], parts: [{ c: [-0.25, -0.02, 0.04], s: [0.09, 0.22, 0.3] }, { c: [-0.19, 0.3, 0], s: [0.03, 0.4, 0.26], color: 0x444444 }, { c: [-0.25, 0.1, 0.04], s: [0.1, 0.03, 0.31], color: 0x888888 }], on: (s) => s.bag === 2, col: (_l, s) => s.accent, shadow: false },
  // sleeves and hands, legs, feet
  { name: 'armU', joints: [J.shL, J.shR], parts: [cyl([0, -0.15, 0], [0.16, 0.3, 0.16], 0.82), cyl([0, -0.285, 0], [0.14, 0.04, 0.14], 1, 0xe0e0e0), ball([0, 0, 0], [0.18, 0.18, 0.18])], col: sleeveCol },
  { name: 'armF', joints: [J.elL, J.elR], parts: [cyl([0, -0.15, 0], [0.13, 0.3, 0.13], 0.78), ball([0, 0, 0], [0.14, 0.14, 0.14])], col: (l, s) => (longSleeve(s) ? sleeveCol(l, s) : l.skin) },
  { name: 'cuff', joints: [J.elL, J.elR], parts: [cyl([0, -0.3, 0], [0.12, 0.045, 0.12], 1, 0xe6e6e6)], on: (s) => longSleeve(s), col: (l, s) => (s.outfit === 1 ? l.shirt : s.outfit === 2 ? s.accent : 0xffffff), shadow: false },
  { name: 'hand', joints: [J.elL, J.elR], parts: [ball([0, -0.35, 0], [0.125, 0.135, 0.125]), { c: [0, -0.33, 0.065], s: [0.07, 0.07, 0.03] }, { c: [0.055, -0.3, 0.02], s: [0.03, 0.06, 0.05] }], col: (l) => l.skin },
  { name: 'shopbag', joints: [J.elL], parts: [{ c: [0, -0.52, 0.02], s: [0.2, 0.26, 0.12], color: 0xcaa56b }, { c: [0, -0.37, 0.02], s: [0.14, 0.05, 0.012], color: 0x8a6a3a }, { c: [0, -0.49, 0.082], s: [0.1, 0.1, 0.01], color: 0xe85a4f }], on: (s) => s.bag === 3, shadow: false },
  { name: 'umbrella', joints: [J.torso], parts: [
    { c: [0.2, 0.55, 0.1], s: [0.025, 1.0, 0.025], color: 0x3a3a3a },
    { c: [0.2, 1.08, 0.1], s: [1.0, 0.04, 1.0] }, { c: [0.2, 1.13, 0.1], s: [0.76, 0.05, 0.76] }, { c: [0.2, 1.18, 0.1], s: [0.46, 0.05, 0.46] }, { c: [0.2, 1.22, 0.1], s: [0.1, 0.06, 0.1], color: 0x3a3a3a },
  ], col: (_l, _s, slot) => [0xd62d3a, 0x2a6bd6, 0xffd23a, 0x2fb87a, 0x8e44ad, 0xff7aa8][slot % 6], shadow: false },
  { name: 'thigh', joints: [J.hipL, J.hipR], parts: [cyl([0, -0.2, 0], [0.19, 0.4, 0.19], 0.8), ball([0, 0, 0], [0.19, 0.19, 0.19])], col: (l, s) => (s.outfit === 5 ? l.skin : l.pants) },
  { name: 'shin', joints: [J.kneeL, J.kneeR], parts: [cyl([0, -0.19, 0], [0.16, 0.38, 0.16], 0.74), ball([0, 0, 0], [0.155, 0.155, 0.155]), cyl([0, -0.35, 0], [0.13, 0.05, 0.13], 1, 0xd0d0d0)], col: (l, s) => (bare(s) ? l.skin : l.pants) },
  { name: 'foot', joints: [J.ankL, J.ankR], parts: [{ c: [0, -0.005, 0.06], s: [0.13, 0.06, 0.26] }, { c: [0, -0.045, 0.06], s: [0.14, 0.025, 0.28], color: 0x555555 }, { c: [0, 0.03, 0.04], s: [0.11, 0.02, 0.12], color: 0xeeeeee }], col: (l) => l.shoe },
];

/** The faces: a flat picture of eyes, brows and a mouth per expression (the skin colour shows through the white), drawn once and shared. */
function faceTexture(kind: number): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, 128, 128);
  const brow = '#4a3a2c', ink = '#2a1d16';
  // cheeks
  g.fillStyle = 'rgba(235,120,110,0.28)'; g.beginPath(); g.ellipse(26, 88, 14, 9, 0, 0, 7); g.ellipse(102, 88, 14, 9, 0, 0, 7); g.fill();
  // eyes: a dark iris with a small light spot, bigger and rounder when the face smiles
  for (const x of [38, 90]) {
    g.fillStyle = ink; g.beginPath(); g.ellipse(x, 62, kind === 2 ? 8 : 9, kind === 1 ? 10 : kind === 2 ? 7 : 11, 0, 0, 7); g.fill();
    g.fillStyle = '#ffffff'; g.fillRect(x + 2, 56, 4, 4);
  }
  // brows
  g.strokeStyle = brow; g.lineWidth = 6; g.lineCap = 'round';
  g.beginPath();
  if (kind === 2) { g.moveTo(24, 38); g.lineTo(52, 46); g.moveTo(104, 38); g.lineTo(76, 46); }
  else if (kind === 1) { g.moveTo(26, 40); g.quadraticCurveTo(38, 32, 52, 38); g.moveTo(102, 40); g.quadraticCurveTo(90, 32, 76, 38); }
  else { g.moveTo(26, 40); g.lineTo(52, 40); g.moveTo(102, 40); g.lineTo(76, 40); }
  g.stroke();
  // mouth
  g.strokeStyle = '#8a3a34'; g.lineWidth = 5; g.beginPath();
  if (kind === 1) { g.moveTo(44, 100); g.quadraticCurveTo(64, 120, 84, 100); }
  else if (kind === 2) { g.moveTo(46, 108); g.quadraticCurveTo(64, 98, 82, 108); }
  else { g.moveTo(50, 106); g.lineTo(78, 106); }
  g.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

/** A fine cloth grain, shared by every part of every person: nearly white, so it only breaks up the flat colours. */
function clothGrain(): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = c.height = 32;
  const g = c.getContext('2d')!;
  g.fillStyle = '#f4f4f4'; g.fillRect(0, 0, 32, 32);
  let s = 11; const rnd = (): number => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let i = 0; i < 160; i++) { const v = 205 + Math.floor(rnd() * 50); g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(rnd() * 32, rnd() * 32, 1, 1 + rnd() * 2); }
  g.fillStyle = 'rgba(150,150,150,0.07)'; for (let y = 0; y < 32; y += 4) g.fillRect(0, y, 32, 1);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function partGeometry(spec: MeshSpec): THREE.BufferGeometry {
  if (spec.face !== undefined) return new THREE.PlaneGeometry(0.236, 0.236).translate(0, 0.2, 0.1318);
  const b = new MeshBuilder();
  for (const p of spec.parts) {
    if (!p.k) { b.box(p.s[0], p.s[1], p.s[2], p.c[0], p.c[1], p.c[2], p.color ?? 0xffffff, p.t); continue; }
    const geo = p.k === 'sphere' ? new THREE.SphereGeometry(0.5, 10, 8) : new THREE.CylinderGeometry(0.5, 0.5 * (p.bot ?? 1), 1, 10, 1);
    geo.scale(p.s[0], p.s[1], p.s[2]);
    if (p.r) geo.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(p.r[0], p.r[1], p.r[2])));
    geo.translate(p.c[0], p.c[1], p.c[2]);
    b.add(geo, p.color ?? 0xffffff);
  }
  const g = b.build();
  // a little shade towards the bottom of each part (where it meets the next one)
  const pos = g.attributes.position, col = g.attributes.color as THREE.BufferAttribute;
  const y0 = g.boundingBox!.min.y, span = Math.max(0.05, g.boundingBox!.max.y - y0);
  for (let i = 0; i < pos.count; i++) { const f = 0.86 + 0.14 * (pos.getY(i) - y0) / span; col.setXYZ(i, col.getX(i) * f, col.getY(i) * f, col.getZ(i) * f); }
  return g;
}

/** Weapons have the grip at the origin and their length along +y, like model_check's hand items. */
function gunGeometry(kind: number): THREE.BufferGeometry {
  const b = new MeshBuilder();
  const dark = 0x23252b, metal = 0x6b7080;
  // barrel points along +y from the grip, so the socket's tilt aims it forward
  if (kind !== 3 && kind !== 5) b.box(0.05, 0.05, 0.13, 0, 0.0, 0.02, dark);   // the handle, across the barrel: the fist closes round it
  if (kind === 0) { b.box(0.05, 0.2, 0.06, 0, 0.08, 0, dark); b.box(0.04, 0.2, 0.05, 0, 0.26, 0.01, metal); }
  else if (kind === 1) { b.box(0.06, 0.26, 0.08, 0, 0.1, 0, dark); b.box(0.035, 0.3, 0.04, 0, 0.36, 0.01, metal); b.box(0.04, 0.12, 0.05, 0.05, 0.02, 0, dark); }
  else if (kind === 2) { b.box(0.06, 0.3, 0.07, 0, 0.14, 0, 0x6b3d1d); b.box(0.045, 0.5, 0.045, 0, 0.55, 0.01, metal); }
  else if (kind === 3) { b.cylinder(0.075, 0.075, 0.7, 8, 0, 0.35, 0.02, 0x4b5a3a); b.cylinder(0.1, 0.1, 0.12, 8, 0, 0.72, 0.02, 0x2b3320); b.box(0.04, 0.14, 0.05, 0, 0.0, -0.06, dark); }
  else if (kind === 5) { b.cylinder(0.055, 0.055, 0.12, 8, 0, 0.06, 0, 0x3f5a2a); b.cylinder(0.03, 0.03, 0.04, 8, 0, 0.14, 0, 0x7c8590); b.box(0.02, 0.03, 0.1, 0, 0.17, 0.02, 0xc9ccd6); }
  else { b.box(0.07, 0.24, 0.07, 0, 0.1, 0, 0xff4dd2); b.box(0.04, 0.22, 0.045, 0, 0.3, 0.01, 0x4dd2ff); b.cylinder(0.05, 0.05, 0.1, 8, 0, 0.18, 0.08, 0xffd23a); }
  return b.build();
}

function weaponGeometry(kind: 'bat' | 'baton'): THREE.BufferGeometry {
  const b = new MeshBuilder();
  if (kind === 'bat') {
    b.cylinder(0.022, 0.022, 0.22, 6, 0, 0.06, 0, 0x1a1a1a);   // grip tape
    b.cylinder(0.028, 0.05, 0.62, 7, 0, 0.47, 0, 0xd8a868);     // barrel
  } else {
    b.cylinder(0.026, 0.026, 0.55, 6, 0, 0.24, 0, 0x16161c);
    b.cylinder(0.034, 0.034, 0.1, 6, 0, -0.02, 0, 0x333340);
  }
  return b.build();
}

/** Palette for one character. */
/** `model`: the key of a model that replaces the box figure (see avatars.ts); `tint`: recolour its shirt with `shirt` (the gang colours). */
export interface Look { shirt: number; pants: number; skin: number; shoe: number; hair: number; cap: boolean; model?: string; tint?: boolean; /** Colour the whole model is multiplied by (the sickly green of the infected). */ wash?: number }

export class CharacterRenderer {
  readonly group = new THREE.Group();
  /** The people's own models, once loaded: a slot whose look names one gets a skinned model instead of the box figure (nearby ones only, up to `budget` at a time). */
  library: AvatarLibrary | null = null;
  private av: (Avatar | null)[] = [];
  private looks: (Look | null)[] = [];
  /** How each person is styled (hair, hat, clothes ...), worked out from their look when it changes. */
  private styles: (Style | null)[] = [];
  private styleKeys: number[] = [];
  private wrote: number[] = MESHES.map(() => 0);
  /** The style of a slot (for tests). */
  styleOf(slot: number): Style | null { return this.styles[slot] ?? null; }
  /** Everybody who can be seen and is near enough wears a model (the box figure is only for people who have none, or are far or off screen). The most models at once and how near (metres): set by the quality. */
  budget = 30; radius = 70;
  /** The game's camera: a person outside the picture gets no model (it would not be seen). */
  viewCamera: THREE.Camera | null = null;
  private frustum = new THREE.Frustum();
  private pv = new THREE.Matrix4();
  private ball = new THREE.Sphere();
  private viewStale = true;
  private used = 0;
  focusX = 0; focusZ = 0;
  /** The player's model (slot 0), if it has loaded. */
  get hero(): Avatar | null { return this.av[0] ?? null; }
  /** How many models are on screen this frame (for tests). */
  get avatarCount(): number { return this.av.filter((a) => a && a.root.visible).length; }
  private meshes: THREE.InstancedMesh[] = [];
  private weapons: Record<'bat' | 'baton', THREE.InstancedMesh>;
  private gunMeshes: THREE.InstancedMesh[] = [];
  private shields!: THREE.InstancedMesh;
  private partLocal: THREE.Matrix4[][] = [];
  private world: THREE.Matrix4[] = BONES.map(() => new THREE.Matrix4());
  private localM = new THREE.Matrix4();
  private base = new THREE.Matrix4();
  private tmp = new THREE.Matrix4();
  private pivot = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private e = new THREE.Euler();
  private p = new THREE.Vector3();
  /** The weapons' own models (weaponmodels.ts), by the game's weapon number, once loaded; the boxy stand-ins are used for any that have not. */
  private weaponGeo = new Map<number, THREE.BufferGeometry>();
  /** Where each gun's muzzle is, in the model's own axes (the middle of its far end). */
  private muzzleLocal = new Map<number, THREE.Vector3>();
  /** The player's muzzle in the world, from the last draw (valid when `heroMuzzleOk`: the player holds a gun that has its own model). Shots start here. */
  readonly heroMuzzle = new THREE.Vector3();
  heroMuzzleOk = false;
  private wn = new Array<number>(9).fill(0);   // how many of each weapon are drawn this frame (they are packed at the front of their instanced mesh)
  private wA = new THREE.Vector3(); private wB = new THREE.Vector3(); private wC = new THREE.Vector3(); private wR = new THREE.Vector3(); private wL = new THREE.Vector3();
  private s = new THREE.Vector3(1, 1, 1);
  private one = new THREE.Vector3(1, 1, 1);
  private zero = new THREE.Matrix4().makeScale(0, 0, 0);
  private col = new THREE.Color();
  private white = new THREE.Color(0xffffff);
  // model_check holds right-hand items tilted "blade up and a little forward from the forearm"
  private shieldOff = new THREE.Matrix4().compose(new THREE.Vector3(-0.1, -0.16, 0.2), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, 0)), new THREE.Vector3(1, 1, 1));
  // gun clips point the hand along its own -y (the fingers), so a gun's barrel (+y in its geometry) is turned to point down the hand
  private gunGrip = new THREE.Matrix4().compose(new THREE.Vector3(0, -0.02, 0.01), new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI, 0, 0)), new THREE.Vector3(1, 1, 1));
  // the hero's hand is a real fist: the weapon goes through the hollow of the closed fingers (found by fitting a bat's axis to the finger joints in model_check: about
  // 1 cm toward the palm and 7 cm down from the wrist), the bat pointing forward and a little up, a gun along the forearm with its handle through the fist
  private heroGrip = new THREE.Matrix4().compose(new THREE.Vector3(0.01, -0.07, 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(70 * Math.PI / 180, 10 * Math.PI / 180, 0, 'YXZ')), new THREE.Vector3(1, 1, 1));
  private heroGunGrip = new THREE.Matrix4().compose(new THREE.Vector3(0.01, -0.07, 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI, 0, 0)), new THREE.Vector3(1, 1, 1));
  private grip = new THREE.Matrix4().compose(
    new THREE.Vector3(-0.003, -0.09, -0.002),
    new THREE.Quaternion(0.7931, -0.1585, 0.1425, 0.5706),
    new THREE.Vector3(1, 1, 1),
  );

  constructor(readonly count: number) {
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, map: clothGrain() });
    const faceMats = [0, 1, 2].map((k) => new THREE.MeshLambertMaterial({ map: faceTexture(k) }));
    for (const spec of MESHES) {
      const mesh = new THREE.InstancedMesh(partGeometry(spec), spec.face !== undefined ? faceMats[spec.face] : mat, count * spec.joints.length);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.frustumCulled = false;
      mesh.castShadow = spec.shadow !== false && spec.face === undefined;
      for (let i = 0; i < mesh.count; i++) { mesh.setMatrixAt(i, this.zero); mesh.setColorAt(i, this.white); }
      this.group.add(mesh);
      this.meshes.push(mesh);
      this.partLocal.push([new THREE.Matrix4()]);
    }
    const wmat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
    this.weapons = {
      bat: new THREE.InstancedMesh(weaponGeometry('bat'), wmat, count),
      baton: new THREE.InstancedMesh(weaponGeometry('baton'), wmat, count),
    };
    {
      const sb = new MeshBuilder();
      sb.box(0.06, 0.85, 0.55, 0, 0, 0, 0x2f4d73);
      sb.box(0.07, 0.22, 0.4, 0, 0.22, 0, 0x9fd6ff);
      this.shields = new THREE.InstancedMesh(sb.build(), wmat, count);
      this.shields.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.shields.frustumCulled = false;
      for (let i = 0; i < count; i++) this.shields.setMatrixAt(i, this.zero);
      this.group.add(this.shields);
    }
    for (let k = 0; k < 6; k++) this.gunMeshes.push(new THREE.InstancedMesh(gunGeometry(k), wmat, count));
    for (const w of [...Object.values(this.weapons), ...this.gunMeshes]) {
      w.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      w.frustumCulled = false;
      w.castShadow = true;
      for (let i = 0; i < count; i++) w.setMatrixAt(i, this.zero);
      this.group.add(w);
    }
  }

  /** The mesh that draws a weapon (1 bat, 2 nightstick, 3-8 the guns). */
  private weaponMesh(w: number): THREE.InstancedMesh { return w === 1 ? this.weapons.bat : w === 2 ? this.weapons.baton : this.gunMeshes[w - 3]; }

  /** Use the weapons' own models (weaponmodels.ts) in place of the boxy ones. */
  setWeaponModels(geo: Map<number, THREE.BufferGeometry>): void {
    for (const [w, g] of geo) {
      const m = this.weaponMesh(w);
      m.geometry.dispose(); m.geometry = g; this.weaponGeo.set(w, g);
      if (!WEAPON_MODELS[w].stick) {                       // the muzzle: the middle of the far end of the barrel (+x)
        const pos = g.getAttribute('position'); let mx = -Infinity;
        for (let i = 0; i < pos.count; i++) mx = Math.max(mx, pos.getX(i));
        const c = new THREE.Vector3(); let n = 0;
        for (let i = 0; i < pos.count; i++) if (pos.getX(i) > mx - 0.03) { c.y += pos.getY(i); c.z += pos.getZ(i); n++; }
        this.muzzleLocal.set(w, new THREE.Vector3(mx, c.y / Math.max(1, n), c.z / Math.max(1, n)));
      }
    }
  }
  /** True once a weapon has its own model. */
  hasWeaponModel(w: number): boolean { return this.weaponGeo.has(w); }

  /**
   * Where a weapon with its own model goes (into `tmp`). A stick is held as the boxy ones were. A gun lies along the way the character faces (and, held in two hands, along the
   * line from the grip hand to the supporting hand when that points about the same way), its top up, the grip in the fist (the middle of the two grips between the two hands).
   */
  private placeWeapon(weapon: number, heading: number, scale: number, lie: number, hero: boolean, aimPitch = NaN): void {
    const spec = WEAPON_MODELS[weapon];
    if (spec.stick) {
      this.tmp.copy(this.world[J.wrR]).multiply(hero ? this.heroGrip : this.grip);
      if (scale !== 1) this.tmp.scale(this.s.setScalar(scale));
      return;
    }
    const X = this.wA, Y = this.wB, Z = this.wC;
    this.wR.set(-0.003, -0.09, -0.002).applyMatrix4(this.world[J.wrR]);
    // the supporting hand is open: its palm (where the gun rests) is further down the hand than the middle of a fist (the paintball gun is held in the pistol stance, its hand closed)
    this.wL.set(-0.003, weapon === 7 ? -0.09 : -0.15, -0.002).applyMatrix4(this.world[J.wrL]);
    let at = this.wR;
    if (lie !== 0) {                                     // knocked down: along the hand (the wrist's -y), its top to the wrist's +z
      const e = this.world[J.wrR].elements;
      X.set(-e[4], -e[5], -e[6]).normalize(); Y.set(e[8], e[9], e[10]).normalize();
    } else {
      // the way the stance aims: from the middle of the shoulders to the middle of the hands, level (a stance turns the body, so this is not always the way the character
      // faces); the top of the gun up, whatever the pitch
      const sx = this.world[J.shL].elements, sy = this.world[J.shR].elements;
      const dx = (this.wR.x + this.wL.x - sx[12] - sy[12]) / 2, dz = (this.wR.z + this.wL.z - sx[14] - sy[14]) / 2, len = Math.hypot(dx, dz);
      if (len > 0.08) X.set(dx / len, 0, dz / len); else X.set(Math.sin(heading), 0, Math.cos(heading));
      // the gun rests on the supporting hand: the barrel points from the grip hand over the other hand, when that is a way the arms aim (hands within reach of each other,
      // the line between them within about 70 degrees of the aim); otherwise the way the arms aim
      const hx = this.wL.x - this.wR.x, hy = this.wL.y - this.wR.y, hz = this.wL.z - this.wR.z, hl = Math.hypot(hx, hy, hz), hh = Math.hypot(hx, hz);
      if (hl > 0.2 && hl < 0.9 && hh > 0.08 && (spec.two || (hx * X.x + hz * X.z) / hh > 0.3)) X.set(hx / hl, hy / hl, hz / hl);
      if (!Number.isNaN(aimPitch)) {   // aiming: the gun lies exactly along the aim, up or down as far as the crosshair is (so the shots leave along its barrel)
        const cp = Math.cos(aimPitch);
        X.set(Math.sin(heading) * cp, Math.sin(aimPitch), Math.cos(heading) * cp);
      }
      if (spec.two) at = this.wR.add(this.wL).multiplyScalar(0.5);   // the middle of the two grips between the two hands
      if (spec.two) at.y += 0.05 * scale;   // resting on top of the supporting hand, not level with it
      Y.set(0, 1, 0).addScaledVector(X, -X.y).normalize();
    }
    Z.crossVectors(X, Y);
    this.tmp.makeBasis(X, Y, Z);
    if (scale !== 1) this.tmp.scale(this.s.setScalar(scale));
    this.tmp.setPosition(at);
  }

  /** Use these models from now on (called once they have loaded; the looks already set are dressed again). */
  setLibrary(lib: AvatarLibrary): void {
    this.library = lib;
    this.refreshAvatars();
  }

  refreshAvatars(): void {
    for (let slot = 0; slot < this.looks.length; slot++) { const l = this.looks[slot]; if (l) this.dress(slot, l, 0); }
  }

  /** Give a slot the model its look names (made once and kept while the look keeps naming it), or none. */
  private dress(slot: number, look: Look, flash: number): void {
    const data = this.library?.get(look.model);
    const cur = this.av[slot] ?? null;
    if (!data) { if (cur) { cur.dispose(); this.av[slot] = null; } return; }
    let av = cur;
    if (!av || av.data !== data) {
      av?.dispose();
      av = new Avatar(data);
      this.group.add(av.root);
      this.av[slot] = av;
    }
    // a textured model cannot be recoloured as a whole: the player's changed outfit tints it, a gang's shirt is repainted
    const multiply = look.wash ?? (slot === 0 && look.shirt !== 0xd93636 ? this.col.setHex(0xffffff).lerp(new THREE.Color(look.shirt), 0.55).getHex() : null);
    av.look(Math.min(1, flash * 7) * 0.7, multiply, look.tint ? look.shirt : null);
  }

  /** The model to draw this slot with now: the player's always; the others while they are near and the budget lasts. */
  private avatarFor(slot: number, x: number, z: number): Avatar | null {
    const av = this.av[slot];
    if (!av) return null;
    if (slot !== 0) {
      const dx = x - this.focusX, dz = z - this.focusZ, d2 = dx * dx + dz * dz;
      if (d2 > this.radius * this.radius || this.used >= this.budget || !this.inView(x, z)) { av.hide(); return null; }
      this.used++;
      av.shadow(d2 < 38 * 38);
      av.detail(d2 > 34 * 34);   // (the ones beyond about 34 m wear the model of a third of the triangles)
    }
    return av;
  }

  /** Is a person standing at x, z inside the picture? (A person off screen is not drawn at all, with a model or without.) */
  private inView(x: number, z: number): boolean {
    const cam = this.viewCamera;
    if (!cam) return true;
    if (this.viewStale) {
      cam.updateMatrixWorld();
      this.pv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
      this.frustum.setFromProjectionMatrix(this.pv);
      this.viewStale = false;
    }
    return this.frustum.intersectsSphere(this.ball.set(this.p.set(x, 1, z), 1.6));
  }

  meshIndex(name: string): number {
    return MESHES.findIndex((m) => m.name === name);
  }

  /** Paint a character's instances (dirty flag flushed in `finish`). */
  setLook(slot: number, look: Look, flash = 0): void {
    const f = (c: number) => {
      this.col.setHex(c);
      if (flash > 0) this.col.lerp(this.white, Math.min(1, flash * 7));
      return this.col;
    };
    const key = lookKey(look);
    if (!this.styles[slot] || this.styleKeys[slot] !== key) { this.styles[slot] = styleFor(look); this.styleKeys[slot] = key; }
    const st = this.styles[slot]!;
    for (let mi = 0; mi < MESHES.length; mi++) {
      const spec = MESHES[mi], mesh = this.meshes[mi], per = spec.joints.length;
      const col = f(spec.col ? spec.col(look, st, slot) : 0xffffff);
      for (let k = 0; k < per; k++) mesh.setColorAt(slot * per + k, col);
    }
    this.colorsDirty = true;
    this.looks[slot] = look;
    this.dress(slot, look, flash);
  }
  private colorsDirty = false;
  /** How much the player's own model is lit up (set from the time of day). */
  heroLift = 0;

  hide(slot: number): void {
    this.av[slot]?.hide();
    for (let mi = 0; mi < MESHES.length; mi++) {
      const per = MESHES[mi].joints.length;
      for (let k = 0; k < per; k++) this.meshes[mi].setMatrixAt(slot * per + k, this.zero);
    }
    this.shields.setMatrixAt(slot, this.zero);
  }

  /**
   * FK for one character and write all part instances.
   * `lie` rotates the whole body about the hips (knockdown), `weapon` 0 none / 1 bat / 2 baton.
   */
  draw(slot: number, x: number, y: number, z: number, heading: number, scale: number, lie: number, pose: Pose, hasCap: boolean, weapon: number, weaponScale = 1, shield = false, umbrella = false, fist = false, aimPitch = NaN): void {
    if (slot === 0) this.heroMuzzleOk = false;
    const hero = this.avatarFor(slot, x, z);
    if (hero && slot === 0) hero.brighten(this.heroLift);
    if (hero) {   // the hands: fists while fighting bare-handed, a grip on a held weapon, loose otherwise
      const w = hero.want;
      if (weapon >= 3) { w.R = 0.85; w.L = 0.45; }
      else if (weapon > 0) { w.R = 0.9; w.L = fist ? 0.9 : 0.3; }
      else { w.R = w.L = fist ? 1 : 0.3; }
    }
    const rest = hero ? hero.rest : REST;
    const hipsY = hero ? hero.hipsY : HIPS_Y;
    // base transform: root position, facing, and a hips-pivoted lie rotation
    this.q.setFromEuler(this.e.set(0, heading, 0));
    if (!hero) scale *= this.styles[slot]?.h ?? 1;
    this.base.compose(this.p.set(x, y - Math.abs(Math.sin(lie)) * 0.62 * scale, z), this.q, this.s.setScalar(scale));
    if (lie !== 0) {
      this.pivot.makeTranslation(0, hipsY, 0);
      this.base.multiply(this.pivot);
      this.q.setFromEuler(this.e.set(lie, 0, 0));
      this.tmp.compose(this.p.set(0, 0, 0), this.q, this.one);
      this.base.multiply(this.tmp);
      this.pivot.makeTranslation(0, -hipsY, 0);
      this.base.multiply(this.pivot);
    }
    for (let i = 0; i < BONES.length; i++) {
      const r = rest[i];
      const oy = i === 0 ? pose[HIPS_OFF_Y] : 0;
      const oz = i === 0 ? pose[HIPS_OFF_Z] : 0;
      this.q.fromArray(pose, i * 4);
      this.localM.compose(this.p.set(r[0], r[1] + oy, r[2] + oz), this.q, this.one);
      const parent = PARENT_IDX[i];
      this.world[i].copy(parent < 0 ? this.base : this.world[parent]).multiply(this.localM);
    }
    if (hero) hero.pose(this.base, pose, pose[HIPS_OFF_Y], pose[HIPS_OFF_Z]);
    const st = this.styles[slot] ?? null;
    for (let mi = 0; mi < MESHES.length; mi++) {
      const spec = MESHES[mi];
      const mesh = this.meshes[mi];
      const per = spec.joints.length;
      if (hero && spec.name !== 'umbrella') { for (let k = 0; k < per; k++) mesh.setMatrixAt(slot * per + k, this.zero); continue; }   // the hero's own model replaces the box parts
      let on = spec.on && st ? spec.on(st) : true;
      if (spec.name === 'umbrella') on = umbrella;
      else if (spec.name === 'cap' && hasCap) on = true;
      else if (spec.name === 'hair' && hasCap) on = false;
      if (!on) { for (let k = 0; k < per; k++) mesh.setMatrixAt(slot * per + k, this.zero); continue; }
      this.wrote[mi]++;
      for (let k = 0; k < per; k++) mesh.setMatrixAt(slot * per + k, this.world[spec.joints[k]]);
    }
    if (shield) { this.tmp.copy(this.world[J.wrL]).multiply(this.shieldOff); this.shields.setMatrixAt(slot, this.tmp); }
    else this.shields.setMatrixAt(slot, this.zero);
    // a weapon is written at the next free place of its own mesh (they are packed at the front, and `finish` draws only those: models with thousands of triangles would
    // otherwise be drawn once for every slot)
    if (weapon > 0) {
      if (this.weaponGeo.has(weapon)) this.placeWeapon(weapon, heading, scale, lie, !!hero, aimPitch);
      else if (weapon >= 3) this.tmp.copy(this.world[J.wrR]).multiply(hero ? this.heroGunGrip : this.gunGrip);
      else {
        this.tmp.copy(this.world[J.wrR]).multiply(hero ? this.heroGrip : this.grip);
        if (weaponScale !== 1) this.tmp.scale(this.s.setScalar(weaponScale));
      }
      this.weaponMesh(weapon).setMatrixAt(this.wn[weapon]++, this.tmp);
      if (slot === 0 && this.muzzleLocal.has(weapon)) { this.heroMuzzle.copy(this.muzzleLocal.get(weapon)!).applyMatrix4(this.tmp); this.heroMuzzleOk = true; }
    }
  }

  /** World matrix of the right-hand weapon socket (valid after `draw`). */
  socketPosition(out: THREE.Vector3): THREE.Vector3 {
    return out.setFromMatrixPosition(this.world[J.wrR]);
  }

  finish(): void {
    this.used = 0; this.viewStale = true;
    for (let mi = 0; mi < this.meshes.length; mi++) {
      const m = this.meshes[mi];
      m.visible = this.wrote[mi] > 0; this.wrote[mi] = 0;
      m.instanceMatrix.needsUpdate = true;
      if (this.colorsDirty && m.instanceColor) m.instanceColor.needsUpdate = true;
    }
    for (let w = 1; w <= 8; w++) { const m = this.weaponMesh(w); m.count = this.wn[w]; m.instanceMatrix.needsUpdate = true; this.wn[w] = 0; }
    this.shields.instanceMatrix.needsUpdate = true;
    this.colorsDirty = false;
  }
}
