import { reseedRuntime, setRandomSource } from './rng';
import * as THREE from 'three';
import { OutlinePass } from './outline';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

import { applyDom, bi, getLang, onLangChange, setLang, t, type Lang } from './i18n';
import { Input } from './input';
import { buildOutskirts } from './outskirts';
import { buildWorld } from './world';
import { buildProps } from './props';
import { Environment, type TimeOfDay } from './environment';
import { Vfx } from './vfx';
import { CameraRig } from './cameraRig';
import { Hud } from './hud';
import { Game } from './game';
import { BigMap } from './bigmap';
import { Radio, STATIONS } from './radio';
import { DjTalk } from './djtalk';
import { planHeist } from './heistplan';
import { runBench } from './bench';
import { Weather, type WeatherKind } from './weather';
import { ControlsPanel, HowToPlay, StatsPanel, type Modal } from './overlays';
import { settings, saveSettings } from './settings';
import { SAVE_KEY, SLOT_KEY, currentSlot, slotSaveKey } from './game';
import { MODE_KEY, DIFF_KEY } from './mode';
import { setupTouch } from './touch';
import { rand01 } from './rng';

type Quality = 'high' | 'medium' | 'low';
const QUALITY_KEY = 'smashtown.quality';
const TIME_KEY = 'smashtown.time';
const AUDIO_KEY = 'smashtown.audio';
// ordinary civilian cars (police are never counted here)
const TRAFFIC: Record<Quality, number> = { high: 18, medium: 12, low: 8 };

const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || matchMedia('(pointer: coarse)').matches;

function storedGet(key: string): string | null {
  try { return localStorage.getItem(key); } catch { return null; }
}
function storedSet(key: string, value: string): void {
  try { localStorage.setItem(key, value); } catch { /* ignore */ }
}

// ---------------------------------------------------------------- renderer / scene
function showError(msg: string): void {
  let box = document.getElementById('err');
  if (!box) {
    box = document.createElement('pre');
    box.id = 'err';
    document.body.appendChild(box);
  }
  box.textContent += msg + '\n';
}
window.addEventListener('error', (e) => showError(`Error: ${e.message}`));
window.addEventListener('unhandledrejection', (e) => showError(`Error: ${String(e.reason)}`));

const canvas = document.getElementById('game') as HTMLCanvasElement;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.type = THREE.PCFSoftShadowMap; // softer shadow edges

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, 1, 1, 900);
const env = new Environment(scene);

const world = buildWorld();
world.out = buildOutskirts(world);
scene.add(world.group);
const vfx = new Vfx();
scene.add(vfx.group);
const props = buildProps(world, vfx);
scene.add(props.group);

const input = new Input();
input.attachCanvas(canvas);
setupTouch(input);
const cameraRig = new CameraRig(camera);
cameraRig.obstacles = world.boxes;
const hud = new Hud(world);
const game = new Game({ scene, world, props, vfx, hud, input, env, cameraRig });
game.humans.renderer.viewCamera = camera;   // (a person outside the picture is not drawn)
const bigmap = new BigMap(game);
const radio = new Radio(game.audio);
const dj = new DjTalk(game, radio, () => weather.kind);
const weather = new Weather(env, game.audio);
scene.add(weather.group);
weather.addPuddles(game.world.segments);
weather.addSnow(game.world.lots);
{ const mo = new Date().getMonth(); const se = mo >= 8 && mo <= 10 ? 'autumn' : mo === 11 || mo <= 1 ? 'winter' : 'normal'; props.setSeason(se); game.seasonDecor.set(se); }
game.radioDuck = (v) => radio.setDuck(v);
const controlsPanel = new ControlsPanel();
const howto = new HowToPlay();
const statsPanel = new StatsPanel(game);
const modals: Modal[] = [controlsPanel, howto, statsPanel, bigmap];
const openModal = (): Modal | undefined => modals.find((m) => m.isOpen);

// ---------------------------------------------------------------- post-processing / quality
const composer = new EffectComposer(renderer);
const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.55, 0.5, 1.0);
composer.addPass(new RenderPass(scene, camera));
// the scene's depth is kept so the outline pass can read it
for (const rt of [composer.renderTarget1, composer.renderTarget2]) { rt.depthTexture = new THREE.DepthTexture(1, 1); rt.depthTexture.type = THREE.UnsignedIntType; }
const outline = new OutlinePass(camera);
composer.addPass(outline);
composer.addPass(bloom);
composer.addPass(new OutputPass());

