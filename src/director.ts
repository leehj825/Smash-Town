import type { Game } from './game';
import { TRUCK_STAGE } from './progression';
import { rand01 } from './rng';

/**
 * The director. Nobody sees it. If the player has been driving or walking about for a minute and a half with nothing going on (no wanted level, no
 * job, no race, no fight), it throws one thing into view: a bag snatcher, a street fire, a riot down the road, or a cash truck rolling by. It
 * waits at least two and a half minutes between throws and stays quiet when the player is busy, inside a building or in a menu. It follows the
 * game clock's `auto` switch, so a test that sets the time by hand is never surprised by it.
 */
export class Director {
  quiet = 0;
  private cooldown = 60;
  /** What it threw last (for tests and the stats screen). */
  last = '';
  throws = 0;

  constructor(private game: Game) {}

  /** Is something going on that keeps the player busy? */
  busy(): boolean {
    const G = this.game;
    return !!(G.stars > 0 || G.inside !== null || G.state !== 'play' || G.gigs.active || G.race.active || G.taxi.active || G.delivery.active
      || G.truckHeist.active || G.jobOnDuty(null) || G.thieves.active || !!G.riots.current || G.fires.list.length > 0 || G.accident.active || G.busker.active || G.humans.inCombat() || G.fishing.active);
  }

  /** Throw one event now (used by the timer, and by tests with a chosen kind). */
  throwOne(kind?: 'thief' | 'fire' | 'riot' | 'truck' | 'accident' | 'band'): boolean {
    const G = this.game;
    const stage = G.progression.stage();
    const pick = kind ?? ((): 'thief' | 'fire' | 'riot' | 'truck' | 'accident' | 'band' => {
      // a newcomer only meets small trouble; the cash truck waits for a name
      const r = rand01();
      if (stage < 2) return r < 0.35 ? 'thief' : r < 0.6 ? 'fire' : r < 0.8 ? 'accident' : 'band';
      if (stage < TRUCK_STAGE) return r < 0.3 ? 'thief' : r < 0.5 ? 'fire' : r < 0.7 ? 'accident' : r < 0.85 ? 'band' : 'riot';
      return r < 0.25 ? 'thief' : r < 0.45 ? 'fire' : r < 0.62 ? 'accident' : r < 0.75 ? 'band' : r < 0.88 ? 'riot' : 'truck';
    })();
    let ok = false;
    const ahead = (d: number) => {
      const h = G.driving && !G.onFoot ? G.driving.ctrl.heading : G.humans.player.heading;
      return { x: G.focusX + Math.sin(h) * d, z: G.focusZ + Math.cos(h) * d };
    };
    if (pick === 'thief') ok = G.thieves.start();
    else if (pick === 'fire') { const p = ahead(80); G.fires.ignite(p.x, p.z); ok = true; }
    else if (pick === 'band') { const p = ahead(60); ok = G.busker.start(p.x, p.z); }
    else if (pick === 'accident') { const p = ahead(80); ok = G.accident.start(p.x, p.z); }
    else if (pick === 'riot') { const p = ahead(130); ok = G.riots.start(p.x, p.z); }
    else ok = G.truckHeist.start(true);
    if (ok) { this.last = pick; this.throws++; }
    return ok;
  }

  update(dt: number): void {
    const G = this.game;
    if (!G.clock.auto) return;
    this.cooldown = Math.max(0, this.cooldown - dt);
    if (this.busy()) { this.quiet = 0; return; }
    this.quiet += dt;
    if (this.quiet >= 90 && this.cooldown <= 0) {
      if (this.throwOne()) { this.quiet = 0; this.cooldown = 150; } else this.quiet = 70; // nothing suitable right now: try again in twenty seconds
    }
  }
}
