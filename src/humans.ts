import type { Roof } from './world';
import * as THREE from 'three';
import { CharacterRenderer, J, type Look } from './characters';
import { AnimPlayer, CLIPS, sampleClip } from './mocap';
import {
  ATTACKS, DODGE, GRAVITY, JUMP_VY, PUNCH_COMBO, SPRINT_SPEED, SWING_COMBO, St, WALK_SPEED, type Attack, PLAYER_SWING_DMG } from './combat';
import { makeRng } from './geo';
import type { Input } from './input';
import type { GameVehicle } from './vehicles';
import type { Seat } from './vehicleinteriors';
import type { CircleCollider, Lot, World } from './world';
import { net, hillHeight } from './world';
import { isJunction, redLeft } from './lights';

/** A crosswalk on an arm of a junction: its two ends on the pavements, the junction it belongs to and the way the cars run on the road it crosses. */
export interface Crossing { x0: number; z0: number; x1: number; z1: number; b: number; a: number; axisZ: boolean; len: number }

export const Role = { Civ: 0, Cop: 1, Player: 2 } as const;
import { Challenge } from './challenge';
import { rand01 } from './rng';
const N = 85;
/** People sitting in vehicles (see occupants.ts): their own slots after the others, outside `list`, so nothing in the street ever treats them as a pedestrian. */
const N_RIDERS = 16;
/** People of the shops (the clerk and the guests you see inside a shop): slots of their own, with the same models as the street. */
const N_SHOP = 8;
/** How far below the top of a seat cushion a seated person's feet are (metres, for a person of size 1). */
const SIT_DROP = 0.5;
const LOW_PROPS = new Set(['bench', 'trash', 'hydrant', 'newsstand', 'barrier', 'bollard', 'mailbox', 'planter', 'bikerack', 'sign']);
const COP_FIRST = 1, COP_LAST = 10;
/** Gang members: their own pool of slots, so they never mix with the police. */
const GANG_FIRST = 11, GANG_LAST = 16;
/** Named people (see npcs.ts): civilians who stand in one place. */
const NAMED_FIRST = 17, NAMED_LAST = 30;
/** The one bodyguard friend (see buddy.ts). */
const ALLY_SLOT = 31;
/** Paramedics and firefighters who step out of a van (see medics.ts): four slots, so that two crews can work at once. */
const CREW_FIRST = 32, CREW_LAST = 35;
/** People sitting on benches (see sitters.ts). */
const SIT_FIRST = 36, SIT_LAST = 38;
const CIV_FIRST = 39;
const GROUND = 0.1;
/** How people who are not fighting stand about (idleEase = upright, hands relaxed; idleHold = hands held in front). Picked per person. */
/** The same without the ones that need empty hands (the phone, examining something). */
const ARMED_STAND = ['idleEase', 'idleHold', 'idleCalm', 'idleLook', 'idleShift'];
const STAND_STYLES = ['idleEase', 'idleHold', 'idleCalm', 'idleLook', 'idleShift', 'idleEase', 'idleHold', 'idleExamine', 'phoneTalk'];
/** The model the police wear. */
const COP_MODEL = 'police_officer';
const SHIRTS = [0xe85a4f, 0x3b82f6, 0x2fb87a, 0xf2a73b, 0x8a5cd6, 0xf4a7b9, 0x66d1c9, 0xeceff4];
const PANTS = [0x2c3e50, 0x4a4e59, 0x6b4f3a, 0x1f2d3d, 0x7f8c8d, 0x3b5a8c];
const SKINS = [0xf1c27d, 0xe0ac69, 0xc68642, 0x8d5524, 0xffdbac];
const HAIRS = [0x2a1a10, 0x5a3a1a, 0xc9a24a, 0x1a1a1a, 0x8a3a1a];

const AXIS_X = new THREE.Vector3(1, 0, 0);
const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
const TWO_PI = Math.PI * 2;

export class Human {
  active = false;
  /** A dead civilian is replaced by a new passer-by after this many seconds. */
  respawnT = 0;
  /** A witness on the phone to the police: seconds until the call goes through (0 = not calling). */
  calling = 0;
  role: number = Role.Civ;
  x = 0; y = GROUND; z = 0; vy = 0; heading = 0;
  vx = 0; vz = 0; // external velocity (knockback, dodge, lunge)
  mvx = 0; mvz = 0; // locomotion velocity
  grounded = true;
  state: number = St.Idle;
  stateT = 0; stateDur = 0.3;
  hp = 100; maxHp = 100;
  weapon = 0;
  comboStep = 0;
  attack: Attack | null = null;
  atkT = 0; atkPhase = 0; atkU = 0; atkScale = 1;
  buffered = 0; // 0 none, 1 attack, 2 kick
  hitIds = new Int32Array(16); hitCount = 0;
  invuln = 0; dodgeCd = 0; flash = 0; flashed = false;
  phase = 0; speed = 0; fleeing = false;
  /** A bag snatcher on the run (see thieves.ts): sprints away along the pavement. */
  thief = false;
  /** An ally told to hold a spot: stays near (holdX, holdZ) instead of following the player. */
  hold = false; holdX = 0; holdZ = 0;
  /** Props vaulted (a counter for tests and stats). */
  vaults = 0;
  /** Seconds left of a pause in a stroll (looking at the phone, window shopping). */
  pauseT = 0;
  /** Walking to a bus door to get on (see busline.ts): where, and what to do on arrival. */
  /** Running for cover from the rain: walks to (x, z) under a shop awning and waits there while it rains. */
  shelter: { x: number; z: number; t: number } | null = null;
  /** Walking to a shop door to go in and browse (see shopstaff.ts): where, which shop and for how long they stay. */
  shopGo: { x: number; z: number; room: string; stay: number; t: number } | null = null;
  boarding: { v: GameVehicle; done: () => void; t: number } | null = null;
  /** A walk across a street at a crosswalk: which one, from which end, and how far it has got (0 on the way to the curb, 1 waiting for the light, 2 crossing). */
  cross: { c: Crossing; from: 0 | 1; phase: 0 | 1 | 2; t: number } | null = null;
  crossCd = 0; crossT = 0;
  /** Where a stopped stroller is looking (a shot, a blast, a fight) and the person beside them they are talking to. */
  /** Sitting on a bench (the sit-down clip, then the sitting loop) and for how long. */
  seated = false; sitT = 0;
  /** A clip that is played whatever the person does (the people inside the shops: see shopstaff.ts). */
  clip: string | null = null;
  /** Sitting in a vehicle: which one and which seat (the person is moved with it every frame). */
  ride: { v: GameVehicle; seat: Seat } | null = null;
  gawk: { x: number; z: number } | null = null; chatWith: Human | null = null; chatCheck = 0;
  scale = 1;
  look: Look = { shirt: 0xffffff, pants: 0x222222, skin: 0xf1c27d, shoe: 0x222222, hair: 0x222222, cap: false };
  anim = new AnimPlayer();
  /** Normalized phase of the current looping clip. */
  clipU = 0;
  downT = 0; airT = 0; prevState = -1;
  rendered = false;
  prevWeapon = 0; equipT = 0;
  /** Knocked out (nobody dies): can't be hit again, gets up and walks away. */
  ko = false;
  /** An infected person (zombie modes): counts as an enemy like a cop, but is driven by zombies.ts. */
  zombie = false;
  /** Damage of a zombie's swipe. */
  zdmg = 8;
  /** Somebody to be rescued (zombie modes): the player cannot hurt them. */
  survivor = false;
  /** A gang member: fights like a cop but is not police (no heat for hitting them), and only attacks once provoked. */
  gang = false;
  /** A named person of the city: stands at home, goes back there when knocked about. */
  named = false;
  /** Which of the town's named citizens (townsfolk.ts) this pedestrian is right now, or -1 for an ordinary passer-by. */
  citizen = -1;
  /** A lot this citizen is walking to (they cross roads towards it); null when they just stroll. */
  dest: Lot | null = null;
  /** The hired bodyguard: follows the player and fights gang members. */
  ally = false;
  hostile = false;
  /** Hurt by a bullet: keeps the wound (does not heal when getting up). */
  shot = false;
  /** Seconds left with paint in the eyes: a cop (or gang member) who cannot see neither moves in, swings nor shoots. */
  blindT = 0;
  /** Seconds left of moving slowly after being shot (the player). */
  slowT = 0;
  homeX = 0; homeZ = 0;
  /** The roof this human stands on (null at street level) and the highest point of the current fall. */
  roof: Roof | null = null;
  peak = 0;
  /** Riot officer: carries a shield that blocks most hits from the front. */
  riot = false;
  /** Fires at the player from a distance instead of closing in (decided when the cop appears, by wanted level). */
  shooter = false;
  /** Gun handling (player): seconds the weapon stays raised after a shot, where it points, how raised it is now, and shot / reload kicks. */
  /** How far the gun is raised or lowered (radians, + up) to reach the point under the crosshair, and its smoothed value. */
  aimPitch = 0; aimPitchS = 0;
  aimT = 0; aimYaw = 0; aimBlend = 0; recoil = 0; reloadK = 0;
  /** Reload progress 0..1 while the rifle reload clip is driving the arms (-1 = not reloading) and the grenade throw timer. */
  reloadU = -1; throwT = 0; throwDur = 1;
  /** Which knock-out clip a bullet hit picked (empty = the ordinary fall). */
  fallClip = '';
  /** Seconds left of free-running (a driver who just got out of a hijacked car), instead of following a sidewalk loop. */
  freeT = 0;
  lastStepSign = 1;
  // civilian path
  lot!: Lot; s = 0; dir = 1; pathSpeed = 1.6; drunk = false;
  /** Walking together: the follower keeps a step behind the leader, stops when the leader stops, and does not cross streets on its own. */
  buddy: Human | null = null; leads = false;
  // cop ai
  cd = 0; slotAngle = 0; leaving = false; leaveT = 0;
  constructor(readonly slot: number) {}
}

export interface HumanHooks {
  onHit: (att: Human, tgt: Human, atk: Attack, x: number, y: number, z: number, killed: boolean) => void;
  onSmash: (c: CircleCollider, vx: number, vz: number) => void;
  onVehicleHit: (att: Human, v: GameVehicle, ix: number, iz: number, atk: Attack) => void;
  onPlayerHurt: (dmg: number) => void;
  onCopDown: (h: Human) => void;
  onZombieDown?: (h: Human) => void;
  /** A gang member was knocked out. */
  onGangDown?: (h: Human) => void;
  /** A civilian was killed (not just knocked down). */
  onCivDown?: (h: Human, by: Human | null) => void;
  /** A witness finished their call to the police. */
  onWitnessCall?: (h: Human) => void;
  onWitnessStart?: (h: Human) => void;
  onSwing: (att: Human, atk: Attack) => void;
  onPickup: (kind: 'baton' | 'bat') => void;
  onStep: () => void;
  onWhiff: (att: Human) => void;
}

export interface HumanCtx {
  input: Input;
  camYaw: number;
  vehicles: GameVehicle[];
  wantCops: number;
  /** How many of the foot cops should be riot officers. */
  wantRiot: number;
  /** How many of the foot cops stand off and shoot. */
  wantShooters?: number;
  playerActive: boolean;
  playerCarX: number; playerCarZ: number; playerCarSpeed: number;
  policeCars: { x: number; z: number }[];
  time: number;
}

interface Pickup { active: boolean; x: number; z: number; t: number; mesh: THREE.Mesh; kind: 'baton' | 'bat' }

/** All humans: the player, foot cops and civilians, as pooled slots drawn through instanced rig parts. */
export class Humans {
  readonly group = new THREE.Group();
  readonly renderer: CharacterRenderer;
  /** The extra slots of the zombie modes (empty in the others, so they cost nothing there). */
  readonly horde: Human[] = [];
  readonly folk: Human[] = [];
  /** Set by the zombie modes: drives every zombie and survivor. */
  brain: ((h: Human, dt: number) => void) | null = null;
  /** The slots for people riding in vehicles. */
  readonly riders: Human[] = [];
  readonly shopFolk: Human[] = [];
  private rideV = new THREE.Vector3();
  readonly list: Human[] = [];
  readonly player: Human;
  unlockedBaton = false;
  /** The baseball bat: a new story starts without it and finds it in the first fight. */
  batOwned = true;
  /** Which guns the player owns (pistol, SMG, shotgun, rocket, paintball). */
  guns: boolean[] = [true, false, false, false, false, false];
  /** Set by the game while it rains: passers-by put up umbrellas. */
  raining = false;
  copsDefeated = 0;
  /** How many of the walking civilians are out and about (fewer at night and in the rain); the rest are indoors. */
  civLimit = N - CIV_FIRST;
  /** Set by the game clock: walking pace of strollers and the chance per second that one stops. */
  pace = 1;
  pauseRate = 0.04;
  /** Where the day's walkers drift to (set by the clock): to the busy streets in the morning, the plaza and downtown at lunch, back to the quiet districts in the evening and at night. */
  flow: 'none' | 'work' | 'lunch' | 'home' | 'night' = 'none';
  private flowT = 0;
  private anyDrunk = false;
  /** How many walkers the time of day has moved (for the tests). */
  migrations = 0;
  private flowWeight(l: Lot): number {
    const d = l.district as string;
    switch (this.flow) {
      case 'work': return d === 'downtown' ? 3 : d === 'plaza' ? 2.5 : d === 'suburb' ? 0.3 : 1;
      case 'lunch': return d === 'plaza' ? 4 : d === 'downtown' ? 3 : d === 'park' ? 2 : 0.5;
      case 'home': return d === 'suburb' ? 3 : d === 'oldtown' ? 2.5 : d === 'downtown' ? 0.6 : 1;
      case 'night': return d === 'suburb' ? 2.5 : d === 'oldtown' ? 2 : d === 'beach' ? 1.5 : d === 'downtown' ? 0.4 : 0.8;
      default: return 1;
    }
  }
  /** Now and then a walker nobody is looking at moves to a lot the time of day favours (so the crowds shift with the clock without anyone popping into view). */
  private migrate(dt: number): void {
    if (this.flow !== 'night' && this.anyDrunk) { this.anyDrunk = false; for (const q of this.list) q.drunk = false; }   // morning: everybody walks straight again
    this.flowT -= dt;
    if (this.flowT > 0 || this.flow === 'none') return;
    this.flowT = 0.35;
    const p = this.player, c = this.ctx;
    for (let tries = 0; tries < 6; tries++) {
      const h = this.list[CIV_FIRST + Math.floor(this.rng() * (this.list.length - CIV_FIRST))];
      if (!h || !h.active || h.role !== Role.Civ || h.named || h.citizen >= 0 || h.ally || h.gang || h.thief || h.fleeing || h.cross || h.buddy || h.state !== St.Walk || h.pauseT > 0) continue;
      if (Math.hypot(h.x - p.x, h.z - p.z) < 95 || Math.hypot(h.x - c.playerCarX, h.z - c.playerCarZ) < 95) continue;
      let best = h.lot, bw = -1;
      for (let k = 0; k < 6; k++) {
        const l = this.walkLots[Math.floor(this.rng() * this.walkLots.length)];
        const w = this.flowWeight(l) * (0.4 + this.rng());
        if (w > bw) { bw = w; best = l; }
      }
      if (Math.hypot((best.x0 + best.x1) / 2 - p.x, (best.z0 + best.z1) / 2 - p.z) < 95) continue;   // not right in front of the player
      h.drunk = this.flow === 'night' && this.rng() < 0.12; if (h.drunk) this.anyDrunk = true;
      h.lot = best; h.s = this.rng() * this.perim(best).P;
      const [x, z] = this.pointOn(this.perim(best), h.s);
      h.x = x; h.z = z; this.migrations++;
      return;
    }
  }
  /** How fast a thief runs (the story's chase makes it a little slower than your sprint). */
  thiefSpeed = 6.6;
  combatTimer = 0;

