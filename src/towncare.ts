import * as THREE from 'three';
import type { Game } from './game';
import { St } from './combat';
import { Role } from './humans';
import { bi } from './i18n';
import { rand01 } from './rng';

/** The shops a chapter is about: finishing it lights their front for good. */
const CHAPTER_SHOPS: Record<string, string> = {
  'Smash and Grab': 'donut', 'Smash for Good': 'motel', 'Arcade Rumors': 'arcade', 'The Harbor Stash': 'gun',
};

/** What a passer-by says near a shop you stood by. */
const THANKS: Record<string, [string, string][]> = {
  donut: [["You saved Donna's donuts!", '도나네 도넛 지켜줘서 고마워요!'], ['Donna talks about you all day.', '도나가 종일 당신 얘기만 해요.']],
  other: [['Thanks for looking after the shop!', '가게 챙겨줘서 고마워요!'], ['That light is on because of you.', '저 불이 켜진 건 당신 덕분이에요.'], ['You are the one who helped, right?', '도와주신 분 맞죠?']],
};

/** A spot on a shop front: where the door is, which way the street lies (n) and which way the wall runs (t). */
interface Front { x: number; z: number; nx: number; nz: number; tx: number; tz: number; back: number }

/**
 * What the town remembers: Donna's shop front lies wrecked while the story is on it and is put right afterwards, a shop you stood by keeps a
 * string of lights over its door, and people who pass it know who you are.
 */
export class TownCare {
  readonly group = new THREE.Group();
  private wreck: THREE.Group | null = null;
  private smoke: THREE.Mesh[] = [];
  private repairT = 0;
  private lights = new Map<string, THREE.Group>();
  private checkT = 0;
  private greetT = 12;
  private t = 0;
  /** Set once the raid has been shown, so the camera does not go back to it. */
  private shown = false;

  constructor(private game: Game) {}

  /** The shops that are lit: the ones their chapter is done for, and any you saved (from a fire). */
  litShops(): string[] {
    const G = this.game, out: string[] = [];
    for (const [chapter, id] of Object.entries(CHAPTER_SHOPS)) if (G.story.finished(chapter)) out.push(id);
    for (const r of G.interiors.rooms) if (G.save.flags?.['lit_' + r.id] && !out.includes(r.id)) out.push(r.id);
    return out;
  }

  get wrecked(): boolean { return !!this.wreck && this.repairT <= 0; }

