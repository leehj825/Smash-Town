// The people of the shops: the clerk has a day (stocking shelves, sweeping, a break at lunch, mopping before closing and always back at the counter when
// you walk up), and walkers from the street come in, browse and leave. Everything here is drawn only while the player is inside the room.
import * as THREE from 'three';
import type { Game } from './game';
import type { Room } from './interiors';
import { hash } from './citizendata';
import { Role } from './humans';
import { St } from './combat';

const D = 10;

interface Fig {
  g: THREE.Group; armL: THREE.Group; armR: THREE.Group; legL: THREE.Group; legR: THREE.Group; held: THREE.Group;
  x: number; z: number; ry: number; walk: number;
}

function part(parent: THREE.Object3D, w: number, h: number, d: number, x: number, y: number, c: number): void {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color: c })); m.position.set(x, y, 0); parent.add(m);
}
function pivot(g: THREE.Group, x: number, y: number, w: number, h: number, c: number): THREE.Group {
  const p = new THREE.Group(); p.position.set(x, y, 0); part(p, w, h, 0.2, 0, -h / 2, c); g.add(p); return p;
}
/** A box person with arms and legs that swing from the shoulder and hip. */
function makeFig(shirt: number, pants: number, skin: number, hair: number, apron = false): Fig {
  const g = new THREE.Group();
  const legL = pivot(g, -0.17, 0.8, 0.26, 0.8, pants), legR = pivot(g, 0.17, 0.8, 0.26, 0.8, pants);
  part(g, 0.7, 0.75, 0.32, 0, 1.18, shirt); if (apron) part(g, 0.74, 0.12, 0.34, 0, 1.5, 0xffffff);
  const armL = pivot(g, -0.46, 1.52, 0.2, 0.7, shirt), armR = pivot(g, 0.46, 1.52, 0.2, 0.7, shirt);
  part(g, 0.34, 0.36, 0.32, 0, 1.74, skin); part(g, 0.38, 0.14, 0.36, 0, 1.94, hair);
  const held = new THREE.Group(); held.position.set(0, -0.7, 0.1); armR.add(held);
  return { g, armL, armR, legL, legR, held, x: 0, z: 0, ry: 0, walk: 0 };
}
const broom = (): THREE.Group => { const b = new THREE.Group(); const m = (w: number, h: number, d: number, y: number, c: number): void => { const q = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color: c })); q.position.y = y; b.add(q); }; m(0.05, 1.5, 0.05, 0.1, 0x8b6a3a); m(0.5, 0.12, 0.2, -0.65, 0xd8b84a); return b; };
const cup = (): THREE.Group => { const b = new THREE.Group(); const q = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.06, 0.12, 8), new THREE.MeshLambertMaterial({ color: 0xf4f4f4 })); b.add(q); return b; };
const box = (): THREE.Group => { const b = new THREE.Group(); const q = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.3, 0.3), new THREE.MeshLambertMaterial({ color: 0xc89a5a })); q.position.y = 0.05; b.add(q); return b; };

export type StaffAct = 'counter' | 'stock' | 'sweep' | 'break' | 'mop';
/** What the clerk of this shop is doing at this time of this day (the same for the same hour, so it can be tested). */
export function staffAct(room: Room, day: number, hour: number): StaffAct {
  const h = Math.floor(hour * 3) / 3, ri = room.ox;
  if (room.hours) { const close = room.hours[1] % 24; if (Math.floor(hour) === (close + 23) % 24) return 'mop'; }
  if (hour >= 12 && hour < 13.5 && hash(ri + day * 3) < 0.7) return 'break';
  const r = hash(ri * 0.7 + day * 11 + h * 13);
  return r < 0.5 ? 'counter' : r < 0.74 ? 'stock' : 'sweep';
}

interface Guest { id: number; left: number; fig: Fig | null; to: { x: number; z: number }; wait: number; shirt: number }
interface Visit { room: string; left: number; shirt: number }

export class ShopStaff {
  private clerk: Fig | null = null;
  private room: Room | null = null;
  private act: StaffAct = 'counter';
  private t = 0;
  private group = new THREE.Group();
  private guests: Guest[] = [];
  /** Walkers who are inside a shop right now (the shop's guest list while nobody is looking): room id, seconds left. */
  readonly visits: Visit[] = [];
  private timer = 6;
  constructor(private G: Game) {
    G.interiors.group.add(this.group);
    G.interiors.busy = (id) => this.guestsIn(id) > 0;
    G.humans.onShopEnter = (_h, room, stay) => { this.visits.push({ room, left: stay, shirt: [0xd93636, 0x3b82f6, 0x2fb87a, 0xf2a73b, 0x8a5cd6, 0xf4a7b9][Math.floor(Math.random() * 6)] }); };
  }

