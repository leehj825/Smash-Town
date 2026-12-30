import type { Game } from './game';
import { bi } from './i18n';
import type { Room } from './interiors';
import type { Townsfolk } from './townsfolk';

/**
 * Going into shops and the garage and being inside one. Entering and leaving fade the screen; while you are inside only you move (the street is
 * frozen far away). The game keeps `inside` and `ret` (where to come back out) because the rest of the game asks about them.
 */
export class Insides {
  constructor(private game: Game) {}

  enter(room: Room): void {
    const G = this.game;
    if (G.fading || G.state !== 'play') return;
    if (this.closed(room)) {
      if (room.hours) { const [a, b] = room.hours, f = (h: number) => `${String(h % 24).padStart(2, '0')}:00`; G.hud.toast(bi(`Closed right now - open ${f(a)} to ${f(b)}.`, `지금은 문을 닫았어요 - 영업 ${f(a)}~${f(b)}.`), 2600); }
      else G.hud.toast(bi('Closed for the night - open again in the daytime.', '밤에는 문을 닫았어요 - 낮에 다시 오세요.'), 2400);
      return;
    }
    if (G.stars > 0 && room.id !== 'police' && !((room.id === 'garage' || room.id === 'home') && G.hideouts.canHide())) { G.hud.toast(room.id === 'garage' || room.id === 'home' ? bi('The police are too close to hide!', '경찰이 너무 가까워서 숨을 수 없어요!') : bi('The door is locked - the police are watching!', '문이 잠겨 있어요 - 경찰이 지켜보고 있어요!'), 2400); return; }
    const pl = G.humans.player;
    G.ret = { x: pl.x, z: pl.z, h: pl.heading };
    G.progress.add('shops');
    G.fadeThen(() => {
      G.inside = room;
      G.interiors.lightRoom(room);
      if (room.id === 'home') { G.trophies.refresh(room); G.homeDecor.refresh(room); }
      if (room.id === 'garage') G.hideouts.parkCarInBay(room);
      G.humans.setPlayerActive(true, room.exit.x, room.exit.z - 2.2, Math.PI);
      G.cameraRig.ignore = null; G.audio.setRoom(room.id); G.shopstaff.enter(room);
      G.syncFoot();
      G.cameraRig.snap();
      G.hud.toast(`${bi(room.en, room.ko)}`, 1800);
    });
  }

  /** Wake up inside a building (the clinic after a knock-out, the station after an arrest): no hours, no wanted check, and the door puts you on the street outside. */
  wakeIn(room: Room): void {
    const G = this.game;
    if (room.door.x > 1e5) return;
    G.ret = { x: room.door.x + Math.sin(room.door.h) * 2.2, z: room.door.z + Math.cos(room.door.h) * 2.2, h: room.door.h };
    G.inside = room;
    G.interiors.lightRoom(room);
    G.humans.setPlayerActive(true, room.ox - 5.2, room.oz + 1.2, Math.PI / 2);
    G.cameraRig.ignore = null; G.audio.setRoom(room.id); G.shopstaff.enter(room);
    G.syncFoot();
    G.cameraRig.snap();
  }

  leave(): void {
    const G = this.game;
    G.streetShops.cancel();
    G.fadeThen(() => {
      const r = G.ret;
      const car = G.inside?.id === 'garage' ? G.hideouts.returnCarToStreet() : null;
      G.inside = null; G.homeDecor.update(); G.cameraRig.indoor = false; G.audio.setRoom(''); G.shopstaff.leave();
      G.interiors.lightRoom(null);
      document.body.classList.remove('can-rob');
      G.humans.setPlayerActive(true, r.x, r.z, r.h);
      // coming out of your garage you are back behind the wheel (and the door does not take you straight back in)
      if (car && !car.ctrl.wrecked && G.vehicles.includes(car)) { G.boardVehicle(car); G.garageLock = true; }
      G.syncFoot();
      G.cameraRig.snap();
    });
  }

