import { ATTACKS, St, type Attack } from '../combat';
import type { Game } from '../game';
import { Role, type Human } from '../humans';
import { bi } from '../i18n';
import type { GameVehicle } from '../vehicles';
import type { BoxCollider } from '../world';
import { rand01 } from '../rng';
import type * as THREE from 'three';

export type ZType = 'walker' | 'runner' | 'tank' | 'screamer' | 'shield';
interface ZSpec { hp: number; speed: number; dmg: number; scale: number; sight: number; models: string[]; wash: number }
export const ZSPEC: Record<ZType, ZSpec> = {
  walker: { hp: 40, speed: 1.7, dmg: 8, scale: 1, sight: 30, models: ['ped_male', 'ped_female', 'civic', 'student_girl', 'taxi_passenger'], wash: 0x8fc47a },
  runner: { hp: 30, speed: 5.6, dmg: 7, scale: 0.95, sight: 38, models: ['gang0', 'gang2', 'gang3'], wash: 0xb5c46a },
  tank: { hp: 260, speed: 2.1, dmg: 24, scale: 1.4, sight: 34, models: ['gang1', 'gang4'], wash: 0x6f9a6a },
  screamer: { hp: 36, speed: 2.4, dmg: 6, scale: 0.97, sight: 44, models: ['student_girl', 'ped_female'], wash: 0xc98ac4 },
  shield: { hp: 110, speed: 2.0, dmg: 11, scale: 1.1, sight: 32, models: ['police_officer'], wash: 0x8fb4a0 },
};

/** A claw: slower than a fighter's jab, so the arm can be seen coming. */
const CLAW: Attack = { ...ATTACKS.jab, wind: 0.4, act: 0.12, rec: 0.55, lunge: 2.2 };

/** A zombie's own state, next to the Human it drives. */
export interface Zed {
  h: Human; type: ZType; alerted: number;
  /** Wandering heading and the seconds until it changes. */
  way: number; wayT: number;
  /** Getting round a wall: a side step for a moment when the straight line stops getting anywhere. */
  detour: number; detourT: number; lx: number; lz: number; stuckT: number;
  screamed: boolean;
}

export interface Barricade { x: number; z: number; hp: number; box: BoxCollider; mesh: THREE.Mesh }

/** A person to be rescued or protected. */
export interface Survivor { h: Human; name: [string, string]; follow: boolean; alive: boolean }

/** What the zombies of the current mode need to know from it. */
export interface HordeHost {
  readonly game: Game;
  barricades: Barricade[];
  survivors: Survivor[];
  /** Zombies can see further at night. */
  night: boolean;
  breakBarricade(b: Barricade): void;
  hurtSurvivor(s: Survivor, dmg: number): void;
}

const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

/** The infected: spawning, their senses and how they move and bite. The bodies are ordinary people slots (humans.horde). */
export class Horde {
  readonly zeds = new Map<Human, Zed>();
  /** How many can be on the street at once (lower on weaker settings). */
  cap = 32;

  constructor(private host: HordeHost) {}

  /** Those still on their feet or getting up (the knocked-out ones disappear after a moment). */
  alive(): number {
    let n = 0;
    for (const z of this.zeds.values()) if (z.h.active && z.h.state !== St.Dead) n++;
    return n;
  }
  list(): Zed[] { return [...this.zeds.values()].filter((z) => z.h.active && z.h.state !== St.Dead); }

