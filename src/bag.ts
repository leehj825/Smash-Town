import type { Game } from './game';
import { bi } from './i18n';
import { GUNS } from './guns';
import { GEAR, type GearId } from './gear';
import { SLOTS, SLOT_ITEMS, SLOT_NAME, isGun, itemInfo, weaponIndex, type ItemId, type SlotId } from './loadout';

/** Rooms where G / the BAG button opens the bag (in the other rooms G belongs to the counter). */
const KEY_ROOMS = ['home', 'garage'];

/**
 * The bag: everything you own on one screen, slot by slot, with ammunition and upgrades, plus food and armour. Time slows while it is
 * open. G or the BAG button opens it; holding a slot button does too.
 */
export class Bag {
  open = false;
  private el: HTMLElement | null = null;

  constructor(private game: Game) {}

  /** Each frame, outdoors and indoors. */
  update(): void {
    const G = this.game;
    if (G.state !== 'play') { this.close(); return; }
    if (!G.input.wasPressed('KeyG')) return;
    if (this.open) this.close();
    else if (!G.inside || KEY_ROOMS.includes(G.inside.id)) this.show();
  }

  show(): void {
    const G = this.game;
    if (G.state !== 'play' || this.open) return;
    if (!this.el) { this.el = document.createElement('div'); this.el.id = 'bag'; document.body.appendChild(this.el); }
    this.render();
    this.el.classList.add('open');
    this.open = true;
    G.timeScale = 0.15;
    try { document.exitPointerLock?.(); } catch { /* optional */ }
  }

  close(): void {
    if (!this.open) return;
    this.el?.classList.remove('open');
    this.open = false;
    this.game.timeScale = 1;
  }

  private button(cls: string, icon: string, name: string, sub: string, onTap: () => void): HTMLButtonElement {
    const b = document.createElement('button');
    b.className = cls;
    b.innerHTML = `<i>${icon}</i><span>${name}</span><small>${sub}</small>`;
    b.addEventListener('click', (e) => { e.preventDefault(); onTap(); });
    return b;
  }

  private row(title: string): { row: HTMLElement; items: HTMLElement } {
    const row = document.createElement('div');
    row.className = 'bag-row';
    const h = document.createElement('h4');
    h.textContent = title;
    const items = document.createElement('div');
    items.className = 'bag-items';
    row.append(h, items);
    return { row, items };
  }

  /** The line under an item: rounds (magazine / spare) and upgrades for a gun, how many for a tool. */
  private detail(id: ItemId): string {
    const G = this.game;
    if (isGun(id)) {
      const stars = G.guns.up[id][0] + G.guns.up[id][1];
      return `${G.guns.mag[id]}/${GUNS[id].infinite ? '∞' : G.guns.reserve[id]}${stars ? ` ★${stars}` : ''}`;
    }
    return weaponIndex(id) < 0 ? `×${G.gear.count(id as GearId)}` : '';
  }

  private render(): void {
    const G = this.game, L = G.loadout;
    const panel = document.createElement('div');
    panel.className = 'bag-panel';
    const head = document.createElement('div');
    head.className = 'bag-head';
    const title = document.createElement('b');
    title.textContent = bi('BAG', '가방');
    const note = document.createElement('small');
    note.textContent = L.canChangeGuns() ? bi('You can take any gun out of storage here', '여기서는 보관한 총을 꺼낼 수 있어요') : bi('Stored guns: change at home, the garage or the gun shop', '보관한 총은 집·차고·총기 상점에서 바꿔요');
    const x = document.createElement('button');
    x.className = 'bag-close';
    x.textContent = '✕';
    x.setAttribute('aria-label', bi('Close', '닫기'));
    x.addEventListener('click', (e) => { e.preventDefault(); this.close(); });
    head.append(title, note, x);
    panel.appendChild(head);

    for (const slot of SLOTS) {
      const { row, items } = this.row(bi(...SLOT_NAME[slot]));
      for (const id of SLOT_ITEMS[slot]) {
        if (!L.has(id)) continue;
        const info = itemInfo(id), inSlot = L.item(slot) === id;
        const stored = isGun(id) && slot !== 'util' && !inSlot;
        const b = this.button('bag-item', info.icon, bi(info.en, info.ko), `${stored ? '\u{1F3E0} ' : ''}${this.detail(id)}`, () => this.pick(slot, id));
        b.dataset.item = id;
        b.classList.toggle('sel', inSlot);
        b.classList.toggle('stored', stored && !L.canChangeGuns());
        items.appendChild(b);
      }
      if (!items.childElementCount) items.textContent = bi('Buy one at the gun shop', '총기 상점에서 살 수 있어요');
      panel.appendChild(row);
    }

    const { row, items } = this.row(bi('Heal', '회복'));
    for (const id of ['donut', 'vest'] as const) {
      const d = GEAR.find((g) => g.id === id)!;
      const b = this.button('bag-item bag-heal', d.icon, bi(d.en, d.ko), `×${G.gear.count(id)}`, () => { G.gear.quick(id); this.close(); });
      b.dataset.gear = id;
      b.classList.toggle('stored', G.gear.count(id) <= 0);
      items.appendChild(b);
    }
    panel.appendChild(row);
    this.el!.replaceChildren(panel);
  }

  /** At a place with storage you are packing: the bag stays open. Elsewhere you are picking what to use now. */
  private pick(slot: SlotId, id: ItemId): void {
    const G = this.game;
    if (!G.loadout.choose(id)) return;
    if (G.inside && G.loadout.canChangeGuns()) { this.render(); return; }
    this.close();
    G.loadout.draw(slot, false);
  }
}
