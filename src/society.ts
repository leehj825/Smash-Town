import { bi } from './i18n';
import type { Game } from './game';
import type { Lot } from './world';
import { CITIZENS, CAST } from './townsfolk';
import type { DScript } from './dialogue';

const DISTRICTS = ['oldtown', 'downtown', 'suburb', 'beach', 'park', 'plaza'] as const;
const DNAME: Record<string, [string, string]> = { oldtown: ['Old Town', '올드타운'], downtown: ['Downtown', '시내'], suburb: ['the suburbs', '교외'], beach: ['the beach', '해변'], park: ['the park', '공원'], plaza: ['the plaza', '광장'] };
const hash = (n: number): number => { let x = (n + 1) * 2654435761; x ^= x >>> 13; x = Math.imul(x, 1274126177); x ^= x >>> 16; return (x >>> 0) / 4294967296; };

/**
 * How the town as a whole behaves, on top of the citizens' own lives (townsfolk.ts):
 *  - ECONOMY: every district has a prosperity (0.5 .. 1.5) that your deeds move (crimes lower it, helping and clearing a gang block raise it)
 *    and that drifts back to normal each day; tips and celebration gifts scale with it, and the news says when a district is booming or struggling;
 *  - ORDER: some citizens belong to the street gangs or live in their blocks (they take it personally when you take a block, a friend warns you
 *    when a rival crew moves in), and the police change shift three times a day (patrols are thin for a few minutes);
 *  - OPINION: strangers form a first impression of you from what the district thinks of you;
 *  - PUBLIC LIFE: a street festival at the plaza every seventh day and a mayoral election every tenth; the mayor does friends a favour.
 */
export class Society {
  crowd: { lot: Lot; from: number; to: number } | null = null;
  festival: { lot: Lot; from: number; to: number; told: boolean; done: boolean } | null = null;
  election: { lot: Lot; a: number; b: number; told: boolean; done: boolean; asked: boolean } | null = null;
  /** Citizens tied to a street gang: member (belongs to it) or resident (lives in its block). */
  readonly ties: { id: number; zone: number; role: 'member' | 'resident' }[] = [];
  private day = -1;
  /** A friend's dinner invitation today. */
  invite: { id: number; lot: Lot; from: number; to: number; told: boolean; done: boolean } | null = null;
  /** The neighbours of the player's home. */
  neighbours: number[] = [];
  private greeted = new Set<number>();
  private lastRoom: object | null = null;
  private shiftTold = -1;
  private rivalTold = false;
  private lastNode = '';
  private cool = new Map<string, number>();
  private t = 0;

  constructor(private G: Game) {
    const bus = G.bus;
    const at = (x: number, z: number): string => (G.humans.lotNear(x, z)?.district as string) ?? 'downtown';
    bus.on('civAssaulted', (e) => this.add(at(e.x, e.z), -0.02));
    bus.on('civKilled', (e) => { if (e.byPlayer) this.add(at(e.x, e.z), -0.05); });
    bus.on('explosion', (e) => { if (e.byPlayer) this.add(at(e.x, e.z), -0.04); });
    bus.on('helped', (e) => this.add(at(e.x, e.z), 0.015));
    bus.on('turfCaptured', (e) => this.turf(e.zone, true));
    bus.on('turfLost', (e) => this.turf(e.zone, false));
    bus.on('gangDown', (e) => { for (const t of this.ties) if (t.role === 'member' && this.near(t.zone, e.x, e.z) && this.ok(`gd${t.id}`, 30)) G.townsfolk.addBond(t.id, -1); });
    // who belongs to which gang block: the rowdy ones join, the others live there
    const rowdy = CITIZENS.filter((c) => c.id < CAST && c.pers === 'rowdy' && !this.flags['tl' + c.id]), calm = CITIZENS.filter((c) => c.id < CAST && c.pers !== 'rowdy');
    for (let z = 0; z < 3; z++) {
      if (rowdy[z]) this.ties.push({ id: rowdy[z].id, zone: z, role: 'member' });
      const r = calm[(z * 7 + 3) % calm.length];
      if (r && !this.ties.some((t) => t.id === r.id)) this.ties.push({ id: r.id, zone: z, role: 'resident' });
    }
    for (const t of this.ties) {
      const z = G.gangs?.zones[t.zone]; if (!z) continue;
      const lot = G.humans.lotNear(z.x, z.z);
      if (lot && t.role === 'resident') G.townsfolk.life[t.id].home = lot;
    }
  }

