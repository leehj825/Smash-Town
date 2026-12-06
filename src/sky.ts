import { bi } from './i18n';
import type { Game } from './game';
import type { GameVehicle } from './vehicles';

/**
 * Sky vehicles: a plane on the Eastfield runway and a helicopter on the helipad (see CarController.flyUpdate for the flying).
 * Renting costs a fee each time you climb in at the airfield; flying away and parking elsewhere is free afterwards.
 * A soft touch-down after a real flight pays a bonus (bigger on the runway or helipad, with a cooldown).
 */
export const RENT = { plane: 120, heli: 160 };

export class Sky {
  /** The two rental aircraft (never cleaned up as abandoned cars). */
  readonly craft: GameVehicle[] = [];
  private seq = new Map<GameVehicle, number>();
  private cool = 0;
  private hudOn = false;
  landings = 0;

  constructor(private G: Game) {}

  spawn(): void {
    const G = this.G;
    for (const reg of G.world.out?.regions ?? []) for (const s of reg.sky ?? []) {
      const v = G.spawnVehicle(s.kind, s.kind === 'plane' ? 0xd62d3a : 0xf4f4f4, s.x, s.z, s.heading, 'parked');
      v.isGigTarget = true; this.craft.push(v); this.seq.set(v, v.ctrl.touchSeq);
    }
  }

  /** Called when the player is about to climb in: charges the rental at the airfield. */
  canBoard(v: GameVehicle): boolean {
    const f = v.ctrl.flight;
    if (!f) return true;
    const G = this.G;
    if (G.outskirts?.zone === 'airfield' && G.regionWeather.active === 'densefog') { G.hud.toast(bi('Dense fog: flights are grounded until it lifts (it clears by about 8:30).', '짙은 안개: 걷힐 때까지 비행이 금지돼요 (8시 30분쯤 걷혀요).'), 3200); return false; }
    if (G.outskirts?.zone !== 'airfield') return true;       // an aircraft you have already flown away is yours to use
    const fee = G.scaled(RENT[f], 0.5);
    if (!G.pay(fee)) { G.hud.toast(bi(`Rental: $${fee}`, `대여료 $${fee}`), 2200); return false; }
    G.hud.toast(bi(`Rented the ${f === 'plane' ? 'plane' : 'helicopter'} for $${fee}.  W/S ${f === 'plane' ? 'throttle' : 'forward/back'}, Shift climb, Space descend. ${f === 'plane' ? 'Take off above 100 km/h.' : ''}`, `${f === 'plane' ? '비행기' : '헬기'} 대여 $${fee}.  W/S ${f === 'plane' ? '가속' : '전진/후진'}, Shift 상승, Space 하강. ${f === 'plane' ? '시속 100km 넘으면 이륙해요.' : ''}`), 5200);
    return true;
  }

  /** Is this aircraft up in the air? (you cannot step out) */
  aloft(v: GameVehicle): boolean { return !!v.ctrl.flight && v.ctrl.position.y > 1.2; }

  markers(): { x: number; z: number; color: string }[] {
    const G = this.G;
    if (G.driving && G.driving.ctrl.flight && !G.onFoot) return [];
    return this.craft.map((v) => ({ x: v.x, z: v.z, color: '#7ab6d8' }));
  }

  update(dt: number): void {
    const G = this.G;
    this.cool = Math.max(0, this.cool - dt);
    const d = G.driving && !G.onFoot ? G.driving : null;
    const f = d?.ctrl.flight ?? null;
    if (d && f) {
      const c = d.ctrl, alt = Math.round(c.position.y);
      if (alt > 1 && G.state === 'play' && !G.regionJobs.run && !G.gigs.active) {
        G.hud.showGig(true, bi(f === 'plane' ? 'FLIGHT' : 'HELICOPTER', f === 'plane' ? '비행' : '헬기'), bi(`Altitude ${alt} m`, `고도 ${alt} m`), `${Math.round(Math.abs(c.forwardSpeed) * 3.6)}km/h`);
        this.hudOn = true;
      } else if (this.hudOn) { G.hud.showGig(false); this.hudOn = false; }
      const last = this.seq.get(d) ?? c.touchSeq;
      if (c.touchSeq !== last) {
        this.seq.set(d, c.touchSeq);
        this.landed(d);
      }
    } else if (this.hudOn) { G.hud.showGig(false); this.hudOn = false; }
  }

  private landed(v: GameVehicle): void {
    const G = this.G, c = v.ctrl, t = c.touch;
    this.landings++;
    if (t.peak < 30 || this.cool > 0) return;
    const reg = G.outskirts?.region;
    let base = 40, en = 'Landing', ko = '착륙';
    if (reg?.id === 'airfield') {
      const onRwy = c.flight === 'plane' && Math.abs(t.z - 565) < 21 && t.x > 790 && t.x < 1450;
      const onPad = c.flight === 'heli' && Math.hypot(t.x - 840, t.z - 330) < 15;
      if (onRwy) { base = 200; en = 'Perfect runway landing'; ko = '완벽한 활주로 착륙'; }
      else if (onPad) { base = 160; en = 'Perfect helipad landing'; ko = '완벽한 헬기장 착륙'; }
      else { base = 70; en = 'Airfield landing'; ko = '공항 착륙'; }
    }
    this.cool = 45;
    const cash = G.scaled(base, 0.5);
    G.addCash(cash, 'other'); G.progress.add('quests'); G.audio.cash();
    const f = (G.save.flags ??= {}); f.landings = (f.landings ?? 0) + 1; G.saveDirty = true;
    G.popups.spawn(t.x, 3.4, t.z, bi(`${en}! +$${cash}`, `${ko}! +$${cash}`), '#7ab6d8');
  }
}