  private rng = makeRng(4242);
  private walkLots: Lot[];
  /** Every crosswalk of the city (walkers cross at these, and only when the cars across their way have a red light). */
  readonly crossings: Crossing[];
  private copSpawnT = 0;
  readonly pickups: Pickup[] = [];
  private ctx!: HumanCtx;
  private time = 0;

  constructor(private world: World, private hooks: HumanHooks, hordeSize = 0, folkSize = 0) {
    const extra = hordeSize + folkSize;
    this.renderer = new CharacterRenderer(N + extra + N_RIDERS + N_SHOP);
    this.walkLots = world.lots.filter((l) => l.district !== 'harbor' && l.district !== 'water');
    for (const l of world.lots) {
      if (l.river) continue;
      for (let cx = Math.floor(l.x0 / 32); cx <= Math.floor(l.x1 / 32); cx++) for (let cz = Math.floor(l.z0 / 32); cz <= Math.floor(l.z1 / 32); cz++) {
        const k = cx * 4096 + cz; const a = this.slabGrid.get(k); if (a) a.push(l); else this.slabGrid.set(k, [l]);
      }
    }
    this.crossings = this.buildCrossings();
    this.group.add(this.renderer.group);
    for (let i = 0; i < N; i++) {
      const h = new Human(i);
      h.lot = this.walkLots[0];
      this.list.push(h);
    }
    for (let i = N; i < N + extra; i++) {
      const z = new Human(i); z.lot = this.walkLots[0];
      if (i < N + hordeSize) { z.role = Role.Cop; this.horde.push(z); } else { z.role = Role.Civ; this.folk.push(z); }
      this.list.push(z);
    }
    for (let i = N + extra; i < N + extra + N_RIDERS; i++) { const r = new Human(i); r.lot = this.walkLots[0]; r.role = Role.Civ; this.riders.push(r); }
    for (let i = N + extra + N_RIDERS; i < N + extra + N_RIDERS + N_SHOP; i++) { const r = new Human(i); r.lot = this.walkLots[0]; r.role = Role.Civ; this.shopFolk.push(r); }
    this.player = this.list[0];
    this.player.role = Role.Player;
    this.player.look = { shirt: 0xd93636, pants: 0x2a4a8a, skin: 0xe0ac69, shoe: 0xffffff, hair: 0x2a1a10, cap: false, model: 'player' };
    this.player.weapon = 0;
    this.player.atkScale = 0.75; // punches, kicks and swings play ~30 % slower than the raw GDD frame data
    this.renderer.setLook(0, this.player.look); // bright red hoodie, jeans, white sneakers
    for (let i = CIV_FIRST; i < N; i++) this.initCivilian(this.list[i]);
    this.makePairs();
    const baton = new THREE.CylinderGeometry(0.04, 0.04, 0.7, 6).rotateZ(Math.PI / 2);
    for (let i = 0; i < 4; i++) {
      const mesh = new THREE.Mesh(baton, new THREE.MeshLambertMaterial({ color: 0x16161c, emissive: 0x3344ff, emissiveIntensity: 0.6, flatShading: true }));
      mesh.visible = false;
      this.group.add(mesh);
      this.pickups.push({ active: false, x: 0, z: 0, t: 0, mesh, kind: 'baton' });
    }
  }

  // ------------------------------------------------------------------ setup helpers
  private pick<T>(a: readonly T[]): T { return a[Math.floor(this.rng() * a.length)]; }

  // ------------------------------------------------------------------ crossings: walkers wait at the curb for the red light and cross
  private buildCrossings(): Crossing[] {
    const out: Crossing[] = [];
    const lotNear = (x: number, z: number): boolean => this.walkLots.some((l) => Math.max(l.x0 - x, 0, x - l.x1) ** 2 + Math.max(l.z0 - z, 0, z - l.z1) ** 2 < 49);
    const add = (x0: number, z0: number, x1: number, z1: number, b: number, a: number, axisZ: boolean): void => {
      if (lotNear(x0, z0) && lotNear(x1, z1)) out.push({ x0, z0, x1, z1, b, a, axisZ, len: Math.hypot(x1 - x0, z1 - z0) });
    };
    for (let i = 0; i <= net.nx; i++) for (let j = 0; j <= net.nz; j++) {
      if (!isJunction(i, j)) continue;
      const cx = net.xs[i], cz = net.zs[j];
      const east = i < net.nx && net.segH[j][i], west = i > 0 && net.segH[j][i - 1], south = j < net.nz && net.segV[i][j], north = j > 0 && net.segV[i][j - 1];
      if (net.hwZ[j] >= 5.5) for (const [on, sg] of [[east, 1], [west, -1]] as const) if (on) { const px = cx + sg * (net.hwX[i] + 1.6), h = net.hwZ[j] + 1.3; add(px, cz - h, px, cz + h, i, j, false); }
      if (net.hwX[i] >= 5.5) for (const [on, sg] of [[south, 1], [north, -1]] as const) if (on) { const pz = cz + sg * (net.hwZ[j] + 1.6), h = net.hwX[i] + 1.3; add(cx - h, pz, cx + h, pz, i, j, true); }
    }
    return out;
  }

  /** The walkers' side of a crossing: returns true while the person is busy with it this frame (walking to the curb, waiting, crossing). */
  private stepCross(h: Human, dt: number): boolean {
    h.crossCd -= dt;
    let cr = h.cross;
    if (!cr) {
      h.crossT -= dt;
      if (h.crossT > 0 || h.crossCd > 0 || h.fleeing || h.thief || h.calling > 0) return false;
      h.crossT = 0.5 + this.rng() * 0.4;
      const dest = h.citizen >= 0 ? h.dest : null;
      if (dest && h.lot === dest) h.dest = null;
      if (!dest && ((h.x - this.player.x) ** 2 + (h.z - this.player.z) ** 2 > 110 * 110 || this.rng() > 0.4)) return false;
      for (const c of this.crossings) {
        const d0 = (h.x - c.x0) ** 2 + (h.z - c.z0) ** 2, d1 = (h.x - c.x1) ** 2 + (h.z - c.z1) ** 2;
        if (Math.min(d0, d1) < 9) {
          const from = d0 <= d1 ? 0 : 1;
          if (dest && h.lot !== dest) {   // only cross if the far side gets us closer to where we are going
            const far = this.lotNear(from === 0 ? c.x1 : c.x0, from === 0 ? c.z1 : c.z0), mid = (l: Lot): number => Math.hypot((l.x0 + l.x1) / 2 - (dest.x0 + dest.x1) / 2, (l.z0 + l.z1) / 2 - (dest.z0 + dest.z1) / 2);
            if (!far || mid(far) >= mid(h.lot) - 1) continue;
          }
          cr = h.cross = { c, from, phase: 0, t: 0 }; break;
        }
      }
      if (!cr) return false;
    }
    const c = cr.c, sx = cr.from === 0 ? c.x0 : c.x1, sz = cr.from === 0 ? c.z0 : c.z1, ex = cr.from === 0 ? c.x1 : c.x0, ez = cr.from === 0 ? c.z1 : c.z0;
    if (cr.phase < 2 && (h.fleeing || h.thief || h.calling > 0)) { h.cross = null; h.crossCd = 10; return false; }
    const go = (tx: number, tz: number, v: number): number => {
      const dx = tx - h.x, dz = tz - h.z, d = Math.hypot(dx, dz);
      h.heading += wrap(Math.atan2(dx, dz) - h.heading) * Math.min(1, dt * 8);
      const step = Math.min(d, v * dt);
      if (d > 1e-4) { h.x += (dx / d) * step; h.z += (dz / d) * step; }
      h.speed = v; h.mvx = h.mvz = 0;
      return d - step;
    };
    cr.t += dt;
    if (cr.phase === 0) {                        // to the curb
      if (go(sx, sz, 1.5) < 0.15 || cr.t > 8) { cr.phase = 1; cr.t = 0; }
    } else if (cr.phase === 1) {                 // wait for the red light for the cars on the road ahead
      h.speed = 0; h.mvx = h.mvz = 0;
      h.heading += wrap(Math.atan2(ex - sx, ez - sz) - h.heading) * Math.min(1, dt * 6);
      // even on green nobody steps out in front of a car that is coming fast
      const cx0 = (sx + ex) / 2, cz0 = (sz + ez) / 2, carNear = this.ctx.playerCarSpeed > 5 && (cx0 - this.ctx.playerCarX) ** 2 + (cz0 - this.ctx.playerCarZ) ** 2 < 18 * 18;
      if (!carNear && redLeft(c.b, c.a, c.axisZ) >= (c.len / 2.1) * 0.85) { cr.phase = 2; cr.t = 0; }
      else if (cr.t > 45) { h.cross = null; h.crossCd = 20; return false; }
    } else {                                     // across
      // a car bearing down on the crossing: hurry to the far kerb
      const rush = this.ctx.playerCarSpeed > 6 && (h.x - this.ctx.playerCarX) ** 2 + (h.z - this.ctx.playerCarZ) ** 2 < 14 * 14;
      if (go(ex, ez, h.fleeing || h.thief ? 5.2 : rush ? 4.2 : 2.1) < 0.2) { this.attachNear(h, ex, ez); h.cross = null; h.crossCd = h.citizen >= 0 && h.dest ? 1 : 30; }
    }
    return true;
  }

  /** The lot nearest to a point. */
  lotNear(x: number, z: number): Lot | null {
    let best: Lot | null = null, bd = Infinity;
    for (const l of this.walkLots) { const d = Math.max(l.x0 - x, 0, x - l.x1) ** 2 + Math.max(l.z0 - z, 0, z - l.z1) ** 2; if (d < bd) { bd = d; best = l; } }
    return best;
  }
  /** Put a walker on the pavement loop of the lot nearest to a point (where a crossing has brought them). */
  private attachNear(h: Human, x: number, z: number): void {
    let best: Lot | null = null, bd = Infinity;
    for (const l of this.walkLots) {
      const d = Math.max(l.x0 - x, 0, x - l.x1) ** 2 + Math.max(l.z0 - z, 0, z - l.z1) ** 2;
      if (d < bd) { bd = d; best = l; }
    }
    if (!best) return;
    const p = this.perim(best);
    let bs = 0, bds = Infinity;
    for (let s = 0; s < p.P; s += 0.75) { const [px, pz] = this.pointOn(p, s); const d = (px - x) ** 2 + (pz - z) ** 2; if (d < bds) { bds = d; bs = s; } }
    h.lot = best; h.s = bs;
  }

  /** For the tests: send this person across a crossing from the given end. */
  forceCross(h: Human, c: Crossing, from: 0 | 1): void {
    h.x = from === 0 ? c.x0 : c.x1; h.z = from === 0 ? c.z0 : c.z1;
    h.cross = { c, from, phase: 0, t: 0 }; h.crossCd = 0; h.fleeing = false; h.pauseT = 0;
  }

  private perim(lot: Lot) {
    const inset = 2.3;
    const x0 = lot.x0 + inset, z0 = lot.z0 + inset;
    const w = lot.x1 - lot.x0 - inset * 2, d = lot.z1 - lot.z0 - inset * 2;
    return { w, d, x0, z0, P: 2 * (w + d) };
  }
  private pointOn(p: { w: number; d: number; x0: number; z0: number; P: number }, s: number): [number, number] {
    s = ((s % p.P) + p.P) % p.P;
    if (s < p.w) return [p.x0 + s, p.z0];
    s -= p.w;
    if (s < p.d) return [p.x0 + p.w, p.z0 + s];
    s -= p.d;
    if (s < p.w) return [p.x0 + p.w - s, p.z0 + p.d];
    s -= p.w;
    return [p.x0, p.z0 + p.d - s];
  }

  /** A few couples and parents with a child walk the streets together. */
  private makePairs(): void {
    const free = this.list.slice(CIV_FIRST).filter((q) => q.role === Role.Civ);
    for (let k = 0; k < 12 && free.length >= 2; k++) {
      const a = free.splice(Math.floor(this.rng() * free.length), 1)[0], b = free.splice(Math.floor(this.rng() * free.length), 1)[0];
      a.leads = true; b.buddy = a;
      b.lot = a.lot; b.dir = a.dir; b.s = a.s - a.dir * 1.1; b.pathSpeed = a.pathSpeed;
      if (k >= 8) { b.scale = 0.86; if (b.look) b.look = { ...b.look, model: 'student_girl' }; }   // a parent and a teenager (the models are all grown-ups, so no smaller than this)
    }
  }

  /** The follower of a pair keeps to the leader's path; the link breaks when either has something else to do. */
  private followBuddy(h: Human): void {
    const a = h.buddy;
    if (!a) return;
    if (!a.active || a.role !== Role.Civ || a.named || a.ally || a.gang || a.thief || a.fleeing || a.cross || a.state !== St.Walk || h.named) { h.buddy = null; return; }
    h.lot = a.lot; h.dir = a.dir; h.pathSpeed = a.pathSpeed;
    h.s = a.s - a.dir * 1.1;
    if (a.pauseT > 0 && h.pauseT <= 0) h.pauseT = a.pauseT;
    else if (a.pauseT <= 0 && h.pauseT > 0 && !h.gawk) h.pauseT = 0;
  }

  /** A model for an ordinary pedestrian: the woman, the man in the hoodie, or the man in the grey tee. */
  private civModel(): string {
    const r = this.rng();
    return r < 0.22 ? 'ped_female' : r < 0.42 ? 'ped_male' : r < 0.55 ? 'civic' : r < 0.67 ? 'student_girl' : r < 0.79 ? 'taxi_passenger' : r < 0.9 ? 'dave' : 'ped_male';
  }

  private initCivilian(h: Human): void {
    h.role = Role.Civ;
    h.look = { shirt: this.pick(SHIRTS), pants: this.pick(PANTS), skin: this.pick(SKINS), shoe: 0x2a2a30, hair: this.pick(HAIRS), cap: false, model: this.civModel() };
    h.scale = 0.92 + this.rng() * 0.16;
    this.renderer.setLook(h.slot, h.look);
    this.assign(h, -9999, -9999);
  }

  /** The lots people walk around (not the harbour basin or the water). */
  get walkable(): Lot[] { return this.walkLots; }
  /** Put a walker on a lot's pavement, at least `minD` metres from (ax, az) when there is such a spot. */
  settle(h: Human, lot: Lot, ax: number, az: number, minD: number): void {
    const p = this.perim(lot);
    let s = this.rng() * p.P;
    for (let k = 0; k < 14; k++) { const t = this.rng() * p.P, [x, z] = this.pointOn(p, t); s = t; if (Math.hypot(x - ax, z - az) >= minD) break; }
    h.lot = lot; h.s = s; h.dir = this.rng() < 0.5 ? 1 : -1;
    const [x, z] = this.pointOn(p, s);
    h.x = x; h.z = z; h.y = GROUND; h.vy = 0; h.vx = h.vz = 0; h.grounded = true; h.cross = null; h.state = St.Walk; h.active = true;
  }
  /** Give a pedestrian a particular look (a citizen of the town). */
  dress(h: Human, look: Human['look'], scale: number): void { h.look = look; h.scale = scale; this.renderer.setLook(h.slot, h.look); }

  private assign(h: Human, avoidX: number, avoidZ: number): void {
    h.citizen = -1; h.dest = null;
    for (let tries = 0; tries < 12; tries++) {
      const lot = this.walkLots[Math.floor(this.rng() * this.walkLots.length)];
      const p = this.perim(lot);
      const s = this.rng() * p.P;
      const [x, z] = this.pointOn(p, s);
      if (Math.hypot(x - avoidX, z - avoidZ) < 45 && tries < 11) continue;
      h.lot = lot; h.s = s; h.dir = this.rng() < 0.5 ? 1 : -1;
      break;
    }
    const [x, z] = this.pointOn(this.perim(h.lot), h.s);
    h.x = x; h.z = z; h.y = GROUND; h.vy = 0; h.vx = h.vz = 0; h.grounded = true; h.cross = null;
    h.pathSpeed = 1.3 + this.rng() * 0.8; h.drunk = false; h.buddy = null;
    h.phase = this.rng() * 6.28;
    h.state = St.Walk; h.shot = false; h.hp = h.maxHp = 30; h.active = true; h.fleeing = false;
  }