  private ok(key: string, secs: number): boolean { const t = this.cool.get(key) ?? -1e9; if (this.t - t < secs) return false; this.cool.set(key, this.t); return true; }
  private near(zone: number, x: number, z: number): boolean { const g = this.G.gangs?.zones[zone]; return !!g && Math.hypot(g.x - x, g.z - z) < 60; }
  private get flags(): Record<string, number> { return (this.G.save.flags ??= {}); }

  /** Prosperity of a district (1 = normal). */
  prosperity(d: string): number { return (this.flags['pr_' + d] ?? 100) / 100; }
  add(d: string, v: number): void {
    if (!(DISTRICTS as readonly string[]).includes(d)) return;
    this.flags['pr_' + d] = Math.round(Math.max(0.5, Math.min(1.5, this.prosperity(d) + v)) * 100); this.G.saveDirty = true;
  }
  /** Tips and gifts around a lot scale with its district's prosperity. */
  mult(lot: Lot | null): number { return lot ? this.prosperity(lot.district as string) : 1; }
  /** The mood of every district, for lists and tests. */
  moods(): { district: string; value: number }[] { return DISTRICTS.map((d) => ({ district: d, value: this.prosperity(d) })); }

  private turf(zone: number, taken: boolean): void {
    const G = this.G, z = G.gangs?.zones[zone]; if (!z) return;
    if (taken) this.add((G.humans.lotNear(z.x, z.z)?.district as string) ?? 'downtown', 0.08); else this.add((G.humans.lotNear(z.x, z.z)?.district as string) ?? 'downtown', -0.05);
    for (const t of this.ties) {
      if (t.zone !== zone) continue;
      const d = t.role === 'member' ? (taken ? -2 : 1) : (taken ? 1 : -1);
      G.townsfolk.addBond(t.id, d);
    }
  }

  /** Where a citizen spends their leisure time if they are tied to a gang block. */
  leisureLot(id: number): Lot | null {
    const t = this.ties.find((q) => q.id === id && q.role === 'member'); if (!t) return null;
    const z = this.G.gangs?.zones[t.zone]; return z ? this.G.humans.lotNear(z.x, z.z) : null;
  }
  tieOf(id: number): { id: number; zone: number; role: 'member' | 'resident' } | undefined { return this.ties.find((t) => t.id === id); }
  zoneOf(id: number): number { return this.tieOf(id)?.zone ?? -1; }
  /** A gang member who has left the gang is a resident of the block from now on. */
  leaveGang(id: number): void { const t = this.tieOf(id); if (t) t.role = 'resident'; }
  lotNameOf(l: Lot): [string, string] { return DNAME[l.district as string] ?? ['town', '마을']; }
  /** The citizen who is the mayor now, or -1. */
  get mayor(): number { return (this.flags.mayor ?? 0) - 1; }

  private plazaLot(): Lot | null { return this.G.humans.walkable.find((l) => l.district === 'plaza') ?? null; }
  private inLot(l: Lot, x: number, z: number, r: number): boolean { return x > l.x0 - r && x < l.x1 + r && z > l.z0 - r && z < l.z1 + r; }

  private newDay(day: number): void {
    const G = this.G, lot = this.plazaLot();
    // the economy settles back towards normal
    for (const d of DISTRICTS) { const p = this.prosperity(d); this.flags['pr_' + d] = Math.round((p + (1 - p) * 0.15) * 100); }
    G.saveDirty = true;
    const end = G.save.ending;                      // what the ending made of the town: slow drift in every district's business
    if (end) for (const d of DISTRICTS) { const t = end === 'fist' ? 0.8 : end === 'deal' && d === 'oldtown' ? 1.3 : 1.2; const p = this.prosperity(d); this.flags['pr_' + d] = Math.round((p + (t - p) * 0.2) * 100); }
    G.interiors.rooms.forEach((_r, i) => {          // shops closed by a fire reopen when the days are up
      const k = 'fr' + i, left = this.flags[k] ?? 0; if (left <= 0) return;
      this.flags[k] = left - 1;
      if (left - 1 <= 0) { this.flags['cs' + i] = 0; G.townlife?.shopReopened(_r); G.hud.toast(bi('A shop that burned reopens: freshly painted!', '불탔던 가게가 새로 칠하고 다시 문을 열었어요!'), 3200); }
    });
    const mood = this.moods().filter((m) => m.value >= 1.2 || m.value <= 0.8)[0];
    if (mood) G.hud.toast(mood.value >= 1.2 ? bi(`Business is booming in ${DNAME[mood.district][0]}!`, `${DNAME[mood.district][1]}에 활기가 넘쳐요!`) : bi(`${DNAME[mood.district][0]} is struggling: shops are quiet.`, `${DNAME[mood.district][1]}이(가) 침체됐어요: 가게가 한산해요.`), 3600);
    this.festival = null; this.election = null; this.crowd = null;
    if (lot && day % 7 === 3) { this.festival = { lot, from: 17, to: 19, told: false, done: false }; this.crowd = { lot, from: 17, to: 19 }; }
    if (lot && day % 10 === 5) {
      const pool = CITIZENS.filter((c) => c.id < CAST && c.id !== this.mayor);
      const a = pool[Math.floor(hash(day * 13 + 1) * pool.length)].id;
      let b = pool[Math.floor(hash(day * 13 + 2) * pool.length)].id; if (b === a) b = pool[(pool.findIndex((c) => c.id === a) + 7) % pool.length].id;
      this.election = { lot, a, b, told: false, done: false, asked: false };
    }
  }