let quality: Quality = 'high';
/** On phones the game steps the graphics down by itself when the frame rate stays low (until the player picks a setting by hand). */
let autoQuality = isMobile;
let outlineAutoOff = false;
let slowT = 0;
let fastT = 0;
/** The fine step of the automatic quality ladder: 1 is the tier's own distances, less shortens them (props, chunks, people, cars) before the tier itself drops. */
let detailScale = 1;
/** Photo mode (H): the HUD hides, the world freezes, you look around freely and Enter saves a picture. */
let photo = false;
let blackoutT = 0;
let photoSave = false;
function setPhoto(on: boolean): void {
  photo = on;
  const hudEl = document.getElementById('hud')!, hint = document.getElementById('photo-hint')!;
  hudEl.style.visibility = on ? 'hidden' : '';
  hint.hidden = !on;
  hint.textContent = bi('PHOTO MODE - move the mouse to look, [Enter] save a picture, [H] exit', '사진 모드 - 마우스로 둘러보기, [Enter] 사진 저장, [H] 종료');
}

let appliedTier: Quality | null = null;
function applyQuality(q: Quality): void {
  const tierChanged = q !== appliedTier;   // (a finer step of the auto ladder only moves distances and budgets: no shader rebuilds, no resize)
  appliedTier = q;
  quality = q;
  storedSet(QUALITY_KEY, q);
  const shadows = q !== 'low';
  renderer.shadowMap.enabled = shadows;
  env.sun.castShadow = shadows;
  if (tierChanged) env.setShadowMapSize(isMobile ? 512 : 1024);
  bloom.enabled = q === 'high';
  outline.enabled = q !== 'low' && settings.lines > 0 && !/[?&]outline=0/.test(location.search) && !outlineAutoOff;
  outline.scale = settings.lines;
  game.useBlob = !shadows;
  game.trafficTarget = TRAFFIC[q];
  // the people's own models cost triangles (about 10,000 each): everybody in the picture on High, the nearer ones on Medium, only the closest on Low (the hero always has his)
  const r = game.humans.renderer;
  const ds = detailScale;
  r.budget = Math.round((q === 'high' ? 30 : q === 'medium' ? 14 : 6) * ds); r.radius = (q === 'high' ? 70 : q === 'medium' ? 45 : 28) * ds;
  game.chunkRadius = (q === 'high' ? 520 : q === 'medium' ? 380 : 280) * (0.5 + 0.5 * ds);
  props.setDrawRadius((q === 'high' ? 170 : q === 'medium' ? 120 : 80) * ds);
  game.carModelBudget = Math.max(3, Math.round((q === 'high' ? 34 : q === 'medium' ? 14 : 5) * ds));   // (parked and passing cars near the camera with their models)
  props.setVegetation(q === 'high' ? 0.7 : q === 'medium' ? 0.4 : 0.25);
  game.world.detail.visible = q === 'high';
  props.setDecor(q === 'high' ? 2 : q === 'medium' ? 1 : 0);
  game.lights.visible = q !== 'low';
  game.animals.visible = q !== 'low';
  if (tierChanged) {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, q === 'low' ? 1.25 : 2));
    resize();
    scene.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(m)) m.forEach((x) => (x.needsUpdate = true));
      else if (m) m.needsUpdate = true;
    });
  }
  document.querySelectorAll<HTMLElement>('.quality').forEach((b) => b.classList.toggle('sel', b.dataset.q === q));
}

function resize(): void {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setSize(w, h, false);
  composer.setPixelRatio(renderer.getPixelRatio());
  composer.setSize(w, h);
  outline.setSize(w * renderer.getPixelRatio(), h * renderer.getPixelRatio());
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);

const TSIZE_KEY = 'smashtown.touchsize';
function applyTouchSize(v: number): void {
  document.documentElement.style.setProperty('--tbs', String(v));
  storedSet(TSIZE_KEY, String(v));
  document.querySelectorAll<HTMLElement>('.tsize').forEach((b) => b.classList.toggle('sel', Number(b.dataset.t) === v));
}
document.querySelectorAll<HTMLElement>('.tsize').forEach((b) => b.addEventListener('click', () => applyTouchSize(Number(b.dataset.t))));
applyTouchSize([0.85, 1, 1.25].includes(Number(storedGet(TSIZE_KEY))) ? Number(storedGet(TSIZE_KEY)) : 1);
const TSIDE_KEY = 'smashtown.touchside';
function applyTouchSide(v: number): void {
  document.body.classList.toggle('lefty', v === 1);
  storedSet(TSIDE_KEY, String(v));
  document.querySelectorAll<HTMLElement>('.tside').forEach((b) => b.classList.toggle('sel', Number(b.dataset.s) === v));
}
document.querySelectorAll<HTMLElement>('.tside').forEach((b) => b.addEventListener('click', () => applyTouchSide(Number(b.dataset.s))));
applyTouchSide(storedGet(TSIDE_KEY) === '1' ? 1 : 0);
const savedQ = storedGet(QUALITY_KEY);
applyQuality(savedQ === 'high' || savedQ === 'medium' || savedQ === 'low' ? savedQ : isMobile ? 'medium' : 'high');

