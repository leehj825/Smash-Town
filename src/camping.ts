import { bi } from './i18n';
import type { Game } from './game';

export type CampHit = { id: 'sleep' | 'cook' | 'stars'; x: number; z: number };

/**
 * Camping at the Mirror Lake campsite: sleep in the blue tent (time skips to 7:00, health restored, the game is saved),
 * grill a sausage on the campfire ($4, 50% health) and stargaze on a clear night (21-5h): the Milky Way is a night-only scenery codex entry.
 */
export class Camping {
  private spots: { id: CampHit['id']; x: number; z: number }[] = [];
  private cookT: number | null = null;
  private starT: number | null = null;
  /** For the tests. */
  slept = 0;
  cooked = 0;

  constructor(private G: Game) {
    const c = G.world.out?.country.camp;
    if (!c) return;
    this.spots = [{ id: 'sleep', x: c.x - 3, z: c.z + 6 }, { id: 'cook', x: c.x, z: c.z }, { id: 'stars', x: c.x - 5, z: c.z - 9 }];
  }

  private get night(): boolean { const h = this.G.clock.hour; return (h >= 21 || h < 5) && this.G.weatherKind === 'clear'; }

  near(): CampHit | null {
    const G = this.G;
    if (!this.spots.length || G.outskirts?.zone !== 'country' || G.inside || !G.onFoot) return null;
    const p = G.humans.player;
    for (const s of this.spots) if (Math.hypot(s.x - p.x, s.z - p.z) < (s.id === 'sleep' ? 4.2 : 3.2)) return { id: s.id, x: s.x, z: s.z };
    return null;
  }

  prompt(h: CampHit): string {
    if (h.id === 'sleep') return bi('[F] Sleep in the tent until morning', '[F] 텐트에서 아침까지 자기');
    if (h.id === 'cook') return this.cookT !== null ? bi('Grilling a sausage...', '소시지 굽는 중...') : bi('[F] Grill a sausage - $4 (+50% HP)', '[F] 소시지 굽기 - $4 (체력 +50%)');
    return this.starT !== null ? bi('Looking up...', '하늘을 올려다보는 중...') : this.night ? bi('[F] Lie back and watch the stars', '[F] 누워서 별 보기') : bi('Stargazing: come back on a clear night (21:00-05:00)', '별 보기: 맑은 밤(21~05시)에 다시 오세요');
  }

  act(h: CampHit): void {
    const G = this.G;
    if (h.id === 'sleep') {
      if (G.stars > 0) { G.hud.toast(bi('You cannot sleep with the police after you.', '경찰에 쫓기는 중엔 잘 수 없어요.'), 2200); return; }
      G.fadeThen(() => {
        const pl = G.humans.player;
        if (G.clock.hour >= 7) G.clock.day++;
        G.clock.hour = 7; pl.hp = pl.maxHp; this.slept++;
        G.hud.toast(bi('Good morning! You slept well. Health restored.', '좋은 아침이에요! 푹 잤어요. 체력이 회복됐어요.'), 3000);
        G.flushSave();
      });
    } else if (h.id === 'cook') {
      const pl = G.humans.player;
      if (this.cookT !== null) return;
      if (pl.hp >= pl.maxHp) { G.hud.toast(bi('You are not hungry!', '배고프지 않아요!')); return; }
      if (!G.pay(4)) return;
      this.cookT = 0;
    } else if (this.night && this.starT === null) this.starT = 0;
  }

  update(dt: number): void {
    const G = this.G;
    if (this.cookT !== null) {
      this.cookT += dt;
      const h = this.near();
      if (!h || h.id !== 'cook') this.cookT = null;
      else if (this.cookT >= 2.5) { const pl = G.humans.player; pl.hp = Math.min(pl.maxHp, pl.hp + pl.maxHp * 0.5); this.cookT = null; this.cooked++; G.popups.spawn(h.x, 2.6, h.z, bi('Delicious! +50% HP', '맛있다! 체력 +50%'), '#e8a030'); }
    }
    if (this.starT !== null) {
      this.starT += dt;
      const h = this.near();
      if (!h || h.id !== 'stars' || !this.night) this.starT = null;
      else if (this.starT >= 4) {
        this.starT = null;
        const i = G.explore.vistas.findIndex((v) => v.id === 'stars');
        if (i >= 0 && !G.explore.award(i)) G.hud.toast(bi('A shooting star! Make a wish.', '별똥별이에요! 소원을 빌어요.'), 2600);
      }
    }
  }
}
