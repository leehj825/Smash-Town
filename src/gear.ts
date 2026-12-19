import * as THREE from 'three';
import type { Game } from './game';
import { bi } from './i18n';
import { MeshBuilder, paletteMaterial } from './geo';
import { GUNS, GUN_ORDER } from './guns';
import { GEAR_STAGE } from './progression';
import { rand01 } from './rng';

export type GearId = 'smoke' | 'c4' | 'spikes' | 'donut' | 'vest';
/** The load (kg) the player carries without noticing. */
export const LOAD_FREE = 14;

interface GearDef { id: GearId; en: string; ko: string; icon: string; price: number; max: number; tool: boolean }
export const GEAR: GearDef[] = [
  { id: 'smoke', en: 'Smoke grenade', ko: '연막탄', icon: '\u{1F32B}', price: 150, max: 6, tool: true },
  { id: 'c4', en: 'C4 charge', ko: 'C4 폭탄', icon: '\u{1F9E8}', price: 300, max: 4, tool: true },
  { id: 'spikes', en: 'Spike strip', ko: '스파이크 스트립', icon: '\u{1F4CC}', price: 250, max: 4, tool: true },
  { id: 'donut', en: 'Donut (+60% health)', ko: '도넛 (체력 +60%)', icon: '\u{1F369}', price: 40, max: 9, tool: false },
  { id: 'vest', en: 'Body armour (+50)', ko: '방탄복 (+50)', icon: '\u{1F9BA}', price: 200, max: 5, tool: false },
];
const BY_ID = Object.fromEntries(GEAR.map((g) => [g.id, g])) as Record<GearId, GearDef>;

interface Cloud { x: number; z: number; t: number }
interface Strip { x: number; z: number; t: number; mesh: THREE.Mesh }
interface Charge { x: number; z: number; mesh: THREE.Mesh }

/**
 * Gear: what a criminal carries. Tools to throw or place (a smoke grenade that hides you from the police, a C4 charge you set off by hand, a
 * spike strip that shreds the tyres of the car behind you) and two things to use at once (a donut for health, body armour). Buy them in the
 * Arms tab of the gun shop; they are saved.
 *
 *   Z  use the chosen tool        G  open the quick wheel (slow motion; pick a weapon or a tool, G again to close)
 *   U  eat a donut                I  put on body armour
 */
export class Gear {
  sel: GearId = 'smoke';
  readonly clouds: Cloud[] = [];
  readonly strips: Strip[] = [];
  readonly charges: Charge[] = [];
  private group = new THREE.Group();
  private stripGeo: THREE.BufferGeometry;
  private chargeGeo: THREE.BufferGeometry;
  private wheel: HTMLElement | null = null;
  wheelOpen = false;
  private badge: HTMLElement | null = null;
  private smokeT = 0;

  /** C4 in hand: HIT plants a charge, HIT again blows it (the weapon stays C4 until another one is picked). */
  c4Mode = false;
  private c4Label: HTMLElement | null = null;
  private c4Weapon = 0;
  enterC4(): void {
    const G = this.game;
    if (this.count('c4') <= 0 && !this.charges.length) { G.hud.toast(bi('C4: none left - buy more at the gun shop', 'C4: 없어요 - 총기 상점에서 사세요'), 1800); return; }
    this.c4Mode = true; this.c4Weapon = G.humans.player.weapon;
    G.hud.toast(bi('C4 in hand: HIT plants it, HIT again blows it. Pick another weapon to put it away.', 'C4를 들었어요: HIT로 설치, 한 번 더 HIT로 폭파. 다른 무기를 고르면 집어넣어요.'), 3600);
  }
  constructor(private game: Game) {
    game.scene.add(this.group);
    const s = new MeshBuilder();
    s.box(5.6, 0.06, 0.7, 0, 0.05, 0, 0x23262f);
    for (let i = 0; i < 12; i++) s.box(0.06, 0.2, 0.06, -2.6 + i * 0.47, 0.17, 0, 0xd8dde6);
    this.stripGeo = s.build();
    const c = new MeshBuilder();
    c.box(0.5, 0.14, 0.34, 0, 0.1, 0, 0x5b6a3a); c.box(0.1, 0.05, 0.1, 0.1, 0.2, 0, 0xff2a3a);
    this.chargeGeo = c.build();
    this.badge = document.getElementById('gear');
  }

