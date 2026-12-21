import * as THREE from 'three';
import type { Game } from './game';
import type { Room } from './interiors';
import { MeshBuilder, paletteMaterial } from './geo';
import { bi } from './i18n';
import { GUN_ORDER } from './guns';

export interface Decor { id: string; en: string; ko: string; price: number }
export const DECOR: Decor[] = [
  { id: 'rug', en: 'Golden rug', ko: '금빛 양탄자', price: 150 },
  { id: 'plant', en: 'Big house plant', ko: '큰 화분', price: 250 },
  { id: 'rack', en: 'Gun rack (shows your stored guns)', ko: '총 거치대 (보관 중인 총 전시)', price: 400 },
  { id: 'aquarium', en: 'Aquarium', ko: '어항', price: 900 },
  { id: 'neon', en: 'Neon sign', ko: '네온 간판', price: 1500 },
  { id: 'arcade', en: 'Arcade cabinet', ko: '오락기', price: 2500 },
];
/** Each piece of furniture makes a night's rest better: this much armour, up to the most a rest gives. */
const ARMOR_PER = 8, ARMOR_MAX = 50;

/**
 * Making your house your own: buy furniture with what you earn, see it in the room, and wake up with a little armour for it.
 * Open with the button on the screen (or L) while you are at home. Owned pieces are kept in the save's flags.
 */
export class HomeDecor {
  private mesh: THREE.Mesh | null = null;
  private button: HTMLElement | null = null;
  private panel: HTMLElement | null = null;
  open = false;

  constructor(private game: Game) {}

  owns(id: string): boolean { return !!this.game.save.flags?.['decor-' + id]; }
  get count(): number { return DECOR.filter((d) => this.owns(d.id)).length; }
  /** Armour a rest at home gives. */
  get comfort(): number { return Math.min(ARMOR_MAX, this.count * ARMOR_PER); }

  buy(id: string): boolean {
    const G = this.game, d = DECOR.find((q) => q.id === id);
    if (!d || this.owns(id) || !G.pay(d.price)) return false;
    (G.save.flags ??= {})['decor-' + id] = 1;
    G.saveDirty = true;
    G.audio.cash();
    if (G.inside?.id === 'home') this.refresh(G.inside);
    return true;
  }

  /** Rebuild the furniture (each time you walk in, and after buying). */
  refresh(room: Room): void {
    if (this.mesh) { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mesh = null; }
    if (!this.count) return;
    const b = new MeshBuilder();
    const ox = room.ox, oz = room.oz;
    if (this.owns('rug')) { b.box(3.8, 0.02, 2.8, ox, 0.025, oz + 0.6, 0xd8b23a); }
    if (this.owns('plant')) { b.cylinder(0.4, 0.3, 0.6, 8, ox + 2.4, 0.3, oz - 3.9, 0x8a5a33); b.add(new THREE.IcosahedronGeometry(0.65, 0), 0x3f9a4f, new THREE.Matrix4().makeTranslation(ox + 2.4, 1.15, oz - 3.9)); }
    if (this.owns('aquarium')) { b.box(0.8, 0.8, 1.8, ox - 5.8, 0.4, oz - 2.0, 0x3a3a44); b.box(0.7, 0.8, 1.7, ox - 5.8, 1.2, oz - 2.0, 0x5ec4ff); for (let i = 0; i < 4; i++) b.box(0.74, 0.1, 0.18, ox - 5.8, 1.0 + (i % 3) * 0.22, oz - 2.6 + i * 0.4, i % 2 ? 0xff8c3a : 0xffd23a); }
    if (this.owns('arcade')) { b.box(0.9, 1.6, 0.9, ox - 5.8, 0.8, oz + 0.2, 0x6b3fa0); b.box(0.1, 0.6, 0.7, ox - 5.34, 1.25, oz + 0.2, 0x7dffb0); b.box(0.95, 0.3, 0.95, ox - 5.8, 1.75, oz + 0.2, 0xff4d6d); }
    if (this.owns('neon')) { for (let i = 0; i < 5; i++) b.box(0.3, 0.55, 0.06, ox + 1.4 + i * 0.4, 3.0 + (i % 2) * 0.12, oz - 4.5, i % 2 ? 0xff4dd2 : 0x4dd2ff); }
    if (this.owns('rack')) {
      b.box(0.1, 1.7, 2.4, ox + 6.4, 1.7, oz - 0.6, 0x6b4a2e);
      const stored = this.game.guns.owned.filter((id) => !this.game.loadout.carriedGun(id));
      stored.slice(0, GUN_ORDER.length).forEach((_, i) => { const y = 2.4 - i * 0.28; b.box(0.08, 0.1, 1.2, ox + 6.3, y, oz - 0.6, 0x23252b); b.box(0.08, 0.22, 0.14, ox + 6.3, y - 0.12, oz - 0.2, 0x23252b); });
    }
    this.mesh = new THREE.Mesh(b.build(), paletteMaterial({ emissive: 0x111111, emissiveIntensity: 0.6 }));
    this.game.interiors.group.add(this.mesh);
  }

