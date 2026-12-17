// The set pieces inside the shops you can use: sit and rest, buy a drink, read a board, pick up a shell. One thing per piece, kept small.
import { bi } from './i18n';
import type { Game } from './game';
import type { Room } from './interiors';

type Kind = 'rest' | 'drink' | 'look' | 'shell' | 'order' | 'book';
interface Prop { room: string; x: number; z: number; kind: Kind; en: string; ko: string; msgEn: string; msgKo: string }

const BACK = -4.8;
export const PROPS: Prop[] = [
  { room: 'cafe', x: 4.2, z: 2.2, kind: 'order', en: 'Order a drink ($6)', ko: '음료 주문하기 ($6)', msgEn: 'The barista writes your name on the cup. Wrong spelling, great latte.', msgKo: '바리스타가 컵에 이름을 적어요. 철자는 틀렸지만 라떼는 최고예요.' },
  { room: 'diner', x: 4.4, z: 2.4, kind: 'order', en: 'Order the special ($6)', ko: '오늘의 메뉴 주문 ($6)', msgEn: 'Pancakes, eggs, and a refill you did not ask for. Perfect.', msgKo: '팬케이크, 달걀, 부탁 안 한 리필까지. 완벽해요.' },
  { room: 'bakery', x: 4.0, z: 2.4, kind: 'order', en: 'Buy a warm roll ($6)', ko: '따뜻한 빵 사기 ($6)', msgEn: 'Still warm from the oven. You eat it before you reach the door.', msgKo: '오븐에서 막 나와 따뜻해요. 문에 닿기도 전에 다 먹었어요.' },
  { room: 'books', x: 4.4, z: 2.0, kind: 'book', en: 'Pick a book to read', ko: '책 한 권 골라 읽기', msgEn: 'You read a chapter standing up. The owner pretends not to notice.', msgKo: '서서 한 챕터를 읽어요. 주인은 못 본 척해 줘요.' },
  { room: 'tea', x: -4.4, z: 1.2, kind: 'rest', en: 'Sit on a cushion', ko: '방석에 앉기', msgEn: 'You sit on the cushion and sip tea. Warm and quiet.', msgKo: '방석에 앉아 차를 마십니다. 따뜻하고 조용해요.' },
  { room: 'tea', x: 3.4, z: 1.4, kind: 'rest', en: 'Sit on a cushion', ko: '방석에 앉기', msgEn: 'You sit on the cushion and sip tea. Warm and quiet.', msgKo: '방석에 앉아 차를 마십니다. 따뜻하고 조용해요.' },
  { room: 'feed', x: -3.3, z: 1.6, kind: 'rest', en: 'Rest on the hay bales', ko: '건초더미에 앉아 쉬기', msgEn: 'You sit on the hay for a minute. It smells like summer.', msgKo: '건초더미에 잠깐 앉아요. 여름 냄새가 나요.' },
  { room: 'home', x: 3.4, z: 2.8, kind: 'rest', en: 'Sit at the table', ko: '식탁에 앉기', msgEn: 'You sit at your own table. Home.', msgKo: '내 식탁에 앉습니다. 역시 집이 최고.' },
  { room: 'police', x: -4.6, z: 0.6, kind: 'rest', en: 'Sit on the bench', ko: '벤치에 앉기', msgEn: 'You wait on the bench. Nobody looks up.', msgKo: '벤치에서 기다립니다. 아무도 쳐다보지 않아요.' },
  { room: 'hospital', x: 4.4, z: 3.8, kind: 'rest', en: 'Sit in the waiting chairs', ko: '대기 의자에 앉기', msgEn: 'You sit down and breathe. The magazines are from 2019.', msgKo: '앉아서 숨을 돌립니다. 잡지는 2019년 것이에요.' },
  { room: 'cityhall', x: 4.6, z: 2.6, kind: 'rest', en: 'Sit on the bench', ko: '벤치에 앉기', msgEn: 'You sit under the flags for a while.', msgKo: '깃발 아래 벤치에 잠시 앉아 있어요.' },
  { room: 'motel', x: 5.6, z: 3.6, kind: 'drink', en: 'Vending machine ($3)', ko: '자판기 ($3)', msgEn: 'Clunk. A cold can drops out.', msgKo: '덜컹. 차가운 캔이 떨어집니다.' },
  { room: 'oasis', x: 4.8, z: 0.4, kind: 'drink', en: 'Cold soda ($3)', ko: '시원한 탄산 ($3)', msgEn: 'Ice-cold. Best thing in the desert.', msgKo: '얼음처럼 차가워요. 사막에서 최고예요.' },
  { room: 'aircafe', x: 5.4, z: BACK, kind: 'look', en: 'Read the departures board', ko: '출발 안내판 보기', msgEn: 'Every flight says "Delayed". Even the one to somewhere nice.', msgKo: '모든 항공편이 "지연"이에요. 좋은 곳으로 가는 것까지도.' },
  { room: 'police', x: -2.0, z: BACK, kind: 'look', en: 'Read the case board', ko: '사건 게시판 보기', msgEn: 'Cold cases, a missing bike, and a note: "WHO TOOK MY LUNCH?"', msgKo: '미제 사건들, 잃어버린 자전거, 그리고 메모: "내 점심 누가 먹었어?"' },
  { room: 'cityhall', x: -1.8, z: 3.4, kind: 'look', en: 'Read the plaque', ko: '명판 읽기', msgEn: 'In honour of everyone who ever filled in a form here.', msgKo: '이곳에서 서류를 작성한 모든 분들께 바칩니다.' },
  { room: 'gun', x: 2.4, z: 1.4, kind: 'look', en: 'Look at the display', ko: '진열대 구경하기', msgEn: 'Shiny and expensive. The clerk watches you watching.', msgKo: '반짝이고 비싸요. 점원이 당신을 지켜봅니다.' },
  { room: 'gun', x: 3.2, z: BACK, kind: 'look', en: 'Look at the target', ko: '과녁 보기', msgEn: 'Someone got every shot in the red. Show-off.', msgKo: '누군가 전부 빨간 중앙에 맞췄어요. 잘난 척은.' },
  { room: 'garage', x: 4.6, z: 1.2, kind: 'look', en: 'Look in the tool chest', ko: '공구함 보기', msgEn: 'Every wrench has its own outline. Very neat.', msgKo: '렌치마다 제자리가 그려져 있어요. 아주 깔끔해요.' },
  { room: 'warehouse', x: 1.8, z: 3.0, kind: 'look', en: 'Look at the forklift', ko: '지게차 보기', msgEn: 'The keys are in it. Tempting, and a bad idea.', msgKo: '열쇠가 꽂혀 있어요. 솔깃하지만 나쁜 생각이에요.' },
  { room: 'firehouse', x: -3.5, z: 1.5, kind: 'look', en: 'Look at the fire engine', ko: '소방차 구경', msgEn: 'Polished like a mirror. The crew is proud of it.', msgKo: '거울처럼 닦여 있어요. 대원들의 자랑이에요.' },
  { room: 'bait', x: 4.4, z: 3.2, kind: 'look', en: 'Look at the tackle boxes', ko: '낚시 상자 보기', msgEn: 'Lures shaped like tiny fish. The real fish are not fooled.', msgKo: '작은 물고기 모양 미끼예요. 진짜 물고기는 안 속아요.' },
  { room: 'clothes', x: -6.2, z: 2.4, kind: 'look', en: 'Look in the mirror', ko: '거울 보기', msgEn: 'Not bad. Not bad at all.', msgKo: '나쁘지 않네요. 전혀 나쁘지 않아요.' },
  { room: 'home', x: 5.8, z: 1.6, kind: 'look', en: 'Browse the bookcase', ko: '책장 둘러보기', msgEn: 'Half of these you never finished. The other half you never started.', msgKo: '절반은 다 못 읽었고, 나머지 절반은 시작도 못 했어요.' },
  { room: 'reefshop', x: 3.6, z: 3.4, kind: 'shell', en: 'Pick up a shell', ko: '조개껍데기 줍기', msgEn: 'A pink shell. The shopkeeper says finders keepers, sell it back for $5.', msgKo: '분홍 조개껍데기. 주인이 줍는 사람이 임자래요. 되팔면 $5.' },
];

