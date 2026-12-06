import * as THREE from 'three';
import { CarController } from './carController';
import { bi } from './i18n';
import type { Game } from './game';
import { rand01 } from './rng';

const N = 140;
const PASS = { x0: -1010, x1: -880 };

/**
 * The country's own night and weather:
 *  - fireflies drift over the fields after dark (not in rain),
 *  - a mist lies on Mirror Lake at night and at dawn,
 *  - in the rain the country roads are muddy (less grip), and in snow the Pine Pass is slippery (much less grip; the city roads are unaffected).
 */
export class CountryAtmos {
  private flies: THREE.Points;
  private fpos = new Float32Array(N * 3);
  private fseed = new Float32Array(N);
  private mist: THREE.Mesh[] = [];
  private t = 0;
  /** Current road multiplier (for the tests / the HUD). */
  roadMul = 1;
  private told = '';
  fliesShown = 0;
  mistOpacity = 0;

  constructor(private G: Game) {
    for (let i = 0; i < N; i++) this.fseed[i] = rand01() * 100;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.fpos, 3));
    this.flies = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xd8ff6a, size: 0.55, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true }));
    this.flies.frustumCulled = false; this.flies.visible = false;
    G.scene.add(this.flies);
    const out = G.world.out;
    const lake = out?.waters.find((w) => w.r > 40);
    if (lake) for (let k = 0; k < 3; k++) {
      const m = new THREE.Mesh(new THREE.CircleGeometry(lake.r * (0.9 - k * 0.15), 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xdfeaf2, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
      m.position.set(lake.x, 0.5 + k * 0.45, lake.z); m.visible = false; m.renderOrder = 3;
      G.scene.add(m); this.mist.push(m);
    }
  }

  private say(id: string, en: string, ko: string): void { if (this.told !== id) { this.told = id; this.G.hud.toast(bi(en, ko), 2600); } }

  update(dt: number): void {
    const G = this.G;
    this.t += dt;
    const country = G.outskirts?.zone === 'country' && !G.inside;
    const kind = G.weatherKind, rain = kind === 'rain' || kind === 'storm', snow = kind === 'snow';
    // roads
    let mul = 1;
    if (country) {
      const inPass = G.focusX > PASS.x0 && G.focusX < PASS.x1;
      if (snow && inPass) { mul = 0.5; this.say('snow', 'The snowy pass is slippery!', '눈 덮인 고개가 미끄러워요!'); }
      else if (rain) { mul = 0.8; this.say('mud', 'The country roads are muddy.', '시골길이 진흙투성이예요.'); }
      else this.told = '';
    } else this.told = '';
    this.roadMul = mul; CarController.roadMul = mul;
    // fireflies
    const night = G.env.night;
    const show = country && night > 0.5 && !rain && !snow && kind !== 'storm';
    const mat = this.flies.material as THREE.PointsMaterial;
    this.flies.visible = show; this.fliesShown = show ? N : 0;
    if (show) {
      mat.opacity = Math.min(0.9, (night - 0.5) * 2) * (0.6 + 0.4 * Math.sin(this.t * 3));
      for (let i = 0; i < N; i++) {
        const s = this.fseed[i];
        // fixed slots in a 90 m square around the player that wrap as you move, drifting a little
        const bx = ((s * 37.1) % 90) - 45, bz = ((s * 91.7) % 90) - 45;
        const wx = Math.floor((G.focusX - bx + 45) / 90) * 90 + bx, wz = Math.floor((G.focusZ - bz + 45) / 90) * 90 + bz;
        this.fpos[i * 3] = wx + Math.sin(this.t * 0.7 + s) * 3;
        this.fpos[i * 3 + 1] = 0.8 + (Math.sin(this.t * 0.9 + s * 2) * 0.5 + 0.5) * 2.4;
        this.fpos[i * 3 + 2] = wz + Math.cos(this.t * 0.6 + s * 1.3) * 3;
      }
      this.flies.geometry.attributes.position.needsUpdate = true;
    }
    // lake mist: night and the hours before and after dawn
    const hr = G.clock.hour;
    const dawn = hr >= 4 && hr < 8 ? 1 - Math.abs(hr - 6) / 2 : 0;
    const want = country && !rain ? Math.max(night * 0.8, dawn) * 0.3 : 0;
    this.mistOpacity += (want - this.mistOpacity) * Math.min(1, dt * 0.8);
    this.mist.forEach((m, k) => {
      m.visible = this.mistOpacity > 0.01;
      (m.material as THREE.MeshBasicMaterial).opacity = this.mistOpacity * (1 - k * 0.25);
      m.rotation.y = this.t * 0.02 * (k + 1);
    });
  }
}
