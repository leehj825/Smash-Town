import * as THREE from 'three';
import { Beacon } from './beacon';
import { bi } from './i18n';
import type { Game } from './game';
import { rand01 } from './rng';

export type DiveHit = { i: number; x: number; z: number };
const AIR = 45;

/**
 * Coral Isles adventure: reef dives. Press F at a dive flag on a beach to slip under the sea for 45 seconds of air and
 * swim over glowing corals to collect them (8 per reef). Each coral pays; clearing a reef earns a bonus; the Wreck Cove dive
 * also hides the sunken captain's chest. Surfacing puts you back on the beach. (Fishing from a boat lives in fishing.ts.)
 */
export class IsleAdventure {
  readonly group = new THREE.Group();
  private beacons: Beacon[] = [];
  private tint: HTMLDivElement;
  dive: { i: number; left: number; got: number; pts: { x: number; z: number; mesh: THREE.Mesh; taken: boolean; chest: boolean }[] } | null = null;
  private t = 0;
  total = 0;

  constructor(private G: Game) {
    G.scene.add(this.group);
    this.tint = document.createElement('div');
    this.tint.id = 'dive-tint';
    this.tint.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:3;display:none;background:radial-gradient(circle at 50% 50%, rgba(40,160,230,.18) 30%, rgba(8,70,140,.55) 100%)';
    document.body.appendChild(this.tint);
    this.total = (G.save.flags ?? {}).coral ?? 0;
    for (const d of this.dives) { const b = new Beacon(0x35e0ff, 2.6); b.setPosition(d.x, d.z); this.group.add(b.group); this.beacons.push(b); }
  }

  private get dives() { return this.G.world.out?.regions.find((r) => r.id === 'isles')?.dives ?? []; }
  get diving(): boolean { return !!this.dive; }

  near(): DiveHit | null {
    const G = this.G;
    if (this.dive || G.inside || !G.onFoot || G.outskirts?.zone !== 'isles') return null;
    const p = G.humans.player;
    for (let i = 0; i < this.dives.length; i++) if (Math.hypot(this.dives[i].x - p.x, this.dives[i].z - p.z) < 3.6) return { i, x: this.dives[i].x, z: this.dives[i].z };
    return null;
  }

  prompt(h: DiveHit): string {
    const d = this.dives[h.i];
    return bi(`[F] Dive: ${d.en} (${AIR} s of air)`, `[F] 다이빙: ${d.ko} (공기 ${AIR}초)`);
  }

  act(h: DiveHit): void {
    const G = this.G, d = this.dives[h.i], reg = G.world.out?.regions.find((r) => r.id === 'isles');
    if (!reg || G.stars > 0) { G.hud.toast(bi('Not with the police around!', '경찰이 있을 땐 안 돼요!'), 2000); return; }
    const pts: NonNullable<typeof this.dive>['pts'] = [];
    const mk = (x: number, z: number, chest: boolean): void => {
      const mesh = new THREE.Mesh(chest ? new THREE.BoxGeometry(1.2, 0.8, 0.8) : new THREE.OctahedronGeometry(0.55), new THREE.MeshStandardMaterial({ color: chest ? 0xffc83a : [0xff7fb0, 0xff9a3d, 0xb084ff, 0x35e0ff][pts.length % 4], emissive: chest ? 0xb07a10 : 0x552244, roughness: 0.5 }));
      mesh.position.set(x, 0.75, z); this.group.add(mesh); pts.push({ x, z, mesh, taken: false, chest });
    };
    for (let tries = 0; tries < 200 && pts.filter((q) => !q.chest).length < 8; tries++) {
      const a = rand01() * Math.PI * 2, r = Math.sqrt(rand01()) * d.reef.r;
      const x = d.reef.x + Math.cos(a) * r, z = d.reef.z + Math.sin(a) * r;
      if (reg.land && reg.land(x, z)) continue;
      if (pts.some((q) => Math.hypot(q.x - x, q.z - z) < 4)) continue;
      mk(x, z, false);
    }
    if (d.chest) mk(d.reef.x, d.reef.z, true);
    this.dive = { i: h.i, left: AIR, got: 0, pts };
    const p = G.humans.player, dd = Math.hypot(d.x - d.reef.x, d.z - d.reef.z) || 1;
    p.x = d.reef.x + ((d.x - d.reef.x) / dd) * d.reef.r * 0.85; p.z = d.reef.z + ((d.z - d.reef.z) / dd) * d.reef.r * 0.85;

    G.hud.toast(bi(`Diving! Swim to the glowing corals - ${AIR} seconds of air.${d.chest ? ' The captain\'s chest is here somewhere...' : ''}`, `잠수! 반짝이는 산호를 모으세요 - 공기 ${AIR}초.${d.chest ? ' 선장의 보물상자도 여기 어딘가에...' : ''}`), 4200);
  }

