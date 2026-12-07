import * as THREE from 'three';
import { makeRng } from './geo';
import { styleOf } from './shopdetail';

/**
 * Painted-in-code textures for the shop interiors (no image files): wood planks, tiles, carpet, checkers, brick, wallpaper, panelling, plaster.
 * Each is drawn once on a small canvas (seeded, so it looks the same on every run), cached by pattern and colours, and laid over the floor and the
 * walls as thin planes whose UVs repeat every two metres.
 */
export type FloorTex = 'wood' | 'tile' | 'checker' | 'carpet' | 'concrete';
export type WallTex = 'plaster' | 'brick' | 'wallpaper' | 'panel' | 'tilewall' | 'log' | 'damask';

const hex = (c: number): string => '#' + c.toString(16).padStart(6, '0');
const shade = (c: number, k: number): string => {
  const r = Math.max(0, Math.min(255, Math.round(((c >> 16) & 255) * k))), g = Math.max(0, Math.min(255, Math.round(((c >> 8) & 255) * k))), b = Math.max(0, Math.min(255, Math.round((c & 255) * k)));
  return `rgb(${r},${g},${b})`;
};
const cache = new Map<string, THREE.CanvasTexture>();

function canvas(n: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas'); c.width = c.height = n;
  return [c, c.getContext('2d')!];
}
function finish(c: HTMLCanvasElement): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
const speckle = (x: CanvasRenderingContext2D, rnd: () => number, n: number, count: number, a: number): void => {
  for (let i = 0; i < count; i++) { x.fillStyle = rnd() < 0.5 ? `rgba(0,0,0,${a})` : `rgba(255,255,255,${a})`; x.fillRect(rnd() * n, rnd() * n, 1 + rnd() * 2, 1 + rnd() * 2); }
};

