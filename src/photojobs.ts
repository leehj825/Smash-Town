import * as THREE from 'three';
import type { Game } from './game';
import { bi } from './i18n';
import { rand01 } from './rng';

/**
 * Photo jobs from the phone: somebody wants a picture of a shop in town. Walk within sight of it, open photo mode (H, then Enter) with the shop on
 * screen, and the picture pays. Only one job at a time, and the client wants a different shop each time.
 */
export class PhotoJobs {
  private job: { id: string; en: string; ko: string; x: number; z: number } | null = null;
  private last = '';
  /** Jobs done (for the tests). */
  done = 0;

  constructor(private game: Game) {}

  get active(): { x: number; z: number; label: string } | null { const j = this.job; return j ? { x: j.x, z: j.z, label: bi(j.en, j.ko) } : null; }
  markers(): { x: number; z: number; color: string; flash: boolean }[] { return this.job ? [{ x: this.job.x, z: this.job.z, color: '#ff7aa8', flash: true }] : []; }

  start(): boolean {
    const G = this.game;
    if (this.job) { G.hud.toast(`${bi('Photo job', '사진 의뢰')}: ${bi(this.job.en, this.job.ko)} (${bi('pink marker', '분홍 마커')})`, 2600); return false; }
    const rooms = G.interiors.rooms.filter((r) => !r.story && r.door && r.id !== this.last && Math.hypot(r.door.x - G.focusX, r.door.z - G.focusZ) > 25 && Math.hypot(r.door.x - G.focusX, r.door.z - G.focusZ) < 220);
    if (!rooms.length) { G.hud.toast(bi('No photo jobs right now.', '지금은 사진 의뢰가 없어요.'), 2000); return false; }
    const r = rooms[Math.floor(rand01() * rooms.length)];
    this.job = { id: r.id, en: r.en, ko: r.ko, x: r.door.x, z: r.door.z };
    this.last = r.id;
    G.hud.toast(bi(`Photo job: take a picture of ${r.en} (pink marker). Photo mode: H, then Enter.`, `사진 의뢰: ${r.ko} 사진을 찍어 주세요 (분홍 마커). 사진 모드: H, 그다음 Enter.`), 4400);
    return true;
  }

  cancel(): void { this.job = null; }

  /** Called when a picture is saved: does it show the shop? */
  onPhoto(cam: THREE.Camera): boolean {
    const j = this.job, G = this.game;
    if (!j) return false;
    const v = new THREE.Vector3(j.x, 2, j.z);
    if (v.distanceTo(cam.position) > 55) { G.hud.toast(bi('Too far: get closer to the shop for the picture.', '너무 멀어요: 가게에 더 가까이 가서 찍으세요.'), 2200); return false; }
    v.project(cam);
    if (!(v.z < 1 && Math.abs(v.x) < 0.9 && Math.abs(v.y) < 0.9)) { G.hud.toast(bi('The shop is not in the picture.', '사진에 가게가 안 나왔어요.'), 2200); return false; }
    const pay = G.scaled(150, 0.4);
    this.job = null; this.done++;
    G.addCash(pay, 'other'); G.reputation.add(j.x, j.z, 3); G.progress.add('quests');
    G.popups.spawn(j.x, 3, j.z, bi(`Great shot! +$${pay}`, `멋진 사진! +$${pay}`), '#ff7aa8');
    G.audio.cash();
    return true;
  }
}
