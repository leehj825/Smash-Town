import { BODY_DESC, BODY_KEYS, BODY_NAMES, BODY_PRICES, MAX_LEVEL, NEONS, NEON_PRICE, PAINTS, PAINT_PRICE, UP_DESC, UP_KEYS, UP_NAMES, UP_PRICES, type BodyProgress, type CarProgress } from './upgrades';
import type { World } from './world';
import type { Followable } from './cameraRig';
import { bi, t, tf, type I18nKey } from './i18n';
import { GUNS, GUN_ORDER, GUN_UP_PRICE, GUN_UP_TIER, type GunId } from './guns';
import { PLAYER_ROSTER, STATS, type VehicleKind } from './vehicle';

const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;

export interface Blip { x: number; z: number; color: string; flash?: boolean; size?: number }

export interface GarageModel {
  cash: number;
  repairCost: number;
  respray: { cost: number; state: 'none' | 'ok' | 'police' };
  /** Fit new plates to the car on the stand (a stolen car becomes yours: it stays where you park it). */
  register: { cost: number; can: boolean };
  unlocked: Set<VehicleKind>;
  selected: VehicleKind;
  car: CarProgress;
  body: BodyProgress;
  arms: { carried: GunId[]; owned: GunId[]; reserve: Record<GunId, number>; up: Record<GunId, [number, number]>; stage: number; gate: Record<GunId, number> };
  gear: { id: string; en: string; ko: string; icon: string; price: number; have: number; max: number; need: number; open: boolean }[];
}
export interface GarageHandlers {
  onRepair: () => void;
  onRespray: () => void;
  onRegister: () => void;
  onBuy: (k: VehicleKind) => void;
  onSelect: (k: VehicleKind) => void;
  onUpgrade: (i: number) => void;
  onPaint: (color: number) => void;
  onNeon: (color: number) => void;
  onBody: (i: number) => void;
  onBuyGun: (g: GunId) => void;
  onCarry: (g: GunId) => void;
  onBuyAmmo: (g: GunId) => void;
  onBuyGear: (id: string) => void;
  onGunUp: (g: GunId, which: 0 | 1) => void;
  onClose: () => void;
}
type GarageTab = 'cars' | 'tune' | 'look' | 'body' | 'arms';

/** DOM/canvas HUD: wanted stars, cash, combo, minimap, speedometer, nitro/HP, gigs, toasts, garage. */
export class Hud {
  private stars = Array.from(document.querySelectorAll<HTMLElement>('#stars .star'));
  private cash = $('cash');
  private comboFill = $('combo-fill');
  private comboMult = $('combo-mult');
  private nitroFill = $('nitro-fill');
  private hpFill = $('hp-fill');
  private speedNum = $('speed-num');
  private mini = $<HTMLCanvasElement>('minimap');
  private miniCtx = this.mini.getContext('2d')!;
  private speedo = $<HTMLCanvasElement>('speedo');
  private speedoCtx = this.speedo.getContext('2d')!;
  private toastEl = $('toast');
  private gigEl = $('gig');
  private gigTitle = $('gig-title');
  private gigObj = $('gig-obj');
  private gigTime = $('gig-time');
  private promptEl = $('prompt');
  private overlayEl = $('overlay-msg');
  private garageEl = $('garage');
  private lastCash = -1;
  private lastStars = -1;
  private toastTimer = 0;
  private garageModel: GarageModel | null = null;
  private garageHandlers: GarageHandlers | null = null;
  private garageTab: GarageTab = 'cars';
  private flash = 0;
  private telemetry = $('telemetry');
  private pHealth = $('phealth-fill');
  private pArmor = $('parmor-fill');
  private wantedBanner = $('wanted-banner');
  private wantedRadio = $('wanted-radio');
  private lastFoot: boolean | null = null;
  private dialogEl = $('dialog');
  private dlgWho = $('dlg-who');
  private dlgText = $('dlg-text');
  private dlgHint = $('dlg-hint');
  private storyPill = $('story-pill');
  private storyTitle = $('story-title');
  private storyText = $('story-text');
  private storyNav = $('story-nav');
  private storyList = $('story-list');
  private storyListKey = '';
  /** True while the player has the objective pill expanded to show today's steps. */
  storyOpen = false;
  private navArrow = $('nav-arrow');
  private navDist = $('nav-dist');
  private route: { x: number; z: number }[] | null = null;
  private starCount = $('stars-count');
  private storyProgress = $('story-progress');
  private lastStory = '';
  private lastProgress = '';

