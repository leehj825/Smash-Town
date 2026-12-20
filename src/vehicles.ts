import * as THREE from 'three';
import { CarController, type CarEvents } from './carController';
import type { ControlState } from './input';
import type { PoliceBrain, TrafficBrain } from './ai';
import { VehicleFactory, bodyOf, dimsOf, riderGeometry, type VehicleKind } from './vehicle';
import { MeshBuilder, paletteMaterial } from './geo';
import type { CircleCollider, World } from './world';

export type AIMode = 'player' | 'traffic' | 'police' | 'parked' | 'wreck';

export interface VehicleEvents {
  onImpact: (v: GameVehicle, strength: number) => void;
  onSmash: (v: GameVehicle, c: CircleCollider, vx: number, vz: number, speed: number) => void;
  onLand: (v: GameVehicle, distance: number) => void;
}

let nextId = 1;

/** A vehicle in the world: physics controller + model + AI state. */
export class GameVehicle {
  /** Game time until which paint covers the windscreen (police cars hold their fire). */
  blindT = 0;
  readonly id = nextId++;
  readonly ctrl: CarController;
  private aiMode: AIMode;
  get ai(): AIMode { return this.aiMode; }
  set ai(m: AIMode) { this.aiMode = m; this.syncCrew(); }
  /** Passengers on board (the taxi and tuk-tuk show them in the back seat; a bus is full of people while it drives in traffic). */
  passengers = 0;
  setPassengers(n: number): void { this.passengers = n; this.syncCrew(); }
  /** Real people (see occupants.ts) sit in the driver's seat / the passenger seats: the stand-ins drawn into the model are hidden then. */
  realDriver = false; realRiders = false;
  /** A bus at a stop: the traffic driver holds the vehicle still while the doors are open (see busline.ts). */
  hold = false;
  /** Which side the doors open on while held at a stop: 1 right, -1 left. */
  boardSide = 1;
  /** The load (0 to 1) changes how a van or truck drives. */
  get cargo(): number { return this.ctrl.cargo; }
  setCargo(c: number): void { this.ctrl.cargo = Math.max(0, Math.min(1, c)); }
  /** The driver shows while the vehicle is in use or in traffic; passengers by count (the bus is always busy in traffic). */
  syncCrew(): void {
    const m = this.ctrl?.model;
    if (!m) return;
    const live = this.aiMode === 'player' || this.aiMode === 'traffic';
    if (m.driver) m.driver.visible = live && !this.realDriver;
    const busy = this.kind === 'bus' && this.aiMode === 'traffic';
    (m.riders ?? []).forEach((r, i) => { r.visible = !this.realRiders && (busy || i < this.passengers); });
  }
  control: ControlState = { throttle: 0, steer: 0, handbrake: false, nitro: false };
  traffic: TrafficBrain | null = null;
  police: PoliceBrain | null = null;
  wreckTimer = 0;
  smokeAcc = 0;
  /** The damage (0-1) the body's sag and lean were last set for. */
  dmgShown = 0;
  isGigTarget = false;
  /** A tyre was shot out or shredded: slower and loose. Garage repair fixes it. */
  flat = false;
  popTire(): boolean {
    if (this.flat) return false;
    this.flat = true;
    this.ctrl.stats = { ...this.ctrl.stats, maxSpeed: this.ctrl.stats.maxSpeed * 0.55, grip: this.ctrl.stats.grip * 0.7 };
    // the wheel sags: one corner sits lower
    const w = this.ctrl.model.wheelMeshes[this.id % 4];
    if (w) w.scale.y *= 0.55;
    return true;
  }
  /** A garage fixed the tyre: the wheel is round again. */
  fixTire(): void {
    const w = this.ctrl.model.wheelMeshes[this.id % 4];
    if (w && this.flat) w.scale.y /= 0.55;
    this.flat = false;
  }
  owned = false;
  ramCooldown = 0;
  /** Seconds until this car is removed once out of sight (cops that stood down after a chase). 0 = never. */
  despawnT = 0;
  despawnExtra = 0;

  constructor(
    readonly kind: VehicleKind,
    readonly color: number,
    world: World,
    events: VehicleEvents,
    private scene: THREE.Scene,
    ai: AIMode,
    full = false,
  ) {
    this.aiMode = ai;
    const model = VehicleFactory.create(kind, color, full);
    scene.add(model.root);
    this.ctrl = new CarController(model, kind, world, {
      onImpact: (s) => events.onImpact(this, s),
      onSmash: (c, vx, vz, sp) => events.onSmash(this, c, vx, vz, sp),
      onLand: (d) => events.onLand(this, d),
    } satisfies CarEvents);
    // Only the player's car climbs ramps by default; AI cars drive straight over.
    this.ctrl.useRamps = full;
    this.ctrl.boat = kind === 'boat';
    this.ctrl.flight = kind === 'plane' ? 'plane' : kind === 'heli' ? 'heli' : null;
    this.ctrl.useRamps = this.ctrl.flight ? false : this.ctrl.useRamps;
    this.ctrl.camBase = this.ctrl.flight ? 2.3 : Math.max(0.85, Math.min(2.0, Math.pow(dimsOf(kind).len / 4.6, 0.8)));
    this.syncCrew();
  }

  get isPolice(): boolean {
    return this.kind === 'police' || this.kind === 'interceptor' || this.kind === 'swat' || this.kind === 'armored';
  }
  get x(): number { return this.ctrl.position.x; }
  get z(): number { return this.ctrl.position.z; }

