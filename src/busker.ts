import type { Game } from './game';
import { bi } from './i18n';
import { Beacon } from './beacon';
import { rand01 } from './rng';

/**
 * A street band, thrown by the director now and then: in a plaza or a park near the player, notes float up, a crowd stops to listen and, for
 * anyone who stays a few seconds, there is a tip from the hat. It plays for a minute and a half and then packs up.
 */
export class Busker {
  private beacon = new Beacon(0xffb84d, 6);
  private spot: { x: number; z: number } | null = null;
  private left = 0;
  private near = 0;
  private paid = false;
  private noteT = 0;
  private gatherT = 0;
  count = 0;

  constructor(private game: Game) {
    game.scene.add(this.beacon.group);
    this.beacon.visible = false;
  }

  get active(): boolean { return this.left > 0; }
  get at(): { x: number; z: number } | null { return this.spot; }

  /** Start the band at the plaza or park lot nearest to (ax, az), if one is within 160 m. */
  start(ax: number, az: number): boolean {
    const G = this.game;
    if (this.active) return false;
    let best: { x: number; z: number } | null = null, bd = 160 * 160;
    for (const l of G.world.lots) {
      if (l.district !== 'plaza' && l.district !== 'park') continue;
      const x = (l.x0 + l.x1) / 2, z = (l.z0 + l.z1) / 2, d = (x - ax) ** 2 + (z - az) ** 2;
      if (d < bd) { bd = d; best = { x, z }; }
    }
    if (!best) return false;
    this.spot = best; this.left = 90; this.near = 0; this.paid = false; this.count++;
    this.beacon.setPosition(best.x, best.z); this.beacon.visible = true;
    G.hud.toast(bi('Music in the park! A street band is playing nearby.', '공원에서 음악 소리가 들려요! 근처에서 길거리 밴드가 연주해요.'), 3200);
    return true;
  }

  markers(): { x: number; z: number }[] { return this.spot && this.left > 0 ? [this.spot] : []; }

  update(dt: number): void {
    const G = this.game;
    if (this.left <= 0 || !this.spot) return;
    this.left -= dt;
    if (this.left <= 0) { this.beacon.visible = false; this.spot = null; return; }
    this.beacon.update(dt);
    this.noteT -= dt;
    if (this.noteT <= 0) { this.noteT = 1.4; G.popups.spawn(this.spot.x + (rand01() - 0.5) * 3, 3 + rand01(), this.spot.z + (rand01() - 0.5) * 3, rand01() < 0.5 ? '♪' : '♫', '#ffd98a'); }
    this.gatherT -= dt;
    if (this.gatherT <= 0) { this.gatherT = 8; G.humans.gather(this.spot.x, this.spot.z, 5, 60, 20); }
    const d = Math.hypot(G.focusX - this.spot.x, G.focusZ - this.spot.z);
    this.near = d < 12 && G.stars === 0 ? this.near + dt : Math.max(0, this.near - dt);
    if (!this.paid && this.near > 6) {
      this.paid = true;
      const tip = Math.round(35 * G.clock.workPay());
      G.addCash(tip, 'other');
      G.popups.spawn(this.spot.x, 3.5, this.spot.z, bi(`The band thanks you! +$${tip}`, `밴드가 고마워해요! +$${tip}`), '#3dff8a');
    }
  }
}