  spawn(type: ZType, x: number, z: number, alerted = false): Zed | null {
    const G = this.host.game, H = G.humans;
    if (this.alive() >= this.cap) return null;
    const h = H.horde.find((q) => !q.active);
    if (!h) return null;
    const s = ZSPEC[type];
    const model = s.models[Math.floor(rand01() * s.models.length)];
    h.active = true; h.role = Role.Cop; h.zombie = true; h.survivor = false; h.gang = false; h.hostile = false; h.ko = false; h.leaving = false;
    h.riot = type === 'shield'; h.shooter = false; h.shot = false; h.blindT = 0; h.ally = false; h.named = false;
    h.x = x; h.z = z; h.y = 0.1; h.vy = 0; h.vx = h.vz = h.mvx = h.mvz = 0; h.grounded = true; h.roof = null;
    h.state = St.Idle; h.stateT = 0; h.hp = h.maxHp = s.hp; h.zdmg = s.dmg; h.weapon = 0; h.attack = null; h.invuln = 0;
    h.cd = 0.8 + rand01(); h.atkScale = type === 'tank' ? 0.7 : 1; h.scale = s.scale * (0.95 + rand01() * 0.1);
    h.heading = rand01() * Math.PI * 2; h.fallClip = '';
    h.look = { shirt: 0x7a8a6a, pants: 0x3a3a34, skin: 0x8fae7a, shoe: 0x22221e, hair: 0x2a2a22, cap: false, model, wash: s.wash };
    H.renderer.setLook(h.slot, h.look);
    const zed: Zed = { h, type, alerted: alerted ? 999 : 0, way: h.heading, wayT: 2, detour: 0, detourT: 0, lx: x, lz: z, stuckT: 0, screamed: false };
    this.zeds.set(h, zed);
    return zed;
  }

  remove(h: Human): void { this.zeds.delete(h); h.active = false; h.zombie = false; this.host.game.humans.hide(h); }
  clear(): void { for (const h of [...this.zeds.keys()]) this.remove(h); }

  /** A loud noise: whoever is within `r` comes to look. */
  noise(x: number, z: number, r: number): void {
    for (const q of this.zeds.values()) if (q.h.active && (q.h.x - x) ** 2 + (q.h.z - z) ** 2 < r * r) q.alerted = Math.max(q.alerted, 14);
  }

  /** Forget the ones that have gone (knocked out and faded away). */
  sweep(): void { for (const [h] of this.zeds) if (!h.active) this.zeds.delete(h); }

  /** One frame of one zombie (called by the people system for every active one that is not knocked about). */
  think(h: Human, dt: number): void {
    const zed = this.zeds.get(h);
    if (!zed) return;
    if (h.state !== St.Idle && h.state !== St.Walk && h.state !== St.Run) return;
    const G = this.host.game;
    if (G.state !== 'play') { h.mvx = h.mvz = 0; h.speed = 0; h.state = St.Idle; return; }
    const s = ZSPEC[zed.type], p = G.humans.player, car = !G.onFoot ? G.driving : null;
    zed.alerted = Math.max(0, zed.alerted - dt);

    // ---- who to go for: the player (or the car), or a survivor when one is closer
    let tx = car ? car.x : p.x, tz = car ? car.z : p.z;
    const pd = Math.hypot(tx - h.x, tz - h.z);
    let surv: Survivor | null = null, td = p.hp > 0 || car ? pd : Infinity;
    for (const q of this.host.survivors) {
      if (!q.alive || !q.h.active) continue;
      const d = Math.hypot(q.h.x - h.x, q.h.z - h.z);
      if (d < td) { td = d; surv = q; tx = q.h.x; tz = q.h.z; }
    }
    const sight = s.sight * (this.host.night ? 1.25 : 1) * (G.locks.lightOn ? 1.35 : 1);
    if (td < sight) zed.alerted = Math.max(zed.alerted, 6);
    const hunting = zed.alerted > 0 && td < Infinity;
    if (hunting && zed.type === 'screamer' && !zed.screamed && td < 22) this.scream(zed);

    if (!hunting) { this.wander(zed, dt); return; }

    // ---- reach: bite whoever or whatever is in the way
    const barrier = this.barrierAhead(h, tx, tz);
    const carR = car && !surv ? car.ctrl.collisionRadius + 0.7 : 0;
    const reach = car && !surv ? carR + 0.5 : 1.5 * h.scale;
    if (barrier || td < reach) {
      h.mvx *= Math.exp(-8 * dt); h.mvz *= Math.exp(-8 * dt);
      h.speed = Math.hypot(h.mvx, h.mvz); h.state = h.speed > 0.4 ? St.Walk : St.Idle;
      const face = barrier ? Math.atan2(barrier.x - h.x, barrier.z - h.z) : Math.atan2(tx - h.x, tz - h.z);
      h.heading += wrap(face - h.heading) * Math.min(1, dt * 8);
      if (h.cd <= 0) this.bite(zed, barrier, surv, car);
      return;
    }

    // ---- walk towards it, sliding round walls
    let want = Math.atan2(tx - h.x, tz - h.z);
    zed.stuckT += dt;
    if (zed.stuckT > 0.7) {
      const moved = Math.hypot(h.x - zed.lx, h.z - zed.lz);
      if (moved < s.speed * 0.25 && zed.detourT <= 0) { zed.detour = (rand01() < 0.5 ? -1 : 1) * (1.2 + rand01() * 0.6); zed.detourT = 0.9 + rand01(); }
      zed.lx = h.x; zed.lz = h.z; zed.stuckT = 0;
    }
    if (zed.detourT > 0) { zed.detourT -= dt; want += zed.detour; }
    const sp = s.speed * (h.shot && h.hp < h.maxHp * 0.5 ? 0.7 : 1) * (zed.type === 'walker' && this.host.night ? 1.3 : 1);
    h.heading += wrap(want - h.heading) * Math.min(1, dt * 7);
    h.mvx = Math.sin(h.heading) * sp; h.mvz = Math.cos(h.heading) * sp;
    h.speed = sp; h.state = sp > 3.2 ? St.Run : St.Walk;
  }

