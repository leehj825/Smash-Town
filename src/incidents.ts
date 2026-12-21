import * as THREE from 'three';
import type { Game } from './game';
import type { GameVehicle } from './vehicles';
import { paletteMaterial } from './geo';
import { dogGeometry } from './animals';
import { bi } from './i18n';
import { rand01 } from './rng';

export type IncidentKind = 'breakdown' | 'puppy' | 'thief';
interface Spot { x: number; z: number; heading: number }

/**
 * Things that happen around town: a broken-down car (fix it with a repair kit), a lost puppy (find it, then walk it to its owner's marker),
 * or a bag snatcher (the existing chase). One at a time, every few minutes, within a minute or two's walk. Each pays and wins the district's goodwill.
 */
export class Incidents {
  private cur: { kind: IncidentKind; x: number; z: number; t: number; car?: GameVehicle; ox: number; oz: number; found: boolean } | null = null;
  private timer = 150;
  private dog: THREE.Mesh | null = null;
  private dx = 0; private dz = 0; private dh = 0;
  /** Counts for the tests. */
  done = { breakdown: 0, puppy: 0, thief: 0 };

  constructor(private game: Game) {}

  get kind(): IncidentKind | null { return this.cur?.kind ?? null; }
  markers(): { x: number; z: number; color: string; flash: boolean }[] {
    const c = this.cur;
    if (!c) return [];
    if (c.kind === 'puppy' && c.found) return [{ x: c.ox, z: c.oz, color: '#7dff9a', flash: true }];
    return [{ x: c.x, z: c.z, color: c.kind === 'breakdown' ? '#ffb347' : '#7fe0ff', flash: true }];
  }
  /** Where the current thing is (for the tests and the guide arrow). */
  get target(): { x: number; z: number; car?: GameVehicle } | null { const c = this.cur; return c ? { x: c.found ? c.ox : c.x, z: c.found ? c.oz : c.z, car: c.car } : null; }

  /** A spot on a road between `min` and `max` metres from `from`. */
  private spot(from: { x: number; z: number }, min: number, max: number): Spot | null {
    const segs = this.game.world.segments.filter((s) => s.len >= 20 && Math.hypot(s.x - from.x, s.z - from.z) > min && Math.hypot(s.x - from.x, s.z - from.z) < max);
    if (!segs.length) return null;
    const s = segs[Math.floor(rand01() * segs.length)];
    const along = (rand01() - 0.5) * s.len * 0.5;
    return { x: s.x + s.dx * along, z: s.z + s.dz * along, heading: Math.atan2(s.dx, s.dz) };
  }

  start(kind?: IncidentKind): boolean {
    const G = this.game;
    if (this.cur) return false;
    // bad weather brings the breakdowns
    const bad = G.weatherKind === 'rain' || G.weatherKind === 'storm' || G.weatherKind === 'snow';
    kind ??= bad && rand01() < 0.6 ? 'breakdown' : (['breakdown', 'puppy', 'thief'] as const)[Math.floor(rand01() * 3)];
    const me = { x: G.focusX, z: G.focusZ };
    if (kind === 'thief') {
      if (G.thieves.active || !G.thieves.start()) return false;
      (G.save.flags ??= {}).inc_thief = 1;
      this.done.thief++;   // (counted when it starts: Thieves pays for the catch itself)
      return true;
    }
    const at = this.spot(me, 35, 90);
    if (!at) return false;
    if (kind === 'breakdown') {
      const car = G.spawnVehicle('sedan', 0x4aa3ff, at.x, at.z, at.heading, 'parked');
      car.ctrl.hp = 0.35; car.popTire(); G.applyLook(car);
      this.cur = { kind, x: at.x, z: at.z, t: 170, car, ox: 0, oz: 0, found: false };
      G.hud.toast(bi('A car broke down nearby (orange marker). Fix it with a repair kit: F beside it. Kits are on the phone (O).', '근처에서 차가 고장 났어요 (주황 마커). 수리 키트로 고쳐 주세요: 차 옆에서 F. 키트는 휴대폰(O)에서 사요.'), 4400);
      return true;
    }
    const home = this.spot(at, 50, 110);
    if (!home) return false;
    this.cur = { kind, x: at.x + 2, z: at.z + 2, t: 200, ox: home.x, oz: home.z, found: false };
    this.dx = at.x + 2; this.dz = at.z + 2;
    this.dog ??= (() => { const m = new THREE.Mesh(dogGeometry(), paletteMaterial({ color: 0xf0e0c0 })); m.scale.setScalar(0.8); m.castShadow = true; G.scene.add(m); return m; })();
    this.dog.visible = true;
    G.hud.toast(bi('A puppy is lost nearby (blue marker). Find it, then take it to its owner.', '근처에서 강아지를 잃어버렸어요 (파란 마커). 찾아서 주인에게 데려다주세요.'), 4200);
    return true;
  }

