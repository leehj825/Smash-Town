import type { Game } from './game';
import type { Human } from './humans';
import { bi } from './i18n';

interface Def { en: string; ko: string; hp: number; scale: number; atk: number; shield: boolean; gun: boolean; rage: 'enrage' | 'summon' | 'gunmen' | 'both'; bonus: number }

/** One boss for each gang block, each fought a different way. */
const DEFS: Def[] = [
  { en: 'Big Red', ko: '빅 레드', hp: 320, scale: 1.22, atk: 0.45, shield: false, gun: false, rage: 'enrage', bonus: 600 },
  { en: 'Madam Violet', ko: '마담 바이올렛', hp: 230, scale: 1.05, atk: 0.55, shield: true, gun: false, rage: 'summon', bonus: 700 },
  { en: 'Greenfinger', ko: '그린핑거', hp: 190, scale: 1.0, atk: 0.8, shield: false, gun: true, rage: 'gunmen', bonus: 800 },
  { en: 'The Don', ko: '더 돈', hp: 430, scale: 1.15, atk: 0.4, shield: true, gun: false, rage: 'both', bonus: 1500 },
];

/**
 * Boss gangs. When you have beaten a crew, its boss steps out before the block is yours: Big Red (a huge brute who swings harder when hurt), Madam Violet
 * (behind a shield; when it breaks she calls two quick fighters), Greenfinger (a gunman who calls two more at half health) and the Mafia's Don (a shield,
 * and a pair of gunmen when it breaks). A boss is fought once; the block is taken when they go down. If you walk away the boss waits for you.
 */
export class Bosses {
  private fighting = new Set<number>();
  private boss: { i: number; h: Human; phase: number } | null = null;
  /** Bosses beaten (for the tests). */
  beaten = 0;

  constructor(private game: Game) {}

  defeated(i: number): boolean { return (this.game.save.flags?.['boss' + i] ?? 0) > 0; }
  isFighting(i: number): boolean { return this.fighting.has(i); }
  get current(): { i: number; name: string; hp: number; max: number } | null {
    const b = this.boss;
    return b && b.h.active ? { i: b.i, name: bi(DEFS[b.i].en, DEFS[b.i].ko), hp: Math.max(0, b.h.hp), max: b.h.maxHp } : null;
  }

  /** The crew is down: true if a boss has stepped out instead of the block being taken. */
  intercept(i: number): boolean {
    const G = this.game;
    if (!DEFS[i] || this.defeated(i)) return false;
    if (this.fighting.has(i)) {
      // the boss is down
      this.fighting.delete(i);
      (G.save.flags ??= {})['boss' + i] = 1; G.saveDirty = true;
      this.beaten++;
      const d = DEFS[i], pay = G.scaled(d.bonus, 1);
      G.addCash(pay, 'other');
      G.popups.spawn(G.focusX, 3, G.focusZ, bi(`${d.en} is down! +$${pay}`, `${d.ko} 쓰러뜨림! +$${pay}`), '#ffd23a');
      this.boss = null;
      return false;
    }
    this.fighting.add(i);
    // the beaten crew is helped away: there are only six gang places, and the boss will want two for his people
    const z = G.gangs.zones[i];
    for (const m of z.members) G.humans.removeGangLater(m);
    z.members = [];
    if (!this.spawn(i)) { this.fighting.delete(i); (G.save.flags ??= {})['boss' + i] = 1; return false; }   // (no room for a boss: the block is simply taken)
    return true;
  }

  /** Put the boss of block `i` on its turf (alone if the crew has gone). */
  spawn(i: number): boolean {
    const G = this.game, z = G.gangs.zones[i], d = DEFS[i];
    const h = G.humans.spawnGang(z.x, z.z, z.color, true);
    if (!h) return false;
    h.hp = h.maxHp = d.hp; h.scale = d.scale; h.atkScale = d.atk; h.shot = false; h.shooter = d.gun; h.riot = d.shield; h.hostile = true; h.weapon = 1;
    z.members.push(h);
    this.boss = { i, h, phase: 0 };
    G.hud.toast(bi(`${d.en}, the boss of ${z.name}, steps out!`, `${z.nameKo}의 두목 ${d.ko}가 나타났어요!`), 3600);
    G.audio.tink();
    return true;
  }

  private minions(n: number, gun: boolean): void {
    const G = this.game, b = this.boss!, z = G.gangs.zones[b.i];
    for (let k = 0; k < n; k++) {
      const m = G.humans.spawnGang(b.h.x + (k ? 2.5 : -2.5), b.h.z + 1.5, z.color, true);
      if (!m) continue;
      m.hp = m.maxHp = 55; m.hostile = true; m.shooter = gun; m.shot = false; m.riot = false;
      z.members.push(m);
    }
  }

  update(_dt: number): void {
    const b = this.boss, G = this.game;
    if (!b) return;
    if (!b.h.active || !b.h.gang) { this.boss = null; return; }   // (walked away: the crew was taken off the street)
    if (b.phase === 0 && b.h.hp > 0 && b.h.hp <= b.h.maxHp * 0.5) {
      b.phase = 1;
      const d = DEFS[b.i];
      G.audio.tink();
      if (d.rage === 'enrage') { b.h.atkScale = 0.26; b.h.cd = Math.min(b.h.cd, 0.3); G.hud.toast(bi(`${d.en} is furious!`, `${d.ko}가 분노했어요!`), 2600); }
      else if (d.rage === 'summon') { b.h.riot = false; this.minions(2, false); G.hud.toast(bi(`${d.en}'s shield breaks and she calls her people!`, `${d.ko}의 방패가 깨지고 부하를 불러요!`), 2800); }
      else if (d.rage === 'gunmen') { this.minions(2, true); G.hud.toast(bi(`${d.en} calls two gunmen!`, `${d.ko}가 총잡이 둘을 불러요!`), 2800); }
      else { b.h.riot = false; b.h.atkScale = 0.3; this.minions(2, true); G.hud.toast(bi(`The Don's shield breaks and his gunmen step in!`, `돈의 방패가 깨지고 총잡이들이 나서요!`), 2800); }
    }
  }
}
