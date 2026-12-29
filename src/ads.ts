/**
 * Rewarded ads. Only the Android app has them (it puts window.SmashAds on the page, see android/.../Ads.java); in a browser nothing is
 * offered. Always the player's own choice, a reward only for a finished ad, and at most DAILY of them a day.
 */
interface Bridge { ready(): boolean; show(request: number): void }

declare global {
  interface Window { SmashAds?: Bridge; __smashAdDone?: (request: number, earned: boolean) => void }
}

export const DAILY = 5;
const KEY = 'smashtown.ads';

function today(): { day: string; n: number } {
  const day = new Date().toDateString();
  try {
    const d = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    if (d.day === day) return { day, n: Number(d.n) || 0 };
  } catch { /* a fresh count */ }
  return { day, n: 0 };
}

let request = 0;
let waiting: ((earned: boolean) => void) | null = null;

/** The game stands still and keeps quiet while an ad is up (set by main.ts). */
export const adHooks: { pause?: () => void; resume?: () => void } = {};

export function adReady(): boolean {
  return !!window.SmashAds && !waiting && today().n < DAILY && window.SmashAds.ready();
}

/** Show an ad; `done` hears whether the reward was earned. */
export function watchAd(done: (earned: boolean) => void): void {
  if (!adReady()) return;
  const id = ++request;
  waiting = done;
  window.__smashAdDone = (n, earned) => {
    if (n !== id || !waiting) return;
    const f = waiting;
    waiting = null;
    if (earned) {
      const t = today();
      try { localStorage.setItem(KEY, JSON.stringify({ day: t.day, n: t.n + 1 })); } catch { /* ignore */ }
    }
    adHooks.resume?.();
    f(earned);
  };
  adHooks.pause?.();
  window.SmashAds!.show(id);
}
