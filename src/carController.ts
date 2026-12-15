import * as THREE from 'three';
import type { ControlState } from './input';
import { tunedStats, nitroEfficiency } from './upgrades';
import { STATS, dimsOf, type VehicleKind, type VehicleModel, type VehicleStats } from './vehicle';
import { hillHeight, type CircleCollider, type World } from './world';

export interface CarEvents {
  onImpact: (strength: number) => void;
  onSmash: (circle: CircleCollider, vx: number, vz: number, speed: number) => void;
  onLand: (distance: number) => void;
}

export interface CarFx {
  skid: (x: number, z: number, h: number) => void;
  dust: (x: number, z: number, vx: number, vz: number, n: number) => void;
}

const NITRO_BOOST = 1.5;
const REVERSE_MAX = 12;
import { Challenge } from './challenge';
const GRAVITY = 24;

/** Snappy arcade driving: decoupled forward/lateral velocity with tunable grip, drift on handbrake, ramps & jumps. */
/** Props that only fall to a fast car (the player's car bounces off them below this). */
const HEAVY_PROPS = new Set<string>(['tree', 'pine', 'palm', 'lamp', 'bench', 'newsstand', 'hydrant']);

export class CarController {
  position = new THREE.Vector3();
  heading = Math.PI;
  vx = 0;
  vz = 0;
  vy = 0;
  forwardSpeed = 0;
  lateralSpeed = 0;
  nitro = 1;
  hp = 1;
  nitroActive = false;
  /** Nitro tuning: multiplies duration and recharge. */
  nitroEff = 1;
  drifting = false;
  airborne = false;
  wrecked = false;
  useRamps = true;
  /** Incremented on each landing; `lastJump` is that jump's horizontal distance. */
  jumpSeq = 0;
  lastJump = 0;

  stats: VehicleStats;
  /** Road grip multiplier set by the weather (1 = dry). */
  static gripMul = 1;
  /** Extra grip multiplier for the country's mud and the snowy pass (see countryatmos.ts). */
  static roadMul = 1;
  private radius: number;
  private offsets: number[];
  private steerVis = 0;
  private wheelSpin = 0;
  private roll = 0;
  private pitch = 0;
  private prevFwd = 0;
  private skidAccum = 0;
  private airStartX = 0;
  private airStartZ = 0;
  private lastRampVy = 0;

  constructor(public model: VehicleModel, public kind: VehicleKind, private world: World, private events: CarEvents) {
    this.stats = STATS[kind];
    const d = dimsOf(kind);
    this.radius = d.radius;
    this.offsets = d.offsets;
  }

  get speed(): number {
    return Math.hypot(this.vx, this.vz);
  }
  /** How far back the chase camera sits, as a multiple of the usual (a long bus needs more room than a bike). */
  camBase = 1;
  /** A load on board (0 to 1): up to 15% slower, 40% slower to pick up speed and a looser grip (vans, trucks, the tuk-tuk). */
  cargo = 0;
  get camScale(): number { return this.camBase; }
  get collisionRadius(): number { return this.radius; }
  get collisionOffsets(): number[] { return this.offsets; }

  reset(x: number, z: number, heading: number): void {
    this.position.set(x, 0, z);
    this.heading = heading;
    this.vx = this.vz = this.vy = 0;
    this.airborne = false;
    this.hp = 1;
    this.nitro = 1;
    this.wrecked = false;
    this.syncModel(0);
  }

  setModel(model: VehicleModel): void {
    this.model = model;
    this.syncModel(0);
  }

  /** Apply garage upgrades (engine, nitro, armor, tires) on top of the base stats. */
  setUpgrades(up: number[]): void {
    this.stats = tunedStats(STATS[this.kind], up);
    this.nitroEff = nitroEfficiency(up);
  }

  /** Apply damage scaled by this vehicle's toughness. */
  damage(amount: number): void {
    if (this.wrecked) return;
    this.hp = Math.max(0, this.hp - amount * this.stats.dmg * this.guard);
  }