// ---------------------------------------------------------------- time of day / audio
const clockEl = document.getElementById('clock');
let lastClockBand = '';
function applyTime(t: TimeOfDay, instant = false): void {
  env.setTime(t, instant);
  (game as { clock?: { setBand(t: TimeOfDay): void } } | undefined)?.clock?.setBand(t);
  storedSet(TIME_KEY, t);
  document.querySelectorAll<HTMLElement>('.tod').forEach((b) => b.classList.toggle('sel', b.dataset.t === t));
}
const savedT = storedGet(TIME_KEY);
applyTime(savedT === 'noon' || savedT === 'sunset' || savedT === 'night' ? savedT : 'noon', true);

const RADIO_KEY = 'smashtown.radio2';
type RadioChoice = 'off' | '0' | '1' | '2';
const radioChoice = (): RadioChoice => { const v = storedGet(RADIO_KEY); return v === '0' || v === '1' || v === '2' ? v : v === 'off' ? 'off' : '0'; };
function applyRadio(v: RadioChoice, announce = false): void {
  storedSet(RADIO_KEY, v);
  if (v !== 'off') radio.setStation(Number(v));
  radio.setEnabled(v !== 'off' && game.audio.enabled);
  document.querySelectorAll<HTMLElement>('.radio').forEach((b) => b.classList.toggle('sel', b.dataset.r === v));
  if (announce) hud.toast(v === 'off' ? bi('Radio off', '라디오 끔') : `\u266A ${bi(STATIONS[Number(v)].en, STATIONS[Number(v)].ko)}`, 1800);
}

const WEATHER_KEY = 'smashtown.weather';
function applyWeather(m: 'auto' | WeatherKind): void {
  storedSet(WEATHER_KEY, m);
  weather.setMode(m);
  document.querySelectorAll<HTMLElement>('.weather').forEach((b) => b.classList.toggle('sel', b.dataset.w === m));
}

/** The sandbox phone's switches for the weather and the time of day. */
const WEATHER_CYCLE: WeatherKind[] = ['clear', 'rain', 'fog', 'storm', 'snow'];
game.sandboxHooks = {
  weather: () => {
    const next = WEATHER_CYCLE[(WEATHER_CYCLE.indexOf(weather.kind) + 1) % WEATHER_CYCLE.length];
    applyWeather(next);
    return next;
  },
  time: () => { const t = env.cycleTime(); applyTime(t); return t; },
};

function applyAudio(on: boolean): void {
  game.audio.setEnabled(on);
  radio.setEnabled(on && radioChoice() !== 'off');
  storedSet(AUDIO_KEY, on ? '1' : '0');
  document.querySelectorAll<HTMLElement>('.radio').forEach((b) => b.addEventListener('click', () => applyRadio(b.dataset.r as RadioChoice)));
document.querySelectorAll<HTMLElement>('.weather').forEach((b) => b.addEventListener('click', () => applyWeather(b.dataset.w as 'auto' | WeatherKind)));
document.querySelectorAll<HTMLElement>('.audio').forEach((b) => b.classList.toggle('sel', (b.dataset.a === '1') === on));
}
applyAudio(storedGet(AUDIO_KEY) !== '0');
document.querySelectorAll<HTMLElement>('.radio').forEach((b) => b.classList.toggle('sel', b.dataset.r === radioChoice()));
const savedW = storedGet(WEATHER_KEY);
applyWeather(savedW === 'clear' || savedW === 'rain' || savedW === 'fog' || savedW === 'storm' || savedW === 'snow' ? savedW : 'auto');

document.getElementById('dialog')!.addEventListener('click', () => game.advanceDialog());

