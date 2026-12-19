import type { Game } from './game';
import { bi } from './i18n';
import type { DScript } from './dialogue';

/**
 * At one star an officer who catches up with you on foot (or in a stopped car) offers a deal: pay a fine and the wanted level is gone, or keep running.
 * Never at two stars or more, never during a story talk, and not again for a minute after you said no.
 */
const FINE = 250;
export class Negotiation {
  private cooldown = 20;
  private slow = 0;
  /** Times a deal was offered / paid (for tests). */
  offered = 0; paid = 0;
  constructor(private game: Game) {}

  update(dt: number): void {
    const G = this.game;
    this.cooldown = Math.max(0, this.cooldown - dt);
    if (G.daily.active || G.stars !== 1 || G.state !== 'play' || G.inside || G.dialogue.active || G.npcs.dialogOpen) { this.slow = 0; return; }
    const moving = G.driving && !G.onFoot ? Math.abs(G.driving.ctrl.speed) > 3 : G.humans.player.speed > 3.5;
    this.slow = moving ? 0 : this.slow + dt;
    if (this.cooldown > 0 || this.slow < 1.2) return;
    let near = false;
    for (const v of G.policeVehicles()) if (Math.hypot(v.x - G.focusX, v.z - G.focusZ) < 14) { near = true; break; }
    if (!near) return;
    this.offer();
  }

  offer(): void {
    const G = this.game;
    if (G.dialogue.active) return;
    this.offered++; this.cooldown = 70;
    const can = G.cash >= FINE;
    const script: DScript = {
      o: {
        id: 'o', who: ['Officer', '경찰관'],
        text: ['Hold it. You caused some trouble. I can write you up for $' + FINE + ' right here and forget it, or I can take you in. Your call.', `거기 서요. 소란을 피우셨군요. 현장에서 벌금 $${FINE}으로 끝내 드릴 수도, 연행할 수도 있어요. 선택하세요.`],
        choices: [
          can ? { label: [`Pay the $${FINE} fine`, `벌금 $${FINE} 내기`], next: 'paid', fx: { flag: 'negPaid' } } : { label: ['I cannot pay...', '돈이 없어요...'], next: 'broke' },
          { label: ['Run for it!', '도망친다!'], next: 'run' },
        ],
      },
      paid: { id: 'paid', who: ['Officer', '경찰관'], text: ['Smart. Stay out of trouble.', '현명하네요. 조용히 지내세요.'] },
      broke: { id: 'broke', who: ['Officer', '경찰관'], text: ['No money? Then you had better run, kid.', '돈이 없다고요? 그럼 빨리 도망치는 게 좋겠네요.'] },
      run: { id: 'run', who: ['Officer', '경찰관'], text: ['Hey! Stop right there!', '이봐! 거기 서!'] },
    };
    G.dialogue.start(script, 'o', null, () => {
      const f = (G.save.flags ??= {});
      if (f.negPaid) {
        f.negPaid = 0;
        if (G.cash >= FINE && G.stars === 1) { G.addCash(-FINE, 'other'); G.clearWanted(); this.paid++; G.hud.toast(bi(`Fine paid: -$${FINE}. The police let you go.`, `벌금 -$${FINE}. 경찰이 보내 줬어요.`), 2800); }
      }
    });
  }
}
