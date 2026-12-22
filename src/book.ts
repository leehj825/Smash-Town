import type { Game } from './game';
import { VEHICLE_FILES } from './vehiclemodels';
import { bi } from './i18n';

export interface BookEntry { id: string; en: string; ko: string; have: number; total: number; reward: number; paid: boolean }

/**
 * The collection book: a page for everything there is to find in town, filled from what you have already done (fish caught, places and neighbours
 * met, vehicles driven, golden stars, helping out, locked chests, bosses, stunts). A finished page pays a reward once. It lives in the stats panel
 * (the phone's "Collection book" opens it).
 */
export class Book {
  private t = 5;
  constructor(private game: Game) {}

  entries(): BookEntry[] {
    const G = this.game, f = G.save.flags ?? {};
    const n = (keys: string[]) => keys.filter((k) => f[k] > 0).length;
    const mk = (id: string, en: string, ko: string, have: number, total: number, reward: number): BookEntry => ({ id, en, ko, have: Math.min(have, total), total, reward, paid: (f['bk_' + id] ?? 0) > 0 });
    const cars = Object.keys(VEHICLE_FILES).length;
    return [
      mk('fish', 'Fish and finds', '물고기와 낚은 것', n(['fish0', 'fish1', 'fish2', 'fish3']), 4, 400),
      mk('places', 'Places in the notebook', '수첩의 장소', G.townlife.knownShops(), G.townlife.shopTotal(), 1500),
      mk('people', 'Neighbours met', '만난 이웃', G.townlife.knownPeople(), G.townlife.peopleTotal(), 1200),
      mk('cars', 'Vehicles driven', '타 본 탈것', (G.save.seenCars ?? []).length, cars, 2000),
      mk('stars', 'Golden stars', '황금 별', G.collectibles.count, G.collectibles.total, 1500),
      mk('help', 'Ways of helping out', '도와준 일', n(['inc_breakdown', 'inc_puppy', 'inc_thief']), 3, 500),
      mk('chests', 'Locked chests opened', '연 잠긴 상자', G.locks.chests.filter((c) => G.locks.isOpen(c)).length, G.locks.chests.length, 1000),
      mk('bosses', 'Gang bosses beaten', '쓰러뜨린 갱 두목', n(['boss0', 'boss1', 'boss2', 'boss3']), 4, 2500),
      mk('cases', 'Night cases solved', '해결한 밤 사건', n(['case_smuggle', 'case_burglary', 'case_arson']), 3, 900),
      mk('stunts', 'Stunt jumps landed', '성공한 묘기 점프', G.stunts.jumps, 15, 800),
    ];
  }

  /** Total finished pages. */
  get done(): number { return this.entries().filter((e) => e.have >= e.total && e.total > 0).length; }

  /** Pay every page that has just been finished. */
  check(): void {
    const G = this.game;
    for (const e of this.entries()) {
      if (e.paid || e.total <= 0 || e.have < e.total) continue;
      (G.save.flags ??= {})['bk_' + e.id] = 1; G.saveDirty = true;
      const pay = G.scaled(e.reward, 0.4);
      G.addCash(pay, 'other');
      G.audio.cash();
      G.hud.toast(bi(`Book page finished: ${e.en}! +$${pay}`, `도감 완성: ${e.ko}! +$${pay}`), 4200);
    }
  }

  update(dt: number): void {
    if (this.game.state !== 'play') return;
    this.t -= dt;
    if (this.t > 0) return;
    this.t = 5;
    this.check();
  }
}
