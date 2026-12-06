import * as THREE from 'three';
import { bi } from './i18n';
import type { Game } from './game';
import type { WeatherKind } from './weather';
import { rand01 } from './rng';

export interface RegionLook { dim: number; fog: number; grey: number; rain: number; grip: number; snow: number }
/** What the regional weather asks the sky to do (main.ts hands it to `Weather` every frame). */
export interface RegionWx { look: RegionLook | null; kind: WeatherKind | null }

type Active = 'none' | 'sandstorm' | 'squall' | 'densefog';
const SAND: RegionLook = { dim: 0.35, fog: 1.8, grey: 0.1, rain: 0, grip: 0.9, snow: 0 };
const SQUALL: RegionLook = { dim: 0.4, fog: 0.8, grey: 0.6, rain: 1.2, grip: 0.86, snow: 0 };
const FOG: RegionLook = { dim: 0.2, fog: 3.0, grey: 0.5, rain: 0, grip: 0.95, snow: 0 };
const SAND_TINT = new THREE.Color(0xd9a15a), HEAT_TINT = new THREE.Color(0xffd08a), WHITE = new THREE.Color(0xffffff);
const NP = 260;

/**
 * Regional weather that overrides the global sky only while you are in that region:
 *  - Redrock Desert: a sandstorm now and then (orange haze, thick fog, a little less grip), and a midday heat wave that slowly
 *    drains a walker's health down to half until they reach the oasis or get in a car;
 *  - Eastfield Airfield: dense fog every morning (flights are grounded until it lifts);
 *  - Coral Isles: tropical squalls (rain, wet ground, slippery roads) that blow through for about a minute.
 */
export class RegionWeather {
  active: Active = 'none';
  heat = false;
  private left = 0;
  private desertT = 100;
  private islesT = 140;
  private sand: THREE.Points;
  private spos = new Float32Array(NP * 3);
  private t = 0;
  private tinted = false;
  private told = '';

  constructor(private G: Game) {
    for (let i = 0; i < NP; i++) { this.spos[i * 3] = rand01() * 80 - 40; this.spos[i * 3 + 1] = 0.4 + rand01() * 9; this.spos[i * 3 + 2] = rand01() * 80 - 40; }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.spos, 3));
    this.sand = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xe9c88a, size: 0.5, transparent: true, opacity: 0.75, depthWrite: false, sizeAttenuation: true }));
    this.sand.frustumCulled = false; this.sand.visible = false;
    G.scene.add(this.sand);
  }

  private say(id: string, en: string, ko: string): void { if (this.told !== id) { this.told = id; this.G.hud.toast(bi(en, ko), 3200); } }

  /** Start an event right now (also used by the tests). */
  force(kind: Exclude<Active, 'none'>): void { this.active = kind; this.left = kind === 'sandstorm' ? 85 : kind === 'squall' ? 60 : 1e9; }

  private end(): void { this.active = 'none'; this.left = 0; }

  update(dt: number): void {
    const G = this.G, zone = G.outskirts?.zone;
    this.t += dt;
    const raw = G.rawWeather === 'clear', hr = G.clock.hour;
    // leaving the region ends its weather
    const want: Active | null = zone === 'desert' ? 'sandstorm' : zone === 'isles' ? 'squall' : zone === 'airfield' ? 'densefog' : null;
    if (this.active !== 'none' && this.active !== want) this.end();
    if (zone === 'desert') {
      this.desertT -= dt;
      if (this.active === 'sandstorm') { this.left -= dt; if (this.left <= 0) { this.end(); G.hud.toast(bi('The sandstorm blows over.', '모래폭풍이 지나갔어요.'), 2400); } }
      else if (this.desertT <= 0 && raw) { this.desertT = 240 + rand01() * 180; this.force('sandstorm'); this.say('sand', 'A sandstorm rolls in! Visibility is low.', '모래폭풍이 몰려와요! 시야가 나빠요.'); this.told = ''; }
    } else if (zone === 'isles') {
      this.islesT -= dt;
      if (this.active === 'squall') { this.left -= dt; if (this.left <= 0) { this.end(); G.hud.toast(bi('The squall has passed.', '스콜이 지나갔어요.'), 2400); } }
      else if (this.islesT <= 0 && raw) { this.islesT = 200 + rand01() * 120; this.force('squall'); G.hud.toast(bi('A tropical squall! Rain is coming down.', '열대 스콜이에요! 비가 쏟아져요.'), 3000); }
    } else if (zone === 'airfield') {
      const fog = hr >= 5 && hr < 8.5 && (raw || this.active === 'densefog');
      if (fog && this.active === 'none') { this.force('densefog'); this.say('fog', 'Dense morning fog: flights are grounded until it lifts.', '아침 안개가 짙어요: 안개가 걷힐 때까지 비행이 금지돼요.'); }
      else if (!fog && this.active === 'densefog') { this.end(); this.told = ''; G.hud.toast(bi('The fog has lifted.', '안개가 걷혔어요.'), 2400); }
    }
    // the midday heat in the desert
    this.heat = zone === 'desert' && hr >= 11 && hr < 16 && raw && this.active !== 'sandstorm';
    if (this.heat && G.onFoot && G.state === 'play' && !G.inside) {
      const stop = G.world.out?.regions.find((r) => r.id === 'desert')?.places.find((p) => p.en === 'Dusty Oasis');
      const near = stop && Math.hypot(stop.x - G.focusX, stop.z - G.focusZ) < 30;
      const pl = G.humans.player;
      if (!near && pl.hp > pl.maxHp * 0.5) { pl.hp = Math.max(pl.maxHp * 0.5, pl.hp - dt * 1.2); this.say('heat', 'Heat wave! You are losing strength. Head for the Dusty Oasis or get into a car.', '폭염이에요! 힘이 빠져요. 더스티 오아시스로 가거나 차에 타세요.'); }
    } else if (!this.heat && this.told === 'heat') this.told = '';
    // what the sky should do
    const look = this.active === 'sandstorm' ? SAND : this.active === 'squall' ? SQUALL : this.active === 'densefog' ? FOG : null;
    G.regionWx.look = look; G.regionWx.kind = this.active === 'squall' ? 'rain' : this.active === 'densefog' ? 'fog' : null;
    // haze tint
    if (this.active === 'sandstorm') { G.env.setDistrict(SAND_TINT, 0.85, 2.2); this.tinted = true; }
    else if (this.heat) { G.env.setDistrict(HEAT_TINT, 0.3, 1); this.tinted = true; }
    else if (this.tinted) { G.env.setDistrict(WHITE, 0, 1); this.tinted = false; }
    // blowing sand
    const storm = this.active === 'sandstorm';
    this.sand.visible = storm;
    if (storm) {
      for (let i = 0; i < NP; i++) {
        const o = i * 3;
        const bx = (i * 37.1) % 80, bz = (i * 91.7) % 80;
        this.spos[o] = G.focusX - 40 + ((this.t * 26 + bx) % 80);   // streaming past on the wind
        this.spos[o + 1] = 0.4 + ((i * 13.3) % 9);
        this.spos[o + 2] = G.focusZ - 40 + ((bz + Math.sin(this.t + i) * 3 + 80) % 80);
      }
      this.sand.geometry.attributes.position.needsUpdate = true;
    }
  }
}
