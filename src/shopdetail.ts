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

/** Draw the shop's mood into its mesh. Room: centre (ox, oz), width W, depth D, wall height H. */
export function shopDetail(b: MeshBuilder, id: string, ox: number, oz: number, W: number, D: number, H: number): void {
  const s = styleOf(id), hall = id === 'cinema' || id === 'gym' || id === 'karaoke' || id === 'tea';
  const backBusy = ['cinema', 'gym', 'karaoke', 'bank', 'barber', 'hospital', 'police', 'cityhall', 'pizza', 'cafe'].includes(id);
  // ---- the floor
  const y = 0.018;
  if (s.fl === 'checker') { for (let i = 0; i < 7; i++) for (let j = 0; j < 5; j++) if ((i + j) % 2 === 0) b.box(2, 0.03, 2, ox - W / 2 + 1 + i * 2, y, oz - D / 2 + 1 + j * 2, s.fa); }
  else if (s.fl === 'planks') { for (let i = 0; i < 10; i++) b.box(0.05, 0.03, D, ox - W / 2 + 0.7 + i * 1.4, y, oz, s.fa); for (let j = 0; j < 6; j++) b.box(1.4, 0.03, 0.05, ox - W / 2 + 0.7 + (j % 2) * 0.7 + j * 2.1, y, oz - D / 2 + 1 + j * 1.6, s.fa); }
  else if (s.fl === 'stripes') { for (let i = 0; i < 4; i++) b.box(1.75, 0.03, D, ox - W / 2 + 0.875 + i * 3.5, y, oz, s.fa); }
  else if (s.fl === 'tiles') { for (let i = 0; i <= 7; i++) b.box(0.05, 0.03, D, ox - W / 2 + i * 2, y, oz, s.fa); for (let j = 0; j <= 5; j++) b.box(W, 0.03, 0.05, ox, y, oz - D / 2 + j * 2, s.fa); }
  else if (s.fl === 'carpet') { b.box(W - 1.4, 0.03, 0.5, ox, y, oz - D / 2 + 0.7, s.fa); b.box(W - 1.4, 0.03, 0.5, ox, y, oz + D / 2 - 0.7, s.fa); b.box(0.5, 0.03, D - 1.4, ox - W / 2 + 0.7, y, oz, s.fa); b.box(0.5, 0.03, D - 1.4, ox + W / 2 - 0.7, y, oz, s.fa); b.box(2.4, 0.03, D - 1.4, ox, y + 0.005, oz, s.fa); }
  // ---- the walls: a painted lower wall, a baseboard, a chair rail and a crown moulding
  const ww = 0.1;
  if (s.wain !== null) {
    b.box(W, 1.0, ww, ox, 0.5, oz - D / 2 + ww / 2, s.wain);
    b.box(ww, 1.0, D, ox - W / 2 + ww / 2, 0.5, oz, s.wain); b.box(ww, 1.0, D, ox + W / 2 - ww / 2, 0.5, oz, s.wain);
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