  /** Upgrade to the full model (animated wheels, headlight glow, blob shadow). */
  ensureFull(): void {
    if (this.ctrl.model.full) return;
    const old = this.ctrl.model;
    const model = VehicleFactory.create(this.kind, this.color, true);
    this.scene.add(model.root);
    this.ctrl.setModel(model);
    this.syncCrew();
    if (this.wreckedLook) model.chassis.material = VehicleFactory.charred;
    VehicleFactory.dispose(old);
    this.ctrl.useRamps = true;
    if (this.neonColor) this.applyNeon();
    if (this.modLevel) this.applyMods();
  }

  /** Once this kind's model has loaded: swap a full (player's) low-poly vehicle for the model. */
  reskin(): void {
    const old = this.ctrl.model;
    if (!old.full || old.glb) return;
    const model = VehicleFactory.create(this.kind, this.color, true);
    if (!model.glb) { VehicleFactory.dispose(model); return; }
    this.scene.add(model.root);
    this.ctrl.setModel(model);
    if (this.wreckedLook) model.chassis.material = VehicleFactory.charred;
    VehicleFactory.dispose(old);
    if (this.neonColor) this.applyNeon();
    if (this.modLevel) this.applyMods();
  }

  private riderKey = '';
  private riderMesh: THREE.Mesh | null = null;
  get isBike(): boolean { return this.kind === 'motorbike' || this.kind === 'scooter' || this.kind === 'bicycle'; }
  /** Put a rider on a bike (in these clothes) or take them off again. Nothing happens for cars. */
  setRider(on: boolean, pants = 0, shirt = 0, skin = 0): void {
    if (!this.isBike) return;
    const key = on ? `${pants}/${shirt}/${skin}` : '';
    if (key === this.riderKey && (!on || this.riderMesh?.parent === this.ctrl.model.root)) return;
    this.riderKey = key;
    if (this.riderMesh) { this.riderMesh.removeFromParent(); this.riderMesh.geometry.dispose(); this.riderMesh = null; }
    if (!on) return;
    this.riderMesh = new THREE.Mesh(riderGeometry(this.kind, pants, shirt, skin), paletteMaterial());
    this.riderMesh.castShadow = true;
    this.ctrl.model.root.add(this.riderMesh);
  }

  private modLevel = 0;
  private modMesh: THREE.Mesh | null = null;
  /** Visible tuning that follows the upgrades you have bought (their levels added up): exhaust tips from the first upgrade, then side skirts, a front splitter, a rear wing, a hood scoop and racing stripes (gold at the top). */
  setMods(total: number): void {
    this.modLevel = total;
    this.applyMods();
  }
  private applyMods(): void {
    if (this.modMesh) { this.modMesh.removeFromParent(); this.modMesh.geometry.dispose(); this.modMesh = null; }
    const n = this.modLevel;
    if (n < 1 || this.kind === 'motorbike' || this.kind === 'scooter' || this.kind === 'bicycle' || this.isPolice) return;
    const s = bodyOf(this.kind);
    const b = new MeshBuilder();
    const dark = 0x15151a, top = s.clr + s.bodyH;
    const chrome = 0xc9ced8;
    if (n >= 1) for (const sx of [-1, 1]) b.box(0.12, 0.1, 0.22, sx * s.w * 0.3, s.clr + 0.1, -s.len / 2 - 0.08, chrome);   // twin exhaust tips
    if (n >= 3) for (const sx of [-1, 1]) b.box(0.08, 0.14, s.len * 0.45, sx * (s.w / 2 + 0.03), s.clr + 0.08, 0, dark);    // side skirts
    if (n >= 5) b.box(s.w * 0.9, 0.08, 0.2, 0, s.clr + 0.06, s.len / 2 + 0.04, dark);                                      // front splitter
    if (n >= 6) {
      for (const sx of [-1, 1]) b.box(0.07, 0.38, 0.24, sx * s.w * 0.36, top + 0.3, -s.len / 2 + 0.2, dark);         // rear wing
      b.box(s.w * 0.92, 0.06, 0.42, 0, top + 0.5, -s.len / 2 + 0.2, 0x2a2d35);
    }
    if (n >= 9) {
      b.box(0.5, 0.12, 0.6, 0, top + 0.2, s.len / 2 - 0.9, dark);                                                   // hood scoop
      for (const sx of [-0.16, 0.16]) b.box(0.1, 0.02, s.len * 0.8, sx, top + 0.32, 0, n >= 12 ? 0xffd23a : 0xffffff);   // racing stripes, gold when fully upgraded
    }
    this.modMesh = new THREE.Mesh(b.build(), paletteMaterial());
    this.ctrl.model.root.add(this.modMesh);
  }

  private neonColor = 0;
  private neonMesh: THREE.Mesh | null = null;
  /** Underglow for the player's car (0 = off). Re-applied whenever the model is swapped. */
  setNeon(color: number): void {
    this.neonColor = color;
    this.applyNeon();
  }
  private applyNeon(): void {
    if (this.neonMesh) { this.neonMesh.removeFromParent(); this.neonMesh.geometry.dispose(); (this.neonMesh.material as THREE.Material).dispose(); this.neonMesh = null; }
    if (!this.neonColor) return;
    const d = dimsOf(this.kind);
    const geo = new THREE.PlaneGeometry(d.radius * 2 + 1.1, d.len + 0.9);
    geo.rotateX(-Math.PI / 2);
    this.neonMesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: this.neonColor, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    this.neonMesh.position.y = 0.09;
    this.ctrl.model.root.add(this.neonMesh);
  }

  private wreckedLook = false;
  markWrecked(): void {
    this.wreckedLook = true;
    this.ctrl.wrecked = true;
    this.ctrl.model.chassis.material = VehicleFactory.charred;
  }

  remove(): void {
    this.neonColor = 0; this.applyNeon();
    VehicleFactory.dispose(this.ctrl.model);
  }
}
