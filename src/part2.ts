/**
 * Part two of the story, 「The Outbreak」: after the ending, the five outbreak modes play as five acts.
 * An act runs as an outbreak mode after a reload (so the ordinary town never has to be switched over), and the reload back returns to
 * the story. The story save is only written when an act is won: money, guns, ammunition and how far part two has got.
 */
import { slotSaveKey, currentSlot, type ZKind } from './mode';

export const ACTS: { kind: ZKind; en: string; ko: string }[] = [
  { kind: 'night', en: 'The night ship', ko: '밤에 온 배' },
  { kind: 'week', en: 'Three days at the motel', ko: '모텔에서 3일' },
  { kind: 'taxi', en: 'Rescue calls (bring 8 to safety)', ko: '구조 무전 (8명 구하기)' },
  { kind: 'wave', en: 'Last stand at the plaza (5 waves)', ko: '광장 최후 방어 (웨이브 5번)' },
  { kind: 'turf', en: 'Take the city back (3 districts)', ko: '도시 되찾기 (구역 3곳)' },
];

const RUN_KEY = 'smashtown.part2.run';
/** The next load goes straight into the game, without the title. */
export const AUTOPLAY_KEY = 'smashtown.autoplay';

/** The act being played, if any (it lasts as long as the tab: closing the app returns to the story). */
export function part2Act(): number | null {
  try {
    const n = Number(sessionStorage.getItem(RUN_KEY) ?? NaN);
    return Number.isInteger(n) && n >= 0 && n < ACTS.length ? n : null;
  } catch { return null; }
}

export function startAct(act: number): void {
  try { sessionStorage.setItem(RUN_KEY, String(act)); sessionStorage.setItem(AUTOPLAY_KEY, '1'); } catch { return; }
  location.reload();
}

export function leaveAct(): void {
  try { sessionStorage.removeItem(RUN_KEY); sessionStorage.setItem(AUTOPLAY_KEY, '1'); } catch { /* ignore */ }
  location.reload();
}

/** What part two takes from, and gives back to, the story save. */
export interface StoryKit {
  cash: number;
  guns: string[];
  ammo: Record<string, number>;
  friends: Record<string, number>;
  /** Acts finished. */
  done: number;
}

function raw(): Record<string, any> {
  try { const d = JSON.parse(localStorage.getItem(slotSaveKey(currentSlot())) ?? '{}'); return d && typeof d === 'object' ? d : {}; } catch { return {}; }
}

export function storyKit(): StoryKit {
  const s = raw();
  return {
    cash: Math.max(0, Math.floor(Number(s.cash) || 0)),
    guns: Array.isArray(s.guns) ? s.guns : [],
    ammo: s.ammo && typeof s.ammo === 'object' ? s.ammo : {},
    friends: s.friends && typeof s.friends === 'object' ? s.friends : {},
    done: Math.max(0, Math.floor(Number(s.flags?.part2) || 0)),
  };
}

/** An act was won: keep what it left you with. */
export function winAct(act: number, cash: number, guns: string[], ammo: Record<string, number>): void {
  const s = raw();
  s.cash = Math.round(cash);
  s.guns = [...new Set([...(Array.isArray(s.guns) ? s.guns : []), ...guns])];
  s.ammo = { ...(s.ammo ?? {}), ...ammo };
  s.flags = { ...(s.flags ?? {}), part2: Math.max(Number(s.flags?.part2) || 0, act + 1) };
  try { localStorage.setItem(slotSaveKey(currentSlot()), JSON.stringify(s)); } catch { /* ignore */ }
}
