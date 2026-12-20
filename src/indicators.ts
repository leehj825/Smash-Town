import * as THREE from 'three';
import type { Game } from './game';
import { Role, type Human } from './humans';
import { St } from './combat';
import type { GameVehicle } from './vehicles';

interface Bar { key: object; read: () => { x: number; y: number; z: number; f: number; gone: boolean }; t: number; el: HTMLDivElement; fill: HTMLDivElement }
interface Warn { el: HTMLDivElement; t: number; a: number }

/**
 * What is going on in a fight, shown on screen: a small health bar over whoever (or whatever) you hit for a few seconds (people, cars, the helicopter),
 * and an arrow on the edge of the screen toward anybody shooting at you from outside the picture (green to red bar; orange arrow for a miss, red for a hit).
 */
export class Indicators {
  private bars: Bar[] = [];
  private pool: Bar[] = [];
  private warns: Warn[] = [];
  private root = document.createElement('div');
  private v = new THREE.Vector3();
  /** The directions of the arrows shown last (degrees, 0 = ahead): for tests. */
  lastWarn: number | null = null;

  constructor(private game: Game) {
    this.root.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:6;overflow:hidden';
    document.body.appendChild(this.root);
    for (let i = 0; i < 4; i++) this.warns.push(this.makeWarn());
  }

  private makeWarn(): Warn {
    const el = document.createElement('div');
    el.style.cssText = 'position:absolute;width:0;height:0;border-left:14px solid transparent;border-right:14px solid transparent;border-bottom:26px solid #ff9a3a;opacity:0;transition:opacity .15s';
    this.root.appendChild(el);
    return { el, t: 0, a: 0 };
  }

  private makeBar(key: object, read: Bar['read']): Bar {
    const el = document.createElement('div');
    el.style.cssText = 'position:absolute;width:60px;height:9px;margin:-5px 0 0 -30px;background:rgba(10,10,14,.75);border:1px solid #000;border-radius:3px;overflow:hidden;display:none';
    const fill = document.createElement('div');
    fill.style.cssText = 'height:100%;width:100%;background:#4cd964';
    el.appendChild(fill);
    this.root.appendChild(el);
    return { key, read, t: 0, el, fill };
  }

  private show(key: object, read: Bar['read']): void {
    let b = this.bars.find((q) => q.key === key);
    if (!b) {
      if (this.bars.length >= 8) { const old = this.bars.shift()!; old.el.style.display = 'none'; this.pool.push(old); }
      b = this.pool.pop() ?? this.makeBar(key, read);
      b.key = key; b.read = read; this.bars.push(b);
    }
    b.t = 3.5;
  }

  /** Somebody was hit (not the player: the player has the health bar of the HUD). */
  hitHuman(h: Human): void {
    if (h.role === Role.Player) return;
    this.show(h, () => ({ x: h.x, y: h.y + 2.1, z: h.z, f: Math.max(0, h.hp / h.maxHp), gone: !h.active || h.state === St.Dead }));
  }
  hitVehicle(v: GameVehicle): void {
    this.show(v, () => ({ x: v.x, y: 2.6, z: v.z, f: Math.max(0, v.ctrl.hp), gone: v.ctrl.wrecked }));
  }
  hitHeli(): void {
    const hc = this.game.heli;
    this.show(hc, () => ({ x: hc.x, y: hc.y + 2.5, z: hc.z, f: Math.max(0, hc.hp / hc.maxHp), gone: !hc.active }));
  }

  /** A shot fired at you from (x, z): an arrow on the screen edge when the shooter is outside the picture (or close behind it). */
  warn(x: number, z: number, hit: boolean): void {
    const G = this.game, cam = G.cameraRig.camera;
    cam.updateMatrixWorld();
    this.v.set(x, 1.3, z).project(cam);
    const f0 = cam.getWorldDirection(new THREE.Vector3()), cp = cam.position;
    const ahead = (x - cp.x) * f0.x + (1.3 - cp.y) * f0.y + (z - cp.z) * f0.z > 0;
    const onScreen = ahead && this.v.z < 1 && Math.abs(this.v.x) < 0.92 && Math.abs(this.v.y) < 0.9;
    if (onScreen) return;
    const fwd = cam.getWorldDirection(new THREE.Vector3());
    const dx = x - G.focusX, dz = z - G.focusZ;
    const ang = Math.atan2(dx * -fwd.z + dz * fwd.x, dx * fwd.x + dz * fwd.z);   // + to the right of the view
    const deg = Math.round((ang * 180) / Math.PI);
    this.lastWarn = deg;
    // the arrow nearest the same direction is reused, else the oldest one
    let w = this.warns.find((q) => q.t > 0 && Math.abs(q.a - deg) < 25) ?? this.warns.reduce((m, q) => (q.t < m.t ? q : m), this.warns[0]);
    w.t = 0.9; w.a = deg;
    const r = Math.min(window.innerWidth, window.innerHeight) * 0.4;
    const cx = window.innerWidth / 2, cy = window.innerHeight / 2;
    w.el.style.left = `${Math.round(cx + Math.sin(ang) * r - 14)}px`;
    w.el.style.top = `${Math.round(cy - Math.cos(ang) * r - 13)}px`;
    w.el.style.transform = `rotate(${deg}deg)`;
    w.el.style.borderBottomColor = hit ? '#ff3b3b' : '#ff9a3a';
    w.el.style.opacity = '1';
  }

  /** Takes every bar and arrow off the screen (you wake up somewhere else: the old fight is over). */
  clear(): void {
    for (const b of this.bars) { b.el.style.display = 'none'; this.pool.push(b); }
    this.bars.length = 0;
    for (const w of this.warns) { w.t = 0; w.el.style.opacity = '0'; }
  }

  update(dt: number): void {
    const cam = this.game.cameraRig.camera;
    for (const w of this.warns) if (w.t > 0) { w.t -= dt; if (w.t <= 0) w.el.style.opacity = '0'; }
    for (let i = this.bars.length - 1; i >= 0; i--) {
      const b = this.bars[i];
      const s = b.read();
      b.t -= dt;
      if (s.gone && b.t > 1) b.t = 1;
      if (b.t <= 0) { b.el.style.display = 'none'; this.bars.splice(i, 1); this.pool.push(b); continue; }
      this.v.set(s.x, s.y, s.z).project(cam);
      if (this.v.z > 1 || Math.abs(this.v.x) > 1.05 || Math.abs(this.v.y) > 1.05 || this.game.inside) { b.el.style.display = 'none'; continue; }
      b.el.style.display = 'block';
      b.el.style.left = `${Math.round((this.v.x * 0.5 + 0.5) * window.innerWidth)}px`;
      b.el.style.top = `${Math.round((-this.v.y * 0.5 + 0.5) * window.innerHeight)}px`;
      b.fill.style.width = `${Math.round(Math.min(1, s.f) * 100)}%`;
      b.fill.style.background = s.f > 0.6 ? '#4cd964' : s.f > 0.3 ? '#ffd23a' : '#ff4a3a';
    }
  }
}