  markers(): { x: number; z: number; color: string }[] {
    const m: { x: number; z: number; color: string }[] = [];
    if (this.dive) { for (const q of this.dive.pts) if (!q.taken) m.push({ x: q.x, z: q.z, color: q.chest ? '#ffd23a' : '#ff7fb0' }); return m; }
    if (this.G.outskirts?.zone === 'isles') for (const d of this.dives) m.push({ x: d.x, z: d.z, color: '#35e0ff' });
    return m;
  }

  private surface(): void {
    const G = this.G, dv = this.dive;
    if (!dv) return;
    const d = this.dives[dv.i];
    for (const q of dv.pts) { this.group.remove(q.mesh); q.mesh.geometry.dispose(); }
    this.dive = null; this.tint.style.display = 'none'; G.hud.showGig(false);
    const p = G.humans.player; p.x = d.x; p.z = d.z + 1.5;
    const f = (G.save.flags ??= {});
    let cash = dv.pts.filter((q) => q.taken && !q.chest).length * 28, chest = 0;
    const all = dv.got >= 8;
    if (all) cash += 120;
    if (dv.pts.some((q) => q.taken && q.chest)) { chest = f.wreckChest ? 80 : 450; f.wreckChest = 1; }
    cash = G.scaled(cash + chest, 0.5);
    if (cash > 0) {
      G.addCash(cash, 'other'); G.audio.cash(); G.progress.add('quests');
      G.popups.spawn(p.x, 3.2, p.z, bi(`Surfaced: ${dv.got} corals${chest ? ' + chest' : ''}${all ? ' (reef cleared!)' : ''} +$${cash}`, `수면 위로: 산호 ${dv.got}개${chest ? ' + 보물상자' : ''}${all ? ' (산호초 정복!)' : ''} +$${cash}`), '#35e0ff');
    } else G.hud.toast(bi('You came up empty-handed.', '빈손으로 올라왔어요.'), 2200);
    f.coral = (f.coral ?? 0) + dv.got; this.total = f.coral; G.saveDirty = true; G.flushSave();
  }

  update(dt: number): void {
    const G = this.G;
    this.t += dt;
    const isles = G.outskirts?.zone === 'isles';
    this.group.visible = isles || !!this.dive;
    for (const b of this.beacons) { b.update(dt); b.visible = isles && !this.dive; }
    const dv = this.dive;
    if (!dv) { this.tint.style.display = 'none'; return; }
    if (!isles || G.state !== 'play' || G.inside || !G.onFoot || G.stars > 0) { this.surface(); return; }
    this.tint.style.display = 'block';
    dv.left -= dt;
    const p = G.humans.player;
    for (const q of dv.pts) {
      if (q.taken) continue;
      q.mesh.position.y = 0.75 + Math.sin(this.t * 2.4 + q.x) * 0.18; q.mesh.rotation.y += dt * 1.2;
      if (Math.hypot(q.x - p.x, q.z - p.z) < 2.4) {
        q.taken = true; q.mesh.visible = false; if (!q.chest) dv.got++;
        G.audio.tink(); G.popups.spawn(q.x, 2.2, q.z, q.chest ? bi('The captain\'s chest!', '선장의 보물상자!') : bi(`Coral ${dv.got}/8`, `산호 ${dv.got}/8`), q.chest ? '#ffd23a' : '#ff7fb0');
      }
    }
    G.hud.showGig(true, bi('DIVING', '다이빙'), bi(`Coral ${dv.got}/8`, `산호 ${dv.got}/8`), `${Math.max(0, Math.ceil(dv.left))}s`);
    const chestLeft = dv.pts.some((q) => q.chest && !q.taken);
    if (dv.left <= 0 || (dv.got >= 8 && !chestLeft)) this.surface();
  }
}
