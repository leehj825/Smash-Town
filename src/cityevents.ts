import * as THREE from 'three';
import type { Game } from './game';
import { MeshBuilder, paletteMaterial } from './geo';
import { bi } from './i18n';

/**
 * Time-of-day events on the shopping street: a market day (every third day, 9-15h: crowds at the plaza, 10% off at the mart and flower shop),
 * a morning marathon (every fifth day, 7-8h: sprint 300 m on foot during it for a prize) and a fire drill (every seventh day, 14h: the walkers gather
 * near the fire house). The bank also pays 2% interest on savings at every new day (at most $500).
 */
export class CityEvents {
  kind: 'none' | 'market' | 'marathon' | 'drill' = 'none';
  private run = 0;
  private last: { x: number; z: number } | null = null;
  private lastDay = -1;
  /** For the tests. */
  count = { market: 0, marathon: 0, drill: 0, interest: 0 };

  /** The market stalls of the plaza (shown on market day) and the runners' pace saved while the marathon lasts. */
  private stalls: THREE.InstancedMesh | null = null;
  private paces = new Map<unknown, number>();

  constructor(private game: Game) {
    // a stall: a table with goods, four posts and a striped canopy
    const b = new MeshBuilder();
    b.box(2.6, 0.9, 1.2, 0, 0.45, 0, 0x8a6a45);
    for (let i = 0; i < 5; i++) b.box(0.4, 0.22, 0.4, -1.0 + i * 0.5, 1.0, 0, [0xe85a4f, 0xf2a73b, 0x7dc95e, 0xffe36a, 0xd8a0e8][i]);
    for (const sx of [-1.25, 1.25]) for (const sz of [-0.55, 0.55]) b.box(0.08, 2.4, 0.08, sx, 1.2, sz, 0xeeeeee);
    for (let i = 0; i < 6; i++) b.box(0.46, 0.08, 1.5, -1.15 + i * 0.46, 2.45, 0, i % 2 ? 0xffffff : 0xd9453f);
    const lot = game.world.lots.find((q) => q.district === 'plaza');
    if (!lot) return;
    const cx = (lot.x0 + lot.x1) / 2, cz = (lot.z0 + lot.z1) / 2;
    this.stalls = new THREE.InstancedMesh(b.build(), paletteMaterial(), 8);
    const d = new THREE.Object3D();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.2, r = 11.5;
      d.position.set(cx + Math.cos(a) * r, 0.14, cz + Math.sin(a) * r); d.rotation.set(0, -a + Math.PI / 2, 0); d.updateMatrix(); this.stalls.setMatrixAt(i, d.matrix);
    }
    this.stalls.frustumCulled = false; this.stalls.visible = false; this.stalls.castShadow = true;
    game.scene.add(this.stalls);
  }

  get marketDay(): boolean { return this.kind === 'market'; }

  private want(): CityEvents['kind'] {
    const { day, hour } = this.game.clock;
    if (day % 3 === 1 && hour >= 9 && hour < 15) return 'market';
    if (day % 5 === 2 && hour >= 7 && hour < 8) return 'marathon';
    if (day % 7 === 3 && hour >= 14 && hour < 14.6) return 'drill';
    return 'none';
  }

  update(_dt: number): void {
    const G = this.game;
    if (G.state !== 'play') return;
    if (G.clock.day !== this.lastDay) {
      if (this.lastDay >= 0) this.interest();
      this.lastDay = G.clock.day;
    }
    const k = this.want();
    if (k !== this.kind) {
      this.kind = k; this.run = 0; this.last = null;
      if (k === 'market') { this.count.market++; G.hud.toast(bi('Market day on Main Street: crowds at the plaza, 10% off at the mart and flower shop.', '장터 날: 광장이 북적이고 마트와 꽃집이 10% 할인해요.'), 4200); }
      if (k === 'marathon') { this.count.marathon++; G.hud.toast(bi('Morning marathon! Sprint 300 m on foot for a prize.', '아침 마라톤! 걸어서 300m를 달리면 상금을 줘요.'), 4200); }
      if (k === 'drill') { this.count.drill++; G.hud.toast(bi('Fire drill: everyone is walking to the fire house.', '소방 훈련: 모두 소방서 앞으로 모이고 있어요.'), 3600); }
    }
    if (this.stalls) this.stalls.visible = k === 'market';
    if (k !== 'marathon' && this.paces.size) { for (const [h, v] of this.paces) (h as { pathSpeed: number }).pathSpeed = v; this.paces.clear(); }
    if (k === 'none') return;
    if (k === 'market') {
      const l = G.world.lots.find((q) => q.district === 'plaza');
      if (l) G.humans.gather((l.x0 + l.x1) / 2, (l.z0 + l.z1) / 2, 60, 18, 3);
    } else if (k === 'drill') {
      const r = G.interiors.rooms.find((q) => q.id === 'firehouse');
      if (r) G.humans.gather(r.door.x, r.door.z, 80, 14, 3);
    } else if (k === 'marathon') {
      // the town's walkers jog: the others run the marathon too
      for (const h of G.humans.list) {
        if (!h.active || h.role !== 0 || h.named || h.ally || h.buddy || h.leads || this.paces.has(h)) continue;
        if (Math.hypot(h.x - G.focusX, h.z - G.focusZ) > 90) continue;
        this.paces.set(h, h.pathSpeed); h.pathSpeed = 3.6;
      }
    }
    if (k === 'marathon' && !G.driving) {
      const p = G.humans.player;
      if (this.last) { const d = Math.hypot(p.x - this.last.x, p.z - this.last.z); if (d / Math.max(_dt, 1e-3) > 6.5) this.run += d; }
      this.last = { x: p.x, z: p.z };
      if (this.run >= 300) {
        this.run = -1e9;
        const cash = G.scaled(120, 0.4);
        G.addCash(cash, 'other'); G.progress.add('quests');
        G.popups.spawn(p.x, 3.2, p.z, bi(`Marathon finisher! +$${cash}`, `마라톤 완주! +$${cash}`), '#7dff9a');
      }
    }
  }

  /** Savings earn 2% a day (at most $500). */
  interest(): number {
    const G = this.game;
    const bank = Math.floor(G.save.bank ?? 0);
    const gain = Math.min(500, Math.floor(bank * 0.02));
    if (gain < 1) return 0;
    G.save.bank = bank + gain; G.saveDirty = true; this.count.interest++;
    G.hud.toast(bi(`Bank interest: +$${gain} on your savings.`, `은행 이자: 저축에 +$${gain}.`), 3000);
    return gain;
  }
}