  private wander(zed: Zed, dt: number): void {
    const h = zed.h;
    zed.wayT -= dt;
    if (zed.wayT <= 0) { zed.wayT = 2 + rand01() * 4; zed.way = rand01() * Math.PI * 2; }
    const sp = 0.7;
    h.heading += wrap(zed.way - h.heading) * Math.min(1, dt * 2);
    h.mvx = Math.sin(h.heading) * sp; h.mvz = Math.cos(h.heading) * sp; h.speed = sp; h.state = St.Walk;
  }

  private barrierAhead(h: Human, tx: number, tz: number): Barricade | null {
    const d = Math.hypot(tx - h.x, tz - h.z) || 1, ax = h.x + ((tx - h.x) / d) * 0.9, az = h.z + ((tz - h.z) / d) * 0.9;
    for (const b of this.host.barricades) if (ax > b.box.minX - 0.3 && ax < b.box.maxX + 0.3 && az > b.box.minZ - 0.3 && az < b.box.maxZ + 0.3) return b;
    return null;
  }

  private bite(zed: Zed, barrier: Barricade | null, surv: Survivor | null, car: GameVehicle | null): void {
    const h = zed.h, G = this.host.game;
    G.humans.beginAttack(h, CLAW); // (the swing lands on the player by the ordinary blow rules)
    h.cd = (zed.type === 'tank' ? 2.0 : 1.2) + rand01() * 0.6;
    if (barrier) { barrier.hp -= h.zdmg; G.vfx.emitDebris(barrier.x, 0.9, barrier.z, 0, 0, 0x8a6038, 3); if (barrier.hp <= 0) this.host.breakBarricade(barrier); }
    else if (surv) this.host.hurtSurvivor(surv, h.zdmg);
    else if (car) {
      car.ctrl.damage(h.zdmg * (zed.type === 'tank' ? 0.0022 : 0.001));
      car.ctrl.vx *= 0.94; car.ctrl.vz *= 0.94; // hanging on slows it down
      G.vfx.emitSparks(car.x + (h.x - car.x) * 0.5, 1, car.z + (h.z - car.z) * 0.5, 4);
    }
  }

  /** The screamer: everybody round about comes running, and a few more crawl out. */
  private scream(zed: Zed): void {
    zed.screamed = true;
    const h = zed.h, G = this.host.game;
    G.audio.scream();
    G.popups.spawn(h.x, h.y + 2.8, h.z, bi('SCREEECH!', '끼아아악!'), '#ff6bd6');
    this.noise(h.x, h.z, 60);
    for (let i = 0; i < 2; i++) this.spawn('runner', h.x + (rand01() - 0.5) * 6, h.z + (rand01() - 0.5) * 6, true);
  }
}