  /** A walker gets on a bus: gone from the street, back at a random lot a little later. */
  /** Called when a walker steps through a shop door (the shop keeps a guest for a while). */
  onShopEnter: ((h: Human, room: string, stay: number) => void) | null = null;
  board(h: Human, secs = 25): void { h.active = false; this.hide(h); h.buddy = null; if (h.role === Role.Civ) h.respawnT = secs + this.rng() * 15; }

  hide(h: Human): void {
    this.renderer.hide(h.slot);
    h.rendered = false;
  }

  // ------------------------------------------------------------------ player control
  setPlayerActive(active: boolean, x: number, z: number, heading: number): void {
    const p = this.player;
    p.active = active;
    if (!active) { this.hide(p); return; }
    p.roof = null; p.peak = GROUND;
    p.x = x; p.z = z; p.heading = heading; p.y = GROUND + hillHeight(this.world, x, z); p.vy = 0; p.vx = p.vz = p.mvx = p.mvz = 0;
    p.state = St.Idle; p.attack = null; p.grounded = true; p.invuln = 0.4;
    if (p.hp <= 0) p.hp = p.maxHp * 0.5;
  }

  /** Garage training: melee damage and run speed multipliers for the player (health sets maxHp). */
  bodyPower = 1;
  /** The fighting skill's bonus on top of the body training. */
  skillPower = 1;
  /** Armor absorbs damage before health (0..50). */
  armor = 0;
  bodySpeed = 1;
  /** Sprint stamina (0..1): drains while sprinting, refills at rest; `winded` blocks sprinting until it recovers to 30%. */
  stamina = 1;
  winded = false;
  /** Riding a horse (see animals.ts) multiplies the player's speed. */
  rideSpeed = 1;
  setBody(health: number, power: number, speed: number): void {
    this.player.maxHp = 100 + 20 * health;
    this.player.hp = Math.min(this.player.hp, this.player.maxHp);
    this.bodyPower = 1 + 0.15 * power;
    this.bodySpeed = 1 + 0.05 * speed;
  }

  /** A bullet from the police: armor first, then health; a short grace period after each hit. */
  hurtPlayer(dmg: number): void {
    const p = this.player;
    if (p.invuln > 0 || p.state === St.Dead || p.hp <= 0) return;
    let take = dmg;
    if (this.armor > 0) { const a = Math.min(this.armor, take); this.armor -= a; take -= a; }
    p.hp -= take;
    p.flash = 0.14;
    p.invuln = 0.25;
    if (p.hp > 0) {
      // a bullet staggers you and slows you down for a moment
      p.slowT = 0.9;
      if (dmg >= 8 && (p.state === St.Idle || p.state === St.Walk || p.state === St.Run)) { p.attack = null; p.buffered = 0; p.state = St.Hit; p.stateDur = p.stateT = 0.22; }
    }
    if (p.hp <= 0) {
      // shot down: falls the way a bullet would drop anybody and stays down until the game respawns them
      p.attack = null; p.buffered = 0; p.vx = p.vz = p.mvx = p.mvz = 0; p.speed = 0;
      p.fallClip = this.rng() < 0.5 ? 'proDieFront' : 'proDieBack';
      p.state = St.Down; p.stateDur = p.stateT = 99;
    }
    this.hooks.onPlayerHurt(dmg);
  }

  healPlayer(): void { this.player.hp = this.player.maxHp; }

  /** Set by the game: is this weapon in a slot (the others are in storage, see loadout.ts)? */
  carried: (weapon: number) => boolean = () => true;
  /** Set by the game: a number key 1-5 (the slots and food) was pressed. */
  onSlotKey: (n: number) => void = () => { /* no game yet */ };

  ownedFlags(): boolean[] { return [0, 1, 2, 3, 4, 5, 6, 7, 8].map((s) => this.weaponOwned(s)); }

  weaponOwned(slot: number): boolean {
    if (!this.carried(slot)) return false;
    if (slot === 1) return this.batOwned;
    if (slot === 2) return this.unlockedBaton;
    if (slot >= 3) return !!this.guns[slot - 3];
    return true;
  }

  /** A bullet or blast hit: reuses the melee hit pipeline (knock-back, knock-outs, popups) with a synthetic attack. */
  /** Explosions set this so blasts ignore riot shields. */
  ignoreShield = false;
  gunHit(att: Human, t: Human, dmg: number, nx: number, nz: number, heavy: boolean): boolean {
    if (!t.active || t.state === St.Dead || t.survivor) return false;
    // a bullet flinches you; what drops you is how badly you are hurt (under 30% of your health left, or dead), not the calibre of the gun
    void heavy;
    const crit = t.hp - dmg <= t.maxHp * 0.3;
    const a: Attack = { ...ATTACKS.cross, dmg, push: crit ? 7 : 3, up: crit ? 2 : 0, heavy: crit, popup: crit ? 'wham' : 'pow', gun: true };
    const bp = this.bodyPower, sp = this.skillPower;
    this.bodyPower = 1; this.skillPower = 1;
    const r = this.applyHit(att, t, a, nx, nz);
    this.bodyPower = bp; this.skillPower = sp;
    if (r && t.role !== Role.Player) {
      t.shot = true;
      if (t.state === St.Down && t.hp > 0) { t.stateDur = t.stateT = Math.max(t.stateT, t.role === Role.Civ ? 6 : 2.8); }   // a wounded person stays down a good while
    }
    return r;
  }

  equip(slot: number): void {
    if (!this.weaponOwned(slot)) return;
    this.player.weapon = slot;
  }

  /** C4 is in hand: the attack button plants or blows it instead of swinging. */
  c4Hold = false;

  inCombat(): boolean { return this.combatContext(); }

  /** Is this person in a fight just now (so that the combat stance is right)? The player in his own fight or aiming, a hostile gang member, the police while you are wanted, or anyone armed near a brawl. */
  fighting(h: Human): boolean {
    if (h.aimT > 0 || h.state === St.Attack || h.state === St.Hit) return true;
    if (h.role === Role.Player) return this.combatContext();
    if (h.hostile || (h.role === Role.Cop && (this.ctx?.wantCops ?? 0) > 0)) return true;
    return this.combatContext() && (h.x - this.player.x) ** 2 + (h.z - this.player.z) ** 2 < 40 * 40;
  }

  private combatContext(): boolean {
    return this.combatTimer > 0 || this.player.state === St.Attack || this.player.state === St.Hit;
  }

  private updatePlayer(h: Human, dt: number): void {
    const inp = this.ctx.input;
    h.invuln = Math.max(0, h.invuln - dt);
    h.dodgeCd = Math.max(0, h.dodgeCd - dt);
    h.flash = Math.max(0, h.flash - dt);
    h.aimT = Math.max(0, h.aimT - dt);
    h.slowT = Math.max(0, h.slowT - dt);
    h.throwT = Math.max(0, h.throwT - dt);
    h.recoil = Math.max(0, h.recoil - dt * 7);
    this.combatTimer = Math.max(0, this.combatTimer - dt);

    // weapons: 1-4 the slots, 5 food or armour; wheel / V cycle through what you carry
    for (let k = 1; k <= 5; k++) if (inp.wasPressed('Digit' + k)) this.onSlotKey(k);
    const cycle = (d: number) => {
      const slots = [0, 1, 2, 3, 4, 5, 6, 7, 8].filter((s) => this.weaponOwned(s));
      this.player.weapon = slots[(slots.indexOf(this.player.weapon) + d + slots.length) % slots.length];
    };
    if (inp.wasPressed('WheelUp')) cycle(1);
    if (inp.wasPressed('WheelDown') || inp.wasPressed('KeyV')) cycle(-1 + (inp.wasPressed('KeyV') ? 2 : 0));

    // with a gun in hand the attack button fires (handled by the gun system) instead of starting a melee combo
    const wantAttack = h.weapon < 3 && !this.c4Hold && (inp.wasPressed('Attack') || inp.wasPressed('KeyJ'));
    const wantKick = inp.wasPressed('Kick') || inp.wasPressed('KeyK') || inp.wasPressed('KeyQ');
    const space = inp.wasPressed('Space');
    const wantJump = inp.wasPressed('KeyC') || (space && !this.combatContext());
    const wantDodge = inp.wasPressed('ControlLeft') || inp.wasPressed('AltLeft') || (space && this.combatContext());

    // camera-relative movement vector
    const yaw = this.ctx.camYaw;
    const fx = Math.sin(yaw), fz = Math.cos(yaw);
    const rxv = -Math.cos(yaw), rzv = Math.sin(yaw);
    let mx = fx * inp.throttle + rxv * inp.steer;
    let mz = fz * inp.throttle + rzv * inp.steer;
    const mag = Math.hypot(mx, mz);
    if (mag > 1) { mx /= mag; mz /= mag; }

    const free = h.state === St.Idle || h.state === St.Walk || h.state === St.Run;
    if (free) {
      if (wantDodge && h.dodgeCd <= 0 && h.grounded) this.startDodge(h, mag > 0.1 ? mx / Math.max(mag, 1e-4) : Math.sin(h.heading), mag > 0.1 ? mz / Math.max(mag, 1e-4) : Math.cos(h.heading), DODGE.dur);
      else if (wantAttack) this.beginCombo(h, true);
      else if (wantKick) { this.assist(h); this.beginAttack(h, ATTACKS.kick); }
      else if (wantJump && h.grounded) { h.vy = JUMP_VY; h.grounded = false; }
    } else if (h.state === St.Attack) {
      const a = h.attack!;
      if (h.atkT >= a.wind + a.act * 0.5) {
        if (wantAttack) h.buffered = 1;
        else if (wantKick) h.buffered = 2;
      }
    }

    // locomotion
    if (free || !h.grounded) {
      let sprint = inp.nitro && h.grounded;
      if (h.role === Role.Player) {
        // stamina: sprinting drains it, resting refills it; at zero you must catch your breath before sprinting again
        const moving = mag > 0.3 && Math.hypot(h.mvx, h.mvz) > 2;
        if (this.winded && this.stamina >= 0.3) this.winded = false;
        if (this.winded) sprint = false;
        if (sprint && moving) {
          this.stamina = Math.max(0, this.stamina - dt * 0.14);
          if (this.stamina <= 0) { this.winded = true; sprint = false; }
        } else this.stamina = Math.min(1, this.stamina + dt * (moving ? 0.1 : 0.22));
      }
      const max = (sprint ? SPRINT_SPEED : WALK_SPEED) * Math.min(1, mag) * (h.role === Role.Player ? this.bodySpeed * this.rideSpeed * (h.slowT > 0 ? 0.6 : 1) : 1);
      const dvx = (mag > 0.05 ? (mx / Math.max(mag, 1e-4)) * max : 0) - h.mvx;
      const dvz = (mag > 0.05 ? (mz / Math.max(mag, 1e-4)) * max : 0) - h.mvz;
      const dl = Math.hypot(dvx, dvz);
      const step = 35 * dt;
      if (dl <= step) { h.mvx += dvx; h.mvz += dvz; } else { h.mvx += (dvx / dl) * step; h.mvz += (dvz / dl) * step; }
      // In a fight (a cop within 12 m) the character stays facing the enemy and strafes / backpedals with the
      // stick; otherwise it turns toward the direction of travel (camera-relative run).
      const foe = h.role === Role.Player ? this.nearestFoe(h, 12) : this.nearestCop(h, 12);
      if (h.weapon >= 3 && h.aimT > 0) {
        // a raised gun points where it is aimed, so the body strafes and backpedals instead of turning to run
        const d = wrap(h.aimYaw - h.heading);
        h.heading += Math.max(-16 * dt, Math.min(16 * dt, d));
      } else if (foe && (this.combatTimer > 0 || Math.hypot(foe.x - h.x, foe.z - h.z) < 9)) {
        const d = wrap(Math.atan2(foe.x - h.x, foe.z - h.z) - h.heading);
        h.heading += Math.max(-11 * dt, Math.min(11 * dt, d));
      } else if (mag > 0.1) {
        const want = Math.atan2(mx, mz);
        const d = wrap(want - h.heading);
        h.heading += Math.max(-14 * dt, Math.min(14 * dt, d));
      }
    } else {
      h.mvx *= Math.exp(-10 * dt); h.mvz *= Math.exp(-10 * dt);
    }
    h.speed = Math.hypot(h.mvx, h.mvz);
    const stillFree = h.state === St.Idle || h.state === St.Walk || h.state === St.Run;
    if (free && stillFree) h.state = h.speed > 6.2 ? St.Run : h.speed > 0.4 ? St.Walk : St.Idle;
  }

  /** Whoever is fighting you: a cop, a gang member who is after you, a person who has turned on you. */
  private nearestFoe(h: Human, range: number): Human | null {
    let best: Human | null = null, bd = range;
    for (const c of this.list) {
      if (!c.active || c === h || c.leaving || c.ko || c.ally || c.state === St.Down || c.state === St.Dead || c.state === St.GetUp) continue;
      if (!((c.role === Role.Cop && !c.gang) || (c.hostile && (c.gang || c.role === Role.Civ)))) continue;
      const d = Math.hypot(c.x - h.x, c.z - h.z);
      if (d < bd) { bd = d; best = c; }
    }
    return best;
  }

  private nearestCop(h: Human, range: number): Human | null {
    let best: Human | null = null, bd = range;
    for (let i = COP_FIRST; i <= COP_LAST; i++) {
      const c = this.list[i];
      if (!c.active || c.leaving || c.state === St.Down || c.state === St.Dead) continue;
      const d = Math.hypot(c.x - h.x, c.z - h.z);
      if (d < bd) { bd = d; best = c; }
    }
    return best;
  }

  /** Start (or continue) the unarmed / weapon combo. */
  private beginCombo(h: Human, fresh: boolean): void {
    if (fresh) h.comboStep = 0;
    const seq = h.weapon > 0 ? SWING_COMBO : PUNCH_COMBO;
    this.assist(h);
    this.beginAttack(h, ATTACKS[seq[h.comboStep % seq.length]]);
  }

  /** Aim assist: snap toward the nearest hostile in front. */
  private assist(h: Human): void {
    let best: Human | null = null, bd = 4.2;
    for (const t of this.list) {
      if (!t.active || t === h || t.state === St.Dead || t.state === St.Down) continue;
      if (h.role === Role.Cop && t.role !== Role.Player) continue;
      if (h.ally && !t.gang) continue;                 // the bodyguard only fights gang members
      if (h.role === Role.Player && t.ally) continue;   // and you never hit your friend
      const raw = Math.hypot(t.x - h.x, t.z - h.z);
      const d = h.role === Role.Player && ((t.role === Role.Cop && !t.gang) || t.hostile) ? raw * 0.7 : raw;   // somebody who is after you counts as closer
      if (d > bd || raw > 4.2) continue;
      const ang = Math.abs(wrap(Math.atan2(t.x - h.x, t.z - h.z) - h.heading));
      if (ang > 1.7) continue;
      bd = d; best = t;
    }
    if (best) h.heading = Math.atan2(best.x - h.x, best.z - h.z);
  }

  beginAttack(h: Human, atk: Attack): void {
    h.state = St.Attack;
    h.attack = atk;
    h.atkT = 0; h.atkPhase = 0; h.atkU = 0; h.buffered = 0; h.hitCount = 0;
    h.mvx *= 0.3; h.mvz *= 0.3;
    if (h.role === Role.Player) this.combatTimer = 2.5;
  }