  /** Who wins: your vote and how much they like you tip the balance, with a little luck of the day. */
  private tally(e: NonNullable<Society['election']>, vote: 'a' | 'b' | null): number {
    const T = this.G.townsfolk, luck = (id: number): number => hash(this.G.clock.day * 7 + id) * 0.6;
    const sa = 1 + T.bond(e.a) / 24 + luck(e.a) + (vote === 'a' ? 0.7 : 0), sb = 1 + T.bond(e.b) / 24 + luck(e.b) + (vote === 'b' ? 0.7 : 0);
    return sa >= sb ? e.a : e.b;
  }
  private elect(id: number): void {
    const G = this.G;
    this.flags.mayor = id + 1; G.saveDirty = true;
    if (this.election) this.election.done = true;
    G.hud.toast(bi(`${CITIZENS[id].name[0]} is the new mayor!`, `${CITIZENS[id].name[1]}이(가) 새 시장으로 뽑혔어요!`), 3600);
  }

  /** How the town judges you: friends minus enemies, and what the districts think (-1 .. 1). Gangs, police and citizens all feel the same standard. */
  standing(): number {
    const T = this.G.townsfolk, avg = this.moods().reduce((n, m) => n + m.value, 0) / DISTRICTS.length;
    return Math.max(-1, Math.min(1, (T.friends().length - T.enemies().length * 2) / 16 + (avg - 1)));
  }
  /** What your standing does to how fast crime draws heat. */
  get heatMul(): number { const st = this.standing(); return st >= 0.5 ? 0.85 : st <= -0.5 ? 1.2 : 1; }
  townMood(): [string, string] {
    const st = this.standing();
    return st >= 0.4 ? ['warm and friendly', '따뜻하고 다정한'] : st <= -0.4 ? ['tense and wary', '긴장되고 경계하는'] : ['calm and watchful', '차분하고 지켜보는'];
  }
  /** Where a friend's dinner is, for this citizen (their home), during the invitation. */
  inviteFor(id: number, hour: number): Lot | null { const v = this.invite; return v && v.id === id && hour >= v.from && hour < v.to ? v.lot : null; }
  /** Citizens who have left town for a few days (saved as days left). */
  gone(id: number): boolean { return (this.flags['lv' + id] ?? 0) > 0; }
  /** A shop that has closed down for good because its district fell on hard times. */
  shopShut(room: object): boolean { const i = this.G.interiors.rooms.indexOf(room as never); return i >= 0 && !!this.flags['cs' + i]; }

