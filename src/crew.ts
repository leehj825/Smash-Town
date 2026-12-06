// Friends as a heist crew: a driver, a hacker and a gunner, picked from the citizens who like you.
// Each helps in a different way and takes a cut; a friend you barely know (or a rowdy one) may double-cross you.
import type { Game } from './game';
import { bi } from './i18n';
import { CITIZENS, type Pers } from './citizendata';
import type { DScript } from './dialogue';
import { rand01 } from './rng';

export type CrewRole = 'driver' | 'hacker' | 'gunner';
export type Ally = 'bonnie' | 'kane' | 'donna' | 'park';
/** `npc` marks a story character instead of a townsperson; their `id` is -1. */
export interface Member { id: number; role: CrewRole; npc?: Ally }

/** The story's own characters who will ride along once you have earned them: the role, the name, the odds of a double-cross. */
const ALLIES: Record<Ally, { role: CrewRole; name: [string, string]; betray: number; ready: (G: Game) => boolean }> = {
  bonnie: { role: 'gunner', name: ['Bonnie', '보니'], betray: 0, ready: (G) => G.buddy.hired },
  kane: { role: 'hacker', name: ['Kane', '케인'], betray: 0.03, ready: (G) => G.npcs.level('kane') >= 1 },
  park: { role: 'hacker', name: ['Mr. Park', '박 영감'], betray: 0.02, ready: (G) => G.npcs.level('park') >= 1 && G.npcs.level('kane') < 1 },
  donna: { role: 'driver', name: ['Donna', '도나'], betray: 0, ready: (G) => G.npcs.level('donna') >= 1 },
};

export const CREW_MIN_BOND = 6;
export const CREW_SHARE = 0.15;      // of the cut, per member
export const ROLE_TEXT: Record<CrewRole, [string, string]> = { driver: ['driver', '운전수'], hacker: ['hacker', '해커'], gunner: ['gunner', '사수'] };
const ROLE_HELP: Record<CrewRole, [string, string]> = {
  driver: ['the police lose you faster', '경찰을 더 빨리 따돌려요'],
  hacker: ['the alarm trips late: fewer stars, more time to grab the cash', '경보가 늦게 울려요: 수배가 낮고 돈 줍는 시간이 길어요'],
  gunner: ['covers you: starts you with armor', '엄호해요: 방탄복을 입고 시작해요'],
};
const PREFER: Record<CrewRole, Pers[]> = { driver: ['rowdy', 'curious'], hacker: ['shy', 'curious'], gunner: ['rowdy', 'merchant', 'kind'] };

export class Crew {
  members: Member[] = [];
  constructor(private G: Game) {}

  /** The best-matching friends for each role (up to three), highest bond first. */
  candidates(): Member[] {
    const T = this.G.townsfolk;
    const pool = CITIZENS.filter((c) => T.bond(c.id) >= CREW_MIN_BOND && T.available(c.id)).sort((a, b) => T.bond(b.id) - T.bond(a.id));
    const out: Member[] = [], used = new Set<number>();
    // the story's own allies come first: Bonnie (once you have hired her) is a loyal gunner, Kane (once you are friends) a hacker
    const taken = new Set<CrewRole>();
    for (const a of Object.keys(ALLIES) as Ally[]) {
      const d = ALLIES[a];
      if (!taken.has(d.role) && d.ready(this.G)) { out.push({ id: -1, role: d.role, npc: a }); taken.add(d.role); }
    }
    for (const role of ['driver', 'hacker', 'gunner'] as CrewRole[]) {
      if (taken.has(role)) continue;
      const c = pool.find((x) => !used.has(x.id) && PREFER[role].includes(x.pers)) ?? pool.find((x) => !used.has(x.id));
      if (c) { used.add(c.id); out.push({ id: c.id, role }); }
    }
    return out;
  }

  has(role: CrewRole): boolean { return this.members.some((m) => m.role === role); }
  private nameOf(m: Member | number): string {
    if (typeof m !== 'number' && m.npc) return bi(ALLIES[m.npc].name[0], ALLIES[m.npc].name[1]);
    const id = typeof m === 'number' ? m : m.id;
    return bi(CITIZENS[id].name[0], CITIZENS[id].name[1]);
  }
  describe(ms: Member[] = this.members): string { return ms.map((m) => `${this.nameOf(m)} (${bi(ROLE_TEXT[m.role][0], ROLE_TEXT[m.role][1])})`).join(', '); }