  private startDodge(h: Human, dx: number, dz: number, dur: number): void {
    h.state = St.Dodge;
    h.stateDur = h.stateT = dur;
    h.invuln = DODGE.iframes;
    h.dodgeCd = DODGE.cooldown + dur;
    h.heading = Math.atan2(dx, dz);
    h.vx = dx * DODGE.speed; h.vz = dz * DODGE.speed;
    h.mvx = h.mvz = 0;
  }

  // ------------------------------------------------------------------ attack resolution
  private updateAttack(h: Human, dt: number): void {
    const a = h.attack!;
    const prev = h.atkPhase;
    h.atkT += dt * h.atkScale;
    const total = a.wind + a.act + a.rec;
    if (h.atkT < a.wind) { h.atkPhase = 0; h.atkU = h.atkT / a.wind; }
    else if (h.atkT < a.wind + a.act) { h.atkPhase = 1; h.atkU = (h.atkT - a.wind) / a.act; }
    else { h.atkPhase = 2; h.atkU = Math.min(1, (h.atkT - a.wind - a.act) / a.rec); }

    if (h.atkPhase === 0 && h.role === Role.Player) this.assist(h);
    if (h.atkPhase === 1) {
      if (prev !== 1) { h.hitCount = 0; this.hooks.onSwing(h, a); }
      const fx = Math.sin(h.heading), fz = Math.cos(h.heading);
      h.vx = fx * a.lunge; h.vz = fz * a.lunge;
      this.strike(h, a);
    }
    if (h.atkT >= total) {
      h.attack = null;
      if (h.role === Role.Player && h.buffered) {
        const kick = h.buffered === 2;
        h.buffered = 0;
        if (kick) { this.assist(h); this.beginAttack(h, ATTACKS.kick); return; }
        const seqLen = (h.weapon > 0 ? SWING_COMBO : PUNCH_COMBO).length;
        h.comboStep = (h.comboStep + 1) % seqLen;
        this.beginCombo(h, false);
        return;
      }
      h.state = St.Idle;
      h.comboStep = 0;
      h.cd = h.role === Role.Cop ? 1.1 + this.rng() * 1.1 : h.cd;
    }
  }

  private already(h: Human, id: number): boolean {
    for (let i = 0; i < h.hitCount; i++) if (h.hitIds[i] === id) return true;
    return false;
  }
  private record(h: Human, id: number): void {
    if (h.hitCount < h.hitIds.length) h.hitIds[h.hitCount++] = id;
  }

  private strike(h: Human, a: Attack): void {
    const fx = Math.sin(h.heading), fz = Math.cos(h.heading);
    const cosArc = Math.cos((a.arc * Math.PI) / 360);
    let landed = false;
    for (const t of this.list) {
      if (!t.active || t === h || t.state === St.Dead || t.ko) continue;
      if (h.role === Role.Cop && t.role !== Role.Player) continue;
      if (h.ally && !t.gang) continue;                 // the bodyguard only fights gang members
      if (h.role === Role.Player && t.ally) continue;   // and you never hit your friend
      if (h.role === Role.Civ && !h.ally) continue;
      const dx = t.x - h.x, dz = t.z - h.z;
      const d = Math.hypot(dx, dz);
      if (d > a.reach + 0.4) continue;
      if (d > 0.05 && (dx * fx + dz * fz) / d < cosArc) continue;
      if (this.already(h, 1000 + t.slot)) continue;
      this.record(h, 1000 + t.slot);
      if (this.applyHit(h, t, a, d > 0.05 ? dx / d : fx, d > 0.05 ? dz / d : fz)) landed = true;
    }
    if (h.role === Role.Player) {
      if (a.smash) {
        for (const c of this.world.circles) {
          if (!c.smash || c.dead) continue;
          const dx = c.x - h.x, dz = c.z - h.z;
          const d = Math.hypot(dx, dz);
          if (d > a.reach + c.r + 0.3) continue;
          if (d > 0.1 && (dx * fx + dz * fz) / d < cosArc) continue;
          this.hooks.onSmash(c, fx * 9, fz * 9);
          landed = true;
        }
      }
      for (const v of this.ctx.vehicles) {
        if (v.ai === 'player') continue;
        const dx = v.x - h.x, dz = v.z - h.z;
        const d = Math.hypot(dx, dz);
        if (d > a.reach + v.ctrl.collisionRadius + 0.6) continue;
        if (d > 0.1 && (dx * fx + dz * fz) / d < cosArc * 0.6) continue;
        if (this.already(h, 2000 + v.id)) continue;
        this.record(h, 2000 + v.id);
        this.hooks.onVehicleHit(h, v, dx / Math.max(d, 0.1), dz / Math.max(d, 0.1), a);
        landed = true;
      }
    }
    void landed;
  }

  applyHit(att: Human, t: Human, a: Attack, nx: number, nz: number): boolean {
    if (t.invuln > 0) { if (t.role === Role.Player) this.hooks.onWhiff(att); return false; }
    // a riot shield soaks most hits that come from the front
    const blocked = t.riot && !this.ignoreShield && Math.sin(t.heading) * -nx + Math.cos(t.heading) * -nz > 0.25;
    // a bare fist or foot on somebody who does not want a fight is only a shove: they stagger and run, they are not beaten down
    const shove = att.role === Role.Player && t.role === Role.Civ && (a.kind === 'punch' || a.kind === 'kick') && !a.gun && !t.gang && !t.thief && !t.hostile && !t.ally;
    const base = att.role === Role.Player && a.kind === 'swing' ? PLAYER_SWING_DMG[att.weapon === 2 ? 'baton' : 'bat'][a.id === 'swing2' ? 1 : 0] : a.dmg;
    const dmg = (att.zombie ? att.zdmg : att.role === Role.Cop ? 8 : base * (att.role === Role.Player ? this.bodyPower * this.skillPower : 1)) * (blocked ? 0.2 : 1) * (shove ? 0.25 : 1);
    let take = dmg;
    if (t.role === Role.Player && this.armor > 0) { const a2 = Math.min(this.armor, take); this.armor -= a2; take -= a2; }
    t.hp -= take;
    if (shove && t.hp < 1) t.hp = 1;
    t.flash = 0.14;
    if (t.gang) { t.hostile = true; this.provokeGang(t.x, t.z, 24); }
    let killed = t.hp <= 0;
    const heavy = !shove && ((a.heavy && !blocked) || killed);
    t.attack = null; t.buffered = 0;
    // somebody who is already on the ground stays there when hit again (a light blow or a bullet must not stand them up)
    if (t.state === St.Down && t.role !== Role.Player) {
      if (killed) { t.state = t.prevState = St.Dead; t.stateDur = t.stateT = t.role === Role.Civ ? 9 : 2.4; } // (no second fall)
      if (t.role === Role.Civ) t.fleeing = true;
      return this.landed(att, t, a, killed);
    }
    // a bullet knocks you out the way it hit: facing the shooter, back turned, or from the side
    const faced = Math.sin(t.heading) * -nx + Math.cos(t.heading) * -nz;
    t.fallClip = '';
    t.heading = Math.atan2(-nx, -nz);
    if (heavy) {   // (a bullet or a heavy blow: the body falls the way it was hit)
      if (faced < -0.35) { t.fallClip = 'proDieBack'; t.heading = Math.atan2(nx, nz); }
      else if (faced < 0.35) { t.fallClip = 'proDieRight'; t.heading = Math.atan2(-nx, -nz) + Math.PI / 2; }
      else t.fallClip = 'proDieFront';
    }
    if (heavy) {
      t.state = killed ? St.Dead : St.Down;
      t.stateDur = t.stateT = killed ? (t.role === Role.Civ ? 9 : 2.4) : 1.4; // a dead civilian lies there for a while
      t.vx = nx * a.push; t.vz = nz * a.push;
      t.vy = Math.max(a.up, 2.6);
      t.grounded = false;
    } else {
      t.state = St.Hit;
      t.stateDur = t.stateT = 0.28;
      t.vx = nx * a.push * 0.8; t.vz = nz * a.push * 0.8;
    }
    if (t.role === Role.Player) { t.invuln = 0.45; this.hooks.onPlayerHurt(dmg); }
    if (t.role === Role.Civ) t.fleeing = true;
    if (att.role === Role.Player && a.kind === 'swing' && !a.gun && !blocked) this.weaponFeel(att.weapon, t, nx, nz, killed);
    return this.landed(att, t, a, killed);
  }

  /** The popups, sounds and consequences of a blow or bullet that connected. */
  private landed(att: Human, t: Human, a: Attack, killed: boolean): boolean {
    const hx = (att.x + t.x) / 2, hz = (att.z + t.z) / 2;
    this.hooks.onHit(att, t, a, hx, t.y + 1.2, hz, killed);
    if (killed && t.zombie) this.hooks.onZombieDown?.(t);
    else if (killed && t.gang) this.hooks.onGangDown?.(t);
    else if (killed && t.role === Role.Cop) { this.copsDefeated++; this.hooks.onCopDown(t); this.dropBaton(t.x, t.z); }
    else if (killed && t.role === Role.Civ && !t.ally) this.hooks.onCivDown?.(t, att);
    return true;
  }

  /** The bat (1) launches whoever it hits; the baton (2) stuns them for much longer than a fist does. */
  private weaponFeel(weapon: number, t: Human, nx: number, nz: number, killed: boolean): void {
    if (weapon === 1) {
      if (t.state === St.Hit) { t.state = St.Down; t.stateDur = t.stateT = 1.4; t.fallClip = ''; }
      const k = Math.max(9, Math.hypot(t.vx, t.vz) * 1.7);
      t.vx = nx * k; t.vz = nz * k; t.vy = Math.max(t.vy, 4.5); t.grounded = false;
    } else if (weapon === 2 && !killed) t.stateDur = t.stateT = t.state === St.Down ? 4 : 1.5;
  }

  /** A vehicle ran over this human. Returns the human hit or null. */
  hitByVehicle(cx: number, cz: number, r: number, vx: number, vz: number): Human | null {
    for (const t of this.list) {
      if (!t.active || t.role === Role.Player || t.survivor || t.state === St.Down || t.state === St.Dead) continue;
      if (Math.abs(t.x - cx) > r + 0.7 || Math.abs(t.z - cz) > r + 0.7) continue;
      if (Math.hypot(t.x - cx, t.z - cz) > r + 0.45) continue;
      t.attack = null;
      const sp = Math.hypot(vx, vz), fast = sp > 9;
      // a slow bump only knocks a person over; real harm needs real speed
      const hurtBy = sp < 6 ? 0 : fast || t.role === Role.Cop ? 40 : 12;
      let killed = (t.role === Role.Cop || t.role === Role.Civ) && (t.hp -= hurtBy) <= 0;
      t.state = killed ? St.Dead : St.Down;
      t.stateDur = t.stateT = killed ? (t.role === Role.Civ ? 9 : 2.4) : 2.0;
      const k = 1.05;
      t.vx = vx * k + (this.rng() - 0.5) * 3;
      t.vz = vz * k + (this.rng() - 0.5) * 3;
      t.vy = 5 + this.rng() * 3;
      t.grounded = false;
      t.flash = 0.14;
      t.fleeing = true;
      if (killed && t.zombie) this.hooks.onZombieDown?.(t);
      else if (killed && t.gang) this.hooks.onGangDown?.(t);
      else if (killed && t.role === Role.Cop) { this.copsDefeated++; this.hooks.onCopDown(t); this.dropBaton(t.x, t.z); }
      else if (killed) this.hooks.onCivDown?.(t, null);
      return t;
    }
    return null;
  }

  private dropBaton(x: number, z: number): void {
    if (this.unlockedBaton) return;
    const p = this.pickups.find((q) => !q.active);
    if (!p) return;
    p.active = true; p.kind = 'baton'; p.x = x; p.z = z; p.t = 0; p.mesh.visible = true;
  }

  /** A baseball bat on the ground (the prize of the story's first fight). Walk over it to take it and wield it. */
  dropBat(x: number, z: number): void {
    const p = this.pickups.find((q) => !q.active);
    if (!p) return;
    p.active = true; p.kind = 'bat'; p.x = x; p.z = z; p.t = 0; p.mesh.visible = true;
  }

  // ------------------------------------------------------------------ cops
  private spawnCop(count: number): void {
    const ctx = this.ctx;
    let slot: Human | null = null;
    for (let i = COP_FIRST; i <= COP_LAST; i++) if (!this.list[i].active) { slot = this.list[i]; break; }
    if (!slot) return;
    const px = this.player.x, pz = this.player.z;
    let x = px, z = pz;
    let ok = false;
    let nearest = 70;
    for (const c of ctx.policeCars) {
      const d = Math.hypot(c.x - px, c.z - pz);
      if (d < nearest) { nearest = d; x = c.x + 2.6; z = c.z; ok = true; }
    }
    for (let i = 0; i < 14 && !ok; i++) {
      const lot = this.walkLots[Math.floor(this.rng() * this.walkLots.length)];
      const p = this.perim(lot);
      const [qx, qz] = this.pointOn(p, this.rng() * p.P);
      const d = Math.hypot(qx - px, qz - pz);
      if (d > 20 && d < 42) { x = qx; z = qz; ok = true; }
    }
    if (!ok) { const a = this.rng() * TWO_PI; x = px + Math.sin(a) * 26; z = pz + Math.cos(a) * 26; }
    const h = slot;
    h.blindT = 0; h.active = true; h.role = Role.Cop; h.ko = false; h.gang = false;
    h.x = x; h.z = z; h.y = GROUND; h.vy = 0; h.vx = h.vz = h.mvx = h.mvz = 0; h.grounded = true;
    h.riot = count < this.ctx.wantRiot;
    h.shooter = !h.riot && count % 2 === 0 && count < (this.ctx.wantShooters ?? 0) * 2; // every other cop, up to the wanted level's share
    h.state = St.Idle; h.shot = false; h.hp = h.maxHp = h.riot ? 110 : 60; h.weapon = 2; h.leaving = false; h.cd = 0.6 + this.rng();
    h.atkScale = 0.55; h.scale = h.riot ? 1.12 : 1.03; h.attack = null; h.invuln = 0;
    h.heading = Math.atan2(px - x, pz - z);
    h.slotAngle = (count * TWO_PI) / Math.max(3, this.ctx.wantCops) + this.rng() * 0.4;
    h.look = { shirt: h.riot ? 0x23262f : 0x1e3a8a, pants: 0x1a1a24, skin: this.pick(SKINS), shoe: 0x111111, hair: 0x222222, cap: true, model: COP_MODEL };
    this.renderer.setLook(h.slot, h.look);
  }

