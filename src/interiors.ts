import * as THREE from 'three';
import { shopDetail, shopExtras, SOLIDS, styleOf, moodLight, windowSpot } from './shopdetail';
import { shopSurfaces } from './shoptextures';
import { Beacon } from './beacon';
import { bi } from './i18n';
import { MeshBuilder,  } from './geo';
import { worldMaterial } from './surface';
import type { BoxCollider, World } from './world';

// Enterable shops. Each room is a small set built far outside the city (a "hidden pocket"); stepping through a door fades out and
// teleports the player there, so street traffic, police and cameras can never interfere. Walls are ordinary box colliders.

export type StreetKind = 'mart' | 'books' | 'pizza' | 'barber' | 'flowers' | 'cinema' | 'gym' | 'karaoke';
export const STREET_KINDS: StreetKind[] = ['mart', 'books', 'pizza', 'barber', 'flowers', 'cinema', 'gym', 'karaoke'];
export type ValleyKind = 'post' | 'tea' | 'noodles' | 'hardware' | 'farmstand';
export const VALLEY_KINDS: ValleyKind[] = ['post', 'tea', 'noodles', 'hardware', 'farmstand'];
export type CountryKind = 'general' | 'diner' | 'bait' | 'bakery' | 'feed' | 'lodge';
export const COUNTRY_KINDS: CountryKind[] = ['general', 'diner', 'bait', 'bakery', 'feed', 'lodge'];
export type RegionShopKind = 'oasis' | 'aircafe' | 'reefshop';
export const REGION_KINDS: RegionShopKind[] = ['oasis', 'aircafe', 'reefshop'];
export type ShopKind = 'donut' | 'gun' | 'clothes' | 'arcade' | 'casino' | 'motel' | 'bank' | 'garage' | 'home' | 'warehouse' | 'cityhall' | 'hospital' | 'police' | 'firehouse' | 'cafe' | StreetKind | ValleyKind | RegionShopKind | CountryKind;
export interface Room {
  id: ShopKind;
  en: string; ko: string;
  color: number; css: string;
  /** Door on the street (where the beacon stands). */
  door: { x: number; z: number; h: number };
  /** The bank's vault door (where you crack the safe). */
  vault?: { x: number; z: number };
  /** The garage has several street doors (one per garage building). */
  doors?: { x: number; z: number; h: number }[];
  /** Room centre in the pocket and its counter / exit positions. */
  ox: number; oz: number;
  counter: { x: number; z: number };
  exit: { x: number; z: number };
  /** The ledger desk where you buy or collect income from this shop (donut, motel, arcade only). */
  desk?: { x: number; z: number };
  light: THREE.PointLight;
  beacon: Beacon;
  /** A shop on the downtown shopping street (see streetshops.ts), and the hours it keeps: [opens, closes] on the clock (closes before it opens: past midnight). */
  street?: boolean;
  /** A shop of Pinewood Heights, behind the tunnel (see valleylife.ts). */
  valley?: boolean;
  /** A shop of the hamlet of Willow Creek (see countrylife.ts). */
  country?: boolean;
  hours?: [number, number];
  /** A room that only the story opens (the harbor warehouse, City Hall): its door works only while a story step asks for it. */
  story?: boolean;
  /** Things to examine with F (papers, crates): where they are in the room and what they are called. */
  inspects?: { id: string; x: number; z: number; en: string; ko: string }[];
}

const DEFS: { id: ShopKind; en: string; ko: string; color: number; css: string; floor: number; wall: number; frac: number }[] = [
  { id: 'donut', en: "Donna's Donuts", ko: '도나스 도넛', color: 0xff8fb8, css: '#ff8fb8', floor: 0xf2e3d0, wall: 0xf7c6d9, frac: -1 },
  { id: 'gun', en: 'Gun Shop', ko: '총기 상점', color: 0xff9a3d, css: '#ff9a3d', floor: 0x4a4a52, wall: 0x6b7280, frac: 0.22 },
  { id: 'clothes', en: 'Clothes Shop', ko: '옷 가게', color: 0xb084ff, css: '#b084ff', floor: 0xd9d2e9, wall: 0x9a85d6, frac: 0.48 },
  { id: 'arcade', en: 'Arcade', ko: '오락실', color: 0x35e0ff, css: '#35e0ff', floor: 0x1d1f33, wall: 0x2c3057, frac: 0.7 },
  { id: 'bank', en: 'Smash Bank', ko: '스매시 뱅크', color: 0xffd23a, css: '#ffd23a', floor: 0xcfd3da, wall: 0x3c4a6b, frac: 0.86 },
  { id: 'garage', en: 'Garage', ko: '차고', color: 0x3dff8a, css: '#3dff8a', floor: 0x3a3d46, wall: 0x56606f, frac: -3 },
  { id: 'home', en: 'Your House', ko: '우리 집', color: 0x6bd1ff, css: '#6bd1ff', floor: 0xb08a5a, wall: 0xe9dcc6, frac: -3 },
  { id: 'motel', en: '24h Motel', ko: '24시 모텔', color: 0x7dff6a, css: '#7dff6a', floor: 0xcdb99a, wall: 0xd9c9a8, frac: -2 },
  { id: 'warehouse', en: 'Harbor Warehouse', ko: '항구 창고', color: 0xff9a3d, css: '#ff9a3d', floor: 0x55535a, wall: 0x6b5a48, frac: -4 },
  { id: 'cityhall', en: 'City Hall Lobby', ko: '시청 로비', color: 0xffd23a, css: '#ffd23a', floor: 0xcfc6b0, wall: 0x7a6a8a, frac: -5 },
  { id: 'hospital', en: 'Sunset Clinic', ko: '선셋 병원', color: 0xff5a5a, css: '#ff5a5a', floor: 0xe8eef2, wall: 0xcfe3ee, frac: 0.12 },
  { id: 'police', en: 'Police Station', ko: '경찰서', color: 0x4d7cff, css: '#4d7cff', floor: 0x6b7280, wall: 0x3b4a78, frac: 0.34 },
  { id: 'firehouse', en: 'Fire Station', ko: '소방서', color: 0xff7a3d, css: '#ff7a3d', floor: 0x8a8f99, wall: 0xb53a30, frac: 0.6 },
  { id: 'cafe', en: 'Corner Cafe', ko: '코너 카페', color: 0xc98f5a, css: '#c98f5a', floor: 0xe3cfae, wall: 0x8b5e3c, frac: 0.78 },
  // the downtown shopping street (frac -6: the door goes on a downtown shop front near the plaza)
  { id: 'mart', en: 'Lucky Mart', ko: '럭키 마트', color: 0x4dd36e, css: '#4dd36e', floor: 0xe8ecef, wall: 0x7fbf8f, frac: -6 },
  { id: 'books', en: 'Page Turner Books', ko: '페이지 서점', color: 0xd9a066, css: '#d9a066', floor: 0xb08a5a, wall: 0x8b6a4a, frac: -6 },
  { id: 'pizza', en: "Tony's Pizza", ko: '토니 피자', color: 0xff6b4a, css: '#ff6b4a', floor: 0xe3d3b8, wall: 0xc9503a, frac: -6 },
  { id: 'barber', en: 'Sharp Cuts Barber', ko: '샤프 이발소', color: 0x5aa9ff, css: '#5aa9ff', floor: 0xdfe6ee, wall: 0x4b6a99, frac: -6 },
  { id: 'flowers', en: 'Petal Flowers', ko: '꽃잎 꽃집', color: 0xff7fb0, css: '#ff7fb0', floor: 0xe9f2e0, wall: 0xf3c6d6, frac: -6 },
  { id: 'cinema', en: 'Starlight Cinema', ko: '스타라이트 영화관', color: 0xb084ff, css: '#b084ff', floor: 0x2a2038, wall: 0x3d2c5c, frac: -6 },
  { id: 'gym', en: 'Iron Gym', ko: '아이언 헬스장', color: 0xff9a3d, css: '#ff9a3d', floor: 0x3a3d46, wall: 0x59616f, frac: -6 },
  { id: 'karaoke', en: 'Sing-Along Karaoke', ko: '노래방', color: 0x35e0ff, css: '#35e0ff', floor: 0x1f1b33, wall: 0x45306e, frac: -6 },
  // Pinewood Heights, the valley behind the tunnel (frac -7: the doors go on the real shop fronts of its main street)
  { id: 'post', en: 'Pinewood Post Office', ko: '솔숲 우체국', color: 0xe8c04a, css: '#e8c04a', floor: 0xd9d2c0, wall: 0x4b6b9a, frac: -7 },
  { id: 'tea', en: 'Pine Tea House', ko: '솔향 찻집', color: 0x7fc46a, css: '#7fc46a', floor: 0xcdb08a, wall: 0x5f7f4a, frac: -7 },
  { id: 'noodles', en: 'Pine Needle Noodles', ko: '솔잎 국수집', color: 0xff8a4d, css: '#ff8a4d', floor: 0xe3d3b8, wall: 0xa8523a, frac: -7 },
  { id: 'hardware', en: 'Heights Hardware', ko: '하이츠 철물점', color: 0xff6a3d, css: '#ff6a3d', floor: 0x5a5d66, wall: 0x7a6a4a, frac: -7 },
  { id: 'farmstand', en: "Han's Farm Stand", ko: '한 씨 농장 직판장', color: 0xe85a4f, css: '#e85a4f', floor: 0xcdb98a, wall: 0x8b6a3a, frac: -7 },
  // Willow Creek, the hamlet in the country (frac -8: the doors go on the hamlet street)
  { id: 'general', en: 'Willow General Store', ko: '버들 잡화점', color: 0xc9503a, css: '#c9503a', floor: 0xcdb98a, wall: 0x9a5a3a, frac: -8 },
  { id: 'diner', en: 'Willow Diner', ko: '버들 식당', color: 0x2f7fd1, css: '#2f7fd1', floor: 0xe3d3b8, wall: 0x3a6a9a, frac: -8 },
  { id: 'bait', en: 'Bait & Tackle', ko: '낚시 가게', color: 0x3a8f8f, css: '#3a8f8f', floor: 0xb8a888, wall: 0x3a6a6a, frac: -8 },
  { id: 'bakery', en: 'Creek Bakery', ko: '개울 빵집', color: 0xd6567a, css: '#d6567a', floor: 0xf2e3d0, wall: 0xd6a08a, frac: -8 },
  { id: 'feed', en: 'Feed & Seed', ko: '농자재 가게', color: 0x2fb87a, css: '#2fb87a', floor: 0xcdb98a, wall: 0x6a7a3a, frac: -8 },
  { id: 'lodge', en: 'Frostpeak Lodge', ko: '서리봉 산장', color: 0xd62d3a, css: '#d62d3a', floor: 0x8b6a4a, wall: 0x7a4a2e, frac: -8 },
  // the newer regions (frac -9: the doors go on each region's own shop front)
  { id: 'oasis', en: 'Dusty Oasis Store', ko: '더스티 오아시스 가게', color: 0x2f9ad1, css: '#2f9ad1', floor: 0xd9c08a, wall: 0xb5603a, frac: -9 },
  { id: 'aircafe', en: 'Skyline Cafe', ko: '스카이라인 카페', color: 0x4b6a99, css: '#4b6a99', floor: 0xe9e4d6, wall: 0x7a8fb0, frac: -9 },
  { id: 'reefshop', en: 'Reef Shack', ko: '산호 오두막', color: 0x1fb8a8, css: '#1fb8a8', floor: 0xedd9a3, wall: 0x2a8f9a, frac: -9 },
  // (appended last on purpose: saved shop flags are keyed by the position in this list)
  { id: 'casino', en: 'Golden Ace Casino', ko: '골든 에이스 카지노', color: 0xff3d6e, css: '#ff3d6e', floor: 0x2b1020, wall: 0x5a1a3a, frac: 0.93 },
];