  /** You throw a street party at the plaza: a crowd for two hours, a livelier district; once a day. */
  hostParty(): boolean {
    const G = this.G, lot = this.plazaLot();
    if (!lot) { G.hud.toast(bi('There is no plaza to party in.', '파티를 열 광장이 없어요.'), 2200); return false; }
    if (this.flags.pty === G.clock.day) { G.hud.toast(bi('You already threw a party today.', '오늘은 이미 파티를 열었어요.'), 2200); return false; }
    this.flags.pty = G.clock.day;
    const h = G.clock.hour; this.crowd = { lot, from: h, to: h + 2 };
    this.add(lot.district as string, 0.1);
    G.hud.toast(bi('Your party fills the plaza: the whole town is out, and business is booming.', '당신의 파티가 광장을 채워요: 온 마을이 나왔고 장사가 잘돼요.'), 4200);
    return true;
  }
  /** Shut a shop for a number of days (it reopens by itself). False if it is already shut. */
  closeFor(room: object, days: number): boolean {
    const i = this.G.interiors.rooms.indexOf(room as never);
    if (i < 0 || this.flags['cs' + i]) return false;
    this.flags['cs' + i] = 1; this.flags['fr' + i] = days; this.G.saveDirty = true; return true;
  }
  /** A fire burned down unchecked next to a shop: it shuts for two days while the owner cleans up, then reopens. */
  fireDamage(x: number, z: number): boolean {
    const rooms = this.G.interiors.rooms; let best = -1, bd = 16;
    rooms.forEach((r, i) => { if (!r.street || !r.hours || !r.door || this.flags['cs' + i]) return; const d = Math.hypot(r.door.x - x, r.door.z - z); if (d < bd) { bd = d; best = i; } });
    if (best < 0) return false;
    this.flags['cs' + best] = 1; this.flags['fr' + best] = 2; this.G.saveDirty = true;
    this.G.hud.toast(bi('A shop burned out and is closed for two days.', '불에 탄 가게가 이틀간 문을 닫아요.'), 3800);
    this.G.townlife?.shopLost(rooms[best], 'fire');
    this.add((this.G.humans.lotNear(x, z)?.district as string) ?? 'downtown', -0.05);
    return true;
  }

  /** Shops charge more in a district that has fallen on hard times (losses, break-ins) and a little less where business booms. */
  priceMul(x: number, z: number): number {
    const d = (this.G.humans.lotNear(x, z)?.district as string) ?? 'downtown', p = this.prosperity(d);
    const rooms = this.G.interiors.rooms;                                       // every shop closed for good in the district makes the rest dearer
    let shut = 0; rooms.forEach((r, i) => { if (this.flags['cs' + i] && r.door && (this.G.humans.lotNear(r.door.x, r.door.z)?.district as string) === d) shut++; });
    return Math.round(((p < 0.8 ? 1.1 : p >= 1.2 ? 0.95 : 1) + Math.min(3, shut) * 0.03) * 100) / 100;
  }
  /** A new citizen moves into town every fourth day. */
  private arrivals(day: number): void {
    const G = this.G, T = G.townsfolk, f = this.flags;
    if (day % 4 !== 1) return;
    const next = CITIZENS.find((c) => c.id >= CAST && !f['nw' + c.id]);
    if (!next) return;
    f['nw' + next.id] = 1; G.saveDirty = true;
    const l = T.life[next.id].home;
    G.hud.toast(bi(`A newcomer: ${next.name[0]} (${next.job[0]}) has moved into ${DNAME[l.district as string]?.[0] ?? 'town'}.`, `새 주민: ${next.name[1]}(${next.job[1]})이(가) ${DNAME[l.district as string]?.[1] ?? '마을'}에 이사 왔어요.`), 3800);
  }

  private homeLot(): Lot | null {
    const G = this.G, h = (G.save.homes ?? [])[0];
    const sp = h === undefined ? null : G.world.homes[h];
    return sp ? G.humans.lotNear(sp.x, sp.z) : null;
  }

