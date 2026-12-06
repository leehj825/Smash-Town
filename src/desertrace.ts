import { Beacon } from './beacon';
import { bi } from './i18n';
import type { Game } from './game';
import type { GameVehicle } from './vehicles';
import type { P } from './outhelp';

const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));
const PAY = [900, 450, 200, 0];
const GATE_R = 15;

interface Rival { v: GameVehicle; name: string; skill: number; idx: number; ti: number; done: boolean; stuck: number; rev: number }

/**
 * The Redrock Buggy Rally: drive any ground vehicle (the buggies parked at the start are free) onto the start line on the far side of the
 * canyon track and three rival buggies line up. Two laps (16 gates) with three dirt jumps; the finish order pays 1st $900, 2nd $450, 3rd $200.
 */
export class DesertRace {
  private beacon = new Beacon(0xff9a3d, 7);
  phase: 'idle' | 'count' | 'run' = 'idle';
  private rivals: Rival[] = [];
  private idx = 0;
  private t = 0;
  private count = 0;
  private cool = 0;
  private clean = 0;
  place = 0;
  wins = 0;
  readonly buggies: GameVehicle[] = [];

  constructor(private G: Game) {
    G.scene.add(this.beacon.group);
    this.beacon.visible = false;
    this.wins = (G.save.flags ?? {}).rallyWins ?? 0;
  }

  private get race() { return this.G.outskirts?.region?.race ?? null; }

  /** Two free buggies wait beside the start line. */
  spawnBuggies(): void {
    const G = this.G, reg = G.world.out?.regions.find((r) => r.race), rc = reg?.race;
    if (!rc) return;
    const fx = Math.sin(rc.heading), fz = Math.cos(rc.heading);
    for (const s of [-1, 1]) {
      const v = G.spawnVehicle('buggy', s < 0 ? 0xff7a1a : 0x2f9ad1, rc.start.x + fz * 11 * s - fx * 14, rc.start.z - fx * 11 * s - fz * 14, rc.heading, 'parked');
      v.isGigTarget = true; this.buggies.push(v);
    }
  }

  markers(): { x: number; z: number; color: string }[] {
    const rc = this.race;
    if (!rc) return [];
    if (this.phase === 'run') { const p = rc.gates[this.idx]; return p ? [{ x: p.x, z: p.z, color: '#ffd23a' }] : []; }
    return [{ x: rc.start.x, z: rc.start.z, color: '#ff9a3d' }];
  }

  private begin(): void {
    const G = this.G, rc = this.race!;
    const fx = Math.sin(rc.heading), fz = Math.cos(rc.heading), rx = fz, rz = -fx;
    const specs = [{ name: 'RED', color: 0xd62d3a, skill: 0.93, side: -3.2, back: 6 }, { name: 'BLUE', color: 0x2f7fd6, skill: 0.87, side: 3.2, back: 10 }, { name: 'GREEN', color: 0x2fb87a, skill: 0.8, side: 0, back: 14 }];
    this.rivals = specs.map((s) => {
      const v = G.spawnVehicle('buggy', s.color, rc.start.x + rx * s.side - fx * s.back, rc.start.z + rz * s.side - fz * s.back, rc.heading, 'parked', true);
      v.isGigTarget = true; v.control.handbrake = true;
      return { v, name: s.name, skill: s.skill, idx: 0, ti: 0, done: false, stuck: 0, rev: 0 };
    });
    this.phase = 'count'; this.count = 3.5; this.idx = 0; this.t = 0; this.place = 4;
    G.hud.toast(bi('Buggy Rally: 2 laps, 3 jumps, 3 rivals. Get ready...', '버기 랠리: 2바퀴, 점프 3번, 라이벌 3명. 준비...'), 2800);
  }

  private end(removeNow = false): void {
    const G = this.G;
    this.phase = 'idle'; this.cool = 25; G.hud.showGig(false);
    if (removeNow) { for (const r of this.rivals) G.removeVehicle(r.v); this.rivals = []; }
    else this.clean = 8;
  }

  /** Where this player stands among the racers: 1 = leading. */
  private rank(): number {
    const rc = this.race!, G = this.G;
    const c = rc.gates[this.idx];
    const me = this.idx * 1e5 - (c ? Math.hypot(c.x - G.focusX, c.z - G.focusZ) : 0);
    let place = 1;
    for (const r of this.rivals) {
      const g = rc.gates[r.idx];
      if ((r.done ? 1e9 : r.idx * 1e5 - (g ? Math.hypot(g.x - r.v.x, g.z - r.v.z) : 0)) > me) place++;
    }
    return place;
  }