  count(id: GearId): number { return this.game.save.gear?.[id] ?? 0; }

  /** How heavy the load is (kg): the tools, the guns and the spare ammunition. Over `LOAD_FREE` the player slows down a little. */
  load(): number {
    const G = this.game;
    const w: Record<GearId, number> = { smoke: 0.5, c4: 1.5, spikes: 2, donut: 0.2, vest: 3 };
    let kg = 0;
    for (const d of GEAR) kg += this.count(d.id) * (w[d.id] ?? 1);
    const gunKg: Record<string, number> = { pistol: 1, smg: 3, shotgun: 4, rocket: 7, paint: 2, grenade: 0.4 };
    for (const id of GUN_ORDER) if (G.guns.has(id)) kg += gunKg[id] ?? 1;
    for (const id of GUN_ORDER) kg += (G.guns.reserve[id] ?? 0) * 0.02;
    return kg;
  }
  /** 1 when the load is light, down to 0.86 when it is very heavy. */
  loadSpeed(): number { return 1 - Math.min(0.14, Math.max(0, this.load() - LOAD_FREE) / 120); }
  /** Hand over some of something (a gift or a reward). */
  give(id: GearId, n = 1): void { this.add(id, n); }
  /** Use up one of something. */
  spend(id: GearId): void { this.add(id, -1); }
  private add(id: GearId, n: number): void {
    const g = (this.game.save.gear ??= {});
    g[id] = Math.max(0, (g[id] ?? 0) + n);
    this.game.saveDirty = true;
  }
  /** The rows of the shop. */
  shopList(): { id: GearId; en: string; ko: string; icon: string; price: number; have: number; max: number; need: number; open: boolean }[] {
    return GEAR.map((d) => ({ id: d.id, en: d.en, ko: d.ko, icon: d.icon, price: d.price, have: this.count(d.id), max: d.max, need: GEAR_STAGE[d.id], open: this.game.progression.allows(GEAR_STAGE[d.id]) }));
  }
  buy(id: GearId): boolean {
    const d = BY_ID[id];
    if (!this.game.progression.allows(GEAR_STAGE[id])) { this.game.progression.refuse(GEAR_STAGE[id]); return false; }
    if (this.count(id) >= d.max) { this.game.hud.toast(bi('You cannot carry more of those', '더는 들고 다닐 수 없어요')); return false; }
    if (!this.game.pay(d.price)) return false;
    this.add(id, 1);
    return true;
  }

  private pos(): { x: number; z: number; h: number } {
    const G = this.game;
    if (G.driving && !G.onFoot) return { x: G.driving.x, z: G.driving.z, h: G.driving.ctrl.heading };
    const p = G.humans.player;
    return { x: p.x, z: p.z, h: p.heading };
  }

  // ------------------------------------------------------------ the tools
  cycle(): void {
    const tools = GEAR.filter((g) => g.tool);
    this.sel = tools[(tools.findIndex((g) => g.id === this.sel) + 1) % tools.length].id;
    this.game.hud.toast(`${bi('Tool', '도구')}: ${bi(BY_ID[this.sel].en, BY_ID[this.sel].ko)} ×${this.count(this.sel)}`, 1200);
  }