  constructor(private world: World) {
    this.setWanted(0);
    this.setCombo(0, 1);
    this.storyPill.addEventListener('click', () => { this.storyOpen = !this.storyOpen; });
  }

  setWanted(n: number): void {
    if (n === this.lastStars) return;
    this.lastStars = n;
    this.stars.forEach((s, i) => s.classList.toggle('on', i < n));
    for (let k = 0; k <= 5; k++) document.body.classList.toggle('heat-' + k, k === n);
  }

  setCash(v: number): void {
    if (v === this.lastCash) return;
    this.lastCash = v;
    this.cash.textContent = '$' + Math.round(v).toLocaleString('en-US');
  }

  setCombo(frac: number, mult: number): void {
    this.comboFill.style.width = `${Math.round(frac * 100)}%`;
    this.comboMult.textContent = mult > 1 ? `x${mult}` : '';
    this.comboMult.classList.toggle('hot', mult >= 5);
  }

  toast(text: string, ms = 2200): void {
    this.toastEl.textContent = text;
    this.toastEl.classList.add('show');
    window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => this.toastEl.classList.remove('show'), ms);
  }

  showGig(show: boolean, title = '', obj = '', time = ''): void {
    this.gigEl.hidden = !show;
    if (!show) return;
    this.gigTitle.textContent = title;
    this.gigObj.textContent = obj;
    this.gigTime.textContent = time;
  }

  /** The story objective pill (top centre). */
  setStory(info: { title: string; text: string } | null): void {
    const key = info ? info.title + '|' + info.text : '';
    if (key === this.lastStory) return;
    this.lastStory = key;
    this.storyPill.hidden = !info;
    if (info) { this.storyTitle.textContent = info.title; this.storyText.textContent = info.text; }
  }

  /** Expand the pill into the step list (tap the pill). Keeps its text in step with the story; collapsed it costs nothing. */
  setStoryList(steps: { text: string; state: 'done' | 'now' | 'todo' }[] | null): void {
    const show = this.storyOpen && !!steps && steps.length > 0 && !this.storyPill.hidden;
    this.storyPill.classList.toggle('open', show);
    this.storyList.hidden = !show;
    if (!show) { this.storyListKey = ''; return; }
    const key = steps!.map((x) => x.state + x.text).join('|');
    if (key === this.storyListKey) return;
    this.storyListKey = key;
    this.storyList.innerHTML = '';
    for (const x of steps!) {
      const d = document.createElement('div');
      d.className = x.state;
      d.textContent = (x.state === 'done' ? '\u2713 ' : x.state === 'now' ? '\u25B6 ' : '\u25CB ') + x.text;
      this.storyList.appendChild(d);
    }
  }

  /** Guide arrow in the story pill: `angle` is clockwise from straight ahead (radians); null hides it. */
  setNav(angle: number | null, text: string): void {
    this.storyNav.hidden = angle === null && !text;
    if (angle === null) this.navArrow.style.visibility = 'hidden';
    else { this.navArrow.style.visibility = 'visible'; this.navArrow.style.transform = `rotate(${angle.toFixed(3)}rad)`; }
    if (this.navDist.textContent !== text) this.navDist.textContent = text;
  }

  /** The road route to the objective, drawn on the minimap. */
  setRoute(pts: { x: number; z: number }[] | null): void { this.route = pts; }

  pulseStory(): void {
    this.storyPill.classList.remove('pulse');
    void this.storyPill.offsetWidth;
    this.storyPill.classList.add('pulse');
  }

  setStoryProgress(text: string): void {
    if (text === this.lastProgress) return;
    this.lastProgress = text;
    this.storyProgress.textContent = text;
  }

  setCollectibles(n: number, total: number): void {
    this.starCount.textContent = `\u2605 ${n}/${total}`;
  }

  /** Called with 0 or 1 when the player picks one of the choices under a line. */
  onDialogChoice: ((i: number) => void) | null = null;
  private dlgChoices: HTMLElement | null = null;

  showDialog(who: string, text: string, hint: string, choices?: string[]): void {
    this.dialogEl.hidden = false;
    document.body.classList.add('dialog-open');
    this.dlgWho.textContent = who;
    this.dlgText.textContent = text;
    this.dlgHint.textContent = hint;
    if (!this.dlgChoices) {
      this.dlgChoices = document.createElement('div');
      this.dlgChoices.id = 'dlg-choices';
      this.dialogEl.insertBefore(this.dlgChoices, this.dlgHint);
    }
    const box = this.dlgChoices;
    box.innerHTML = '';
    (choices ?? []).forEach((label, i) => {
      const b = document.createElement('button');
      b.className = 'dlg-choice';
      b.textContent = `${i + 1}  ${label}`;
      b.addEventListener('click', (e) => { e.stopPropagation(); this.onDialogChoice?.(i); });
      box.appendChild(b);
    });
  }

  hideDialog(): void {
    this.dialogEl.hidden = true;
    document.body.classList.remove('dialog-open');
  }

  setPrompt(text: string | null): void {
    this.promptEl.hidden = text === null;
    if (text !== null) this.promptEl.textContent = text;
  }

  /** Big center message (BUSTED / WRECKED). */
  setOverlay(key: I18nKey | null, sub = ''): void {
    this.overlayEl.hidden = key === null;
    if (key) this.overlayEl.innerHTML = `<b>${t(key)}</b><small>${sub}</small>`;
  }

  /** A button under the big overlay message (null takes it away). */
  offer(label: string | null, run?: () => void): void {
    this.overlayEl.querySelector('button')?.remove();
    if (label === null) return;
    const b = document.createElement('button');
    b.className = 'overlay-offer';
    b.textContent = label;
    b.addEventListener('click', (e) => { e.stopPropagation(); run?.(); });
    this.overlayEl.appendChild(b);
  }

  setTelemetryVisible(_v: boolean): void { /* superseded by setFootMode */ }

  /** Bottom-right context: speedometer/nitro when driving, combat hints on foot (the slot bar is loadout.ts). */
  setFootMode(foot: boolean): void {
    if (foot === this.lastFoot) return;
    this.lastFoot = foot;
    this.telemetry.classList.toggle('foot', foot);
    document.body.classList.toggle('foot-mode', foot);
  }

  /** Whether a gun is out (shows the touch AIM / AUTO buttons). */
  setGunOut(on: boolean): void { document.body.classList.toggle('gun-out', on); }
  setAmmo(text: string | null, badges = ''): void {
    const el = document.getElementById('ammo')!;
    el.hidden = !text;
    const html = text ? `${text}${badges ? `<small>${badges}</small>` : ''}` : '';
    if (text && el.innerHTML !== html) el.innerHTML = html;
  }
  /** (The touch F button keeps its label: the prompt above it says what it does.) */
  private lastAction = 'F';
  setActionLabel(text: string): void {
    if (text === this.lastAction) return;
    this.lastAction = text;
    document.querySelectorAll<HTMLElement>('#touch button[data-tap="KeyF"]').forEach((b) => { b.textContent = text; });
  }
  private hitT = 0;
  /** Crosshair in the centre of the screen: its gap, colour state and shape. Hidden with show = false. */
  setCrosshair(show: boolean, gap = 8, hostile = false, round = false, lock = false, zoom = false, at?: { x: number; y: number; edge: number | null }): void {
    const el = document.getElementById('crosshair')!;
    if (el.hidden !== !show) el.hidden = !show;
    if (!show) return;
    // auto-aim moves the crosshair onto its target; off the screen it sits on the edge with an arrow pointing the way
    if (at) { el.style.left = `${Math.round(at.x)}px`; el.style.top = `${Math.round(at.y)}px`; } else { el.style.left = '50%'; el.style.top = '50%'; }
    el.classList.toggle('edge', !!at && at.edge !== null);
    if (at && at.edge !== null) el.style.setProperty('--ang', `${Math.round(at.edge)}deg`);
    el.style.setProperty('--gap', `${Math.round(gap)}px`);
    el.classList.toggle('hostile', hostile);
    el.classList.toggle('round', round);
    el.classList.toggle('lock', lock);
    el.classList.toggle('zoom', zoom);
  }
  /** Auto-aim: a red box over the chosen target at screen position (x, y) in pixels. */
  setLockOn(show: boolean, x = 0, y = 0): void {
    const el = document.getElementById('lockon')!;
    if (el.hidden !== !show) el.hidden = !show;
    if (show) { el.style.left = `${Math.round(x)}px`; el.style.top = `${Math.round(y)}px`; }
    document.body.classList.toggle('gun-out', show || document.body.classList.contains('gun-out'));
  }
  /** The touch AIM and AUTO buttons light up while on. */
  setAimButtons(aim: boolean, auto: boolean): void {
    document.getElementById('btn-aim')?.classList.toggle('on', aim);
    document.getElementById('btn-auto')?.classList.toggle('on', auto);
  }
  /** A bullet hit something: the crosshair flashes yellow for a moment. */
  hitMarker(): void {
    const el = document.getElementById('crosshair')!;
    el.classList.add('hit');
    window.clearTimeout(this.hitT);
    this.hitT = window.setTimeout(() => el.classList.remove('hit'), 130);
  }
  setReloadButton(on: boolean): void { document.body.classList.toggle('can-reload', on); }

  setPlayerArmor(frac: number): void { this.pArmor.style.width = `${Math.round(frac * 100)}%`; }

  setPlayerHp(frac: number): void {
    this.pHealth.style.width = `${Math.round(frac * 100)}%`;
    this.pHealth.classList.toggle('low', frac < 0.3);
  }

  setWantedBanner(on: boolean): void {
    this.wantedBanner.hidden = !on;
  }

  /** The police-radio line under the wanted banner (shares its slot); empty hides it. */
  setRadio(text: string): void {
    this.wantedRadio.hidden = !text;
    if (this.wantedRadio.textContent !== text) this.wantedRadio.textContent = text;
  }

  update(f: Followable, hp: number, nitro: number, nitroActive: boolean, blips: Blip[], dt: number): void {
    this.flash += dt;
    const kmh = Math.round(Math.abs(f.forwardSpeed) * 3.6);
    this.speedNum.textContent = String(kmh);
    this.nitroFill.style.width = `${Math.round(nitro * 100)}%`;
    this.nitroFill.classList.toggle('active', nitroActive);
    this.hpFill.style.width = `${Math.round(hp * 100)}%`;
    this.hpFill.classList.toggle('low', hp < 0.3);
    this.drawSpeedo(kmh);
    this.drawMinimap(f, blips);
  }

  private drawSpeedo(kmh: number): void {
    const g = this.speedoCtx;
    const S = this.speedo.width;
    const c = S / 2;
    g.clearRect(0, 0, S, S);
    g.fillStyle = 'rgba(14,18,28,0.72)';
    g.beginPath(); g.arc(c, c, c - 3, 0, Math.PI * 2); g.fill();
    g.lineWidth = 3; g.strokeStyle = '#e8ecf5';
    g.beginPath(); g.arc(c, c, c - 6, 0, Math.PI * 2); g.stroke();
    const a0 = Math.PI * 0.75;
    const sweep = Math.PI * 1.5;
    const max = 220;
    g.lineWidth = 2;
    for (let v = 0; v <= max; v += 20) {
      const a = a0 + (v / max) * sweep;
      const r0 = c - 12, r1 = c - (v % 40 === 0 ? 24 : 18);
      g.strokeStyle = v >= 160 ? '#ff4d5e' : '#e8ecf5';
      g.beginPath();
      g.moveTo(c + Math.cos(a) * r0, c + Math.sin(a) * r0);
      g.lineTo(c + Math.cos(a) * r1, c + Math.sin(a) * r1);
      g.stroke();
    }
    const a = a0 + Math.min(1, kmh / max) * sweep;
    g.strokeStyle = '#ff3b3b'; g.lineWidth = 4; g.lineCap = 'round';
    g.beginPath();
    g.moveTo(c - Math.cos(a) * 8, c - Math.sin(a) * 8);
    g.lineTo(c + Math.cos(a) * (c - 22), c + Math.sin(a) * (c - 22));
    g.stroke();
    g.fillStyle = '#e8ecf5';
    g.beginPath(); g.arc(c, c, 6, 0, Math.PI * 2); g.fill();
  }

  private drawMinimap(f: Followable, blips: Blip[]): void {
    const g = this.miniCtx;
    const S = this.mini.width;
    const c = S / 2;
    const metersVisible = 150;
    const { scale: MM0, pad: PAD } = this.world.minimap;
    // behind the tunnel the map of the valley is used instead of the city's
    const px = f.position.x, pz = f.position.z;
    const vm = this.world.out ? (px < -150 ? this.world.out.mini : this.world.out.minis.slice(1).find((m) => px >= m.x0 && px < m.x0 + m.canvas.width / m.scale && pz >= m.z0 && pz < m.z0 + m.canvas.height / m.scale) ?? null) : null;
    const MM = vm ? vm.scale : MM0;
    const scale = S / metersVisible;
    const rot = -Math.PI / 2 - Math.atan2(Math.cos(f.heading), Math.sin(f.heading));
    g.clearRect(0, 0, S, S);
    g.save();
    g.beginPath(); g.arc(c, c, c - 2, 0, Math.PI * 2); g.clip();
    g.fillStyle = '#2d3b4a'; g.fillRect(0, 0, S, S);
    g.translate(c, c);
    g.rotate(rot);
    g.scale(scale / MM, scale / MM);
    if (vm) g.drawImage(vm.canvas, -(f.position.x - vm.x0) * MM, -(f.position.z - vm.z0) * MM);
    else g.drawImage(this.world.minimap.canvas, -(f.position.x + PAD) * MM, -(f.position.z + PAD) * MM);
    if (this.route && this.route.length > 1) {
      // route to the story goal, in the same rotated frame as the map image
      g.lineJoin = 'round'; g.lineCap = 'round';
      const trace = () => {
        g.beginPath();
        this.route!.forEach((p, k) => { const px = (p.x - f.position.x) * MM, pz = (p.z - f.position.z) * MM; if (k === 0) g.moveTo(px, pz); else g.lineTo(px, pz); });
        g.stroke();
      };
      g.strokeStyle = 'rgba(20,20,30,.85)'; g.lineWidth = 6.5 * MM / scale; trace();
      g.strokeStyle = '#ffd23a'; g.lineWidth = 3.5 * MM / scale; trace();
    }
    g.restore();

    // blips (rotated into the radar frame, clamped to the rim)
    const cs = Math.cos(rot), sn = Math.sin(rot);
    const rim = c - 9;
    const on = Math.floor(this.flash * 6) % 2 === 0;
    for (const b of blips) {
      let dx = (b.x - f.position.x) * scale;
      let dz = (b.z - f.position.z) * scale;
      let rx = dx * cs - dz * sn;
      let ry = dx * sn + dz * cs;
      const d = Math.hypot(rx, ry);
      if (d > rim) { rx = (rx / d) * rim; ry = (ry / d) * rim; }
      dx = rx; dz = ry;
      g.fillStyle = b.flash ? (on ? '#ff2a3a' : '#2a7bff') : b.color;
      g.strokeStyle = 'rgba(0,0,0,.7)'; g.lineWidth = 1.5;
      g.beginPath(); g.arc(c + dx, c + dz, b.size ?? 4.5, 0, Math.PI * 2); g.fill(); g.stroke();
    }

    g.lineWidth = 3; g.strokeStyle = '#e8ecf5';
    g.beginPath(); g.arc(c, c, c - 2, 0, Math.PI * 2); g.stroke();
    g.fillStyle = '#ffd500'; g.strokeStyle = '#1a1a24'; g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(c, c - 9); g.lineTo(c + 6.5, c + 8); g.lineTo(c, c + 4); g.lineTo(c - 6.5, c + 8); g.closePath();
    g.fill(); g.stroke();
  }

  // ---------------------------------------------------------------- garage (Pay & Spray)
  get garageOpen(): boolean { return !this.garageEl.hidden; }

  /** Fade to black, run `cb` while the screen is dark, then fade back in. */
  fade(cb: () => void): void {
    const el = document.getElementById('fade')!;
    el.classList.add('on');
    window.setTimeout(() => { cb(); window.setTimeout(() => el.classList.remove('on'), 90); }, 270);
  }

  private garageOnly: GarageTab[] | null = null;
  openGarage(model: GarageModel, handlers: GarageHandlers, only?: GarageTab[]): void {
    this.garageOnly = only ?? null;
    if (only) this.garageTab = only[0];
    this.garageModel = model;
    this.garageHandlers = handlers;
    this.garageEl.hidden = false;
    this.renderGarage();
  }

  closeGarage(): void {
    this.garageEl.hidden = true;
    this.garageModel = null;
  }

  refreshGarage(model: GarageModel): void {
    this.garageModel = model;
    if (!this.garageEl.hidden) this.renderGarage();
  }

  private renderGarage(): void {
    const m = this.garageModel!;
    const h = this.garageHandlers!;
    const money = (n: number) => `$${Math.round(n).toLocaleString('en-US')}`;
    const stars = (lv: number) => '●'.repeat(lv) + '○'.repeat(MAX_LEVEL - lv);
    const hex = (c: number) => '#' + c.toString(16).padStart(6, '0');
    const allTabs: [GarageTab, string][] = [['cars', bi('Cars', '차량')], ['tune', bi('Tune-up', '튜닝')], ['look', bi('Paint & neon', '도색·네온')], ['body', bi('Training', '훈련')], ['arms', bi('Arms', '무기')]];
    const tabs = this.garageOnly ? allTabs.filter(([id]) => this.garageOnly!.includes(id)) : allTabs;
    let body = '';
    if (this.garageTab === 'cars') {
      body = '<div class="vgrid">' + PLAYER_ROSTER.map((k) => {
        const st = STATS[k];
        const owned = m.unlocked.has(k);
        const sel = m.selected === k;
        const label = sel ? t('ui.garage.selected') : owned ? t('ui.garage.select') : `${t('ui.garage.unlock')} ${money(st.price)}`;
        const stat = (v: number, max: number) => `<i style="width:${Math.min(100, Math.round((v / max) * 100))}%"></i>`;
        return `<div class="vcard ${sel ? 'sel' : ''}">
          <div class="vname">${t(st.name as I18nKey)}</div>
          <div class="vbars"><span class="vb">${stat(st.maxSpeed, 46)}</span><span class="vb">${stat(st.accel, 38)}</span><span class="vb">${stat(st.grip, 11)}</span></div>
          <button class="seg vbtn" data-k="${k}" ${sel ? 'disabled' : ''}>${label}</button>
        </div>`;
      }).join('') + '</div>';
    } else if (this.garageTab === 'tune') {
      body = `<div class="gsub">${t(STATS[m.selected].name as I18nKey)}</div><div class="ulist">` + UP_KEYS.map((k, i) => {
        const lv = m.car.up[i];
        const price = lv < MAX_LEVEL ? UP_PRICES[k][lv] : 0;
        return `<div class="urow"><div><b>${bi(UP_NAMES[k][0], UP_NAMES[k][1])}</b> <span class="lv">${stars(lv)}</span><small>${bi(UP_DESC[k][0], UP_DESC[k][1])}</small></div>
          <button class="seg up" data-i="${i}" ${lv >= MAX_LEVEL ? 'disabled' : ''}>${lv >= MAX_LEVEL ? bi('MAX', '최대') : money(price)}</button></div>`;
      }).join('') + '</div>';
    } else if (this.garageTab === 'look') {
      const sw = (c: number, cls: string, cur: boolean) => `<button class="swatch ${cls} ${cur ? 'sel' : ''}" data-c="${c}" style="background:${c ? hex(c) : '#555'}" aria-label="${c ? hex(c) : 'default'}">${c ? '' : '✕'}</button>`;
      body = `<div class="gsub">${t(STATS[m.selected].name as I18nKey)}</div>
        <h3>${bi('Paint', '도색')} - ${money(PAINT_PRICE)}</h3>
        <div class="swatches">${sw(0, 'paint', m.car.paint === 0)}${PAINTS.map((c) => sw(c, 'paint', m.car.paint === c)).join('')}</div>
        <h3>${bi('Neon underglow', '네온 언더글로우')} - ${money(NEON_PRICE)}</h3>
        <div class="swatches">${sw(0, 'neon', m.car.neon === 0)}${NEONS.map((c) => sw(c, 'neon', m.car.neon === c)).join('')}</div>`;
    } else if (this.garageTab === 'arms') {
      body = '<div class="ulist">' + GUN_ORDER.map((id) => {
        const g = GUNS[id];
        const has = m.arms.owned.includes(id);
        const res = g.infinite ? '\u221E' : String(m.arms.reserve[id]);
        const buyBtn = has ? (m.arms.carried.includes(id) ? `<button class="seg" disabled>${bi('Carrying', '장착 중')}</button>` : `<button class="seg gcarry" data-g="${id}">${bi('Carry (in storage)', '장착하기 (보관 중)')}</button>`) : `<button class="seg gbuy" data-g="${id}">${m.arms.gate[id] > m.arms.stage ? `\u{1F512} ${bi('Stage', '단계')} ${m.arms.gate[id]}` : money(g.price)}</button>`;
        const tier = GUN_UP_TIER[id];
        const upBtn = (which: 0 | 1, label: string) => {
          const lv = m.arms.up[id][which];
          const none = !has || tier === 0 || (which === 1 && (id === 'rocket' || id === 'grenade'));
          if (none) return '';
          return `<button class="seg gup" data-g="${id}" data-w="${which}" ${lv >= 3 ? 'disabled' : ''}>${label} ${stars(lv)} ${lv >= 3 ? bi('MAX', '최대') : money(Math.round(GUN_UP_PRICE[which][lv] * tier))}</button>`;
        };
        const ups = upBtn(0, bi('Damage', '피해')) + upBtn(1, bi('Magazine', '탄창'));
        const ammoBtn = has && !g.infinite ? `<button class="seg gammo" data-g="${id}">+${g.pack} ${bi('ammo', '탄약')} ${money(g.packPrice)}</button>` : '';
        return `<div class="urow"><div><b>${g.icon} ${bi(g.en, g.ko)}</b> <span class="lv">${has ? `${bi('ammo', '탄약')} ${res}` : ''}</span><small>${bi('Magazine', '탄창')} ${g.mag} \u00B7 ${g.dmg ? bi('damage', '피해') + ' ' + g.dmg + (g.pellets > 1 ? 'x' + g.pellets : '') : bi('harmless fun', '무해한 장난감')}</small></div><div class="gbtns">${buyBtn}${ammoBtn}${ups}</div></div>`;
      }).join('') + `<h3>${bi('Gear (Z use tool, G bag, U donut, I armour)', '장비 (Z 도구 사용, G 가방, U 도넛, I 방탄복)')}</h3>` + m.gear.map((d) => `<div class="urow"><div><b>${d.icon} ${bi(d.en, d.ko)}</b> <span class="lv">${d.have}/${d.max}</span></div><button class="seg ggear" data-id="${d.id}" ${d.have >= d.max ? 'disabled' : ''}>${d.have >= d.max ? bi('Full', '가득') : !d.open ? `\u{1F512} ${bi('Stage', '단계')} ${d.need}` : money(d.price)}</button></div>`).join('') + '</div>';
    } else {
      body = '<div class="ulist">' + BODY_KEYS.map((k, i) => {
        const lv = m.body[k];
        return `<div class="urow"><div><b>${bi(BODY_NAMES[k][0], BODY_NAMES[k][1])}</b> <span class="lv">${stars(lv)}</span><small>${bi(BODY_DESC[k][0], BODY_DESC[k][1])}</small></div>
          <button class="seg bup" data-i="${i}" ${lv >= MAX_LEVEL ? 'disabled' : ''}>${lv >= MAX_LEVEL ? bi('MAX', '최대') : money(BODY_PRICES[k][lv])}</button></div>`;
      }).join('') + '</div>';
    }
    const rs = m.respray;
    const resprayLabel = rs.state === 'none' ? bi('Quick Respray (no heat)', '빠른 도색 (수배 없음)')
      : rs.state === 'police' ? bi('Quick Respray - police too close', '빠른 도색 - 경찰이 너무 가까움')
      : `${bi('Quick Respray: clear heat', '빠른 도색: 수배 해제')} - ${money(rs.cost)}`;
    this.garageEl.innerHTML = `<div class="panel garage-panel">
      <h2>${t('ui.garage.title')}</h2>
      <div class="gcash">${t('ui.garage.cash')}: <b>${money(m.cash)}</b></div>
      ${this.garageOnly ? '' : `<div class="gactions">
        <button class="big small" id="g-repair">${t('ui.garage.repair')} - ${money(m.repairCost)}</button>
        <button class="big small warnbtn" id="g-respray" ${rs.state === 'none' ? 'disabled' : ''}>${resprayLabel}</button>
        ${m.register.can ? `<button class="big small" id="g-register">${bi('New plates: make it yours', '번호판 교체: 내 차로 등록')} - ${money(m.register.cost)}</button>` : ''}
      </div>`}
      <div class="gtabs">${tabs.map(([id, label]) => `<button class="seg gtab ${this.garageTab === id ? 'sel' : ''}" data-tab="${id}">${label}</button>`).join('')}</div>
      <div class="gbody">${body}</div>
      <button class="big small ghost" id="g-close">${t('ui.garage.close')}</button>
    </div>`;
    const q = (sel: string) => this.garageEl.querySelectorAll<HTMLElement>(sel);
    this.garageEl.querySelector('#g-repair')?.addEventListener('click', () => h.onRepair());
    this.garageEl.querySelector('#g-respray')?.addEventListener('click', () => h.onRespray());
    this.garageEl.querySelector('#g-register')?.addEventListener('click', () => h.onRegister());
    this.garageEl.querySelector('#g-close')!.addEventListener('click', () => h.onClose());
    q('.gtab').forEach((b) => b.addEventListener('click', () => { this.garageTab = b.dataset.tab as GarageTab; this.renderGarage(); }));
    q('.vbtn').forEach((b) => b.addEventListener('click', () => {
      const k = b.dataset.k as VehicleKind;
      if (m.unlocked.has(k)) h.onSelect(k); else h.onBuy(k);
    }));
    q('button.up').forEach((b) => b.addEventListener('click', () => h.onUpgrade(Number(b.dataset.i))));
    q('button.gbuy').forEach((b) => b.addEventListener('click', () => h.onBuyGun(b.dataset.g as GunId)));
    q('button.gcarry').forEach((b) => b.addEventListener('click', () => h.onCarry(b.dataset.g as GunId)));
    q('button.gup').forEach((b) => b.addEventListener('click', () => h.onGunUp(b.dataset.g as GunId, Number(b.dataset.w) as 0 | 1)));
    q('button.gammo').forEach((b) => b.addEventListener('click', () => h.onBuyAmmo(b.dataset.g as GunId)));
    q('button.ggear').forEach((b) => b.addEventListener('click', () => h.onBuyGear(b.dataset.id!)));
    q('button.bup').forEach((b) => b.addEventListener('click', () => h.onBody(Number(b.dataset.i))));
    q('.swatch.paint').forEach((b) => b.addEventListener('click', () => h.onPaint(Number(b.dataset.c))));
    q('.swatch.neon').forEach((b) => b.addEventListener('click', () => h.onNeon(Number(b.dataset.c))));
  }

  /** Session earnings lines on the pause screen. */
  setEarnings(rows: [string, number][]): void {
    const el = document.getElementById('earnings');
    if (!el) return;
    const total = rows.reduce((a, r) => a + r[1], 0);
    el.innerHTML = `<h3>${bi('EARNED THIS SESSION', '이번 플레이 수입')}: <b>$${total.toLocaleString('en-US')}</b></h3>` +
      rows.map(([l, n]) => `<div class="erow"><span>${l}</span><b>$${n.toLocaleString('en-US')}</b></div>`).join('');
  }

  tf = tf;
}
