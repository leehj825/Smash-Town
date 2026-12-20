import { Beacon } from './beacon';
import type { Game } from './game';
import { makeRng } from './geo';
import type { Human } from './humans';
import { bi } from './i18n';
import { todayKey } from './progress';
import type { GameVehicle } from './vehicles';

type Phase = 'idle' | 'count' | 'drive' | 'fight' | 'escape';
type Spot = { x: number; z: number; dx: number; dz: number; hw: number };

export const DAILY = { checkpoints: 4, fighters: 4, stars: 3, fightTime: 90, escapeTime: 150, stagePoints: 1000, secondPoints: 10, pay: 1500 };

/** The same day always gives the same route. */
export function dailyRoute(segments: readonly (Spot & { len: number })[], day: string): { start: Spot; cp: Spot[] } {
  let seed = 2166136261;
  for (let i = 0; i < day.length; i++) seed = Math.imul(seed ^ day.charCodeAt(i), 16777619);
  const rng = makeRng(seed);
  const segs = segments.filter((s) => s.len >= 34 && s.hw >= 5.5);
  const pick = (list: typeof segs): Spot => list[Math.floor(rng() * list.length)];
  const start = pick(segs);
  const cp: Spot[] = [];
  let cur = start;
  for (let n = 0; n < DAILY.checkpoints; n++) {
    const near = segs.filter((s) => {
      const d = Math.hypot(s.x - cur.x, s.z - cur.z);
      return d >= 90 && d <= 260 && [start, ...cp].every((c) => Math.hypot(c.x - s.x, c.z - s.z) >= 60);
    });
    cur = pick(near.length ? near : segs);
    cp.push(cur);
  }
  return { start, cp };
}

/**
 * The daily run: drive through four checkpoints, beat a gang crew at the last one, then lose a three-star chase. Started from the phone once the
 * story's opening is over. Failing costs nothing: however it ends, you are put back where you started. The first finished run of a day pays.
 */
export class DailyRun {
  private phase: Phase = 'idle';
  private time = 0;
  private count = 0;
  private idx = 0;
  private score = 0;
  private day = '';
  private cp: Spot[] = [];
  private car: GameVehicle | null = null;
  private crew: Human[] = [];
  private origin: { x: number; z: number; h: number; car: GameVehicle | null; keep: boolean; last: GameVehicle | null; hp: number; armor: number } | null = null;
  private beacon = new Beacon(0x35e0ff, 7.5);

  constructor(private game: Game) {
    this.beacon.visible = false;
    game.scene.add(this.beacon.group);
  }

  get active(): boolean { return this.phase !== 'idle'; }
  /** Nothing you do before the chase stage can make you wanted. */
  get noHeat(): boolean { return this.active && this.phase !== 'escape'; }
  /** The countdown: the car waits on the line. */
  get holding(): boolean { return this.phase === 'count'; }
  get stage(): Phase { return this.phase; }
  get best(): number { const d = this.game.save.daily; return d && d.day === todayKey() ? d.best : 0; }