  private front(id: string): Front | null {
    const G = this.game, r = G.interiors.rooms.find((q) => q.id === id);
    if (!r || r.door.x > 1e5) return null;
    const d = id === 'donut' ? G.interiors.donutFront : null;
    if (d) return { x: r.door.x, z: r.door.z, nx: d.nx, nz: d.nz, tx: d.nz, tz: -d.nx, back: -((d.x - r.door.x) * d.nx + (d.z - r.door.z) * d.nz) };
    // any other shop: the nearest wall around the door says which way the shop is
    const { x, z } = r.door;
    let best: Front = { x, z, nx: Math.cos(r.door.h), nz: -Math.sin(r.door.h), tx: Math.sin(r.door.h), tz: Math.cos(r.door.h), back: 1.5 }, near = 7;
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2, nx = Math.sin(a), nz = Math.cos(a);
      for (let back = 0.6; back < near; back += 0.2) {
        const px = x - nx * back, pz = z - nz * back;
        if (G.world.boxes.some((q) => px > q.minX && px < q.maxX && pz > q.minZ && pz < q.maxZ)) { near = back; best = { x, z, nx, nz, tx: nz, tz: -nx, back }; break; }
      }
    }
    return best;
  }

  private at(f: Front, along: number, out: number, y: number): THREE.Vector3 {
    return new THREE.Vector3(f.x + f.tx * along + f.nx * out, y, f.z + f.tz * along + f.nz * out);
  }

  /** Broken glass, tipped crates, scattered donuts and a fallen board in front of the wall, and smoke over them. */
  private build(f: Front): THREE.Group {
    const g = new THREE.Group(), wall = -f.back + 0.5;
    const mat = (color: number, extra: THREE.MeshLambertMaterialParameters = {}): THREE.MeshLambertMaterial => new THREE.MeshLambertMaterial({ color, ...extra });
    const put = (m: THREE.Mesh, along: number, out: number, y: number): THREE.Mesh => { m.position.copy(this.at(f, along, out, y)); g.add(m); return m; };
    const glass = mat(0xbfe8ff, { transparent: true, opacity: 0.8, emissive: 0x335566 });
    const shard = new THREE.CircleGeometry(0.22, 3).rotateX(-Math.PI / 2);
    for (let i = 0; i < 40; i++) put(new THREE.Mesh(shard, glass), (rand01() - 0.5) * 8, wall + rand01() * (f.back + 0.8), 0.06 + rand01() * 0.03).rotation.y = rand01() * 6;
    const crate = new THREE.BoxGeometry(0.8, 0.6, 0.8), wood = mat(0x9a6b3f);
    for (const [a, o] of [[-3.1, 0.2], [-2.4, 0.9], [3.0, 0.4]]) put(new THREE.Mesh(crate, wood), a, wall + o, 0.35).rotation.set(rand01() - 0.5, rand01() * 6, rand01() - 0.5);
    const donut = new THREE.TorusGeometry(0.17, 0.09, 6, 10).rotateX(Math.PI / 2), icing = [mat(0xff8fb8), mat(0xd9a05b), mat(0x6b3f2a)];
    for (let i = 0; i < 14; i++) put(new THREE.Mesh(donut, icing[i % 3]), (rand01() - 0.5) * 6, wall + 0.6 + rand01() * (f.back + 0.4), 0.12);
    const board = put(new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.12, 0.8), mat(0xf7c6d9)), 1.7, wall + 0.9, 0.3);
    board.rotation.set(0.25, Math.atan2(f.tx, f.tz) + 1.9, 0.12);
    const puff = new THREE.SphereGeometry(0.5, 8, 6);
    this.smoke = [];
    for (let i = 0; i < 6; i++) {
      const m = put(new THREE.Mesh(puff, new THREE.MeshBasicMaterial({ color: 0x55525c, transparent: true, opacity: 0.35, depthWrite: false })), -2.6, wall + 0.2, 0.6);
      m.userData.phase = i / 6;
      this.smoke.push(m);
    }
    return g;
  }

  private stringLights(f: Front): THREE.Group {
    const g = new THREE.Group(), bulb = new THREE.SphereGeometry(0.15, 6, 5), colors = [0xffd36b, 0xff8fb8, 0x9be8ff, 0xb8ff9a];
    const mats = colors.map((color) => new THREE.MeshBasicMaterial({ color, fog: false }));
    for (let i = 0; i <= 12; i++) {
      const m = new THREE.Mesh(bulb, mats[i % mats.length]);
      m.position.copy(this.at(f, (i - 6) * 0.55, -f.back + 1.4, 3.2 - Math.sin((i / 12) * Math.PI) * 0.35));
      g.add(m);
    }
    return g;
  }

  /** The camera shows what the raiders are doing, once, as you come up the street. */
  private showRaid(f: Front): void {
    this.shown = true;
    const look = this.at(f, 0, -f.back, 1.8);
    this.game.playShot(this.at(f, 6, 10, 4.5), this.at(f, 1.5, 6.5, 2.8), look, 3.2);
    this.game.hud.toast(bi("They are wrecking Donna's shop!", '패거리가 도나의 가게를 부수고 있어요!'), 3000);
  }

  update(dt: number): void {
    const G = this.game;
    this.t += dt;
    this.checkT -= dt;
    if (this.checkT <= 0) {
      this.checkT = 0.5;
      const raid = G.story.raidOn();
      if (raid && !this.wreck) {
        const f = this.front('donut');
        if (f) { this.wreck = this.build(f); this.group.add(this.wreck); this.repairT = 0; }
      } else if (!raid && this.wreck && this.repairT <= 0) {
        this.repairT = 3;
        G.hud.toast(bi("Donna's shop is being put back together.", '도나네 가게를 다시 고치고 있어요.'), 3200);
      }
      for (const id of this.litShops()) if (!this.lights.has(id)) {
        const f = this.front(id);
        if (!f) continue;
        const l = this.stringLights(f); this.lights.set(id, l); this.group.add(l);
      }
    }
    if (this.wreck) {
      for (const m of this.smoke) {
        const p = (this.t * 0.25 + (m.userData.phase as number)) % 1;
        m.position.y = 0.6 + p * 3.2; m.scale.setScalar(0.5 + p); (m.material as THREE.MeshBasicMaterial).opacity = 0.4 * (1 - p);
      }
      if (this.repairT > 0) {
        this.repairT -= dt;
        const k = Math.max(0.01, this.repairT / 3);
        for (const c of this.wreck.children) c.scale.setScalar(k);
        if (this.repairT <= 0) { this.group.remove(this.wreck); this.wreck = null; this.smoke = []; }
      } else if (!this.shown && G.state === 'play' && G.onFoot && !G.inside) {
        const f = this.front('donut');
        const d = f ? Math.hypot(f.x - G.focusX, f.z - G.focusZ) : 1e9;
        if (f && d < 26 && d > 9 && G.story.stepKind() === 'brawl') this.showRaid(f);
      }
    }
    this.greet(dt);
  }

  /** Somebody passing a lit shop knows what you did for it. */
  private greet(dt: number): void {
    const G = this.game;
    this.greetT -= dt;
    if (this.greetT > 0 || G.inside || G.stars > 0 || !G.onFoot || G.state !== 'play') return;
    this.greetT = 3;
    const p = G.humans.player;
    const id = this.litShops().find((q) => { const r = G.interiors.rooms.find((x) => x.id === q); return !!r && Math.hypot(r.door.x - p.x, r.door.z - p.z) < 22; });
    if (!id) return;
    const h = G.humans.list.find((q) => q.active && q.role === Role.Civ && !q.named && !q.ally && !q.gang && !q.thief && !q.fleeing && q.state === St.Walk && q.calling <= 0 && Math.hypot(q.x - p.x, q.z - p.z) < 8);
    if (!h) return;
    const lines = THANKS[id] ?? THANKS.other, line = lines[Math.floor(rand01() * lines.length)];
    G.popups.spawn(h.x, h.y + 2.4, h.z, bi(...line), '#8dff7a');
    this.greetT = 25;
  }
}
