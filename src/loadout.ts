import type { Game } from './game';
import { bi } from './i18n';
import { GUNS, GUN_ORDER, type GunId } from './guns';
import { GEAR, type GearId } from './gear';

export type SlotId = 'melee' | 'side' | 'main' | 'util';
export type MeleeId = 'fist' | 'bat' | 'baton';
export type ToolId = 'smoke' | 'c4' | 'spikes';
export type ItemId = MeleeId | GunId | ToolId;
export type LoadoutSave = Partial<Record<SlotId, ItemId>>;

export const SLOTS: SlotId[] = ['melee', 'side', 'main', 'util'];
export const SLOT_ITEMS: Record<SlotId, ItemId[]> = {
  melee: ['fist', 'bat', 'baton'],
  side: ['pistol', 'paint'],
  main: ['smg', 'shotgun', 'rocket'],
  util: ['grenade', 'smoke', 'c4', 'spikes'],
};
export const SLOT_NAME: Record<SlotId, [string, string]> = { melee: ['Melee', '근접'], side: ['Sidearm', '보조 총'], main: ['Main gun', '주 총'], util: ['Throw / tool', '투척·도구'] };
/** What to take when nothing was chosen (the first one you own). */
const PREFER: Record<SlotId, ItemId[]> = { melee: ['baton', 'bat', 'fist'], side: ['pistol', 'paint'], main: ['smg', 'shotgun', 'rocket'], util: ['grenade'] };
const MELEE: Record<MeleeId, { icon: string; en: string; ko: string }> = {
  fist: { icon: '\u270A', en: 'Fists', ko: '맨손' },
  bat: { icon: '\u26BE', en: 'Bat', ko: '배트' },
  baton: { icon: '\u{1F6E1}', en: 'Baton', ko: '경찰봉' },
};
/** Names that fit on a slot button. */
const SHORT: Partial<Record<ItemId, [string, string]>> = { rocket: ['Rocket', '로켓'], paint: ['Paint', '페인트볼'], grenade: ['Grenade', '수류탄'], smoke: ['Smoke', '연막'], c4: ['C4', 'C4'], spikes: ['Spikes', '스파이크'] };
/** Rooms where guns can be taken out of or put into storage. */
const STORAGE_ROOMS = ['home', 'garage', 'gun'];

export const isGun = (id: ItemId): id is GunId => (GUN_ORDER as string[]).includes(id);
export const slotOf = (id: ItemId): SlotId => SLOTS.find((s) => SLOT_ITEMS[s].includes(id))!;
/** The player model's weapon number (0 fists, 1 bat, 2 baton, 3.. guns), or -1 for a tool that is not held. */
export const weaponIndex = (id: ItemId): number => (id === 'fist' ? 0 : id === 'bat' ? 1 : id === 'baton' ? 2 : isGun(id) ? 3 + GUN_ORDER.indexOf(id) : -1);

export function itemInfo(id: ItemId): { icon: string; en: string; ko: string } {
  if (id === 'fist' || id === 'bat' || id === 'baton') return MELEE[id];
  if (isGun(id)) return GUNS[id];
  return GEAR.find((g) => g.id === id)!;
}

/**
 * What the player takes along: one thing in each of four slots, plus food and armour. Guns that are not in a slot stay in storage and can
 * only be swapped at home, in the garage or at the gun shop. Melee weapons and tools are small: they can be swapped anywhere.
 */
export class Loadout {
  readonly sel: LoadoutSave;
  /** Every owned weapon counts as carried (tests that switch between many guns). */
  carryAll = false;
  private bar: HTMLElement | null = null;
  private barKey = '';
  private told = false;

  constructor(private game: Game, saved: LoadoutSave | undefined) {
    this.sel = {};
    for (const s of SLOTS) { const id = saved?.[s]; if (id && SLOT_ITEMS[s].includes(id)) this.sel[s] = id; }
  }

  /** Is it yours at all (in a slot or in storage)? */
  has(id: ItemId): boolean {
    if (id === 'fist') return true;
    if (id === 'bat') return this.game.humans.batOwned;
    if (id === 'baton') return this.game.humans.unlockedBaton;
    if (isGun(id)) return this.game.guns.has(id);
    return true; // (tools are counted, an empty slot shows x0)
  }

