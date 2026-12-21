import * as THREE from 'three';
import type { Game } from './game';
import type { Choice } from './choices';
import { paletteMaterial } from './geo';
import { dogGeometry } from './animals';
import { bi } from './i18n';
import { rand01 } from './rng';

export const PET_PRICE = 300;

/**
 * Your dog. Adopt one on the phone ($300, or free when you bring a lost puppy home). It trots after you on foot (it waits out of sight while you drive
 * or are indoors), digs up a little cash now and then, growls when a gang is close, and likes to be petted (F beside it).
 */
export class Pet {
  private mesh: THREE.Mesh;
  private x = 0; private z = 0; private heading = 0;
  private dig = 100;
  private growlT = 0;
  private petT = 0;
  private t = 0;
  /** Cash dug up so far (for the tests). */
  dug = 0;

  constructor(private game: Game) {
    this.mesh = new THREE.Mesh(dogGeometry(), paletteMaterial({ color: 0xd9a066 }));
    this.mesh.visible = false; this.mesh.castShadow = true; this.mesh.scale.setScalar(1.15);
    game.scene.add(this.mesh);
  }

  get owned(): boolean { return !!this.game.save.flags?.pet; }
  get shown(): boolean { return this.mesh.visible; }
  /** Where it is (for the tests). */
  get at(): { x: number; z: number } { return { x: this.x, z: this.z }; }

  adopt(free = false): boolean {
    const G = this.game;
    if (this.owned) { G.hud.toast(bi('You already have a dog.', '이미 강아지가 있어요.'), 2000); return false; }
    if (!free && !G.pay(PET_PRICE)) return false;
    (G.save.flags ??= {}).pet = 1; G.saveDirty = true;
    const p = G.humans.player;
    this.x = p.x + 1.5; this.z = p.z + 1.5; this.dig = 90;
    G.audio.cash();
    G.hud.toast(bi('You adopted a dog! It follows you and digs up treasure. Pet it with F.', '강아지를 입양했어요! 따라다니며 보물을 찾아요. F로 쓰다듬어 주세요.'), 3600);
    return true;
  }

  private near(): boolean {
    const G = this.game, p = G.humans.player;
    return this.owned && G.onFoot && !G.inside && this.mesh.visible && Math.hypot(this.x - p.x, this.z - p.z) < 2.6;
  }

  option(): Choice | null {
    if (!this.near() || this.petT > 0) return null;
    return { label: bi('Pet your dog', '강아지 쓰다듬기'), run: () => {
      this.petT = 20; this.dig = Math.max(15, this.dig - 25);
      this.game.popups.spawn(this.x, 1.8, this.z, '\u2764 Woof!', '#ff7aa8');
      this.game.audio.tink();
    } };
  }

  update(dt: number): void {
    const G = this.game;
    this.t += dt; this.petT = Math.max(0, this.petT - dt);
    const show = this.owned && G.state === 'play' && G.onFoot && !G.inside;
    this.mesh.visible = show;
    if (!show) return;
    const p = G.humans.player;
    let d = Math.hypot(p.x - this.x, p.z - this.z);
    if (d > 45) { this.x = p.x - 2; this.z = p.z - 2; d = 2.8; }
    if (d > 2.4) {
      const a = Math.atan2(p.x - this.x, p.z - this.z);
      let diff = a - this.heading; while (diff > Math.PI) diff -= Math.PI * 2; while (diff < -Math.PI) diff += Math.PI * 2;
      this.heading += diff * Math.min(1, dt * 8);
      const sp = Math.min(7.5, 2 + d);
      this.x += Math.sin(this.heading) * sp * dt; this.z += Math.cos(this.heading) * sp * dt;
    }
    this.mesh.position.set(this.x, p.y + (d > 2.4 ? Math.abs(Math.sin(this.t * 14)) * 0.07 : 0), this.z);
    this.mesh.rotation.y = this.heading;
    // it digs something up now and then (only while you walk about)
    if (p.speed > 0.5 && G.stars === 0) this.dig -= dt;
    if (this.dig <= 0) {
      this.dig = 110 + rand01() * 70;
      const v = G.scaled(20 + Math.floor(rand01() * 40), 0.4);
      this.dug += v;
      G.addCash(v, 'other');
      G.popups.spawn(this.x, 1.8, this.z, bi(`Dug up $${v}!`, `땅에서 $${v} 발견!`), '#ffe14d');
      G.audio.cash();
    }
    // it growls at gangs close by
    this.growlT -= dt;
    if (this.growlT <= 0 && G.stars === 0) {
      const g = G.humans.gangMembers().find((m) => !m.ko && Math.hypot(m.x - this.x, m.z - this.z) < 28);
      if (g) { this.growlT = 25; G.popups.spawn(this.x, 1.8, this.z, 'Grrr!', '#ff9a7a'); G.hud.toast(bi('Your dog growls: gang members nearby!', '강아지가 으르렁거려요: 근처에 갱단이 있어요!'), 2200); }
    }
  }
}
