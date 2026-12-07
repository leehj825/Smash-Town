import { Beacon } from './beacon';
import { bi } from './i18n';
import type { Game } from './game';
import { rand01 } from './rng';

export type GoodId = 'spice' | 'parts' | 'shells' | 'contraband';
export const GOODS: Record<GoodId, { en: string; ko: string; base: number }> = {
  spice: { en: 'Desert spice', ko: '사막 향신료', base: 100 },
  parts: { en: 'Machine parts', ko: '기계 부품', base: 120 },
  shells: { en: 'Shell crafts', ko: '조개 공예품', base: 90 },
  contraband: { en: 'Smuggled goods', ko: '밀수품', base: 190 },
};
const IDS: GoodId[] = ['spice', 'parts', 'shells', 'contraband'];
export type TradeHit = { i: number; x: number; z: number };

/**
 * Cargo trading between the three new regions. Each trading post sells one crate type cheap and pays a premium for the other two
 * (prices wobble from day to day). Press F at a post: carrying goods the post buys sells them all, otherwise it buys one crate of its own
 * good. You can carry 8 crates on foot, 20 when a pickup, van or food truck is parked beside you. The profit total is saved.
 */
export class Trade {
  private beacons: Beacon[] = [];
  profit = 0;

  constructor(private G: Game) {
    this.profit = (G.save.flags ?? {}).tradeProfit ?? 0;
    G.world.out?.regions.forEach((r) => { for (const m of r.markets ?? []) { const b = new Beacon(0xffb347, 2.6); b.setPosition(m.x, m.z); b.visible = false; G.scene.add(b.group); this.beacons.push(b); } });
  }

  private get posts() { return this.G.outskirts?.region?.markets ?? []; }
  private get flags(): Record<string, number> { return (this.G.save.flags ??= {}); }
  carried(g: GoodId): number { return this.flags['gd_' + g] ?? 0; }
  get load(): number { return IDS.reduce((n, g) => n + this.carried(g), 0); }
  get capacity(): number {
    const G = this.G, p = G.humans.player;
    return G.vehicles.some((v) => (v.kind === 'pickup' || v.kind === 'van' || v.kind === 'foodtruck') && Math.hypot(v.x - p.x, v.z - p.z) < 14) ? 20 : 8;
  }

  /** Price per crate at a post (day-to-day wobble): what the post charges for its own good, or pays for another. */
  private mult(post: string, g: GoodId): number { return 1 + 0.2 * Math.sin(this.G.clock.day * 1.7 + [...post].reduce((s, c) => s + c.charCodeAt(0), 0) * 0.37 + IDS.indexOf(g) * 3.3); }
  buyPrice(post: string, g: GoodId): number { return Math.round(GOODS[g].base * 0.45 * this.mult(post, g)); }
  sellPrice(post: string, g: GoodId): number { return Math.round(GOODS[g].base * 1.25 * this.mult(post, g)); }

  near(): TradeHit | null {
    const G = this.G;
    if (G.inside || !G.onFoot) return null;
    const p = G.humans.player, ms = this.posts;
    for (let i = 0; i < ms.length; i++) if (Math.hypot(ms[i].x - p.x, ms[i].z - p.z) < 4.6) return { i, x: ms[i].x, z: ms[i].z };
    return null;
  }

  /** Phone, at a trading post: buy a crate of smuggled goods from the back door. Pays best at another post, but a sale can be raided (one in five). */
  smuggle(): boolean {
    const G = this.G, h = this.near();
    if (!h) { G.hud.toast(bi('Stand at a trading post first: the contact only meets you at the back door.', '먼저 교역소에 서 있어요: 접선은 뒷문에서만 해요.'), 2600); return false; }
    if (this.load >= this.capacity) { G.hud.toast(bi(`You cannot carry more (${this.capacity}).`, `더 못 실어요 (${this.capacity}).`), 2200); return false; }
    const price = this.buyPrice(this.posts[h.i].id, 'contraband');
    if (!G.pay(price)) return false;
    this.flags['gd_contraband'] = this.carried('contraband') + 1; G.saveDirty = true;
    G.popups.spawn(h.x, 3, h.z, bi(`+1 ${GOODS.contraband.en} (${this.load}/${this.capacity})`, `+1 ${GOODS.contraband.ko} (${this.load}/${this.capacity})`), '#c46bff');
    return true;
  }