  /**
   * The driver of a hijacked car climbs out on the driver's (left) side. Civilians run away; police officers get out too
   * (and fight you if you stay on foot). Uses a free pooled slot, so no allocation.
   */
  ejectDriver(carX: number, carZ: number, carHeading: number, isCop: boolean, who?: { look: Look; side?: number; back?: number; calm?: boolean }): Human | null {
    const side = who?.side ?? 1, back = who?.back ?? 0;
    const x = carX + Math.cos(carHeading) * 1.9 * side + Math.sin(carHeading) * back;
    const z = carZ - Math.sin(carHeading) * 1.9 * side + Math.cos(carHeading) * back;
    let h: Human | null = null;
    if (isCop) {
      for (let i = COP_FIRST; i <= COP_LAST; i++) if (!this.list[i].active) { h = this.list[i]; break; }
      if (!h) return null;
      h.blindT = 0; h.active = true; h.role = Role.Cop; h.ko = false; h.freeT = 0; h.riot = false; h.shooter = false;
      h.shot = false; h.hp = h.maxHp = 60; h.weapon = 2; h.atkScale = 0.55; h.scale = 1.03; h.cd = 1.2 + this.rng();
      h.slotAngle = this.rng() * TWO_PI;
      h.look = { shirt: 0x1e3a8a, pants: 0x1a1a24, skin: this.pick(SKINS), shoe: 0x111111, hair: 0x222222, cap: true, model: COP_MODEL };
    } else {
      // the civilian farthest from the car takes the driver's place
      let far = -1;
      for (let i = CIV_FIRST; i < N; i++) {
        const c = this.list[i];
        if (c.state === St.Down || c.state === St.Hit || c.freeT > 0) continue;
        const d = Math.hypot(c.x - x, c.z - z);
        if (d > far) { far = d; h = c; }
      }
      if (!h) return null;
      h.freeT = who?.calm ? 4 : 5; h.fleeing = !who?.calm; h.ko = false;
      h.look = who ? { ...who.look } : { shirt: this.pick(SHIRTS), pants: this.pick(PANTS), skin: this.pick(SKINS), shoe: 0x2a2a30, hair: this.pick(HAIRS), cap: false, model: this.civModel() };
    }
    h.x = x; h.z = z; h.y = GROUND; h.vy = 0; h.vx = h.vz = h.mvx = h.mvz = 0; h.grounded = true;
    h.heading = Math.atan2(Math.cos(carHeading) * side, -Math.sin(carHeading) * side); // facing away from the car's side
    h.attack = null; h.invuln = 0; h.leaving = false; h.speed = 0;
    h.state = St.GetUp; h.stateDur = h.stateT = 0.7; // tumbles out of the car, then stands up
    this.renderer.setLook(h.slot, h.look);
    return h;
  }

  /** Bring the bodyguard to a spot beside the player. */
  spawnAlly(x: number, z: number, heading: number): Human | null {
    const h = this.list[ALLY_SLOT];
    h.active = true; h.role = Role.Civ; h.ally = true; h.named = false; h.gang = false; h.ko = false; h.leaving = false; h.fleeing = false; h.calling = 0;
    h.x = x; h.z = z; h.y = GROUND; h.vy = 0; h.vx = h.vz = h.mvx = h.mvz = 0; h.grounded = true;
    h.state = St.Idle; h.shot = false; h.hp = h.maxHp = 110; h.weapon = 1; h.cd = 0.5; h.atkScale = 0.6; h.scale = 1.05; h.attack = null; h.invuln = 0;
    h.heading = heading;
    h.look = { shirt: 0x14141f, pants: 0x1a1a24, skin: 0xc68642, shoe: 0x111111, hair: 0x0a0a0a, cap: false, model: 'bonnie' };
    this.renderer.setLook(h.slot, h.look);
    return h;
  }
  removeAlly(h: Human): void { h.active = false; h.ally = false; this.hide(h); }

  /** The bodyguard: stays a few steps behind you, and goes for any gang member close by. */
  private updateAlly(h: Human, dt: number): void {
    h.cd -= dt;
    h.flash = Math.max(0, h.flash - dt);
    const free = h.state === St.Idle || h.state === St.Walk || h.state === St.Run;
    if (!free) return;
    const p = this.player;
    let foe: Human | null = null, fd = 12;
    for (let i = GANG_FIRST; i <= GANG_LAST; i++) {
      const g = this.list[i];
      if (!g.active || !g.gang || g.ko || g.state === St.Down || g.state === St.Dead || g.state === St.GetUp) continue;
      const d = Math.hypot(g.x - h.x, g.z - h.z);
      if (d < fd && (g.hostile || Math.hypot(g.x - p.x, g.z - p.z) < 14)) { fd = d; foe = g; }
    }
    const tx = foe ? foe.x : h.hold ? h.holdX : p.x - Math.sin(p.heading) * 2.6, tz = foe ? foe.z : h.hold ? h.holdZ : p.z - Math.cos(p.heading) * 2.6;
    const dx = tx - h.x, dz = tz - h.z, dist = Math.hypot(dx, dz);
    const stop = foe ? 1.9 : 0.8;
    if (dist > stop) {
      const sp = foe ? 5.6 : Math.min(6.2, 2.2 + dist * 0.9);
      h.mvx = (dx / dist) * sp; h.mvz = (dz / dist) * sp;
      h.speed = sp; h.state = sp > 5 ? St.Run : St.Walk;
      h.heading += wrap(Math.atan2(dx, dz) - h.heading) * Math.min(1, dt * 9);
    } else {
      h.mvx *= Math.exp(-8 * dt); h.mvz *= Math.exp(-8 * dt);
      h.speed = Math.hypot(h.mvx, h.mvz); h.state = h.speed > 0.4 ? St.Walk : St.Idle;
      if (foe && h.cd <= 0 && dist < 2.4) { h.heading = Math.atan2(dx, dz); this.beginAttack(h, ATTACKS.cross); h.cd = 1.0; }
      else if (!foe) h.heading += wrap((h.hold ? Math.atan2(p.x - h.x, p.z - h.z) : p.heading) - h.heading) * Math.min(1, dt * 3);
    }
  }

  /** A person's look made from a number (the same number always gives the same person): the people who ride in vehicles. */
  lookFromSeed(seed: number): Look {
    const r = makeRng(seed * 7919 + 13);
    const pk = <T,>(a: readonly T[]): T => a[Math.floor(r() * a.length)];
    const u = r();
    const model = u < 0.22 ? 'ped_female' : u < 0.42 ? 'ped_male' : u < 0.55 ? 'civic' : u < 0.67 ? 'student_girl' : u < 0.79 ? 'taxi_passenger' : u < 0.9 ? 'dave' : 'ped_male';
    return { shirt: pk(SHIRTS), pants: pk(PANTS), skin: pk(SKINS), shoe: 0x2a2a30, hair: pk(HAIRS), cap: false, model };
  }
  /** Sit a person in a vehicle's seat (null if all the rider slots are taken). They stay in it and move with it until `unseat`. */
  seatRider(v: GameVehicle, seat: Seat, look: Look): Human | null {
    const h = this.riders.find((r) => !r.active);
    if (!h) return null;
    h.active = true; h.ko = false; h.leaving = false; h.hostile = false; h.fleeing = false; h.calling = 0; h.freeT = 0; h.named = false; h.gang = false; h.ally = false;
    h.state = St.Idle; h.shot = false; h.hp = h.maxHp = 40; h.weapon = 0; h.attack = null; h.invuln = 0; h.grounded = true; h.vx = h.vz = h.mvx = h.mvz = 0; h.speed = 0;
    h.seated = true; h.sitT = 99; h.scale = seat.k; h.ride = { v, seat };
    h.look = look;
    this.renderer.setLook(h.slot, h.look);
    this.updateRider(h, 0.016);
    return h;
  }
  /** A person for the inside of a shop (null if all eight are taken): wears the given look, plays the clip you set, stays where you put them. */
  spawnShopPerson(look: Look, scale = 1): Human | null {
    const h = this.shopFolk.find((r) => !r.active);
    if (!h) return null;
    h.active = true; h.ko = false; h.leaving = false; h.hostile = false; h.fleeing = false; h.calling = 0; h.freeT = 0; h.named = false; h.gang = false; h.ally = false;
    h.state = St.Idle; h.shot = false; h.hp = h.maxHp = 40; h.weapon = 0; h.attack = null; h.invuln = 0; h.grounded = true; h.vx = h.vz = h.mvx = h.mvz = 0; h.speed = 0; h.y = GROUND; h.vy = 0;
    h.seated = false; h.ride = null; h.clip = 'idleEase'; h.clipU = rand01(); h.scale = scale; h.heading = 0;
    // a look without a model of its own (a citizen of the town) would be the plain box figure: give it one of the pedestrian models, in the citizen's colours
    h.look = look.model ? look : { ...look, model: this.lookFromSeed(look.shirt ^ (look.pants << 3) ^ look.hair).model, tint: true };
    this.renderer.setLook(h.slot, h.look);
    return h;
  }
  /** Send a shop person home (no trace). */
  dismissShopPerson(h: Human): void { h.active = false; h.clip = null; this.hide(h); }

  /** Take a person out of their seat without a trace (the vehicle is far away). */
  unseat(h: Human): void { h.active = false; h.ride = null; h.seated = false; this.hide(h); }
  /** Where a person in a seat is now: the seat carried by the vehicle's body (so they lean and bounce with it), upright, facing the way it drives. */
  private updateRider(h: Human, dt: number): void {
    const ride = h.ride!;
    const m = ride.v.ctrl.model;
    m.root.updateMatrixWorld(true);
    this.rideV.set(ride.seat.x, ride.seat.y - SIT_DROP * ride.seat.k, ride.seat.z);
    m.body.localToWorld(this.rideV);
    h.x = this.rideV.x; h.y = this.rideV.y; h.z = this.rideV.z;
    h.heading = ride.v.ctrl.heading; h.scale = ride.seat.k;
    h.state = St.Idle; h.seated = true;
    this.animate(h, dt);
  }

  /** Put somebody on a bench: they sit down and stay. Returns null if the three seats are taken. */
  spawnSitter(x: number, z: number, heading: number, model: string): Human | null {
    let h: Human | null = null;
    for (let i = SIT_FIRST; i <= SIT_LAST; i++) if (!this.list[i].active) { h = this.list[i]; break; }
    if (!h) return null;
    h.active = true; h.role = Role.Civ; h.named = true; h.gang = false; h.ally = false; h.ko = false; h.leaving = false; h.hostile = false;
    h.x = x; h.z = z; h.homeX = x; h.homeZ = z; h.y = GROUND; h.vy = 0; h.vx = h.vz = h.mvx = h.mvz = 0; h.grounded = true;
    h.state = St.Idle; h.shot = false; h.hp = h.maxHp = 40; h.weapon = 0; h.scale = 1; h.attack = null; h.invuln = 0; h.fleeing = false; h.calling = 0;
    h.heading = heading; h.seated = true; h.sitT = 0;
    h.look = { shirt: 0xffffff, pants: 0x222222, skin: 0xe0ac69, hair: 0x222222, shoe: 0x111111, cap: false, model };
    this.renderer.setLook(h.slot, h.look);
    return h;
  }
  standUp(h: Human): void { h.seated = false; this.removeGang(h); }
  /** Everybody in the bench slots, sitting or not (one who got up stays standing until they are far away). */
  get sitSlots(): Human[] { return this.list.slice(SIT_FIRST, SIT_LAST + 1).filter((h) => h.active); }
  get sitters(): Human[] { return this.list.slice(SIT_FIRST, SIT_LAST + 1).filter((h) => h.active && h.seated); }

  /** Put an emergency crew member at a spot (paramedic / firefighter model). Returns null if the four crew slots are taken. */
  spawnCrew(x: number, z: number, heading: number, model: string): Human | null {
    let h: Human | null = null;
    for (let i = CREW_FIRST; i <= CREW_LAST; i++) if (!this.list[i].active) { h = this.list[i]; break; }
    if (!h) return null;
    h.active = true; h.role = Role.Civ; h.named = true; h.gang = false; h.ally = false; h.ko = false; h.leaving = false; h.hostile = false;
    h.x = x; h.z = z; h.homeX = x; h.homeZ = z; h.y = GROUND; h.vy = 0; h.vx = h.vz = h.mvx = h.mvz = 0; h.grounded = true;
    h.state = St.Idle; h.shot = false; h.hp = h.maxHp = 200; h.weapon = 0; h.scale = 1; h.attack = null; h.invuln = 0; h.fleeing = false; h.calling = 0;
    h.heading = heading;
    h.look = { shirt: 0xffffff, pants: 0x222222, skin: 0xe0ac69, hair: 0x222222, shoe: 0x111111, cap: false, model };
    this.renderer.setLook(h.slot, h.look);
    return h;
  }

  /** Put a named person at their spot. Returns null if all slots are taken. */
  spawnNamed(x: number, z: number, heading: number, look: { shirt: number; pants: number; skin: number; hair: number; shoe: number; cap: boolean; model?: string }): Human | null {
    let h: Human | null = null;
    for (let i = NAMED_FIRST; i <= NAMED_LAST; i++) if (!this.list[i].active) { h = this.list[i]; break; }
    if (!h) return null;
    h.active = true; h.role = Role.Civ; h.named = true; h.gang = false; h.ko = false; h.leaving = false;
    h.x = x; h.z = z; h.homeX = x; h.homeZ = z; h.y = GROUND; h.vy = 0; h.vx = h.vz = h.mvx = h.mvz = 0; h.grounded = true;
    h.state = St.Idle; h.shot = false; h.hp = h.maxHp = 40; h.weapon = 0; h.scale = 1; h.attack = null; h.invuln = 0; h.fleeing = false; h.calling = 0;
    h.heading = heading;
    h.look = { ...look };
    this.renderer.setLook(h.slot, h.look);
    return h;
  }

  private gangPick = 0;
  /**
   * Put a gang member on their turf. `color` is the gang's colour (their shirt is repainted in it). `model`: a model of their own (the mayor's thugs and
   * guards, whose clothes stay as they are); by default each member wears the next of the five gang models. Returns null if all gang slots are taken.
   */
  spawnGang(x: number, z: number, color: number, armed: boolean, model?: string): Human | null {
    let h: Human | null = null;
    for (let i = GANG_FIRST; i <= GANG_LAST; i++) if (!this.list[i].active) { h = this.list[i]; break; }
    if (!h) return null;
    h.blindT = 0; h.active = true; h.role = Role.Cop; h.gang = true; h.hostile = false; h.ko = false; h.leaving = false; h.riot = false; h.shooter = false;
    h.x = x; h.z = z; h.homeX = x; h.homeZ = z; h.y = GROUND; h.vy = 0; h.vx = h.vz = h.mvx = h.mvz = 0; h.grounded = true;
    h.state = St.Idle; h.shot = false; h.hp = h.maxHp = 70; h.weapon = armed ? 1 : 0; h.cd = 0.8 + this.rng(); h.atkScale = 0.6; h.scale = 0.97; h.attack = null; h.invuln = 0;
    // three kinds of gang member, by slot: a brute (tall, a lot of health, slow heavy swings), a quick one (lighter, fast, short pauses between swings) and the usual
    const kind = h.slot % 7;
    if (kind === 0 || kind === 4) { h.shot = false; h.hp = h.maxHp = 130; h.scale = 1.03; h.atkScale = 0.5; h.cd += 0.5; }
    else if (kind === 2) { h.shot = false; h.hp = h.maxHp = 45; h.scale = 0.93; h.atkScale = 0.8; h.cd = Math.max(0.4, h.cd - 0.4); }
    else if (kind === 5) { h.shot = false; h.hp = h.maxHp = 50; h.shooter = true; }                                        // a gunman: stands off and shoots (see policefire.ts)
    else if (kind === 6) { h.shot = false; h.hp = h.maxHp = 100; h.riot = true; h.scale = 0.99; h.atkScale = 0.5; }       // a shield bearer: the shield soaks the blows from the front
    h.slotAngle = this.rng() * TWO_PI;
    h.heading = this.rng() * TWO_PI;
    h.look = { shirt: color, pants: 0x1a1a24, skin: this.pick(SKINS), shoe: 0x111111, hair: this.pick(HAIRS), cap: false, model: model ?? `gang${this.gangPick++ % 5}`, tint: !model };
    this.renderer.setLook(h.slot, h.look);
    return h;
  }
  /** Take a gang member off the street. */
  removeGang(h: Human): void { h.active = false; h.gang = false; h.hostile = false; h.named = false; this.hide(h); }
  /** A knocked-out gang member lies there for a moment, then goes (used when their block is taken). */
  removeGangLater(h: Human): void { h.ko = true; h.leaving = true; h.leaveT = 3; h.hostile = false; }
  gangMembers(): Human[] { return this.list.slice(GANG_FIRST, GANG_LAST + 1).filter((h) => h.active && h.gang); }
  /** Everybody in a gang within `r` of the point turns on the player (somebody got hit). */
  provokeGang(x: number, z: number, r: number): void {
    for (const h of this.gangMembers()) if ((h.x - x) ** 2 + (h.z - z) ** 2 < r * r) h.hostile = true;
  }

