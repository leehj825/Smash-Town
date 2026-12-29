/**
 * Game modes.
 *  - story:   the normal game. Your progress is saved in the chosen slot. (Its starting state is set in game.ts.)
 *  - sandbox: a free playground. Everything is unlocked, ammunition never runs out, the story is switched off and nothing is saved, so it never
 *             touches a story slot. A chaos panel on the phone sets the wanted level, the weather and the time, spawns cars and so on.
 *  - classic: the starting state the game had before modes existed ($2,000, two cars, a pistol). Automated tests run in it, so they keep their
 *             exact numbers. Pick it by hand with ?mode=classic.
 *  - zombie:  the outbreak modes (see zombie/). They have their own save and never touch a story slot.
 */
import { ACTS, part2Act } from './part2';

export type GameMode = 'story' | 'sandbox' | 'classic' | 'zombie';
export const MODE_KEY = 'smashtown.mode';

export function currentMode(): GameMode {
  try {
    if (part2Act() !== null) return 'zombie'; // (an act of the story's part two)
    const q = new URLSearchParams(location.search).get('mode');
    if (q === 'story' || q === 'sandbox' || q === 'classic' || q === 'zombie') return q;   // (Kids Play is gone: its old address and a saved choice open the story)
    if (navigator.webdriver) return 'classic';
    const m = localStorage.getItem(MODE_KEY);
    return m === 'sandbox' || m === 'zombie' ? m : 'story';
  } catch { return 'story'; }
}

/** Three save slots. Slot 1 uses the original key, so saves from before slots existed are slot 1. */
export const SLOT_KEY = 'smashtown.slot';
export function currentSlot(): number {
  try { const n = Number(localStorage.getItem(SLOT_KEY)); return n === 2 || n === 3 ? n : 1; } catch { return 1; }
}
export const slotSaveKey = (slot: number): string => (slot === 1 ? 'smashtown.save.v1' : `smashtown.save.v1.s${slot}`);

/** Story difficulty: 0 easy, 1 normal, 2 hard. It changes only two things: how fast the police heat builds and how much cash found in the world is worth. */
export const DIFF_KEY = 'smashtown.diff';
export const DIFFS = [{ heat: 0.75, money: 1.25 }, { heat: 1, money: 1 }, { heat: 1.3, money: 0.8 }] as const;
export function currentDifficulty(): 0 | 1 | 2 {
  try { if (navigator.webdriver) return 1; const d = Number(localStorage.getItem(DIFF_KEY)); return d === 0 || d === 2 ? d : 1; } catch { return 1; }
}

/** The five outbreak modes. */
export const ZKINDS = ['wave', 'week', 'night', 'turf', 'taxi'] as const;
export type ZKind = (typeof ZKINDS)[number];
export const ZKIND_KEY = 'smashtown.zkind';
export function currentZKind(): ZKind {
  const ok = (v: string | null): v is ZKind => !!v && (ZKINDS as readonly string[]).includes(v);
  try {
    const act = part2Act();
    if (act !== null) return ACTS[act].kind;
    const q = new URLSearchParams(location.search).get('z');
    if (ok(q)) return q;
    const s = localStorage.getItem(ZKIND_KEY);
    return ok(s) ? s : 'wave';
  } catch { return 'wave'; }
}
/** Progress of the outbreak modes (its own save). */
export const ZSAVE_KEY = 'smashtown.zombie.v1';