/** What can be examined in the story rooms (offsets from the room centre). */
const INSPECTS: Partial<Record<ShopKind, { id: string; dx: number; dz: number; en: string; ko: string }[]>> = {
  motel: [{ id: 'petition', dx: -4.2, dz: -3.6, en: 'the petition on the desk', ko: '책상 위의 청원서' }],
  warehouse: [
    { id: 'crate0', dx: -4.5, dz: -1.5, en: 'crate 1', ko: '상자 1' },
    { id: 'crate1', dx: 0, dz: 1.8, en: 'crate 2', ko: '상자 2' },
    { id: 'crate2', dx: 4.5, dz: -1.5, en: 'crate 3', ko: '상자 3' },
    { id: 'desk', dx: 5.4, dz: -3.9, en: 'the foreman\'s desk', ko: '감독관의 책상' },
  ],
  cityhall: [
    { id: 'desk', dx: 4.6, dz: -0.4, en: "the mayor's desk", ko: '시장의 책상' },
    { id: 'cabinet', dx: -4.8, dz: -0.4, en: 'the filing cabinet', ko: '서류 캐비닛' },
  ],
};

/** When the street shops are open (the clock's hour): [opens, closes]; closes before it opens means it stays open past midnight. */
const HOURS: Partial<Record<ShopKind, [number, number]>> = { books: [9, 20], pizza: [11, 24], barber: [9, 19], flowers: [9, 19], cinema: [12, 26], gym: [6, 23], karaoke: [18, 28], post: [8, 18], tea: [9, 21], noodles: [10, 22], hardware: [8, 19], farmstand: [7, 18], oasis: [6, 22], aircafe: [5, 23], reefshop: [8, 21], general: [7, 20], diner: [6, 21], bait: [5, 19], bakery: [6, 16], feed: [7, 17], lodge: [7, 23], casino: [18, 30] };

export class Interiors {
  readonly group = new THREE.Group();
  readonly rooms: Room[] = [];
  /** Story rooms whose door is open right now (set by the story). */
  readonly open = new Set<ShopKind>();

  /** The one light of every room: each PointLight in a scene is paid for by every lit pixel, so there is a single one, parked dark until somebody walks into a room (the light count never changes, so nothing is recompiled). */
  readonly roomLight = new THREE.PointLight(0xffe2b8, 0, 22);

