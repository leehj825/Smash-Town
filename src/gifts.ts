import type { Game } from './game';
import type { Choice } from './choices';
import { bi } from './i18n';

export type GiftKind = 'flowers' | 'cake' | 'toy';
const KINDS: GiftKind[] = ['flowers', 'cake', 'toy'];
const NAMES: Record<GiftKind, [string, string]> = { flowers: ['flowers', '꽃'], cake: ['a cake', '케이크'], toy: ['a toy', '장난감'] };
const PRICE: Record<GiftKind, number> = { flowers: 25, cake: 40, toy: 30 };
const MAX = 3;
/** Playing seconds between two favours from the same friend. */
const FAVOUR_WAIT = 600;
/** Best friends (eight chats) will do a favour. */
const FAVOUR_AT = 8;
const LIKES: Record<string, GiftKind> = { donna: 'cake', park: 'flowers', dave: 'toy', rosa: 'flowers', pete: 'cake', jay: 'toy', bonnie: 'cake', kane: 'toy', lou: 'cake', may: 'flowers', kai: 'toy' };

/**
 * Gifts and favours. Flowers, a cake or a toy are ordered on the phone (at most three of each). Walk up to a named neighbour and F offers to give one:
 * the kind they like is worth two chats of friendship, any other one chat. Once you are best friends with somebody they will do you a favour of their own
 * (every ten minutes of play): Donna feeds you, Mr. Park cools the police down, Dave brings a repair kit, Rosa patches you up, Old Pete tips you off to
 * the fish, and everybody else slips you a little money.
 */
export class Gifts {
  constructor(private game: Game) {}

  count(k: GiftKind): number { return this.game.save.flags?.['gift_' + k] ?? 0; }
  get total(): number { return KINDS.reduce((a, k) => a + this.count(k), 0); }
  likes(id: string): GiftKind { return LIKES[id] ?? KINDS[id.length % 3]; }
  name(k: GiftKind): string { return bi(NAMES[k][0], NAMES[k][1]); }
  price(k: GiftKind): number { return PRICE[k]; }
  kinds(): GiftKind[] { return KINDS; }

  buy(k: GiftKind): boolean {
    const G = this.game;
    if (this.count(k) >= MAX) { G.hud.toast(bi(`You already carry ${MAX} of those.`, `이미 ${MAX}개 갖고 있어요.`), 2000); return false; }
    if (!G.pay(PRICE[k])) return false;
    (G.save.flags ??= {})['gift_' + k] = this.count(k) + 1; G.saveDirty = true;
    G.audio.cash();
    G.hud.toast(bi(`Bought ${NAMES[k][0]} (${this.count(k)}/${MAX}). Give it to a neighbour: F beside them.`, `${NAMES[k][1]}을(를) 샀어요 (${this.count(k)}/${MAX}). 이웃 옆에서 F로 선물하세요.`), 3000);
    return true;
  }

  /** What to give this person: the kind they like if you have it, else whatever you have. */
  private pick(id: string): GiftKind | null {
    const l = this.likes(id);
    if (this.count(l) > 0) return l;
    return KINDS.find((k) => this.count(k) > 0) ?? null;
  }

  give(id: string): boolean {
    const G = this.game, k = this.pick(id);
    if (!k) return false;
    const liked = k === this.likes(id);
    (G.save.flags ??= {})['gift_' + k] = this.count(k) - 1; G.saveDirty = true;
    const def = G.npcs.list.find((n) => n.def.id === id)?.def;
    const nm = def ? bi(def.name[0], def.name[1]) : id;
    G.npcs.befriend(id, liked ? 2 : 1);
    G.progress.add('quests');
    G.audio.tink();
    G.hud.toast(liked ? bi(`${nm} loves ${NAMES[k][0]}! (friendship +2)`, `${nm}이(가) ${NAMES[k][1]}을(를) 아주 좋아해요! (친밀도 +2)`) : bi(`${nm} smiles: "Thank you for ${NAMES[k][0]}." (friendship +1)`, `${nm}: "${NAMES[k][1]} 고마워요." (친밀도 +1)`), 3400);
    return true;
  }

  private ready(id: string): boolean {
    const G = this.game, at = G.save.flags?.['fvr_' + id];
    return G.npcs.friendship(id) >= FAVOUR_AT && (at === undefined || G.progress.stats.playSec - at >= FAVOUR_WAIT);
  }

  favour(id: string): boolean {
    const G = this.game;
    if (!this.ready(id)) return false;
    const p = G.humans.player, fl = (G.save.flags ??= {});
    let msg: string;
    if (id === 'donna') { p.hp = p.maxHp; msg = bi('Donna: "Sit down and eat." You feel fully fed.', '도나: "앉아서 먹어요." 체력이 가득 찼어요.'); }
    else if (id === 'rosa') { p.hp = p.maxHp; msg = bi('Rosa patches you up completely.', '로사가 완전히 치료해 줬어요.'); }
    else if (id === 'park') { G.coolHeat(80, 0.5); msg = bi('Mr. Park makes a quiet phone call. The police ease off.', '박 사장이 조용히 전화를 한 통 해요. 경찰의 열기가 식어요.'); }
    else if (id === 'dave' && (fl.kit ?? 0) < 3) { fl.kit = (fl.kit ?? 0) + 1; msg = bi('Dave hands you a repair kit for free.', '데이브가 수리 키트를 공짜로 줘요.'); }
    else if (id === 'pete') { G.fishing.luckUntil = performance.now() / 1000 + 240; msg = bi('Old Pete shows you where the big ones bite: lucky fishing for four minutes.', '올드 피트가 큰 놈이 무는 곳을 알려 줘요: 4분 동안 낚시 행운.'); }
    else { const v = G.scaled(150, 0.4); G.addCash(v, 'other'); msg = bi(`They slip you $${v}.`, `$${v}를 슬쩍 쥐여 줘요.`); }
    fl['fvr_' + id] = Math.floor(G.progress.stats.playSec); G.saveDirty = true;
    G.audio.cash();
    G.hud.toast(msg, 3800);
    return true;
  }

  /** F beside a named neighbour: give a gift, ask a favour. */
  options(): Choice[] {
    const G = this.game;
    if (!G.onFoot) return [];
    const n = G.npcs.nearest();
    if (!n || n.def.id === 'dog') return [];
    const id = n.def.id, nm = bi(n.def.name[0], n.def.name[1]);
    const out: Choice[] = [];
    const k = this.pick(id);
    if (k) out.push({ label: bi(`Give ${nm} ${NAMES[k][0]}${k === this.likes(id) ? ' (they like it)' : ''}`, `${nm}에게 ${NAMES[k][1]} 선물${k === this.likes(id) ? ' (좋아함)' : ''}`), run: () => { this.give(id); } });
    if (this.ready(id)) out.push({ label: bi(`Ask ${nm} for a favour`, `${nm}에게 부탁하기`), run: () => { this.favour(id); } });
    return out;
  }
}
