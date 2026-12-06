import { Beacon } from './beacon';
import type { Game } from './game';
import type { DScript } from './dialogue';
import { bi } from './i18n';
import { rand01 } from './rng';

type Pair = [string, string];
type Spot = { x: number; z: number };

const IVY: Pair = ['Clerk Ivy', '점원 아이비'];

/**
 * Two small stories outside the main chapters:
 *  - The bookshop mystery: after the third book, Ivy finds a pencil note in it. It leads to a bench in the plaza, then to the harbour, then back
 *    to the shop (a clue about G and a reward).
 *  - A letter: a passer-by who stopped you in the street asks you to carry a letter to one of the shops on the street before they close the window.
 */
export class Errands {
  private beacon = new Beacon(0xe6b84d, 3.2);
  private letterBeacon = new Beacon(0xff9fd0, 3.2);
  letter: { shop: string; left: number } | null = null;
  spotA: Spot | null = null;
  spotB: Spot | null = null;
  /** For the tests. */
  delivered = 0;

  constructor(private game: Game) {
    game.scene.add(this.beacon.group, this.letterBeacon.group);
    this.beacon.visible = false; this.letterBeacon.visible = false;
  }

  /** 0 not started, 1 go to the bench, 2 go to the harbour, 3 back to the bookshop, 4 solved. */
  get mystery(): number { return this.game.save.flags?.mystery ?? 0; }
  private setMystery(n: number): void { const f = (this.game.save.flags ??= {}); f.mystery = n; this.game.saveDirty = true; }
  get letterActive(): string | null { return this.letter?.shop ?? null; }

  markers(): { x: number; z: number; color: string }[] {
    const out: { x: number; z: number; color: string }[] = [];
    const m = this.mystery;
    if (m === 1 && this.spotA) out.push({ ...this.spotA, color: '#e6b84d' });
    if (m === 2 && this.spotB) out.push({ ...this.spotB, color: '#e6b84d' });
    if (m === 3) { const r = this.game.interiors.rooms.find((q) => q.id === 'books'); if (r) out.push({ x: r.door.x, z: r.door.z, color: '#e6b84d' }); }
    if (this.letter) { const r = this.game.interiors.rooms.find((q) => q.id === this.letter!.shop); if (r) out.push({ x: r.door.x, z: r.door.z, color: '#ff9fd0' }); }
    return out;
  }

  private cornerOf(district: string): Spot | null {
    const l = this.game.world.lots.find((q) => q.district === district);
    return l ? { x: l.x0 + 2.3, z: l.z0 + 2.3 } : null;
  }

  /** The bookshop calls this when you have just read a book. */
  onBook(n: number): void {
    const G = this.game;
    if (n < 3 || this.mystery !== 0) return;
    this.spotA = this.cornerOf('plaza') ?? this.cornerOf('downtown');
    this.spotB = this.cornerOf('harbor') ?? this.cornerOf('beach') ?? this.spotA;
    if (!this.spotA) return;
    this.setMystery(1);
    this.start({ n: { id: 'n', who: IVY, text: ['Wait! Page 41 of the book you just read has a pencil mark: "Third bench, plaza. Look underneath." Somebody hid something there years ago. Will you look?', '잠깐요! 방금 읽은 책 41쪽에 연필 표시가 있어요. "광장의 세 번째 벤치. 아래를 봐." 오래전에 누가 뭘 숨겼대요. 봐 줄래요?'] } });
    G.hud.toast(bi('New mystery: the pencil note (the gold marker on the map).', '새 수수께끼: 연필 메모 (지도의 금색 표시).'), 4200);
  }

  private start(script: DScript): void { const G = this.game; window.setTimeout(() => { if (!G.dialogue.active && G.state === 'play') G.dialogue.start(script, Object.keys(script)[0], null); }, 900); }

