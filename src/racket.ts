import type { Game } from './game';
import type { Human } from './humans';
import type { DScript } from './dialogue';
import { bi } from './i18n';
import { rand01 } from './rng';

type Pair = [string, string];

const KEEPERS: Record<string, Pair> = {
  mart: ['Mr. Oh', '오 사장'], books: ['Clerk Ivy', '점원 아이비'], pizza: ['Tony', '토니'], barber: ['Marco', '마르코'],
  flowers: ['Lily', '릴리'], cinema: ['Projectionist Vic', '영사기사 빅'], gym: ['Coach Dee', '디 코치'], karaoke: ['Mama Sun', '선 마마'],
};

/**
 * The mayor's crew shakes down a shop on the shopping street ("protection money"). In the story mode, once the second main chapter is behind
 * you, now and then two of them stand at the door of an open shop. You can stand up to them (a short talk with a choice, then a fight): the shop is
 * safe from then on (5% off, a thank-you, a mention in the ending) or you can walk away: they leave and the shopkeeper pays up. The count of
 * both is remembered and read by the ending.
 */
export class StreetRacket {
  private t = 240;
  private scene: { id: string; thugs: Human[]; left: number; talked: boolean; fight: boolean } | null = null;
  /** For the tests and the stats. */
  started = 0;

  constructor(private game: Game) {}

  /** How many shops you stood up for, and how many you let pay. */
  saved(): number { return Object.keys(this.game.save.street?.safe ?? {}).length; }
  ignored(): number { return this.game.save.flags?.['racket-ignored'] ?? 0; }

  /** The shop whose door is under the thugs right now, or null. */
  get active(): string | null { return this.scene?.id ?? null; }

  start(shop?: string): boolean {
    const G = this.game;
    if (this.scene) return false;
    const open = G.interiors.rooms.filter((r) => r.street && G.interiors.isOpen(r, G.clock.hour) && !G.save.street?.safe?.[r.id] && (!shop || r.id === shop));
    if (!open.length) return false;
    const room = open[Math.floor(rand01() * open.length)];
    const thugs: Human[] = [];
    const h0 = room.door.h;
    for (let k = 0; k < 2; k++) {
      const along = 3.2 + k * 1.6, side = (k - 0.5) * 2.4;
      const x = room.door.x + Math.sin(h0) * along + Math.cos(h0) * side, z = room.door.z + Math.cos(h0) * along - Math.sin(h0) * side;
      const h = G.humans.spawnGang(x, z, 0x7a3a3a, false, 'street_brawler');
      if (h) { h.hp = h.maxHp = 45; thugs.push(h); }
    }
    if (!thugs.length) return false;
    this.scene = { id: room.id, thugs, left: 150, talked: false, fight: false };
    this.started++;
    const k = KEEPERS[room.id] ?? [room.en, room.ko];
    G.popups.spawn(room.door.x, 3.4, room.door.z, bi(`${k[0]}: "Please... not again!"`, `${k[1]}: "제발... 또 이러지 마세요!"`), '#ff8a7a');
    G.hud.toast(bi(`The mayor's crew is shaking down ${room.en}! Go and stop them (or let it be).`, `시장 패거리가 ${room.ko}에서 보호비를 뜯고 있어요! 막으러 가 봐요 (모른 척해도 돼요).`), 4600);
    return true;
  }

  private alive(): Human[] { return this.scene ? this.scene.thugs.filter((h) => h.active && !h.ko && h.hp > 0) : []; }

  private end(): void {
    const s = this.scene;
    if (!s) return;
    for (const h of s.thugs) this.game.humans.removeGang(h);
    this.scene = null;
  }

  update(dt: number): void {
    const G = this.game;
    if (G.mode !== 'story' || !G.sideOpen || G.state !== 'play' && G.state !== 'dialog') return;
    const s = this.scene;
    if (!s) {
      if (G.state !== 'play' || G.inside || G.stars > 0 || G.story.ch < 4 || G.jobOnDuty(null) || G.truckHeist.active) return;
      this.t -= dt;
      if (this.t > 0) return;
      this.t = 540 + rand01() * 240;
      this.start();
      return;
    }
    s.left -= dt;
    const room = G.interiors.rooms.find((r) => r.id === s.id)!;
    const alive = this.alive();
    const far = Math.hypot(room.door.x - G.focusX, room.door.z - G.focusZ) > 170;
    if (alive.length === 0) { this.won(room.id); return; }
    if (s.left <= 0 || far) { this.lost(room.id); return; }
    if (s.fight) return;
    if (alive.some((h) => h.hostile)) { s.fight = true; return; }
    if (!s.talked && G.state === 'play' && !G.dialogue.active && Math.hypot(alive[0].x - G.focusX, alive[0].z - G.focusZ) < 11) {
      s.talked = true;
      const k = KEEPERS[room.id] ?? [room.en, room.ko];
      const script: DScript = {
        s1: { id: 's1', who: ['Crew', '패거리'], text: [`Mayor's orders: ${room.en} pays up. Same as every month.`, `시장님 지시야. ${room.ko}은 이번 달 몫을 내라.`], next: 's2' },
        s2: { id: 's2', who: k, text: ['...Please, somebody...', '...누가 좀 도와줘요...'], choices: [
          { label: ["Not this time. Step away from the door.", '이번엔 안 돼. 문에서 물러서.'], next: 's3a', fx: { flag: 'racket-stand' } },
          { label: ['Not my business.', '내 일이 아니야.'], next: 's3b', fx: { flag: 'racket-walk' } },
        ] },
        s3a: { id: 's3a', who: ['Crew', '패거리'], text: ['Last warning, kid!', '마지막 경고다, 꼬마!'] },
        s3b: { id: 's3b', who: k, text: ['...I understand. Thank you for hearing me out.', '...이해해요. 들어 줘서 고마워요.'] },
      };
      const before = G.save.flags?.['racket-stand'] ?? 0;
      G.dialogue.start(script, 's1', alive[0], () => {
        const stand = (G.save.flags?.['racket-stand'] ?? 0) > before && s.thugs.length;
        if (stand) { for (const h of this.alive()) h.hostile = true; s.fight = true; G.slowMo(0.9); }
        else this.lost(room.id);
      });
    }
  }

  won(id: string): void {
    const G = this.game;
    this.end();
    ((G.save.street ??= {}).safe ??= {})[id] = 1;
    const k = KEEPERS[id] ?? ['The keeper', '주인'];
    const cash = G.scaled(300, 0.5);
    G.addCash(cash, 'other');
    G.reputation.add(G.focusX, G.focusZ, 6);
    G.popups.spawn(G.focusX, 3.4, G.focusZ, bi(`${k[0]}: "You saved us! +$${cash}"`, `${k[1]}: "살려 주셨어요! +$${cash}"`), '#7dff9a');
    G.hud.toast(bi('The shop is safe now: 5% off for you, and the town will remember.', '가게가 안전해졌어요. 당신은 5% 할인, 마을은 이 일을 기억할 거예요.'), 4200);
    G.saveDirty = true;
  }

  lost(id: string): void {
    const G = this.game;
    this.end();
    const f = (G.save.flags ??= {});
    f['racket-ignored'] = (f['racket-ignored'] ?? 0) + 1;
    G.saveDirty = true;
    G.hud.toast(bi('The crew left with the shop\'s money. The keeper looks away.', '패거리가 가게 돈을 챙겨 떠났어요. 주인은 고개를 돌려요.'), 3600);
    void id;
  }
}