  /** Use the chosen tool. Returns true if something happened. */
  useTool(): boolean {
    const G = this.game;
    const id = this.sel;
    if (id === 'c4' && this.charges.length) { this.detonate(); return true; }
    if (this.count(id) <= 0) { G.hud.toast(`${bi(BY_ID[id].en, BY_ID[id].ko)}: ${bi('none left - buy more at the gun shop', '없어요 - 총기 상점에서 사세요')}`, 1800); return false; }
    const p = this.pos();
    // the first time a tool is used, a line on how it works (kept in the save)
    const tipId = 'tool_' + id;
    if (!(G.save.tips ??= []).includes(tipId)) {
      G.save.tips.push(tipId); G.saveDirty = true;
      const how: Record<string, [string, string]> = {
        smoke: ['Smoke grenade: stay inside the cloud and the police lose you (it lasts 16 seconds).', '연막탄: 구름 안에 있으면 경찰이 놓쳐요 (16초).'],
        spikes: ['Spike strip: laid behind you, it pops the tyres of the car that follows (best on a chase).', '스파이크: 뒤에 깔려서 쫓아오는 차의 타이어를 터뜨려요 (추격 중에 좋아요).'],
        c4: ['C4: pick it in GEAR, then HIT plants it. Back off 9 m or more and press HIT again to blow it.', 'C4: GEAR에서 고르면 HIT로 설치돼요. 9m 넘게 물러나서 HIT를 한 번 더 누르면 폭파해요.'],
      };
      if (how[id]) window.setTimeout(() => G.hud.toast(bi(how[id][0], how[id][1]), 5200), 1800);
    }
    if (id === 'smoke') {
      this.add(id, -1);
      const x = p.x + Math.sin(p.h) * 4, z = p.z + Math.cos(p.h) * 4;
      this.clouds.push({ x, z, t: 16 });
      G.audio.thump();
      G.hud.toast(bi('Smoke! The police lose you inside the cloud.', '연막! 구름 안에서는 경찰이 당신을 놓쳐요.'), 1800);
    } else if (id === 'spikes') {
      this.add(id, -1);
      const x = p.x - Math.sin(p.h) * 6, z = p.z - Math.cos(p.h) * 6;
      const mesh = new THREE.Mesh(this.stripGeo, paletteMaterial());
      mesh.position.set(x, 0, z); mesh.rotation.y = p.h + Math.PI / 2;
      this.group.add(mesh);
      this.strips.push({ x, z, t: 90, mesh });
      G.hud.toast(bi('Spike strip laid behind you.', '뒤쪽에 스파이크 스트립을 깔았어요.'), 1600);
    } else if (id === 'c4') {
      this.add(id, -1);
      const x = p.x + Math.sin(p.h) * 1.5, z = p.z + Math.cos(p.h) * 1.5;
      const mesh = new THREE.Mesh(this.chargeGeo, paletteMaterial());
      mesh.position.set(x, 0, z);
      this.group.add(mesh);
      this.charges.push({ x, z, mesh });
      G.hud.toast(this.c4Mode ? bi('C4 planted. Back off (9 m or more!) and press HIT again to blow it.', 'C4 설치 완료. 9m 넘게 물러나서 HIT를 한 번 더 누르면 폭파돼요.') : document.body.classList.contains('is-touch') ? bi('C4 planted. Back off (9 m or more!) and press HIT again.', 'C4 설치 완료. 9m 넘게 물러나서 HIT를 한 번 더 누르세요.') : bi('C4 planted. Back off (9 m or more!) and press Z to detonate.', 'C4 설치 완료. 9m 넘게 물러나서 Z를 눌러 폭파하세요.'), 3200);
    }
    return true;
  }

  private detonate(): void {
    const G = this.game;
    for (const c of this.charges.splice(0)) {
      c.mesh.removeFromParent();
      G.guns.explode(c.x, c.z, 9, 1.4);
    }
  }

  /** Eat a donut / put on armour. */
  quick(id: 'donut' | 'vest'): boolean {
    const G = this.game;
    if (this.count(id) <= 0) { G.hud.toast(`${bi(BY_ID[id].en, BY_ID[id].ko)}: ${bi('none left', '없어요')}`, 1400); return false; }
    const pl = G.humans.player;
    if (id === 'donut') {
      if (pl.hp >= pl.maxHp) { G.hud.toast(bi('You are not hurt', '다치지 않았어요'), 1200); return false; }
      this.add(id, -1);
      pl.hp = Math.min(pl.maxHp, pl.hp + pl.maxHp * 0.6);
      G.popups.spawn(pl.x, 3, pl.z, bi('Yum!', '냠!'), '#ff8fb8');
    } else {
      if (G.humans.armor >= 50) { G.hud.toast(bi('Armour is full', '방탄복이 가득이에요'), 1200); return false; }
      this.add(id, -1);
      G.humans.armor = Math.min(50, G.humans.armor + 50);
      G.popups.spawn(pl.x, 3, pl.z, bi('Armour on', '방탄복 착용'), '#8fb0ff');
    }
    G.audio.tink();
    return true;
  }