// ---------------------------------------------------------------- UI wiring
const titleEl = document.getElementById('title')!;
// the opening: a loading screen while the models are fetched, then the title (a slow connection gets a way in after a while)
{
  const loadingEl = document.getElementById('loading')!, fill = document.getElementById('loading-fill')!, text = document.getElementById('loading-text')!, hint = document.getElementById('loading-hint')!;
  const HINTS: [string, string][] = [
    ['Tip: the GEAR button opens your weapons and tools.', '팁: GEAR 버튼으로 무기와 도구를 골라요.'],
    ['Tip: a fire gets a fire crew, and the ambulance comes for the fallen.', '팁: 불이 나면 소방대가, 쓰러진 사람에게는 구급차가 와요.'],
    ['Tip: every part of the city has its own light.', '팁: 도시의 구역마다 분위기가 달라요.'],
    ['Tip: AUTO locks on to the closest cop.', '팁: AUTO는 가장 가까운 경찰을 겨눠요.'],
  ];
  titleEl.hidden = true;
  const t0 = performance.now();
  let hi = Math.floor(rand01() * HINTS.length), shown = 0;
  const finish = (): void => { if (loadingEl.hidden) return; loadingEl.hidden = true; if (state === 'title') titleEl.hidden = false; };   // (a game started meanwhile, by a test or a quick tap, keeps the title closed)
  const tick = (): void => {
    if (loadingEl.hidden) return;
    const p = game.loadProgress;
    fill.style.width = `${Math.round(Math.max(p, 0.04) * 100)}%`;
    // which part is on its way: the people first, then the weapons, the cars and the props (by how much of each has arrived)
    const part = game.loadPart();
    text.textContent = `${bi('Loading the town', '도시를 불러오는 중')} - ${bi(part[0], part[1])} ${Math.round(p * 100)}%`;
    if (performance.now() - shown > 2500) { shown = performance.now(); hint.textContent = bi(HINTS[hi][0], HINTS[hi][1]); hi = (hi + 1) % HINTS.length; }
    if (game.modelsDone || performance.now() - t0 > 90000) { fill.style.width = '100%'; window.setTimeout(finish, 200); return; }
    requestAnimationFrame(tick);
  };
  tick();
  void game.modelsLoaded.then(finish);
}
const pauseEl = document.getElementById('pause')!;
const hudEl = document.getElementById('hud')!;
let state: 'title' | 'playing' | 'paused' = 'title';

/** The three save slots on the title screen: pick one (the page reloads on it) and see how far each one has got. */
function buildSlots(): void {
  const box = document.getElementById('slots');
  if (!box) return;
  const cur = currentSlot();
  box.innerHTML = '';
  for (let n = 1; n <= 3; n++) {
    let info = bi('New game', '새 게임');
    try {
      const raw = localStorage.getItem(slotSaveKey(n));
      if (raw) { const s = JSON.parse(raw); info = `$${Math.floor(Number(s.cash) || 0).toLocaleString('en-US')}`; }
    } catch { /* unreadable slot */ }
    const b = document.createElement('button');
    b.className = n === cur ? 'sel' : '';
    b.innerHTML = `${bi('Slot', '슬롯')} ${n}<small>${info}</small>`;
    b.addEventListener('click', () => {
      if (n === cur) return;
      try { localStorage.setItem(SLOT_KEY, String(n)); } catch { /* ignore */ }
      location.reload();
    });
    box.appendChild(b);
  }
}
document.body.classList.add('mode-' + game.mode);
/** The two ways to play, side by side: the story (saved in a slot) and the free sandbox (everything unlocked, nothing saved). */
function buildModes(): void {
  const box = document.getElementById('modes');
  if (!box) return;
  box.innerHTML = '';
  const defs: [string, string, string][] = [
    ['story', bi('STORY', '스토리'), bi('start with nothing, grow', '맨몸으로 시작해 성장')],
    ['sandbox', bi('FREE SANDBOX', '프리 샌드박스'), bi('everything unlocked, not saved', '모두 해금, 저장 안 됨')],
  ];
  for (const [id, name, sub] of defs) {
    const b = document.createElement('button');
    const active = game.mode === 'sandbox' ? id === 'sandbox' : id === 'story';
    b.className = active ? 'sel' : '';
    b.innerHTML = `${name}<small>${sub}</small>`;
    b.addEventListener('click', () => {
      if (active) return;
      try { localStorage.setItem(MODE_KEY, id); } catch { /* ignore */ }
      location.reload();
    });
    box.appendChild(b);
  }
  const slots = document.getElementById('slots');
  if (slots) slots.style.display = game.mode === 'sandbox' ? 'none' : '';
}
/** Story difficulty (easy / normal / hard): shown only for the story mode; a change reloads the page like the mode does. */
function buildDiffs(): void {
  const box = document.getElementById('diffs');
  if (!box) return;
  box.innerHTML = '';
  box.style.display = game.mode === 'story' ? '' : 'none';
  const lab = document.createElement('span');
  lab.textContent = bi('Difficulty', '난이도');
  box.appendChild(lab);
  const names = [bi('Easy', '쉬움'), bi('Normal', '보통'), bi('Hard', '어려움')];
  names.forEach((nm, i) => {
    const b = document.createElement('button');
    b.className = i === game.difficulty ? 'sel' : '';
    b.textContent = nm;
    b.addEventListener('click', () => {
      if (i === game.difficulty) return;
      try { localStorage.setItem(DIFF_KEY, String(i)); } catch { /* ignore */ }
      location.reload();
    });
    box.appendChild(b);
  });
}
buildSlots();
buildModes();
buildDiffs();
onLangChange(() => { buildSlots(); buildModes(); buildDiffs(); });