  constructor(world: World, scene: THREE.Scene) {
    scene.add(this.group);
    this.group.add(this.roomLight);
    const mat = worldMaterial();
    const frontWallMat0 = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });
    const frontWallMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, transparent: true, opacity: 0.2, depthWrite: false });
    DEFS.forEach((d, k) => {
      const ox = 3000 + k * 80, oz = 3000;
      const b = new MeshBuilder();
      const W = 14, D = 10, H = 3.6, T = 0.6;
      b.box(W + 4, 0.2, D + 4, ox, -0.1, oz, d.floor);
      // walls (open top so the camera can look in)
      b.box(W + T * 2, H, T, ox, H / 2, oz - D / 2 - T / 2, d.wall);
      b.box(T, H, D, ox - W / 2 - T / 2, H / 2, oz, d.wall);
      b.box(T, H, D, ox + W / 2 + T / 2, H / 2, oz, d.wall);
      // counter and a colourful sign above it
      const st = styleOf(d.id);
      b.box(6, 1.1, 1.1, ox, 0.55, oz - 3.4, st.counter ?? 0x8b5a2b);
      b.box(6.2, 0.12, 1.3, ox, 1.16, oz - 3.4, 0xe9d8b4);
      b.box(5, 0.9, 0.12, ox, 3.0, oz - D / 2 + 0.1, d.color);
      // shelves along the side walls with coloured goods (not in the halls: the cinema, the gym and the karaoke bar)
      const hall = d.id === 'cinema' || d.id === 'gym' || d.id === 'karaoke' || d.id === 'tea';
      if (!hall) for (const sx of [-1, 1]) {
        b.box(0.6, 2.0, 7, ox + sx * (W / 2 - 0.5), 1.0, oz + 0.2, st.wood ?? 0x6b4a2e);
        for (let sh = 0; sh < 3; sh++) b.box(0.62, 0.05, 7.05, ox + sx * (W / 2 - 0.5), 0.5 + sh * 0.6, oz + 0.2, 0x3b2a1c);
        const gd = st.goods ?? [d.color, 0xffffff, 0xffd23a];
        for (let i = 0; i < 7; i++) { b.box(0.4, 0.3 + (i % 3) * 0.1, 0.5 + (i % 2) * 0.15, ox + sx * (W / 2 - 0.6), 0.7 + (i % 3) * 0.6, oz - 2.8 + i, gd[i % gd.length]); }
      }
      // a rug at the door and a themed machine
      b.box(3, 0.04, 1.6, ox, 0.03, oz + D / 2 - 1.2, 0x884444);
      const ownable = d.id === 'donut' || d.id === 'motel' || d.id === 'arcade' || d.id === 'bank' || STREET_KINDS.includes(d.id as StreetKind);
      if (ownable) { b.box(1.9, 0.95, 0.9, ox + 4.6, 0.48, oz - 3.8, 0x3b3f55); b.box(0.7, 0.08, 0.5, ox + 4.6, 1.0, oz - 3.8, 0xffd23a); }
      if (d.id === 'casino') {
        b.cylinder(1.5, 1.5, 0.9, 20, ox - 3.2, 0.45, oz + 1.2, 0x0f6b3a); b.cylinder(1.6, 1.6, 0.08, 20, ox - 3.2, 0.92, oz + 1.2, 0x7a1f2b);                         // a roulette table
        for (let i = 0; i < 4; i++) b.box(0.9, 1.9, 0.8, ox + 0.5 + i * 1.4, 0.95, oz + 3.2, [0xffd23a, 0xff3d6e, 0x35e0ff, 0x7dff6a][i]);                               // slot machines
        b.box(1.6, 1.8, 1.2, ox - 5.0, 0.9, oz - 4.3, 0x3a3d46); b.box(0.9, 0.9, 0.06, ox - 5.0, 1.0, oz - 3.66, 0xffd23a);                                              // the safe in the back
      }
      if (d.id === 'arcade') for (let i = 0; i < 4; i++) b.box(1.0, 2.0, 0.9, ox - 4.5 + i * 3, 1.0, oz + 2.8, [0xff4d6d, 0x35e0ff, 0xffd23a, 0x7dff6a][i]);
      // little extras that make each shop feel lived in (nothing here blocks the way)
      if (d.id === 'donut') {
        for (let i = 0; i < 5; i++) { b.cylinder(0.28, 0.28, 0.08, 10, ox - 2.4 + i * 1.2, 0.72, oz - 1.9, 0xd62d6a); b.cylinder(0.06, 0.06, 0.7, 6, ox - 2.4 + i * 1.2, 0.36, oz - 1.9, 0x8d95a3); }   // stools
        for (let i = 0; i < 6; i++) b.cylinder(0.2, 0.2, 0.08, 10, ox - 1.5 + i * 0.6, 1.26, oz - 3.4, [0xff8fb8, 0xffd23a, 0x8b5a2b, 0xffffff][i % 4]);   // donuts on the counter
        b.box(1.4, 0.5, 0.8, ox - 5.5, 0.25, oz + 3.5, 0xf7c6d9); b.box(1.4, 0.9, 0.2, ox - 5.5, 0.95, oz + 3.1, 0xffffff);                                   // a pink booth
      }
      if (d.id === 'gun') {
        for (let i = 0; i < 5; i++) { b.box(0.7, 0.06, 0.08, ox - 3.6 + i * 1.8, 2.0, oz - D / 2 + 0.3, 0x2a2d35); b.box(0.1, 0.1, 0.5, ox - 3.6 + i * 1.8, 2.12, oz - D / 2 + 0.3, 0x23252b); }  // rifles on the wall
        b.box(1.4, 1.0, 0.7, ox + 4.2, 0.5, oz + 3.2, 0x3b4252); b.box(1.5, 0.08, 0.8, ox + 4.2, 1.04, oz + 3.2, 0x8d95a3);                                   // a glass case
      }
      if (d.id === 'clothes') {
        for (let i = 0; i < 3; i++) { const mx = ox - 3 + i * 3; b.box(0.34, 0.7, 0.2, mx, 1.1, oz - 0.2, [0xd93636, 0x2fb87a, 0xf2a73b][i]); b.box(0.2, 0.22, 0.2, mx, 1.62, oz - 0.2, 0xe9d8c4); b.box(0.06, 0.8, 0.06, mx, 0.4, oz - 0.2, 0x6d7280); b.box(0.5, 0.05, 0.4, mx, 0.03, oz - 0.2, 0x6d7280); }   // mannequins
        b.box(1.0, 2.0, 0.08, ox + 5.5, 1.0, oz - 3.0, 0x9fd6ff);                                                                                              // a mirror
      }
      if (d.id === 'bank') {
        for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) b.cylinder(0.05, 0.05, 1.0, 6, ox + sx * 1.6, 0.5, oz + 0.6 + i * 1.3, 0xd8c36a);                // queue posts
        b.box(0.03, 0.03, 2.6, ox - 1.6, 0.95, oz + 1.9, 0xd62d3a); b.box(0.03, 0.03, 2.6, ox + 1.6, 0.95, oz + 1.9, 0xd62d3a);                               // ropes
        b.cylinder(0.35, 0.3, 0.5, 8, ox + 5.8, 0.25, oz + 3.8, 0x8a5a33); b.add(new THREE.IcosahedronGeometry(0.5, 0), 0x3f9a4f, new THREE.Matrix4().makeTranslation(ox + 5.8, 0.9, oz + 3.8)); // a pot plant
      }
      if (d.id === 'home') {
        b.box(2.2, 0.5, 3.0, ox + 4.6, 0.25, oz - 3.0, 0xf4f4f4); b.box(2.2, 0.9, 0.2, ox + 4.6, 0.6, oz - 4.4, 0x8b5a2b); b.box(1.0, 0.18, 0.6, ox + 4.6, 0.6, oz - 3.9, 0xffffff);   // bed
        b.box(3.0, 0.5, 1.1, ox - 3.0, 0.3, oz + 3.6, 0x3b82f6); b.box(3.0, 0.7, 0.3, ox - 3.0, 0.65, oz + 4.1, 0x2c64c0);                           // sofa
        b.box(1.8, 0.9, 0.5, ox - 3.0, 0.45, oz + 1.2, 0x6b4a2e); b.box(1.4, 0.8, 0.1, ox - 3.0, 1.6, oz + 1.0, 0x15151a);                         // TV stand and screen
        b.box(3.4, 0.03, 2.4, ox, 0.03, oz + 0.6, 0xd9534f);                                                                                         // rug
        b.box(0.9, 1.8, 0.5, ox + 5.6, 0.9, oz + 3.6, 0x8b5a2b);                                                                                     // wardrobe
      }
      if (d.id === 'garage') {
        // two car lifts, a tool bench, tyre stacks, oil drums, hazard stripes by the door
        for (const sx of [-1, 1]) { b.box(0.3, 2.4, 0.3, ox + sx * 3.2, 1.2, oz + 1.6, 0xffd23a); b.box(0.3, 2.4, 0.3, ox + sx * 3.2, 1.2, oz + 3.6, 0xffd23a); b.box(0.4, 0.2, 2.5, ox + sx * 3.2, 0.5, oz + 2.6, 0x6d7280); }
        b.box(2.6, 0.9, 0.7, ox - 5.4, 0.45, oz - 4.3, 0x8a5a33); b.box(2.6, 0.1, 0.8, ox - 5.4, 0.95, oz - 4.3, 0xcfc8b8);
        for (let i = 0; i < 4; i++) b.cylinder(0.45, 0.45, 0.28, 10, ox + 5.5, 0.15 + i * 0.3, oz + 3.8, 0x1a1a1f);
        for (let i = 0; i < 3; i++) b.cylinder(0.35, 0.35, 0.9, 8, ox + 5.5 - i * 0.8, 0.45, oz - 4.4, [0x2f6bd6, 0xd62d3a, 0x2fb87a][i]);
        for (let k = 0; k < 8; k++) b.box(0.9, 0.03, 0.4, ox - 3.6 + k * 1.0, 0.03, oz + D / 2 - 0.5, k % 2 ? 0xffd23a : 0x222222);
      }
      if (d.id === 'bank') {
        b.cylinder(1.5, 1.5, 0.4, 20, ox - 4.6, 1.6, oz - D / 2 + 0.25, 0x8d95a3, Math.PI / 2, 0, 0);
        b.cylinder(1.15, 1.15, 0.45, 20, ox - 4.6, 1.6, oz - D / 2 + 0.27, 0x6b7280, Math.PI / 2, 0, 0);
        b.box(1.7, 0.14, 0.5, ox - 4.6, 1.6, oz - D / 2 + 0.35, 0xd8c36a); b.box(0.14, 1.7, 0.5, ox - 4.6, 1.6, oz - D / 2 + 0.35, 0xd8c36a);
        b.cylinder(0.28, 0.28, 0.55, 12, ox - 4.6, 1.6, oz - D / 2 + 0.4, 0xffd23a, Math.PI / 2, 0, 0);
      }
      if (d.id === 'bank') for (let i = 0; i < 3; i++) b.box(1.4, 1.1, 1.4, ox - 4.5 + i * 2, 0.55, oz + 2.8, 0xb7bcc7);
      if (d.id === 'motel') b.box(2.2, 0.7, 3.4, ox + 4.5, 0.35, oz + 2, 0xf4f4f4);
      if (d.id === 'motel') b.box(2.0, 0.8, 0.9, ox - 4.2, 0.4, oz - 3.8, 0x8b5a2b);                                                              // a small desk with the petition
      if (d.id === 'warehouse') {
        for (const [cx, cz, s] of [[-4.5, -1.5, 1.6], [0, 1.8, 1.6], [4.5, -1.5, 1.6]] as [number, number, number][]) { b.box(s, s, s, ox + cx, s / 2, oz + cz, 0x8a6a3a); b.box(s + 0.1, 0.1, s + 0.1, ox + cx, s, oz + cz, 0x5a4326); } // the three crates
        for (let i = 0; i < 4; i++) b.box(1.1, 1.1, 1.1, ox - 5.8 + (i % 2) * 1.2, 0.55 + Math.floor(i / 2) * 1.1, oz + 3.6, 0x7a5a2e);                    // stacked crates
        b.box(2.2, 0.9, 1.1, ox + 5.4, 0.45, oz - 3.9, 0x6b6b72); b.box(0.5, 0.05, 0.4, ox + 5.2, 0.93, oz - 3.9, 0xf4f4f4);                              // foreman's desk
        for (let k = 0; k < 6; k++) b.box(0.9, 0.03, 0.4, ox - 3 + k * 1.2, 0.03, oz + D / 2 - 0.5, k % 2 ? 0xffd23a : 0x222222);
      }
      if (d.id === 'cityhall') {
        b.box(4.0, 0.03, 8, ox, 0.03, oz + 0.4, 0x9c2a3a);                                                                                              // red carpet
        b.box(2.4, 0.95, 1.2, ox + 4.6, 0.48, oz - 0.4, 0x5a3a22); b.box(0.5, 0.05, 0.4, ox + 4.4, 1.0, oz - 0.4, 0xf4f4f4);                              // the mayor's desk
        b.box(0.9, 1.7, 0.6, ox - 4.8, 0.85, oz - 0.4, 0x6b7280);                                                                                        // filing cabinet
        for (const sx of [-1, 1]) b.cylinder(0.06, 0.06, 2.6, 6, ox + sx * 2.4, 1.3, oz - D / 2 + 0.9, 0xd8c36a);                                       // flag poles
        b.box(1.0, 0.7, 0.04, ox - 2.4, 2.5, oz - D / 2 + 0.9, 0x2a4a8a); b.box(1.0, 0.7, 0.04, ox + 2.4, 2.5, oz - D / 2 + 0.9, 0xd62d3a);
      }
      if (d.id === 'hospital') {
        for (let i = 0; i < 3; i++) { b.box(1.0, 0.5, 2.2, ox - 4.8 + i * 2.2, 0.45, oz + 2.6, 0xf4f4f4); b.box(0.9, 0.1, 1.2, ox - 4.8 + i * 2.2, 0.78, oz + 2.9, 0x6bb6e8); b.box(0.9, 0.3, 0.1, ox - 4.8 + i * 2.2, 0.8, oz + 1.55, 0xdde6ee); }
        b.box(0.5, 1.4, 0.12, ox + 4.8, 2.3, oz - D / 2 + 0.2, 0xff4d4d); b.box(1.4, 0.5, 0.12, ox + 4.8, 2.3, oz - D / 2 + 0.2, 0xff4d4d);   // the red cross
        b.box(0.5, 1.2, 0.5, ox + 5.8, 0.6, oz + 3.2, 0xdfe7ec);                                                                              // a medicine cabinet
      }
      if (d.id === 'police') {
        for (let i = 0; i < 2; i++) { b.box(2.4, 2.0, 0.1, ox - 5.0 + i * 2.6, 1.0, oz + 3.8, 0x2b2f3a); for (let k = 0; k < 7; k++) b.box(0.05, 2.0, 0.05, ox - 6.1 + i * 2.6 + k * 0.37, 1.0, oz + 3.75, 0x9aa3b2); }   // two cells
        b.box(2.2, 0.8, 1.0, ox + 4.4, 0.4, oz + 1.6, 0x4a3b2e); b.box(1.2, 1.4, 0.06, ox + 4.4, 1.9, oz - D / 2 + 0.2, 0xf2f2f2);          // a desk and the wanted board
        b.box(0.4, 0.5, 0.04, ox + 4.0, 1.9, oz - D / 2 + 0.24, 0xd62d3a); b.box(0.4, 0.5, 0.04, ox + 4.8, 1.9, oz - D / 2 + 0.24, 0x2a4a8a);
      }
      if (d.id === 'firehouse') {
        for (let i = 0; i < 4; i++) b.box(0.8, 2.0, 0.6, ox - 5.2 + i * 1.0, 1.0, oz + 3.9, 0xd62d3a);                                          // lockers
        b.cylinder(0.7, 0.7, 0.5, 14, ox + 4.8, 1.0, oz + 3.6, 0xd62d3a, Math.PI / 2, 0, 0); b.box(0.12, 1.6, 0.12, ox + 4.8, 0.8, oz + 3.6, 0x555b66);   // a hose reel
        b.cylinder(0.08, 0.08, 3.4, 8, ox + 2.8, 1.7, oz + 4.4, 0xc8ccd6);                                                                         // the sliding pole
      }
      if (d.id === 'cafe') {
        for (let i = 0; i < 3; i++) { const tx = ox - 4.8 + i * 3.2; b.cylinder(0.6, 0.6, 0.06, 14, tx, 0.78, oz + 2.6, 0xf2e2c4); b.cylinder(0.07, 0.07, 0.75, 8, tx, 0.4, oz + 2.6, 0x3b2a1c); for (const sx of [-1, 1]) b.box(0.4, 0.45, 0.4, tx + sx * 0.95, 0.23, oz + 2.6, 0xb5453a); }
        b.box(2.0, 0.5, 0.6, ox + 4.6, 1.4, oz - D / 2 + 0.35, 0x3b2a1c); for (let i = 0; i < 4; i++) b.cylinder(0.12, 0.12, 0.2, 8, ox + 4.0 + i * 0.4, 1.74, oz - D / 2 + 0.35, 0xf4f4f4);   // a shelf of cups
      }
      if (d.id === 'clothes') for (let i = 0; i < 4; i++) b.box(0.7, 1.8, 0.5, ox - 4.5 + i * 3, 0.9, oz + 2.8, [0xd93636, 0x3b82f6, 0x2fb87a, 0xf2a73b][i]);
      this.streetDecor(b, d.id, d.color, ox, oz, W, D);
      shopDetail(b, d.id, ox, oz, W, D, H);
      shopExtras(b, d.id, ox, oz, W, D, H);
      for (const m of shopSurfaces(d.id, ox, oz, W, D, H, d.floor, d.wall)) this.group.add(m);
      const mesh = new THREE.Mesh(b.build(), mat);
      this.group.add(mesh);
      // the front wall (the one between the camera and the room) is a see-through pane, so the camera never loses the player behind it
      // weather and closing-time dressing, shown only when it applies: a wet mat and an umbrella stand, a mop bucket with a wet-floor sign
      const wb = new MeshBuilder();
      wb.box(2.2, 0.03, 1.1, ox, 0.06, oz + D / 2 - 1.2, 0x2a3a52);
      wb.cylinder(0.26, 0.26, 0.7, 10, ox + 2.6, 0.35, oz + D / 2 - 0.9, 0x555b66);
      [0xd62d3a, 0x2a4a9a, 0xffd23a].forEach((uc, ui) => { wb.cylinder(0.025, 0.025, 1.0, 5, ox + 2.5 + ui * 0.1, 1.0, oz + D / 2 - 0.9 + (ui - 1) * 0.06, uc); wb.cylinder(0.05, 0.03, 0.2, 6, ox + 2.5 + ui * 0.1, 1.55, oz + D / 2 - 0.9 + (ui - 1) * 0.06, uc); });
      const rainMesh = new THREE.Mesh(wb.build(), frontWallMat0); rainMesh.visible = false; this.group.add(rainMesh);
      const mb = new MeshBuilder();
      mb.cylinder(0.28, 0.22, 0.45, 10, ox - 2.6, 0.23, oz + D / 2 - 1.4, 0xf2c400); mb.cylinder(0.03, 0.03, 1.6, 6, ox - 2.4, 0.9, oz + D / 2 - 1.5, 0x8b6a3a); mb.box(0.5, 0.12, 0.25, ox - 2.1, 0.08, oz + D / 2 - 1.7, 0xd8d0b8);
      mb.add(new THREE.ConeGeometry(0.35, 0.75, 4), 0xffd23a, new THREE.Matrix4().makeTranslation(ox - 1.4, 0.4, oz + D / 2 - 1.6));
      const mopMesh = new THREE.Mesh(mb.build(), frontWallMat0); mopMesh.visible = false; this.group.add(mopMesh);
      this.decor.set(d.id, { rain: rainMesh, mop: mopMesh });
      // the window shows the weather and the hour: the sky, drops running down the glass in rain, stars at night
      const ws = windowSpot(d.id, ox, oz, D);
      if (ws) {
        const mk = (m: THREE.Material, z: number): THREE.Mesh => { const q = new THREE.Mesh(Interiors.windowPane, m); q.position.set(ws.x, ws.y, ws.z + z); this.group.add(q); return q; };
        mk(this.viewMat, 0); const drops = mk(this.dropMat, 0.01), stars = mk(this.starMat, 0.005); drops.visible = false; stars.visible = false;
        this.windows.set(d.id, { drops, stars });
      }
      const fb = new MeshBuilder(); fb.box(W + T * 2, H, T, ox, H / 2, oz + D / 2 + T / 2, d.wall);
      const front = new THREE.Mesh(fb.build(), frontWallMat); front.renderOrder = 5; this.group.add(front);
      const light = this.roomLight;
      // wall colliders (in the shared list so ordinary movement code collides with them)
      const wall = (minX: number, maxX: number, minZ: number, maxZ: number): BoxCollider => { const c = { minX, maxX, minZ, maxZ }; world.boxes.push(c); return c; };
      wall(ox - W / 2 - T, ox + W / 2 + T, oz - D / 2 - T, oz - D / 2);
      wall(ox - W / 2 - T, ox + W / 2 + T, oz + D / 2, oz + D / 2 + T);
      wall(ox - W / 2 - T, ox - W / 2, oz - D / 2, oz + D / 2);
      wall(ox + W / 2, ox + W / 2 + T, oz - D / 2, oz + D / 2);
      wall(ox - 3, ox + 3, oz - 3.95, oz - 2.85); // counter
      for (const [sx, sz, sw, sd] of SOLIDS[d.id] ?? []) wall(ox + sx - sw / 2, ox + sx + sw / 2, oz + sz - sd / 2, oz + sz + sd / 2);   // the big furniture
      if (ownable) wall(ox + 3.6, ox + 5.6, oz - 4.25, oz - 3.35); // desk
      if (STREET_KINDS.includes(d.id as StreetKind) || VALLEY_KINDS.includes(d.id as ValleyKind) || COUNTRY_KINDS.includes(d.id as CountryKind) || REGION_KINDS.includes(d.id as RegionShopKind)) wall(ox + 3.0, ox + 3.65, oz - 3.7, oz - 3.1); // the clerk
      const beacon = new Beacon(d.color, 3.2);
      this.group.add(beacon.group);
      this.rooms.push({
        id: d.id, en: d.en, ko: d.ko, color: d.color, css: d.css, door: { x: 0, z: 0, h: 0 },
        vault: d.id === 'bank' ? { x: ox - 4.6, z: oz - D / 2 + 1.6 } : undefined,
        ox, oz, counter: { x: ox, z: oz - 3.4 }, exit: { x: ox, z: oz + D / 2 - 0.9 }, desk: ownable ? { x: ox + 4.6, z: oz - 2.6 } : undefined, light, beacon,
        story: d.frac === -4 || d.frac === -5,
        street: d.frac === -6 || undefined, valley: d.frac === -7 || undefined, country: d.frac === -8 || d.frac === -9 || undefined, hours: HOURS[d.id],
        inspects: INSPECTS[d.id]?.map((q) => ({ id: q.id, x: ox + q.dx, z: oz + q.dz, en: q.en, ko: q.ko })),
      });
    });
    this.placeDoors(world);
    this.buildDonutShop(world);
    this.placeStreet(world);
    this.placeValley(world);
    this.placeCountry(world);
    this.placeRegionShops(world);
  }

  /** What makes each street shop look like itself (nothing here blocks the way). */
  private streetDecor(b: MeshBuilder, id: ShopKind, color: number, ox: number, oz: number, W: number, D: number): void {
    const pal = [0xd93636, 0x3b82f6, 0x2fb87a, 0xf2a73b, 0x8a5cd6, 0xf4a7b9];
    // the shop's clerk stands at the end of the counter in an apron of the shop's colour
    const hasClerk = (STREET_KINDS as string[]).includes(id) || (VALLEY_KINDS as string[]).includes(id) || (COUNTRY_KINDS as string[]).includes(id) || (REGION_KINDS as string[]).includes(id) || ['donut', 'gun', 'clothes', 'arcade', 'cafe'].includes(id);
    const skin = [0xf1c7a0, 0xd9a273, 0xa8744a, 0x7a4d2e][(ox / 80 | 0) % 4];
    void hasClerk; void skin;   // (the clerk is a figure of its own now: shopstaff.ts)
    switch (id) {
      case 'mart':
        for (let i = 0; i < 3; i++) { b.box(1.8, 1.2, 0.9, ox - 3 + i * 3, 0.6, oz + 0.6, 0xdfe9f2); b.box(1.7, 0.08, 0.8, ox - 3 + i * 3, 1.24, oz + 0.6, 0x6bb6e8); }   // freezers
        for (const sx of [-1, 1]) { b.box(3.2, 1.5, 0.5, ox + sx * 2.6, 0.75, oz + 2.2, 0xcfd6dd); for (let k = 0; k < 6; k++) b.box(0.4, 0.4, 0.4, ox + sx * 2.6 - 1.25 + k * 0.5, 1.7, oz + 2.2, pal[k % pal.length]); }   // an aisle
        b.box(1.0, 0.1, 0.7, ox - 2.2, 1.22, oz - 3.4, 0xffd23a); b.box(0.5, 0.5, 0.4, ox + 2.2, 1.45, oz - 3.4, 0x3b3f55);   // a scanner and a till
        break;
      case 'books':
        for (const sx of [-1, 1]) {
          b.box(5.0, 2.2, 0.5, ox + sx * 2.8, 1.1, oz + 0.6, 0x6b4a2e);
          for (let i = 0; i < 9; i++) b.box(0.36, 0.55 + (i % 3) * 0.2, 0.34, ox + sx * 2.8 - 2.0 + i * 0.5, 0.9 + (i % 2) * 0.9, oz + 0.9, pal[(i + (sx > 0 ? 2 : 0)) % pal.length]);
        }
        b.box(1.1, 0.5, 1.1, ox + 5.2, 0.3, oz + 2.6, 0x9b3d3d); b.box(1.1, 0.9, 0.2, ox + 5.2, 0.8, oz + 3.1, 0x9b3d3d); b.box(0.5, 1.4, 0.5, ox + 5.9, 0.7, oz + 2.0, 0x8b5a2b);   // a reading chair and a lamp stand
        break;
      case 'pizza':
        b.box(2.2, 1.9, 1.3, ox - 4.6, 0.95, oz - 4.2, 0xa8523a); b.box(1.1, 0.7, 0.1, ox - 4.6, 0.7, oz - 3.52, 0x1a1210); b.box(2.4, 0.15, 1.5, ox - 4.6, 1.95, oz - 4.2, 0x6b3a2a);   // the oven
        for (let i = 0; i < 3; i++) { const tx = ox - 4.6 + i * 3.4; b.cylinder(0.6, 0.6, 0.06, 14, tx, 0.78, oz + 1.8, 0xf2e2c4); b.cylinder(0.07, 0.07, 0.75, 8, tx, 0.4, oz + 1.8, 0x3b2a1c); for (const sx of [-1, 1]) b.cylinder(0.22, 0.22, 0.4, 8, tx + sx * 0.95, 0.2, oz + 1.8, 0xc9503a); }
        for (let k = 0; k < 4; k++) b.box(0.9, 0.1, 0.9, ox + 2.0, 1.27 + k * 0.1, oz - 3.4, k % 2 ? 0xffffff : 0xe8c07a);   // boxes of pizza on the counter
        break;
      case 'barber':
        for (let k = 0; k < 2; k++) {
          const cx = ox - 3.4 + k * 6.8;
          b.box(1.0, 0.5, 1.0, cx, 0.55, oz + 0.8, 0x2a2d35); b.box(1.0, 1.1, 0.22, cx, 1.25, oz + 0.32, 0x2a2d35); b.box(0.8, 0.12, 0.5, cx, 0.3, oz + 1.5, 0x9aa3b0); b.cylinder(0.12, 0.2, 0.3, 8, cx, 0.15, oz + 0.8, 0x9aa3b0);   // a chair
          b.box(2.0, 1.5, 0.06, cx, 1.9, oz - D / 2 + 0.2, 0x9fd6ff);                                                                                                  // a mirror
        }
        b.cylinder(0.14, 0.14, 1.3, 10, ox + 5.8, 1.0, oz - 4.2, 0xffffff); for (let k = 0; k < 3; k++) b.cylinder(0.15, 0.15, 0.16, 10, ox + 5.8, 0.6 + k * 0.4, oz - 4.2, 0xd62d3a);   // the pole
        break;
      case 'flowers':
        for (let i = 0; i < 6; i++) {
          const bx = ox - 5.0 + i * 2.0;
          b.cylinder(0.32, 0.26, 0.5, 10, bx, 0.25, oz + 0.9, 0xc7d3dd);
          for (let k = 0; k < 3; k++) b.add(new THREE.IcosahedronGeometry(0.2, 0), pal[(i + k) % pal.length], new THREE.Matrix4().makeTranslation(bx + (k - 1) * 0.2, 0.7 + (k % 2) * 0.12, oz + 0.9));
        }
        b.cylinder(0.9, 0.9, 0.06, 16, ox, 0.9, oz + 2.4, 0xf2e2c4); b.cylinder(0.08, 0.08, 0.9, 8, ox, 0.45, oz + 2.4, 0x6b4a2e);   // a round table
        for (let k = 0; k < 4; k++) b.add(new THREE.IcosahedronGeometry(0.18, 0), pal[k], new THREE.Matrix4().makeTranslation(ox - 0.4 + k * 0.28, 1.1, oz + 2.4));
        break;
      case 'cinema':
        b.box(10.6, 4.6, 0.1, ox, 2.6, oz - D / 2 + 0.12, 0x15101f); b.box(10.0, 4.0, 0.12, ox, 2.6, oz - D / 2 + 0.2, 0xf3f1fa);   // the screen and its frame
        for (let r = 0; r < 3; r++) for (let i = 0; i < 6; i++) { const sx = ox - 3.5 + i * 1.4, sz = oz - 1.2 + r * 1.5; b.box(0.9, 0.5, 0.8, sx, 0.35, sz, 0x8b1d2c); b.box(0.9, 0.8, 0.16, sx, 0.8, sz - 0.4, 0x8b1d2c); }
        b.box(1.3, 1.9, 0.9, ox + 5.6, 0.95, oz - 3.7, 0xd62d3a); b.box(1.1, 0.8, 0.05, ox + 5.6, 1.4, oz - 3.22, 0xfff3c4);   // a popcorn machine
        break;
      case 'gym':
        b.box(8.0, 2.3, 0.06, ox, 1.9, oz - D / 2 + 0.2, 0x9fd6ff);                                                                                                       // the mirror wall
        for (let k = 0; k < 3; k++) { const tz = oz - 0.6 + k * 2.2; b.box(1.1, 0.25, 2.1, ox - 5.2, 0.15, tz, 0x2a2d35); b.box(0.9, 0.05, 1.8, ox - 5.2, 0.3, tz, 0x111114); b.box(1.0, 0.5, 0.12, ox - 5.2, 1.3, tz - 0.9, 0x23252b); b.box(0.08, 1.0, 0.08, ox - 5.65, 0.8, tz - 0.9, 0x8d95a3); b.box(0.08, 1.0, 0.08, ox - 4.75, 0.8, tz - 0.9, 0x8d95a3); }   // treadmills
        b.box(0.7, 0.4, 1.8, ox + 4.6, 0.4, oz + 0.4, 0x2a2d35); b.box(2.2, 0.08, 0.08, ox + 4.6, 1.2, oz + 0.2, 0xb8bec8); for (const sz of [-1, 1]) b.cylinder(0.34, 0.34, 0.12, 14, ox + 4.6 + sz * 0.95, 1.2, oz + 0.2, 0x23252b, 0, 0, Math.PI / 2);   // a bench press
        for (let k = 0; k < 5; k++) b.cylinder(0.14, 0.14, 0.4, 8, ox + 3.2 + k * 0.5, 0.8, oz + 2.9, [0xd62d3a, 0x3b82f6][k % 2], 0, 0, Math.PI / 2);   // dumbbells
        b.box(3.0, 0.5, 0.5, ox + 4.4, 0.25, oz + 2.9, 0x3b3f55);
        break;
      case 'karaoke':
        b.box(6.0, 0.3, 2.6, ox, 0.15, oz + 0.2, 0x3a2a55); for (const sx of [-1, 1]) b.box(0.9, 1.6, 0.8, ox + sx * 3.6, 0.8, oz + 0.2, 0x1b1b24);   // the stage and its speakers
        b.cylinder(0.03, 0.03, 1.5, 6, ox, 1.05, oz + 0.2, 0x8d95a3); b.add(new THREE.IcosahedronGeometry(0.1, 0), 0x23252b, new THREE.Matrix4().makeTranslation(ox, 1.85, oz + 0.2));   // a mic stand
        b.box(6.0, 2.4, 0.1, ox, 2.8, oz - D / 2 + 0.2, 0x0f1226); for (let k = 0; k < 4; k++) b.box(3.6 - k * 0.5, 0.14, 0.05, ox, 3.6 - k * 0.5, oz - D / 2 + 0.27, [0xff5db1, 0x35e0ff, 0xffd23a, 0x7dff6a][k]);   // the lyric screen
        for (const sx of [-1, 1]) b.box(1.2, 0.5, 3.4, ox + sx * 6.0, 0.3, oz + 1.2, 0x7a2f6a);
        b.add(new THREE.IcosahedronGeometry(0.4, 1), 0xdfe6ee, new THREE.Matrix4().makeTranslation(ox, 3.1, oz + 1.2));   // a disco ball
        break;
      case 'post':
        for (const sx of [-1, 1]) { b.box(4.6, 2.2, 0.5, ox + sx * 3.2, 1.1, oz + 0.6, 0x5a6a80); for (let i = 0; i < 12; i++) b.box(0.3, 0.3, 0.3, ox + sx * 3.2 - 2.0 + (i % 6) * 0.8, 0.7 + Math.floor(i / 6) * 0.9, oz + 0.9, i % 3 ? 0xf4f0e0 : 0xe8c04a); }   // pigeonholes with letters
        for (let k = 0; k < 4; k++) b.box(0.9, 0.5 + (k % 2) * 0.2, 0.7, ox - 5.4 + (k % 2) * 1.0, 0.3 + Math.floor(k / 2) * 0.55, oz + 3.6, 0xc9a56a);   // parcels
        b.box(0.7, 1.4, 0.6, ox + 5.8, 0.7, oz + 3.4, 0xd62d3a);                                                                                          // a red post box
        break;
      case 'tea':
        for (let i = 0; i < 4; i++) { const tx = ox - 5.0 + i * 3.3; b.box(1.5, 0.35, 1.1, tx, 0.2, oz + 2.4, 0x6b4a2e); b.cylinder(0.14, 0.14, 0.12, 8, tx - 0.3, 0.45, oz + 2.4, 0xf4f4f4); b.cylinder(0.14, 0.14, 0.12, 8, tx + 0.3, 0.45, oz + 2.4, 0xf4f4f4); b.box(1.0, 0.1, 1.0, tx - 1.3, 0.05, oz + 2.4, 0xb5453a); b.box(1.0, 0.1, 1.0, tx + 1.3, 0.05, oz + 2.4, 0xb5453a); }   // low tables on cushions
        b.box(5.0, 2.0, 0.4, ox - 2.0, 1.0, oz - D / 2 + 0.4, 0x5a3b22); for (let i = 0; i < 8; i++) b.cylinder(0.16, 0.16, 0.3, 8, ox - 4.0 + i * 0.55, 1.7 + (i % 2) * 0.5, oz - D / 2 + 0.45, [0x7fc46a, 0xd9a066, 0xf4f4f4, 0xb5453a][i % 4]);   // shelves of tea tins
        b.cylinder(0.3, 0.3, 0.5, 10, ox + 5.4, 0.25, oz + 3.8, 0x8a5a33); b.add(new THREE.IcosahedronGeometry(0.55, 0), 0x3f9a4f, new THREE.Matrix4().makeTranslation(ox + 5.4, 0.95, oz + 3.8));
        break;
      case 'noodles':
        for (let i = 0; i < 6; i++) { const tx = ox - 2.6 + i * 1.1; b.cylinder(0.24, 0.24, 0.07, 10, tx, 0.72, oz - 1.9, 0xd62d3a); b.cylinder(0.05, 0.05, 0.7, 6, tx, 0.36, oz - 1.9, 0x8d95a3); }   // stools
        for (let k = 0; k < 3; k++) b.cylinder(0.45, 0.4, 0.5, 10, ox - 1.2 + k * 1.1, 1.45, oz - 3.4, 0xb9b4a8);                                                         // steaming pots
        for (let i = 0; i < 3; i++) { const tx = ox - 4.6 + i * 2.2; b.box(1.6, 0.8, 1.0, tx, 0.4, oz + 2.4, 0x8b5a2b); for (const sx of [-1, 1]) b.box(0.5, 0.45, 0.5, tx + sx * 1.1, 0.23, oz + 2.4, 0xc9503a); }   // tables and stools
        b.box(0.1, 1.0, 1.6, ox + 6.2, 2.2, oz - 1.5, 0xe8d6a6);                                                                                                           // a noren curtain
        break;
      case 'hardware':
        for (const sx of [-1, 1]) for (let r = 0; r < 3; r++) for (let i = 0; i < 6; i++) b.box(0.4, 0.35, 0.5, ox + sx * 5.6, 0.45 + r * 0.65, oz - 1.4 + i * 0.9, [0xff6a3d, 0x4a8fe0, 0xffd23a, 0xb8bec8][(i + r) % 4]);   // shelves of tools and paint cans
        b.box(0.1, 1.6, 3.0, ox - 6.4, 1.8, oz + 0.5, 0x8b6a4a); for (let k = 0; k < 5; k++) b.box(0.06, 0.9, 0.12, ox - 6.3, 1.9, oz - 0.6 + k * 0.5, 0xb8bec8);   // a pegboard of tools
        for (let k = 0; k < 5; k++) b.cylinder(0.3, 0.3, 0.9, 8, ox - 1.0 + k * 0.7, 0.45, oz + 3.8, 0x8d6a3a);                                                            // barrels
        break;
      case 'farmstand':
        for (let i = 0; i < 5; i++) { const cx = ox - 4.4 + i * 2.2; b.box(1.5, 0.5, 1.0, cx, 0.25, oz + 1.2, 0xb08968); for (let k = 0; k < 6; k++) b.add(new THREE.IcosahedronGeometry(0.17, 0), [0xe85a4f, 0xffd23a, 0x6fae5c, 0xf2a73b][(i + k) % 4], new THREE.Matrix4().makeTranslation(cx - 0.5 + (k % 3) * 0.5, 0.62, oz + 0.95 + Math.floor(k / 3) * 0.4)); }   // crates of fruit
        for (let k = 0; k < 4; k++) b.cylinder(0.3, 0.3, 0.5, 8, ox + 5.6, 0.25 + k * 0.5, oz + 3.6, 0xf2e2c4);                                                             // milk churns
        b.box(2.4, 0.9, 0.9, ox - 5.2, 0.45, oz - 4.2, 0x8b5a2b); b.box(2.4, 0.5, 0.9, ox - 5.2, 1.15, oz - 4.2, 0xf0d98c);                                               // a hay-bale stack
        break;
      case 'general':
        for (const sx of [-1, 1]) { b.box(3.4, 1.7, 0.5, ox + sx * 2.6, 0.85, oz + 1.6, 0x8b6a4a); for (let k = 0; k < 7; k++) b.box(0.4, 0.4, 0.4, ox + sx * 2.6 - 1.4 + k * 0.46, 1.9, oz + 1.6, pal[k % pal.length]); }
        for (let k = 0; k < 4; k++) b.cylinder(0.32, 0.32, 0.8, 8, ox - 5.4, 0.4, oz + 0.2 + k * 0.8, 0x8d6a3a);   // barrels
        break;
      case 'diner':
        for (let i = 0; i < 5; i++) { b.cylinder(0.3, 0.3, 0.7, 8, ox - 3 + i * 1.5, 0.35, oz - 1.6, 0xd93636); b.cylinder(0.28, 0.28, 0.06, 8, ox - 3 + i * 1.5, 0.74, oz - 1.6, 0x2a2f45); }   // counter stools
        for (const sx of [-1, 1]) { b.box(1.8, 0.1, 1.1, ox + sx * 4.4, 0.8, oz + 2.4, 0xf4f4f4); b.box(0.2, 0.8, 0.2, ox + sx * 4.4, 0.4, oz + 2.4, 0x6b6e76); }   // tables
        break;
      case 'bait':
        for (let k = 0; k < 6; k++) b.box(0.06, 2.0, 0.06, ox - 5.4 + k * 0.5, 1.4, oz - 0.5, 0x8b6a3a);                            // a rack of rods
        for (let k = 0; k < 4; k++) b.box(0.9, 0.5, 0.6, ox + 4.4, 0.25 + k * 0.5, oz + 3.2, [0x3a8f8f, 0xe0a030, 0x2f7fd1, 0xb8bec8][k]);   // tackle boxes
        b.box(1.6, 0.8, 1.0, ox - 2, 0.4, oz + 3.4, 0x7ec8e8);                                                                          // a bait tank
        break;
      case 'bakery':
        for (let i = 0; i < 4; i++) { b.box(1.6, 1.0, 0.8, ox - 4.2 + i * 1.8, 0.5, oz + 1.2, 0xf4e4c8); for (let k = 0; k < 4; k++) b.cylinder(0.2, 0.2, 0.2, 8, ox - 4.7 + i * 1.8 + k * 0.32, 1.1, oz + 1.2, [0xd9a066, 0xf2c46a, 0xc9803a, 0xffe0a8][(i + k) % 4]); }   // loaves
        b.box(1.6, 1.6, 1.2, ox - 5.2, 0.8, oz - 3.6, 0x6b6e76);                                                                         // an oven
        break;
      case 'lodge':
        b.box(3.2, 2.4, 0.8, ox - 5.2, 1.2, oz - 4.3, 0x6b6e76); b.box(1.6, 0.9, 0.2, ox - 5.2, 0.6, oz - 3.85, 0xff8a3d);
        for (let k = 0; k < 4; k++) { b.box(2.0, 0.5, 0.7, ox - 3.4 + (k % 2) * 4.8, 0.3, oz + 1.8 + Math.floor(k / 2) * 1.8, 0x9b3d3d); b.box(2.0, 0.6, 0.2, ox - 3.4 + (k % 2) * 4.8, 0.7, oz + 2.1 + Math.floor(k / 2) * 1.8, 0x9b3d3d); }
        for (let k = 0; k < 5; k++) b.box(0.12, 1.9, 0.5, ox + 5.4, 0.95, oz - 1.6 + k * 0.7, 0xd62d3a);
        break;
      case 'oasis':
        for (let k = 0; k < 5; k++) b.cylinder(0.3, 0.3, 1.0, 8, ox - 5.2 + k * 0.7, 0.5, oz + 3.6, [0xe0a030, 0x2f9ad1, 0x4f8f4a][k % 3]);   // water jugs
        for (let i = 0; i < 3; i++) b.box(1.6, 1.3, 0.8, ox - 4 + i * 2.1, 0.65, oz + 1.2, 0xd9c08a);                                       // dried-goods shelves
        b.box(1.4, 1.8, 0.9, ox + 5.2, 0.9, oz - 0.8, 0x2f9ad1);                                                                            // a cold cabinet
        break;
      case 'aircafe':
        for (let i = 0; i < 4; i++) { b.cylinder(0.3, 0.3, 0.7, 8, ox - 3 + i * 1.5, 0.35, oz - 1.6, 0x4b6a99); b.cylinder(0.28, 0.28, 0.06, 8, ox - 3 + i * 1.5, 0.74, oz - 1.6, 0xf4f4f4); }
        for (const sx of [-1, 1]) { b.box(1.8, 0.1, 1.1, ox + sx * 4.4, 0.8, oz + 2.4, 0xf4f4f4); b.box(0.2, 0.8, 0.2, ox + sx * 4.4, 0.4, oz + 2.4, 0x6b6e76); }
        b.box(3.2, 1.4, 0.2, ox - 4.5, 3.2, oz - 4.6, 0x2f3a4f); b.box(2.8, 0.2, 0.22, ox - 4.5, 3.5, oz - 4.55, 0x7ab6d8);                     // a departures board
        break;
      case 'reefshop':
        for (let k = 0; k < 4; k++) b.box(0.5, 0.8, 0.05, ox - 5.2 + k * 0.7, 1.6, oz - 4.55, [0xff7fb0, 0xe0a030, 0x2f7fd1, 0x2fb87a][k]);   // surf boards on the wall
        b.box(1.6, 0.8, 1.0, ox - 3, 0.4, oz + 3.4, 0x7ec8e8); b.box(1.2, 1.4, 0.8, ox + 4.6, 0.7, oz + 3.2, 0xedd9a3);                      // a bait tank, a shell crate
        for (let k = 0; k < 5; k++) b.cylinder(0.18, 0.18, 0.28, 8, ox + 4.2 + (k % 3) * 0.3, 1.5, oz + 3.0 + Math.floor(k / 3) * 0.4, 0xf4d6c0);
        break;
      case 'feed':
        for (let i = 0; i < 5; i++) for (let r = 0; r < 2; r++) b.box(1.0, 0.45, 0.6, ox - 4.6 + i * 1.1, 0.23 + r * 0.46, oz + 3.4, [0xe8d9a8, 0xc9b27a][(i + r) % 2]);   // feed sacks
        for (let k = 0; k < 6; k++) b.box(0.5, 0.35, 0.05, ox + 5.0, 0.8 + (k % 3) * 0.5, oz - 1.0 + Math.floor(k / 3) * 1.4, pal[k % pal.length]);   // seed packet wall
        break;
      default: break;
    }
    void color; void W;
  }

  // ---- the downtown shopping street: the street shops' doors sit on the shop fronts of the towers nearest the plaza, each with a name board
  /** Set by the shop staff: does this shop have guests right now (its sign lights up). */
  busy: (id: string) => boolean = () => false;
  /** Hours a shop opens later than its sign says (set by the game: shopkeepers in a district that dislikes you are slow to open). */
  lateOpen: (room: Room) => number = () => 0;
  private signs: { sprite: THREE.Sprite; room: Room; glow: THREE.Sprite; spill?: THREE.Mesh; shutter?: THREE.Mesh; moving?: boolean; k: number; want: number; near: boolean }[] = [];

  private placeStreet(world: World): void {
    const street = this.rooms.filter((r) => r.street);
    const plaza = world.lots.find((l) => l.district === 'plaza');
    const cx = plaza ? (plaza.x0 + plaza.x1) / 2 : world.width / 2, cz = plaza ? (plaza.z0 + plaza.z1) / 2 : world.depth * 0.45;
    const fronts = [...world.storefronts].sort((a, b) => Math.hypot(a.x - cx, a.z - cz) - Math.hypot(b.x - cx, b.z - cz));
    const used: { x: number; z: number }[] = [];
    const spots: { x: number; z: number; h: number; span: number }[] = [];
    for (const f of fronts) {
      const px = f.x + f.dirX * (f.w / 2 + 1.7), pz = f.z + f.dirZ * (f.d / 2 + 1.7);
      if (used.some((u) => Math.hypot(u.x - px, u.z - pz) < 15)) continue;
      if (this.rooms.some((r) => !r.street && !r.story && Math.hypot(r.door.x - px, r.door.z - pz) < 12)) continue;
      used.push({ x: px, z: pz });
      spots.push({ x: px, z: pz, h: Math.atan2(f.dirX, f.dirZ), span: f.dirZ !== 0 ? f.w : f.d });
      if (spots.length >= street.length) break;
    }
    this.placeSpots(street, spots);
  }

  /** The five real shops of Pinewood Heights stand on the shop fronts that the valley's builder set aside for them. */
  private placeValley(world: World): void {
    const rooms = VALLEY_KINDS.map((k) => this.rooms.find((r) => r.id === k)!);
    const fronts = world.out?.fronts ?? [];
    this.placeSpots(rooms, fronts.map((f) => ({ x: f.x, z: f.z, h: f.h, span: f.span })), -1.75, 4.1);
  }

  /** The five real shops of Willow Creek stand on the hamlet street's shop fronts. */
  private placeCountry(world: World): void {
    const rooms = COUNTRY_KINDS.map((k) => this.rooms.find((r) => r.id === k)!);
    const fronts = world.out?.country.fronts ?? [];
    this.placeSpots(rooms, fronts.map((f) => ({ x: f.x, z: f.z, h: f.h, span: f.span })), -1.75, 4.1);
  }

  /** One shop in each newer region, on the region's own shop front. */
  private placeRegionShops(world: World): void {
    for (const reg of world.out?.regions ?? []) for (const f of reg.fronts) {
      const room = this.rooms.find((r) => r.id === f.kind);
      if (room) this.placeSpots([room], [{ x: f.x, z: f.z, h: f.h, span: f.span }], -1.75, 4.1);
    }
  }

  private placeSpots(rooms: Room[], spots: { x: number; z: number; h: number; span: number }[], signOff = 0.4, signY = 4.6): void {
    rooms.forEach((r, i) => {
      const s = spots[i];
      if (!s) return;
      r.door = s; r.beacon.setPosition(s.x, s.z); r.beacon.visible = true;
      const sprite = this.makeSign(r);
      sprite.position.set(s.x + Math.sin(s.h) * signOff, signY, s.z + Math.cos(s.h) * signOff);
      this.group.add(sprite);
      // the neon halo behind the board: shown only while the shop is open after dark
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: Interiors.haloTexture(), color: new THREE.Color(r.css), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
      glow.scale.set(11, 5, 1); glow.position.copy(sprite.position); glow.position.x -= Math.sin(s.h) * 0.05; glow.position.z -= Math.cos(s.h) * 0.05; glow.visible = false;
      this.group.add(glow);
      // a roll-down shutter over the doors and windows while the shop is shut
      const shutter = new THREE.Mesh(Interiors.shutterGeo(), Interiors.shutterMat());
      shutter.scale.set(Math.min(s.span * 0.92, 13.5), 1, 1);
      shutter.rotation.y = s.h;
      shutter.position.set(s.x - Math.sin(s.h) * (signOff < 0 ? 1.85 : 1.55), 1.7, s.z - Math.cos(s.h) * (signOff < 0 ? 1.85 : 1.55));
      shutter.visible = false;
      this.group.add(shutter);
      // the light of the shop window falls on the pavement in front of the door after dark
      const spill = new THREE.Mesh(new THREE.PlaneGeometry(8, 4.4), new THREE.MeshBasicMaterial({ map: Interiors.haloTexture(), color: new THREE.Color(r.css).lerp(new THREE.Color(0xffd890), 0.5), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
      spill.rotation.set(-Math.PI / 2, 0, -s.h); spill.position.set(s.x + Math.sin(s.h) * 0.9, 0.09, s.z + Math.cos(s.h) * 0.9); spill.visible = false; spill.renderOrder = 3;
      this.group.add(spill);
      this.signs.push({ sprite, room: r, glow, spill, shutter, k: 0, want: 0, near: false });
      this.dressFront(r, s, signOff);
    });
  }

  private static frontMat: THREE.MeshStandardMaterial | null = null;
  /** The outside of a shop says what it is: a striped awning in the shop's colour, two lit display windows and something on the pavement. */
  private dressFront(r: Room, s: { x: number; z: number; h: number; span: number }, signOff: number): void {
    const b = new MeshBuilder(), wz = signOff < 0 ? -1.8 : -1.6, col = r.color, dark = new THREE.Color(col).multiplyScalar(0.55).getHex(), pale = new THREE.Color(col).lerp(new THREE.Color(0xffffff), 0.8).getHex();
    const aw = Math.min(s.span * 0.5, 6.4), n = Math.max(4, Math.round(aw / 0.55)), sw = aw / n;
    for (let i = 0; i < n; i++) b.add(new THREE.BoxGeometry(sw, 0.06, 1.5), i % 2 ? pale : col, new THREE.Matrix4().makeTranslation(-aw / 2 + sw * (i + 0.5), 3.0, wz + 0.8).multiply(new THREE.Matrix4().makeRotationX(0.3)));
    b.box(aw, 0.22, 0.05, 0, 2.62, wz + 1.5, col);     // the valance
    for (const sx of [-1, 1]) {
      const x = sx * (aw / 2 + 0.2);
      b.box(2.2, 1.35, 0.06, x + sx * 1.1, 1.55, wz + 0.06, 0xffe9b8); b.box(2.4, 0.1, 0.1, x + sx * 1.1, 0.82, wz + 0.1, dark); b.box(2.4, 0.1, 0.1, x + sx * 1.1, 2.25, wz + 0.1, dark);
      for (let k = 0; k < 3; k++) b.box(0.5, 0.35 + (k % 2) * 0.2, 0.3, x + sx * (0.5 + k * 0.7), 0.95 + (0.35 + (k % 2) * 0.2) / 2, wz + 0.3, [col, 0xffffff, pale][k]);   // goods on the sill
    }
    const X = aw / 2 + 3.4, Z = wz + 1.5;
    const id = r.id as string;
    if (['cafe', 'tea', 'aircafe', 'diner', 'bakery', 'noodles', 'pizza'].includes(id)) {
      b.cylinder(0.5, 0.5, 0.05, 12, X, 0.78, Z, 0xf2e8d0); b.cylinder(0.05, 0.05, 0.75, 6, X, 0.4, Z, 0x2a2018);
      for (const sx of [-1, 1]) b.cylinder(0.2, 0.2, 0.45, 8, X + sx * 0.8, 0.22, Z, col);
      b.cylinder(0.04, 0.04, 2.2, 6, X, 1.1, Z, 0x555b66); b.cylinder(0.05, 1.3, 0.35, 10, X, 2.25, Z, col);
    } else if (id === 'flowers' || id === 'farmstand') {
      for (let k = 0; k < 3; k++) { b.cylinder(0.3, 0.25, 0.5, 8, X + k * 0.7, 0.25, Z, 0x8a6a3a); b.add(new THREE.IcosahedronGeometry(0.34, 0), [0xff6b8a, 0xffd23a, 0xff9ac0][k], new THREE.Matrix4().makeTranslation(X + k * 0.7, 0.75, Z)); }
    } else if (id === 'barber') {
      b.cylinder(0.18, 0.18, 1.3, 10, X, 1.0, Z, 0xffffff); for (let k = 0; k < 4; k++) b.cylinder(0.185, 0.185, 0.16, 10, X, 0.55 + k * 0.32, Z, k % 2 ? 0x2a4a9a : 0xd62d3a);
      b.cylinder(0.24, 0.24, 0.12, 10, X, 1.72, Z, 0x2a2018);
    } else if (id === 'cinema' || id === 'karaoke') {
      for (let k = 0; k < 2; k++) { b.box(1.0, 1.5, 0.08, X + k * 1.25, 1.1, Z, 0x2a2018); b.box(0.86, 1.36, 0.1, X + k * 1.25, 1.1, Z, k ? 0xff5db1 : 0x35e0ff); b.box(0.5, 0.5, 0.12, X + k * 1.25, 1.3, Z, 0xfff0a0); }
    } else if (id === 'books' || id === 'post') {
      b.box(1.5, 0.12, 0.7, X, 0.7, Z, 0x6b4a2e); for (const sx of [-0.6, 0.6]) b.box(0.08, 0.7, 0.6, X + sx, 0.35, Z, 0x6b4a2e);
      for (let k = 0; k < 6; k++) b.box(0.18, 0.4, 0.4, X - 0.55 + k * 0.22, 0.96, Z, [0xd62d3a, 0x2a4a9a, 0xe8c04a, 0x4f9a55, col, 0xffffff][k]);
    } else if (id === 'gym' || id === 'hardware' || id === 'feed' || id === 'general' || id === 'mart' || id === 'oasis' || id === 'bait' || id === 'reefshop') {
      for (let k = 0; k < 4; k++) b.box(0.8, 0.6, 0.8, X + (k % 2) * 0.85, 0.3 + (k >> 1) * 0.6, Z, [0xa8854a, col, 0xa8854a, pale][k]);
    }
    const m = new THREE.Mesh(b.build(), Interiors.frontMat ??= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }));
    m.position.set(s.x, 0, s.z); m.rotation.y = s.h; this.group.add(m);
  }

  private static shGeo: THREE.BoxGeometry | null = null;
  private static shMat: THREE.MeshStandardMaterial | null = null;
  private static shutterGeo(): THREE.BoxGeometry { return Interiors.shGeo ??= new THREE.BoxGeometry(1, 3.4, 0.12); }
  private static shutterMat(): THREE.MeshStandardMaterial {
    if (Interiors.shMat) return Interiors.shMat;
    const c = document.createElement('canvas'); c.width = 64; c.height = 128;
    const g = c.getContext('2d');
    if (g) { g.fillStyle = '#8d939e'; g.fillRect(0, 0, 64, 128); for (let y = 0; y < 128; y += 8) { g.fillStyle = '#6f7580'; g.fillRect(0, y + 5, 64, 3); g.fillStyle = '#a8aeb8'; g.fillRect(0, y, 64, 2); } }
    const tex = new THREE.CanvasTexture(c); tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    return (Interiors.shMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7, metalness: 0.4, flatShading: true }));
  }
  /** Every frame: the shutters of the shops roll up when a shop opens and down when it shuts. */
  /** Called when a nearby shutter starts moving (the game plays the roll sound). */
  onShutter: (() => void) | null = null;
  animateShutters(dt: number): void {
    for (const s of this.signs) {
      if (!s.shutter) continue;
      if (s.near && s.k !== s.want && !s.moving) { s.moving = true; this.onShutter?.(); } else if (s.k === s.want) s.moving = false;
      if (s.k !== s.want) s.k += Math.sign(s.want - s.k) * Math.min(Math.abs(s.want - s.k), dt * 0.7);
      const k = Math.max(0.001, s.k);
      s.shutter.visible = s.near && s.k > 0.01;
      s.shutter.scale.y = k; s.shutter.position.y = 3.4 - 1.7 * k;
    }
  }

  private static halo: THREE.CanvasTexture | null = null;
  private static haloTexture(): THREE.CanvasTexture {
    if (Interiors.halo) return Interiors.halo;
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d');
    if (g) { const gr = g.createRadialGradient(32, 32, 2, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); }
    return (Interiors.halo = new THREE.CanvasTexture(c));
  }

  private makeSign(r: Room): THREE.Sprite {
    const c = document.createElement('canvas'); c.width = 512; c.height = 128;
    const g = c.getContext('2d');
    if (g) {
      g.fillStyle = 'rgba(16,20,32,0.92)'; g.fillRect(6, 6, 500, 116);
      g.strokeStyle = r.css; g.lineWidth = 8; g.strokeRect(10, 10, 492, 108);
      g.fillStyle = r.css; g.font = '700 46px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(bi(r.en, r.ko), 256, 66, 470);
    }
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
    sprite.scale.set(6.4, 1.6, 1);
    sprite.visible = false;
    return sprite;
  }

  /** Is this room open at this hour of the clock (0-24)? */
  isOpen(room: Room, hour: number): boolean {
    if (!room.hours) return true;
    const [a0, b] = room.hours, a = Math.min(b - 1, a0 + this.lateOpen(room));
    return (hour >= a && hour < b) || (hour + 24 >= a && hour + 24 < b);
  }

  /** Outside, now and then: the name boards show within about 90 m (dimmed while the shop is shut) and the door markers only while it is open. */
  street(fx: number, fz: number, hour: number): number {
    let near = Infinity;
    for (const s of this.signs) {
      const r = s.room, d = Math.hypot(r.door.x - fx, r.door.z - fz), open = this.isOpen(r, hour);
      s.sprite.visible = d < 90;
      s.want = open ? 0 : 1; s.near = d < 110;
      if (!s.near) s.k = s.want;   // (out of sight the shutter is simply where it should be)
      (s.sprite.material as THREE.SpriteMaterial).opacity = open ? 1 : 0.45;
      r.beacon.visible = open && d < 150;
      if (open && d < near) near = d;
      const night = hour >= 18 || hour < 6;
      const lit = open && (night || this.busy(s.room.id)) && d < 90;
      s.glow.visible = lit;
      if (s.spill) { s.spill.visible = lit && d < 60; if (s.spill.visible) (s.spill.material as THREE.MeshBasicMaterial).opacity = night ? 0.3 : 0.1; }
      if (lit) {
        // a tired neon tube now and then stutters (each sign has its own habit); the lively shops pulse, blink or run through colours
        const tm = performance.now() / 1000, bad = Math.abs(Math.sin(s.room.ox * 12.9898)) % 1 > 0.7;
        const stutter = bad && Math.sin(tm * 2.3 + s.room.ox) > 0.82 && Math.sin(tm * 31 + s.room.ox) > 0 ? 0.25 : 1;
        const mat = s.glow.material as THREE.SpriteMaterial, id = s.room.id as string, base = new THREE.Color(s.room.css);
        let k = 0.55 + 0.1 * Math.sin(hour * 97 + s.room.ox);
        if (id === 'cinema' || id === 'casino' || id === 'arcade') k = 0.55 + 0.25 * Math.sin(tm * 2.2 + s.room.ox);                       // a slow breathing glow
        else if (id === 'motel' || id === 'pizza' || id === 'diner') k = Math.sin(tm * 3.1 + s.room.ox) > -0.1 ? 0.65 : 0.12;               // an on-off sign
        if (id === 'karaoke' || id === 'casino' || id === 'arcade') base.setHSL((tm * 0.12 + s.room.ox * 0.01) % 1, 0.85, 0.6);                // colours chase through the tubes
        mat.color.copy(base);
        mat.opacity = k * stutter;
        (s.sprite.material as THREE.SpriteMaterial).opacity = (id === 'motel' || id === 'pizza' || id === 'diner') ? (k > 0.4 ? 1 : 0.7) : (bad ? 0.75 + 0.25 * stutter : 1);   // a worn sign dims with its tube
        if (s.spill) (s.spill.material as THREE.MeshBasicMaterial).color.copy(base).lerp(new THREE.Color(0xffd890), 0.4);
      }
    }
    return near;
  }

  /** A door spot on the pavement beside a road, outside every building, near the given point. */
  private sidewalk(world: World, x: number, z: number): { x: number; z: number; h: number } {
    let best = world.segments[0], bd = Infinity;
    for (const s of world.segments) {
      if (s.hw < 5.5) continue;
      const d = Math.hypot(s.x - x, s.z - z);
      if (d < bd) { bd = d; best = s; }
    }
    return this.curbOf(world, best, x, z);
  }
  private curbOf(world: World, s: World['segments'][number], x: number, z: number): { x: number; z: number; h: number } {
    const along = Math.max(-s.len * 0.4, Math.min(s.len * 0.4, (x - s.x) * s.dx + (z - s.z) * s.dz));
    for (const side of [1, -1]) {
      for (const extra of [1.6, 2.4, 3.2]) {
        const px = s.x + s.dx * along + -s.dz * side * (s.hw + extra);
        const pz = s.z + s.dz * along + s.dx * side * (s.hw + extra);
        if (!world.boxes.some((b) => px > b.minX - 0.6 && px < b.maxX + 0.6 && pz > b.minZ - 0.6 && pz < b.maxZ + 0.6)) return { x: px, z: pz, h: Math.atan2(side * s.dx, side * s.dz) };
      }
    }
    return { x: s.x + -s.dz * (s.hw + 1.6), z: s.z + s.dx * (s.hw + 1.6), h: 0 };
  }

  private placeDoors(world: World): void {
    const st = world.landmarks.story;
    const used: { x: number; z: number }[] = [];
    const segs = world.segments.filter((s) => s.hw >= 6 && s.len >= 34);
    this.rooms.forEach((r, k) => {
      const d = DEFS[k];
      let spot: { x: number; z: number; h: number };
      if (d.frac === -3) { r.beacon.visible = false; return; }
      if (d.frac === -6 || d.frac === -7 || d.frac === -8 || d.frac === -9) { r.door = { x: 1e6, z: 1e6, h: 0 }; r.beacon.visible = false; return; }   // (the street shops get their doors in placeStreet)
      if (d.frac === -4 || d.frac === -5) { // story rooms: the door is at a story place, and only the story's own marker points at it
        r.door = this.sidewalk(world, d.frac === -4 ? st.gate.x : st.hall.x, d.frac === -4 ? st.gate.z : st.hall.z);
        r.beacon.visible = false;
        return;
      }
      if (d.frac === -1) spot = this.sidewalk(world, st.donna.x, st.donna.z);
      else if (d.frac === -2) spot = this.sidewalk(world, st.motel.x, st.motel.z);
      else {
        spot = this.curbOf(world, segs[Math.floor(segs.length * d.frac)], 0, 0);
        for (let tries = 1; tries < 40 && used.some((u) => Math.hypot(u.x - spot.x, u.z - spot.z) < 70); tries++) spot = this.curbOf(world, segs[(Math.floor(segs.length * d.frac) + tries * 7) % segs.length], 0, 0);
      }
      used.push(spot);
      r.door = spot;
      r.beacon.setPosition(spot.x, spot.z);
      r.beacon.visible = true;
    });
  }

  /** The wall of Donna's building that faces you: its middle, and the way it faces (out of the shop). */
  donutFront: { x: number; z: number; nx: number; nz: number } | null = null;
  /** Donna's shop used to be a door and a beam in an empty lot: here is the building (walls, roof, window band, awning, sign) behind it. */
  private buildDonutShop(world: World): void {
    const r = this.rooms.find((q) => q.id === 'donut');
    if (!r || r.door.x > 1e5) return;
    const d = r.door;
    let seg = world.segments[0], bd = Infinity;
    for (const s of world.segments) {
      if (s.hw < 5.5) continue;
      const perp = Math.abs(-(d.x - s.x) * s.dz + (d.z - s.z) * s.dx), along = Math.abs((d.x - s.x) * s.dx + (d.z - s.z) * s.dz);
      if (along <= s.len / 2 && perp < bd) { bd = perp; seg = s; }
    }
    const sd = ((d.x - seg.x) * -seg.dz + (d.z - seg.z) * seg.dx) >= 0 ? 1 : -1;
    const ox = -seg.dz * sd, oz = seg.dx * sd;             // away from the road
    const W = 10, D = 8, fd = 1.85, H = 4.4, h = Math.atan2(-ox, -oz);
    const b = new MeshBuilder();
    const zc = -(fd + D / 2), pink = 0xf7c6d9, cream = 0xf3efe6;
    b.box(W, H, D, 0, H / 2, zc, pink);
    b.box(W + 0.6, 0.35, D + 0.6, 0, H + 0.17, zc, 0xd9739b);           // roof slab
    b.box(W + 0.2, 0.5, 0.2, 0, 0.25, -fd + 0.1, cream);                // plinth
    // a wide window band either side of the door and a doorway
    for (const sx of [-1, 1]) b.box(3.4, 1.7, 0.1, sx * 3.1, 1.9, -fd + 0.08, 0xffe9b8);
    b.box(1.6, 2.5, 0.1, 0, 1.25, -fd + 0.08, 0x6b3b2a);
    // a big donut on the roof
    b.cylinder(1.1, 1.1, 0.5, 18, 0, H + 1.0, zc + D / 2 - 1.2, 0xe6a66a);
    b.cylinder(0.4, 0.4, 0.52, 14, 0, H + 1.0, zc + D / 2 - 1.2, pink);
    const m = new THREE.Mesh(b.build(), Interiors.frontMat ??= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }));
    m.position.set(d.x, 0, d.z); m.rotation.y = h; this.group.add(m);
    const cx = d.x + ox * (fd + D / 2), cz = d.z + oz * (fd + D / 2), alongX = Math.abs(seg.dx) > 0.5;
    const hx = alongX ? W / 2 : D / 2, hz = alongX ? D / 2 : W / 2;
    world.boxes.push({ minX: cx - hx, maxX: cx + hx, minZ: cz - hz, maxZ: cz + hz });
    for (const c of world.circles) if (!c.dead && c.smash && Math.abs(c.x - cx) < hx + 0.8 && Math.abs(c.z - cz) < hz + 0.8) c.dead = true;   // (a tree or a bin inside the walls)
    this.donutFront = { x: d.x + ox * fd, z: d.z + oz * fd, nx: -ox, nz: -oz };
    this.placeSpots([r], [{ x: d.x, z: d.z, h, span: W }]);
  }

  /** Light the room the player has just walked into (null: dark again). */
  lightRoom(room: Room | null): void {
    if (!room) { this.roomLight.intensity = 0; this.moodId = ''; return; }
    this.roomLight.position.set(room.ox, 3.2, room.oz);
    this.moodId = room.id; this.moodT = 0; moodLight(this.roomLight, room.id, 0);
  }

  private moodId = ''; private moodT = 0;
  private readonly decor = new Map<string, { rain: THREE.Mesh; mop: THREE.Mesh }>();
  private static windowPane = new THREE.PlaneGeometry(1.5, 1.1);
  private readonly viewMat = new THREE.MeshBasicMaterial({ color: 0x9fd4f0 });
  private readonly dropMat = new THREE.MeshBasicMaterial({ map: Interiors.dropTexture(), transparent: true, depthWrite: false });
  private readonly starMat = new THREE.MeshBasicMaterial({ map: Interiors.starTexture(), transparent: true, depthWrite: false });
  private readonly windows = new Map<string, { drops: THREE.Mesh; stars: THREE.Mesh }>();
  private static dropTexture(): THREE.CanvasTexture {
    const c = document.createElement('canvas'); c.width = 64; c.height = 64; const g = c.getContext('2d');
    if (g) for (let i = 0; i < 18; i++) { const x = (i * 37) % 64, y = (i * 53) % 64; g.fillStyle = 'rgba(235,245,255,0.75)'; g.beginPath(); g.ellipse(x, y, 1.6, 3.4, 0, 0, Math.PI * 2); g.fill(); g.fillStyle = 'rgba(235,245,255,0.3)'; g.fillRect(x - 0.5, y + 3, 1, 8); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
  }
  private static starTexture(): THREE.CanvasTexture {
    const c = document.createElement('canvas'); c.width = 64; c.height = 64; const g = c.getContext('2d');
    if (g) { for (let i = 0; i < 14; i++) { g.fillStyle = `rgba(255,255,230,${0.5 + (i % 3) * 0.2})`; g.fillRect((i * 29) % 62, (i * 47) % 40, 2, 2); } g.fillStyle = 'rgba(255,240,170,0.9)'; g.beginPath(); g.arc(48, 14, 5, 0, Math.PI * 2); g.fill(); g.fillStyle = 'rgba(12,20,48,1)'; g.beginPath(); g.arc(51, 12, 4.5, 0, Math.PI * 2); g.fill(); }
    return new THREE.CanvasTexture(c);
  }

  /** What the weather and the hour add to the room the player is in: the lamp warms at night and greys in rain, a wet mat and umbrellas when it rains, a mop and a sign in the last hour before closing. */
  update(dt: number, ctx?: { night: number; hour: number; wet: boolean; snow: boolean }): void {
    for (const r of this.rooms) r.beacon.update(dt);
    if (this.roomLight.intensity > 0 && this.moodId) {
      this.moodT += dt; moodLight(this.roomLight, this.moodId, this.moodT);
      if (ctx) {
        const L = this.roomLight;
        L.color.lerp(new THREE.Color(0xffa860), 0.28 * ctx.night); L.intensity *= 1 + 0.22 * ctx.night;
        if (ctx.wet) { L.color.lerp(new THREE.Color(0xb8c8e0), 0.18); L.intensity *= 0.92; }
      }
      if (ctx) {
        const day = new THREE.Color(ctx.wet ? 0x8a98a8 : ctx.snow ? 0xd6e2ec : 0x9fd4f0), dusk = new THREE.Color(0xf0a070), night = new THREE.Color(0x0c1430), hh = ctx.hour;
        const dusky = hh >= 17 && hh < 20 ? Math.sin(((hh - 17) / 3) * Math.PI) * (ctx.wet ? 0.3 : 0.8) : 0;
        this.viewMat.color.copy(day).lerp(dusk, dusky).lerp(night, ctx.night);
        const w = this.windows.get(this.moodId);
        if (w) {
          w.drops.visible = ctx.wet; w.stars.visible = ctx.night > 0.6 && !ctx.wet;
          const m = this.dropMat.map!; m.offset.y -= dt * 0.35; m.offset.x = 0.03 * Math.sin(this.moodT * 0.7);
        }
      }
      const d = this.decor.get(this.moodId), room = this.rooms.find((q) => q.id === this.moodId);
      if (d && ctx) {
        d.rain.visible = ctx.wet || ctx.snow;
        const h = room?.hours, hh = ctx.hour, last = !!h && (((Math.floor(hh) + 24 - h[1] % 24) % 24) === 23);   // the hour before closing
        d.mop.visible = last;
      }
    }
  }
  roomAt(x: number, z: number, r: number): Room | null {
    for (const room of this.rooms) {
      if (room.story && !this.open.has(room.id)) continue;
      if (room.doors) { if (room.doors.some((d) => Math.hypot(d.x - x, d.z - z) < r)) return room; continue; }
      if (Math.hypot(room.door.x - x, room.door.z - z) < r) return room;
    }
    return null;
  }
}