  /** How many guests this shop has right now. */
  guestsIn(id: string): number { return this.visits.filter((v) => v.room === id).length; }

  // ------------------------------------------------------------------ outdoors: walkers go in
  /** Every few seconds a stroller near an open shop door goes in to browse. */
  outdoor(dt: number): void {
    const G = this.G;
    for (const v of this.visits) v.left -= dt;
    for (let i = this.visits.length - 1; i >= 0; i--) if (this.visits[i].left <= 0) this.visits.splice(i, 1);
    this.timer -= dt; if (this.timer > 0 || G.inside) return;
    this.timer = 7 + Math.random() * 8;
    if (G.humans.list.filter((h) => h.shopGo).length >= 3) return;
    const hour = G.clock.hour, p = G.humans.player;
    const rooms = G.interiors.rooms.filter((r) => r.hours && r.door && r.door.x < 1e5 && G.interiors.isOpen(r, hour) && Math.hypot(r.door.x - p.x, r.door.z - p.z) < 70 && this.guestsIn(r.id) < 3);
    if (!rooms.length) return;
    const room = rooms[Math.floor(Math.random() * rooms.length)];
    const h = G.humans.list.find((q) => q.active && q.role === Role.Civ && !q.named && q.citizen < 0 && !q.ally && !q.gang && !q.thief && !q.fleeing && !q.cross && !q.buddy && !q.ride && !q.seated && !q.shelter && !q.shopGo && q.state === St.Walk && Math.hypot(q.x - room.door.x, q.z - room.door.z) < 28);
    if (!h) return;
    h.shopGo = { x: room.door.x, z: room.door.z, room: room.id, stay: 25 + Math.random() * 40, t: 0 };
  }

  // ------------------------------------------------------------------ indoors
  enter(room: Room): void {
    this.leave();
    this.room = room; this.t = 0;
    const hasClerk = room.hours || ['donut', 'gun', 'clothes', 'arcade', 'cafe'].includes(room.id) || room.street || room.valley || room.country;
    if (hasClerk) {
      const skin = [0xf1c7a0, 0xd9a273, 0xa8744a, 0x7a4d2e][(room.ox / 80 | 0) % 4];
      const f = makeFig(room.color, 0x2a2f45, skin, 0x2a1a10, true);
      this.clerk = f; this.group.add(f.g);
      this.act = staffAct(room, this.G.clock.day, this.G.clock.hour);
      const sp = this.spot(this.act, 0); f.x = sp.x; f.z = sp.z; f.ry = sp.ry; this.place(f);
      this.setHeld();
    }
    // the walkers who went in from the street are browsing now
    const mine = this.visits.filter((v) => v.room === room.id).slice(0, 3);
    mine.forEach((v, i) => {
      const f = makeFig(v.shirt, 0x3a3f55, [0xf1c7a0, 0xd9a273, 0xa8744a][i % 3], 0x2a1a10);
      const x = room.ox - 4 + i * 4, z = room.oz + 1.5; f.x = x; f.z = z; f.ry = Math.PI; this.place(f); this.group.add(f.g);
      this.guests.push({ id: i, left: v.left, fig: f, to: { x, z }, wait: 1 + i, shirt: v.shirt });
    });
  }
  leave(): void {
    for (const c of [...this.group.children]) this.group.remove(c);
    this.clerk = null; this.guests = []; this.room = null;
  }

  /** Where the clerk goes for each kind of work (world coordinates). */
  private spot(a: StaffAct, t: number): { x: number; z: number; ry: number } {
    const r = this.room!, ox = r.ox, oz = r.oz;
    switch (a) {
      case 'stock': { const side = hash(ox + Math.floor(this.G.clock.hour * 3)) < 0.5 ? -1 : 1; return { x: ox + side * 5.7, z: oz - 0.6 + 1.2 * Math.sin(t * 0.25), ry: -side * Math.PI / 2 }; }
      case 'sweep': return { x: ox + 3.2 * Math.sin(t * 0.45), z: oz + 2.4, ry: Math.cos(t * 0.45) > 0 ? Math.PI / 2 : -Math.PI / 2 };
      case 'mop': return { x: ox - 1.6 + 1.4 * Math.sin(t * 0.5), z: oz + 3.1, ry: Math.cos(t * 0.5) > 0 ? Math.PI / 2 : -Math.PI / 2 };
      case 'break': return { x: ox - 5.4, z: oz - 3.5, ry: Math.PI / 4 };
      default: return { x: ox + 3.33, z: oz - 3.4, ry: 0 };
    }
  }
  private setHeld(): void {
    const c = this.clerk; if (!c) return;
    for (const k of [...c.held.children]) c.held.remove(k);
    if (this.act === 'sweep' || this.act === 'mop') c.held.add(broom());
    else if (this.act === 'break') c.held.add(cup());
    else if (this.act === 'stock') c.held.add(box());
  }
  private place(f: Fig): void { f.g.position.set(f.x, 0, f.z); f.g.rotation.y = f.ry; }

