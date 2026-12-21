import type { Game } from './game';
import { bi } from './i18n';

export const MIN_JUMP = 12;
const COOLDOWN = 20;

/**
 * Stunt jumps: land a jump of 12 m or more (the concrete ramps on the wide roads, marked on the map) and it is counted and paid by its length. The best
 * jump is kept, and every five stunts put a small ramp trophy on the shelf at home (up to three). Pay comes at most once every 20 seconds, so a car
 * cannot farm a ramp.
 */
export class Stunts {
  private cool = 0;
  constructor(private game: Game) {}

  get jumps(): number { return this.game.save.flags?.jumps ?? 0; }
  get best(): number { return this.game.save.flags?.jumpBest ?? 0; }
  /** Ramp trophies on the shelf. */
  get trophies(): number { return Math.min(3, Math.floor(this.jumps / 5)); }

  update(dt: number): void { if (this.cool > 0) this.cool -= dt; }

  landed(dist: number): void {
    const G = this.game, fl = (G.save.flags ??= {});
    if (dist < MIN_JUMP) return;
    fl.jumps = this.jumps + 1;
    let msg = bi(`Stunt! ${Math.round(dist)} m (jump #${this.jumps}).`, `묘기 성공! ${Math.round(dist)}m (${this.jumps}번째).`);
    if (dist > this.best + 0.5) { fl.jumpBest = Math.round(dist); msg += ' ' + bi('New record!', '신기록!'); }
    if (this.cool <= 0) {
      const pay = G.scaled(Math.min(400, Math.round(dist * 6)), 0.4);
      G.addCash(pay, 'other');
      G.popups.spawn(G.driving?.x ?? G.focusX, 3, G.driving?.z ?? G.focusZ, `+$${pay}`, '#ffd23a');
      this.cool = COOLDOWN;
      msg += ` +$${pay}`;
    }
    if (this.jumps % 5 === 0 && this.jumps <= 15) msg += ' ' + bi('A trophy goes on your shelf at home.', '집 선반에 트로피가 놓여요.');
    G.saveDirty = true;
    G.progress.add('quests');
    G.hud.toast(msg, 3200);
  }
}
