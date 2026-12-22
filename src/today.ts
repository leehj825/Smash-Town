import type { Game } from './game';
import { bi } from './i18n';

export interface Task { id: 'story' | 'star' | 'delivery' | 'shop' | 'photo' | 'help'; label: string; reward: string; x: number; z: number; dist: number }

/**
 * "Things to do today" on the phone: the story's goal and the two nearest other things, each with what it pays and how far it is.
 * Tapping one turns the guide arrow to it until you get there; tapping the story goal gives the arrow back to the story.
 */
export class Today {
  private way: { x: number; z: number; label: string } | null = null;

  constructor(private game: Game) {}

  list(): Task[] {
    const G = this.game;
    if (G.mode === 'sandbox') return [];
    const fx = G.focusX, fz = G.focusZ;
    const task = (id: Task['id'], label: string, reward: string, x: number, z: number): Task => ({ id, label, reward, x, z, dist: Math.hypot(x - fx, z - fz) });
    const others: Task[] = [];
    let star: Task | null = null;
    for (let i = 0; i < G.collectibles.total; i++) {
      const s = G.collectibles.spot(i);
      if (G.collectibles.isCollected(i) || (s.y ?? 0) > 1) continue;   // (stars up on a roof are their own puzzle)
      const t = task('star', bi('Pick up a golden star', '황금 별 줍기'), `+$${G.scaled(300, 0.17)}`, s.x, s.z);
      if (!star || t.dist < star.dist) star = t;
    }
    if (star) others.push(star);
    const board = G.sideOpen && !G.delivery.active ? G.delivery.markers()[0] : null;
    if (board) others.push(task('delivery', bi('Deliver some orders', '배달하기'), bi('paid by distance', '거리만큼 지급'), board.x, board.z));
    const shop = G.townOpen ? G.townlife.nearestUnknown(G.humans.player.x, G.humans.player.z) : null;
    if (shop) others.push(task('shop', `${bi('Visit', '가 보기')}: ${bi(shop.en, shop.ko)}`, bi('new in your notebook', '동네 수첩에 기록'), shop.door.x, shop.door.z));
    const ph = G.photojobs.active;
    if (ph) others.push(task('photo', `${bi('Photo job', '사진 의뢰')}: ${ph.label}`, '+$' + G.scaled(150, 0.4), ph.x, ph.z));
    const inc = G.incidents.target;
    if (inc) others.push(task('help', G.incidents.kind === 'puppy' ? bi('Help: lost puppy', '도움: 길 잃은 강아지') : bi('Help: broken-down car', '도움: 고장 난 차'), '+$' + G.scaled(110, 0.4), inc.x, inc.z));
    const cs = G.cases.target;
    if (cs) others.push(task('help', cs.label, G.cases.stage === 'culprit' ? bi('catch or report', '잡기 또는 신고') : bi('3 clues', '단서 3개'), cs.x, cs.z));
    others.sort((a, b) => a.dist - b.dist);
    const o = G.story.objective();
    const main = o ? [task('story', o.label, bi('story', '스토리'), o.x, o.z)] : [];
    return [...main, ...others].slice(0, 3);
  }

  go(t: Task): void {
    this.way = t.id === 'story' ? null : { x: t.x, z: t.z, label: t.label };
    this.game.hud.toast(`${bi('Guiding you', '길 안내')}: ${t.label}`, 2200);
  }

  /** Where the arrow should point instead of the story's goal (null = leave it to the story). */
  goal(): { x: number; z: number; label: string; prop?: boolean } | null {
    const w = this.way;
    if (w && Math.hypot(w.x - this.game.focusX, w.z - this.game.focusZ) < 8) this.way = null;
    return this.way;
  }
}