  private dailyLife(day: number): void {
    const G = this.G, T = G.townsfolk, f = this.flags;
    // neighbours move in next to your home
    const hl = this.homeLot();
    if (hl && !this.neighbours.length) {
      const pool = CITIZENS.filter((c) => c.id < CAST && !this.ties.some((t) => t.id === c.id));
      this.neighbours = [pool[Math.floor(hash(day + 77) * pool.length)].id, pool[Math.floor(hash(day + 78) * pool.length)].id].filter((v, i, a) => a.indexOf(v) === i);
      for (const id of this.neighbours) T.life[id].home = hl;
    }
    this.greeted.clear();
    this.arrivals(day);
    // a friend invites you to dinner every sixth day
    this.invite = null;
    if (day % 6 === 2) {
      const best = T.friends().filter((c) => !T.inClinic(c.id) && !T.sick.has(c.id) && !this.gone(c.id)).sort((a, b) => T.bond(b.id) - T.bond(a.id))[0];
      if (best) this.invite = { id: best.id, lot: T.life[best.id].home, from: 19, to: 21, told: false, done: false };
    }
    // people who are enemies for long enough leave town for a few days, then come back a little cooler
    for (const c of CITIZENS) {
      const left = f['lv' + c.id] ?? 0;
      if (left > 0) {
        f['lv' + c.id] = left - 1;
        if (left - 1 === 0) { T.resetBond(c.id, -4); G.hud.toast(bi(`${c.name[0]} is back in town.`, `${c.name[1]}이(가) 마을로 돌아왔어요.`), 2800); }
        continue;
      }
      if (T.isEnemy(c.id)) { f['ed' + c.id] = (f['ed' + c.id] ?? 0) + 1; if (f['ed' + c.id] >= 5) { f['ed' + c.id] = 0; f['lv' + c.id] = 3; G.hud.toast(bi(`${c.name[0]} has left town for a while.`, `${c.name[1]}이(가) 한동안 마을을 떠났어요.`), 3000); } }
      else f['ed' + c.id] = 0;
    }
    // the circle of friends: milestones
    const n = T.friends().length, last = f.circle ?? 0, step = [5, 10, 20, 30].find((k) => n >= k && last < k);
    if (step) { f.circle = step; const pay = G.scaled(step * 30, 0.5); G.addCash(pay, 'other'); G.audio.cash(); G.hud.toast(bi(`Your circle: ${n} friends in town! +$${pay}`, `친구 ${n}명! 이 마을에 내 사람들이 생겼어요. +$${pay}`), 3600); }
    // shops open and close with the district's fortunes
    for (const d of DISTRICTS) {
      const p = this.prosperity(d);
      f['ld_' + d] = p < 0.7 ? (f['ld_' + d] ?? 0) + 1 : 0;
      f['hd_' + d] = p > 1.15 ? (f['hd_' + d] ?? 0) + 1 : 0;
      const rooms = G.interiors.rooms;
      const inD = (i: number): boolean => { const r = rooms[i]; return !!r.door && (G.humans.lotNear(r.door.x, r.door.z)?.district as string) === d; };
      const street = (i: number): boolean => !!rooms[i].hours && !['bank', 'hospital', 'police', 'cityhall', 'firehouse', 'home', 'garage', 'motel', 'warehouse'].includes(rooms[i].id);
      if (f['ld_' + d] >= 3) {
        const i = rooms.findIndex((_, k) => inD(k) && street(k) && !f['cs' + k]);
        f['ld_' + d] = 0;
        if (i >= 0) { f['cs' + i] = 1; G.townlife?.shopLost(rooms[i], 'trade'); G.hud.toast(bi(`A shop in ${DNAME[d][0]} has closed down: not enough customers.`, `${DNAME[d][1]}의 가게 하나가 문을 닫았어요: 손님이 너무 적어요.`), 3600); }
      }
      if (f['hd_' + d] >= 3) {
        const i = rooms.findIndex((_, k) => inD(k) && f['cs' + k]);
        f['hd_' + d] = 0;
        if (i >= 0) { f['cs' + i] = 0; G.townlife?.shopReopened(rooms[i], true); G.hud.toast(bi(`A shop in ${DNAME[d][0]} reopens: business is good!`, `${DNAME[d][1]}의 가게 하나가 다시 문을 열었어요: 장사가 잘돼요!`), 3600); }
      }
    }
    // days in town
    f.tdays = (f.tdays ?? 0) + 1;
    if (f.tdays % 5 === 0) { const g = G.scaled(100, 0.5); G.addCash(g, 'other'); G.hud.toast(bi(`${f.tdays} days in town. The town feels ${this.townMood()[0]} towards you. +$${g}`, `마을에서 ${f.tdays}일째. 마을은 당신에게 ${this.townMood()[1]} 분위기예요. +$${g}`), 4200); }
    G.saveDirty = true;
  }

  /** Walking into a shop where somebody you know works the counter. (Also called while you are inside, when the rest of the town is paused.) */
  roomWatch(): void {
    const G = this.G;
    const room = G.inside;
    if (room !== this.lastRoom && (G.state === 'play' || !room)) {
      this.lastRoom = room;
      G.townsfolk.shop = null;
      if (room?.door && room.hours && G.state === 'play') {
        const lot = G.humans.lotNear(room.door.x, room.door.z), T = G.townsfolk;
        const w = CITIZENS.find((c) => T.present(c.id) && T.life[c.id].work === lot && T.doing(c.id) === 'inside');
        if (w) G.townsfolk.shop = { id: w.id, x: room.ox + 3.33, z: room.oz - 3.4 };
        if (w && this.ok(`shopw${w.id}`, 400)) { T.addBond(w.id, 1); G.hud.toast(bi(`${w.name[0]} (${w.job[0]}) works here and waves hello.`, `${w.name[1]}(${w.job[1]})이(가) 여기서 일하고 있어요. 반갑게 인사해요.`), 2800); }
      }
    }
  }