  update(dt: number, ctl: ControlState, fx: CarFx | null): void {
    if (this.flight) { this.flyUpdate(dt, ctl); return; }
    const st = this.stats;
    const wrecked = this.wrecked;
    const throttle = wrecked ? 0 : ctl.throttle;
    let steerIn = wrecked ? 0 : ctl.steer;
    if (this.soft && !wrecked) {
      // a key is all or nothing: the wheel follows it gradually (slower the faster the car goes) and comes back to centre quickly
      const k = (steerIn === 0 ? 1.5 : 1) * (13 - 8 * Math.min(1, this.speed / 28));
      this.steerSm += (steerIn - this.steerSm) * (1 - Math.exp(-dt * k)); steerIn = this.steerSm;
    } else this.steerSm = 0;
    this.cityNow += (this.cityTarget - this.cityNow) * Math.min(1, dt * 1.2);
    const hb = wrecked ? true : ctl.handbrake;

    let fx_ = Math.sin(this.heading), fz_ = Math.cos(this.heading);
    let sx = Math.cos(this.heading), sz = -Math.sin(this.heading);
    let vf = this.vx * fx_ + this.vz * fz_;
    let vl = this.vx * sx + this.vz * sz;

    // --- nitro ---
    const wantsNitro = !wrecked && ctl.nitro && throttle > 0 && this.nitro > 0.02 && !this.airborne;
    this.nitroActive = wantsNitro;
    if (wantsNitro) this.nitro = Math.max(0, this.nitro - (dt * 0.35) / this.nitroEff);
    else this.nitro = Math.min(1, this.nitro + dt * 0.12 * this.nitroEff);
    const hurt = this.soft ? 1 - 0.3 * Math.max(0, 0.5 - this.hp) / 0.5 : 1; // a badly damaged car loses top speed
    const maxSpeed = (wantsNitro ? st.maxSpeed * 1.47 : st.maxSpeed * (this.soft ? this.cityNow : 1)) * (1 - 0.15 * this.cargo) * hurt;

    const grounded = !this.airborne;

    // --- steering ---
    const speedAbs = Math.abs(vf);
    const authority = this.soft ? Math.min(1, speedAbs / 6) / (1 + 1.2 * Math.pow(speedAbs / 30, 1.5)) : Math.min(1, speedAbs / 7) / (1 + speedAbs / 48);
    const dir = vf >= -0.5 ? 1 : -1;
    const steerRate = -steerIn * 2.5 * authority * dir * (hb ? 1.6 : 1) * (grounded ? 1 : 0.25);
    this.heading += steerRate * dt;
    fx_ = Math.sin(this.heading); fz_ = Math.cos(this.heading);
    sx = Math.cos(this.heading); sz = -Math.sin(this.heading);
    vf = this.vx * fx_ + this.vz * fz_;
    vl = this.vx * sx + this.vz * sz;

    // --- longitudinal ---
    if (grounded) {
      if (throttle > 0) {
        if (vf < maxSpeed) vf += st.accel * (this.soft && !wantsNitro ? 0.8 : 1) * (1 - 0.4 * this.cargo) * (wantsNitro ? NITRO_BOOST : 1) * (1 - Math.max(0, vf) / (maxSpeed + 8)) * dt;
        else vf -= (vf - maxSpeed) * Math.min(1, dt * 2);
      } else if (throttle < 0) {
        if (vf > 0.5) vf = Math.max(0, vf - (this.soft ? 32 * Math.min(1, 0.4 + 0.6 * CarController.gripMul * CarController.roadMul) : 46) * dt);
        else vf = Math.max(-REVERSE_MAX, vf - st.accel * 0.6 * dt);
      } else {
        vf *= Math.exp(-(this.soft ? 0.65 : 0.45) * dt);
      }
      if (this.soft && this.assist > 0 && vf > 4 && !wantsNitro) vf = Math.max(0, vf - this.assist * 24 * dt);   // the driving assist: somebody is right ahead
      if (hb) vf *= Math.exp(-0.9 * dt);

      const hardTurn = Math.abs(steerIn) > 0.5 && speedAbs > st.maxSpeed * 0.63;
      const grip = (hb ? 1.1 : hardTurn ? st.grip * 0.47 : st.grip) * CarController.gripMul * CarController.roadMul * (1 - 0.12 * this.cargo);
      vl *= Math.exp(-grip * dt);
    }

    this.vx = fx_ * vf + sx * vl;
    this.vz = fz_ * vf + sz * vl;

    this.position.x += this.vx * dt;
    this.position.z += this.vz * dt;

    this.collide();
    this.vertical(dt);

    fx_ = Math.sin(this.heading); fz_ = Math.cos(this.heading);
    sx = Math.cos(this.heading); sz = -Math.sin(this.heading);
    this.forwardSpeed = this.vx * fx_ + this.vz * fz_;
    this.lateralSpeed = this.vx * sx + this.vz * sz;

    // --- drift FX ---
    this.drifting = !this.airborne && Math.abs(this.lateralSpeed) > 3.2 && this.speed > 8;
    if (fx && !this.boat) {
      if (this.drifting) {
        this.skidAccum += this.speed * dt;
        if (this.skidAccum > 0.6) {
          this.skidAccum = 0;
          for (const side of [-0.85, 0.85]) {
            fx.skid(this.position.x - fx_ * 1.35 + sx * side, this.position.z - fz_ * 1.35 + sz * side, Math.atan2(this.vx, this.vz));
          }
        }
        fx.dust(this.position.x - fx_ * 1.5, this.position.z - fz_ * 1.5, this.vx, this.vz, 1);
      } else if (wantsNitro) {
        fx.dust(this.position.x - fx_ * 2, this.position.z - fz_ * 2, -fx_ * 4, -fz_ * 4, 1);
      }
    }
    this.syncModel(dt, ctl);
  }