  private manageCops(dt: number): void {
    const want = this.ctx.playerActive ? this.ctx.wantCops : 0;
    let alive = 0;
    for (let i = COP_FIRST; i <= COP_LAST; i++) {
      const c = this.list[i];
      if (c.active && !c.leaving && c.state !== St.Dead) alive++;
    }
    this.copSpawnT -= dt;
    if (alive < want && this.copSpawnT <= 0) { this.spawnCop(alive); this.copSpawnT = 1.0; }
    else if (alive > want) {
      let far: Human | null = null, fd = -1;
      for (let i = COP_FIRST; i <= COP_LAST; i++) {
        const c = this.list[i];
        if (!c.active || c.leaving || c.state === St.Dead) continue;
        const d = Math.hypot(c.x - this.player.x, c.z - this.player.z);
        if (d > fd) { fd = d; far = c; }
      }
      if (far) { far.leaving = true; far.leaveT = 5; }
    }
  }

  private updateCop(h: Human, dt: number): void {
    h.cd -= dt;
    h.flash = Math.max(0, h.flash - dt);
    const p = this.player;
    const free = h.state === St.Idle || h.state === St.Walk || h.state === St.Run;
    if (!free) return;
    const dx = p.x - h.x, dz = p.z - h.z;
    const dist = Math.hypot(dx, dz);
    if (h.gang && !h.leaving) {
      if (!h.hostile) {
        // standing about on the turf, watching whoever comes near
        h.mvx *= Math.exp(-8 * dt); h.mvz *= Math.exp(-8 * dt);
        h.speed = 0; h.state = St.Idle;
        if (dist < 26) h.heading += wrap(Math.atan2(dx, dz) - h.heading) * Math.min(1, dt * 3);
        // pointing a gun at them within twelve metres is a challenge; walking by is not, even with one in your hand
        if (dist < 12 && this.ctx.playerActive && p.weapon >= 3 && p.aimT > 0) { h.hostile = true; this.provokeGang(h.x, h.z, 24); }
        return;
      }
      if (dist > 70 || !this.ctx.playerActive) { h.hostile = false; return; } // lost interest
    }
    if (h.leaving || !this.ctx.playerActive || p.state === St.Dead) {
      h.leaveT -= dt;
      const a = Math.atan2(-dx, -dz);
      h.heading += wrap(a - h.heading) * Math.min(1, dt * 6);
      const away = 3.2;
      h.mvx = Math.sin(h.heading) * away; h.mvz = Math.cos(h.heading) * away;
      h.speed = away; h.state = St.Walk;
      if (h.leaveT <= 0 || dist > 70) { h.active = false; this.hide(h); }
      return;
    }
    h.heading += wrap(Math.atan2(dx, dz) - h.heading) * Math.min(1, dt * 9);
    if (h.shooter && dist > 3.5 && dist < 12) {
      // a shooter keeps its distance and fires (see policefire.ts)
      h.mvx *= Math.exp(-6 * dt); h.mvz *= Math.exp(-6 * dt);
      h.speed = Math.hypot(h.mvx, h.mvz); h.state = h.speed > 0.4 ? St.Walk : St.Idle;
      return;
    }
    const gx = p.x + Math.sin(h.slotAngle) * 1.6, gz = p.z + Math.cos(h.slotAngle) * 1.6;
    if (dist > 2.2) {
      const tx = gx - h.x, tz = gz - h.z;
      const tl = Math.max(0.001, Math.hypot(tx, tz));
      const sp = dist > 4 ? 5.4 : 3.4;
      h.mvx = (tx / tl) * sp; h.mvz = (tz / tl) * sp;
      h.speed = sp; h.state = sp > 6.2 ? St.Run : St.Walk;
      if (sp > 5) h.state = St.Run;
    } else {
      h.mvx *= Math.exp(-8 * dt); h.mvz *= Math.exp(-8 * dt);
      h.speed = Math.hypot(h.mvx, h.mvz); h.state = h.speed > 0.4 ? St.Walk : St.Idle;
      if (h.cd <= 0 && dist < 2.4 && p.invuln <= 0) {
        h.heading = Math.atan2(dx, dz);
        this.beginAttack(h, ATTACKS.swing1);
      }
    }
  }

  // ------------------------------------------------------------------ shared update
  private resolveStatics(h: Human, r: number): void {
    for (const box of this.world.boxes) {
      if (h.roof && box === h.roof.box && h.y >= h.roof.h - 0.35) continue; // on the roof you walk over your own building
      if (h.x < box.minX - r || h.x > box.maxX + r || h.z < box.minZ - r || h.z > box.maxZ + r) continue;
      const nx = Math.max(box.minX, Math.min(h.x, box.maxX));
      const nz = Math.max(box.minZ, Math.min(h.z, box.maxZ));
      const dx = h.x - nx, dz = h.z - nz;
      const d = Math.hypot(dx, dz);
      if (d >= r) continue;
      if (d < 1e-4) {
        const ps = [h.x - box.minX, box.maxX - h.x, h.z - box.minZ, box.maxZ - h.z];
        const mi = ps.indexOf(Math.min(...ps));
        if (mi === 0) h.x = box.minX - r; else if (mi === 1) h.x = box.maxX + r; else if (mi === 2) h.z = box.minZ - r; else h.z = box.maxZ + r;
      } else { h.x += (dx / d) * (r - d); h.z += (dz / d) * (r - d); }
    }
    for (const c of this.world.circles) {
      if (c.dead) continue;
      const dx = h.x - c.x, dz = h.z - c.z;
      const rr = r + c.r;
      if (Math.abs(dx) > rr || Math.abs(dz) > rr) continue;
      const d = Math.hypot(dx, dz);
      if (d < rr && d > 1e-4) {
        // low things (benches, bins, hydrants, stands) can be vaulted: sprint into one, or jump over it
        if (h.role === Role.Player && c.smash && LOW_PROPS.has(c.smash.type)) {
          if (h.y > 0.5) continue;
          if (h.grounded && h.speed > 5.2 && h.state !== St.Dodge) { h.vy = 5.6; h.grounded = false; h.vaults++; continue; }
        }
        h.x += (dx / d) * (rr - d); h.z += (dz / d) * (rr - d);
      }
    }
  }

  private resolveVehicles(h: Human): void {
    for (const v of this.ctx.vehicles) {
      const dxv = h.x - v.x, dzv = h.z - v.z;
      if (Math.abs(dxv) > 6 || Math.abs(dzv) > 6) continue;
      const fxv = Math.sin(v.ctrl.heading), fzv = Math.cos(v.ctrl.heading);
      const rr = v.ctrl.collisionRadius + 0.4;
      for (const off of v.ctrl.collisionOffsets) {
        const dx = h.x - (v.x + fxv * off), dz = h.z - (v.z + fzv * off);
        const d = Math.hypot(dx, dz);
        if (d < rr && d > 1e-4) { h.x += (dx / d) * (rr - d); h.z += (dz / d) * (rr - d); }
      }
    }
  }

  /** Height of the floor under a human: a roof when standing over one, otherwise the street. */
  private groundY(h: Human): number {
    const r = h.roof;
    this.onRoof = false;
    if (r && h.x > r.minX && h.x < r.maxX && h.z > r.minZ && h.z < r.maxZ && h.y >= r.h - 0.35) { this.onRoof = true; return r.h; }
    return GROUND + this.slabLift(h.x, h.z) + (this.world.hills.length ? hillHeight(this.world, h.x, h.z) : 0);
  }
  private onRoof = false;
  /** The lots (sidewalks, plazas, parks) stand 11 cm above the asphalt; a person steps up onto them over the curb (half a metre of slope) instead of standing sunk in them. */
  private slabLift(x: number, z: number): number {
    const lots = this.slabGrid.get(Math.floor(x / 32) * 4096 + Math.floor(z / 32));
    if (!lots) return 0;
    for (const l of lots) {
      if (x < l.x0 || x > l.x1 || z < l.z0 || z > l.z1) continue;
      const depth = Math.min(x - l.x0, l.x1 - x, z - l.z0, l.z1 - z);
      const k = Math.min(1, depth / 0.5);
      return 0.122 * k * k * (3 - 2 * k);
    }
    return 0;
  }
  private slabGrid = new Map<number, Lot[]>();

  private integrate(h: Human, dt: number, collide: boolean): void {
    h.x += (h.mvx + h.vx) * dt;
    h.z += (h.mvz + h.vz) * dt;
    const gy = this.groundY(h);
    if (h.grounded && h.y < gy && gy - h.y < 1.5) h.y = gy;   // walking uphill
    if (h.y > gy + 0.05) h.grounded = false;
    if (!h.grounded || h.y > gy + 0.001) {
      h.peak = Math.max(h.peak, h.y);
      h.vy -= GRAVITY * Challenge.gravityMul * dt;
      h.y += h.vy * dt;
      if (h.y <= gy) {
        h.y = gy; h.vy = 0; h.grounded = true;
        if (!this.onRoof) h.roof = null;
        const fall = h.peak - gy;
        h.peak = gy;
        if (h.role === Role.Player && fall > 5) {
          const dmg = (fall - 5) * 6;
          h.hp = Math.max(10, h.hp - dmg);
          this.hooks.onPlayerHurt(dmg);
        }
      }
    } else h.peak = h.y;
    if (h.state !== St.Dodge && !(h.state === St.Attack && h.atkPhase === 1)) h.vx *= Math.exp(-(h.grounded ? 7 : 1.2) * dt), h.vz *= Math.exp(-(h.grounded ? 7 : 1.2) * dt);
    if (collide) {
      this.resolveStatics(h, 0.4);
      if (h.role === Role.Player) this.resolveVehicles(h);
    }
  }

  private updateTimedStates(h: Human, dt: number): void {
    switch (h.state) {
      case St.Attack: this.updateAttack(h, dt); break;
      case St.Dodge:
        h.stateT -= dt;
        h.vx = Math.sin(h.heading) * DODGE.speed; h.vz = Math.cos(h.heading) * DODGE.speed;
        if (h.stateT <= 0) { h.state = St.Idle; h.vx *= 0.3; h.vz *= 0.3; }
        break;
      case St.Hit:
        h.stateT -= dt;
        if (h.stateT <= 0) h.state = St.Idle;
        break;
      case St.Down:
        if (h.grounded) h.stateT -= dt;
        if (h.stateT <= 0 && h.hp > 0) { h.state = St.GetUp; h.stateDur = h.stateT = 0.5; }
        break;
      case St.GetUp:
        h.stateT -= dt;
        if (h.stateT <= 0) {
          h.state = St.Idle;
          if (h.ko) { h.leaving = true; h.leaveT = 4; } // a knocked-out cop dusts themselves off and walks away
          if (h.role === Role.Civ && h.ally) { h.hp = h.maxHp; h.state = St.Idle; }
          else if (h.role === Role.Civ && h.named) { h.hp = h.maxHp; h.x = h.homeX; h.z = h.homeZ; h.state = St.Idle; h.fleeing = false; }
          else if (h.role === Role.Civ) {
            if (!h.shot) h.hp = h.maxHp;   // a wound stays
            if (h.freeT > 0) { h.state = St.Walk; h.fleeing = true; } // an ejected driver runs off the road
            else this.snapToPath(h);
          }
        }
        break;
      case St.Dead:
        if (h.grounded) h.stateT -= dt;
        if (h.stateT <= 0) { h.active = false; this.hide(h); if (h.role === Role.Civ) h.respawnT = h.named ? 90 : 20 + this.rng() * 15; }
        break;
    }
  }

  /** A civilian who got up goes on from the spot where they fell: join the nearest footpath and run. */
  private snapToPath(h: Human): void {
    let best = Infinity, bl = h.lot, bs = h.s, bd = h.dir;
    for (const lot of this.walkLots) {
      const p = this.perim(lot);
      const [sx, sz] = this.pointOn(p, 0);
      if (Math.hypot(sx - h.x, sz - h.z) > p.P * 0.5 + 6) continue;
      for (let k = 0; k < 64; k++) {
        const s = (p.P * k) / 64;
        const [x, z] = this.pointOn(p, s);
        const d = (x - h.x) ** 2 + (z - h.z) ** 2;
        if (d < best) { best = d; bl = lot; bs = s; }
      }
    }
    h.lot = bl; h.s = bs;
    const [ax, az] = this.pointOn(this.perim(bl), bs + 1);
    const [px, pz] = this.pointOn(this.perim(bl), bs);
    const away = (ax - px) * (h.x - this.player.x) + (az - pz) * (h.z - this.player.z); // run along the path, away from the player
    h.dir = away >= 0 ? 1 : -1; void bd;
    h.state = St.Walk; if (!h.shot) h.hp = h.maxHp; h.vx = h.vz = 0; h.fleeing = true;
  }

  /** Civilians within `r` of a crime run for it; returns up to two of them who shout something. */
  panic(x: number, z: number, r: number): Human[] {
    const shouters: Human[] = [];
    for (const h of this.list) {
      if (!h.active || h.role !== Role.Civ || h.ally || h.state !== St.Walk) continue;
      if ((h.x - x) ** 2 + (h.z - z) ** 2 > r * r) continue;
      h.fleeing = true;
      if (shouters.length < 2 && rand01() < 0.5) shouters.push(h);
    }
    return shouters;
  }

  /** Move walkers who are far from the player onto the given walking loops (up to `n` of them in all stay there; see outskirts.ts). */
  sendToLots(lots: Lot[], n: number, minFromPlayer = 70): number {
    let there = 0;
    for (const h of this.list) if (h.active && h.role === Role.Civ && lots.includes(h.lot)) there++;
    let moved = 0;
    for (const h of this.list) {
      if (there + moved >= n) break;
      if (!h.active || h.role !== Role.Civ || h.named || h.ally || h.buddy || h.leads || h.gang || h.thief || h.state !== St.Walk || h.shelter || h.boarding || h.cross || h.calling > 0 || h.freeT > 0) continue;
      if (lots.includes(h.lot)) continue;
      if ((h.x - this.player.x) ** 2 + (h.z - this.player.z) ** 2 < minFromPlayer * minFromPlayer) continue;
      const lot = lots[Math.floor(this.rng() * lots.length)], p = this.perim(lot), s = this.rng() * p.P;
      const [x, z] = this.pointOn(p, s);
      h.lot = lot; h.s = s; h.dir = this.rng() < 0.5 ? 1 : -1; h.x = x; h.z = z; h.fleeing = false; h.pauseT = 0; h.buddy = null; h.chatWith = null; h.gawk = null;
      moved++;
    }
    return moved;
  }

  /** The walkers moved by `sendToLots` go back to the city's lots. */
  returnFromLots(lots: Lot[]): void {
    for (const h of this.list) if (h.active && h.role === Role.Civ && lots.includes(h.lot) && !h.named) this.assign(h, this.player.x, this.player.z);
  }

  /** Rain: strollers nearby run for the nearest shop awning (a few at a time). Returns how many started. */
  sendToShelter(spots: { x: number; z: number }[], max: number): number {
    let n = 0;
    for (const h of this.list) {
      if (n >= max) break;
      if (!h.active || h.role !== Role.Civ || h.ally || h.named || h.state !== St.Walk || h.fleeing || h.thief || h.calling > 0 || h.freeT > 0 || h.cross || h.shelter || h.boarding || h.buddy || h.leads) continue;
      if ((h.x - this.player.x) ** 2 + (h.z - this.player.z) ** 2 > 60 * 60) continue;
      let best: { x: number; z: number } | null = null, bd = 22 * 22;
      for (const s of spots) { const d2 = (s.x - h.x) ** 2 + (s.z - h.z) ** 2; if (d2 < bd) { bd = d2; best = s; } }
      if (!best) continue;
      h.shelter = { x: best.x + (this.rng() - 0.5) * 3, z: best.z + (this.rng() - 0.5) * 3, t: 0 }; n++;
    }
    return n;
  }

