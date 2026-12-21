import * as THREE from 'three';
import type { Game } from './game';
import type { Choice } from './choices';
import { bi } from './i18n';
import { rand01 } from './rng';

export const PICK_PRICE = 80;
export const LIGHT_PRICE = 60;
const MAX_PICKS = 5;
const CHESTS = 12;
const NEED = 3;

interface Chest { id: number; x: number; z: number; mesh: THREE.Group; spark: THREE.Mesh }

/**
 * Lockpicks and the flashlight, both ordered on the phone. Twelve locked chests stand along the roads; with a pick, F at one starts the lock: a needle
 * sweeps across a bar and you stop it in the green part (F, Space or the button), three times in a row. A miss snaps the pick. Chests hold cash, a repair
 * kit or a spare pick, and stay empty once opened. The flashlight is bought once and switched on and off on the phone: it lights the way
 * at night and lets the chests glint from far off, but the police see you from further away while it is on.
 */
export class Locks {
  readonly chests: Chest[] = [];
  private job: { chest: Chest; stage: number; pos: number; dir: number; speed: number; lo: number; hi: number; grace: number } | null = null;
  private ui: HTMLElement | null = null;
  private light: THREE.SpotLight | null = null;
  private target = new THREE.Object3D();
  lightOn = false;
  /** Chests opened this session (for the tests). */
  opened = 0;

