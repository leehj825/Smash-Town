import * as THREE from 'three';
import { Beacon } from './beacon';
import type { Game } from './game';
import { bi } from './i18n';
import { TRUCK_STAGE } from './progression';
import { MeshBuilder, paletteMaterial } from './geo';
import type { GameVehicle } from './vehicles';
import { rand01 } from './rng';
import { planHeist, JOB_COST, PREP_COST, type JobKind } from './heistplan';
import type { Room } from './interiors';

type Phase = 'idle' | 'hunt' | 'loot' | 'escape';
interface Bag { x: number; z: number; value: number; mesh: THREE.Mesh; taken: boolean }

const PLAN_COST = 500;   // (the plain truck job; the other jobs have their own, see heistplan.ts)

/**
 * The armoured-truck job, in three steps.
 *  1. Plan: step on the gold marker (it costs $500 for the crew and gear, paid back in the cut). A cash truck is parked somewhere in the city.
 *  2. Hit it: wreck the truck (ram it, shoot it, blow it up). Bags of cash spill out and the alarm raises your wanted level to three stars.
 *     Grab the bags within a minute and a quarter. The cash is "hot": you carry it, you do not own it yet.
 *  3. Get away: lose the police. Then the money is clean and you get it, plus your $500 back. Hire Bonnie first and she helps carry (+25%). If you are busted or wrecked first, the hot cash is gone.
 */
export class TruckHeist {
  phase: Phase = 'idle';
  private spot: { x: number; z: number } | null = null;
  private pad = new Beacon(0xffd23a, 3.8);
  private truck: GameVehicle | null = null;
  private bags: Bag[] = [];
  private bagGroup = new THREE.Group();
  private t = 0;
  hot = 0;
  /** The $500 plan fee was paid (and is paid back); a tip or a bank job has none. */
  private paid = true;
  private label: [string, string] = ['CASH TRUCK', '현금 수송차'];
  private cooldown = 6;
  private offering = false;
  /** The highest wanted level seen during this job (a quiet job stays at two stars or less). */
  peak = 0;
  /** When the job started (page clock), for the speed contracts. */
  private startedAt = 0;
  kind: JobKind = 'truck';
  /** The job was scouted: the alarm trips a star late and there is time to spare. */
  scouted = false;
  private cost = PLAN_COST;
  private jewelRoom: Room | null = null;
  private breakT = 0;
  private getaway: GameVehicle | null = null;
  private valueMul = 1;
  /** After an ending the town has tightened security: one more star, but 40% more money. */
  private hard = 0;
  done = 0;
  private bagGeo: THREE.BufferGeometry;

  constructor(private game: Game) {
    game.scene.add(this.pad.group, this.bagGroup);
    const b = new MeshBuilder();
    b.box(0.8, 0.45, 0.6, 0, 0.3, 0, 0x2f7d3a); b.box(0.82, 0.08, 0.62, 0, 0.35, 0, 0xffd23a); b.box(0.2, 0.2, 0.05, 0, 0.3, 0.32, 0xffd23a);
    this.bagGeo = b.build();
  }

  get active(): boolean { return this.phase !== 'idle'; }

  spotOf(): { x: number; z: number } | null { this.ensureSpot(); return this.spot; }
  private ensureSpot(): void {
    if (this.spot) return;
    const segs = this.game.world.segments.filter((s) => s.len >= 44 && s.hw >= 6);
    const s = segs[Math.floor(segs.length * 0.5)];
    if (!s) return;
    this.spot = { x: s.x, z: s.z };
    this.pad.setPosition(s.x, s.z);
  }

  markers(): { x: number; z: number; flash: boolean; color: string }[] {
    const out: { x: number; z: number; flash: boolean; color: string }[] = [];
    if (this.phase === 'idle' && this.spot) out.push({ ...this.spot, flash: false, color: '#ffd23a' });
    if (this.phase === 'hunt' && this.truck) out.push({ x: this.truck.x, z: this.truck.z, flash: true, color: '#ffd23a' });
    if (this.phase === 'hunt' && this.jewelRoom) out.push({ x: this.jewelRoom.door.x, z: this.jewelRoom.door.z, flash: true, color: '#9ee8ff' });
    if (this.phase === 'loot') for (const b of this.bags) if (!b.taken) out.push({ x: b.x, z: b.z, flash: true, color: '#7dff6a' });
    return out;
  }