  /** Move a figure toward a point and swing its legs. Returns the distance left. */
  private step(f: Fig, tx: number, tz: number, speed: number, dt: number): number {
    const d = Math.hypot(tx - f.x, tz - f.z);
    if (d > 0.08) {
      const k = Math.min(1, speed * dt / d); f.x += (tx - f.x) * k; f.z += (tz - f.z) * k;
      const want = Math.atan2(tx - f.x, tz - f.z); let da = want - f.ry; while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2; f.ry += da * Math.min(1, dt * 8);
      f.walk += dt * speed * 3.2;
      f.legL.rotation.x = Math.sin(f.walk) * 0.7; f.legR.rotation.x = -Math.sin(f.walk) * 0.7; f.armL.rotation.x = -Math.sin(f.walk) * 0.5;
    } else { f.legL.rotation.x = f.legR.rotation.x = 0; f.armL.rotation.x *= 0.9; }
    this.place(f);
    return d;
  }

  /** Every frame while the player is inside. */
  tick(dt: number): void {
    const room = this.room; if (!room) return;
    const G = this.G, p = G.humans.player; this.t += dt;
    const c = this.clerk;
    if (c) {
      // somebody at the counter: the clerk is there; else the clerk's own work for the hour
      const near = Math.hypot(p.x - (room.ox + 3.33), p.z - (room.oz - 3.4)) < 5.2;
      const want: StaffAct = near && this.act !== 'mop' ? 'counter' : staffAct(room, G.clock.day, G.clock.hour);
      if (want !== this.act) { this.act = want; this.setHeld(); }
      const sp = this.spot(this.act, this.t), speed = this.act === 'counter' ? 2.4 : 1.1;
      const d = this.step(c, sp.x, sp.z, speed, dt);
      if (d <= 0.15 && (this.act === 'counter' || this.act === 'break' || this.act === 'stock')) c.ry += (sp.ry - c.ry) * Math.min(1, dt * 6);
      // the arms: stock reaches up to the shelf, sweep/mop swing, counter rests with a small nod, break sips
      if (d < 0.5 || this.act === 'sweep' || this.act === 'mop') {
        const ph = this.t;
        if (this.act === 'stock') { c.armR.rotation.x = -1.6 + 0.25 * Math.sin(ph * 2.2); c.armL.rotation.x = -1.2 + 0.2 * Math.sin(ph * 2.2 + 1); }
        else if (this.act === 'sweep' || this.act === 'mop') { c.armR.rotation.x = -0.8; c.armR.rotation.z = 0.2 * Math.sin(ph * 3.5); c.armL.rotation.x = -0.6; c.held.rotation.z = 0.4 * Math.sin(ph * 3.5); }
        else if (this.act === 'break') { c.armR.rotation.x = -1.5 + (Math.sin(ph * 0.8) > 0.8 ? -0.4 : 0); c.armL.rotation.x = 0; }
        else { c.armR.rotation.x = 0.05 * Math.sin(ph * 1.5); c.armL.rotation.x = 0; }
        if (this.act !== 'sweep' && this.act !== 'mop') { c.armR.rotation.z = 0; c.held.rotation.z = 0; }
      }
      c.g.position.y = this.act === 'counter' ? 0.02 * Math.sin(this.t * 1.7) : 0;
      if (G.townsfolk.shop) { G.townsfolk.shop.x = c.x; G.townsfolk.shop.z = c.z; }
    }
    // the guests browse the shelves, then head for the door when their time is up
    for (const g of this.guests) {
      const f = g.fig; if (!f) continue;
      g.left -= dt;
      if (g.left <= 0) { const d = this.step(f, room.ox, room.oz + D / 2 - 0.4, 1.8, dt); if (d < 0.5) { this.group.remove(f.g); g.fig = null; } continue; }
      const d = this.step(f, g.to.x, g.to.z, 1.2, dt);
      if (d < 0.2) {
        g.wait -= dt; f.armR.rotation.x = -0.9 + 0.2 * Math.sin(this.t * 2 + g.id);
        if (g.wait <= 0) { g.wait = 2 + Math.random() * 3; const side = Math.random() < 0.5 ? -1 : 1; g.to = { x: room.ox + side * (3.5 + Math.random() * 2.2), z: room.oz - 2 + Math.random() * 5 }; f.armR.rotation.x = 0; }
      }
    }
  }
}
