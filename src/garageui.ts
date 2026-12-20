// The garage menu (Pay & Spray, car shop, tuning, arms): wires the HUD callbacks to the game. Split out of game.ts.
import type { Game } from './game';
import { bi, t } from './i18n';
import { STATS } from './vehicle';
import { BODY_KEYS, BODY_PRICES, MAX_LEVEL, NEON_PRICE, PAINT_PRICE, UP_KEYS, UP_PRICES, emptyBody } from './upgrades';
import { GUN_STAGE } from './progression';
import { GUNS, GUN_UP_PRICE, GUN_UP_TIER } from './guns';
import type { GearId } from './gear';
export function openGarageMenu(g: Game, mode: 'garage' | 'arms'): void {
    g.state = 'garage';
    // inside the garage building the menu slides to the side so you can watch the car change
    document.getElementById('garage')?.classList.toggle('in-garage', g.inside?.id === 'garage');
    const d = g.driving;
    if (d && mode === 'garage') d.ctrl.vx = d.ctrl.vz = 0;
    const refresh = () => g.hud.refreshGarage(g.garageModel());
    g.hud.openGarage(g.garageModel(), {
      onRepair: () => {
        const m = g.garageModel();
        if (g.driving!.ctrl.hp >= 0.999 && !g.driving!.flat) { g.hud.toast(bi('Already in perfect shape', '이미 완벽한 상태예요')); return; }
        if (!g.pay(m.repairCost)) return;
        g.driving!.ctrl.hp = 1;
        if (g.driving!.flat) { g.driving!.fixTire(); g.applyLook(g.driving!); }
        g.hud.toast(t('ui.toast.repaired'));
        refresh();
      },
      onRegister: () => {
        const v = g.driving;
        if (!v || v.owned || !g.pay(200)) return;
        v.owned = true; g.lastDriven = v;
        g.popups.spawn(v.x, 3, v.z, bi('Yours now!', '이제 내 차예요!'), '#3dff8a');
        g.hud.toast(bi('New plates: this car is yours. It stays where you park it, and you can save and repair it.', '번호판을 바꿨어요: 이 차는 이제 당신 차예요. 세워 둔 곳에 그대로 있고 수리와 보관이 돼요.'), 3600);
        refresh();
      },
      onRespray: () => {
        const m = g.garageModel();
        if (m.respray.state === 'none') return;
        if (m.respray.state === 'police') { g.hud.toast(bi('Police are too close - lose them first!', '경찰이 너무 가까워요 - 먼저 따돌리세요!')); return; }
        if (!g.pay(m.respray.cost)) return;
        g.clearWanted();
        g.hud.toast(bi('Fresh paint - heat cleared!', '새 도색 - 수배 해제!'));
        refresh();
      },
      onBuy: (k) => {
        if (!g.pay(STATS[k].price)) return;
        g.save.unlocked.push(k);
        g.hud.toast(t('ui.toast.unlocked'));
        g.selectVehicle(k);
        refresh();
      },
      onSelect: (k) => { g.selectVehicle(k); refresh(); },
      onUpgrade: (i) => {
        const cp = g.carProg(g.save.selected);
        const lv = cp.up[i];
        if (lv >= MAX_LEVEL || !g.pay(UP_PRICES[UP_KEYS[i]][lv])) return;
        cp.up[i] = lv + 1;
        if (g.driving) g.applyLook(g.driving);
        refresh();
      },
      onPaint: (color) => {
        const cp = g.carProg(g.save.selected);
        if (cp.paint === color) return;
        if (color !== 0 && !g.pay(PAINT_PRICE)) return;
        cp.paint = color;
        g.repaintCurrent();
        refresh();
      },
      onNeon: (color) => {
        const cp = g.carProg(g.save.selected);
        if (cp.neon === color) return;
        if (color !== 0 && !g.pay(NEON_PRICE)) return;
        cp.neon = color;
        g.driving?.setNeon(color);
        refresh();
      },
      onBody: (i) => {
        const key = BODY_KEYS[i];
        const b = (g.save.body ??= emptyBody());
        const lv = b[key];
        if (lv >= MAX_LEVEL || !g.pay(BODY_PRICES[key][lv])) return;
        b[key] = lv + 1;
        g.applyBody();
        refresh();
      },
      onBuyGun: (id) => {
        if (g.guns.has(id)) return;
        if (!g.progression.allows(GUN_STAGE[id])) { g.progression.refuse(GUN_STAGE[id]); return; }
        if (!g.pay(GUNS[id].price)) return;
        g.guns.buyGun(id);
        g.humans.guns = g.guns.flags();
        g.hud.toast(bi('New weapon, ready in its slot. Guns not in a slot wait at home, the garage and the gun shop.', '새 무기를 장착했어요. 칸에 없는 총은 집·차고·총기 상점에 보관돼요.'), 3200);
        refresh();
      },
      onCarry: (id) => { if (g.loadout.choose(id)) refresh(); },
      onGunUp: (id, which) => {
        const lv = g.guns.up[id][which];
        const tier = GUN_UP_TIER[id];
        if (!g.guns.has(id) || lv >= 3 || tier === 0 || (which === 1 && (id === 'rocket' || id === 'grenade'))) return;
        if (!g.pay(Math.round(GUN_UP_PRICE[which][lv] * tier))) return;
        g.guns.up[id][which] = lv + 1;
        refresh();
      },
      onBuyAmmo: (id) => {
        const d = GUNS[id];
        if (!g.guns.has(id) || d.infinite) return;
        if (g.guns.reserve[id] >= d.pack * 6) { g.hud.toast(bi('Ammo is full', '탄약이 가득 찼어요')); return; }
        if (!g.pay(d.packPrice)) return;
        g.guns.addAmmo(id, d.pack);
        refresh();
      },
      onBuyGear: (id) => { g.gear.buy(id as GearId); refresh(); },
      onClose: () => g.closeGarage(),
    }, mode === 'arms' ? ['arms'] : undefined);
}
