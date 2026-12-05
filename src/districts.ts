import * as THREE from 'three';
import type { Game } from './game';
import type { District } from './world';
import { bi } from './i18n';

/** What each part of the city feels like: a tint on the fog and haze, how thick the fog is, and the name shown when you cross into it. */
interface Look { tint: number; strength: number; fog: number; name: [string, string] }
const LOOKS: Partial<Record<District, Look>> = {
  downtown: { tint: 0x7a8cff, strength: 0.18, fog: 1.0, name: ['Downtown', '시내'] },
  oldtown: { tint: 0xffb066, strength: 0.32, fog: 1.1, name: ['Old Town', '구시가지'] },
  harbor: { tint: 0xa9c4d6, strength: 0.4, fog: 1.7, name: ['The Harbor', '항구'] },
  suburb: { tint: 0xb8f0a0, strength: 0.2, fog: 0.8, name: ['The Suburbs', '교외'] },
  beach: { tint: 0xffe0a0, strength: 0.3, fog: 0.75, name: ['Sunset Beach', '선셋 해변'] },
  plaza: { tint: 0xffc0d0, strength: 0.2, fog: 0.9, name: ['City Plaza', '시청 광장'] },
  park: { tint: 0xa6ffb0, strength: 0.22, fog: 0.9, name: ['The Park', '공원'] },
  forest: { tint: 0x7fd49a, strength: 0.3, fog: 1.2, name: ['The Woods', '숲'] },
};
const NEUTRAL: Look = { tint: 0xffffff, strength: 0, fog: 1, name: ['', ''] };

/** Which district a point is in (the lot it stands in, or the nearest one: a road belongs to the lot beside it). */
export function districtAt(lots: { x0: number; x1: number; z0: number; z1: number; district: District }[], x: number, z: number): District | null {
  let best: District | null = null, bd = Infinity;
  for (const l of lots) {
    const dx = Math.max(l.x0 - x, 0, x - l.x1), dz = Math.max(l.z0 - z, 0, z - l.z1);
    const d = dx * dx + dz * dz;
    if (d < bd) { bd = d; best = l.district; if (d === 0) break; }
  }
  return best;
}

/**
 * The city's parts have their own light: the haze takes the district's tint and thickness (smoothly, as you cross a street), and a small caption names a
 * district when you enter it. It works on foot and in a car.
 */
export class Districts {
  current: District | null = null;
  private look: Look = { ...NEUTRAL };
  private tint = new THREE.Color(0xffffff);
  private timer = 0;
  private pending: District | null = null;
  private pendingT = 0;
  /** The names shown so far (a district is announced the first time, and again after a long stay elsewhere). */
  private told = new Map<District, number>();
  private clock = 0;

  constructor(private game: Game) {}

  update(dt: number): void {
    const G = this.game;
    this.clock += dt;
    this.timer -= dt;
    if (this.timer <= 0) {
      this.timer = 0.4;
      // beyond the first tunnel (x < -10) the city's districts do not apply: no look and no name
      const d = G.focusX < -10 || (G.outskirts && G.outskirts.zone !== 'city') ? null : districtAt(G.world.lots, G.focusX, G.focusZ);
      if (d === null) { this.current = null; this.pending = null; }
      else if (d !== this.current) {
        // a district counts when you have been in it for a moment (not for a step across a corner)
        if (d !== this.pending) { this.pending = d; this.pendingT = 0; }
      } else this.pending = null;
    }
    if (this.pending) {
      this.pendingT += dt;
      if (this.pendingT > 1.2) {
        this.current = this.pending; this.pending = null;
        const L = this.current ? LOOKS[this.current] : null;
        if (L && !G.inside && G.state === 'play' && this.clock - (this.told.get(this.current!) ?? -1e9) > 240) {
          this.told.set(this.current!, this.clock);
          G.hud.toast(`${bi(L.name[0], L.name[1])}`, 1800);
        }
      }
    }
    const target = (this.current && LOOKS[this.current]) || NEUTRAL;
    const k = 1 - Math.exp(-dt * 0.8);
    this.look.strength += (target.strength - this.look.strength) * k;
    this.look.fog += (target.fog - this.look.fog) * k;
    this.tint.lerp(new THREE.Color(target.tint), k);
    G.env.setDistrict(this.tint, this.look.strength, this.look.fog);
  }
}