  start(): boolean {
    const G = this.game;
    if (this.active || !G.sideOpen) return false;
    const busy = G.state !== 'play' || G.inside || G.climber.state || G.humans.player.roof || G.stars > 0 || G.dialogue.active || G.fading
      || G.gigs.active || G.race.active || G.taxi.active || G.delivery.active || G.range.running || G.roofDash.active || G.sideQuests.active
      || G.truckHeist.active || G.jobOnDuty(null) || G.challenge.survival || G.fishing.active || G.animalPlay.mounted || G.snow.mode
      || (G.outskirts && G.outskirts.zone !== 'city');
    if (busy) { G.hud.toast(bi('Finish what you are doing first (the daily run starts in town).', '하던 일을 먼저 끝내세요 (일일 런은 시내에서 시작해요).'), 2600); return false; }

    this.day = todayKey();
    const route = dailyRoute(G.world.segments, this.day);
    this.cp = route.cp;
    const pl = G.humans.player;
    const d = G.onFoot ? null : G.driving;
    this.origin = { x: d ? d.x : pl.x, z: d ? d.z : pl.z, h: d ? d.ctrl.heading : pl.heading, car: d, keep: d?.isGigTarget ?? false, last: G.lastDriven, hp: pl.hp, armor: G.humans.armor };
    if (d) { d.ai = 'parked'; d.isGigTarget = true; d.ctrl.vx = d.ctrl.vz = 0; G.driving = null; }
    G.gangs.clearCrews();
    G.clearWanted();
    for (const v of G.policeVehicles()) G.removeVehicle(v);
    G.warnT = 0; G.crashScene = null; G.recognised = null;
    G.humans.healPlayer();

    const s = route.start, c = this.cp[0];
    const sgn = (c.x - s.x) * s.dx + (c.z - s.z) * s.dz >= 0 ? 1 : -1;
    for (const v of G.vehicles.filter((q) => q.ai === 'traffic' && Math.hypot(q.x - s.x, q.z - s.z) < 14)) G.removeVehicle(v);
    this.car = G.spawnPlayer(G.save.selected, s.x, s.z, Math.atan2(s.dx * sgn, s.dz * sgn));
    this.car.owned = false;
    this.car.isGigTarget = true; // never tidied away, and getting back in is not a theft
    G.cameraRig.snap();

    let total = 0, cur = s;
    for (const p of this.cp) { total += Math.hypot(p.x - cur.x, p.z - cur.z) * 1.25; cur = p; }
    this.time = Math.round(30 + total / 20);
    this.phase = 'count'; this.count = 3; this.idx = 0; this.score = 0;
    this.beacon.setPosition(c.x, c.z); this.beacon.visible = true;
    G.hud.toast(bi('DAILY RUN! Drive, fight, escape.', '일일 런! 달리고, 싸우고, 도망치세요.'), 3000);
    return true;
  }

  /** Where the guide arrow and map route lead (nowhere during the chase). */
  guideGoal(): { x: number; z: number; label: string; prop?: boolean } | null {
    const c = this.cp[Math.min(this.idx, this.cp.length - 1)];
    return this.active && this.phase !== 'escape' && c ? { x: c.x, z: c.z, label: 'daily', prop: false } : null;
  }

  markers(): { x: number; z: number; color: string; flash: boolean }[] {
    if (this.phase === 'fight') return this.crew.filter((m) => !this.beaten(m)).map((m) => ({ x: m.x, z: m.z, color: '#35e0ff', flash: true }));
    const c = this.guideGoal();
    return c ? [{ x: c.x, z: c.z, color: '#35e0ff', flash: true }] : [];
  }

  private beaten(m: Human): boolean { return !m.active || !m.gang || m.ko || m.hp <= 0 || m.state === 8; }

  private passStage(): void {
    this.score += DAILY.stagePoints + DAILY.secondPoints * Math.max(0, Math.floor(this.time));
    this.game.audio.cash();
  }

  private startFight(): void {
    const G = this.game, c = this.cp[this.cp.length - 1];
    this.passStage();
    this.phase = 'fight'; this.time = DAILY.fightTime;
    this.beacon.visible = false;
    this.crew = [];
    for (let k = 0; k < DAILY.fighters; k++) {
      const side = k % 2 ? 1 : -1, along = (k - 1.5) * 4.5;
      const m = G.humans.spawnGang(c.x + c.dx * along - c.dz * side * (c.hw + 1.9), c.z + c.dz * along + c.dx * side * (c.hw + 1.9), 0x1fa7c9, k % 2 === 0);
      if (m) { m.hostile = true; this.crew.push(m); }
    }
    G.hud.toast(bi('Get out and take down the crew!', '내려서 패거리를 쓰러뜨리세요!'), 2800);
  }

  private startEscape(): void {
    const G = this.game;
    this.passStage();
    for (const m of this.crew) if (m.active && m.gang) G.humans.removeGangLater(m);
    this.crew = [];
    this.phase = 'escape'; this.time = DAILY.escapeTime;
    let guard = 0;
    while (G.stars < DAILY.stars && guard++ < 100) G.addHeat(10);
    G.hud.toast(bi('Now lose the police!', '이제 경찰을 따돌리세요!'), 2800);
  }

  fail(reason: string): void {
    if (this.active) this.finish(false, reason);
  }