  // ------------------------------------------------------------ the wheel
  private buildWheel(): void {
    const G = this.game;
    if (!this.wheel) {
      this.wheel = document.createElement('div');
      this.wheel.id = 'wheel';
      document.body.appendChild(this.wheel);
    }
    const items: { label: string; sub: string; pick: () => void }[] = [];
    const slotName = ['Fists', 'Bat', 'Baton'], slotKo = ['맨손', '배트', '경찰봉'];
    for (let s = 0; s < 3; s++) if (G.humans.weaponOwned(s)) items.push({ label: bi(slotName[s], slotKo[s]), sub: '', pick: () => { this.c4Mode = false; G.humans.player.weapon = s; } });
    for (const id of GUN_ORDER) {
      if (!G.guns.has(id) || !G.loadout.carriedGun(id)) continue;
      const g = GUNS[id];
      items.push({ label: `${g.icon} ${bi(g.en, g.ko)}`, sub: g.infinite ? '∞' : String(G.guns.reserve[id]), pick: () => { this.c4Mode = false; G.humans.player.weapon = 3 + GUN_ORDER.indexOf(id); } });
    }
    for (const d of GEAR.filter((x) => x.tool)) items.push({ label: `${d.icon} ${bi(d.en, d.ko)}`, sub: `×${this.count(d.id)}`, pick: () => { this.sel = d.id; if (d.id === 'c4') { this.enterC4(); return; } this.c4Mode = false; G.hud.toast(`${bi('Tool', '도구')}: ${bi(d.en, d.ko)}`, 1000); if (document.body.classList.contains('is-touch')) window.setTimeout(() => this.useTool(), 0); } });   // (on touch there is no Z: a tool picked in the wheel is used at once)
    this.wheel.innerHTML = '';
    const n = items.length;
    // an ellipse as wide as the screen allows (phones are wide and short), leaving room for food and armour in the middle
    const rx = Math.max(128, Math.min(220, window.innerWidth / 2 - 70)), ry = Math.max(100, Math.min(132, window.innerHeight / 2 - 36));
    items.forEach((it, i) => {
      const a = (i / n) * Math.PI * 2 - Math.PI / 2;
      const b = document.createElement('button');
      b.className = 'wheel-item';
      b.style.left = `calc(50% + ${Math.cos(a) * rx}px)`;
      b.style.top = `calc(50% + ${Math.sin(a) * ry}px)`;
      b.innerHTML = `<span>${it.label}</span><small>${it.sub}</small>`;
      b.addEventListener('click', (e) => { e.preventDefault(); it.pick(); this.closeWheel(); });
      this.wheel!.appendChild(b);
    });
    const hint = document.createElement('div');
    hint.className = 'wheel-hint';
    hint.textContent = `${bi('Pick one (G to close)', '하나를 고르세요 (G로 닫기)')} · ${bi('Load', '짐')} ${this.load().toFixed(1)} kg${this.load() > LOAD_FREE ? bi(' - heavy, you are slower', ' - 무거워서 느려져요') : ''}`;
    // food and armour sit in the middle: on touch there are no U and I keys
    const center = document.createElement('div');
    center.className = 'wheel-center';
    const heals = document.createElement('div');
    heals.className = 'wheel-heals';
    for (const id of ['donut', 'vest'] as const) {
      const d = BY_ID[id], b = document.createElement('button');
      b.className = 'wheel-heal';
      b.dataset.gear = id;
      b.classList.toggle('none', this.count(id) <= 0);
      b.setAttribute('aria-label', bi(d.en, d.ko));
      b.innerHTML = `<span>${d.icon}</span><small>×${this.count(id)}</small>`;
      b.addEventListener('click', (e) => { e.preventDefault(); this.quick(id); this.closeWheel(); });
      heals.appendChild(b);
    }
    center.append(heals, hint);
    this.wheel.appendChild(center);
  }

  openWheel(): void {
    const G = this.game;
    if (G.state !== 'play' || G.inside || this.wheelOpen) return;
    this.buildWheel();
    this.wheel!.classList.add('open');
    this.wheelOpen = true;
    G.timeScale = 0.15;
    try { document.exitPointerLock?.(); } catch { /* optional */ }
  }
  closeWheel(): void {
    this.wheel?.classList.remove('open');
    if (this.wheelOpen) this.game.timeScale = 1;
    this.wheelOpen = false;
  }

