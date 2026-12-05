import { bi } from './i18n';
import type { Game } from './game';
import type { Animal } from './country';

const NAMES: [string, string][] = [['cow', '소'], ['sheep', '양'], ['chicken', '닭'], ['horse', '말']];
const SOUNDS: [string, string][] = [['Moo!', '음메~!'], ['Baa!', '매에~!'], ['Cluck cluck!', '꼬꼬댁!'], ['Neigh!', '히이잉!']];
const FLEE_R = [8, 9, 6, 0];

/**
 * Playing with the farm animals of Willow Country: they shy away when you run at them (cows, sheep, chickens; a herd scatters inside its
 * paddock), you can pet one with F, and horses can be ridden (F to mount, F to get off; 2.1x your speed, not indoors or in a car).
 */
export class AnimalPlay {
  mounted: Animal | null = null;
  /** For the tests / the stats. */
  scared = 0;
  petted = 0;
  rideDist = 0;
  private lx = 0;
  private lz = 0;

  constructor(private G: Game) {}

  private list(): Animal[] { return this.G.world.out?.country.animals ?? []; }

  /** The nearest animal within reach (3.2 m), if you are on foot in the country. */
  near(): Animal | null {
    const G = this.G;
    if (this.mounted) return this.mounted;
    if (G.outskirts?.zone !== 'country' || !G.onFoot || G.inside) return null;
    const p = G.humans.player;
    let best: Animal | null = null, bd = 3.2;
    for (const a of this.list()) { const d = Math.hypot(a.x - p.x, a.z - p.z); if (d < bd) { bd = d; best = a; } }
    return best;
  }

  prompt(a: Animal): string {
    const n = NAMES[a.kind];
    if (this.mounted === a) return bi('[F] Get off the horse', '[F] 말에서 내리기');
    return a.kind === 3 ? bi('[F] Ride the horse', '[F] 말 타기') : bi(`[F] Pet the ${n[0]}`, `[F] ${n[1]} 쓰다듬기`);
  }

  act(a: Animal): void {
    const G = this.G, pl = G.humans.player;
    if (this.mounted === a) { this.dismount(); return; }
    if (a.kind === 3) {
      if (this.mounted) return;
      this.mounted = a; a.mounted = true;
      G.humans.rideSpeed = 2.1;
      this.lx = pl.x; this.lz = pl.z;
      G.hud.toast(bi('You are riding! (F to get off)', '말을 타고 있어요! (F로 내리기)'), 2200);
      G.popups.spawn(a.x, 3, a.z, bi(SOUNDS[3][0], SOUNDS[3][1]), '#c58a55');
      return;
    }
    a.pets = (a.pets ?? 0) + 1; this.petted++;
    G.popups.spawn(a.x, 2.6, a.z, `${bi(SOUNDS[a.kind][0], SOUNDS[a.kind][1])} ♥`, '#ff7fb0');
    G.humans.player.hp = Math.min(G.humans.player.maxHp, G.humans.player.hp + 2);
    if (a.pets === 1) { const f = (G.save.flags ??= {}); f.petted = (f.petted ?? 0) + 1; G.saveDirty = true; G.skills.add('charm', 2); }
  }

  dismount(): void {
    const a = this.mounted;
    if (!a) return;
    this.mounted = null; a.mounted = false;
    this.G.humans.rideSpeed = 1;
    a.wait = 3;
  }

  update(): void {
    const G = this.G, pl = G.humans.player;
    const m = this.mounted;
    if (m) {
      if (G.inside || G.driving || !G.onFoot || G.outskirts?.zone !== 'country') { this.dismount(); return; }
      m.x = pl.x; m.z = pl.z; m.g.position.set(pl.x, pl.y - 0.1, pl.z);
      m.g.rotation.y = pl.heading;
      this.rideDist += Math.hypot(pl.x - this.lx, pl.z - this.lz); this.lx = pl.x; this.lz = pl.z;
      if (this.rideDist > 400) { this.rideDist = 0; G.skills.add('driving', 4); }
      return;
    }
    if (G.outskirts?.zone !== 'country' || G.state !== 'play') return;
    // running at animals (on foot, fast, or in a car) scares them away from you
    const px = G.focusX, pz = G.focusZ;
    const fast = !G.onFoot || Math.hypot(pl.mvx ?? 0, pl.mvz ?? 0) > 3;
    for (const a of this.list()) {
      const r = FLEE_R[a.kind] * (fast ? 1.4 : 0.55);
      if (!r || a.fleeT) continue;
      const dx = a.x - px, dz = a.z - pz, d = Math.hypot(dx, dz);
      if (d > r) continue;
      const k = Math.max(d, 0.5);
      a.tx = Math.min(a.rect.x1 - 2, Math.max(a.rect.x0 + 2, a.x + (dx / k) * 14));
      a.tz = Math.min(a.rect.z1 - 2, Math.max(a.rect.z0 + 2, a.z + (dz / k) * 14));
      a.fleeT = 2.2; a.wait = 0; this.scared++;
    }
  }
}
