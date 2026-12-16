import type { Game } from './game';
import { bi } from './i18n';
import { AREA_NAMES } from './reputation';

/**
 * The morning paper: at seven every day a short digest of what you did in the city the day before (accidents, fights, blasts, good deeds, the district's mood).
 * It only listens to the event bus and the reputation, so nothing else has to know about it.
 */
export class MorningPaper {
  private n = { runOver: 0, assault: 0, killed: 0, blast: 0, helped: 0 };
  private lastHour = -1;
  private repAtIssue: Record<string, number> = {};
  /** The last issue's text (for tests). */
  last = '';
  lastScore = '';

  constructor(private game: Game) {
    const bus = game.bus;
    bus.on('civRunOver', () => this.n.runOver++);
    bus.on('civAssaulted', () => this.n.assault++);
    bus.on('civKilled', (e) => { if (e.byPlayer) this.n.killed++; });
    bus.on('explosion', (e) => { if (e.byPlayer) this.n.blast++; });
    bus.on('helped', () => this.n.helped++);
  }

  update(): void {
    const G = this.game, h = G.clock.hour;
    const crossed = this.lastHour >= 0 && this.lastHour < 7 && h >= 7;
    const evening = this.lastHour >= 0 && this.lastHour < 21 && h >= 21;
    this.lastHour = h;
    if (evening && G.state === 'play') this.scoreboard();
    if (crossed && G.state === 'play' && !G.inside) this.issue();
  }

  /** The evening driving scoreboard: one line (distance, crashes, offences), then the counters start over. */
  scoreboard(): string {
    const G = this.game, st = G.driveStats;
    const km = st.dist / 1000;
    const grade = st.crashes === 0 && st.offences === 0 ? 'A' : st.crashes <= 1 && st.offences <= 2 ? 'B' : 'C';
    G.driveStats = { dist: 0, crashes: 0, offences: 0, lastCrash: -9 };
    if (km < 0.3) { this.lastScore = ''; return ''; }
    this.lastScore = bi(`Today's driving ${grade}: ${km.toFixed(1)} km, ${st.crashes} crashes, ${st.offences} violations`, `오늘의 운전 ${grade}: ${km.toFixed(1)} km, 사고 ${st.crashes}건, 위반 ${st.offences}건`);
    G.hud.toast(this.lastScore, 5200);
    if (grade === 'A') G.addCash(40, 'other');
    return this.lastScore;
  }

  /** Print today's paper now (the clock does this at seven). */
  issue(): string {
    const G = this.game, n = this.n;
    const rep = G.save.rep ?? {};
    const lines: [string, string][] = [];
    if (n.killed) lines.push([`${n.killed} killed in the streets`, `거리에서 ${n.killed}명 사망`]);
    if (n.runOver) lines.push([`${n.runOver} knocked down by a car`, `차에 치인 사람 ${n.runOver}명`]);
    if (n.assault) lines.push([`${n.assault} street fights`, `거리 싸움 ${n.assault}건`]);
    if (n.blast) lines.push([`${n.blast} blasts`, `폭발 ${n.blast}건`]);
    if (n.helped) lines.push([`${n.helped} neighbours helped`, `도움받은 이웃 ${n.helped}명`]);
    const moods: [string, string][] = [];
    for (const k of Object.keys(rep)) {
      const d = (rep[k] ?? 0) - (this.repAtIssue[k] ?? 0);
      const name = (AREA_NAMES as Record<string, [string, string]>)[k];
      if (name && Math.abs(d) >= 3) moods.push(d > 0 ? [`${name[0]} thinks better of you`, `${name[1]}의 민심이 좋아졌어요`] : [`${name[0]} is uneasy about you`, `${name[1]}의 민심이 나빠졌어요`]);
    }
    this.repAtIssue = { ...rep };
    this.n = { runOver: 0, assault: 0, killed: 0, blast: 0, helped: 0 };
    const all = [...lines, ...moods];
    const en = all.length ? all.map((l) => l[0]).join(' · ') : 'A quiet day in town. Nothing to report.';
    const ko = all.length ? all.map((l) => l[1]).join(' · ') : '조용한 하루였어요. 특별한 소식이 없어요.';
    this.last = bi(en, ko);
    G.hud.toast(bi('Morning paper: ', '조간신문: ') + this.last, 5200);
    return this.last;
  }
}