export class ShopProps {
  constructor(private G: Game) {}
  /** The piece within reach in this room (and not used up today, for the ones that pay or heal). */
  near(room: Room): Prop | null {
    const p = this.G.humans.player;
    for (const q of PROPS) {
      if (q.room !== room.id) continue;
      if (Math.hypot(room.ox + q.x - p.x, room.oz + q.z - p.z) < 1.8) return q;
    }
    return null;
  }
  prompt(room: Room): string | null { const q = this.near(room); return q ? `${bi('[F] ', '[F] ')}${bi(q.en, q.ko)}` : null; }
  /** Use it; returns true when something happened. */
  use(room: Room): boolean {
    const G = this.G, q = this.near(room); if (!q) return false;
    const pl = G.humans.player, f = (G.save.flags ??= {}), key = 'sp_' + q.room + '_' + q.kind, day = G.clock.day;
    const msg = bi(q.msgEn, q.msgKo);
    if (q.kind === 'rest') {
      if (f[key] === day) { G.hud.toast(bi('You are rested already.', '이미 충분히 쉬었어요.'), 1800); return true; }
      f[key] = day; pl.hp = Math.min(pl.maxHp, pl.hp + pl.maxHp * 0.25); G.saveDirty = true;
      G.popups.spawn(pl.x, 3, pl.z, bi('Rested +HP', '휴식 +HP'), '#8ad7ff'); G.hud.toast(msg, 2600);
    } else if (q.kind === 'drink') {
      if (G.cash < 3) { G.hud.toast(bi('You need $3.', '$3가 필요해요.'), 1800); return true; }
      if (pl.hp >= pl.maxHp) { G.hud.toast(bi('You are not thirsty.', '목이 마르지 않아요.'), 1800); return true; }
      G.cash -= 3; G.audio.cash(); pl.hp = Math.min(pl.maxHp, pl.hp + pl.maxHp * 0.3); G.saveDirty = true;
      G.popups.spawn(pl.x, 3, pl.z, bi('Refreshing! +HP', '시원해! +HP'), '#8ad7ff'); G.hud.toast(msg, 2400);
    } else if (q.kind === 'order') {
      if (G.cash < 6) { G.hud.toast(bi('You need $6.', '$6가 필요해요.'), 1800); return true; }
      if (pl.hp >= pl.maxHp && f[key] === day) { G.hud.toast(bi('You are full.', '배가 불러요.'), 1800); return true; }
      G.cash -= 6; G.audio.cash(); f[key] = day; pl.hp = Math.min(pl.maxHp, pl.hp + pl.maxHp * 0.4); G.saveDirty = true; G.hud.setCash(G.cash);
      G.reputation.add(pl.x, pl.z, 0.3);
      G.popups.spawn(pl.x, 3, pl.z, bi('Tasty! +HP', '맛있다! +HP'), '#ffd08a'); G.hud.toast(msg, 2800);
    } else if (q.kind === 'book') {
      if (f[key] === day) { G.hud.toast(bi('You already read enough today.', '오늘은 충분히 읽었어요.'), 1800); return true; }
      f[key] = day; G.reputation.add(pl.x, pl.z, 1); G.saveDirty = true;
      G.popups.spawn(pl.x, 3, pl.z, bi('A good read', '좋은 책'), '#c9e6ff'); G.hud.toast(msg, 3000);
    } else if (q.kind === 'shell') {
      if (f[key] === day) { G.hud.toast(bi('No more shells today.', '오늘은 더 이상 조개가 없어요.'), 1800); return true; }
      f[key] = day; G.addCash(5, 'other'); G.audio.cash(); G.saveDirty = true; G.hud.toast(msg, 2800);
    } else G.hud.toast(msg, 3000);
    return true;
  }
}
