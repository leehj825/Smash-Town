import type { Game } from './game';
import { bi } from './i18n';
import { rand01 } from './rng';

/**
 * Community day: in a district that likes you (reputation 25 and up) the neighbours hold a small market or a street show once a day, on a lot a short way from
 * where you are. The people nearby gather there for a while, and anyone who walks up to join gets a little pay and the district's thanks. A district that
 * does not like you holds nothing.
 */
export class CommunityDay {
  checkT = 5;
  spot: { x: number; z: number; kind: 0 | 1 | 2 } | null = null;
  private left = 0;
  private what: 0 | 1 = 0;
  private labelT = 0;

  /** 'event': a market or a show in a district that likes you (25+). 'favour': a neighbour's request in one that thinks well of you (10+): keys, a wallet, a lost dog. */
  constructor(private game: Game, private mode: 'event' | 'favour' = 'event') {}

  get active(): boolean { return this.left > 0; }
  markers(): { x: number; z: number }[] { return this.spot ? [{ x: this.spot.x, z: this.spot.z }] : []; }

  update(dt: number): void {
    const G = this.game;
    if (this.spot) { this.tickEvent(dt); return; }
    this.checkT -= dt; if (this.checkT > 0) return;
    this.checkT = 6;
    const f = (G.save.flags ??= {});
    if (G.state !== 'play' || G.inside || G.stars > 0 || G.clock.phase === 'night' || f[this.mode === 'event' ? 'cd' : 'nf'] === G.clock.day) return;
    const d = G.driving && !G.onFoot ? G.driving : null, px = d ? d.x : G.humans.player.x, pz = d ? d.z : G.humans.player.z;
    if (this.mode === 'event' ? G.reputation.tier(px, pz) !== 'friendly' : G.reputation.at(px, pz) < 10) return;
    const lots = G.world.lots.filter((l) => l.district !== 'water' && l.x1 - l.x0 > 10 && l.z1 - l.z0 > 10 && G.reputation.area((l.x0 + l.x1) / 2, (l.z0 + l.z1) / 2) === G.reputation.area(px, pz));
    const near = lots.filter((l) => { const dist = Math.hypot((l.x0 + l.x1) / 2 - px, (l.z0 + l.z1) / 2 - pz); return dist > 25 && dist < 90; });
    const l = near[Math.floor(rand01() * near.length)];
    if (!l) return;
    f[this.mode === 'event' ? 'cd' : 'nf'] = G.clock.day; G.saveDirty = true;
    const kind = (this.mode === 'event' ? (rand01() < 0.5 ? 0 : 1) : 2) as 0 | 1 | 2;
    this.spot = { x: (l.x0 + l.x1) / 2, z: (l.z0 + l.z1) / 2, kind };
    if (kind === 2) { this.what = rand01() < 0.5 ? 0 : 1; this.left = 240; G.hud.toast(this.what === 0 ? bi('A neighbour lost their keys somewhere nearby. Can you find them?', '이웃이 근처에서 열쇠를 잃어버렸대요. 찾아 주실래요?') : bi("A neighbour's dog ran off nearby. Can you find it?", '이웃의 강아지가 근처로 도망갔대요. 찾아 주실래요?'), 3800); }
    else {
      this.left = 150;
      G.hud.toast(kind === 0 ? bi('The neighbours are holding a flea market nearby!', '이웃들이 근처에서 벼룩시장을 열었어요!') : bi('A street show has started nearby!', '근처에서 거리 공연이 시작됐어요!'), 3400);
      G.humans.gather(this.spot.x, this.spot.z, 2, 70, 80);
    }
  }

  private tickEvent(dt: number): void {
    const G = this.game, s = this.spot!;
    this.left -= dt;
    this.labelT -= dt;
    if (this.labelT <= 0) { this.labelT = 3; G.popups.spawn(s.x, 3.4, s.z, s.kind === 2 ? (this.what === 0 ? bi('Lost keys', '잃어버린 열쇠') : bi('Lost dog', '잃어버린 강아지')) : s.kind === 0 ? bi('Flea market', '벼룩시장') : bi('Street show', '거리 공연'), '#ffd9a0'); }
    const d = G.driving && !G.onFoot ? G.driving : null, px = d ? d.x : G.humans.player.x, pz = d ? d.z : G.humans.player.z;
    if (!G.inside && Math.hypot(px - s.x, pz - s.z) < 6 && (!d || d.ctrl.speed < 4)) {
      const pay = 50 + Math.floor(rand01() * 40);
      G.addCash(pay, 'other'); G.reputation.add(s.x, s.z, 1);
      G.popups.spawn(s.x, 3, s.z, `+$${pay}`, '#7fe0ff');
      G.hud.toast(s.kind === 2 ? bi('Found it! The neighbour is very grateful.', '찾았어요! 이웃이 무척 고마워해요.') : bi('The neighbours thank you for stopping by.', '이웃들이 들러줘서 고맙다고 해요.'), 3000);
      this.end(); return;
    }
    if (this.left <= 0) this.end();
  }

  private end(): void { this.spot = null; this.left = 0; }
}