  /** Ramps: height field + ballistic flight. */
  private vertical(dt: number): void {
    let ground = 0;
    let slope = 0;
    if (this.useRamps) {
      for (const r of this.world.ramps) {
        const rx = this.position.x - r.x;
        const rz = this.position.z - r.z;
        const along = rx * r.dx + rz * r.dz;
        const lat = Math.abs(-rx * r.dz + rz * r.dx);
        if (lat < r.width / 2 && along > -r.len / 2 && along < r.len / 2) {
          const t = (along + r.len / 2) / r.len;
          ground = Math.max(ground, r.h * t);
          slope = r.h / r.len;
        }
      }
    }
    if (this.world.hills.length) ground = Math.max(ground, hillHeight(this.world, this.position.x, this.position.z));
    const y = this.position.y;
    if (this.airborne) {
      this.vy -= GRAVITY * Challenge.gravityMul * dt;
      this.position.y += this.vy * dt;
      if (this.position.y <= ground) {
        const landSpeed = -this.vy;
        this.position.y = ground;
        this.vy = 0;
        this.airborne = false;
        const dist = Math.hypot(this.position.x - this.airStartX, this.position.z - this.airStartZ);
        this.lastJump = dist;
        this.jumpSeq++;
        this.events.onLand(dist);
        if (landSpeed > 8) {
          this.events.onImpact(landSpeed * 0.8);
          this.damage(landSpeed * 0.004);
        }
      }
    } else if (ground > 0 || y > 0.001) {
      if (ground > 0) {
        // on a ramp: follow the surface; remember the climb rate for takeoff
        this.lastRampVy = slope * (this.vx * Math.sin(this.heading) + this.vz * Math.cos(this.heading));
        this.position.y = ground;
      } else if (y > 0.3 && this.lastRampVy > 1) {
        // left the top of the ramp -> airborne
        this.airborne = true;
        this.vy = this.lastRampVy;
        this.airStartX = this.position.x;
        this.airStartZ = this.position.z;
      } else {
        this.position.y = 0;
      }
    }
  }