  // ------------------------------------------------------------ per frame
  update(dt: number): void {
    const G = this.game;
    const input = G.input;
    if (G.state !== 'play' || G.inside) { if (this.wheelOpen) this.closeWheel(); G.guns.c4Hold = false; G.humans.c4Hold = false; if (this.c4Label) this.c4Label.hidden = true; return; }
    if (input.wasPressed('KeyG')) { if (this.wheelOpen) this.closeWheel(); else this.openWheel(); }
    if (input.wasPressed('KeyZ')) { if (this.charges.length && this.sel !== 'c4') this.detonate(); else this.useTool(); }   // (Z blows a planted charge whatever tool is chosen)
    // C4 in hand: the HIT button (or the attack key) plants and then blows; it ends when another weapon is chosen or the charges are used up
    const pl = G.humans.player;
    if (this.c4Mode && (!G.onFoot || pl.weapon !== this.c4Weapon || (this.count('c4') <= 0 && !this.charges.length))) this.c4Mode = false;
    G.guns.c4Hold = this.c4Mode; G.humans.c4Hold = this.c4Mode;
    this.c4Label ??= document.getElementById('c4-status');
    if (this.c4Label) {
      this.c4Label.hidden = !this.c4Mode;
      if (this.c4Mode) this.c4Label.textContent = this.charges.length ? bi(`C4 planted x${this.charges.length} - HIT to blow it`, `C4 설치됨 x${this.charges.length} - HIT로 폭파`) : bi(`C4 x${this.count('c4')} - HIT to plant`, `C4 x${this.count('c4')} - HIT로 설치`);
    }
    if (this.c4Mode && (input.wasPressed('Attack') || input.wasPressed('KeyJ'))) { this.sel = 'c4'; this.useTool(); }
    if (input.wasPressed('KeyU')) this.quick('donut');
    if (input.wasPressed('KeyI')) this.quick('vest');
    const real = dt / Math.max(0.05, G.timeScale);
    // smoke clouds: puffs, and the police lose track of you inside
    this.smokeT -= real;
    for (let i = this.clouds.length - 1; i >= 0; i--) {
      const c = this.clouds[i];
      c.t -= real;
      if (c.t <= 0) { this.clouds.splice(i, 1); continue; }
      if (this.smokeT <= 0) G.vfx.emitSmoke(c.x + (rand01() - 0.5) * 6, 1 + rand01() * 2, c.z + (rand01() - 0.5) * 6, false, 2);
      if (Math.hypot(c.x - G.focusX, c.z - G.focusZ) < 8 && G.stars > 0) G.coolHeat(14 * dt, 1);
    }
    if (this.smokeT <= 0) this.smokeT = 0.25;
    // spike strips: they shred the tyres of the first police car that crosses one
    for (let i = this.strips.length - 1; i >= 0; i--) {
      const s = this.strips[i];
      s.t -= real;
      let used = s.t <= 0;
      if (!used) {
        for (const v of G.vehicles) {
          if (v.ai !== 'police' || v.ctrl.wrecked) continue;
          if (Math.hypot(v.x - s.x, v.z - s.z) < 3.2 && v.popTire()) {
            G.vfx.emitSparks(v.x, 0.3, v.z, 14);
            if (G.nearPlayer(v.x, v.z, 80)) G.audio.crash(14);
            G.popups.spawn(v.x, 2.5, v.z, bi('Tyres shredded!', '타이어 펑크!'), '#ffd23a');
            used = true;
            break;
          }
        }
      }
      if (used) { s.mesh.removeFromParent(); this.strips.splice(i, 1); }
    }
    // the on-screen badge
    if (this.badge) {
      const d = BY_ID[this.sel];
      const text = `Z ${d.icon}×${this.count(this.sel)} · U \u{1F369}×${this.count('donut')} · I \u{1F9BA}×${this.count('vest')}`;
      if (this.badge.textContent !== text) this.badge.textContent = text;
    }
  }
}