  /** A passer-by hands you a letter for one of the open street shops (a few minutes' errand). */
  giveLetter(): boolean {
    const G = this.game;
    if (this.letter) return false;
    const open = G.interiors.rooms.filter((r) => r.street && G.interiors.isOpen(r, G.clock.hour) && Math.hypot(r.door.x - G.focusX, r.door.z - G.focusZ) > 40);
    if (!open.length) return false;
    const r = open[Math.floor(rand01() * open.length)];
    this.letter = { shop: r.id, left: 200 };
    G.hud.toast(bi(`A letter to deliver to ${r.en}! (pink marker)`, `${r.ko}에 전할 편지를 받았어요! (분홍 표시)`), 3600);
    return true;
  }

  update(dt: number): void {
    const G = this.game;
    this.beacon.update(dt); this.letterBeacon.update(dt);
    const mk = this.markers();
    const gold = mk.find((m) => m.color === '#e6b84d');
    this.beacon.visible = !!gold; if (gold) this.beacon.setPosition(gold.x, gold.z);
    const pink = mk.find((m) => m.color === '#ff9fd0');
    this.letterBeacon.visible = !!pink; if (pink) this.letterBeacon.setPosition(pink.x, pink.z);
    if (G.state !== 'play' || G.inside) return;
    const px = G.focusX, pz = G.focusZ;
    const m = this.mystery;
    if (m === 1 && this.spotA && Math.hypot(px - this.spotA.x, pz - this.spotA.z) < 4) {
      this.setMystery(2); G.addClue('book-1');
      G.dialogue.start({ n: { id: 'n', who: ['A folded note', '접힌 쪽지'], text: ['Under the bench, in a tin: "If you found this, you read the right books. The boathouse at the harbour keeps the rest. - a friend of Mrs. May".', '벤치 아래 깡통 속 쪽지: "이걸 찾았다면 올바른 책을 읽은 거야. 나머지는 항구의 보트하우스에 있어. - 메이 선생님의 친구가"'] } }, 'n', null);
    } else if (m === 2 && this.spotB && Math.hypot(px - this.spotB.x, pz - this.spotB.z) < 4) {
      this.setMystery(3); G.addClue('book-2');
      G.dialogue.start({ n: { id: 'n', who: ['A page from a ledger', '장부 한 쪽'], text: ['Pinned inside the boathouse door: a page of crate numbers, each marked with the same stamp. "G". Take it back to Ivy: she will know whom to show.', '보트하우스 문 안쪽에 꽂힌 상자 번호 한 쪽. 모두 같은 도장이 찍혀 있어요. "G". 아이비에게 가져가요. 누구에게 보여 줄지 알 거예요.'] } }, 'n', null);
    } else if (m === 3) {
      const r = G.interiors.rooms.find((q) => q.id === 'books');
      if (r && Math.hypot(px - r.door.x, pz - r.door.z) < 4) {
        this.setMystery(4); G.addClue('book-mystery');
        const cash = G.scaled(400, 0.5); G.addCash(cash, 'other'); G.skills.add('charm', 45); G.progress.add('quests');
        G.dialogue.start({ n: { id: 'n', who: IVY, text: [`That stamp again! I will pass this to Captain Lou. You solved a mystery older than my shop. Here, for the shoe leather: $${cash}.`, `또 그 도장이네요! 루 선장님께 전할게요. 우리 가게보다 오래된 수수께끼를 푸셨어요. 수고비예요: $${cash}.`] } }, 'n', null);
      }
    }
    // the letter
    const L = this.letter;
    if (L) {
      L.left -= dt;
      const r = G.interiors.rooms.find((q) => q.id === L.shop)!;
      if (Math.hypot(px - r.door.x, pz - r.door.z) < 3.5) {
        this.letter = null; this.delivered++;
        const cash = G.scaled(35, 0.4);
        G.addCash(cash, 'other'); G.progress.add('quests'); G.reputation.add(px, pz, 2);
        G.popups.spawn(px, 3.2, pz, bi(`Letter delivered! +$${cash}`, `편지 배달 완료! +$${cash}`), '#ff9fd0');
      } else if (L.left <= 0) {
        this.letter = null;
        G.hud.toast(bi('You never delivered the letter. Oh well.', '편지를 전하지 못했어요. 어쩔 수 없죠.'), 2800);
      }
    }
  }
}