  private finish(won: boolean, reason = ''): void {
    const G = this.game;
    const o = this.origin!;
    this.phase = 'idle';
    this.beacon.visible = false;
    G.hud.showGig(false);
    for (const m of this.crew) if (m.active && m.gang) G.humans.removeGang(m);
    this.crew = [];

    // back to where you started, as you were
    G.clearWanted();
    for (const v of G.policeVehicles()) G.removeVehicle(v);
    G.warnT = 0; G.crashScene = null; G.recognised = null;
    if (G.driving) { G.driving.ai = 'parked'; G.driving = null; }
    if (this.car && G.vehicles.includes(this.car)) G.removeVehicle(this.car);
    this.car = null;
    if (o.car && G.vehicles.includes(o.car) && !o.car.ctrl.wrecked) {
      o.car.isGigTarget = o.keep;
      G.boardVehicle(o.car);
    } else {
      G.onFoot = true;
      G.humans.setPlayerActive(true, o.x, o.z, o.h);
      G.syncFoot();
      G.cameraRig.snap();
    }
    G.lastDriven = o.last;
    G.humans.player.hp = o.hp;
    G.humans.armor = o.armor;
    this.origin = null;

    const prev = G.save.daily?.day === this.day ? G.save.daily : { day: this.day, best: 0, paid: false };
    const record = this.score > prev.best;
    let pay = 0;
    if (won && !prev.paid) { pay = G.scaled(DAILY.pay, 0.5); G.addCash(pay, 'gigs'); }
    G.save.daily = { day: this.day, best: Math.max(prev.best, this.score), paid: prev.paid || won };
    G.flushSave();
    const head = won ? bi('Daily run complete!', '일일 런 성공!') : `${bi('Daily run over', '일일 런 종료')}${reason ? ` - ${reason}` : ''}`;
    G.hud.toast(`${head} ${bi('Score', '점수')} ${this.score}${record ? bi(' - NEW BEST', ' - 신기록') : ''}${pay ? ` · +$${pay}` : ''}`, 4600);
  }

  update(dt: number): void {
    const G = this.game;
    if (!this.active) return;
    this.beacon.update(dt);
    if (this.phase !== 'escape') { G.warnT = 0; G.crashScene = null; G.recognised = null; }

    if (this.phase === 'count') {
      this.count -= dt;
      if (this.car) this.car.ctrl.vx = this.car.ctrl.vz = 0;
      if (this.count <= 0) { this.phase = 'drive'; G.hud.toast(bi('GO!', '출발!'), 900); }
    } else {
      this.time -= dt;
      if (this.phase === 'drive') {
        const c = this.cp[this.idx], d = G.onFoot ? null : G.driving;
        if (d && Math.hypot(c.x - d.x, c.z - d.z) < 9) {
          this.idx++;
          if (this.idx >= this.cp.length) this.startFight();
          else { this.beacon.setPosition(this.cp[this.idx].x, this.cp[this.idx].z); G.audio.cash(); }
        }
      } else if (this.phase === 'fight') {
        const p = G.humans.player;
        // they lose interest in someone sitting in a car, so they are turned on you again when you step out
        for (const m of this.crew) if (!this.beaten(m) && G.onFoot && Math.hypot(m.x - p.x, m.z - p.z) < 60) m.hostile = true;
        if (this.crew.every((m) => this.beaten(m))) this.startEscape();
      } else if (G.stars === 0) {
        this.passStage();
        this.finish(true);
        return;
      }
      if (this.time <= 0) { this.fail(bi('out of time', '시간 초과')); return; }
    }

    const n = this.phase === 'fight' ? 2 : this.phase === 'escape' ? 3 : 1;
    const left = this.crew.filter((m) => !this.beaten(m)).length;
    const goal = this.phase === 'fight' ? bi(`Fight: ${left} left`, `싸움: ${left}명 남음`)
      : this.phase === 'escape' ? bi('Escape: lose the police', '도주: 경찰을 따돌리세요')
      : bi(`Drive: checkpoint ${this.idx + 1}/${this.cp.length}`, `주행: 체크포인트 ${this.idx + 1}/${this.cp.length}`);
    G.hud.showGig(true, `${bi('DAILY RUN', '일일 런')} ${n}/3`, `${goal} · ${bi('Best', '최고')} ${this.best}`, `${Math.max(0, Math.ceil(this.phase === 'count' ? this.count : this.time))}${this.phase === 'count' ? '' : 's'}`);
  }
}
