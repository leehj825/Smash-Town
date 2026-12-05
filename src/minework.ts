import { bi } from './i18n';
import type { Game } from './game';
import { MINE } from './mine';

export type MineHit = { id: 'vein' | 'office'; x: number; z: number; i: number };
const CAP = 8, RESPAWN = 90, MINE_T = 2.2;

/**
 * Silverhollow's mine: it is dark beyond the portal (a flashlight beam follows you), blue ore veins line the hall (F to pick, 2 s, carry up to 8),
 * and the Ore Office at the east end buys the ore. Veins grow back after 90 s.
 */
export class MineWork {
  private dark: HTMLDivElement;
  private cool: number[] = [];
  private mining: { i: number; t: number } | null = null;
  ore = 0;
  sold = 0;
  private told = false;

  constructor(private G: Game) {
    this.dark = document.createElement('div');
    this.dark.id = 'mine-dark';
    this.dark.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:3;display:none;background:radial-gradient(circle at 50% 56%, rgba(0,0,0,0) 6%, rgba(2,3,8,.55) 17%, rgba(2,3,8,.96) 36%)';
    document.body.appendChild(this.dark);
    this.ore = (G.save.flags ?? {}).mineOre ?? 0;
    this.cool = (G.world.out?.mountain.mine.veins ?? []).map(() => 0);
  }

  get inMine(): boolean { const G = this.G; return G.outskirts?.zone === 'mountain' && G.focusX < MINE.portalX + 8; }
  get veinCount(): number { return this.cool.length; }

  near(): MineHit | null {
    const G = this.G, m = G.world.out?.mountain.mine;
    if (!m || !this.inMine || G.inside || !G.onFoot) return null;
    const p = G.humans.player;
    if (Math.hypot(m.office.x - p.x, m.office.z + 5 - p.z) < 4.2) return { id: 'office', x: m.office.x, z: m.office.z, i: -1 };
    for (let i = 0; i < m.veins.length; i++) { const v = m.veins[i]; if (this.cool[i] <= 0 && Math.hypot(v.x - p.x, v.z - p.z) < 3) return { id: 'vein', x: v.x, z: v.z, i }; }
    return null;
  }

  prompt(h: MineHit): string {
    if (h.id === 'office') return this.ore > 0 ? bi(`[F] Sell ${this.ore} ore at the Ore Office`, `[F] 광석 ${this.ore}개를 사무소에 팔기`) : bi('Ore Office: bring blue ore from the veins', '광석 사무소: 광맥에서 푸른 광석을 캐 오세요');
    return this.mining ? bi('Picking...', '캐는 중...') : this.ore >= CAP ? bi('Your bag is full - sell at the Ore Office', '가방이 가득 찼어요 - 광석 사무소에서 파세요') : bi(`[F] Pick the ore (${this.ore}/${CAP})`, `[F] 광석 캐기 (${this.ore}/${CAP})`);
  }

  act(h: MineHit): void {
    const G = this.G, f = (G.save.flags ??= {});
    if (h.id === 'office') {
      if (this.ore <= 0) { G.hud.toast(bi('Bring some ore first.', '먼저 광석을 가져오세요.'), 2000); return; }
      const n = this.ore, cash = G.scaled(n * 48 + (n >= CAP ? 120 : 0), 0.5);
      this.ore = 0; f.mineOre = 0; this.sold += n; G.saveDirty = true;
      G.addCash(cash, 'other'); G.audio.cash(); G.progress.add('quests');
      G.popups.spawn(h.x, 3, h.z + 6, bi(`Sold ${n} ore! +$${cash}`, `광석 ${n}개 판매! +$${cash}`), '#7ec8ff');
      G.flushSave(); return;
    }
    if (this.mining || this.ore >= CAP) { if (this.ore >= CAP) G.hud.toast(bi('Your bag is full.', '가방이 가득 찼어요.'), 1800); return; }
    this.mining = { i: h.i, t: 0 };
  }

  update(dt: number): void {
    const G = this.G, m = G.world.out?.mountain.mine;
    if (!m) return;
    const inside = this.inMine;
    this.dark.style.display = inside && G.state === 'play' && !G.inside ? 'block' : 'none';
    if (inside && !this.told) { this.told = true; G.hud.toast(bi('Silverhollow: an abandoned mine town. Dark... follow your flashlight.', '실버할로: 버려진 광산 마을. 어두워요... 손전등 불빛을 따라가세요.'), 3600); (G.save.flags ??= {}).reachedMine = 1; G.saveDirty = true; }
    if (!inside) this.told = false;
    for (let i = 0; i < this.cool.length; i++) {
      if (this.cool[i] > 0) { this.cool[i] -= dt; if (this.cool[i] <= 0) m.veins[i].mesh.visible = true; }
    }
    const k = this.mining;
    if (k) {
      k.t += dt;
      const v = m.veins[k.i], p = G.humans.player;
      if (!inside || Math.hypot(v.x - p.x, v.z - p.z) > 3.6) this.mining = null;
      else if (k.t >= MINE_T) {
        this.mining = null; this.ore++; this.cool[k.i] = RESPAWN; v.mesh.visible = false;
        (G.save.flags ??= {}).mineOre = this.ore; G.saveDirty = true;
        G.popups.spawn(v.x, 2.4, v.z, bi(`+1 ore (${this.ore}/${CAP})`, `광석 +1 (${this.ore}/${CAP})`), '#7ec8ff');
      }
    }
  }
}
