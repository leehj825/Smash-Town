import * as THREE from 'three';
import { bi } from './i18n';
import type { Game } from './game';
import { hillHeight } from './world';
import { REGIONS } from './regiondefs';

type Spot = { x: number; z: number };
const CELL = 40;
const FOG_W = 3;      // 32 columns per flag word
const FOG_ROWS = 16;

const VISTAS: { id: string; en: string; ko: string; r: number }[] = [
  { id: 'church', en: 'Church hill view', ko: '교회 언덕 전망', r: 12 },
  { id: 'pass', en: 'Pine Pass', ko: '솔고개', r: 14 },
  { id: 'lookout', en: 'Lookout Hill summit', ko: '전망 언덕 정상', r: 8 },
  { id: 'mill', en: 'The old windmill', ko: '오래된 풍차', r: 12 },
  { id: 'green', en: 'Willow Creek green', ko: '버들개울 마을 광장', r: 14 },
  { id: 'lake', en: 'Mirror Lake shore', ko: '거울 호수 물가', r: 12 },
  { id: 'camp', en: 'The campsite fire', ko: '캠핑장 모닥불', r: 10 },
  { id: 'slope', en: 'Frost Slope summit', ko: '서리 슬로프 정상', r: 8 },
  { id: 'ice', en: 'The frozen lake', ko: '얼어붙은 호수', r: 14 },
  { id: 'lodge', en: 'Frostpeak Lodge', ko: '서리봉 산장', r: 12 },
  { id: 'stars', en: 'The Milky Way (clear night, at the campsite)', ko: '은하수 (맑은 밤, 캠핑장)', r: 0 },
  { id: 'canyon', en: 'Redrock Canyon overlook', ko: '붉은바위 협곡 전망', r: 14 },
  { id: 'oasis', en: 'Dusty Oasis', ko: '더스티 오아시스', r: 12 },
  { id: 'tower', en: 'Eastfield control tower', ko: '이스트필드 관제탑', r: 14 },
  { id: 'runwayend', en: 'The far end of the runway', ko: '활주로 끝', r: 14 },
  { id: 'lighthouse', en: 'Coral Isles lighthouse', ko: '산호 섬 등대', r: 12 },
  { id: 'campisle', en: 'Camp Island', ko: '캠프 섬', r: 12 },
  { id: 'wreck', en: 'Wreck Cove', ko: '난파선 해변', r: 14 },
];
/** Spots in the newer regions (chests and viewpoints); the chests' `zone` index also scales the payout. */
const REGION_CHESTS: [number, number, number][] = [
  [545, -690, 3], [640, -400, 3], [120, -420, 3],
  [700, 520, 4], [1100, 330, 4], [1380, 330, 4],
  [660, 995, 5], [205, 1085, 5], [420, 780, 5],
];
const REGION_VISTAS: Record<string, [number, number]> = {
  canyon: [520, -648], oasis: [345, -134], tower: [1010, 453], runwayend: [1425, 565], lighthouse: [352, 965], campisle: [640, 1010], wreck: [236, 1080],
};
const RF_CELL = 40;

/**
 * Exploration beyond the tunnels:
 *  - 14 hidden treasure chests (valley 5, country 6, Frostpeak 3), found by walking or driving over them; a glint toast and a minimap blip help within 55 m;
 *  - a scenery codex of 10 viewpoints (arrive and it is added; each pays a little, all of them pay a bonus);
 *  - fog of war on the big map: the area beyond the first tunnel is dark until you have been near it (cells of 40 m, saved).
 */
export class Explore {
  readonly group = new THREE.Group();
  readonly chests: { x: number; z: number; y: number; mesh: THREE.Object3D; zone: number }[] = [];
  readonly vistas: { id: string; x: number; z: number; r: number; en: string; ko: string }[] = [];
  private fog: Uint32Array;
  private fogV = 0;
  private fogCanvas: HTMLCanvasElement | null = null;
  private fogKey = '';
  private hinted = new Set<number>();
  private t = 0;
  private x0 = 0;
  private z0 = 0;
  /** Fog grids of the newer regions (one bit per 40 m cell, saved as flags fr<region>_<word>). */
  private rg = REGIONS.map((r, k) => { const cols = Math.ceil((r.x1 - r.x0) / RF_CELL), rows = Math.ceil((r.z1 - r.z0) / RF_CELL), wpr = Math.ceil(cols / 32); return { id: r.id as string, x0: r.x0, z0: r.z0, cols, rows, wpr, k, bits: new Uint32Array(rows * wpr) }; });