function startGame(): void {
  if (state !== 'title') return;
  // Switch the UI first so a failure in optional systems (audio, pointer lock) can never block starting.
  state = 'playing';
  titleEl.hidden = true;
  hudEl.hidden = false;
  if (!settings.tutorialDone) howto.open();
  window.setTimeout(() => game.welcomeBack(), 900);
  if (!navigator.webdriver && game.mode !== 'sandbox') window.setTimeout(() => game.claimLogin(), 1200); // (automated test browsers skip the bonus so cash totals stay exact)
  try {
    game.audio.init(); // needs a user gesture
    applyRadio(radioChoice());
  } catch (err) {
    console.warn('Audio unavailable:', err);
  }
}
/** Leaving the app (home button, another tab, a locked screen) silences it and pauses the game; coming back resumes the sound. */
function onVisibility(): void {
  const hidden = document.hidden;
  game.audio.setBackground(hidden);
  if (hidden && state === 'playing') setPaused(true);
  if (hidden) saveOnLeave();
}
/** A reload or a closed tab must not lose what changed in the last few seconds (never from the title screen: nothing has been played). */
function saveOnLeave(): void { if (state !== 'title') game.flushSave(); }
document.addEventListener('visibilitychange', onVisibility);
window.addEventListener('pagehide', () => { game.audio.setBackground(true); if (state === 'playing') setPaused(true); saveOnLeave(); });
window.addEventListener('pageshow', () => { if (!document.hidden) game.audio.setBackground(false); });

function setPaused(p: boolean): void {
  if (state === 'title') return;
  state = p ? 'paused' : 'playing';
  pauseEl.hidden = !p;
  if (p) {
    input.releaseMouse();
    const e = game.earned;
    hud.setEarnings([[bi('Golden stars', '황금 별'), e.stars], [bi('Side jobs', '부업'), e.gigs], [bi('Story', '스토리'), e.story], [bi('Police & survival', '경찰·생존'), e.police], [bi('Other', '기타'), e.other]]);
  }
}
document.getElementById('btn-play')!.addEventListener('click', startGame);
document.getElementById('btn-pause')!.addEventListener('click', () => setPaused(true));
function toggleMap(): void {
  if (state !== 'playing') return;
  if (bigmap.isOpen) bigmap.close();
  else if (game.state === 'play') { input.releaseMouse(); bigmap.open(); }
}
document.getElementById('btn-map')!.addEventListener('click', toggleMap);
document.getElementById('btn-resume')!.addEventListener('click', () => setPaused(false));
document.querySelectorAll<HTMLElement>('.lang').forEach((b) => b.addEventListener('click', () => setLang(b.dataset.lang as Lang)));
document.querySelectorAll<HTMLElement>('.quality').forEach((b) => b.addEventListener('click', () => { autoQuality = false; slowT = 0; detailScale = 1; applyQuality(b.dataset.q as Quality); }));
document.querySelectorAll<HTMLElement>('.tod').forEach((b) => b.addEventListener('click', () => applyTime(b.dataset.t as TimeOfDay)));
document.querySelectorAll<HTMLElement>('.audio').forEach((b) => b.addEventListener('click', () => applyAudio(b.dataset.a === '1')));
const segSync = (cls: string, cur: number) =>
  document.querySelectorAll<HTMLElement>('.seg.' + cls).forEach((b) => b.classList.toggle('sel', Math.abs(Number(b.dataset.v) - cur) < 0.01));