  /** Ask whether to bring the friends along. Calls back with true (crew hired) or false (alone). */
  offer(done: (hired: boolean) => void): void {
    const G = this.G, cands = this.candidates();
    if (!cands.length) { done(false); return; }
    const pct = Math.round(CREW_SHARE * 100);
    const help = cands.map((m) => `${ROLE_TEXT[m.role][0]}: ${ROLE_HELP[m.role][0]}`).join(' · ');
    const helpKo = cands.map((m) => `${ROLE_TEXT[m.role][1]}: ${ROLE_HELP[m.role][1]}`).join(' · ');
    const script: DScript = {
      start: {
        id: 'start', who: ['The Plan', '계획'],
        text: [`Your friends ${this.describe(cands)} can come along. ${help}. Each takes ${pct}% of your cut, and a friend you barely know might skip with the cash. Bring them?`,
          `친구 ${this.describe(cands)}이(가) 함께할 수 있어요. ${helpKo}. 각자 몫의 ${pct}%를 가져가고, 덜 친한 친구는 돈을 들고 튈 수도 있어요. 데려갈까요?`],
        choices: [{ label: ['Bring the crew', '팀과 함께 간다'], next: 'yes' }, { label: ['Go alone', '혼자 간다'], next: 'no' }],
      },
      yes: { id: 'yes', who: ['The Plan', '계획'], text: ['Good. They will meet you on the job.', '좋아요. 현장에서 만나요.'] },
      no: { id: 'no', who: ['The Plan', '계획'], text: ['Alone, then. All the cash is yours.', '혼자 가죠. 돈은 전부 당신 몫이에요.'] },
    };
    G.dialogue.start(script, 'start', null, () => {
      const yes = G.dialogue.lastId === 'yes';
      if (yes) this.members = cands;
      done(yes);
    });
  }

  /** Chance that this friend double-crosses you: lower with a stronger bond, higher for the rowdy. */
  betrayChance(id: number, npc?: Ally): number {
    if (npc) return ALLIES[npc].betray;      // the story's allies are loyal (Kane is, after all, an informant)
    const c = CITIZENS[id], b = this.G.townsfolk.bond(id);
    return Math.max(0.02, 0.14 - b * 0.008 + (c.pers === 'rowdy' ? 0.1 : c.pers === 'shy' ? -0.04 : 0));
  }

  /** Split the cut. Returns what the player keeps and the lines to tell. */
  payOut(cut: number): { keep: number; note: string } {
    const T = this.G.townsfolk;
    if (!this.members.length) return { keep: cut, note: '' };
    let keep = cut;
    const notes: string[] = [];
    for (const m of this.members) {
      const share = Math.round(cut * CREW_SHARE);
      keep -= share;
      if (rand01() < this.betrayChance(m.id, m.npc)) {
        const grab = Math.round(cut * 0.25);
        keep -= grab;
        if (m.npc) this.G.npcs.befriend(m.npc, -3); else T.addBond(m.id, -8);
        this.G.bus.emit({ type: 'crewBetrayed' });
        notes.push(bi(`${this.nameOf(m)} double-crossed you and ran off with $${grab + share}!`, `${this.nameOf(m)}이(가) 배신하고 $${grab + share}을(를) 들고 도망쳤어요!`));
      } else {
        if (m.npc) this.G.npcs.befriend(m.npc, 1); else T.addBond(m.id, 2);
        notes.push(bi(`${this.nameOf(m)} took $${share}`, `${this.nameOf(m)} $${share}`));
      }
    }
    return { keep: Math.max(0, keep), note: notes.join('; ') };
  }

  /** The job failed: the crew scatters and is cross with you. */
  scatter(): void { for (const m of this.members) if (!m.npc) this.G.townsfolk.addBond(m.id, -1); this.members = []; }
  clear(): void { this.members = []; }
}
