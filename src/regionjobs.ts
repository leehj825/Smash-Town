import { Beacon } from './beacon';
import { bi } from './i18n';
import type { Game } from './game';
import type { TimedJob } from './newregions';

export type JobHit = { job: TimedJob; x: number; z: number };

/**
 * Timed runs in the newer regions (desert time trial, runway sprint, air cargo, the isles boat race).
 * On foot, press F at the start flag; in a vehicle (a boat for the boat race) just drive through the start. Pass every gate before the clock runs out:
 * finish with more than a third of the time left for the full pay, otherwise half. The best time is saved.
 */
export class RegionJobs {
  private beacon = new Beacon(0xffd23a, 3.2);
  run: { job: TimedJob; i: number; left: number } | null = null;
  private cool = 0;
  done: Record<string, number> = {};

  constructor(private G: Game) {}

  private get jobs(): TimedJob[] { return this.G.outskirts?.region?.jobs ?? []; }

  near(): JobHit | null {
    const G = this.G;
    if (this.run || !this.jobs.length || G.inside || !G.onFoot) return null;
    const p = G.humans.player;
    for (const j of this.jobs) if (!j.boat && Math.hypot(j.start.x - p.x, j.start.z - p.z) < 4) return { job: j, x: j.start.x, z: j.start.z };
    return null;
  }

  prompt(h: JobHit): string { return bi(`[F] Start: ${h.job.en} (${h.job.time}s)`, `[F] 시작: ${h.job.ko} (${h.job.time}초)`); }
  act(h: JobHit): void { this.start(h.job); }

  start(j: TimedJob): void {
    const G = this.G;
    this.run = { job: j, i: 0, left: j.time };
    G.hud.toast(bi(`${j.en}: pass all ${j.gates.length} gates in ${j.time} seconds!`, `${j.ko}: ${j.time}초 안에 문 ${j.gates.length}개를 지나가세요!`), 3400);
  }

  private cancel(): void { this.run = null; this.G.hud.showGig(false); this.beacon.visible = false; }

  markers(): { x: number; z: number; color: string }[] {
    const m: { x: number; z: number; color: string }[] = [];
    if (this.run) { const p = this.run.job.gates[this.run.i]; if (p) m.push({ x: p.x, z: p.z, color: '#ffd23a' }); }
    else for (const j of this.jobs) m.push({ x: j.start.x, z: j.start.z, color: '#ff9a3d' });
    return m;
  }

  update(dt: number): void {
    const G = this.G;
    this.beacon.update(dt);
    this.cool = Math.max(0, this.cool - dt);
    const reg = G.outskirts?.region ?? null;
    const r = this.run;
    // driving through a start line begins the run
    if (!r && reg && this.cool <= 0 && G.state === 'play' && G.driving && !G.onFoot && G.desertRace.phase === 'idle') {
      const v = G.driving, boat = !!v.ctrl.boat;
      for (const j of reg.jobs) if (!!j.boat === boat && Math.hypot(v.ctrl.position.x - j.start.x, v.ctrl.position.z - j.start.z) < 7) { this.cool = 20; this.start(j); break; }
    }
    this.beacon.visible = !!this.run;
    if (!r) return;
    if (!reg || G.state !== 'play' || !reg.jobs.includes(r.job)) { this.cancel(); return; }
    r.left -= dt;
    const p = r.job.gates[r.i];
    this.beacon.setPosition(p.x, p.z);
    G.hud.showGig(true, bi(r.job.en.toUpperCase(), r.job.ko), bi(`Gate ${r.i + 1}/${r.job.gates.length}`, `${r.i + 1}/${r.job.gates.length}번째 문`), `${Math.max(0, Math.ceil(r.left))}s`);
    if (Math.hypot(G.focusX - p.x, G.focusZ - p.z) < (r.job.gateR ?? 9)) {
      r.i++; G.audio.cash();
      if (r.i >= r.job.gates.length) {
        const used = r.job.time - r.left, f = (G.save.flags ??= {}), key = `best_${r.job.id}`, ds = Math.round(used * 10);
        const cash = G.scaled(r.left > r.job.time / 3 ? r.job.reward : Math.round(r.job.reward / 2), 0.5);
        G.addCash(cash, 'other'); G.progress.add('quests'); this.done[r.job.id] = (this.done[r.job.id] ?? 0) + 1;
        const better = !f[key] || ds < f[key]; if (better) { f[key] = ds; G.saveDirty = true; }
        G.popups.spawn(G.focusX, 3.4, G.focusZ, bi(`${r.job.en}: ${used.toFixed(1)} s${better ? ' - new best!' : ''} +$${cash}`, `${r.job.ko}: ${used.toFixed(1)}초${better ? ' - 최고 기록!' : ''} +$${cash}`), '#ffd23a');
        this.cancel(); G.flushSave();
      }
    } else if (r.left <= 0) { this.cancel(); G.hud.toast(bi('Out of time!', '시간이 다 됐어요!'), 2400); }
  }
}
