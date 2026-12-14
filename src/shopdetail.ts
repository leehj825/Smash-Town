import * as THREE from 'three';
import type { MeshBuilder } from './geo';

/**
 * What gives each shop its mood, on top of the shared room shell and the per-shop props (interiors.ts): a floor pattern, a painted lower wall with
 * trim, pictures and menus on the walls, a window with curtains, hanging lamps, potted plants, and a light of the shop's own colour (some of them
 * flicker or change colour). Every shop kind has its own style; nothing here blocks the way (it is all thin or high up).
 */
export interface Style {
  /** The floor: a pattern drawn over the plain floor in `fa`. */
  fl: 'checker' | 'planks' | 'stripes' | 'tiles' | 'carpet' | 'none'; fa: number;
  /** The lower wall (wainscot), if any, and the trim colour. */
  wain: number | null; trim: number;
  /** The room light: colour and strength. */
  light: number; power: number;
  /** Hanging lamps over the room: how many, and their colour. */
  lamps: number; lamp: number;
  /** Colours for the shelf goods, the counter, the shelves' wood. */
  goods?: number[]; counter?: number; wood?: number;
  /** Pictures on the walls (colours of the pictures), how many, and how high. */
  pics: number[]; high?: boolean;
  /** A window on the back wall with curtains of this colour. */
  curtain?: number;
  plants?: boolean; menu?: boolean; tube?: boolean;
  /** How the light moves while you are inside. */
  anim?: 'flicker' | 'disco' | 'fire' | 'neon';
}

const CREAM = 0xf2e8d0;
const S = (o: Partial<Style> & Pick<Style, 'fl' | 'fa' | 'trim' | 'light' | 'power' | 'lamps' | 'lamp' | 'pics'>): Style => ({ wain: null, ...o });