  private syncModel(dt: number, ctl?: ControlState): void {
    const m = this.model;
    m.root.position.set(this.position.x, this.position.y + 0.08, this.position.z);
    m.root.rotation.y = this.heading;

    const accel = dt > 0 ? (this.forwardSpeed - this.prevFwd) / dt : 0;
    this.prevFwd = this.forwardSpeed;
    const targetRoll = this.flight && ctl && this.position.y > 1 ? ctl.steer * (this.flight === 'plane' ? 0.5 : 0.25) : THREE.MathUtils.clamp(-this.lateralSpeed * 0.012, -0.12, 0.12);
    let targetPitch = THREE.MathUtils.clamp(-accel * 0.002, -0.06, 0.06);
    if (this.flight) {
      this.ensureSpinner();
      targetPitch = THREE.MathUtils.clamp(-this.vy * 0.035, -0.4, 0.4) + (this.flight === 'heli' ? THREE.MathUtils.clamp(this.forwardSpeed * 0.006, -0.1, 0.25) : 0);
    } else if (this.airborne) targetPitch = THREE.MathUtils.clamp(-this.vy * 0.03, -0.35, 0.35);
    else if (this.position.y > 0.05) targetPitch = -0.3;
    const k = 1 - Math.exp(-dt * 8);
    this.roll += (targetRoll - this.roll) * k;
    this.pitch += (targetPitch - this.pitch) * k;
    m.body.rotation.set(this.pitch, 0, this.roll);

    if (m.full) {
      const steer = ctl ? -ctl.steer * 0.5 : 0;
      this.steerVis += (steer - this.steerVis) * (1 - Math.exp(-dt * 14));
      this.wheelSpin += (this.forwardSpeed * dt) / m.wheelRadius;
      for (const p of m.frontPivots) p.rotation.y = this.steerVis;
      for (const w of m.wheelMeshes) w.rotation.x = this.wheelSpin;
      const braking = ctl ? ctl.throttle < 0 && this.forwardSpeed > 0.5 : false;
      m.tailMat.emissiveIntensity = braking ? 3.2 : 1.0;
    }
  }

  /** A car on a showroom stand (the garage turntable) ignores the world: the room is outside the city's bounds. */
  display = false;

  /** 'plane' or 'heli': flies instead of driving (Shift climbs, Space descends; the plane needs speed to lift). */
  flight: 'plane' | 'heli' | null = null;
  /** Incremented on every touch-down from the air; `touch` describes the last one. */
  touchSeq = 0;
  touch = { sink: 0, speed: 0, peak: 0, x: 0, z: 0 };
  private peakY = 0;
  private spinner: THREE.Mesh | null = null;