  show(): void {
    const G = this.game;
    if (G.inside?.id !== 'home' || G.state !== 'play') return;
    if (!this.panel) { this.panel = document.createElement('div'); this.panel.id = 'home-panel'; document.body.appendChild(this.panel); }
    this.open = true;
    this.render();
    this.panel.classList.add('open');
    try { document.exitPointerLock?.(); } catch { /* optional */ }
  }
  close(): void { this.open = false; this.panel?.classList.remove('open'); }

  private render(): void {
    const G = this.game, panel = this.panel!;
    const shelf = G.trophies.counts();
    panel.innerHTML = `<div class="home-box"><h3>${bi('MY HOUSE', '내 집')}</h3>
      <p>$${Math.floor(G.cash).toLocaleString('en-US')} · ${bi('Resting gives', '쉬면 방어력')} +${this.comfort}</p>
      <p>${bi('On the shelf', '선반')}: ★${shelf.stars} · \u{1F3C6}${shelf.cups} · ⚑${shelf.flags} · \u{1F3CD}${shelf.ramps}${shelf.statue ? ' · \u{1F5FF}' : ''} (${bi('golden stars found', '찾은 황금 별')} ${G.collectibles.count}/${G.collectibles.total})</p></div>`;
    const box = panel.firstElementChild as HTMLElement;
    const add = (text: string, sub: string, disabled: boolean, fn: () => void, id: string) => {
      const btn = document.createElement('button');
      btn.dataset.decor = id;
      btn.disabled = disabled;
      btn.innerHTML = `<span>${text}</span><small>${sub}</small>`;
      btn.addEventListener('click', fn);
      box.appendChild(btn);
    };
    for (const d of DECOR) add(bi(d.en, d.ko), this.owns(d.id) ? bi('in your house', '집에 있어요') : `$${d.price.toLocaleString('en-US')}`, this.owns(d.id), () => { this.buy(d.id); this.render(); }, d.id);
    add(bi('Gun storage (change guns)', '총 보관함 (총 바꾸기)'), bi('opens your bag', '가방을 열어요'), false, () => { this.close(); G.bag.show(); }, 'storage');
    add(bi('Close', '닫기'), '', false, () => this.close(), 'close');
  }

  /** While indoors: the button shows at home only. */
  update(): void {
    const G = this.game;
    const here = G.inside?.id === 'home' && G.state === 'play';
    if (!this.button && here) {
      this.button = document.createElement('button');
      this.button.id = 'btn-home';
      this.button.addEventListener('click', () => (this.open ? this.close() : this.show()));
      document.body.appendChild(this.button);
    }
    if (this.button) {
      this.button.hidden = !here;
      this.button.textContent = document.body.classList.contains('is-touch') ? bi('DECORATE', '꾸미기') : bi('[L] Decorate', '[L] 꾸미기');
    }
    if (!here) { if (this.open) this.close(); return; }
    if (G.input.wasPressed('KeyL')) { if (this.open) this.close(); else this.show(); }
  }
}