  private roadPoint(minD: number, maxD: number): { x: number; z: number; heading: number } | null {
    const G = this.game;
    const segs = G.world.segments.filter((s) => s.len >= 34 && s.hw >= 5.5);
    for (let tries = 0; tries < 80; tries++) {
      const s = segs[Math.floor(rand01() * segs.length)];
      const d = Math.hypot(s.x - G.focusX, s.z - G.focusZ);
      if (d >= minD && d <= maxD) return { x: s.x, z: s.z, heading: Math.atan2(s.dx, s.dz) };
    }
    return null;
  }

  /** Begin the job (the plan step). Returns false if it cannot start. `prep` buys the scouting and the getaway car. */
  start(free = false, kind: JobKind = 'truck', prep = false): boolean {
    const G = this.game;
    if (this.phase !== 'idle') return false;
    let room: Room | null = null, p: { x: number; z: number; heading: number } | null = null;
    if (kind === 'jewel' || kind === 'casino') {
      const rooms = G.interiors.rooms.filter((r) => (kind === 'casino' ? r.id === 'casino' : r.street && r.hours) && r.door && !G.society.shopShut(r) && Math.hypot(r.door.x - G.focusX, r.door.z - G.focusZ) > 90);
      room = rooms.length ? rooms[Math.floor(rand01() * rooms.length)] : null;
      if (!room) return false;
    } else {
      p = this.roadPoint(140, 320) ?? this.roadPoint(50, 600);
      if (!p) return false;
    }
    const cost = free ? 0 : JOB_COST[kind];
    if (cost && G.cash < cost + (prep ? PREP_COST : 0)) { G.hud.toast(bi(`The crew wants $${cost + (prep ? PREP_COST : 0)} up front.`, `팀이 선금 $${cost + (prep ? PREP_COST : 0)}을 원해요.`), 2600); return false; }
    if (cost && !G.pay(cost)) return false;
    if (prep && !free && !G.pay(PREP_COST)) return false;
    this.kind = kind; this.cost = cost; this.scouted = prep && !free; this.hard = G.save.ending ? 1 : 0; this.valueMul = (kind === 'convoy' ? 1.5 : 1) * (this.hard ? 1.4 : 1); this.breakT = 0;
    this.jewelRoom = room; this.truck = null;
    if (p) {
      const v = G.spawnVehicle('armored', 0xd8c25a, p.x, p.z, p.heading, kind === 'convoy' ? 'traffic' : 'parked');
      v.isGigTarget = true;
      this.truck = v;
    }
    if (this.scouted) {
      const pl = G.humans.player;
      const g = G.spawnVehicle('sports', 0x15151c, pl.x + 6, pl.z + 2, 0, 'parked');
      g.owned = true; this.getaway = g;
    }
    if (G.crew.members.length) G.hud.toast(bi(`Your crew is in: ${G.crew.describe()}.`, `팀이 합류했어요: ${G.crew.describe()}.`), 3600);
    this.peak = 0; this.startedAt = G.time;
    this.phase = 'hunt'; this.t = kind === 'truck' ? 240 : 200; this.hot = 0; this.paid = !free;
    this.label = kind === 'casino' ? ['CASINO SAFE', '카지노 금고'] : kind === 'jewel' ? ['JEWEL HEIST', '보석상 강도'] : kind === 'convoy' ? ['CONVOY', '호송차'] : ['CASH TRUCK', '현금 수송차'];
    G.hud.toast(kind === 'jewel'
      ? bi('The plan is set: the jeweller is marked on the map (blue). Crack the display case at its door, then get away!', '계획 완료: 보석상이 지도에 파란색으로 표시돼요. 문 앞 진열장을 따고 달아나세요!')
      : bi(`The plan is set: the ${kind === 'convoy' ? 'moving convoy' : 'armoured truck'} is on the map (gold marker). Wreck it, grab the cash, and get away!`, `계획 완료: ${kind === 'convoy' ? '달리는 호송차' : '현금 수송 장갑차'}가 지도에 표시돼요(금색). 부수고, 돈을 줍고, 달아나세요!`), 5000);
    if (this.hard) G.hud.toast(bi('Since the ending, security is tighter: one more star on the job, but 40% more money.', '엔딩 이후 경비가 강화됐어요: 별이 하나 더 붙지만 보수는 40% 늘어요.'), 4200);
    if (this.scouted) G.hud.toast(bi('Scouted: the alarm will trip late, and a fast car waits near you.', '답사 완료: 경보가 늦게 울리고 근처에 빠른 차가 대기해요.'), 3600);
    G.audio.tink();
    return true;
  }