export const STYLES: Record<string, Style> = {
  donut: S({ fl: 'checker', fa: 0xf7c6d9, wain: 0xf7a8c8, trim: 0xffffff, light: 0xfff0e0, power: 1.5, lamps: 3, lamp: 0xff8fb8, goods: [0xff8fb8, 0xffd23a, 0x8b5a2b, 0xffffff], counter: 0xf5d7e3, pics: [0xff8fb8, 0xffd23a, 0x8b5a2b], curtain: 0xff8fb8, menu: true, plants: true }),
  gun: S({ fl: 'tiles', fa: 0x3a3a40, wain: 0x4a4f5a, trim: 0xff9a3d, light: 0xffe8c8, power: 1.3, lamps: 2, lamp: 0x2a2d35, counter: 0x3b4252, pics: [0x8a2b2b, 0x3b4252, 0xd9a066], high: true }),
  clothes: S({ fl: 'planks', fa: 0xb7a9d6, wain: 0xc7b4f0, trim: 0xffffff, light: 0xfff4ff, power: 1.5, lamps: 3, lamp: 0xb084ff, goods: [0xd93636, 0x3b82f6, 0x2fb87a, 0xf2a73b, 0xb084ff], counter: 0xe9e1f6, pics: [0xb084ff, 0xff7fb0, 0xffd23a], plants: true }),
  arcade: S({ fl: 'checker', fa: 0x2c3057, trim: 0x35e0ff, light: 0x9fb4ff, power: 1.2, lamps: 0, lamp: 0x35e0ff, goods: [0x35e0ff, 0xff4d6d, 0xffd23a], counter: 0x2c3057, pics: [0x35e0ff, 0xff4d6d, 0x7dff6a, 0xffd23a], anim: 'neon' }),
  bank: S({ fl: 'carpet', fa: 0x3c4a6b, wain: 0x2b3650, trim: 0xd8c36a, light: 0xfff3d0, power: 1.4, lamps: 2, lamp: 0xd8c36a, counter: 0x5a4a2a, pics: [0x2a4a8a, 0xd8c36a, 0x6b7280], plants: true }),
  garage: S({ fl: 'stripes', fa: 0x2e3038, wain: 0x4a5160, trim: 0xffd23a, light: 0xf2f6ff, power: 1.4, lamps: 3, lamp: 0xf4f4f4, counter: 0x6d7280, pics: [0xd62d3a, 0x2f6bd6, 0xffd23a], tube: true }),
  home: S({ fl: 'planks', fa: 0x8e6a3f, wain: 0xcdbb98, trim: 0xffffff, light: 0xffe2b8, power: 1.3, lamps: 2, lamp: 0xffd9a0, pics: [0xd9534f, 0x3b82f6, 0x2fb87a, 0xf2a73b], curtain: 0xd9534f, plants: true }),
  motel: S({ fl: 'carpet', fa: 0x8b4a3a, wain: 0xb39c78, trim: 0xf2e8d0, light: 0xffd9a0, power: 1.3, lamps: 2, lamp: 0xffd23a, counter: 0x7a5a38, pics: [0x7dff6a, 0xd9c9a8, 0xff7a3d], curtain: 0x7a2f2f, plants: true }),
  warehouse: S({ fl: 'stripes', fa: 0x45434a, trim: 0xffd23a, light: 0xdfe6ff, power: 1.2, lamps: 3, lamp: 0x3a3a40, pics: [0xffd23a], tube: true }),
  cityhall: S({ fl: 'checker', fa: 0xa89a80, wain: 0x5a4a6a, trim: 0xd8c36a, light: 0xfff0d0, power: 1.4, lamps: 3, lamp: 0xd8c36a, pics: [0x2a4a8a, 0x9c2a3a, 0xd8c36a], plants: true }),
  hospital: S({ fl: 'tiles', fa: 0xc7d4dc, wain: 0xb8dce8, trim: 0xffffff, light: 0xf4fbff, power: 1.6, lamps: 0, lamp: 0xffffff, counter: 0xe8eef2, pics: [0x6bb6e8, 0xff5a5a, 0x7dd6a0], plants: true, tube: true }),
  police: S({ fl: 'tiles', fa: 0x555c6a, wain: 0x2b3560, trim: 0x4d7cff, light: 0xdfe8ff, power: 1.4, lamps: 0, lamp: 0xffffff, counter: 0x4a3b2e, pics: [0x4d7cff, 0xf2f2f2, 0xd62d3a], tube: true }),
  firehouse: S({ fl: 'stripes', fa: 0x70757f, wain: 0x8f2a22, trim: 0xffd23a, light: 0xfff0d8, power: 1.4, lamps: 2, lamp: 0xd62d3a, pics: [0xff7a3d, 0xffd23a, 0xf2f2f2], tube: true }),
  cafe: S({ fl: 'checker', fa: 0xc9a67a, wain: 0x6b4a2e, trim: 0xf2e8d0, light: 0xffd9a8, power: 1.3, lamps: 4, lamp: 0xffb060, goods: [0xc98f5a, 0xf4f4f4, 0x6b4a2e], counter: 0x5a3b22, pics: [0xc98f5a, 0xf2e8d0, 0x8b5e3c], curtain: 0xc98f5a, menu: true, plants: true }),
  mart: S({ fl: 'tiles', fa: 0xc9d3d9, wain: 0x6bbf80, trim: 0xffffff, light: 0xf6fff6, power: 1.6, lamps: 0, lamp: 0xffffff, goods: [0xd93636, 0xffd23a, 0x4dd36e, 0x3b82f6, 0xffffff], counter: 0x8fa3ad, pics: [0xff6b4a, 0xffd23a, 0x4dd36e], tube: true }),
  books: S({ fl: 'planks', fa: 0x8e6a3f, wain: 0x5a3b22, trim: 0xd9a066, light: 0xffc98a, power: 1.2, lamps: 4, lamp: 0x3f7a4f, goods: [0xd93636, 0x3b82f6, 0x2fb87a, 0xf2a73b, 0x8a5cd6, 0xf4a7b9], wood: 0x5a3b22, counter: 0x5a3b22, pics: [0xd9a066, 0x8a5cd6, 0x2fb87a], curtain: 0x9b3d3d, plants: true }),
  pizza: S({ fl: 'checker', fa: 0xc9503a, wain: 0xa8402e, trim: 0xf2e8d0, light: 0xffc8a0, power: 1.4, lamps: 3, lamp: 0xff6b4a, goods: [0xff6b4a, 0xffd23a, 0xf2e8d0, 0x4dd36e], counter: 0x8b3a2a, pics: [0x4dd36e, 0xf2e8d0, 0xd62d3a], menu: true, anim: 'fire' }),
  barber: S({ fl: 'checker', fa: 0x2a2d35, wain: 0x3f5f8f, trim: 0xffffff, light: 0xf0f6ff, power: 1.5, lamps: 2, lamp: 0xd62d3a, counter: 0x2a2d35, pics: [0x5aa9ff, 0xd62d3a, 0xffffff], plants: false }),
  flowers: S({ fl: 'tiles', fa: 0xc9e0b8, wain: 0xe8a8c0, trim: 0xffffff, light: 0xf4fff0, power: 1.5, lamps: 3, lamp: 0x7dd68a, goods: [0xff7fb0, 0xffd23a, 0xb084ff, 0xff6b4a, 0x7dd68a], counter: 0xf2e2c4, pics: [0xff7fb0, 0xffd23a, 0xb084ff], curtain: 0xff7fb0, plants: true }),
  cinema: S({ fl: 'carpet', fa: 0x5a1a2a, wain: 0x2a1c44, trim: 0xd8c36a, light: 0xb89cff, power: 1.0, lamps: 0, lamp: 0xffd23a, pics: [0xd62d3a, 0xffd23a, 0x35e0ff, 0xb084ff], anim: 'flicker' }),
  gym: S({ fl: 'stripes', fa: 0x23252b, wain: 0x2b2f3a, trim: 0xff9a3d, light: 0xf4f8ff, power: 1.5, lamps: 0, lamp: 0xffffff, pics: [0xff9a3d, 0xd62d3a, 0x3b82f6], tube: true }),
  karaoke: S({ fl: 'checker', fa: 0x2c2150, wain: 0x2a1a4a, trim: 0xff5db1, light: 0xd890ff, power: 1.2, lamps: 0, lamp: 0xff5db1, pics: [0xff5db1, 0x35e0ff, 0xffd23a], anim: 'disco' }),
  post: S({ fl: 'tiles', fa: 0xbfb7a0, wain: 0x3a5278, trim: 0xe8c04a, light: 0xfff6e0, power: 1.4, lamps: 2, lamp: 0xe8c04a, counter: 0x5a6a80, pics: [0xe8c04a, 0x4b6b9a, 0xd62d3a], tube: true }),
  tea: S({ fl: 'planks', fa: 0xb08d62, wain: 0x4a6a3a, trim: 0xe8dcb8, light: 0xffe8b8, power: 1.2, lamps: 3, lamp: 0xe8dcb8, counter: 0x5a3b22, pics: [0x7fc46a, 0xe8dcb8, 0xc9503a], curtain: 0x7fc46a, plants: true }),
  noodles: S({ fl: 'planks', fa: 0xc9b898, wain: 0x8a3a28, trim: 0xe8d6a6, light: 0xffd0a0, power: 1.3, lamps: 4, lamp: 0xd62d3a, counter: 0x6b3a22, pics: [0xd62d3a, 0xe8d6a6, 0x2a2f45], menu: true }),
  hardware: S({ fl: 'stripes', fa: 0x4a4d56, wain: 0x6a5a3a, trim: 0xff6a3d, light: 0xfff2d8, power: 1.3, lamps: 3, lamp: 0x3a3a40, goods: [0xff6a3d, 0x4a8fe0, 0xffd23a, 0xb8bec8], wood: 0x7a6a4a, counter: 0x6a5a3a, pics: [0xff6a3d, 0xffd23a], tube: true }),
  farmstand: S({ fl: 'planks', fa: 0xb8a070, wain: 0x7a5a2a, trim: 0xf0d98c, light: 0xffe8b0, power: 1.4, lamps: 2, lamp: 0xf0d98c, goods: [0xe85a4f, 0xf2a73b, 0x7dc060, 0xf0d98c], wood: 0x8b6a3a, counter: 0x8b6a3a, pics: [0xe85a4f, 0xf0d98c], curtain: 0xe85a4f, plants: true }),
  general: S({ fl: 'planks', fa: 0xb8a070, wain: 0x7a4a2a, trim: 0xf2e8d0, light: 0xffdca8, power: 1.2, lamps: 3, lamp: 0xffd9a0, goods: [0xd93636, 0xf2a73b, 0x2fb87a, 0x3b82f6], wood: 0x7a5a3a, counter: 0x6a4a2a, pics: [0xc9503a, 0xf2e8d0, 0x3a6a9a], curtain: 0xc9503a, plants: true }),
  diner: S({ fl: 'checker', fa: 0x2f7fd1, wain: 0xd62d3a, trim: 0xf4f4f4, light: 0xfff0e0, power: 1.5, lamps: 3, lamp: 0xd62d3a, counter: 0xf4f4f4, pics: [0xd62d3a, 0x2f7fd1, 0xffd23a], menu: true }),
  bait: S({ fl: 'planks', fa: 0x9a8a6a, wain: 0x2a5a5a, trim: 0xe0a030, light: 0xe8fff8, power: 1.2, lamps: 2, lamp: 0xe0a030, goods: [0x3a8f8f, 0xe0a030, 0x2f7fd1], wood: 0x6a5a3a, counter: 0x5a4a30, pics: [0x2f7fd1, 0xe0a030, 0x7ec8e8], plants: false }),
  bakery: S({ fl: 'checker', fa: 0xe8c8b0, wain: 0xd6567a, trim: 0xffffff, light: 0xffe8d0, power: 1.5, lamps: 3, lamp: 0xffb0c0, goods: [0xd6a060, 0xf4e4c8, 0xd6567a], counter: 0xf4e4c8, pics: [0xd6567a, 0xf4e4c8, 0xd6a060], curtain: 0xd6567a, menu: true, plants: true }),
  feed: S({ fl: 'planks', fa: 0xb8a070, wain: 0x4a6a2a, trim: 0xe8dcb0, light: 0xffe8b0, power: 1.2, lamps: 2, lamp: 0xe8dcb0, goods: [0x2fb87a, 0xf0d98c, 0x8b6a3a], wood: 0x7a5a2a, counter: 0x6a5a2a, pics: [0x2fb87a, 0xf0d98c] }),
  lodge: S({ fl: 'planks', fa: 0x6a4a2a, wain: 0x5a3a22, trim: 0xd62d3a, light: 0xffc890, power: 1.3, lamps: 3, lamp: 0xff9a50, counter: 0x4a3018, pics: [0xd62d3a, 0xf2e8d0, 0x2f7a5a], curtain: 0xd62d3a, plants: true, anim: 'fire' }),
  oasis: S({ fl: 'tiles', fa: 0xc8b078, wain: 0xa85a3a, trim: 0xf2e8c0, light: 0xfff0c8, power: 1.5, lamps: 2, lamp: 0x2f9ad1, counter: 0x8a6a3a, pics: [0x2f9ad1, 0xf2e8c0, 0xd6a060], plants: true }),
  aircafe: S({ fl: 'checker', fa: 0xc8c4b4, wain: 0x6a7fa8, trim: 0xffffff, light: 0xf2f6ff, power: 1.5, lamps: 3, lamp: 0x4b6a99, counter: 0xdfe3ec, pics: [0x4b6a99, 0xffffff, 0xffd23a], curtain: 0x7a8fb0, menu: true, plants: true }),
  reefshop: S({ fl: 'planks', fa: 0xd8c488, wain: 0x2a8f9a, trim: 0xf4f4f4, light: 0xe8fffc, power: 1.4, lamps: 3, lamp: 0x1fb8a8, counter: 0xc8b078, pics: [0x1fb8a8, 0xff7a5a, 0xf4f4f4], plants: true }),
  casino: S({ fl: 'carpet', fa: 0x7a1f2b, wain: 0x3a1020, trim: 0xd8c36a, light: 0xff9ac0, power: 1.2, lamps: 4, lamp: 0xffd23a, counter: 0x3a1020, pics: [0xffd23a, 0xff3d6e, 0x35e0ff], anim: 'neon' }),
};