function wireSeg(cls: 'sens' | 'aimSens' | 'fov' | 'shake' | 'lines'): void {
  segSync(cls, settings[cls]);
  document.querySelectorAll<HTMLElement>('.seg.' + cls).forEach((b) => b.addEventListener('click', () => {
    settings[cls] = Number(b.dataset.v); saveSettings(); segSync(cls, settings[cls]);
    if (cls === 'lines') applyQuality(quality);
  }));
}
wireSeg('sens'); wireSeg('aimSens'); wireSeg('fov'); wireSeg('shake'); wireSeg('lines');
/** Accessibility switches: large text and a colour-blind palette. */
function applyA11y(): void {
  document.documentElement.classList.toggle('big-ui', settings.bigUi);
  document.documentElement.classList.toggle('cb-safe', settings.colorSafe);
  document.querySelectorAll<HTMLElement>('.seg.a11y').forEach((b) => b.classList.toggle('sel', (b.dataset.v === '1') === !!settings[b.dataset.a as 'bigUi' | 'colorSafe' | 'perfHud' | 'driveAssist' | 'softDrive']));
  document.getElementById('perf')!.hidden = !settings.perfHud;
}
document.querySelectorAll<HTMLElement>('.seg.a11y').forEach((b) => b.addEventListener('click', () => {
  settings[b.dataset.a as 'bigUi' | 'colorSafe' | 'perfHud' | 'driveAssist' | 'softDrive'] = b.dataset.v === '1';
  saveSettings(); applyA11y();
}));
applyA11y();
const syncAuto = () => document.querySelectorAll<HTMLElement>('.autoaim').forEach((b) => b.classList.toggle('sel', (b.dataset.a === '1') === game.autoAim));
document.querySelectorAll<HTMLElement>('.autoaim').forEach((b) => b.addEventListener('click', () => { game.setAutoAim(b.dataset.a === '1', false); syncAuto(); }));
syncAuto();
game.onAutoAimChange = syncAuto;
document.getElementById('btn-controls')!.addEventListener('click', () => controlsPanel.open());
document.getElementById('btn-stats')!.addEventListener('click', () => statsPanel.open());
document.getElementById('btn-howto')!.addEventListener('click', () => howto.open());
const newGameBtn = document.getElementById('btn-newgame')!;
let armedTimer = 0;
newGameBtn.addEventListener('click', () => {
  if (!newGameBtn.classList.contains('armed')) {
    newGameBtn.classList.add('armed');
    newGameBtn.textContent = t('ui.settings.newgame_confirm');
    armedTimer = window.setTimeout(() => { newGameBtn.classList.remove('armed'); newGameBtn.textContent = t('ui.settings.newgame'); }, 4000);
    return;
  }
  window.clearTimeout(armedTimer);
  game.noSave = true;
  try { localStorage.removeItem(SAVE_KEY); localStorage.removeItem(SAVE_KEY + '.bak'); } catch { /* ignore */ }
  location.reload();
});
applyDom();
document.documentElement.lang = getLang();
const syncLangButtons = () =>
  document.querySelectorAll<HTMLElement>('.lang').forEach((b) => b.classList.toggle('sel', b.dataset.lang === getLang()));
syncLangButtons();
onLangChange(syncLangButtons);

window.addEventListener('keydown', (e) => {
  if (e.code === 'Enter' && state === 'title') startGame();
});
// a trusted gesture (key / click / tap) is what lets the browser start audio; this also covers a gamepad start
window.addEventListener('pointerdown', () => { if (state !== 'title') game.audio.init(); });
window.addEventListener('keydown', () => { if (state !== 'title') game.audio.init(); });
window.addEventListener('gamepadconnected', () => hud.toast(t('ui.toast.pad'), 2200));

// ---------------------------------------------------------------- main loop
const timer = new THREE.Timer();

/** The performance box: frame rate (averaged over half a second), worst frame, triangles and draw calls of the whole frame. */
const perfEl = document.getElementById('perf')!;
let perfAcc = 0, perfFrames = 0, perfWorst = 0, perfLast = performance.now();
renderer.info.autoReset = false; // the composer renders several passes per frame: count them all and reset once per frame
/** Draw calls and triangles of the frame that just finished (the counters reset every frame). */
const lastFrameCost = { calls: 0, tris: 0 };
function updatePerf(): void {
  const now = performance.now();
  const ms = now - perfLast;
  perfLast = now;
  perfAcc += ms; perfFrames++; perfWorst = Math.max(perfWorst, ms);
  if (perfAcc >= 500) {
    if (settings.perfHud) {
      const i = renderer.info.render;
      perfEl.textContent = `${Math.round((perfFrames * 1000) / perfAcc)} fps  worst ${Math.round(perfWorst)} ms\n${Math.round(i.triangles / 1000)}k tris  ${i.calls} calls  ${quality}`;
    }
    perfAcc = 0; perfFrames = 0; perfWorst = 0;
  }
  lastFrameCost.calls = renderer.info.render.calls; lastFrameCost.tris = renderer.info.render.triangles;
  renderer.info.reset();
}

function frame(): void {
  requestAnimationFrame(frame);
  try {
    tick();
    updatePerf();
  } catch (err) {
    showError(`Frame error: ${(err as Error).message}`);
  }
}

/** Gamepad menu navigation: D-pad moves the highlight between the buttons of the open overlay, A presses, B/Start go back. */
let navIndex = -1;
function menuNav(): void {
  const garageEl = document.getElementById('garage')!;
  const overlay = openModal()?.el ?? (!titleEl.hidden ? titleEl : !pauseEl.hidden ? pauseEl : !garageEl.hidden ? garageEl : null);
  if (!overlay) { navIndex = -1; return; }
  const btns = Array.from(overlay.querySelectorAll<HTMLButtonElement>('button:not([disabled])'));
  if (!btns.length) return;
  const focusAt = (i: number) => {
    navIndex = (i + btns.length) % btns.length;
    btns.forEach((b, k) => b.classList.toggle('pad-focus', k === navIndex));
    btns[navIndex].focus({ preventScroll: true });
  };
  if (input.wasPressed('PadDown') || input.wasPressed('PadRight')) focusAt(navIndex + 1);
  if (input.wasPressed('PadUp') || input.wasPressed('PadLeft')) focusAt(navIndex < 0 ? 0 : navIndex - 1);
  if (input.wasPressed('PadA')) {
    const target = navIndex >= 0 && btns[navIndex] ? btns[navIndex] : btns[0];
    target.click();
  }
}

