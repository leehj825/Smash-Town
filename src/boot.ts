/**
 * The first script of the page. It shows the title at once and loads the game only after PLAY, so choosing a mode, a difficulty or a save
 * slot costs no reload. Automated test browsers load the game straight away (add ?title=1 to get the player's way).
 */
import { applyDom, bi, getLang } from './i18n';
import { AUTOPLAY_KEY } from './part2';
import { buildTitle } from './title';

const titleEl = document.getElementById('title')!;
const loadingEl = document.getElementById('loading')!;
const playBtn = document.getElementById('btn-play')!;
const text = document.getElementById('loading-text')!;

function failed(err: unknown): void {
  console.error(err);
  loadingEl.hidden = false;
  text.textContent = bi('The game could not be loaded. Tap to try again.', '게임을 불러오지 못했어요. 눌러서 다시 시도하세요.');
  loadingEl.addEventListener('click', () => location.reload(), { once: true });
}

if (navigator.webdriver && !new URLSearchParams(location.search).has('title')) {
  loadingEl.hidden = false;
  void import('./main').catch(failed);
} else {
  let started = false, nav = -1, held = true;
  const play = (): void => {
    if (started) return;
    started = true;
    window.removeEventListener('keydown', onKey);
    document.documentElement.dataset.autostart = '1';
    titleEl.hidden = true;
    loadingEl.hidden = false;
    text.textContent = bi('Loading the town...', '도시를 불러오는 중...');
    // let the loading screen be drawn first: building the town keeps the browser busy for a moment
    requestAnimationFrame(() => requestAnimationFrame(() => void import('./main').catch(failed)));
  };
  const onKey = (e: KeyboardEvent): void => { if (e.code === 'Enter') { e.preventDefault(); play(); } };
  // a gamepad works on the title too: the D-pad moves between the buttons, A presses, Start plays
  const pollPad = (): void => {
    if (started) return;
    requestAnimationFrame(pollPad);
    const pad = navigator.getGamepads?.().find((p) => !!p);
    if (!pad) return;
    const down = (i: number): boolean => !!pad.buttons[i]?.pressed;
    const any = [0, 9, 12, 13, 14, 15].some(down);
    if (held || !any) { held = any; return; }
    held = true;
    if (down(9)) { play(); return; }
    const btns = Array.from(titleEl.querySelectorAll<HTMLButtonElement>('button')).filter((b) => b.offsetParent);
    if (down(0)) { (btns[nav] ?? playBtn).click(); return; }
    nav = (nav + (down(13) || down(15) ? 1 : -1) + btns.length) % btns.length;
    btns.forEach((b, k) => b.classList.toggle('pad-focus', k === nav));
  };
  const build = (): void => buildTitle(() => { build(); nav = -1; });

  applyDom();
  document.documentElement.lang = getLang();
  build();
  playBtn.addEventListener('click', play);
  window.addEventListener('keydown', onKey);
  titleEl.hidden = false;
  pollPad();
  // going into or out of an act of part two: no title in between
  try { if (sessionStorage.getItem(AUTOPLAY_KEY)) { sessionStorage.removeItem(AUTOPLAY_KEY); play(); } } catch { /* ignore */ }
}