const FALLBACK: Style = STYLES.general;
export const styleOf = (id: string): Style => STYLES[id] ?? FALLBACK;

/** The room light for a shop kind as it is `t` seconds after you came in. */
export function moodLight(light: THREE.PointLight, id: string, t: number): void {
  const s = styleOf(id);
  const c = new THREE.Color(s.light);
  let k = 1;
  if (s.anim === 'flicker') k = 0.8 + 0.2 * Math.sin(t * 7) * Math.sin(t * 2.3);
  else if (s.anim === 'fire') k = 0.9 + 0.1 * Math.sin(t * 11) + 0.05 * Math.sin(t * 23);
  else if (s.anim === 'disco') c.setHSL((t * 0.25) % 1, 0.8, 0.65);
  else if (s.anim === 'neon') c.lerp(new THREE.Color(id === 'casino' ? 0xffd23a : 0x35e0ff), 0.5 + 0.5 * Math.sin(t * 2));
  light.color.copy(c);
  light.intensity = s.power * k;
}

/** Where the curtained window of a shop is on its back wall (null: this shop has none). */
export function windowSpot(id: string, ox: number, oz: number, D: number): { x: number; y: number; z: number } | null {
  const st = styleOf(id), backBusy = ['cinema', 'gym', 'karaoke', 'bank', 'barber', 'hospital', 'police', 'cityhall', 'pizza', 'cafe'].includes(id);
  if (st.curtain === undefined || backBusy) return null;
  return { x: ox + (id === 'home' || id === 'motel' ? 2.6 : -2.6), y: 2.1, z: oz - D / 2 + 0.08 + 0.07 };
}