  update(dt: number): void {
    const G = this.G, hour = G.clock.hour, p = G.humans.player;
    this.t += dt;
    if (G.clock.day !== this.day) { this.day = G.clock.day; this.newDay(this.day); this.dailyLife(this.day); }
    // police change shift: patrols are thin for a few minutes
    const shift = [6, 14, 22].find((s) => Math.abs(hour - s) < 0.17);
    if (shift !== undefined && G.state === 'play' && G.stars > 0) {
      if (this.shiftTold !== shift) { this.shiftTold = shift; G.hud.toast(bi('Shift change at the station: the patrols thin out for a while.', '경찰서 교대 시간이에요: 한동안 순찰이 줄어요.'), 3000); }
      G.addHeat(-6 * dt);
    } else if (shift === undefined) this.shiftTold = -1;
    // a friend in a gang warns you when a rival crew moves in
    const rival = G.gangs?.rival;
    if (rival && !this.rivalTold) {
      this.rivalTold = true;
      const w = this.ties.find((t) => t.role === 'member' && G.townsfolk.bond(t.id) >= 6);
      if (w) G.hud.toast(bi(`${CITIZENS[w.id].name[0]} whispers: "A rival crew is moving on your block."`, `${CITIZENS[w.id].name[1]}이(가) 속삭여요: "라이벌 조직이 당신 구역을 노려요."`), 3400);
    } else if (!rival) this.rivalTold = false;
    // the street festival
    const f = this.festival;
    if (f && !f.done) {
      if (!f.told && hour >= 8 && G.state === 'play') { f.told = true; G.hud.toast(bi('Street festival at the plaza from 5 pm! Everybody is going.', '오후 5시 광장에서 거리 축제가 열려요! 모두 갈 거예요.'), 3600); }
      if (hour >= f.from && hour < f.to && G.state === 'play' && !G.inside && this.inLot(f.lot, p.x, p.z, 14)) {
        f.done = true;
        const gift = Math.round(G.scaled(50, 0.5) * this.mult(f.lot));
        G.addCash(gift, 'other'); G.audio.cash(); G.progress.add('quests');
        for (const [id, h] of G.townsfolk.bound) if (Math.hypot(h.x - p.x, h.z - p.z) < 30) G.townsfolk.addBond(id, 1);
        G.popups.spawn(p.x, 3.2, p.z, bi(`Festival raffle! +$${gift}`, `축제 추첨! +$${gift}`), '#ffd23a');
      } else if (hour >= f.to) f.done = true;
    }
    // a friend's dinner invitation
    const iv = this.invite;
    if (iv && !iv.done) {
      if (!iv.told && hour >= 8 && G.state === 'play') { iv.told = true; G.hud.toast(bi(`${CITIZENS[iv.id].name[0]} invites you to dinner at 7 pm at home.`, `${CITIZENS[iv.id].name[1]}이(가) 저녁 7시에 집으로 저녁 식사에 초대했어요.`), 3800); }
      if (hour >= iv.from && hour < iv.to && G.state === 'play' && !G.inside && this.inLot(iv.lot, p.x, p.z, 12)) {
        iv.done = true;
        const gift = Math.round(G.scaled(70, 0.5) * this.mult(iv.lot));
        G.addCash(gift, 'other'); G.audio.cash(); G.townsfolk.addBond(iv.id, 2);
        G.popups.spawn(p.x, 3.2, p.z, bi(`A lovely dinner with ${CITIZENS[iv.id].name[0]}! +$${gift}`, `${CITIZENS[iv.id].name[1]}와(과)의 멋진 저녁 식사! +$${gift}`), '#ffd23a');
        const c = CITIZENS[iv.id], who: [string, string] = [`${c.name[0]} · Dinner`, `${c.name[1]} · 저녁 식사`];
        if (!G.dialogue.active) {
          const sc: DScript = {
            start: { id: 'start', who, text: ['Come in, come in! Take off your shoes. Dinner is almost ready, and I made too much, as always.', '어서 들어와요! 신발 벗고요. 저녁이 거의 다 됐는데, 늘 그렇듯 너무 많이 했어요.'], choices: [{ label: ['Compliment the cooking', '요리를 칭찬한다'], next: 'ra+1' }, { label: ['Help set the table', '상 차리는 걸 돕는다'], next: 'rb+1' }] },
            'ra+1': { id: 'ra+1', who, text: ['You always know what to say. Another helping? We talked until the stars came out.', '말씀도 참 잘하세요. 더 드실래요? 별이 뜰 때까지 이야기를 나눴어요.'] },
            'rb+1': { id: 'rb+1', who, text: ['Look at us, like family. We washed up together and laughed until late.', '꼭 가족 같네요. 같이 설거지하며 늦게까지 웃었어요.'] },
          };
          G.townsfolk.scene(iv.id, sc, null);
        }
      } else if (hour >= iv.to) iv.done = true;
    }
    // neighbours say good morning
    if (G.state === 'play' && hour >= 6 && hour < 10) for (const id of this.neighbours) {
      const h = G.townsfolk.bound.get(id);
      if (h && !this.greeted.has(id) && Math.hypot(h.x - p.x, h.z - p.z) < 9) { this.greeted.add(id); G.townsfolk.addBond(id, 1); G.popups.spawn(h.x, h.y + 3, h.z, bi('Good morning, neighbour!', '좋은 아침이에요, 이웃님!'), '#9be3ff'); }
    }
    this.roomWatch();
    // a police officer who is your friend looks the other way
    if (G.stars > 0 && G.state === 'play') for (const c of CITIZENS) {
      if (c.job[0] !== 'Police officer') continue;
      const h = G.townsfolk.bound.get(c.id);
      if (h && G.townsfolk.bond(c.id) >= 6 && Math.hypot(h.x - p.x, h.z - p.z) < 25 && this.ok(`cop${c.id}`, 60)) { G.addHeat(-25); G.popups.spawn(h.x, h.y + 3, h.z, bi('...I did not see anything.', '...난 아무것도 못 봤어요.'), '#9be3ff'); }
    }
    // the election
    const e = this.election;
    if (e && !e.done) {
      if (!e.told && hour >= 8 && G.state === 'play') { e.told = true; G.hud.toast(bi(`Mayoral election at noon on the plaza: ${CITIZENS[e.a].name[0]} or ${CITIZENS[e.b].name[0]}? Come and vote.`, `정오 광장에서 시장 선거: ${CITIZENS[e.a].name[1]} 아니면 ${CITIZENS[e.b].name[1]}? 투표하러 오세요.`), 4200); }
      if (hour >= 12 && hour < 13 && !e.asked && G.state === 'play' && !G.inside && !G.dialogue.active && this.inLot(e.lot, p.x, p.z, 12)) {
        e.asked = true;
        const who: [string, string] = ['Election officer', '선거 관리원'], A = CITIZENS[e.a], B = CITIZENS[e.b];
        const script: DScript = {
          start: { id: 'start', who, text: [`Ballot time! ${A.name[0]} (${A.job[0]}) or ${B.name[0]} (${B.job[0]})?`, `투표 시간이에요! ${A.name[1]}(${A.job[1]}) 아니면 ${B.name[1]}(${B.job[1]})?`], choices: [{ label: [`Vote ${A.name[0]}`, `${A.name[1]}에게 투표`], next: 'sv_a' }, { label: [`Vote ${B.name[0]}`, `${B.name[1]}에게 투표`], next: 'sv_b' }] },
          sv_a: { id: 'sv_a', who, text: ['Your vote is counted. Results at one o\'clock sharp.', '투표 완료. 결과는 1시 정각에 나와요.'] },
          sv_b: { id: 'sv_b', who, text: ['Your vote is counted. Results at one o\'clock sharp.', '투표 완료. 결과는 1시 정각에 나와요.'] },
        };
        this.lastNode = '';
        G.dialogue.start(script, 'start', null);
      }
      const n = G.dialogue.node?.id;
      if (n && n !== this.lastNode && (n === 'sv_a' || n === 'sv_b')) { this.lastNode = n; this.vote = n === 'sv_a' ? 'a' : 'b'; }
      if (hour >= 13 && !e.done) { this.elect(this.tally(e, this.vote)); this.vote = null; }
    }
  }
  private vote: 'a' | 'b' | null = null;
}