  /** What is in a slot, or null when you own nothing for it. */
  item(slot: SlotId): ItemId | null {
    const chosen = this.sel[slot];
    if (chosen && this.has(chosen)) return chosen;
    const first = PREFER[slot].find((id) => this.has(id));
    if (first) return first;
    if (slot === 'util') return (['smoke', 'c4', 'spikes'] as ToolId[]).find((t) => this.game.gear.count(t) > 0) ?? 'smoke';
    return null;
  }

  /** Is this weapon number with you (not left in storage)? */
  carried(weapon: number): boolean {
    if (this.carryAll || weapon === 0) return true;
    return SLOTS.some((s) => { const id = this.item(s); return !!id && weaponIndex(id) === weapon; });
  }
  carriedGun(id: GunId): boolean { return this.carried(3 + GUN_ORDER.indexOf(id)); }

  canChangeGuns(): boolean {
    const G = this.game;
    return G.mode === 'sandbox' || G.state === 'garage' || (!!G.inside && STORAGE_ROOMS.includes(G.inside.id));
  }

  /** Put something in its slot, wherever you are (buying it, picking it up). */
  set(id: ItemId): void {
    const slot = slotOf(id), pl = this.game.humans.player;
    const before = this.item(slot);
    this.sel[slot] = id;
    this.game.saveDirty = true;
    if (slot === 'util' && !isGun(id)) this.game.gear.sel = id as ToolId;
    // the thing that was in your hand went back to storage: take the new one instead
    if (before && before !== id && weaponIndex(before) > 0 && pl.weapon === weaponIndex(before) && !this.carried(pl.weapon)) pl.weapon = Math.max(0, weaponIndex(id));
  }

  /** The player picks something for a slot. Guns are only swapped at a place with storage. */
  choose(id: ItemId): boolean {
    if (!this.has(id)) return false;
    if (isGun(id) && slotOf(id) !== 'util' && this.item(slotOf(id)) !== id && !this.canChangeGuns()) {
      this.game.hud.toast(bi('That gun is in storage: change guns at home, the garage or the gun shop', '그 총은 보관 중이에요: 집·차고·총기 상점에서 바꿀 수 있어요'), 2600);
      return false;
    }
    this.set(id);
    return true;
  }

  /** Take out what a slot holds (a number key or a tap). Melee again puts it away; a tool is chosen, and used at once on touch. */
  private hinted = new Set<ItemId>();
  /** Say once per visit what makes this weapon different. */
  private feel(id: ItemId): void {
    const t: Partial<Record<ItemId, [string, string]>> = {
      bat: ['Bat: sends people flying', '배트: 멀리 날려 보내요'], baton: ['Baton: stuns for a long time', '경찰봉: 오래 기절시켜요'], paint: ['Paintball: blinds police and gangs', '페인트볼: 경찰과 갱의 눈을 가려요'],
    };
    const l = t[id];
    if (!l || this.hinted.has(id)) return;
    this.hinted.add(id);
    this.game.hud.toast(bi(l[0], l[1]), 2200);
  }

  draw(slot: SlotId, putAway = true): void {
    const G = this.game, H = G.humans, pl = H.player;
    const id = this.item(slot);
    if (!id) { G.hud.toast(`${bi(...SLOT_NAME[slot])}: ${bi('nothing yet - visit the gun shop', '아직 없어요 - 총기 상점에 가 보세요')}`, 1600); return; }
    if (slot === 'util' && !isGun(id)) {
      const tool = id as ToolId;
      G.gear.sel = tool;
      if (G.inside) { G.hud.toast(bi('Use that outside', '밖에서 쓰세요'), 1400); return; }
      if (tool === 'c4') { G.gear.enterC4(); return; }
      G.gear.c4Mode = false;
      if (document.body.classList.contains('is-touch')) G.gear.useTool();
      else G.hud.toast(`${bi(itemInfo(tool).en, itemInfo(tool).ko)} ×${G.gear.count(tool)} · ${bi('Z to use', 'Z로 사용')}`, 1400);
      return;
    }
    G.gear.c4Mode = false;
    const w = weaponIndex(id);
    pl.weapon = putAway && slot === 'melee' && pl.weapon === w ? 0 : w;
    if (pl.weapon === w) this.feel(id);
  }

  /** Food when hurt, otherwise armour. */
  heal(): void {
    const G = this.game, pl = G.humans.player;
    G.gear.quick(pl.hp < pl.maxHp && G.gear.count('donut') > 0 ? 'donut' : 'vest');
  }