/** Draw the shop's mood into its mesh. Room: centre (ox, oz), width W, depth D, wall height H. */
export function shopDetail(b: MeshBuilder, id: string, ox: number, oz: number, W: number, D: number, H: number): void {
  const s = styleOf(id), hall = id === 'cinema' || id === 'gym' || id === 'karaoke' || id === 'tea';
  const backBusy = ['cinema', 'gym', 'karaoke', 'bank', 'barber', 'hospital', 'police', 'cityhall', 'pizza', 'cafe'].includes(id);
  // (the floor and the walls themselves are textured planes: shoptextures.ts)
  // ---- the walls: a painted lower wall, a baseboard, a chair rail and a crown moulding
  const ww = 0.1;
  if (s.wain !== null) {   // the chair rail where the lower wall meets the upper wall
    b.box(W, 0.07, ww + 0.04, ox, 1.03, oz - D / 2 + ww / 2, s.trim);
    b.box(ww + 0.04, 0.07, D, ox - W / 2 + ww / 2, 1.03, oz, s.trim); b.box(ww + 0.04, 0.07, D, ox + W / 2 - ww / 2, 1.03, oz, s.trim);
  }
  b.box(W, 0.16, ww + 0.04, ox, 0.08, oz - D / 2 + ww / 2, s.trim);
  b.box(ww + 0.04, 0.16, D, ox - W / 2 + ww / 2, 0.08, oz, s.trim); b.box(ww + 0.04, 0.16, D, ox + W / 2 - ww / 2, 0.08, oz, s.trim);
  b.box(W + 1.2, 0.14, 0.7, ox, H - 0.05, oz - D / 2 - 0.3, s.trim);
  b.box(0.7, 0.14, D, ox - W / 2 - 0.3, H - 0.05, oz, s.trim); b.box(0.7, 0.14, D, ox + W / 2 + 0.3, H - 0.05, oz, s.trim);
  // ---- pictures: framed posters on the side walls (above the shelves) and, where the back wall is free, on that too
  const py = hall || s.high ? 2.2 : 2.7;
  const frame = (x: number, yy: number, z: number, side: number, c: number, w: number, h: number): void => {
    b.box(0.08, h + 0.12, w + 0.12, x, yy, z, 0x2a2018); b.box(0.1, h, w, x - side * 0.01, yy, z, c); b.box(0.12, h * 0.35, w * 0.7, x - side * 0.02, yy - h * 0.1, z, 0xffffff - (c & 0x303030));
  };
  const n = Math.min(3, s.pics.length);
  for (let i = 0; i < n; i++) {
    frame(ox - W / 2 + 0.14, py, oz - 2.4 + i * 2.4, -1, s.pics[i], 1.1 + (i % 2) * 0.3, 0.8);
    frame(ox + W / 2 - 0.14, py, oz - 2.4 + i * 2.4, 1, s.pics[(i + 1) % s.pics.length], 1.0 + ((i + 1) % 2) * 0.3, 0.8);
  }
  const wallZ = oz - D / 2 + 0.08;
  if (!backBusy) for (let i = 0; i < 2; i++) { const px = ox + (i ? 5.4 : -5.6); b.box(1.0, 0.8, 0.08, px, 2.4, wallZ, 0x2a2018); b.box(0.88, 0.68, 0.1, px, 2.4, wallZ + 0.01, s.pics[i % s.pics.length]); }
  // ---- a window with curtains on the back wall (cosy shops only)
  if (s.curtain !== undefined && !backBusy) {
    const wx = ox + (id === 'home' || id === 'motel' ? 2.6 : -2.6), wy = 2.1;
    b.box(1.7, 1.3, 0.08, wx, wy, wallZ, 0xf2f2ee); b.box(1.5, 1.1, 0.1, wx, wy, wallZ + 0.01, 0xa8d8f0);
    b.box(0.06, 1.1, 0.12, wx, wy, wallZ + 0.02, 0xf2f2ee); b.box(1.5, 0.06, 0.12, wx, wy, wallZ + 0.02, 0xf2f2ee);
    b.box(0.5, 1.45, 0.14, wx - 0.95, wy - 0.05, wallZ + 0.04, s.curtain); b.box(0.5, 1.45, 0.14, wx + 0.95, wy - 0.05, wallZ + 0.04, s.curtain);
    b.box(2.4, 0.07, 0.16, wx, wy + 0.78, wallZ + 0.04, 0x6b4a2e);
  }
  // ---- a menu board (food shops)
  if (s.menu && !backBusy) {
    b.box(2.4, 1.2, 0.08, ox + 5.0, 2.3, wallZ, 0x1d2a22);
    for (let k = 0; k < 4; k++) b.box(1.4 - (k % 2) * 0.4, 0.07, 0.1, ox + 4.8 - (k % 2) * 0.2, 2.65 - k * 0.24, wallZ + 0.02, CREAM);
  }
  // ---- hanging lamps (or long white tubes), high up where the camera sees them from above
  const ly = H - 0.5;
  for (let i = 0; i < s.lamps; i++) {
    const lx = ox + (s.lamps === 1 ? 0 : -4.2 + i * (8.4 / (s.lamps - 1))), lz = oz - 0.6 + (i % 2) * 1.8;
    b.cylinder(0.02, 0.02, 0.6, 5, lx, H - 0.25, lz, 0x222222);
    b.cylinder(0.12, 0.38, 0.3, 10, lx, ly, lz, s.lamp);
    b.cylinder(0.1, 0.1, 0.04, 8, lx, ly - 0.14, lz, 0xfff2c8);
  }
  if (s.tube) for (let i = 0; i < 3; i++) b.box(0.18, 0.06, 3.6, ox - 4.5 + i * 4.5, H - 0.25, oz - 0.4, 0xf8f8f8);
  // ---- potted plants in the front corners
  if (s.plants) for (const sx of [-1, 1]) {
    const px = ox + sx * (W / 2 - 0.7), pz = oz + D / 2 - 0.7;
    b.cylinder(0.3, 0.24, 0.5, 10, px, 0.25, pz, 0xb0603a);
    b.add(new THREE.IcosahedronGeometry(0.5, 0), 0x3f9a4f, new THREE.Matrix4().makeTranslation(px, 0.95, pz));
    b.add(new THREE.IcosahedronGeometry(0.32, 0), 0x56b865, new THREE.Matrix4().makeTranslation(px + 0.18, 1.35, pz - 0.05));
  }
}