  constructor(private G: Game) {
    G.scene.add(this.group);
    const out = G.world.out;
    this.fog = new Uint32Array(FOG_ROWS * FOG_W);
    if (!out) return;
    this.x0 = out.mini.x0; this.z0 = out.mini.z0;
    const f = G.save.flags ?? {};
    for (let i = 0; i < this.fog.length; i++) this.fog[i] = (f[`fg${i}`] ?? 0) >>> 0;
    for (const g of this.rg) for (let i = 0; i < g.bits.length; i++) g.bits[i] = (f[`fr${g.k}_${i}`] ?? 0) >>> 0;
    const free = (s: Spot, near = 0): Spot => {
      const w = G.world;
      for (let r = near; r < 60; r += 2) for (let a = 0; a < 10; a++) {
        const x = s.x + Math.cos(a * 0.63) * r, z = s.z + Math.sin(a * 0.63) * r;
        if (!w.boxes.some((b) => x > b.minX - 1.2 && x < b.maxX + 1.2 && z > b.minZ - 1.2 && z < b.maxZ + 1.2) && !w.circles.some((c) => Math.hypot(c.x - x, c.z - z) < c.r + 1.2)) return { x, z };
      }
      return s;
    };
    const c = out.country, m = out.mountain;
    const lake = out.waters.find((w) => w.r > 40)!;
    const anchors: [Spot, number][] = [
      ...out.hideouts.map((h): [Spot, number] => [{ x: h.x + 6, z: h.z + 5 }, 0]),
      [{ x: c.lookout.x + 4, z: c.lookout.z + 3 }, 1], [{ x: c.mill.x - 7, z: c.mill.z + 8 }, 1], [{ x: lake.x + lake.r + 14, z: lake.z - 30 }, 1],
      [{ x: -1700, z: 190 }, 1], [{ x: -1600, z: 440 }, 1], [{ x: -1985, z: 250 }, 1],
      [{ x: m.top.x + 4, z: m.top.z - 3 }, 2], [{ x: -2540, z: 395 }, 2], [{ x: -2700, z: 420 }, 2],
    ];
    for (const [x, z, zone] of REGION_CHESTS) anchors.push([{ x, z }, zone]);
    const mat = new THREE.MeshStandardMaterial({ color: 0x8b5a2b, roughness: 0.8 }), gold = new THREE.MeshStandardMaterial({ color: 0xffd23a, roughness: 0.4, metalness: 0.6, emissive: 0x553300, emissiveIntensity: 0.6 });
    for (const [a, zone] of anchors) {
      const p = free(a);
      const y = hillHeight(G.world, p.x, p.z);
      const g = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.6, 0.7), mat); body.position.y = 0.3;
      const lid = new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.25, 0.74), gold); lid.position.y = 0.72;
      g.add(body, lid); g.position.set(p.x, y, p.z); g.rotation.y = (p.x * 7) % 3;
      g.visible = false;
      this.group.add(g);
      this.chests.push({ x: p.x, z: p.z, y, mesh: g, zone });
    }
    const hide = out.hideouts[0];
    const spots: Record<string, Spot> = {
      church: { x: hide.x - 8, z: hide.z + 4 }, pass: { x: -945, z: out.tz - 11 }, lookout: { x: c.lookout.x, z: c.lookout.z }, mill: { x: c.mill.x + 8, z: c.mill.z + 6 },
      green: { x: -1420, z: 262 }, lake: { x: lake.x + lake.r + 3, z: lake.z + 20 }, camp: { x: c.camp.x + 3, z: c.camp.z }, slope: { x: m.top.x, z: m.top.z },
      ice: { x: -2540, z: 468 }, lodge: { x: -2680, z: 520 }, stars: { x: c.camp.x, z: c.camp.z },
    };
    for (const [id, [x, z]] of Object.entries(REGION_VISTAS)) spots[id] = { x, z };
    for (const v of VISTAS) this.vistas.push({ ...v, ...spots[v.id] });
  }

  // ---- treasure
  private mask(): number { return this.G.save.flags?.treasure ?? 0; }
  get found(): number { let n = 0, m = this.mask(); while (m) { n += m & 1; m >>>= 1; } return n; }
  get total(): number { return this.chests.length; }
  private vmask(): number { return this.G.save.flags?.vista ?? 0; }
  get seen(): number { let n = 0, m = this.vmask(); while (m) { n += m & 1; m >>>= 1; } return n; }
  get vistaTotal(): number { return this.vistas.length; }

  /** Treasure blips for the minimaps: only the ones close by and not yet found. */
  markers(): { x: number; z: number; color: string }[] {
    const G = this.G, m = this.mask();
    return this.chests.filter((c, i) => !(m & (1 << i)) && Math.hypot(c.x - G.focusX, c.z - G.focusZ) < 55).map((c) => ({ x: c.x, z: c.z, color: '#ffd23a' }));
  }

  update(dt: number): void {
    const G = this.G;
    if (!G.world.out || G.state !== 'play') return;
    this.t += dt;
    const zone = G.outskirts?.zone ?? 'city';
    if (zone === 'city' || G.inside) return;
    const px = G.focusX, pz = G.focusZ;
    // fog of war
    let changed = false;
    for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) {
      if (dx * dx + dz * dz > 5) continue;
      const cx = Math.floor((px - this.x0) / CELL) + dx, cz = Math.floor((pz - this.z0) / CELL) + dz;
      if (cx < 0 || cz < 0 || cz >= FOG_ROWS || cx >= FOG_W * 32) continue;
      const w = cz * FOG_W + (cx >> 5), bit = 1 << (cx & 31);
      if (!(this.fog[w] & bit)) { this.fog[w] = (this.fog[w] | bit) >>> 0; (G.save.flags ??= {})[`fg${w}`] = this.fog[w]; changed = true; }
    }
    const rg = this.rg.find((q) => q.id === zone);
    if (rg) {
      for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) {
        if (dx * dx + dz * dz > 5) continue;
        const cx = Math.floor((px - rg.x0) / RF_CELL) + dx, cz = Math.floor((pz - rg.z0) / RF_CELL) + dz;
        if (cx < 0 || cz < 0 || cz >= rg.rows || cx >= rg.cols) continue;
        const w = cz * rg.wpr + (cx >> 5), bit = 1 << (cx & 31);
        if (!(rg.bits[w] & bit)) { rg.bits[w] = (rg.bits[w] | bit) >>> 0; (G.save.flags ??= {})[`fr${rg.k}_${w}`] = rg.bits[w]; changed = true; }
      }
    }
    if (changed) { this.fogV++; G.saveDirty = true; }
    // chests
    const f = (G.save.flags ??= {});
    const tm = f.treasure ?? 0;
    this.chests.forEach((c, i) => {
      const d = Math.hypot(c.x - px, c.z - pz);
      const got = !!(tm & (1 << i));
      c.mesh.visible = !got && d < 120;
      if (got) return;
      c.mesh.rotation.y += dt * 0.6;
      if (d < 45 && !this.hinted.has(i)) { this.hinted.add(i); G.hud.toast(bi('Something glints nearby...', '근처에서 뭔가 반짝여요...'), 2000); }
      if (d > 90) this.hinted.delete(i);
      if (d < 2.4) {
        f.treasure = tm | (1 << i); G.saveDirty = true;
        const cash = G.scaled(180 + c.zone * 90, 0.5);
        G.addCash(cash, 'other'); G.audio.cash();
        G.popups.spawn(c.x, c.y + 2.2, c.z, bi(`Treasure! +$${cash}`, `보물 상자! +$${cash}`), '#ffd23a');
        G.hud.toast(bi(`Treasure chests ${this.found}/${this.total}`, `보물 상자 ${this.found}/${this.total}`), 2600);
        if (this.found >= this.total) { G.addCash(G.scaled(2500, 0.5), 'other'); G.hud.toast(bi('All treasure found! A bonus for the true explorer.', '보물을 모두 찾았어요! 진짜 탐험가에게 보너스!'), 4200); }
        G.progress.add('quests');
        G.flushSave();
      }
    });
    // scenery codex
    const vm = f.vista ?? 0;
    this.vistas.forEach((v, i) => {
      if (v.r <= 0 || vm & (1 << i) || Math.hypot(v.x - px, v.z - pz) > v.r) return;
      this.award(i);
    });
  }

  /** Add one scenery-codex entry (also used by entries that need more than arriving, like the stars). Returns false if already seen. */
  award(i: number): boolean {
    const G = this.G, f = (G.save.flags ??= {}), v = this.vistas[i];
    if (!v || (f.vista ?? 0) & (1 << i)) return false;
    {
      f.vista = (f.vista ?? 0) | (1 << i); G.saveDirty = true;
      const cash = G.scaled(110, 0.5);
      G.addCash(cash, 'other');
      G.popups.spawn(v.x, 3, v.z, bi(`Scenery: ${v.en} +$${cash}`, `풍경: ${v.ko} +$${cash}`), '#7ec8ff');
      G.hud.toast(bi(`Scenery codex ${this.seen}/${this.vistaTotal}: ${v.en}`, `풍경 도감 ${this.seen}/${this.vistaTotal}: ${v.ko}`), 3000);
      if (this.seen >= this.vistaTotal) { G.addCash(G.scaled(1500, 0.5), 'other'); G.hud.toast(bi('Scenery codex complete! A bonus for your travels.', '풍경 도감 완성! 여행 보너스!'), 4200); }
      G.flushSave();
    }
    return true;
  }

  /** Is the spot (in the region beyond the first tunnel) already uncovered? */
  revealed(x: number, z: number): boolean {
    for (const g of this.rg) {
      if (x < g.x0 || z < g.z0 || x >= g.x0 + g.cols * RF_CELL || z >= g.z0 + g.rows * RF_CELL) continue;
      const cx = Math.floor((x - g.x0) / RF_CELL), cz = Math.floor((z - g.z0) / RF_CELL);
      return !!(g.bits[cz * g.wpr + (cx >> 5)] & (1 << (cx & 31)));
    }
    const cx = Math.floor((x - this.x0) / CELL), cz = Math.floor((z - this.z0) / CELL);
    if (cx < 0 || cz < 0 || cz >= FOG_ROWS || cx >= FOG_W * 32) return true;
    return !!(this.fog[cz * FOG_W + (cx >> 5)] & (1 << (cx & 31)));
  }
  get revealedCells(): number { let n = 0; for (const w of this.fog) { let m = w; while (m) { n += m & 1; m >>>= 1; } } return n; }

  /** Fog over the big map's region part (everything west of the city that you have not been near yet). */
  drawFog(c: CanvasRenderingContext2D, X: (x: number) => number, Z: (z: number) => number, MM: number): void {
    const out = this.G.world.out;
    if (!out) return;
    const reg = out.mini;
    const wpx = c.canvas.width, hpx = c.canvas.height;
    const key = `${wpx}x${hpx}:${this.fogV}`;
    if (!this.fogCanvas || this.fogKey !== key) {
      const fc = this.fogCanvas ?? document.createElement('canvas');
      fc.width = wpx; fc.height = hpx;
      const g = fc.getContext('2d')!;
      g.clearRect(0, 0, wpx, hpx);
      // dark over the region part only (x from the map's west edge up to the city's edge)
      g.fillStyle = 'rgba(14,20,28,0.9)';
      g.fillRect(X(reg.x0), Z(reg.z0), (-this.G.world.minimap.pad - reg.x0) * MM, reg.canvas.height);
      for (const r of REGIONS) g.fillRect(X(r.x0), Z(r.z0), (r.x1 - r.x0) * MM, (r.z1 - r.z0) * MM);   // the newer regions are dark until visited
      g.globalCompositeOperation = 'destination-out';
      for (const rg of this.rg) for (let cz = 0; cz < rg.rows; cz++) for (let cx = 0; cx < rg.cols; cx++) {
        if (!(rg.bits[cz * rg.wpr + (cx >> 5)] & (1 << (cx & 31)))) continue;
        const x = rg.x0 + (cx + 0.5) * RF_CELL, z = rg.z0 + (cz + 0.5) * RF_CELL;
        const gr = g.createRadialGradient(X(x), Z(z), RF_CELL * 0.35 * MM, X(x), Z(z), RF_CELL * 0.95 * MM);
        gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = gr; g.beginPath(); g.arc(X(x), Z(z), RF_CELL * 0.95 * MM, 0, Math.PI * 2); g.fill();
      }
      for (let cz = 0; cz < FOG_ROWS; cz++) for (let cx = 0; cx < FOG_W * 32; cx++) {
        if (!(this.fog[cz * FOG_W + (cx >> 5)] & (1 << (cx & 31)))) continue;
        const x = this.x0 + (cx + 0.5) * CELL, z = this.z0 + (cz + 0.5) * CELL;
        const gr = g.createRadialGradient(X(x), Z(z), CELL * 0.35 * MM, X(x), Z(z), CELL * 0.95 * MM);
        gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = gr; g.beginPath(); g.arc(X(x), Z(z), CELL * 0.95 * MM, 0, Math.PI * 2); g.fill();
      }
      g.globalCompositeOperation = 'source-over';
      this.fogCanvas = fc; this.fogKey = key;
    }
    c.drawImage(this.fogCanvas, 0, 0);
  }
}