  /** The citizen working the counter, when you stand right beside them. */
  private clerk(): ReturnType<Townsfolk['near']> {
    const G = this.game, w = G.townsfolk.shop, pl = G.humans.player;
    if (!w || G.state !== 'play') return null;
    return Math.hypot(w.x - pl.x, w.z - pl.z) < 1.7 ? G.townsfolk.near() : null;
  }
  update(dt: number): void {
    const G = this.game;
    const room = G.inside!;
    const input = G.input;
    const pl = G.humans.player;
    G.humans.renderer.focusX = pl.x; G.humans.renderer.focusZ = pl.z;   // (the people in the room are drawn with their models: the model focus is the room, not the street outside)
    const look = input.takeLook();
    G.cameraRig.applyLook(look.x, look.y);
    const playing = G.state === 'play' && !G.fading;
    G.humans.update(dt, {
      input: playing ? input : G.idleInput, camYaw: G.cameraRig.moveYaw, vehicles: [], wantCops: 0, wantRiot: 0, playerActive: true,
      playerCarX: pl.x, playerCarZ: pl.z, playerCarSpeed: 0, policeCars: [], time: G.time,
    });
    G.syncFoot();
    G.hideouts.spin(dt);
    G.dialogue.update(dt);
    G.story.updateInside(dt);
    G.homeDecor.update();
    G.onboard.update(dt);
    G.society.roomWatch(); G.townsfolk.insideTick();
    G.popups.update(dt);
    G.slash.update(dt);
    G.guns.tick(dt);
    G.audio.tickRoom(dt);
    G.audio.setRain(G.weatherKind === 'rain' || G.weatherKind === 'storm' ? 0.3 : 0);   // rain on the roof, muffled
    G.shopstaff.tick(dt);
    G.interiors.update(dt, { night: G.env.night, hour: G.clock.hour, wet: G.weatherKind === 'rain' || G.weatherKind === 'storm', snow: G.weatherKind === 'snow' });
    if ((room.id === 'garage' || room.id === 'home') && G.stars > 0) G.hideouts.hideDecay(dt);
    if (room.id === 'bank') G.shops.updateHeist(dt, room);
    if (playing && (input.wasPressed('KeyF') || input.wasPressed('KeyE'))) {
      if (Math.hypot(pl.x - room.exit.x, pl.z - room.exit.z) < 2.4) this.leave();
      else if (room.id === 'bank' && G.shops.vaultNear(room)) G.shops.startHeist();
      else if (room.id === 'home' && G.shops.wardrobeNear(room)) G.hideouts.wardrobe();
      else if (G.npcs.nearest()) G.npcs.talk(G.npcs.nearest()!);
      else if (this.clerk()) G.townsfolk.talk(this.clerk()!);
      else if (G.townlife.insideAction()) { /* chatted with a regular */ }
      else if (G.story.inspectNear(room)) G.story.inspect(room);
      else if (G.shopprops.use(room)) { /* used a piece of the shop */ }
      else if (G.shops.deskNear(room)) G.shops.deskAction(room);
      else if (Math.hypot(pl.x - room.counter.x, pl.z - room.counter.z) < 3.4) G.shops.action(room);
    }
    if (playing && input.wasPressed('KeyG') && Math.hypot(pl.x - room.counter.x, pl.z - room.counter.z) < 3.4) G.shops.rob(room);
    if (playing && room.id === 'arcade' && (input.wasPressed('KeyH') || input.wasPressed('KeyJ'))) G.shops.startBowling();
    if (playing && room.street && (input.wasPressed('KeyH') || input.wasPressed('KeyJ'))) G.streetShops.press(room);
    if (playing && room.valley && (input.wasPressed('KeyH') || input.wasPressed('KeyJ'))) G.valley.press(room);
    if (playing && room.country && (input.wasPressed('KeyH') || input.wasPressed('KeyJ'))) G.countrylife.press(room);
    G.streetShops.update(dt, room);
    G.shops.updateBowling(dt, room);
    G.input.gunOut = false; G.cameraRig.aimMode = 0; G.guns.aimPoint = null; G.hud.setCrosshair(false); G.hud.setLockOn(false); G.hud.setGunOut(false);
    const ck = this.clerk();
    G.hud.setPrompt(G.state === 'play' ? (G.npcs.nearest() ? G.npcs.prompt(G.npcs.nearest()!) : null) ?? (ck ? G.townsfolk.prompt(ck) : null) ?? G.townlife.insideTick(room) ?? G.story.inspectPrompt(room) ?? G.shopprops.prompt(room) ?? G.shops.prompt(room) : null);
    document.body.classList.toggle('can-rob', G.shops.canRob(room) && Math.hypot(pl.x - room.counter.x, pl.z - room.counter.z) < 3.4);
    G.progress.tick(dt);
    G.bag.update();
    G.updateLights();
    G.hud.update(G.followable, 1, 1, false, [], dt);
    G.hud.setNav(null, ''); G.hud.setRoute(null);
    G.hud.setFootMode(true);
    G.loadout.render();
    G.hud.setAmmo(G.guns.hudText());
    G.hud.setReloadButton(false);
    G.hud.setPlayerHp(Math.max(0, pl.hp / pl.maxHp));
    G.hud.setPlayerArmor(G.humans.armor / 50);
    G.hud.setWantedBanner(false);
    if (G.saveDirty) { G.saveTimer -= dt; if (G.saveTimer <= 0) { G.flushSave(); G.saveTimer = 3; } }
  }

  /** Some shops shut at night (not for their owner). */
  closed(room: Room): boolean {
    const G = this.game;
    if (G.npcs.expects(room.id) || G.story.stepRoom() === room.id) return false;   // the quest does not wait for opening hours
    if (G.society?.shopShut(room)) return true;
    const kept = G.gangs.revived(room.door.x, room.door.z);   // a block you hold keeps its shops open at night
    if (room.hours) return !G.interiors.isOpen(room, G.clock.hour) && !kept;
    if (kept || G.env.night < 0.7 || (room.id !== 'clothes' && room.id !== 'donut')) return false;
    return !G.progress.owned.includes(room.id as never);
  }
}