/** Big set pieces for the rooms that were still bare floor: each shop gets things that say what it is. Same room box as shopDetail. */
export function shopExtras(b: MeshBuilder, id: string, ox: number, oz: number, _W: number, D: number, _H: number): void {
  const bx = (w: number, h: number, d: number, x: number, y: number, z: number, c: number): void => { b.box(w, h, d, ox + x, y, oz + z, c); };
  const cy = (r: number, h: number, x: number, y: number, z: number, c: number, seg = 10): void => { b.cylinder(r, r, h, seg, ox + x, y, oz + z, c); };
  const backZ = -D / 2 + 0.2;
  const table = (x: number, z: number, c: number): void => { bx(1.6, 0.08, 0.9, x, 0.85, z, c); for (const sx of [-0.7, 0.7]) for (const sz of [-0.35, 0.35]) bx(0.08, 0.85, 0.08, x + sx, 0.42, z + sz, 0x2a2018); };
  const bench = (x: number, z: number, w: number, c: number): void => { bx(w, 0.1, 0.5, x, 0.5, z, c); bx(w, 0.5, 0.08, x, 0.8, z - 0.25, c); bx(0.1, 0.5, 0.4, x - w / 2 + 0.1, 0.25, z, 0x2a2018); bx(0.1, 0.5, 0.4, x + w / 2 - 0.1, 0.25, z, 0x2a2018); };
  const sack = (x: number, z: number, c: number): void => { bx(0.7, 0.9, 0.5, x, 0.45, z, c); bx(0.5, 0.2, 0.4, x, 0.95, z, c); };
  const cactus = (x: number, z: number): void => { cy(0.3, 0.4, x, 0.2, z, 0xb0603a); cy(0.17, 1.2, x, 0.95, z, 0x4f9a55, 8); bx(0.5, 0.12, 0.12, x + 0.2, 1.0, z, 0x4f9a55); bx(0.12, 0.45, 0.12, x + 0.42, 1.2, z, 0x4f9a55); };
  switch (id) {
    case 'gun':
      for (const x of [-3.2, 2.4]) { table(x, 1.4, 0x3b4252); bx(0.5, 0.06, 0.16, x - 0.3, 0.92, 1.4, 0x23252b); bx(0.14, 0.12, 0.3, x - 0.4, 0.92, 1.48, 0x23252b); bx(0.4, 0.2, 0.3, x + 0.4, 0.98, 1.4, 0x4a5a3a); }
      bx(1.3, 1.6, 0.06, 3.2, 1.6, backZ + 0.1, 0xf2f2f2); for (const r of [0.55, 0.35, 0.15]) cy(r, 0.04, 3.2, 1.6, backZ + 0.15, r > 0.4 ? 0xd62d3a : 0x222222, 14);   // a target board
      for (let i = 0; i < 4; i++) bx(0.5, 0.3, 0.35, 5.0, 0.15 + (i % 2) * 0.3, 2.4 + (i >> 1) * 0.45, 0x4a5a3a);      // ammo crates
      bx(0.6, 1.0, 0.4, -5.6, 1.0, 3.6, 0x3a3f4a); cy(0.16, 0.2, -5.6, 1.6, 3.6, 0xd8b090, 8); break;              // a body-armour dummy
    case 'garage':
      bx(1.4, 1.1, 0.7, 4.6, 0.55, 1.2, 0xd62d3a); bx(1.4, 0.1, 0.7, 4.6, 1.15, 1.2, 0x9aa3b2);                  // a tool chest
      for (let k = 0; k < 4; k++) cy(0.4, 0.28, 5.4, 0.15 + k * 0.28, 3.4, 0x1c1c20, 12);                      // tyre stack
      cy(0.4, 1.0, -5.6, 0.5, 3.6, 0x2a5aa8); cy(0.4, 1.0, -4.8, 0.5, 3.8, 0xd62d3a); break;                  // oil drums
    case 'warehouse':
      for (const z of [-0.2, 1.8]) { for (const x of [-1, 1]) bx(0.12, 2.6, 0.12, 4.6 + x * 1.2, 1.3, z, 0x3a5a9a); for (const y of [0.4, 1.4, 2.4]) bx(2.5, 0.1, 0.12, 4.6, y, z, 0xe08a30); for (let i = 0; i < 3; i++) bx(0.9, 0.7, 0.8, 4.2 + i * 0.6, 0.8 + (i % 2) * 1.0, z, 0xa8854a); }   // pallet racks
      bx(1.3, 0.2, 1.3, -1.8, 0.12, 3.0, 0x9a7a4a); bx(1.1, 1.0, 1.1, -1.8, 0.7, 3.0, 0x8a6a3a);                        // a pallet with a load
      bx(1.0, 0.8, 1.6, 1.8, 0.5, 3.0, 0xf2b400); bx(0.1, 2.0, 0.1, 2.2, 1.4, 2.4, 0x444); cy(0.2, 0.2, 1.4, 0.2, 3.9, 0x222, 10); break;   // a forklift
    case 'firehouse':
      bx(3.6, 0.9, 1.7, -4.2, 0.7, 1.5, 0xd62d3a); bx(1.5, 0.9, 1.7, -1.8, 0.9, 1.5, 0xd62d3a); bx(1.3, 0.55, 0.06, -1.8, 1.1, 2.37, 0x9bd8ee);   // a little fire engine
      bx(3.4, 0.08, 0.2, -4.2, 1.3, 1.5, 0xf2f2f2); for (const x of [-5.4, -3.0]) cy(0.32, 0.25, x, 0.32, 2.4, 0x222, 12); cy(0.32, 0.25, -0.9, 0.32, 2.4, 0x222, 12);
      for (let i = 0; i < 4; i++) { cy(0.2, 0.18, 4.4 + i * 0.0, 0.55 + i * 0.28, -2.0, 0xffd23a, 10); } bx(1.4, 0.1, 0.5, 4.4, 0.3, -2.0, 0x6b4a2e); break;   // helmets on a bench
    case 'police':
      bench(-4.6, 0.6, 2.4, 0x6b7280); table(-2.2, 2.0, 0x4a3b2e); bx(0.5, 0.3, 0.4, -2.2, 1.05, 2.0, 0x23252b);
      cy(0.25, 0.7, 5.2, 0.35, 3.6, 0x9bd8ee, 10); cy(0.3, 0.3, 5.2, 0.85, 3.6, 0xf4f4f4, 10);                     // a water cooler
      bx(3.0, 1.6, 0.06, -2.0, 2.3, backZ + 0.1, 0x6b4a2e); for (let i = 0; i < 6; i++) bx(0.5, 0.35, 0.04, -3.0 + (i % 3) * 0.9, 2.65 - (i >> 1) * 0.45, backZ + 0.16, [0xf2f2f2, 0xffe68a, 0xf2f2f2][i % 3]); break; // a case board
    case 'hospital':
      bx(3.0, 1.0, 0.9, -3.4, 0.5, 2.0, 0xf4f4f4); bx(3.2, 0.1, 1.0, -3.4, 1.05, 2.0, 0x6bb6e8);                  // reception desk
      for (let i = 0; i < 4; i++) { bx(0.7, 0.1, 0.6, 3.2 + i * 0.8, 0.5, 3.8, 0x3a7ac8); bx(0.7, 0.5, 0.1, 3.2 + i * 0.8, 0.8, 4.1, 0x3a7ac8); }   // waiting chairs
      cy(0.04, 1.9, 5.8, 0.95, 0.8, 0xc8ccd6, 6); bx(0.3, 0.45, 0.1, 5.8, 1.7, 0.8, 0xbfe8ff); bx(0.6, 0.05, 0.6, 5.8, 0.05, 0.8, 0x555b66);     // an IV stand
      bx(0.9, 1.7, 0.5, -6.0, 0.85, -0.4, 0xdfe7ec); bx(0.5, 0.4, 0.04, 2.0, 2.5, backZ + 0.1, 0x7ac88a); break;
    case 'cityhall':
      bench(-4.6, 2.4, 2.6, 0x6b4a2e); bench(4.6, 2.6, 2.6, 0x6b4a2e);
      cy(0.5, 0.9, -1.8, 0.45, 3.4, 0xb8b09c, 12); cy(0.22, 1.3, -1.8, 1.5, 3.4, 0xcfc6b0, 8); b.add(new THREE.IcosahedronGeometry(0.4, 0), 0xd8c36a, new THREE.Matrix4().makeTranslation(ox - 1.8, 2.5, oz + 3.4));   // a monument
      bx(2.2, 1.4, 0.06, -4.0, 2.4, backZ + 0.1, 0x6b4a2e); for (let i = 0; i < 4; i++) bx(0.6, 0.45, 0.04, -4.6 + (i % 2) * 1.2, 2.7 - (i >> 1) * 0.6, backZ + 0.16, 0xf2f2f2);
      for (const x of [-1.9, 1.9]) { cy(0.05, 0.9, x, 0.45, 0.6, 0xd8c36a, 6); } bx(3.8, 0.04, 0.04, 0, 0.85, 0.6, 0xc8334a); break;  // velvet rope
    case 'motel':
      bx(0.9, 2.0, 0.6, -5.6, 1.0, 0.6, 0x6b4a2e); bx(0.7, 0.7, 0.04, -5.6, 1.4, 0.92, 0x4a2e1e);                // a wardrobe
      bx(1.1, 1.6, 0.8, 5.6, 0.8, 3.6, 0xd62d3a); bx(0.8, 0.5, 0.04, 5.6, 1.2, 4.02, 0x35e0ff);                   // a vending machine
      bx(1.2, 0.5, 0.8, -3.2, 0.25, 3.2, 0x4a5a8a); bx(1.1, 0.35, 0.7, -3.2, 0.67, 3.2, 0x8b5a2b);               // luggage
      for (let k = 0; k < 6; k++) bx(0.12, 0.2, 0.04, 3.4 + k * 0.2, 2.4, backZ + 0.14, 0xffd23a); break;          // key rack
    case 'bait':
      for (let i = 0; i < 3; i++) { bx(0.9 - i * 0.12, 0.3, 0.06, -4.6 + i * 1.2, 2.5, backZ + 0.14, [0x7ec8e8, 0xe0a030, 0xd8e8f0][i]); bx(0.3, 0.2, 0.06, -4.2 + i * 1.2, 2.5, backZ + 0.15, 0xd8e8f0); } // fish on the wall
      for (let k = 0; k < 3; k++) cy(0.3, 0.5, 3.2 + k * 0.7, 0.25, 0.2, [0xd62d3a, 0x2f7fd1, 0xe0a030][k], 10);   // buckets
      bx(2.4, 1.6, 0.06, 5.8, 1.4, 1.6, 0x5a8aa0); bx(2.0, 0.04, 0.5, 4.6, 0.9, 0.2, 0x8b6a3a); break;            // a net and a counter shelf
    case 'feed':
      for (let i = 0; i < 6; i++) bx(1.2, 0.5, 0.7, -4.6 + (i % 3) * 1.3, 0.25 + (i >> 2) * 0.5, 1.2 + ((i >> 1) % 2) * 0.8, 0xd8bb58);   // hay bales
      sack(3.6, 1.0, 0xe8dcb0); sack(4.4, 1.0, 0xb8a070); sack(5.2, 1.0, 0xe8dcb0); sack(4.0, 1.9, 0xb8a070);
      cy(0.5, 0.35, 2.4, 0.2, 3.8, 0x1c1c20, 14); cy(0.05, 1.9, -5.8, 1.0, 0.4, 0x8b6a3a, 6); bx(0.6, 0.04, 0.3, -5.6, 1.9, 0.4, 0x6a7a8a); break;   // tractor tyre, a pitchfork
    case 'oasis':
      cactus(-5.2, 3.4); cactus(5.4, 3.6); bx(1.2, 1.7, 0.8, 4.8, 0.85, 0.4, 0x35c0e8); bx(0.9, 1.1, 0.04, 4.8, 0.95, 0.82, 0x9bd8ee);   // a cooler fridge
      for (let k = 0; k < 6; k++) cy(0.1, 0.5, -3.5 + k * 0.2, 2.0, backZ + 0.2, [0xd62d3a, 0xffd23a][k % 2], 6);      // dried chillies
      bx(2.4, 0.06, 1.4, -1.4, 0.04, 3.0, 0xc8503a); bx(2.0, 0.07, 1.0, -1.4, 0.06, 3.0, 0xe8c070); break;               // a desert rug
    case 'reefshop':
      for (let i = 0; i < 3; i++) { b.add(new THREE.CapsuleGeometry(0.28, 1.5, 4, 8), [0xffd23a, 0xff6b8a, 0x35e0e0][i], new THREE.Matrix4().makeTranslation(ox - 5.8 + i * 0.7, 1.0, oz + 0.2 + i * 0.2).multiply(new THREE.Matrix4().makeRotationZ(0.12))); }  // surfboards
      for (let k = 0; k < 3; k++) { bx(0.3, 0.2, 0.3, 3.2 + k * 0.8, 0.1, 3.4, 0xf4d4c0); b.add(new THREE.IcosahedronGeometry(0.2, 0), 0xff9ab0, new THREE.Matrix4().makeTranslation(ox + 3.2 + k * 0.8, 0.35, oz + 3.4)); }   // shells
      cy(0.12, 2.2, 5.0, 1.1, 0.4, 0x8b6a4a, 8); bx(1.3, 0.2, 1.3, 5.0, 2.3, 0.4, 0x4faa6a); bx(2.4, 0.05, 1.0, 2.0, 0.04, 2.6, 0x35c0b0); break;     // a tiki pole, grass roof, a mat
    case 'aircafe':
      bx(3.0, 0.2, 0.3, -2.0, 2.5, backZ + 0.14, 0xf2f2f2); bx(0.5, 0.15, 1.2, -2.0, 2.5, backZ + 0.7, 0xf2f2f2); bx(0.15, 0.5, 0.3, -3.3, 2.7, backZ + 0.14, 0x4b6a99);   // a model plane
      bx(2.4, 1.1, 0.06, 5.4, 2.2, backZ + 0.1, 0x14202e); for (let k = 0; k < 4; k++) bx(1.6, 0.07, 0.04, 5.4, 2.55 - k * 0.25, backZ + 0.14, k % 2 ? 0x7fd8ff : 0xffd23a);   // departures board
      for (let k = 0; k < 2; k++) { bx(0.7, 0.9, 0.35, -5.2 + k * 0.9, 0.5, 3.6, [0xd62d3a, 0x2a4a8a][k]); bx(0.06, 0.4, 0.06, -5.2 + k * 0.9, 1.1, 3.6, 0x222); }  // suitcases
      break;
    case 'tea':
      for (const [x, z] of [[-4.4, 1.2], [-1.4, 2.6], [3.4, 1.4]]) { bx(1.4, 0.35, 1.4, x, 0.18, z, 0x6b4a2e); for (const s of [-1, 1]) bx(0.5, 0.12, 0.5, x + s * 1.1, 0.06, z, 0xb85a4a); cy(0.12, 0.1, x, 0.4, z, 0xf4f4f4, 8); }
      for (let k = 0; k < 5; k++) cy(0.1, 2.3, 5.8, 1.15, 0.2 + k * 0.28, 0x4f9a55, 6);                          // bamboo
      for (let i = 0; i < 6; i++) cy(0.14, 0.3, -5.6, 1.4 + (i % 3) * 0.5, -1.4 + (i >> 1) * 0.7, [0x7fc46a, 0xd8b070, 0x6b4a2e][i % 3], 8); break;   // tea tins
    case 'clothes':
      bx(0.12, 1.8, 1.0, -6.2, 1.1, 2.4, 0x9bd8ee); bx(0.2, 2.0, 1.2, -6.2, 1.0, 2.4, 0x6b4a2e);                 // a mirror
      bx(1.6, 2.2, 0.1, 5.4, 1.1, 2.8, 0x8a6ad0); bx(1.6, 0.08, 1.4, 5.4, 2.2, 3.4, 0x8a6ad0); break;             // a fitting booth wall
    case 'home':
      bx(1.6, 2.0, 0.5, 5.8, 1.0, 1.6, 0x6b4a2e); for (let k = 0; k < 4; k++) bx(1.4, 0.3, 0.4, 5.8, 0.4 + k * 0.5, 1.64, [0xc9503a, 0x3a7ac8, 0xe8c04a, 0x4f9a55][k]);   // a bookcase
      cy(0.8, 0.05, -2.0, 0.04, 2.6, 0xc8503a, 18); table(3.4, 2.8, 0x8b5a2b); break;                              // a round rug and a table
    default: break;
  }
}

