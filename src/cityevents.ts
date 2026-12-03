import type { Game } from './game';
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

  constructor(private game: Game) {}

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
    if (k === 'none') return;
    if (k === 'market') {
      const l = G.world.lots.find((q) => q.district === 'plaza');
      if (l) G.humans.gather((l.x0 + l.x1) / 2, (l.z0 + l.z1) / 2, 60, 18, 3);
    } else if (k === 'drill') {
      const r = G.interiors.rooms.find((q) => q.id === 'firehouse');
      if (r) G.humans.gather(r.door.x, r.door.z, 80, 14, 3);
    } else if (k === 'marathon' && !G.driving) {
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