  /** Another job (the bank vault) hands over hot cash: now the player has to get away with it. */
  beginEscape(hot: number, title: [string, string]): void {
    const G = this.game;
    if (this.phase !== 'idle') return;
    this.phase = 'escape'; this.hot = Math.round(hot); this.paid = false; this.label = title; this.t = 0;
    while (G.stars < 3) G.addHeat(30);
    G.hud.toast(bi('The vault is open! The cash is hot - get out and lose the police!', '금고가 열렸어요! 훔친 돈이에요 - 나가서 경찰을 따돌리세요!'), 4200);
  }

  private end(msg: string, ok: boolean): void {
    const G = this.game;
    this.phase = 'idle';
    this.cooldown = 90;
    if (ok) G.crew.clear(); else G.crew.scatter();
    G.hud.showGig(false);
    for (const b of this.bags) b.mesh.removeFromParent();
    this.bags = [];
    if (this.truck && !this.truck.ctrl.wrecked) G.removeVehicle(this.truck);
    if (this.truck) this.truck.isGigTarget = false;
    this.truck = null; this.jewelRoom = null; this.kind = 'truck'; this.scouted = false; this.valueMul = 1; this.hard = 0;
    if (this.getaway) { this.getaway.owned = false; if (G.driving !== this.getaway && G.vehicles.includes(this.getaway)) G.removeVehicle(this.getaway); this.getaway = null; }
    this.hot = 0;
    G.hud.toast(msg, ok ? 5000 : 3600);
  }