/** The solid furniture of the shops (x, z from the room centre, width, depth): the centre aisle from the door to the counter stays free. */
export const SOLIDS: Record<string, [number, number, number, number][]> = {
  gun: [[-3.2, 1.4, 1.6, 0.9], [2.4, 1.4, 1.6, 0.9], [-5.6, 3.6, 0.6, 0.5]],
  garage: [[4.6, 1.2, 1.4, 0.7], [5.4, 3.4, 0.8, 0.8], [-5.6, 3.6, 0.8, 0.8], [-4.8, 3.8, 0.8, 0.8]],
  warehouse: [[4.6, -0.2, 2.6, 0.5], [4.6, 1.8, 2.6, 0.5], [-1.8, 3.0, 1.3, 1.3], [1.8, 3.0, 1.0, 1.6]],
  firehouse: [[-3.5, 1.5, 5.0, 1.7]],
  police: [[-4.6, 0.6, 2.4, 0.5], [-2.2, 2.0, 1.6, 0.9], [5.2, 3.6, 0.6, 0.6]],
  hospital: [[-3.4, 2.0, 3.2, 1.0]],
  cityhall: [[-4.6, 2.4, 2.6, 0.5], [4.6, 2.6, 2.6, 0.5], [-1.8, 3.4, 1.0, 1.0]],
  motel: [[-5.6, 0.6, 0.9, 0.6], [5.6, 3.6, 1.1, 0.8], [-3.2, 3.2, 1.2, 0.8]],
  feed: [[-3.3, 1.6, 3.8, 1.6], [4.4, 1.4, 2.0, 1.3]],
  oasis: [[4.8, 0.4, 1.2, 0.8], [-5.2, 3.4, 0.6, 0.6], [5.4, 3.6, 0.6, 0.6]],
  reefshop: [[5.0, 0.4, 0.5, 0.5]],
  tea: [[-4.4, 1.2, 1.4, 1.4], [-1.4, 2.6, 1.4, 1.4], [3.4, 1.4, 1.4, 1.4]],
  clothes: [[5.4, 2.8, 1.6, 0.3]],
  home: [[5.8, 1.6, 1.6, 0.5], [3.4, 2.8, 1.6, 0.9]],
};