  end(msg: string | null): void {
    if (this.dog) this.dog.visible = false;
    this.cur = null;
    this.timer = 180 + rand01() * 200;
    if (msg) this.game.hud.toast(msg, 2600);
  }

  private reward(x: number, z: number, cash: number, rep: number, text: string): void {
    const G = this.game;
    const pay = Math.round(G.scaled(cash, 0.4) * G.delivery.weatherMul());   // (helping out in the rain pays more, like deliveries)
    G.addCash(pay, 'other');
    G.reputation.add(x, z, rep);
    G.progress.add('quests');
    G.bus.emit({ type: 'helped', x, z, amount: 2 });
    G.popups.spawn(x, 3, z, `${text} +$${pay}`, '#7dff9a');
    G.audio.cash();
  }

  update(dt: number): void {
    const G = this.game;
    if (G.state !== 'play') return;
    const c = this.cur;
    if (!c) {
      if (G.inside || G.stars > 0 || G.mode === 'sandbox' || G.daily.active || !G.clock.auto || !G.sideOpen || G.thieves.active) return;
      this.timer -= dt * G.clock.trouble();
      if (this.timer <= 0) { if (!this.start()) this.timer = 25; }
      return;
    }
    if (!G.inside) c.t -= dt;
    const p = G.humans.player;
    if (c.t <= 0 || Math.hypot(c.x - G.focusX, c.z - G.focusZ) > 320) return this.end(bi('Somebody else helped out in the end.', '결국 다른 사람이 도와줬어요.'));
    if (c.kind === 'breakdown') {
      const car = c.car!;
      if (!G.vehicles.includes(car)) return this.end(null);
      if (car.ctrl.hp >= 0.75 && !car.flat) {
        this.done.breakdown++; (G.save.flags ??= {}).inc_breakdown = 1;
        this.reward(car.x, car.z, 110, 5, bi('Thanks!', '고마워요!'));
        this.end(bi('The driver thanks you and drives off.', '운전자가 고맙다며 떠나요.'));
      }
      return;
    }
    // puppy
    if (this.dog) {
      if (!c.found) {
        this.dog.position.set(this.dx, 0.1 + Math.abs(Math.sin(performance.now() / 160)) * 0.04, this.dz);
        if (G.onFoot && Math.hypot(p.x - this.dx, p.z - this.dz) < 2.2) { c.found = true; G.hud.toast(bi('You found the puppy! Walk it to the green marker.', '강아지를 찾았어요! 초록 마커로 데려가세요.'), 3200); G.audio.tink(); }
      } else {
        // the puppy trots after you
        const a = Math.atan2(p.x - this.dx, p.z - this.dz), d = Math.hypot(p.x - this.dx, p.z - this.dz);
        if (d > 40) { this.dx = p.x; this.dz = p.z; }
        else if (d > 1.8) { this.dh = a; const sp = Math.min(7, 2 + d); this.dx += Math.sin(a) * sp * dt; this.dz += Math.cos(a) * sp * dt; }
        this.dog.position.set(this.dx, 0.1, this.dz);
        this.dog.rotation.y = this.dh;
        this.dog.visible = G.onFoot && !G.inside;
        if (Math.hypot(p.x - c.ox, p.z - c.oz) < 4 && G.onFoot) {
          this.done.puppy++; (G.save.flags ??= {}).inc_puppy = 1;
          this.reward(c.ox, c.oz, 120, 6, bi('Reunited!', '주인을 찾았어요!'));
          const adopted = !G.pet.owned && G.pet.adopt(true);
          this.end(adopted ? bi('The owner lets you keep a puppy from the same litter!', '주인이 같은 배에서 난 강아지를 선물해요!') : bi('The owner is delighted.', '주인이 아주 기뻐해요.'));
        }
      }
    }
  }
}