  private spill(): void {
    const G = this.game;
    const tx = this.truck!.x, tz = this.truck!.z;
    const mat = paletteMaterial();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2, r = 3 + rand01() * 4;
      const mesh = new THREE.Mesh(this.bagGeo, mat);
      const bx = tx + Math.cos(a) * r, bz = tz + Math.sin(a) * r;
      mesh.position.set(bx, 0, bz);
      mesh.rotation.y = rand01() * 6;
      this.bagGroup.add(mesh);
      this.bags.push({ x: bx, z: bz, value: Math.round((250 + Math.floor(rand01() * 5) * 50) * this.valueMul), mesh, taken: false });
    }
    const hack = G.crew.has('hacker') || this.scouted;
    this.phase = 'loot'; this.t = 75 + (hack ? 20 : 0);
    while (G.stars < Math.min(5, (hack ? 2 : 3) + this.hard)) G.addHeat(30);
    if (G.crew.has('gunner')) G.humans.armor = Math.min(100, G.humans.armor + 40);
    G.bus.emit({ type: 'truckRobbed', x: tx, z: tz });
    G.hud.toast(bi('The truck is open! Grab the bags - the alarm is on!', '수송차가 열렸어요! 돈 가방을 주우세요 - 경보가 울려요!'), 3600);
  }

  /** The display case gives way: the alarm goes (late at night, with a scout or a hacker), and the jewels are hot. */
  private jewelHit(r: Room): void {
    const G = this.game;
    const open = G.interiors.isOpen(r, G.clock.hour);
    const quiet = this.scouted || G.crew.has('hacker');
    const casino = this.kind === 'casino';
    const stars = Math.min(5, Math.max(1, (open ? 3 : 2) - (quiet ? 1 : 0) + (casino ? 1 : 0) + this.hard));
    this.hot = Math.round((casino ? 3500 + rand01() * 2000 : 1200 + rand01() * 800) * this.valueMul);
    this.phase = 'escape';
    while (G.stars < stars) G.addHeat(30);
    if (G.crew.has('gunner')) G.humans.armor = Math.min(100, G.humans.armor + 40);
    G.bus.emit(casino ? { type: 'casinoRobbed', x: r.door.x, z: r.door.z } : { type: 'jewelRobbed', x: r.door.x, z: r.door.z });
    G.popups.spawn(G.focusX, 3, G.focusZ, `$${this.hot}`, '#9ee8ff'); G.audio.cash();
    G.hud.toast(bi(`The case is open! $${this.hot} in jewels. ${open ? 'The alarm is screaming - run!' : 'The night alarm is quiet, but it is on - get away!'}`, `진열장이 열렸어요! 보석 $${this.hot}. ${open ? '경보가 요란해요 - 뛰어요!' : '밤 경보는 조용하지만 울렸어요 - 달아나세요!'}`), 4200);
  }

  update(dt: number): void {
    const G = this.game;
    if (this.phase !== 'idle') this.peak = Math.max(this.peak, G.stars);
    this.ensureSpot();
    this.pad.update(dt);
    for (const b of this.bags) if (!b.taken) b.mesh.rotation.y += dt * 1.5;
    if (!this.spot || G.state !== 'play' && this.phase === 'idle') return;
    if (this.phase === 'idle') {
      this.cooldown = Math.max(0, this.cooldown - dt);
      this.pad.visible = this.cooldown <= 0 && !G.inside;
      if (this.cooldown > 0 || G.inside || G.stars > 0 || !G.onFoot || G.jobOnDuty(null) || G.gigs.active || G.race.active || G.taxi.active || G.delivery.active) return;
      const p = G.humans.player;
      if (Math.hypot(this.spot.x - p.x, this.spot.z - p.z) < 3.5) {
        if (!G.progression.allows(TRUCK_STAGE)) { this.cooldown = 20; G.hud.toast(bi('The crew does not know you yet. Make a name for yourself first.', '팀이 아직 당신을 몰라요. 먼저 이름을 알리세요.'), 3200); return; }
        if (G.cash < JOB_COST.jewel) { this.cooldown = 8; G.hud.toast(bi(`The crew wants at least $${JOB_COST.jewel} up front for the gear.`, `팀이 장비값으로 최소 선금 $${JOB_COST.jewel}을 원해요.`), 2600); return; }
        if (this.offering) return;
        this.offering = true;
        G.crew.clear();
        planHeist(G, (pick) => {
          if (!pick) { this.offering = false; this.cooldown = 10; return; }
          G.crew.offer(() => { this.offering = false; if (!this.start(false, pick.kind, pick.prep)) this.cooldown = 10; });
        });
      }
      return;
    }
    this.pad.visible = false;
    // failure: busted, wrecked or knocked out while carrying hot cash
    if (G.state === 'busted' || G.state === 'wrecked' || G.state === 'wasted') {
      this.end(bi('The job went wrong - the hot cash is gone.', '작전 실패 - 훔친 돈을 잃었어요.'), false);
      return;
    }
    if (G.state !== 'play') return;
    this.t -= dt;
    const px = G.focusX, pz = G.focusZ;
    if (this.phase === 'hunt' && (this.kind === 'jewel' || this.kind === 'casino') && this.jewelRoom) {
      const r = this.jewelRoom, d = Math.hypot(r.door.x - px, r.door.z - pz);
      if (this.t <= 0) { this.end(bi('You hesitated too long: the shop is not worth it now. The crew keeps your deposit.', '너무 망설였어요. 이제 소용없어요. 팀이 선금을 챙겼어요.'), false); return; }
      if (d < 3.2 && G.onFoot) {
        this.breakT += dt;
        if (this.breakT >= (this.kind === 'casino' ? 10 : 6)) { this.jewelHit(r); return; }
      } else this.breakT = Math.max(0, this.breakT - dt * 1.5);
      G.hud.showGig(true, this.kind === 'casino' ? bi('CASINO SAFE', '카지노 금고') : bi('JEWEL HEIST', '보석상 강도'), d < 3.2 ? `${bi('Cracking the case', '금고를 따는 중')} ${Math.round(this.breakT)}/${this.kind === 'casino' ? 10 : 6}s` : `${this.kind === 'casino' ? bi('Go to the casino (blue marker) on foot', '카지노(파란 표시)로 걸어가세요') : bi('Go to the jeweller (blue marker) on foot', '보석상(파란 표시)으로 걸어가세요')} · ${Math.round(d)} m`, `${Math.max(0, Math.ceil(this.t))}s`);
      return;
    }
    if (this.phase === 'hunt') {
      const tr = this.truck;
      if (!tr || !G.vehicles.includes(tr)) { this.end(bi('The truck is gone.', '수송차가 사라졌어요.'), false); return; }
      if (tr.ctrl.wrecked || tr.ctrl.hp <= 0) { this.spill(); return; }
      if (this.t <= 0) { this.end(bi('The target got away. The crew walks away with your deposit.', '목표가 사라졌어요. 팀이 선금을 챙겨 갔어요.'), false); return; }
      G.hud.showGig(true, bi('CASH TRUCK', '현금 수송차'), `${bi('Wreck the armoured truck', '장갑차를 부수세요')} · ${Math.round(Math.hypot(tr.x - px, tr.z - pz))} m`, `${Math.max(0, Math.ceil(this.t))}s`);
      return;
    }
    if (this.phase === 'loot') {
      for (const b of this.bags) {
        if (b.taken || Math.hypot(b.x - px, b.z - pz) > 2.6) continue;
        b.taken = true; b.mesh.removeFromParent();
        this.hot += b.value;
        G.popups.spawn(b.x, 2.5, b.z, `+$${b.value}`, '#7dff6a');
        G.audio.cash();
      }
      const left = this.bags.filter((b) => !b.taken).length;
      G.hud.showGig(true, bi('CASH TRUCK', '현금 수송차'), `${bi('Grab the bags', '가방을 주우세요')} ${8 - left}/8 · ${bi('hot cash', '훔친 돈')} $${this.hot}`, `${Math.max(0, Math.ceil(this.t))}s`);
      if (left === 0 || this.t <= 0) {
        this.phase = 'escape';
        G.hud.toast(bi('Now lose the police! The money is clean once you are free.', '이제 경찰을 따돌리세요! 자유로워지면 돈이 깨끗해져요.'), 3600);
      }
      return;
    }
    // escape: lose the wanted level
    G.hud.showGig(true, bi(this.label[0], this.label[1]), `${bi('Lose the police', '경찰을 따돌리세요')} · ${bi('hot cash', '훔친 돈')} $${this.hot}`, '★'.repeat(G.stars));
    if (G.crew.has('driver')) G.coolHeat(dt * 5);
    const dk = String(G.driving?.kind ?? '');
    if (!G.onFoot && (dk === 'boat' || dk === 'heli' || dk === 'plane')) G.coolHeat(dt * 6);   // water and air are hard to follow
    if (G.stars === 0) this.finish();
  }

  private finish(): void {
    const G = this.game;
    const bonus = G.buddy.hired ? 1.25 : 1;
    const cut = Math.round(this.hot * bonus);
    const refund = this.paid ? this.cost : 0;
    const split = G.crew.payOut(cut);
    const total = split.keep + refund;
    G.addCash(total, 'other');
    G.progress.add('heists');
    this.done++;
    G.bus.emit({ type: 'cleanGetaway', quiet: this.peak <= 2, kind: this.kind, secs: G.time - this.startedAt, crew: G.crew.members.length > 0 });
    G.popups.spawn(G.focusX, 3, G.focusZ, `+$${total}`, '#ffd23a');
    G.audio.cash();
    this.end(bi(`You got away clean! Your take: $${split.keep}${bonus > 1 ? ' (Bonnie helped carry: +25%)' : ''} ${refund ? ` + $${refund} back` : ''}.${split.note ? ' ' + split.note + '.' : ''}`, `깨끗하게 달아났어요! 내 몫 $${split.keep}${bonus > 1 ? ' (보니가 거들어서 +25%)' : ''}${refund ? ` + 선금 $${refund} 환급` : ''}.${split.note ? ' ' + split.note + '.' : ''}`), true);
  }
}
