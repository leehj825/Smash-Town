import type { Game } from './game';
import { bi } from './i18n';

/**
 * The first ten minutes of a new story: one line that says what to press right now, a blinking button, and a little money for each
 * thing learnt. It only follows the opening chapter (the story decides the order), starts only on a brand-new story and never blocks anything.
 */
export class Onboard {
  private el: HTMLElement | null = null;
  private lit: Element[] = [];
  private from: { x: number; z: number } | null = null;
  private driven = 0;
  private doneT = 0;

  constructor(private game: Game) {
    const G = game;
    if (G.mode === 'story' && !this.has('ob-on') && G.story.ch === 0 && G.story.step === 0) this.mark('ob-on');
  }

  private has(id: string): boolean { return !!this.game.save.tips?.includes(id); }
  private mark(id: string): void { (this.game.save.tips ??= []).push(id); this.game.saveDirty = true; }

  /** A new story that has not finished its first day yet. */
  get active(): boolean { return this.game.mode === 'story' && this.has('ob-on') && !this.has('ob-done'); }

  private reward(id: string, n: number): void {
    if (this.has(id)) return;
    this.mark(id);
    this.game.addCash(n, 'story');
    this.game.audio.cash();
    const p = this.game.humans.player;
    this.game.popups.spawn(p.x, 3.2, p.z, `+$${n}`, '#8dff7a');
  }

  private show(text: string, ...targets: string[]): void {
    if (!this.el) {
      this.el = document.createElement('div');
      this.el.id = 'onboard';
      document.getElementById('top-center')!.appendChild(this.el);
    }
    if (this.el.textContent !== text) this.el.textContent = text;
    this.el.hidden = !text;
    const next = targets.map((s) => document.querySelector(s)).filter((e): e is Element => !!e);
    for (const e of this.lit) if (!next.includes(e)) e.classList.remove('ob-pulse');
    for (const e of next) e.classList.add('ob-pulse');
    this.lit = next;
  }

  private hide(): void { if (this.el || this.lit.length) this.show(''); }

  update(dt: number): void {
    const G = this.game;
    if (this.doneT > 0) { this.doneT -= dt; if (this.doneT <= 0) this.hide(); return; }
    if (!this.active || G.state !== 'play' || G.dialogue.active) { this.hide(); return; }
    const touch = document.body.classList.contains('is-touch');
    const say = (t: [string, string], k: [string, string], ...targets: string[]) => this.show(touch ? bi(...t) : bi(...k), ...(touch ? targets : []));
    const ch = G.story.ch, step = G.story.step, kind = G.story.stepKind(), ambush = G.story.ambushPhase;
    const p = G.humans.player;
    const opening = ch === 0;

    // rewards follow the story: a step left behind has been learnt
    if (!opening || step >= 3) this.reward('ob-talk', 10);
    if (ambush === 'done' || !opening || step >= 4) this.reward('ob-fight', 15);
    if (!opening || step >= 5) this.reward('ob-tour', 15);

    if (!opening || step >= 6) {
      // the last lesson: drive a little, then the first day is over
      if (!this.has('ob-ride')) {
        if (G.driving && !G.onFoot) {
          this.driven += Math.abs(G.driving.ctrl.forwardSpeed) * dt;
          say(['Drive a little: green arrow to go, side arrows to steer', '조금 달려 보세요: 초록 화살표로 가속, 좌우 화살표로 조향'], ['Drive a little: W to go, A / D to steer', '조금 달려 보세요: W 가속, A/D 조향'], '.only-car [data-vbtn="up"]', '.only-car [data-vbtn="left"]', '.only-car [data-vbtn="right"]');
        } else say(['Get back in: walk to it and tap F', '다시 타 보세요: 다가가서 F'], ['Get back in: walk to it and press F', '다시 타 보세요: 다가가서 F'], '.only-foot [data-tap="KeyF"]');
        if (this.driven < 30) return;
        this.reward('ob-ride', 20);
      }
      this.mark('ob-done');
      this.show(bi('First day complete! The city is yours.', '첫날 완료! 이제 도시는 당신 거예요.'));
      this.doneT = 6;
      return;
    }

    if (G.inside) {
      if (kind === 'tour') this.show(bi('Look around, then walk out of the door', '둘러본 뒤 문으로 나가세요')); else this.hide();
      return;
    }

    if (kind === 'talk') {
      this.from ??= { x: p.x, z: p.z };
      if (!this.has('ob-walk')) {
        if (Math.hypot(p.x - this.from.x, p.z - this.from.z) < 4) return say(['Walk: drag the left stick', '걷기: 왼쪽 스틱을 움직여요'], ['Walk with W A S D', '걷기: W A S D'], '#stick');
        this.mark('ob-walk');
      }
      return say(['Go to the yellow diamond and tap F to talk', '노란 마름모에게 가서 F로 말을 걸어요'], ['Go to the yellow diamond and press F to talk', '노란 마름모에게 가서 F로 말을 걸어요'], '.only-foot [data-tap="KeyF"]');
    }
    if (kind === 'deliver') {
      if (ambush === 'fight') return say(['Fight: HIT to punch, KICK to kick, DODGE to roll away', '싸움: HIT 주먹, KICK 발차기, DODGE 구르기'], ['Fight: left click punches, Q kicks', '싸움: 좌클릭 주먹, Q 발차기'], '.only-foot [data-vbtn="fire"]', '.only-foot [data-tap="KeyK"]', '.only-foot [data-tap="Space"]');
      if (G.humans.batOwned && !this.has('ob-bat')) {
        if (p.weapon !== 1) return say(['Take the bat: tap the melee slot (BAG shows everything)', '방망이 들기: 근접 칸을 누르세요 (BAG에서 전부 볼 수 있어요)'], ['Take the bat: press 1 (G opens the bag)', '방망이 들기: 1 (G는 가방)'], '#loadout [data-slot="melee"]', '#btn-gear');
        this.mark('ob-bat');
      }
      return this.show(bi('Follow the pink marker (it is on the little map too)', '분홍 마커를 따라가세요 (작은 지도에도 보여요)'));
    }
    if (kind === 'tour') return say(['Walk to a marked door and tap F to go in', '표시된 문으로 가서 F로 들어가요'], ['Walk to a marked door and press F to go in', '표시된 문으로 가서 F로 들어가요'], '.only-foot [data-tap="KeyF"]');
    if (kind === 'ride') return say(['Get wheels: walk to a parked car and tap F', '탈것 구하기: 세워진 차로 가서 F'], ['Get wheels: walk to a parked car and press F', '탈것 구하기: 세워진 차로 가서 F'], '.only-foot [data-tap="KeyF"]');
    this.hide();
  }
}