  private sellable(post: { id: string; sells: GoodId }): GoodId[] { return IDS.filter((g) => g !== post.sells && this.carried(g) > 0); }

  prompt(h: TradeHit): string {
    const m = this.posts[h.i], sell = this.sellable(m);
    if (sell.length) {
      const total = sell.reduce((s, g) => s + this.sellPrice(m.id, g) * this.carried(g), 0);
      return bi(`[F] Sell ${sell.map((g) => `${this.carried(g)} ${GOODS[g].en}`).join(' + ')}: $${total}`, `[F] 판매 ${sell.map((g) => `${GOODS[g].ko} ${this.carried(g)}개`).join(' + ')}: $${total}`);
    }
    const g = m.sells;
    return bi(`[F] Buy a crate of ${GOODS[g].en} - $${this.buyPrice(m.id, g)}  (carrying ${this.load}/${this.capacity}; other posts pay about $${Math.round(GOODS[g].base * 1.25)})`, `[F] ${GOODS[g].ko} 한 상자 구입 - $${this.buyPrice(m.id, g)}  (적재 ${this.load}/${this.capacity}, 다른 거래소는 약 $${Math.round(GOODS[g].base * 1.25)}에 사요)`);
  }

  act(h: TradeHit): void {
    const G = this.G, m = this.posts[h.i], f = this.flags, sell = this.sellable(m);
    if (sell.length && sell.includes('contraband') && rand01() < 0.2) {            // a raid: the smuggled goods are seized
      f['gd_contraband'] = 0; G.saveDirty = true;
      while (G.stars < 2) G.addHeat(30);
      G.hud.toast(bi('A raid! The smuggled goods are seized and the police are on you.', '단속이에요! 밀수품을 압수당하고 경찰이 쫓아와요.'), 3600);
      G.bus.emit({ type: 'theft', x: h.x, z: h.z });
      return;
    }
    if (sell.length) {
      let total = 0, boughtFor = 0;
      for (const g of sell) { const n = this.carried(g); total += n * this.sellPrice(m.id, g); boughtFor += n * Math.round(GOODS[g].base * 0.45); f['gd_' + g] = 0; }
      G.addCash(total, 'other'); G.audio.cash(); G.progress.add('quests');
      const gain = Math.max(0, total - boughtFor); this.profit += gain; f.tradeProfit = this.profit; G.saveDirty = true;
      G.popups.spawn(h.x, 3.2, h.z, bi(`Sold! +$${total}`, `판매! +$${total}`), '#ffb347');
      G.flushSave();
      return;
    }
    const g = m.sells;
    if (this.load >= this.capacity) { G.hud.toast(bi(`You cannot carry more (${this.capacity}). Park a pickup or van beside you for 20.`, `더 못 실어요 (${this.capacity}). 픽업이나 밴을 옆에 세우면 20개까지 가능해요.`), 2800); return; }
    const price = this.buyPrice(m.id, g);
    if (!G.pay(price)) return;
    f['gd_' + g] = this.carried(g) + 1; G.saveDirty = true;
    G.popups.spawn(h.x, 3, h.z, bi(`+1 ${GOODS[g].en} (${this.load}/${this.capacity})`, `+1 ${GOODS[g].ko} (${this.load}/${this.capacity})`), '#ffb347');
  }

  markers(): { x: number; z: number; color: string }[] {
    return this.posts.map((m) => ({ x: m.x, z: m.z, color: '#ffb347' }));
  }

  update(dt: number): void {
    const near = this.near();
    this.beacons.forEach((b) => { b.update(dt); b.visible = false; });
    const z = this.G.outskirts?.region;
    if (!z) return;
    let k = 0;
    for (const r of this.G.world.out?.regions ?? []) { for (const _m of r.markets ?? []) { void _m; if (r === z) this.beacons[k].visible = !near; k++; } }
  }
}
