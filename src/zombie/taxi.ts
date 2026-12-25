import { bi } from '../i18n';
import { rand01 } from '../rng';
import type { Beacon } from '../beacon';
import type { GameVehicle } from '../vehicles';
import { loadZ, type PushBlip, type ZombieGame, type ZRules } from './core';
import type { Survivor } from './horde';

const SEATS = 3;
const START_TIME = 150;
const PEOPLE = ['ped_female', 'ped_male', 'civic', 'student_girl', 'taxi_passenger', 'dave'];

interface Fare { s: Survivor; beacon: Beacon; x: number; z: number }

/** The last taxi: pick up whoever is still out there and bring them to the shelter at City Hall before time (or the car) runs out. */
/** How many part two asks you to rescue. */
const ACT_GOAL = 8;

export class TaxiRules implements ZRules {
  readonly title: [string, string] = ['THE LAST TAXI', '마지막 택시'];
  readonly help: [string, string] = ['Stop by the survivors, then deliver them to City Hall. Drift to shake the infected off.', '생존자 앞에 세워 태우고 시청 대피소로 데려가세요. 드리프트로 감염자를 떨쳐내요.'];
  readonly canBuild = false;
  readonly canShop = false;
  fares: Fare[] = [];
  aboard = 0;
  saved = 0;
  t = START_TIME;
  cab: GameVehicle | null = null;
  private shelter = { x: 0, z: 0 };
  private spawnT = 0;

  constructor(private z: ZombieGame) {}

  start(): void {
    const Z = this.z, G = Z.game;
    this.shelter = { x: G.world.landmarks.story.hall.x, z: G.world.landmarks.story.hall.z };
    this.fares = []; this.aboard = 0; this.saved = 0; this.t = START_TIME;
    Z.sky('night', 'rain');
    Z.setCash(0);
    Z.vaccine = 2;
    const at = G.freeSpot(this.shelter.x + 9, this.shelter.z, 2.6);
    this.cab = Z.car('taxi', at.x, at.z, 0);
    G.boardVehicle(this.cab);
    Z.beacon(this.shelter.x, this.shelter.z, 0x6ef2c2, 4);
    for (let i = 0; i < 4; i++) this.addFare();
    for (let i = 0; i < 14; i++) Z.spawnNear('walker', this.shelter.x, this.shelter.z, 30, 110);
  }

  private addFare(): void {
    const Z = this.z;
    for (let i = 0; i < 10; i++) {
      const at = Z.ring(this.shelter.x, this.shelter.z, 70, 260);
      if (!at || this.fares.some((f) => Math.hypot(f.x - at.x, f.z - at.z) < 40)) continue;
      const s = Z.addSurvivor(at.x, at.z, PEOPLE[Math.floor(rand01() * PEOPLE.length)], ['Survivor', '생존자']);
      if (!s) return;
      this.fares.push({ s, x: at.x, z: at.z, beacon: Z.beacon(at.x, at.z, 0x6bd1ff, 2.6) });
      return;
    }
  }
  private dropFare(f: Fare): void {
    this.z.removeBeacon(f.beacon);
    this.z.dropSurvivor(f.s);
    this.fares.splice(this.fares.indexOf(f), 1);
  }

  update(dt: number): void {
    const Z = this.z, G = Z.game, d = G.driving;
    this.t -= dt;
    if (this.t <= 0) { this.finish(bi('Out of time', '시간이 다 됐어요')); return; }
    // a waiting survivor can be got at: be quick
    for (const f of [...this.fares]) {
      if (!f.s.alive) { G.hud.toast(bi('Too late for one of them...', '한 사람을 놓쳤어요...'), 2500); this.dropFare(f); continue; }
      const gap = d && !G.onFoot && d.ctrl.speed < 3 && this.aboard < SEATS ? Math.hypot(d.x - f.s.h.x, d.z - f.s.h.z) : Infinity;
      f.s.follow = gap < 22; // (a stopped cab: they run for it, so one deep inside a block can still be picked up)
      if (gap < 7) {
        this.aboard++; this.t += 15;
        G.popups.spawn(f.x, 2.6, f.z, bi('Get in! +15 s', '타세요! +15초'), '#6bd1ff');
        G.audio.thump();
        this.dropFare(f);
      }
    }
    if (d && !G.onFoot && this.aboard && Math.hypot(d.x - this.shelter.x, d.z - this.shelter.z) < 10 && d.ctrl.speed < 5) this.deliver();
    while (this.fares.length < 4) { const n = this.fares.length; this.addFare(); if (this.fares.length === n) break; }
    this.spawnT -= dt;
    if (this.spawnT <= 0) {
      this.spawnT = 0.9;
      // ahead of the cab, so there is always something in the headlights
      const h = d ? d.ctrl.heading : 0;
      const many = Math.min(Z.horde.cap, 14 + this.saved * 2);
      if (Z.horde.alive() < many) Z.spawnNear(this.saved >= 3 && rand01() < 0.3 ? 'runner' : this.saved >= 6 && rand01() < 0.08 ? 'tank' : 'walker', G.focusX + Math.sin(h) * 40, G.focusZ + Math.cos(h) * 40, 0, 35);
      for (const q of Z.horde.list()) if (Math.hypot(q.h.x - G.focusX, q.h.z - G.focusZ) > 110) Z.horde.remove(q.h);
    }
  }