  constructor(private game: Game) {
    const G = game;
    const segs = G.world.segments.filter((s) => s.len >= 30 && s.hw >= 3);
    const step = Math.max(1, Math.floor(segs.length / CHESTS));
    const body = new THREE.MeshLambertMaterial({ color: 0x6b4a2a }), band = new THREE.MeshLambertMaterial({ color: 0xc9a227 });
    const glint = new THREE.MeshBasicMaterial({ color: 0xffe27a, transparent: true, opacity: 0.85, fog: false });
    for (let i = 0; i < CHESTS && i * step < segs.length; i++) {
      const s = segs[i * step], side = i % 2 ? 1 : -1, along = ((i * 7) % 5 - 2) * 0.1 * s.len;
      const x = s.x + s.dx * along - s.dz * side * (s.hw + 2.4), z = s.z + s.dz * along + s.dx * side * (s.hw + 2.4);
      const g = new THREE.Group();
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.5, 0.6), body); base.position.y = 0.25;
      const lid = new THREE.Mesh(new THREE.BoxGeometry(1, 0.22, 0.65), band); lid.position.y = 0.6;
      const lock = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.22, 0.08), band); lock.position.set(0, 0.42, 0.32);
      base.castShadow = true;
      g.add(base, lid, lock);
      g.position.set(x, 0, z); g.rotation.y = Math.atan2(s.dx, s.dz);
      const spark = new THREE.Mesh(new THREE.OctahedronGeometry(0.2), glint); spark.position.set(x, 1.5, z);
      G.scene.add(g, spark);
      const c: Chest = { id: i, x, z, mesh: g, spark };
      this.chests.push(c);
      this.refresh(c);
    }
    G.scene.add(this.target);
  }

  get picks(): number { return this.game.save.flags?.pick ?? 0; }
  get hasLight(): boolean { return (this.game.save.flags?.flash ?? 0) > 0; }
  get active(): boolean { return !!this.job; }
  isOpen(c: Chest): boolean { return (this.game.save.flags?.['chest' + c.id] ?? 0) > 0; }
  private refresh(c: Chest): void { const open = this.isOpen(c); c.spark.visible = !open; c.mesh.children[1].rotation.x = open ? -0.9 : 0; c.mesh.children[1].position.y = open ? 0.75 : 0.6; }
  get left(): number { return this.chests.filter((c) => !this.isOpen(c)).length; }

  buyPick(): boolean {
    const G = this.game;
    if (this.picks >= MAX_PICKS) { G.hud.toast(bi(`You already carry ${MAX_PICKS} lockpicks.`, `자물쇠 따개를 이미 ${MAX_PICKS}개 갖고 있어요.`), 2200); return false; }
    if (!G.pay(PICK_PRICE)) return false;
    (G.save.flags ??= {}).pick = this.picks + 1; G.saveDirty = true;
    G.audio.cash();
    G.hud.toast(bi(`Lockpick bought (${this.picks}/${MAX_PICKS}).`, `자물쇠 따개를 샀어요 (${this.picks}/${MAX_PICKS}).`), 2200);
    return true;
  }

  /** The phone entry: buy the flashlight the first time, then switch it on and off. */
  toggleLight(): boolean {
    const G = this.game;
    if (!this.hasLight) {
      if (!G.pay(LIGHT_PRICE)) return false;
      (G.save.flags ??= {}).flash = 1; G.saveDirty = true; G.audio.cash();
      G.hud.toast(bi('Flashlight bought. It is on.', '손전등을 샀어요. 켜졌어요.'), 2200);
      this.lightOn = true;
      return true;
    }
    this.lightOn = !this.lightOn;
    G.hud.toast(this.lightOn ? bi('Flashlight on. The police can spot you from further away.', '손전등 켜짐. 경찰이 더 멀리서 알아봐요.') : bi('Flashlight off.', '손전등 꺼짐.'), 2200);
    return true;
  }

  near(): Chest | null {
    const p = this.game.humans.player;
    let best: Chest | null = null, bd = 2.6;
    for (const c of this.chests) { if (this.isOpen(c)) continue; const d = Math.hypot(c.x - p.x, c.z - p.z); if (d < bd) { bd = d; best = c; } }
    return best;
  }

  option(): Choice | null {
    const G = this.game;
    if (this.job || !G.onFoot) return null;
    const c = this.near();
    if (!c) return null;
    if (this.picks < 1) return { label: bi('Locked chest (no lockpick: order one on the phone)', '잠긴 상자 (따개 없음: 휴대폰으로 주문)'), run: () => G.hud.toast(bi('You need a lockpick. Order one on the phone (O).', '자물쇠 따개가 필요해요. 휴대폰(O)으로 주문하세요.'), 2400) };
    return { label: bi(`Pick the lock (${this.picks} left)`, `자물쇠 따기 (따개 ${this.picks}개)`), run: () => this.start(c) };
  }

  start(c: Chest): void {
    if (this.job || this.picks < 1) return;
    this.job = { chest: c, stage: 0, pos: 0, dir: 1, speed: 1.1, lo: 0.4, hi: 0.6, grace: 0.25 };
    this.arm();
    this.showUi();
  }

  private arm(): void {
    const j = this.job!;
    const w = 0.2 - j.stage * 0.03, lo = 0.12 + rand01() * (0.76 - w);
    j.lo = lo; j.hi = lo + w; j.pos = 0; j.dir = 1; j.speed = 1.0 + j.stage * 0.35;
  }

  private showUi(): void {
    if (!this.ui) {
      const el = document.createElement('div');
      el.id = 'lockui';
      el.style.cssText = 'position:fixed;left:50%;top:38%;transform:translate(-50%,-50%);z-index:60;background:rgba(10,14,22,.88);border:2px solid #c9a227;border-radius:12px;padding:12px 16px;color:#fff;font:600 14px system-ui;text-align:center;min-width:240px';
      el.innerHTML = '<div id="lockt"></div><div style="position:relative;height:22px;margin:10px 0;background:#2a3140;border-radius:6px;overflow:hidden"><div id="lockg" style="position:absolute;top:0;bottom:0;background:#37d67a"></div><div id="lockn" style="position:absolute;top:-2px;bottom:-2px;width:4px;background:#fff"></div></div><button id="lockb" style="font:700 16px system-ui;padding:8px 22px;border-radius:8px;border:0;background:#c9a227;color:#111">NOW</button>';
      document.body.appendChild(el);
      el.querySelector('#lockb')!.addEventListener('pointerdown', (e) => { e.preventDefault(); this.press(); });
      this.ui = el;
    }
    this.ui.style.display = 'block';
    this.paint();
  }

  private paint(): void {
    const j = this.job, el = this.ui;
    if (!j || !el) return;
    (el.querySelector('#lockt') as HTMLElement).textContent = `${bi('Stop the needle in the green', '바늘을 초록에서 멈추세요')}  ${j.stage}/${NEED}`;
    const g = el.querySelector('#lockg') as HTMLElement; g.style.left = j.lo * 100 + '%'; g.style.width = (j.hi - j.lo) * 100 + '%';
    (el.querySelector('#lockn') as HTMLElement).style.left = `calc(${j.pos * 100}% - 2px)`;
  }

  private end(): void { this.job = null; if (this.ui) this.ui.style.display = 'none'; }

  /** The needle is stopped (F, Space or the button). */
  press(): void {
    const G = this.game, j = this.job;
    if (!j) return;
    if (j.pos >= j.lo && j.pos <= j.hi) {
      j.stage++;
      G.audio.tink();
      if (j.stage >= NEED) { const c = j.chest; this.end(); this.open(c); return; }
      this.arm(); this.paint();
      return;
    }
    const fl = (G.save.flags ??= {}); fl.pick = Math.max(0, this.picks - 1); G.saveDirty = true;
    this.end();
    G.hud.toast(bi(`The pick snapped! ${this.picks} left.`, `따개가 부러졌어요! ${this.picks}개 남음.`), 2400);
  }

  private open(c: Chest): void {
    const G = this.game, fl = (G.save.flags ??= {});
    fl['chest' + c.id] = 1; G.saveDirty = true; this.opened++;
    this.refresh(c);
    const r = rand01();
    let msg: string;
    if (r < 0.2 && (fl.kit ?? 0) < 3) { fl.kit = (fl.kit ?? 0) + 1; msg = bi('a repair kit', '수리 키트 한 개'); }
    else if (r < 0.35 && this.picks < MAX_PICKS) { fl.pick = this.picks + 1; msg = bi('a spare lockpick', '여분의 따개 한 개'); }
    else { const v = G.scaled(100 + Math.floor(rand01() * 160), 0.4); G.addCash(v, 'other'); msg = `$${v}`; G.popups.spawn(c.x, 2.5, c.z, `+$${v}`, '#ffe27a'); }
    G.audio.cash();
    G.progress.add('quests');
    // a chest by someone's door is somebody's: the neighbours do not like it much
    G.reputation.add(c.x, c.z, -1);
    G.hud.toast(bi(`The lock clicks open: ${msg}. (${this.left} chests left)`, `딸깍, 열렸어요: ${msg}. (남은 상자 ${this.left}개)`), 3200);
  }

  markers(): { x: number; z: number; color: string; flash: boolean }[] {
    // a lit torch shows the chests on the map
    return this.lightOn ? this.chests.filter((c) => !this.isOpen(c)).map((c) => ({ x: c.x, z: c.z, color: '#ffe27a', flash: false })) : [];
  }

  update(dt: number): void {
    const G = this.game, p = G.humans.player;
    const t = performance.now() / 1000;
    // L: flashlight on / off (only outdoors; indoors L is the home decorator)
    if (G.state === 'play' && !G.inside && this.hasLight && G.input.wasPressed('KeyL')) this.toggleLight();
    // touch button: shown once the flashlight is owned, outdoors on foot
    const bc = document.body.classList;
    bc.toggle('has-torch', this.hasLight && !G.inside);
    bc.toggle('torch-on', this.lightOn);
    for (const c of this.chests) {
      if (c.spark.visible) {
        const d = Math.hypot(c.x - G.focusX, c.z - G.focusZ);
        c.spark.visible = d < (this.lightOn ? 40 : 14);
        c.spark.position.y = 1.4 + Math.sin(t * 3 + c.id) * 0.15; c.spark.rotation.y = t * 2;
        if (this.isOpen(c)) c.spark.visible = false;
      }
    }
    // the torch
    if (this.lightOn && G.onFoot && !G.inside) {
      if (!this.light) { this.light = new THREE.SpotLight(0xfff2cc, 70, 34, 0.5, 0.5, 1.2); G.scene.add(this.light); }
      this.light.visible = true;
      this.light.position.set(p.x, 1.5, p.z);
      this.target.position.set(p.x + Math.sin(p.heading) * 10, 0.5, p.z + Math.cos(p.heading) * 10);
      this.target.updateMatrixWorld(); this.light.target = this.target;
    } else if (this.light) this.light.visible = false;
    const j = this.job;
    if (!j) return;
    if (G.state !== 'play' || G.inside || !G.onFoot || Math.hypot(j.chest.x - p.x, j.chest.z - p.z) > 4.5) { this.end(); G.hud.toast(bi('You gave up on the lock.', '자물쇠 따기를 그만뒀어요.'), 1800); return; }
    j.grace -= dt;
    j.pos += j.dir * j.speed * dt;
    if (j.pos >= 1) { j.pos = 1; j.dir = -1; } else if (j.pos <= 0) { j.pos = 0; j.dir = 1; }
    if (j.grace <= 0 && (G.input.wasPressed('KeyF') || G.input.wasPressed('Space'))) this.press();
    this.paint();
  }
}