  private ensureSpinner(): void {
    const body = this.model.body;
    if (this.spinner && this.spinner.parent === body) return;
    const plane = this.flight === 'plane';
    const g = plane ? new THREE.BoxGeometry(0.16, 2.6, 0.08) : new THREE.BoxGeometry(9.0, 0.06, 0.4);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x1a1a22, transparent: true, opacity: 0.8 }));
    if (!plane) { const cross = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.06, 9.0), m.material); m.add(cross); }
    m.position.set(0, plane ? 1.0 : 2.7, plane ? 3.5 : 0.3);
    body.add(m); this.spinner = m;
  }

  /** Simple arcade flight: the plane lifts above 28 m/s, the helicopter climbs and hovers on demand. */
  private flyUpdate(dt: number, ctl: ControlState): void {
    const st = this.stats, plane = this.flight === 'plane', w = this.world;
    const wrecked = this.wrecked;
    const thr = wrecked ? 0 : ctl.throttle, steer = wrecked ? 0 : ctl.steer;
    const up = !wrecked && ctl.nitro, down = wrecked || ctl.handbrake;
    let ground = w.hills.length ? hillHeight(w, this.position.x, this.position.z) : 0;
    const high = this.position.y > ground + 0.02;
    let vf = this.vx * Math.sin(this.heading) + this.vz * Math.cos(this.heading);
    const flying = plane ? vf >= 28 : true;
    let tvy = 0;
    if (plane) {
      if (thr > 0) vf += st.accel * (1 - vf / (st.maxSpeed + 6)) * dt;
      else if (thr < 0) vf = Math.max(0, vf - (high ? 10 : 30) * dt);
      else vf *= Math.exp(-(high ? 0.04 : 0.35) * dt);
      if (!high && down) vf *= Math.exp(-2 * dt);
      vf = Math.max(0, vf);
      this.heading -= steer * (high ? 0.75 : Math.min(1, vf / 8) * 0.9) * dt;
      tvy = flying && up ? 12 : high && down ? -9 : high ? (flying ? 0 : -10) : 0;
    } else {
      if (high) { vf += thr * st.accel * dt; if (!thr) vf *= Math.exp(-0.7 * dt); } else vf *= Math.exp(-4 * dt);
      vf = Math.max(-st.maxSpeed * 0.4, Math.min(st.maxSpeed, vf));
      this.heading -= steer * 1.5 * dt;
      tvy = up ? 9 : down ? -8 : 0;
    }
    if (tvy > 0 || high) this.vy += (tvy - this.vy) * Math.min(1, dt * (plane ? 2.4 : 3));
    else this.vy = 0;
    const fx_ = Math.sin(this.heading), fz_ = Math.cos(this.heading);
    this.vx = fx_ * vf; this.vz = fz_ * vf;
    this.position.x += this.vx * dt; this.position.z += this.vz * dt; this.position.y += this.vy * dt;
    this.airborne = this.position.y > ground + 1.5;       // up here the houses and trees are below us
    this.collide();
    ground = w.hills.length ? hillHeight(w, this.position.x, this.position.z) : 0;
    this.peakY = Math.max(this.peakY, this.position.y);
    if (this.position.y <= ground) {
      const sink = Math.max(0, -this.vy);
      if (this.peakY > ground + 3) {
        const hard = sink > (plane ? 13 : 9) || (plane && vf > 56);
        this.touch = { sink, speed: vf, peak: this.peakY - ground, x: this.position.x, z: this.position.z };
        if (hard) { this.damage(0.08 + sink * 0.02); this.events.onImpact(sink + 6); vf *= 0.5; }
        else this.touchSeq++;
        this.peakY = 0;
      }
      this.position.y = ground; this.vy = 0;
      this.vx = fx_ * vf; this.vz = fz_ * vf;
    }
    this.forwardSpeed = vf; this.lateralSpeed = 0; this.drifting = false; this.nitroActive = false; this.nitro = 1;
    this.syncModel(dt, ctl);
    if (this.spinner) this.spinner.rotation[plane ? 'z' : 'y'] += dt * (plane ? 38 + vf * 0.5 : 34);
  }

  /** A boat: sails on water only, ignores the roads and buildings, no skid marks. */
  boat = false;
  /** Soft handling (the car the player drives): the wheel turns gradually, the car takes its time to speed up and stop, and the city has a speed of its own. */
  soft = false;
  /** 1 = open road; below 1 = a city street (the top speed is this share of the car's, except with nitro). Set by the game. */
  cityTarget = 1;
  private cityNow = 1;
  private steerSm = 0;
  /** 0..1: how hard the driving assist brakes (somebody is right ahead). Set by the game. */
  assist = 0;
  /** The driving skill's protection (1 = none): the car the player drives takes this share of crash damage. */
  guard = 1;

  private boatCollide(): void {
    const rects = this.world.waterRects;
    const p = this.position;
    const m = 1.4;
    let best: { x: number; z: number } | null = null, bd = Infinity;
    // round lakes (Mirror Lake): inside is free, outside is pulled back to the shore ring
    const lakes = (this.world.out?.waters ?? []).filter((w) => w.r > 40);
    if (lakes.length) {
      let inside = false, cl = lakes[0], cd = Infinity;
      for (const w of lakes) { const d = Math.hypot(p.x - w.x, p.z - w.z); if (d < w.r - m) inside = true; if (d < cd) { cd = d; cl = w; } }
      if (!inside && cd < cl.r + 30) {
        const a = Math.atan2(p.z - cl.z, p.x - cl.x), nx = cl.x + Math.cos(a) * (cl.r - m), nz = cl.z + Math.sin(a) * (cl.r - m);
        const ax = nx - p.x, az = nz - p.z; p.x = nx; p.z = nz; this.bounce(Math.sign(ax), Math.sign(az)); return;
      }
      if (inside) return;
    }
    for (const r of rects) {
      const nx = Math.max(r.minX + m, Math.min(p.x, r.maxX - m)), nz = Math.max(r.minZ + m, Math.min(p.z, r.maxZ - m));
      if (r.maxX - r.minX < m * 2 || r.maxZ - r.minZ < m * 2) continue;
      const d = Math.hypot(nx - p.x, nz - p.z);
      if (d < bd) { bd = d; best = { x: nx, z: nz }; }
    }
    if (best && bd > 0.001) {
      const ax = best.x - p.x, az = best.z - p.z;
      p.x = best.x; p.z = best.z;
      this.bounce(Math.sign(ax), Math.sign(az)); // the bank pushes you back
    }
  }

  private collide(): void {
    if (this.display) return;
    if (this.boat) { this.boatCollide(); return; }
    const b = this.world.bounds;
    if (this.position.x < b.minX) { this.position.x = b.minX; this.bounce(1, 0); }
    if (this.position.x > b.maxX) { this.position.x = b.maxX; this.bounce(-1, 0); }
    if (this.position.z < b.minZ) { this.position.z = b.minZ; this.bounce(0, 1); }
    if (this.position.z > b.maxZ) { this.position.z = b.maxZ; this.bounce(0, -1); }
    if (this.airborne && this.position.y > 1.5) return; // flying over props

    const R = this.radius;
    const fx = Math.sin(this.heading);
    const fz = Math.cos(this.heading);
    for (let iter = 0; iter < 2; iter++) {
      for (const off of this.offsets) {
        const cx = this.position.x + fx * off;
        const cz = this.position.z + fz * off;

        for (const box of this.world.boxes) {
          if (cx < box.minX - R || cx > box.maxX + R || cz < box.minZ - R || cz > box.maxZ + R) continue;
          const nx = Math.max(box.minX, Math.min(cx, box.maxX));
          const nz = Math.max(box.minZ, Math.min(cz, box.maxZ));
          const dx = cx - nx;
          const dz = cz - nz;
          const d = Math.hypot(dx, dz);
          if (d >= R) continue;
          if (d < 1e-4) {
            const pushes = [cx - box.minX, box.maxX - cx, cz - box.minZ, box.maxZ - cz];
            const mi = pushes.indexOf(Math.min(...pushes));
            const ox = mi === 0 ? -1 : mi === 1 ? 1 : 0;
            const oz = mi === 2 ? -1 : mi === 3 ? 1 : 0;
            this.push(ox, oz, R + pushes[mi]);
          } else {
            this.push(dx / d, dz / d, R - d);
          }
        }
        for (const c of this.world.circles) {
          if (c.dead) continue;
          const dx = cx - c.x;
          const dz = cz - c.z;
          const r = R + c.r;
          if (Math.abs(dx) > r || Math.abs(dz) > r) continue;
          const d = Math.hypot(dx, dz);
          if (d >= r || d < 1e-4) continue;
          if (c.smash && this.speed > (this.soft ? (HEAVY_PROPS.has(c.smash.type) ? 14 : 6.5) : 3.5)) {
            // a heavy post or tree takes real speed to knock down, and it takes the speed with it
            const k = this.soft && HEAVY_PROPS.has(c.smash.type) ? 0.86 : 0.96;
            this.events.onSmash(c, this.vx, this.vz, this.speed);
            this.vx *= k;
            this.vz *= k;
            continue;
          }
          this.push(dx / d, dz / d, r - d);
        }
      }
    }
  }

  private push(nx: number, nz: number, depth: number): void {
    this.position.x += nx * depth;
    this.position.z += nz * depth;
    this.bounce(nx, nz);
  }

  bounce(nx: number, nz: number): void {
    const vn = this.vx * nx + this.vz * nz;
    if (vn >= 0) return;
    const e = this.soft ? 0.4 : 0.25; // the player's car rebounds off a wall instead of grinding along it
    this.vx -= (1 + e) * vn * nx;
    this.vz -= (1 + e) * vn * nz;
    this.vx *= 0.985;
    this.vz *= 0.985;
    const impact = -vn;
    if (impact > 4) {
      this.damage(impact * 0.006);
      this.events.onImpact(impact);
    }
  }
}