function tick(): void {
  timer.update();
  const rawDt = timer.getDelta();
  let dt = Math.min(rawDt, 0.05);

  // gamepad: tell it what the buttons mean right now, then read it
  input.menu = state !== 'playing' || game.state !== 'play' || !!openModal();
  input.mode = game.onFoot ? 'foot' : 'car';
  input.pollGamepad(Math.min(rawDt, 0.1));
  if (input.padActive && state !== 'title') game.audio.ensureRunning();
  menuNav();
  if (state === 'title' && input.wasPressed('Enter')) startGame();

  const modal = openModal();
  if (photo) {
    if (input.wasPressed('KeyH') || input.wasPressed('Escape')) setPhoto(false);
    if (input.wasPressed('Enter')) photoSave = true;
    const lk = input.takeLook();
    cameraRig.applyLook(lk.x, lk.y);
    dt = 0;
  } else if (modal) {
    if (!controlsPanel.isCapturing) {
      if (input.wasPressed('Escape') || (modal === bigmap && (input.wasPressed('KeyP') || input.wasPressed('KeyM'))) || (modal === howto && (input.wasPressed('Enter') || input.wasPressed('Space')))) modal.close();
    }
    dt = 0;
    if (modal === bigmap) bigmap.draw(rawDt);
  } else if (state === 'playing') {
    if (input.wasPressed('KeyM')) toggleMap();
    else if (game.state !== 'garage' && game.state !== 'dialog' && (input.wasPressed('Escape') || input.wasPressed('KeyP'))) setPaused(true);
    if (input.wasPressed('KeyT')) applyTime(env.cycleTime());
    if (input.wasPressed('KeyH') && !game.inside && game.state === 'play') setPhoto(true);
    if (input.wasPressed('KeyN')) { const order: RadioChoice[] = ['off', '0', '1', '2']; applyRadio(order[(order.indexOf(radioChoice()) + 1) % order.length], true); }
  } else if (state === 'paused') {
    if (input.wasPressed('Escape') || input.wasPressed('KeyP')) setPaused(false);
    dt = 0;
  } else {
    dt = 0; // title screen: freeze the sim, still render
  }

  if (game.hitStop > 0) {
    game.hitStop -= dt;
    dt = 0;
  }
  dt *= game.timeScale * (performance.now() < game.slowUntil ? 0.3 : 1);

  if (autoQuality && state === 'playing' && !modal && rawDt > 0 && rawDt < 1) {
    slowT = rawDt > 1 / 24 ? slowT + rawDt : Math.max(0, slowT - rawDt * 2);
    fastT = rawDt < 1 / 50 ? fastT + rawDt : 0;
    if (slowT > 3 && outline.enabled && !outlineAutoOff) {
      // the outline pass is the cheapest thing to give up: drop it first, and bring it back after a long smooth stretch
      slowT = 0; outlineAutoOff = true; outline.enabled = false;
      hud.toast(bi('Cartoon outlines turned off to keep the game smooth', '부드럽게 하려고 외곽선을 껐어요'), 3000);
    } else if (outlineAutoOff && fastT > 40 && quality !== 'low' && settings.lines > 0) {
      outlineAutoOff = false; outline.enabled = true; fastT = 0;
    } else if (slowT > 3 && detailScale > 0.6) { slowT = 0; detailScale = Math.max(0.55, detailScale - 0.15); applyQuality(quality); }   // a finer step first: shorter distances
    else if (fastT > 25 && detailScale < 1) { fastT = 0; detailScale = Math.min(1, detailScale + 0.15); applyQuality(quality); }
    else if (slowT > 3 && quality !== 'low') {
      slowT = 0; detailScale = 1;
      const next: Quality = quality === 'high' ? 'medium' : 'low';
      applyQuality(next);
      hud.toast(bi(`Graphics lowered to ${next} to keep the game smooth`, `부드럽게 하려고 화질을 ${next === 'medium' ? '중간' : '낮음'}으로 낮췄어요`), 3000);
    }
  }

  if (state === 'playing' && dt > 0) {
    // sub-step for stable collisions
    const steps = Math.ceil(dt / (1 / 60));
    for (let i = 0; i < steps; i++) game.update(dt / steps);
    vfx.update(dt);
    if (clockEl) {
      const t = (game.mode === 'sandbox' ? 'SANDBOX ' : '') + game.clock.text();
      if (t !== clockEl.textContent) clockEl.textContent = t;
      const b = game.clock.band;
      if (b !== lastClockBand) { lastClockBand = b; document.querySelectorAll<HTMLElement>('.tod').forEach((el) => el.classList.toggle('sel', el.dataset.t === b)); }
    }
  }

  cameraRig.update(state === 'title' ? 0.016 : dt || 0.0001, game.followable);
  // a storm can knock the power out for half a minute
  if (weather.kind === 'storm' && !game.blackout && state === 'playing' && rand01() < dt / 100) {
    game.blackout = true; blackoutT = 25 + rand01() * 20;
    game.bus.emit({ type: 'blackout' });
  }
  game.rawWeather = weather.kind;
  weather.regionLook = game.regionWx.look; weather.regionKind = game.regionWx.kind;
  game.weatherKind = weather.regionKind ?? weather.kind;
  if (game.blackout) { blackoutT -= dt; if (blackoutT <= 0 || weather.kind !== 'storm') game.blackout = false; }
  weather.indoors = !!game.inside;
  game.humans.raining = weather.rainAmount > 0.3 && !game.inside;
  weather.update(Math.max(dt, 0.001), camera);
  outline.setHour(game.clock.hour);
  dj.update(dt);
  radio.setWeather(weather.kind === 'rain' || weather.kind === 'storm' || weather.kind === 'snow');
  if (weather.cover > 0.3 && state === 'playing' && !game.inside) {
    // cars, and the player's kicks and swings, knock snowmen over
    for (const v of game.vehicles) {
      const sp = Math.abs(v.ctrl.forwardSpeed);
      if (sp > 3 && Math.hypot(v.x - game.focusX, v.z - game.focusZ) < 60) weather.smashSnowmen(v.x + Math.sin(v.ctrl.heading) * 1.5, v.z + Math.cos(v.ctrl.heading) * 1.5, 1.7, Math.sin(v.ctrl.heading) * sp, Math.cos(v.ctrl.heading) * sp);
    }
    const ph = game.humans.player;
    if (game.onFoot && ph.attack) weather.smashSnowmen(ph.x + Math.sin(ph.heading) * 1, ph.z + Math.cos(ph.heading) * 1, 1.5, Math.sin(ph.heading) * 6, Math.cos(ph.heading) * 6);
  }
  {
    // wet roads: darker, glossier, as the ground gets wet; the water shimmers
    const wet = weather.wet;
    for (const m of game.world.roadMaterials) { m.roughness = 0.95 - 0.55 * wet; m.metalness = 0.18 * wet; m.color.setScalar(1 - 0.3 * wet); }
    game.world.waterShimmer.uniforms.time.value = performance.now() / 1000;
  }
  env.update(Math.max(dt, 0.016), game.followable.position, camera);
  composer.render();
  if (photoSave) {
    photoSave = false;
    game.townlife.photo(camera);
    renderer.domElement.toBlob((blob) => {
      if (!blob) return;
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `smash-town-${Date.now()}.png`;
      a.click();
      URL.revokeObjectURL(a.href);
      hud.toast(bi('Picture saved', '사진을 저장했어요'), 1500);
    });
  }
  input.endFrame();
}
frame();