export function floorTexture(kind: FloorTex, base: number, accent: number): THREE.CanvasTexture {
  const key = `f:${kind}:${base}:${accent}`; const hit = cache.get(key); if (hit) return hit;
  const N = 256, [c, x] = canvas(N), rnd = makeRng(base ^ (accent * 31) ^ kind.length * 977);
  x.fillStyle = hex(base); x.fillRect(0, 0, N, N);
  if (kind === 'wood') {
    for (let i = 0; i < 4; i++) {
      x.fillStyle = shade(base, 0.9 + rnd() * 0.2); x.fillRect(0, i * 64, N, 64);
      for (let k = 0; k < 14; k++) { x.strokeStyle = `rgba(0,0,0,${0.05 + rnd() * 0.08})`; x.lineWidth = 1; x.beginPath(); const y = i * 64 + 4 + rnd() * 56; x.moveTo(0, y); x.bezierCurveTo(80, y + rnd() * 6 - 3, 170, y + rnd() * 6 - 3, N, y + rnd() * 4 - 2); x.stroke(); }
      x.fillStyle = hex(accent); x.fillRect(0, i * 64, N, 2);
      const cut = (i * 97 + 40) % N; x.fillRect(cut, i * 64, 2, 64);
    }
  } else if (kind === 'tile') {
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { x.fillStyle = shade(base, 0.96 + rnd() * 0.08); x.fillRect(i * 128, j * 128, 128, 128); const g = x.createLinearGradient(i * 128, j * 128, i * 128 + 128, j * 128 + 128); g.addColorStop(0, 'rgba(255,255,255,0.18)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(i * 128, j * 128, 128, 128); }
    x.fillStyle = hex(accent); x.fillRect(0, 0, N, 3); x.fillRect(0, 126, N, 4); x.fillRect(0, 0, 3, N); x.fillRect(126, 0, 4, N);
    speckle(x, rnd, N, 160, 0.05);
  } else if (kind === 'checker') {
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { x.fillStyle = (i + j) % 2 ? hex(accent) : hex(base); x.fillRect(i * 128, j * 128, 128, 128); }
    x.fillStyle = 'rgba(0,0,0,0.18)'; x.fillRect(0, 0, N, 2); x.fillRect(0, 127, N, 2); x.fillRect(0, 0, 2, N); x.fillRect(127, 0, 2, N);
    speckle(x, rnd, N, 140, 0.04);
  } else if (kind === 'carpet') {
    x.fillStyle = hex(accent); x.fillRect(0, 0, N, N);
    speckle(x, rnd, N, 2600, 0.09);
    x.strokeStyle = hex(base); x.globalAlpha = 0.45; x.lineWidth = 6; x.strokeRect(14, 14, N - 28, N - 28); x.lineWidth = 2; x.strokeRect(30, 30, N - 60, N - 60); x.globalAlpha = 1;
  } else {   // concrete
    speckle(x, rnd, N, 1800, 0.07);
    x.strokeStyle = 'rgba(0,0,0,0.14)'; x.lineWidth = 2; x.strokeRect(1, 1, N - 2, N - 2);
    x.fillStyle = hex(accent); x.globalAlpha = 0.3; x.fillRect(0, 0, N, 20); x.fillRect(0, 128, N, 20); x.globalAlpha = 1;
    for (let k = 0; k < 3; k++) { x.strokeStyle = 'rgba(0,0,0,0.10)'; x.beginPath(); let px = rnd() * N, py = rnd() * N; x.moveTo(px, py); for (let s = 0; s < 6; s++) { px += rnd() * 30 - 12; py += rnd() * 26 - 6; x.lineTo(px, py); } x.stroke(); }
  }
  const t = finish(c); cache.set(key, t); return t;
}

export function wallTexture(kind: WallTex, base: number, accent: number): THREE.CanvasTexture {
  const key = `w:${kind}:${base}:${accent}`; const hit = cache.get(key); if (hit) return hit;
  const N = 256, [c, x] = canvas(N), rnd = makeRng(base ^ (accent * 17) ^ kind.length * 313);
  x.fillStyle = hex(base); x.fillRect(0, 0, N, N);
  if (kind === 'plaster') {
    for (let i = 0; i < 60; i++) { x.fillStyle = `rgba(${rnd() < 0.5 ? '0,0,0' : '255,255,255'},${0.02 + rnd() * 0.04})`; x.beginPath(); x.arc(rnd() * N, rnd() * N, 10 + rnd() * 30, 0, 7); x.fill(); }
    speckle(x, rnd, N, 500, 0.04);
  } else if (kind === 'brick') {
    x.fillStyle = shade(base, 0.55); x.fillRect(0, 0, N, N);
    for (let r = 0; r < 8; r++) for (let k = 0; k < 4; k++) { const bx = (k * 64 + (r % 2) * 32) % N, by = r * 32; x.fillStyle = shade(base, 0.85 + rnd() * 0.3); x.fillRect(bx + 2, by + 2, 60, 28); if (bx + 62 > N) x.fillRect(bx - N + 2, by + 2, 60, 28); }
    speckle(x, rnd, N, 400, 0.06);
  } else if (kind === 'wallpaper') {
    for (let i = 0; i < 8; i++) { x.fillStyle = hex(accent); x.globalAlpha = 0.35; x.fillRect(i * 32 + 12, 0, 8, N); x.globalAlpha = 1; }
    x.fillStyle = hex(accent); for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { x.globalAlpha = 0.55; x.beginPath(); x.arc(i * 32 + 16, j * 32 + 16 + (i % 2) * 16, 3, 0, 7); x.fill(); } x.globalAlpha = 1;
    speckle(x, rnd, N, 200, 0.03);
  } else if (kind === 'damask') {
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const cx = i * 64 + 32 + (j % 2) * 32, cy = j * 64 + 32; x.fillStyle = hex(accent); x.globalAlpha = 0.5; x.beginPath(); x.moveTo(cx, cy - 18); x.quadraticCurveTo(cx + 18, cy, cx, cy + 18); x.quadraticCurveTo(cx - 18, cy, cx, cy - 18); x.fill(); x.fillRect(cx - 2, cy - 26, 4, 8); x.globalAlpha = 1; }
    speckle(x, rnd, N, 200, 0.03);
  } else if (kind === 'panel' || kind === 'log') {
    const w = kind === 'log' ? 256 : 64;
    for (let i = 0; i < 256 / w; i++) {
      x.fillStyle = shade(base, 0.9 + rnd() * 0.2); x.fillRect(i * w, 0, w, N);
      for (let k = 0; k < 10; k++) { x.strokeStyle = `rgba(0,0,0,${0.06 + rnd() * 0.06})`; x.beginPath(); const px = i * w + 4 + rnd() * (w - 8); x.moveTo(px, 0); x.bezierCurveTo(px + 4, 80, px - 4, 170, px + rnd() * 4, N); x.stroke(); }
      x.fillStyle = 'rgba(0,0,0,0.3)'; x.fillRect(i * w, 0, 2, N);
    }
    if (kind === 'log') for (let r = 0; r < 4; r++) { x.fillStyle = 'rgba(0,0,0,0.35)'; x.fillRect(0, r * 64, N, 3); x.fillStyle = 'rgba(255,255,255,0.08)'; x.fillRect(0, r * 64 + 3, N, 8); }
  } else {   // tilewall
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { x.fillStyle = shade(base, 0.97 + rnd() * 0.06); x.fillRect(i * 64 + 2, j * 64 + 2, 60, 60); const g = x.createLinearGradient(i * 64, j * 64, i * 64 + 64, j * 64 + 64); g.addColorStop(0, 'rgba(255,255,255,0.25)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(i * 64 + 2, j * 64 + 2, 60, 60); }
    x.fillStyle = 'rgba(0,0,0,0.2)'; for (let i = 0; i < 4; i++) { x.fillRect(i * 64, 0, 2, N); x.fillRect(0, i * 64, N, 2); }
  }
  const t = finish(c); cache.set(key, t); return t;
}

const FLOOR_OF: Record<string, FloorTex> = { checker: 'checker', planks: 'wood', stripes: 'concrete', tiles: 'tile', carpet: 'carpet' };
const WALL_OF: Record<string, WallTex> = {
  donut: 'wallpaper', gun: 'brick', clothes: 'wallpaper', arcade: 'plaster', bank: 'panel', garage: 'brick', home: 'wallpaper', motel: 'wallpaper', warehouse: 'brick', cityhall: 'panel',
  hospital: 'tilewall', police: 'plaster', firehouse: 'brick', cafe: 'brick', mart: 'plaster', books: 'panel', pizza: 'brick', barber: 'tilewall', flowers: 'wallpaper', cinema: 'damask',
  gym: 'plaster', karaoke: 'damask', post: 'plaster', tea: 'panel', noodles: 'panel', hardware: 'brick', farmstand: 'panel', general: 'panel', diner: 'tilewall', bait: 'panel',
  bakery: 'wallpaper', feed: 'panel', lodge: 'log', oasis: 'plaster', aircafe: 'plaster', reefshop: 'panel', casino: 'damask',
};

/** The painted surfaces of one shop: the floor, the three inner walls and the lower wall. Room centre (ox, oz), width W, depth D, wall height H. */
export function shopSurfaces(id: string, ox: number, oz: number, W: number, D: number, H: number, floorCol: number, wallCol: number): THREE.Mesh[] {
  const s = styleOf(id), out: THREE.Mesh[] = [];
  const ft = floorTexture(FLOOR_OF[s.fl] ?? 'wood', floorCol, s.fa), wk = WALL_OF[id] ?? 'plaster', wt = wallTexture(wk, wallCol, s.trim);
  const plane = (w: number, h: number, tex: THREE.Texture, tile: number, x: number, y: number, z: number, ry: number, rx: number): void => {
    const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (w / tile), uv.getY(i) * (h / tile));
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9, metalness: 0 }));
    m.position.set(x, y, z); m.rotation.set(rx, ry, 0); out.push(m);
  };
  plane(W, D, ft, 2, ox, 0.012, oz, 0, -Math.PI / 2);
  const wain = s.wain !== null ? wallTexture('panel', s.wain, s.trim) : null, lo = wain ? 1.0 : 0;
  const upper = (w: number, x: number, z: number, ry: number): void => plane(w, H - lo, wt, 2, x, lo + (H - lo) / 2, z, ry, 0);
  const lower = (w: number, x: number, z: number, ry: number): void => { if (wain) plane(w, lo, wain, 2, x, lo / 2, z, ry, 0); };
  const o = 0.035;
  upper(W, ox, oz - D / 2 + o, 0); lower(W, ox, oz - D / 2 + o, 0);
  upper(D, ox - W / 2 + o, oz, Math.PI / 2); lower(D, ox - W / 2 + o, oz, Math.PI / 2);
  upper(D, ox + W / 2 - o, oz, -Math.PI / 2); lower(D, ox + W / 2 - o, oz, -Math.PI / 2);
  // the outside of the front wall (the camera looks at it from above)
  plane(W + 1.2, H, wt, 2, ox, H / 2, oz + D / 2 + 0.6 + 0.012, Math.PI, 0);
  return out;
}