  /** Control of the rivals (called just before the vehicles move). */
  drive(dt: number): void {
    if (this.phase === 'idle' || !this.race) return;
    const G = this.G, rc = this.race, tr = rc.track, N = tr.length;
    for (const r of this.rivals) {
      const v = r.v, c = v.ctrl, ctl = v.control;
      if (this.phase === 'count' || r.done) { ctl.throttle = 0; ctl.steer = 0; ctl.handbrake = true; ctl.nitro = false; continue; }
      // the nearest track point just ahead of where this buggy last was
      let best = r.ti, bd = Infinity;
      for (let k = -3; k <= 14; k++) { const i = (r.ti + k + N) % N, d = Math.hypot(tr[i].x - v.x, tr[i].z - v.z); if (d < bd) { bd = d; best = i; } }
      r.ti = best;
      const tg = tr[(best + 5) % N];
      const diff = wrap(Math.atan2(tg.x - v.x, tg.z - v.z) - c.heading);
      ctl.steer = clamp(-diff * 2.6, -1, 1); ctl.nitro = false;
      ctl.handbrake = Math.abs(diff) > 1.3 && c.speed > 14;
      if (r.rev > 0) { r.rev -= dt; ctl.throttle = -1; ctl.steer = -ctl.steer; ctl.handbrake = false; continue; }
      let want = c.stats.maxSpeed * r.skill;
      const a = Math.abs(diff);
      if (a > 0.9) want = Math.min(want, 10); else if (a > 0.5) want = Math.min(want, 18); else if (a > 0.25) want = Math.min(want, 27);
      ctl.throttle = c.forwardSpeed < want ? 1 : c.forwardSpeed > want + 3 ? -1 : 0;
      if (c.speed < 1 && !c.airborne) { r.stuck += dt; if (r.stuck > 1.5) { r.stuck = 0; r.rev = 1.0; } } else r.stuck = Math.max(0, r.stuck - dt);
      const g = rc.gates[r.idx];
      if (g && Math.hypot(g.x - v.x, g.z - v.z) < GATE_R) { r.idx++; if (r.idx >= rc.gates.length) r.done = true; }
    }
    void G;
  }

  update(dt: number): void {
    const G = this.G, rc = this.race;
    this.beacon.update(dt);
    this.cool = Math.max(0, this.cool - dt);
    if (this.clean > 0) { this.clean -= dt; if (this.clean <= 0) { for (const r of this.rivals) G.removeVehicle(r.v); this.rivals = []; } }
    this.beacon.visible = !!rc && this.phase === 'idle';
    if (!rc) { if (this.phase !== 'idle') this.end(true); return; }
    if (this.phase === 'idle') {
      this.beacon.setPosition(rc.start.x, rc.start.z);
      const d = G.driving;
      if (this.cool <= 0 && !this.clean && G.state === 'play' && d && !G.onFoot && !d.ctrl.boat && !d.ctrl.flight && G.stars === 0 && !G.regionJobs.run
        && Math.hypot(d.x - rc.start.x, d.z - rc.start.z) < 8) this.begin();
      return;
    }
    if (G.state !== 'play' || G.stars > 0 || !G.driving || G.onFoot || this.t > 220) { G.hud.toast(bi('Rally cancelled.', '랠리를 취소했어요.'), 2000); this.end(true); return; }
    if (this.phase === 'count') {
      this.count -= dt;
      G.hud.showGig(true, bi('BUGGY RALLY', '버기 랠리'), bi('Get ready...', '준비...'), String(Math.max(1, Math.ceil(this.count))));
      if (this.count <= 0) { this.phase = 'run'; G.audio.cash(); G.hud.toast(bi('GO!', '출발!'), 1200); }
      return;
    }
    this.t += dt;
    const g = rc.gates[this.idx];
    this.beacon.visible = true; this.beacon.setPosition(g.x, g.z);
    if (Math.hypot(G.focusX - g.x, G.focusZ - g.z) < GATE_R) { this.idx++; G.audio.tink(); }
    this.place = this.rank();
    if (this.idx >= rc.gates.length) { this.finish(); return; }
    G.hud.showGig(true, bi(`RALLY  ${this.place}/4`, `랠리  ${this.place}/4`), bi(`Gate ${this.idx + 1}/${rc.gates.length}`, `${this.idx + 1}/${rc.gates.length}번째 문`), `${this.t.toFixed(0)}s`);
  }

  private finish(): void {
    const G = this.G;
    const place = 1 + this.rivals.filter((r) => r.done).length;
    const cash = G.scaled(PAY[place - 1], 0.5);
    const f = (G.save.flags ??= {}), ds = Math.round(this.t * 10);
    if (cash > 0) { G.addCash(cash, 'other'); G.audio.cash(); G.progress.add('quests'); }
    if (place === 1) { this.wins++; f.rallyWins = this.wins; }
    const better = place === 1 && (!f.best_rally || ds < f.best_rally); if (better) f.best_rally = ds;
    G.saveDirty = true;
    G.popups.spawn(G.focusX, 3.4, G.focusZ, bi(`${['1st', '2nd', '3rd', '4th'][place - 1]} place! ${this.t.toFixed(1)} s${better ? ' - new best!' : ''}${cash ? ` +$${cash}` : ''}`, `${place}등! ${this.t.toFixed(1)}초${better ? ' - 최고 기록!' : ''}${cash ? ` +$${cash}` : ''}`), place === 1 ? '#ffd23a' : '#ffffff');
    this.place = place;
    this.end(false); G.flushSave();
  }
}

export type RaceData = { track: P[]; start: P; heading: number; gates: P[] };