// Debug handle for tests and tinkering from the console.
// ?bench=1: a few seconds after the game starts, run the device benchmark (see bench.ts) and show the numbers.
if (new URLSearchParams(location.search).has('bench')) {
  let armed = false;
  const watch = window.setInterval(() => {
    if (state !== 'playing' || armed) return;
    armed = true; window.clearInterval(watch);
    window.setTimeout(() => void runBench({
      cost: lastFrameCost, quality: () => quality,
      scenes: [
        { name: 'calm day', setup: () => { game.setMinStars(0); game.stars = 0; weather.setMode('clear'); applyTime('noon', true); } },
        { name: 'night storm', setup: () => { weather.setMode('storm'); applyTime('night', true); } },
        { name: '5 stars, chaos', setup: () => { weather.setMode('clear'); applyTime('noon', true); game.addHeat(1000); } },
      ],
      done: (rows) => {
        const box = document.createElement('pre');
        box.style.cssText = 'position:fixed;inset:10% 8%;z-index:99;background:rgba(0,0,0,.9);color:#fff;padding:14px;font:13px monospace;overflow:auto';
        box.textContent = 'BENCHMARK (' + quality + ')\n\n' + rows.map((r) => `${r.scene.padEnd(16)} ${String(r.fps).padStart(3)} fps  p95 ${r.p95ms} ms  worst ${r.worstMs} ms  ${r.calls} calls  ${Math.round(r.tris / 1000)}k tris`).join('\n');
        document.body.appendChild(box);
      },
    }), 5000);
  }, 500);
}

(window as unknown as { __smash: unknown }).__smash = {
  game, env, hud, renderer, scene, camera, applyQuality, applyTime, startGame, reseedRuntime, setRandomSource, planHeist, bigmap, radio, dj, statsPanel, weather, composer, get quality() { return quality; },
};