  /** A shot, a blast or a fight: strollers a little way off stop and look toward it for a few seconds (the ones close by run, see `scare`). */
  gather(x: number, z: number, near: number, far: number, secs: number, pick?: (h: Human) => boolean): number {
    let n = 0;
    for (const h of this.list) {
      if (!h.active || h.role !== Role.Civ || h.ally || h.named || h.state !== St.Walk || h.fleeing || h.thief || h.calling > 0 || h.freeT > 0 || h.cross) continue;
      if (pick && !pick(h)) continue;
      const d2 = (h.x - x) ** 2 + (h.z - z) ** 2;
      if (d2 < near * near || d2 > far * far) continue;
      if ((h.x - this.player.x) ** 2 + (h.z - this.player.z) ** 2 > 120 * 120) continue;
      h.pauseT = secs * (0.7 + this.rng() * 0.6); h.gawk = { x, z }; n++;
    }
    return n;
  }

  /** Civilians nearby who saw a crime take out a phone. Returns how many started calling. */
  startWitnesses(x: number, z: number, r: number, max: number): number {
    let n = 0;
    for (const h of this.list) {
      if (n >= max) break;
      if (!h.active || h.role !== Role.Civ || h.ally || h.state !== St.Walk || h.calling > 0 || h.freeT > 0) continue;
      if ((h.x - x) ** 2 + (h.z - z) ** 2 > r * r) continue;
      if ((h.x - this.player.x) ** 2 + (h.z - this.player.z) ** 2 > 120 * 120) continue; // frozen, far-away people never see it
      h.calling = 5; n++;
      this.hooks.onWitnessStart?.(h);
    }
    return n;
  }

  /** Anyone calling who is no longer standing has been silenced. */
  private updateWitness(h: Human, dt: number): boolean {
    if (h.calling <= 0) return false;
    if (h.state !== St.Walk) { h.calling = 0; return false; }
    h.calling -= dt;
    h.speed = 0; h.mvx = h.mvz = 0;
    h.heading += wrap(Math.atan2(this.player.x - h.x, this.player.z - h.z) - h.heading) * Math.min(1, dt * 6);
    if (h.calling <= 0) { h.calling = 0; this.hooks.onWitnessCall?.(h); h.fleeing = true; }
    return true;
  }

  private updateCivilian(h: Human, dt: number): void {
    h.flash = Math.max(0, h.flash - dt);
    if (h.state !== St.Walk) { h.calling = 0; h.cross = null; return; }
    if (this.updateWitness(h, dt)) { h.boarding = null; return; }
    const ctx = this.ctx;
    if (h.boarding) {
      // walking to the bus door, then up the step and in
      const b = h.boarding, v = b.v;
      b.t += dt; h.pauseT = 0; h.gawk = null; h.chatWith = null;
      const fx = Math.sin(v.ctrl.heading), fz = Math.cos(v.ctrl.heading), rx = fz, rz = -fx;
      const side = (v.boardSide || 1);
      const tx = v.x + rx * side * 1.7 + fx * 2.6, tz = v.z + rz * side * 1.7 + fz * 2.6;
      const d = Math.hypot(tx - h.x, tz - h.z);
      if (d < 0.7 || b.t > 14 || h.fleeing || h.freeT > 0) { h.boarding = null; if (d < 0.9) b.done(); return; }
      h.heading = Math.atan2(tx - h.x, tz - h.z);
      h.x += (tx - h.x) / d * 1.9 * dt; h.z += (tz - h.z) / d * 1.9 * dt;
      h.speed = 1.9; h.mvx = h.mvz = 0;
      return;
    }
    if (h.shopGo) {
      const sg = h.shopGo; sg.t += dt; h.pauseT = 0; h.gawk = null; h.chatWith = null;
      const d = Math.hypot(sg.x - h.x, sg.z - h.z);
      if (h.fleeing || h.freeT > 0 || sg.t > 40 || h.calling > 0) { h.shopGo = null; }
      else if (d > 0.9) {
        h.heading = Math.atan2(sg.x - h.x, sg.z - h.z);
        h.x += (sg.x - h.x) / d * 1.9 * dt; h.z += (sg.z - h.z) / d * 1.9 * dt;
        h.speed = 1.9; h.mvx = h.mvz = 0; return;
      } else { h.shopGo = null; this.onShopEnter?.(h, sg.room, sg.stay); this.board(h, sg.stay); return; }
    }
    if (h.shelter) {
      const sh = h.shelter; sh.t += dt; h.pauseT = 0; h.gawk = null; h.chatWith = null;
      const d = Math.hypot(sh.x - h.x, sh.z - h.z);
      if (h.fleeing || h.freeT > 0 || sh.t > 70 || !this.raining) { h.shelter = null; } // (the rain has stopped: no point running on to the awning)
      else if (d > 0.8) {
        h.heading = Math.atan2(sh.x - h.x, sh.z - h.z);
        h.x += (sh.x - h.x) / d * 2.6 * dt; h.z += (sh.z - h.z) / d * 2.6 * dt;
        h.speed = 2.6; h.mvx = h.mvz = 0; return;
      } else { h.speed = 0; h.mvx = h.mvz = 0; if (!this.raining) h.shelter = null; return; }
    }
    if (h.freeT > 0) {
      // free-running: away from the hijacked car, then rejoin the crowd somewhere else
      h.freeT -= dt;
      const a = Math.atan2(h.x - ctx.playerCarX, h.z - ctx.playerCarZ);
      h.heading += wrap(a - h.heading) * Math.min(1, dt * 8);
      h.mvx = Math.sin(h.heading) * 5.2; h.mvz = Math.cos(h.heading) * 5.2;
      h.speed = 5.2; h.fleeing = true;
      if (h.freeT <= 0) { h.freeT = 0; this.assign(h, ctx.playerCarX, ctx.playerCarZ); }
      return;
    }
    const dxp = h.x - this.player.x, dzp = h.z - this.player.z;
    const near = (this.ctx.playerActive && dxp * dxp + dzp * dzp < 90 && this.combatTimer > 0)
      || ((h.x - ctx.playerCarX) ** 2 + (h.z - ctx.playerCarZ) ** 2 < 100 && ctx.playerCarSpeed > 9);
    if (near || h.thief) h.fleeing = true; else if (h.fleeing && this.rng() < dt * 0.15) h.fleeing = false;
    // everyday routine: now and then a stroller stops for a moment (phone, window shopping), unless something scary is going on
    if (h.pauseT > 0 && !h.fleeing && !h.thief) {
      h.pauseT -= dt; h.speed = 0; h.mvx = h.mvz = 0;
      // a stopped stroller looks at what is going on (a shot, a blast), or turns to the person beside them and talks
      let look: { x: number; z: number } | null = h.gawk;
      if (!look) {
        h.chatCheck -= dt;
        if (h.chatCheck <= 0) {
          h.chatCheck = 0.6 + this.rng() * 0.4; h.chatWith = null;
          for (const o of this.list) {
            if (o === h || !o.active || o.role !== Role.Civ || o.ally || o.pauseT <= 0 || o.fleeing || o.state !== St.Walk) continue;
            if ((o.x - h.x) ** 2 + (o.z - h.z) ** 2 < 3.2 * 3.2) { h.chatWith = o; break; }
          }
        }
        if (h.chatWith && h.chatWith.active && h.chatWith.pauseT > 0) look = h.chatWith;
      }
      if (look) h.heading += wrap(Math.atan2(look.x - h.x, look.z - h.z) - h.heading) * Math.min(1, dt * 5);
      if (h.pauseT <= 0) { h.gawk = null; h.chatWith = null; }
      return;
    }
    h.pauseT = 0; h.gawk = null; h.chatWith = null;
    if (h.buddy) this.followBuddy(h);
    if (!h.buddy && !h.leads && this.stepCross(h, dt)) return;
    if (!h.fleeing && !h.thief && !h.buddy && this.rng() < dt * this.pauseRate) h.pauseT = 2 + this.rng() * 5;
    const v = (h.thief ? this.thiefSpeed : h.fleeing ? 5.2 : h.pathSpeed * this.pace) * (h.drunk && !h.fleeing ? 0.55 : 1);
    const p = this.perim(h.lot);
    h.s += h.dir * v * dt;
    const [nx, nz] = this.pointOn(p, h.s);
    h.heading = Math.atan2(nx - h.x, nz - h.z);
    h.x = nx; h.z = nz;
    if (h.drunk && !h.fleeing) {                                // a late walker weaves along the pavement and now and then says so
      const w = Math.sin(this.time * 1.6 + h.phase) * 0.7;
      h.x += Math.cos(h.heading) * w; h.z -= Math.sin(h.heading) * w;
      h.heading += Math.sin(this.time * 2.3 + h.phase) * 0.6;
    }
    h.speed = v;
    h.mvx = h.mvz = 0;
  }

  update(dt: number, ctx: HumanCtx): void {
    this.ctx = ctx;
    this.time += dt;
    const p = this.player;
    this.manageCops(dt);
    this.migrate(dt);
    for (const h of this.list) {
      if (!this.raining) h.shelter = null; // (also for the ones knocked down or gone, who are not stepped below)
      if (!h.active && h.role === Role.Civ && h.respawnT > 0) { h.respawnT -= dt; if (h.respawnT <= 0) { if (h.named) { h.active = true; h.state = St.Idle; h.hp = h.maxHp; h.x = h.homeX; h.z = h.homeZ; h.grounded = true; h.y = GROUND; } else this.assign(h, p.x, p.z); } continue; }
      if (!h.active) continue;
      // far-away civilians are frozen and not drawn
      if (h.role === Role.Civ && Math.abs(h.x - p.x) + Math.abs(h.z - p.z) > 190
        && Math.abs(h.x - ctx.playerCarX) + Math.abs(h.z - ctx.playerCarZ) > 190) {
        if (h.rendered) this.hide(h);
        continue;
      }
      // indoors: a civilian beyond the limit who is just strolling is not drawn or moved
      if (h.role === Role.Civ && h.slot - CIV_FIRST >= this.civLimit && !h.ally && h.state === St.Walk && h.freeT <= 0 && h.calling <= 0) {
        if (h.rendered) this.hide(h);
        continue;
      }
      h.invuln = Math.max(0, h.invuln - dt);
      if (h.role === Role.Player) this.updatePlayer(h, dt);
      else if (h.blindT > 0 && (h.state === St.Idle || h.state === St.Walk || h.state === St.Run)) { h.blindT -= dt; h.state = St.Idle; h.attack = null; h.vx = h.vz = h.mvx = h.mvz = 0; h.speed = 0; h.heading += dt * 3; }
      else if (h.zombie || h.survivor) { h.flash = Math.max(0, h.flash - dt); h.cd -= dt; this.brain?.(h, dt); }
      else if (h.role === Role.Cop) this.updateCop(h, dt);
      else if (h.ally) this.updateAlly(h, dt);
      else this.updateCivilian(h, dt);
      this.updateTimedStates(h, dt);
      if (!h.active) continue;
      const civWalking = h.role === Role.Civ && !h.ally && h.state === St.Walk && h.freeT <= 0;
      if (!civWalking) this.integrate(h, dt, true);
      else if (h.grounded) h.y = GROUND + this.slabLift(h.x, h.z);   // a walker steps up onto the sidewalk too
      this.animate(h, dt);
    }
    for (const r of this.riders) if (r.active && r.ride) this.updateRider(r, dt);
    for (const f of this.shopFolk) if (f.active) this.animate(f, dt);
    // separate overlapping cops
    for (let i = COP_FIRST; i <= COP_LAST; i++) {
      const a = this.list[i];
      if (!a.active) continue;
      for (let j = i + 1; j <= COP_LAST; j++) {
        const b = this.list[j];
        if (!b.active) continue;
        const dx = a.x - b.x, dz = a.z - b.z;
        const d = Math.hypot(dx, dz);
        if (d < 0.75 && d > 1e-4) { const k = (0.75 - d) / 2; a.x += (dx / d) * k; a.z += (dz / d) * k; b.x -= (dx / d) * k; b.z -= (dz / d) * k; }
      }
    }
    this.updatePickups(dt);
    this.renderer.finish();
  }

  private updatePickups(dt: number): void {
    for (const k of this.pickups) {
      if (!k.active) continue;
      k.t += dt;
      k.mesh.position.set(k.x, 0.4 + Math.sin(k.t * 4) * 0.08, k.z);
      k.mesh.rotation.y = k.t * 2.2;
      if (this.ctx.playerActive && Math.hypot(this.player.x - k.x, this.player.z - k.z) < 1.5) {
        k.active = false; k.mesh.visible = false;
        if (k.kind === 'bat') { this.batOwned = true; this.player.weapon = 1; } else this.unlockedBaton = true;
        this.hooks.onPickup(k.kind);
      }
    }
  }

  // ------------------------------------------------------------------ mocap clip selection (model_check clips)
  /** Natural ground speed (m/s) of each locomotion clip, used to scale playback so feet don't slide. */
  private static readonly NATURAL: Record<string, number> = {
    walk: 1.5, walkCalm: 1.4, walkB: 1.3, run: 4.0, runCalm: 3.4, runB: 3.2,
    strafeWalkN: 1.2, strafeWalkP: 1.2, strafeRunN: 3.2, strafeRunP: 3.2,
  };

  /** Mocap clip for each attack. `weapon > 0` uses the sword slashes (the bat / baton swing). */
  private attackClip(_h: Human, a: Attack): string {
    switch (a.id) {
      case 'jab': return 'attack1';
      case 'cross': return 'attack2';
      case 'upper': return 'attack3';
      case 'kick': return 'kick';
      case 'swing1': return 'slash1';
      default: return 'slash3';
    }
  }

  private selName = 'idle';
  private selU = 0;
  private selFade = 0.15;