  private deliver(): void {
    const Z = this.z, G = Z.game, n = this.aboard;
    this.saved += n; this.aboard = 0;
    this.t += n * 20;
    Z.setCash(G.cash + n * 100 + (n === SEATS ? 100 : 0));
    if (G.driving) G.driving.ctrl.hp = Math.min(1, G.driving.ctrl.hp + 0.35); // patched up at the shelter
    Z.vaccine = Math.min(4, Z.vaccine + (n === SEATS ? 1 : 0));
    G.audio.jingle();
    G.hud.toast(bi(`${n} safe! +${n * 20} s, car patched up`, `${n}명 구출! +${n * 20}초, 차 수리`), 3200);
    if (this.saved > (loadZ().bestTaxi ?? 0)) Z.save({ bestTaxi: this.saved });
    if (Z.act !== null && this.saved >= ACT_GOAL) {
      Z.save({ rescued: this.saved });
      Z.end(true, bi('Everyone is in!', '모두 대피했어요!'), bi(`You brought ${this.saved} people to safety.`, `${this.saved}명을 구했어요.`));
    }
  }

  private finish(why: string): void {
    this.z.end(this.z.act === null && this.saved > 0, why, bi(`You brought ${this.saved} people to safety (best ${Math.max(this.saved, loadZ().bestTaxi ?? 0)}).`, `${this.saved}명을 구했어요 (최고 ${Math.max(this.saved, loadZ().bestTaxi ?? 0)}명).`));
  }

  fallen(): boolean {
    const G = this.z.game;
    this.finish(G.driving?.ctrl.wrecked ? bi('The taxi is wrecked', '택시가 부서졌어요') : bi('You were knocked out', '쓰러졌어요'));
    return true;
  }

  private nearestFare(): Fare | null {
    const G = this.z.game;
    let best: Fare | null = null, bd = Infinity;
    for (const f of this.fares) { const d = Math.hypot(f.x - G.focusX, f.z - G.focusZ); if (d < bd) { bd = d; best = f; } }
    return best;
  }

  objective(): { text: string; x?: number; z?: number } {
    const G = this.z.game, left = Math.ceil(this.t);
    if (G.onFoot && this.cab && !this.cab.ctrl.wrecked) return { text: bi(`Get back in the taxi (${left} s)`, `택시에 다시 타세요 (${left}초)`), x: this.cab.x, z: this.cab.z };
    const f = this.nearestFare();
    if (this.aboard >= SEATS || (this.aboard && !f)) return { text: bi(`Full: to City Hall! (${left} s)`, `만석: 시청으로! (${left}초)`), ...this.shelter };
    if (!f) return { text: bi(`Look for survivors (${left} s)`, `생존자 찾기 (${left}초)`) };
    return { text: bi(`Aboard ${this.aboard}/${SEATS}: stop by a survivor (${left} s)`, `탑승 ${this.aboard}/${SEATS}: 생존자 앞에 세우세요 (${left}초)`), x: f.x, z: f.z };
  }

  markers(push: PushBlip): void { push(this.shelter.x, this.shelter.z, '#6ef2c2', false, 6.5); }

  stats(): string {
    return bi(`Saved ${this.saved} · aboard ${this.aboard} · ${Math.max(0, Math.ceil(this.t))} s`, `구출 ${this.saved} · 탑승 ${this.aboard} · ${Math.max(0, Math.ceil(this.t))}초`);
  }
}