  /** The number keys: 1-4 the slots, 5 food or armour. */
  key(n: number): void { if (n === 5) this.heal(); else this.draw(SLOTS[n - 1]); }

  // ------------------------------------------------------------------ the slot bar
  private build(): HTMLElement {
    const bar = document.getElementById('loadout')!;
    // phones hide the desktop HUD corner: the bar sits at the bottom of the screen there
    if (document.body.classList.contains('is-touch')) { bar.classList.add('floating'); document.body.appendChild(bar); }
    for (const [i, slot] of [...SLOTS, 'heal' as const].entries()) {
      const b = document.createElement('button');
      b.className = 'slot';
      b.dataset.slot = slot;
      b.innerHTML = `<b>${i + 1}</b><i></i><span></span><small></small>`;
      let timer = 0, held = false;
      const stop = () => { window.clearTimeout(timer); };
      b.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        held = false;
        if (slot !== 'heal') timer = window.setTimeout(() => { held = true; this.game.bag.show(); }, 450);
      });
      b.addEventListener('pointerup', (e) => { e.preventDefault(); stop(); if (held || this.game.state !== 'play') return; if (slot === 'heal') this.heal(); else this.draw(slot); });
      b.addEventListener('pointerleave', stop);
      b.addEventListener('pointercancel', stop);
      b.addEventListener('contextmenu', (e) => e.preventDefault());
      bar.appendChild(b);
    }
    return bar;
  }

  /** The first time a gun of yours is left in storage, say where it went (also for saves from before the slots). */
  private explain(): void {
    const G = this.game;
    if (this.told || G.mode === 'sandbox' || G.guns.owned.every((id) => this.carriedGun(id))) return;
    this.told = true;
    if ((G.save.tips ??= []).includes('loadout')) return;
    G.save.tips.push('loadout'); G.saveDirty = true;
    G.hud.toast(bi('You carry one sidearm and one main gun. The rest wait in storage: swap them at home, the garage or the gun shop.', '이제 보조 총과 주 총을 하나씩 들고 다녀요. 나머지는 보관돼 있고 집·차고·총기 상점에서 바꿔요.'), 6000);
  }

  /** Refresh the slot bar (cheap: only touches the page when something changed). */
  render(): void {
    const G = this.game, pl = G.humans.player;
    const bar = (this.bar ??= this.build());
    const show = G.onFoot && G.state === 'play' && !G.dialogue.active;
    if (bar.hidden === show) bar.hidden = !show;
    if (!show) return;
    this.explain();
    const cells = SLOTS.map((slot) => {
      const id = this.item(slot);
      if (!id) return { slot, icon: '\u2014', name: bi(...SLOT_NAME[slot]), sub: '', sel: false, empty: true };
      const info = itemInfo(id), w = weaponIndex(id);
      const sub = isGun(id) ? `${G.guns.mag[id]}/${GUNS[id].infinite ? '∞' : G.guns.reserve[id]}` : w < 0 ? `×${G.gear.count(id as GearId)}` : '';
      const sel = w < 0 ? pl.weapon === 0 && G.gear.c4Mode && id === 'c4' : pl.weapon === w;
      return { slot, icon: info.icon, name: bi(...(SHORT[id] ?? [info.en, info.ko])), sub, sel, empty: false };
    });
    const donut = G.gear.count('donut'), vest = G.gear.count('vest');
    const key = JSON.stringify([cells, donut, vest]);
    if (key === this.barKey) return;
    this.barKey = key;
    const fill = (slot: string, icon: string, name: string, sub: string, sel: boolean, empty: boolean) => {
      const el = bar.querySelector<HTMLElement>(`[data-slot="${slot}"]`)!;
      el.querySelector('i')!.textContent = icon;
      el.querySelector('span')!.textContent = name;
      el.querySelector('small')!.textContent = sub;
      el.setAttribute('aria-label', `${name} ${sub}`.trim());
      el.classList.toggle('sel', sel);
      el.classList.toggle('empty', empty);
    };
    for (const c of cells) fill(c.slot, c.icon, c.name, c.sub, c.sel, c.empty);
    fill('heal', '\u{1F369}', bi('Heal', '회복'), `${donut} · \u{1F9BA}${vest}`, false, !donut && !vest);
  }
}