  private chooseClip(h: Human, dt: number): void {
    const civ = h.role === Role.Civ;
    if (h.clip && CLIPS[h.clip]) { this.selName = h.clip; h.clipU += dt / CLIPS[h.clip].d; this.selU = h.clipU % 1; this.selFade = 0.2; return; }
    if (h.seated && h.state !== St.Idle) h.seated = false;   // knocked off the bench: a person like any other from here
    this.selFade = 0.15;
    // the infected never take up a fighting stance or a guard: they stand loose, walk and run plainly, and claw
    if (h.zombie && (h.state === St.Idle || h.state === St.Walk || h.state === St.Run)) {
      const name = h.speed < 0.25 ? 'idleEase' : h.speed > 3 ? 'runCalm' : 'walkCalm';
      const rate = name === 'idleEase' ? 1 : Math.max(0.35, Math.min(2.4, h.speed / Humans.NATURAL[name]));
      h.clipU += (dt * rate) / CLIPS[name].d;
      this.selName = name; this.selU = (h.clipU + h.slot * 0.137) % 1; this.selFade = 0.25;
      return;
    }
    switch (h.state) {
      case St.Attack: {
        const a = h.attack ?? ATTACKS.jab;
        const name = h.zombie ? (h.slot % 2 ? 'brawlSwipe' : 'brawlPunch') : this.attackClip(h, a);
        const c = CLIPS[name];
        const total = a.wind + a.act + a.rec;
        const center = a.wind + a.act / 2;
        // warp so the clip's strike frame lands in the middle of the GDD active window
        const hitT = a.id === 'kick' ? 0.6 : c.hit; // the kick clip's stored hit marker is early; its leg extends at ~0.6 s
        const t = h.atkT < center ? (h.atkT / center) * hitT : hitT + ((h.atkT - center) / Math.max(0.001, total - center)) * (c.d - hitT);
        this.selName = name; this.selU = t / c.d; this.selFade = 0.05;
        return;
      }
      case St.Dodge: {
        this.selName = 'dive'; this.selU = 1 - h.stateT / h.stateDur; this.selFade = 0.04;
        return;
      }
      case St.Hit:
        // hurt with a gun in hand: the rifle flinch
        this.selName = h.role === Role.Player && h.weapon >= 3 ? 'rifleHit' : h.slot % 2 ? 'impact2' : 'impact'; this.selU = 1 - h.stateT / h.stateDur; this.selFade = 0.03;
        return;
      case St.Down:
      case St.Dead:
        if (h.fallClip) { this.selName = h.fallClip; this.selU = Math.min(1, h.downT / 1.5); this.selFade = 0.05; return; } // a shot: the long fall, sped up
        this.selName = 'die'; this.selU = Math.min(1, h.downT / 0.9); this.selFade = 0.04;
        return;
      case St.GetUp:
        if (h.fallClip) { this.selName = h.fallClip; this.selU = Math.max(0, h.stateT / h.stateDur); this.selFade = 0.04; return; }
        this.selName = 'die'; this.selU = Math.max(0, h.stateT / h.stateDur); this.selFade = 0.04; // rise = the fall played backwards
        return;
    }
    if (h.role === Role.Player && h.weapon >= 3 && this.chooseGunClip(h, dt)) return;
    // airborne (jump): the Sword-and-Shield jump clip, apex at 0.5 s mapped to the physics apex
    if (!h.grounded) {
      this.selName = 'gsJump'; this.selU = Math.min(1, (h.airT * (0.5 / (JUMP_VY / GRAVITY))) / CLIPS.gsJump.d); this.selFade = 0.06;
      return;
    }
    const speed = h.speed;
    if (h.seated && h.state === St.Idle) {
      // on a bench: sit down once, then sit (and, now and then, shift)
      h.sitT += dt;
      const dur = CLIPS.sitDown.d;
      if (h.sitT < dur) { this.selName = 'sitDown'; this.selU = h.sitT / dur; this.selFade = 0.2; }
      else { this.selName = 'sitIdle'; this.selU = ((h.sitT - dur) / CLIPS.sitIdle.d + h.slot * 0.31) % 1; this.selFade = 0.2; }
      return;
    }
    if (h.role === Role.Civ && h.calling > 0 && h.state === St.Walk) {
      // a witness on the phone
      this.selName = 'phoneTalk'; h.clipU += dt / CLIPS.phoneTalk.d; this.selU = h.clipU % 1; this.selFade = 0.25;
      return;
    }
    if (speed < 0.4) {
      // people standing about: each has their own way of standing (by character), the armed too (a bat or a pipe hangs from a relaxed hand); the combat stance
      // only while there is a fight (the player's own fight, or a brawl going on near enough to be part of it); the police stay alert
      const fight = this.fighting(h);
      this.selName = h.role === Role.Player ? (fight ? 'idle' : 'idleEase')
        : h.role === Role.Cop ? (fight ? 'idleAlert' : 'idleEase')
        : fight && h.weapon > 0 ? 'idle' : h.weapon > 0 ? ARMED_STAND[(h.slot * 7 + 3) % ARMED_STAND.length] : STAND_STYLES[(h.slot * 7 + 3) % STAND_STYLES.length];
      h.clipU += dt / CLIPS[this.selName].d;
      this.selU = h.role === Role.Player ? h.clipU : (h.clipU + h.slot * 0.137) % 1;
      return;
    }
    // locomotion direction relative to facing: forward / backward / strafe left or right
    const fwd = h.mvx * Math.sin(h.heading) + h.mvz * Math.cos(h.heading);
    const left = h.mvx * Math.cos(h.heading) - h.mvz * Math.sin(h.heading);
    const run = speed > 3.0 || (civ && h.fleeing);
    let name: string;
    if (civ || (Math.abs(left) < Math.abs(fwd) * 0.9 && fwd >= 0) || h.mvx * h.mvx + h.mvz * h.mvz < 0.01) {
      // unarmed characters (player with fists, civilians) use the relaxed Calm clips; armed ones the combat stance
      const calm = civ || (h.role === Role.Player && h.weapon === 0) || !this.fighting(h);   // (armed ones too, while there is no fight)
      name = calm ? (run ? 'runCalm' : 'walkCalm') : run ? 'run' : 'walk';
    } else if (Math.abs(fwd) >= Math.abs(left) * 0.9 && fwd < 0) name = run ? 'runB' : 'walkB';
    else name = left > 0 ? (run ? 'strafeRunP' : 'strafeWalkP') : (run ? 'strafeRunN' : 'strafeWalkN');
    const nat = Humans.NATURAL[name] ?? 1.5;
    const rate = Math.max(0.5, Math.min(2.4, speed / nat));
    h.clipU += (dt * rate) / CLIPS[name].d;
    this.selName = name; this.selU = h.clipU;
  }

  /** The player with a gun in hand: pistol-grip clips for handguns, the rifle set (eight directions) for long guns. */
  private chooseGunClip(h: Human, dt: number): boolean {
    const pistol = h.weapon === 3 || h.weapon === 7;
    const rocket = h.weapon === 6;
    if (h.throwT > 0) {
      // the grenade throw: the whole clip (pull the pin, wind up, throw), sped up to fit
      this.selName = 'rifleGrenade'; this.selU = 1 - h.throwT / h.throwDur; this.selFade = 0.06;
      return true;
    }
    if (!h.grounded) {
      // the three-part jump: take-off, a held loop in the air, then the landing pose as the fall ends
      const t = h.airT;
      if (t < 0.22) { this.selName = 'proJumpUp'; this.selU = t / 0.22; }
      else { this.selName = 'proJumpLoop'; this.selU = (t - 0.22) * 1.5; }
      this.selFade = 0.06;
      return true;
    }
    const aim = h.aimT > 0;
    if (h.speed < 0.4 && !aim && !this.combatContext()) {
      // not aiming, no fight: the gun hangs from a relaxed hand
      this.selName = 'idleEase'; h.clipU += dt / CLIPS.idleEase.d; this.selU = h.clipU;
      return true;
    }
    if (h.speed < 0.4) {
      this.selName = pistol ? 'pistolIdle' : rocket ? (aim ? 'rifleAimIdle' : 'proIdle') : aim ? 'proIdleAim' : 'proIdle';
      h.clipU += dt / CLIPS[this.selName].d;
      this.selU = h.clipU;
      return true;
    }
    // direction of travel relative to where the body faces
    const fwd = h.mvx * Math.sin(h.heading) + h.mvz * Math.cos(h.heading);
    const left = h.mvx * Math.cos(h.heading) - h.mvz * Math.sin(h.heading);
    const run = h.speed > 3.0;
    let name: string;
    if (pistol) {
      if (Math.abs(left) > Math.abs(fwd) * 1.1) name = left > 0 ? 'pistolStrafeL' : 'pistolStrafeR';
      else if (fwd >= 0) name = run ? 'pistolRun' : 'pistolWalk';
      else name = run ? 'pistolRunB' : 'pistolWalkB';
    } else {
      // eight sectors around the body: F, FL, L, BL, B, BR, R, FR
      const a = Math.atan2(left, fwd); // 0 = straight ahead, + = to the left
      const sector = Math.round(a / (Math.PI / 4));
      const dir = ['F', 'FL', 'L', 'BL', 'B', 'BR', 'R', 'FR'][((sector % 8) + 8) % 8];
      name = (h.speed > 6.0 ? 'proSprint' : 'proRun') + dir;
    }
    const nat = CLIPS[name].speed || Humans.NATURAL[name] || 3;
    const rate = Math.max(0.5, Math.min(2.4, h.speed / nat));
    h.clipU += (dt * rate) / CLIPS[name].d;
    this.selName = name; this.selU = h.clipU; this.selFade = 0.12;
    return true;
  }

  private qa = new THREE.Quaternion();
  private qb = new THREE.Quaternion();
  private aimPose = new Float32Array(15 * 4 + 2);
  private static readonly UPPER = [J.torso, J.head, J.shL, J.elL, J.wrL, J.shR, J.elR, J.wrR];

  /** Layers the raised-gun arms over a moving clip, and adds the shot kick and the reload dip (the packs have neither). */
  private gunPose(h: Human, dt: number): void {
    const out = h.anim.out;
    const pistol = h.weapon === 3 || h.weapon === 7;
    const moving = h.speed >= 0.4 && h.grounded;
    const grenade = h.weapon === 8;
    const target = !pistol && !grenade && h.aimT > 0 && moving ? 1 : 0;
    h.aimBlend += (target - h.aimBlend) * Math.min(1, dt * 14);
    if (h.aimBlend > 0.02) {
      sampleClip(CLIPS[h.weapon === 6 ? 'rifleAimIdle' : 'proIdleAim'], 0, this.aimPose);
      for (const j of Humans.UPPER) {
        this.qa.fromArray(out, j * 4);
        this.qb.fromArray(this.aimPose, j * 4);
        this.qa.slerp(this.qb, h.aimBlend).toArray(out, j * 4);
      }
    }
    if (h.reloadU >= 0 && !pistol && !grenade && h.throwT <= 0) {
      // the rifle reload: its arms (and back and head) over whatever the legs are doing, faded in and out at the ends
      sampleClip(CLIPS.rifleReload, h.reloadU, this.aimPose);
      const w = Math.min(1, h.reloadU * 8, (1 - h.reloadU) * 8);
      for (const j of Humans.UPPER) {
        this.qa.fromArray(out, j * 4);
        this.qb.fromArray(this.aimPose, j * 4);
        this.qa.slerp(this.qb, Math.max(0, w)).toArray(out, j * 4);
      }
    }
    {
      // aiming up or down: the body leans back or forward and the arms follow, so the gun rises or falls with the crosshair
      const aiming = h.role === Role.Player && h.weapon >= 3 && h.weapon !== 8 && h.aimT > 0;
      h.aimPitchS += ((aiming ? h.aimPitch : 0) - h.aimPitchS) * Math.min(1, dt * 12);
      if (Math.abs(h.aimPitchS) > 0.01) {
        const p = h.aimPitchS;
        this.rot(out, J.torso, -0.4 * p); this.rot(out, J.shR, -0.6 * p); this.rot(out, J.shL, -0.6 * p);
      }
    }
    if (h.recoil > 0.01) {
      // the body kicks back and the arms rise a little
      this.rot(out, J.torso, -0.16 * h.recoil);
      this.rot(out, J.shR, -0.28 * h.recoil);
      this.rot(out, J.shL, -0.28 * h.recoil);
    }
    if (h.reloadK > 0.01) {
      // the gun comes down and the head looks at it
      this.rot(out, J.shR, 0.55 * h.reloadK);
      this.rot(out, J.shL, 0.4 * h.reloadK);
      this.rot(out, J.head, 0.25 * h.reloadK);
    }
  }
  private rot(pose: Float32Array, joint: number, angle: number): void {
    this.qa.fromArray(pose, joint * 4);
    this.qb.setFromAxisAngle(AXIS_X, angle);
    this.qa.multiply(this.qb).toArray(pose, joint * 4);
  }

  /**
   * The infected move like the Husk of Nexus: the ordinary unarmed clips (below, in chooseClip) with a creature layer on top. They hunch, their
   * arms hang a little forward, the body rolls with each step and the head snaps now and then. The big ones are stiffer and wider (its Brute).
   */
  private creature(h: Human): void {
    const big = h.scale > 1.2;
    const k = big ? { hunch: 0.14, head: 0.12, armsOut: 0.2, armFwd: 0.1, roll: 0.07, twitch: 0.3, breath: 0.045 } : { hunch: 0.2, head: 0.12, armsOut: 0.05, armFwd: 0.22, roll: 0.1, twitch: 1, breath: 0.03 };
    const t = this.time, seed = h.slot * 1.7, out = h.anim.out;
    const ph = h.clipU * Math.PI * 2, mv = h.state === St.Attack ? 0 : Math.min(1, h.speed / 1.5);
    const u = h.state === St.Attack && h.attack ? Math.sin(Math.min(1, h.atkT / (h.attack.wind + h.attack.act + h.attack.rec)) * Math.PI) : 0;
    const jerk = Math.max(0, Math.sin(t * 0.9 + seed) * Math.sin(t * 2.3 + seed * 2) - 0.55) * 2.2 * k.twitch;
    this.bend(out, J.torso, k.hunch + Math.sin(t * 1.7 + seed) * k.breath + u * 0.25, 0, Math.sin(ph) * k.roll * mv);
    this.bend(out, J.head, k.head - u * 0.1 + jerk * 0.3, Math.sin(t * 0.6 + seed) * 0.25 * k.twitch + jerk * 0.5, Math.sin(ph + 0.8) * -k.roll * mv + jerk * 0.15);
    this.bend(out, J.shL, -k.armFwd, 0, k.armsOut); this.bend(out, J.shR, -k.armFwd, 0, -k.armsOut);
    this.bend(out, J.elL, -0.12 - Math.sin(t * 1.3 + seed) * 0.05, 0, 0); this.bend(out, J.elR, -0.12 - Math.sin(t * 1.3 + seed + 1) * 0.05, 0, 0);
  }
  private eu = new THREE.Euler();
  private bend(pose: Float32Array, joint: number, x: number, y: number, z: number): void {
    this.qa.fromArray(pose, joint * 4);
    this.qa.multiply(this.qb.setFromEuler(this.eu.set(x, y, z))).toArray(pose, joint * 4);
  }

  private animate(h: Human, dt: number): void {
    if (h.state !== h.prevState) { h.prevState = h.state; h.downT = 0; }
    if (h.state === St.Down || h.state === St.Dead) h.downT += dt;
    h.airT = h.grounded ? 0 : h.airT + dt;

    // footsteps from the player's stride
    if (h.role === Role.Player && h.speed > 0.4 && h.grounded && h.state !== St.Attack) {
      const sgn = Math.sin(h.clipU * Math.PI * 2) >= 0 ? 1 : -1;
      if (sgn !== h.lastStepSign) { h.lastStepSign = sgn; this.hooks.onStep(); }
    }

    this.chooseClip(h, dt);
    h.anim.play(this.selName, this.selU, dt, this.selFade);
    if (h.role === Role.Player && h.weapon >= 3) this.gunPose(h, dt);
    if (h.zombie && h.state !== St.Down && h.state !== St.Dead && h.state !== St.GetUp) this.creature(h);

    if (h.flash > 0) { this.renderer.setLook(h.slot, h.look, h.flash); h.flashed = true; }
    else if (h.flashed) { this.renderer.setLook(h.slot, h.look); h.flashed = false; }

    // quick 0.15 s equip pop when the weapon changes
    if (h.weapon !== h.prevWeapon) { h.prevWeapon = h.weapon; h.equipT = 0.15; }
    h.equipT = Math.max(0, h.equipT - dt);
    const pop = 1 + (h.equipT / 0.15) * 0.7;
    this.renderer.draw(h.slot, h.x, h.y, h.z, h.heading, h.scale, 0, h.anim.out, h.look.cap, h.weapon, pop, h.riot && h.role === Role.Cop, this.raining && h.role === Role.Civ && !h.ride && !h.seated && (h.state === St.Walk || h.state === St.Idle) && h.calling <= 0, h.role === Role.Player ? (h.state === St.Attack || h.state === St.Hit || this.combatTimer > 0) : h.state === St.Attack, h.role === Role.Player && h.weapon >= 3 && h.weapon !== 8 && h.aimT > 0 ? h.aimPitchS : NaN);
    h.rendered = true;
  }

  /** Forward vector of the right-hand weapon (for slash trail placement). */
  socket(out: THREE.Vector3): THREE.Vector3 {
    return this.renderer.socketPosition(out);
  }
}
