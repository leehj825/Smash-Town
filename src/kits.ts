import type { Game } from './game';
import type { GameVehicle } from './vehicles';
import type { Choice } from './choices';
import { bi } from './i18n';

const MAX = 3;
export const KIT_PRICE = 120;
const FIX_TIME = 3;

/**
 * The repair kit: a one-use tool bought on the phone (at most 3). Stand beside a damaged car or one with a burst tyre and press F: three seconds
 * later it is half mended and the tyre is round again. Walking away, or getting hit, stops it and keeps the kit.
 */
export class Kits {
  private job: { car: GameVehicle; t: number; hp: number } | null = null;
  constructor(private game: Game) {}

  get count(): number { return this.game.save.flags?.kit ?? 0; }
  get fixing(): boolean { return !!this.job; }

  buy(): boolean {
    const G = this.game;
    if (this.count >= MAX) { G.hud.toast(bi(`You already carry ${MAX} repair kits.`, `수리 키트를 이미 ${MAX}개 갖고 있어요.`), 2200); return false; }
    if (!G.pay(KIT_PRICE)) return false;
    (G.save.flags ??= {}).kit = this.count + 1; G.saveDirty = true;
    G.audio.cash();
    G.hud.toast(bi(`Repair kit bought (${this.count}/${MAX}).`, `수리 키트를 샀어요 (${this.count}/${MAX}).`), 2200);
    return true;
  }

  /** A damaged car close by (a car you are not in, still in one piece). */
  target(): GameVehicle | null {
    const G = this.game, p = G.humans.player;
    let best: GameVehicle | null = null, bd = 4.2;
    for (const v of G.vehicles) {
      if (v === G.driving || v.ctrl.wrecked || (v.ctrl.hp >= 0.95 && !v.flat)) continue;
      const d = Math.hypot(v.x - p.x, v.z - p.z) - v.ctrl.collisionRadius;
      if (d < bd) { bd = d; best = v; }
    }
    return best;
  }

  option(): Choice | null {
    const v = this.target();
    if (!v || this.job) return null;
    if (this.count < 1) return { label: bi('Repair the car (no kit: order one on the phone)', '차 고치기 (키트 없음: 휴대폰으로 주문)'), run: () => this.game.hud.toast(bi('You need a repair kit. Order one on the phone (O).', '수리 키트가 필요해요. 휴대폰(O)으로 주문하세요.'), 2400) };
    return { label: bi(`Repair the car with a kit (${this.count} left)`, `수리 키트로 차 고치기 (${this.count}개 남음)`), run: () => this.start(v) };
  }

  start(v: GameVehicle): void {
    if (this.count < 1 || this.job) return;
    this.job = { car: v, t: 0, hp: this.game.humans.player.hp };
    this.game.hud.toast(bi('Fixing... stay by the car.', '고치는 중... 차 옆에 계세요.'), 1800);
  }

  update(dt: number): void {
    const G = this.game, j = this.job;
    if (!j) return;
    const p = G.humans.player;
    const stop = (msg: string) => { this.job = null; G.hud.toast(msg, 2000); };
    if (G.state !== 'play' || G.inside || !G.vehicles.includes(j.car)) { this.job = null; return; }
    if (Math.hypot(j.car.x - p.x, j.car.z - p.z) - j.car.ctrl.collisionRadius > 5.5) return stop(bi('You walked away: repair stopped.', '멀어져서 수리가 멈췄어요.'));
    if (p.hp < j.hp - 0.5) return stop(bi('You got hit: repair stopped.', '맞아서 수리가 멈췄어요.'));
    j.hp = p.hp;
    j.t += dt;
    if (j.t < FIX_TIME) return;
    const v = j.car;
    this.job = null;
    (G.save.flags ??= {}).kit = Math.max(0, this.count - 1); G.saveDirty = true;
    v.ctrl.hp = Math.min(1, v.ctrl.hp + 0.5);
    if (v.flat) { v.fixTire(); G.applyLook(v); }
    G.audio.tink();
    G.hud.toast(bi(`Repaired! ${this.count} kit${this.count === 1 ? '' : 's'} left.`, `수리 완료! 키트 ${this.count}개 남음.`), 2200);
  }
}
