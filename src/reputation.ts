import type { Game } from './game';
import { St } from './combat';
import { Role } from './humans';
import { bi } from './i18n';

export const AREAS = ['downtown', 'oldtown', 'harbor', 'suburb', 'beach', 'plaza', 'park'] as const;
export type Area = typeof AREAS[number];
export const AREA_NAMES: Record<Area, [string, string]> = {
  downtown: ['Downtown', '다운타운'], oldtown: ['Old Town', '올드타운'], harbor: ['Harbor', '항구'], suburb: ['Suburbs', '교외'],
  beach: ['Beach', '해변'], plaza: ['Plaza', '광장'], park: ['Park', '공원'],
};

/**
 * Reputation, district by district (-100 to +100). Hurting people and blowing things up costs you where it happened; helping out (paramedic
 * work, deliveries, fares, taking a gang's block) earns it back. It slowly drifts toward zero. The named people of the city treat you by how
 * you stand in their district. It listens to the event bus, so anything that happens in the city can move it.
 */
export class Reputation {
  private decayT = 0;
  private lookT = 3;
  private greetT = 6;
  /** The district and standing last announced, so it is said once. */
  private told = '';

  constructor(private game: Game) {
    const bus = game.bus;
    bus.on('civAssaulted', (e) => this.add(e.x, e.z, -2));
    bus.on('civKilled', (e) => { if (e.byPlayer) this.add(e.x, e.z, -6); });
    bus.on('civRunOver', (e) => this.add(e.x, e.z, e.killed ? -5 : -2));
    bus.on('explosion', (e) => { if (e.byPlayer) this.add(e.x, e.z, -4); });
    bus.on('turfCaptured', (e) => { const z = game.gangs.zones[e.zone]; if (z) this.add(z.x, z.z, 10); });
    bus.on('helped', (e) => this.add(e.x, e.z, e.amount));
  }

  /** Which district a point is in (the nearest lot's). */
  area(x: number, z: number): Area {
    let best = this.game.world.lots[0], bd = Infinity;
    for (const l of this.game.world.lots) {
      const d = Math.hypot((l.x0 + l.x1) / 2 - x, (l.z0 + l.z1) / 2 - z);
      if (d < bd) { bd = d; best = l; }
    }
    const d = best.district as string;
    return (AREAS as readonly string[]).includes(d) ? (d as Area) : 'downtown';
  }

  get(area: Area): number { return this.game.save.rep?.[area] ?? 0; }
  at(x: number, z: number): number { return this.get(this.area(x, z)); }

  add(x: number, z: number, n: number): void {
    const a = this.area(x, z);
    const rep = (this.game.save.rep ??= {});
    rep[a] = Math.max(-100, Math.min(100, (rep[a] ?? 0) + n));
  }

  /** 'friendly' (25 and up), 'hostile' (-25 and down) or 'neutral'. */
  tier(x: number, z: number): 'friendly' | 'neutral' | 'hostile' {
    const r = this.at(x, z);
    return r >= 25 ? 'friendly' : r <= -25 ? 'hostile' : 'neutral';
  }

  /** A name for how a district sees you: hero (60 up), friendly (25 up), neutral, wary (-25 down), feared (-50 down). */
  standing(area: Area): 'hero' | 'friendly' | 'neutral' | 'wary' | 'feared' {
    const r = this.get(area);
    return r >= 60 ? 'hero' : r >= 25 ? 'friendly' : r <= -50 ? 'feared' : r <= -25 ? 'wary' : 'neutral';
  }

  static readonly NAMES: Record<string, [string, string]> = {
    hero: ['neighbourhood hero', '동네 영웅'], friendly: ['well liked', '평판 좋음'], neutral: ['nobody special', '보통'], wary: ['people are wary', '경계받음'], feared: ['feared', '기피 대상'],
  };

  /** One line for the phone: where you are and how you stand there. */
  line(x: number, z: number): string {
    const a = this.area(x, z), n = Reputation.NAMES[this.standing(a)];
    return `${bi(...AREA_NAMES[a])}: ${bi(...n)} (${Math.round(this.get(a))})`;
  }

  /** What prices are multiplied by in this district. */
  priceMul(x: number, z: number): number {
    const s = this.standing(this.area(x, z));
    return s === 'hero' ? 0.85 : s === 'friendly' ? 0.93 : s === 'wary' || s === 'feared' ? 1.18 : 1;
  }

  /** The shops of a district that fears you will not serve you. */
  refuses(x: number, z: number): boolean { return this.standing(this.area(x, z)) === 'feared'; }

  /** Say how a district takes you when you walk into it (or when that changes), and let the people nearby show it. */
  private react(dt: number): void {
    const G = this.game;
    if (G.inside || G.stars > 0) return;
    this.lookT -= dt;
    if (this.lookT <= 0) {
      this.lookT = 2;
      const a = this.area(G.focusX, G.focusZ), s = this.standing(a), key = `${a}:${s}`;
      if (key !== this.told) {
        this.told = key;
        const where = bi(...AREA_NAMES[a]);
        if (s === 'hero') G.hud.toast(bi(`${where}: people treat you like a hero (15% off)`, `${where}: 사람들이 당신을 영웅처럼 대해요 (15% 할인)`), 3200);
        else if (s === 'friendly') G.hud.toast(bi(`${where}: you are well liked here (7% off)`, `${where}: 여기선 평판이 좋아요 (7% 할인)`), 3200);
        else if (s === 'wary') G.hud.toast(bi(`${where}: people are wary of you (prices up). Help out to win them back.`, `${where}: 사람들이 당신을 경계해요 (가격 상승). 동네를 도우면 돌아와요.`), 3600);
        else if (s === 'feared') G.hud.toast(bi(`${where}: shops will not serve you. Deliveries and helping out win them back.`, `${where}: 가게들이 손님으로 안 받아요. 배달 같은 도움으로 돌릴 수 있어요.`), 4200);
      }
    }
    this.greetT -= dt;
    if (this.greetT > 0 || !G.onFoot) return;
    this.greetT = 2;
    const tier = this.tier(G.focusX, G.focusZ);
    if (tier === 'neutral') return;
    const p = G.humans.player;
    const h = G.humans.list.find((q) => q.active && q.role === Role.Civ && !q.named && !q.ally && !q.gang && !q.thief && !q.fleeing && q.state === St.Walk && q.calling <= 0 && Math.hypot(q.x - p.x, q.z - p.z) < 7);
    if (!h) return;
    this.greetT = 9;
    if (tier === 'friendly') G.popups.spawn(h.x, h.y + 2.4, h.z, this.standing(this.area(h.x, h.z)) === 'hero' ? bi('Our hero!', '우리 영웅!') : bi('Hi there!', '안녕하세요!'), '#8dff7a');
    else { G.popups.spawn(h.x, h.y + 2.4, h.z, bi('Stay away...', '가까이 오지 마...'), '#ff9a7a'); h.fleeing = true; }
  }

  update(dt: number): void {
    this.react(dt);
    this.decayT += dt;
    if (this.decayT < 180) return;
    this.decayT = 0;
    const rep = this.game.save.rep;
    if (!rep) return;
    for (const k of Object.keys(rep)) rep[k] += rep[k] > 0 ? -1 : rep[k] < 0 ? 1 : 0;
  }
}
