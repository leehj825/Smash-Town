import * as THREE from 'three';
import { bi } from './i18n';
import type { Game } from './game';
import { Role, type Human } from './humans';
import { St } from './combat';
import type { Lot } from './world';
import type { DScript } from './dialogue';
import { TOWN_STORIES, chapterScript } from './townstories';
import { rand01 } from './rng';

import { CAST, JOBS, MAX_BOUND, BOND_MIN, BOND_MAX, AWAY_HOURS, BANDAGE_HOURS, ENEMY_AT, hash, CITIZENS, SAY, RELS, REL_TEXT, relatives, OUTDOOR, DOING_TEXT, DOING_ICON, MUTTER, NEIGHBOUR, type Citizen, type Doing } from './citizendata';
export { CAST, ENEMY_AT, CITIZENS, RELS, REL_TEXT, relatives, DOING_TEXT } from './citizendata';
export type { Pers, Citizen, Rel, Doing } from './citizendata';
export interface Life { home: Lot; work: Lot; shop: Lot; fun: Lot }
type Away = { left: number };

/**
 * The town's named citizens: forty people with names, jobs, personalities and a shift they keep (they only turn up on the street while they are "at work"
 * or out and about). They are not fixed in place: the nearest suitable ordinary pedestrians are given one of the identities as you walk by, with their own
 * clothes and a name tag, and hand it back when they wander off. What they remember (how they feel about you, whether they are in hospital) is saved.
 *
 * Bond (-12..12): chatting, small gifts and helping people raise it; hitting them or hurting people in front of them lowers it. 3+ is a friend (small perk),
 * below zero they are angry (an apology fixes it), -8 or lower an enemy (calls the police; the rowdy ones bring friends).
 * A citizen who is "killed" is only knocked out: the ambulance takes them to the clinic and they are back about eight game hours later with a bandage.
 */
export class Townsfolk {
  readonly bound = new Map<number, Human>();
  /** Home, workplace, favourite shop and hang-out of every citizen. */
  readonly life: Life[] = [];
  private tags = new Map<number, THREE.Sprite>();
  private later: { t: number; f: () => void }[] = [];
  private icons = new Map<number, THREE.Sprite>();
  private iconTex = new Map<string, THREE.CanvasTexture>();
  private muttered = new Map<number, number>();
  private met = new Map<string, number>();
  private away = new Map<number, Away>();
  private bandage = new Map<number, number>();
  private scan = 0;
  private cd = new Map<string, number>();
  private clock = 0;
  private thugs: { h: Human; t: number }[] = [];
  private chat: { id: number; script: DScript; last: string } | null = null;

  constructor(private G: Game) {
    const lots = G.humans.walkable;
    const pickIn = (ds: string[], seed: number): Lot => { const a = lots.filter((l) => ds.includes(l.district as string)); const src = a.length ? a : lots; return src[Math.floor(hash(seed) * src.length) % src.length]; };
    for (const c of CITIZENS) {
      const i = c.id, job = i % JOBS.length;
      const sea = job === 22 || job === 33 || job === 40 || job === 45, green = [6, 10, 20, 24, 37, 43, 46].includes(job);
      this.life.push({
        home: pickIn(['suburb', 'oldtown', 'beach'], i * 11 + 3),
        work: pickIn(sea ? ['beach'] : green ? ['park', 'plaza'] : ['downtown', 'plaza', 'oldtown'], i * 11 + 5),
        shop: pickIn(['plaza', 'downtown', 'oldtown'], i * 11 + 7),
        fun: pickIn(['park', 'beach', 'plaza', 'oldtown'], i * 11 + 9),
      });
    }
    for (const c of CITIZENS) { const mv = this.flags['mv' + c.id]; if (mv > 0 && lots[mv - 1]) this.life[c.id].home = lots[mv - 1]; }
    for (const [a, b, rel] of RELS) {                                          // pairs spend their free time in the same places
      this.life[b].fun = this.life[a].fun; this.life[b].shop = this.life[a].shop;
      if (rel === 'sibling' || rel === 'couple') this.life[b].home = this.life[a].home;
    }
    const f = this.flags;
    for (const c of CITIZENS) {
      const a = f['ta' + c.id]; if (a > 0) this.away.set(c.id, { left: a });
      const b = f['tg' + c.id]; if (b > 0) this.bandage.set(c.id, b);
    }
    const bus = G.bus;
    bus.on('civAssaulted', (e) => this.witness(e.x, e.z, 14, -1, 'hit'));
    bus.on('civKilled', (e) => { if (e.byPlayer && e.human.citizen < 0) this.witness(e.x, e.z, 18, -3, 'down'); });
    bus.on('helped', (e) => this.witness(e.x, e.z, 14, 1, 'help'));
  }

  private get flags(): Record<string, number> { return (this.G.save.flags ??= {}); }
  bond(id: number): number { return this.flags['tb' + id] ?? 0; }
  private setBond(id: number, v: number): void { this.flags['tb' + id] = Math.max(BOND_MIN, Math.min(BOND_MAX, Math.round(v))); this.G.saveDirty = true; }
  private spreading = false;
  /** What you do to somebody is heard by the people close to them: family and friends feel it too (half as much), rivals are pleased when it goes badly. */
  private spread(id: number, d: number): void {
    if (this.spreading || Math.abs(d) < 2) return;
    this.spreading = true;
    for (const r of relatives(id)) {
      if (r.rel === 'rival') { if (d < 0) this.addBond(r.id, 1); continue; }
      const k = r.rel === 'colleague' ? 0.34 : 0.5;
      const v = Math.trunc(d * k) || (d > 0 ? 1 : -1);
      this.addBond(r.id, v);
      if (v < 0 && this.cool(`heard${r.id}`, 120)) this.G.hud.toast(bi(`${CITIZENS[r.id].name[0]} (${REL_TEXT[r.rel][0]} of ${CITIZENS[id].name[0]}) heard what happened.`, `${CITIZENS[r.id].name[1]}(${CITIZENS[id].name[1]}의 ${REL_TEXT[r.rel][1]})이(가) 소식을 들었어요.`), 3000);
    }
    this.spreading = false;
  }
  /** Set a bond directly (nobody hears of it). */
  resetBond(id: number, v: number): void { this.setBond(id, v); }
  addBond(id: number, d: number): void {
    const was = this.bond(id), c = CITIZENS[id];
    this.spread(id, d);
    this.setBond(id, was + d);
    const now = this.bond(id);
    const lv = (b: number): number => (b >= 9 ? 3 : b >= 6 ? 2 : b >= 3 ? 1 : 0);
    if (lv(now) > lv(was)) this.G.hud.toast(bi(`${c.name[0]} thinks of you as ${lv(now) === 3 ? 'a best friend' : 'a friend'} now!`, `${c.name[1]}이(가) 이제 당신을 ${lv(now) === 3 ? '단짝' : '친구'}로 생각해요!`), 3200);
    if (now <= ENEMY_AT && was > ENEMY_AT) this.G.hud.toast(bi(`${c.name[0]} has turned against you!`, `${c.name[1]}이(가) 당신에게 등을 돌렸어요!`), 3200);
  }
  /** Free to do something with the player right now: not in hospital, not hurt, not out of town. */
  available(id: number): boolean { return !this.sick.has(id) && !this.away.has(id) && !this.G.society?.gone(id); }
  isEnemy(id: number): boolean { return this.bond(id) <= ENEMY_AT; }
  inClinic(id: number): boolean { return this.away.has(id); }
  bandaged(id: number): boolean { return (this.bandage.get(id) ?? 0) > 0; }
  /** The friends you have made (bond 3 or more), for lists and tests. */
  /** Is this person in town? (The first forty always are; newcomers arrive one by one.) */
  present(id: number): boolean { return id < CAST || !!this.flags['nw' + id]; }
  friends(): Citizen[] { return CITIZENS.filter((c) => this.bond(c.id) >= 3); }
  enemies(): Citizen[] { return CITIZENS.filter((c) => this.isEnemy(c.id)); }

  /** What this citizen is doing at an hour of the day, and the lot they are at (null: indoors or asleep, not on the street). */
  plan(id: number, hour = this.G.clock.hour): { doing: Doing; lot: Lot | null } {
    const c = CITIZENS[id], L = this.life[id];
    const [a, b] = c.shift, len = b - a, d = (hour - a + 24) % 24;
    const outdoor = OUTDOOR.has(id % JOBS.length);
    const ev = this.eventFor(id, hour);
    if (ev) return { doing: 'party', lot: ev };
    const gl = this.G.townlife?.lotFor(id, hour);
    if (gl) return { doing: 'party', lot: gl };
    const cw = this.G.society?.crowd;
    if (cw && hour >= cw.from && hour < cw.to && !this.sick.has(id)) return { doing: 'party', lot: cw.lot };
    const inv = this.G.society?.inviteFor(id, hour);
    if (inv) return { doing: 'party', lot: inv };
    if (this.sick.has(id) || this.G.society?.gone(id)) return { doing: 'sleep', lot: null };
    if (d >= 23) return { doing: 'commute', lot: L.home };
    if (d < len) {
      if (outdoor) return { doing: 'work', lot: L.work };
      if (hour >= 12 && hour < 13) return { doing: 'lunch', lot: L.shop };
      if ((hour >= 10.5 && hour < 10.85) || (hour >= 15 && hour < 15.35)) return { doing: 'break', lot: L.work };
      return { doing: 'inside', lot: null };
    }
    if (d < len + 0.75) return { doing: 'leaving', lot: L.work };
    if (d < len + 3) return { doing: 'leisure', lot: this.G.society?.leisureLot(id) ?? (id % 2 ? L.fun : L.shop) };
    if (d < len + 4) return { doing: 'home', lot: L.home };
    return { doing: 'sleep', lot: null };
  }
  doing(id: number): Doing { return this.plan(id).doing; }

  private cool(key: string, secs: number): boolean { const t = this.cd.get(key) ?? -1e9; if (this.clock - t < secs) return false; this.cd.set(key, this.clock); return true; }

  /** Citizens near a spot react to what they see you do. */
  private witness(x: number, z: number, r: number, d: number, kind: string): void {
    for (const [id, h] of this.bound) {
      if (!h.active || Math.hypot(h.x - x, h.z - z) > r) continue;
      if (!this.cool(`w${kind}${id}`, 18)) continue;
      this.addBond(id, d);
      if (d < 0 && this.bond(id) < 0) this.G.popups.spawn(h.x, h.y + 3, h.z, CITIZENS[id].pers === 'rowdy' ? bi('Hey!', '야!') : bi('...!', '...!'), '#ff9f6e');
      if (d > 0) this.G.popups.spawn(h.x, h.y + 3, h.z, bi('♥', '♥'), '#ff7fb0');
    }
  }

  /** A citizen is hit by the player (called from the hit hook): the angry feeling grows a little. */
  hurt(t: Human, att: Human): void {
    if (t.citizen < 0 || att.role !== Role.Player) return;
    if (this.cool(`hit${t.citizen}`, 3)) this.addBond(t.citizen, -1);
    if (CITIZENS[t.citizen].pers === 'rowdy' && this.cool(`shout${t.citizen}`, 6)) this.G.popups.spawn(t.x, t.y + 3, t.z, bi('You\'ll pay for that!', '가만 안 둬!'), '#ff6e6e');
  }

  /** A citizen has been "killed": they are only knocked out. The ambulance takes them to the clinic; they come home about eight game hours later. */
  knockOut(h: Human, byPlayer: boolean): void {
    const id = h.citizen;
    if (id < 0) return;
    this.away.set(id, { left: AWAY_HOURS }); this.flags['ta' + id] = AWAY_HOURS;
    this.bandage.set(id, BANDAGE_HOURS + AWAY_HOURS); this.flags['tg' + id] = BANDAGE_HOURS + AWAY_HOURS;
    if (byPlayer) { this.addBond(id, -3); this.flags['th' + id] = 1; }
    this.bound.delete(id); this.dropTag(id);
    this.G.saveDirty = true;
  }

  private dropTag(id: number): void { const t = this.tags.get(id); if (t) t.visible = false; }

  private eligible(h: Human): boolean {
    return h.active && h.role === Role.Civ && h.citizen < 0 && !h.named && !h.ally && !h.gang && !h.thief && !h.fleeing && !h.cross && !h.buddy && h.state === St.Walk && h.pauseT <= 0 && h.calling <= 0 && h.freeT <= 0 && !h.seated && !h.shelter && !h.boarding && !h.leads;
  }

  /** Give this pedestrian the citizen's identity (also used by the tests). */
  bind(c: Citizen, h: Human): void {
    this.G.humans.dress(h, { ...c.look }, c.scale);
    h.citizen = c.id; this.bound.set(c.id, h);
  }

  private makeTag(c: Citizen): THREE.Sprite {
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 64;
    const g = cv.getContext('2d')!;
    g.font = '800 34px Montserrat, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineWidth = 8; g.strokeStyle = '#1a1a24'; g.strokeText(bi(c.name[0], c.name[1]), 128, 34);
    g.fillStyle = '#ffffff'; g.fillText(bi(c.name[0], c.name[1]), 128, 34);
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, fog: false }));
    sp.scale.set(1.8, 0.45, 1); sp.renderOrder = 10; sp.visible = false;
    this.G.scene.add(sp);
    return sp;
  }

  /** The citizen the player can talk to (close, on foot, not in the middle of something). */
  near(): { c: Citizen; h: Human } | null {
    const G = this.G;
    if (G.inside && this.shop && G.onFoot && G.state === 'play') {                   // the clerk behind the counter is somebody you know
      const p = G.humans.player, w = this.shop;
      return Math.hypot(w.x - p.x, w.z - p.z) < 2.8 ? { c: CITIZENS[w.id], h: { x: w.x, z: w.z, active: true } as unknown as Human } : null;
    }
    if (G.inside || !G.onFoot || G.state !== 'play') return null;
    const p = G.humans.player;
    let best: { c: Citizen; h: Human } | null = null, bd = 3.2;
    for (const [id, h] of this.bound) {
      if (!h.active || h.state === St.Down || h.state === St.Dead || h.state === St.GetUp) continue;
      const d = Math.hypot(h.x - p.x, h.z - p.z);
      if (d < bd) { bd = d; best = { c: CITIZENS[id], h }; }
    }
    return best;
  }

  prompt(n: { c: Citizen; h: Human }): string {
    const mood = this.isEnemy(n.c.id) ? '😠' : this.bond(n.c.id) < 0 ? '😒' : n.c.id === this.birthday && !this.flags['bg' + n.c.id] ? '🎂' : this.chapterReady(n.c.id) ? '📖' : this.bond(n.c.id) >= 3 ? '♥' : '';
    const dg = DOING_TEXT[this.doing(n.c.id)];
    return bi(`[F] Talk to ${n.c.name[0]} (${this.G.society.mayor === n.c.id ? 'Mayor' : n.c.job[0]}, ${dg[0]}) ${mood}`, `[F] ${n.c.name[1]}(${this.G.society.mayor === n.c.id ? '시장' : n.c.job[1]}, ${dg[1]})와 대화 ${mood}`);
  }

  private pick<T>(a: T[], seed: number): T { return a[Math.floor(hash(seed) * a.length) % a.length]; }

  /** Start a chat: what they say and what you can do depends on how they feel about you. */
  talk(n: { c: Citizen; h: Human }): void {
    const G = this.G, c = n.c, id = c.id, s = SAY[c.pers];
    if (!this.flags['tm' + id]) {                         // first meeting: what the district thinks of you decides the first impression
      this.flags['tm' + id] = 1; G.townlife?.metPerson(c);
      const tier = G.reputation.tier(n.h.x, n.h.z);
      if (tier === 'hostile') this.addBond(id, -2); else if (tier === 'friendly') this.addBond(id, 1);
    }
    const b = this.bond(id);
    const who: [string, string] = [`${c.name[0]} · ${c.job[0]}`, `${c.name[1]} · ${c.job[1]}`];
    const hurtByYou = this.flags['th' + id] === 1;
    const canPay = (k: number): boolean => G.cash >= k;
    const apology: [string, string] = [`Apologize ($40)`, `사과하기 ($40)`];
    void hash;
    const script: DScript = {};
    const say = (idn: string, line: [string, string], extra: Partial<DScript[string]> = {}): void => { script[idn] = { id: idn, who, text: line, ...extra }; };
    if (b <= ENEMY_AT) {
      say('start', s.enemy);
    } else if (hurtByYou && this.bandaged(id)) {
      say('start', s.hurt, { choices: [{ label: canPay(40) ? apology : ['Sorry... (not enough cash)', '미안해요... (돈이 부족해요)'], next: canPay(40) ? 'tf_apology' : 'tf_walk' }, { label: ['Walk away', '자리를 뜬다'], next: 'tf_walk' }] });
    } else if (b < 0) {
      say('start', s.angry, { choices: [{ label: canPay(40) ? apology : ['I\'m sorry. (not enough cash)', '미안해요. (돈이 부족해요)'], next: canPay(40) ? 'tf_apology' : 'tf_walk' }, { label: ['Leave', '떠난다'], next: 'tf_walk' }] });
    } else if (id === this.birthday && !this.flags['bg' + id]) {
      say('start', ['It\'s my birthday today! Nobody remembered... except you, maybe?', '오늘 제 생일이에요! 아무도 기억 못 했는데... 당신은 알았나요?'], { choices: [{ label: canPay(20) ? ['Happy birthday! A gift ($20)', '생일 축하해요! 선물 ($20)'] : ['Happy birthday!', '생일 축하해요!'], next: canPay(20) ? 'tf_bday' : 'tf_walk' }, { label: ['Oh, sorry, I forgot', '아, 미안해요 깜빡했어요'], next: 'tf_walk' }] });
    } else if (this.request && this.request.to === id) {
      say('start', [`A message from ${CITIZENS[this.request.from].name[0]}? How kind of you to bring it! Here, for your trouble.`, `${CITIZENS[this.request.from].name[1]}가 보낸 거예요? 가져와 줘서 고마워요! 수고비예요.`], { next: 'tr_done' });
      say('tr_done', ['You are a good soul. Come by again.', '정말 좋은 사람이네요. 또 들러요.']);
    } else if (G.society.tieOf(id) && b >= 8 && !this.flags['tgc' + id]) {
      const tie = G.society.tieOf(id)!;
      if (tie.role === 'member') {
        say('start', ['Between us: I am tired of this gang life. I would leave if I could afford the bus ticket.', '우리끼리 얘긴데, 갱단 생활이 지쳤어요. 버스표 값만 있으면 떠나고 싶어요.'], { choices: [{ label: canPay(50) ? ['Help him leave ($50)', '떠나도록 돕는다 ($50)'] : ['I wish I could (no cash)', '도와주고 싶은데요 (돈이 없어요)'], next: canPay(50) ? 'tg_leave' : 'tf_walk' }, { label: ['Stay out of it', '내 일이 아니에요'], next: 'tg_keep' }] });
      } else {
        say('start', ['It is rough living on this block. Will you keep it safe from the crews?', '이 구역에서 살기 힘들어요. 조직들로부터 지켜 줄래요?'], { choices: [{ label: ['I promise', '약속할게요'], next: 'tg_keep' }, { label: ['Not my problem', '내 일이 아니에요'], next: 'tf_walk' }] });
      }
      say('tg_leave', ['You mean it? Thank you. I will never forget this.', '정말요? 고마워요. 절대 잊지 않을게요.']);
      say('tg_keep', ['Thank you. It means more than you know.', '고마워요. 생각보다 큰 힘이 돼요.']);
    } else if (this.chapterReady(id)) {
      const k = this.chapterOf(id), ch = TOWN_STORIES[id][k];
      this.flags['ts' + id] = k + 1; G.saveDirty = true;
      const sc = chapterScript(who, ch);
      this.chat = { id, script: sc, last: '' };
      n.h.pauseT = 8; n.h.heading = Math.atan2(G.humans.player.x - n.h.x, G.humans.player.z - n.h.z);
      G.hud.toast(bi(`${c.name[0]}'s story, chapter ${k + 1} of ${TOWN_STORIES[id].length}`, `${c.name[1]}의 이야기 ${k + 1}/${TOWN_STORIES[id].length}장`), 2200);
      G.dialogue.start(sc, 'start', n.h, () => { this.chat = null; });
      return;
    } else if (b >= 3 && !this.request && relatives(id).some((r) => this.present(r.id)) && this.cool(`ask${id}`, 240)) {
      say('start', this.pick(s.friend, id * 5 + 1), { choices: [{ label: ['Ask if you can help', '도울 일이 있는지 묻는다'], next: 'tr_ask' }, { label: ['Just chat', '그냥 이야기한다'], next: 'tf_chat' }] });
      say('tr_ask', ['Actually, could you take a message to someone close to me? I will make it worth your while.', '실은, 제 가까운 사람에게 소식을 전해 줄 수 있어요? 수고비는 드릴게요.'], { choices: [{ label: ['Of course', '물론이죠'], next: 'tr_take' }, { label: ['Sorry, I am busy', '미안해요, 바빠요'], next: 'tf_walk' }] });
      say('tr_take', ['Thank you! I knew I could count on you.', '고마워요! 당신이라면 믿을 수 있죠.']);
    } else {
      const lines = b >= 3 ? s.friend : s.hi;
      say('start', this.pick(lines, id * 7 + Math.floor(this.clock / 60)), { choices: [{ label: ['Chat a while', '이야기 나누기'], next: 'tf_chat' }, { label: canPay(20) ? ['Give a small gift ($20)', '작은 선물 주기 ($20)'] : ['Say goodbye', '인사하고 가기'], next: canPay(20) ? 'tf_gift' : 'tf_walk' }] });
    }
    say('tf_walk', ['Alright. See you around.', '그래요. 또 봐요.']);
    say('tf_apology', ['...Thank you. I appreciate it. Let\'s put it behind us.', '...고마워요. 마음 써 줘서 고마워요. 이제 잊기로 해요.']);
    say('tf_chat', b >= 3 && this.cool(`perk${id}`, 90) ? s.perk : ['It\'s nice to just talk. Come by again.', '이렇게 이야기하니 좋네요. 또 들러요.']);
    say('tf_bday', ['You remembered! This is the best birthday present. Thank you!', '기억해 줬네요! 최고의 생일 선물이에요. 고마워요!']);
    say('tf_gift', ['For me? You really shouldn\'t have! Thank you.', '저한테요? 이러실 필요 없는데! 고마워요.']);
    this.chat = { id, script, last: '' };
    n.h.pauseT = 8; n.h.heading = Math.atan2(G.humans.player.x - n.h.x, G.humans.player.z - n.h.z);
    G.dialogue.start(script, 'start', n.h, () => { this.chat = null; });
  }

  /** How many chapters of this citizen's story you have heard, and whether the next one is unlocked (bond 3, 6, 9). */
  chapterOf(id: number): number { return this.flags['ts' + id] ?? 0; }
  chapterReady(id: number): boolean { const k = this.chapterOf(id); return !!TOWN_STORIES[id] && k < TOWN_STORIES[id].length && this.bond(id) >= 3 * (k + 1); }
  /** Start a scripted scene with a citizen (used by the dinner and by the town's events). */
  scene(id: number, script: DScript, npc: Human | null): void {
    this.chat = { id, script, last: '' };
    this.G.dialogue.start(script, 'start', npc, () => { this.chat = null; });
  }
  /** The citizen who works the counter of the shop you are standing in (set by Society), with the clerk's spot. */
  shop: { id: number; x: number; z: number } | null = null;
  /** A favour a friend asked: carry their message/parcel to somebody close to them. */
  request: { from: number; to: number; reward: number } | null = null;
  markers(): { x: number; z: number }[] {
    const h = this.request ? this.bound.get(this.request.to) : null;
    return h && h.active ? [{ x: h.x, z: h.z }] : [];
  }
  /** Apply what the conversation just did (the node on screen names the outcome). */
  private chatFx(): void {
    const c = this.chat, G = this.G, node = G.dialogue.node;
    if (!c || !node || node.id === c.last) return;
    c.last = node.id;
    const id = c.id, pers = CITIZENS[id].pers;
    const rm = /^r[ab]([+-]\d+)$/.exec(node.id);
    if (rm) { this.addBond(id, Number(rm[1])); G.audio.tink(); return; }
    if (node.id === 'tr_take') {
      const rel = relatives(id).filter((r) => this.present(r.id));
      if (rel.length && !this.request) {
        const to = rel[Math.floor(hash(this.clock + id) * rel.length)].id, pay = G.scaled(80 + Math.floor(hash(id + this.clock) * 70), 0.5);
        this.request = { from: id, to, reward: pay };
        const w = this.plan(to).lot, nm = CITIZENS[to].name;
        G.hud.toast(bi(`Errand: take this to ${nm[0]} (${CITIZENS[to].job[0]}) - usually around ${w ? G.society.lotNameOf(w)[0] : 'home'}. Blue dot on the map when near.`, `심부름: ${nm[1]}(${CITIZENS[to].job[1]})에게 전해 주세요 - 보통 ${w ? G.society.lotNameOf(w)[1] : '집'} 근처에 있어요. 가까이 가면 지도에 파란 점이 떠요.`), 4200);
      }
      return;
    }
    if (node.id === 'tr_done') {
      const r = this.request;
      if (r) { this.request = null; G.addCash(r.reward, 'other'); G.audio.cash(); G.progress.add('quests'); this.addBond(r.from, 2); this.addBond(r.to, 2); G.popups.spawn(G.humans.player.x, 3.2, G.humans.player.z, bi(`Delivered! +$${r.reward}`, `전달 완료! +$${r.reward}`), '#7fe0ff'); }
      return;
    }
    if (node.id === 'tg_leave') {
      if (G.pay(50)) { this.flags['tl' + id] = 1; this.flags['tgc' + id] = 1; this.addBond(id, 3); G.society.leaveGang(id); G.hud.toast(bi(`${CITIZENS[id].name[0]} has left the gang and is starting fresh.`, `${CITIZENS[id].name[1]}이(가) 갱단을 떠나 새 출발을 해요.`), 3200); }
      return;
    }
    if (node.id === 'tg_keep') { this.flags['tgc' + id] = 1; this.addBond(id, 2); if (G.gangs?.zones[G.society.zoneOf(id)]?.owner === 'player') { const v = G.scaled(60, 0.5); G.addCash(v, 'other'); G.popups.spawn(G.humans.player.x, 3, G.humans.player.z, bi(`Thanks for keeping us safe! +$${v}`, `우리를 지켜 줘서 고마워요! +$${v}`), '#ffd23a'); } return; }
    if (node.id === 'tf_bday') {
      if (G.pay(20)) { this.addBond(id, 3); this.flags['bg' + id] = 1; G.popups.spawn(G.humans.player.x, 3, G.humans.player.z, bi('Happy birthday!', '생일 축하해요!'), '#ffd23a'); }
      return;
    }
    if (node.id === 'tf_visit') {
      if (G.pay(25)) { this.addBond(id, 4); this.flags['th' + id] = 0; G.popups.spawn(G.humans.player.x, 3, G.humans.player.z, bi('Forgiven', '용서받았어요'), '#7fe0a0'); }
      return;
    }
    if (node.id === 'tf_apology') {
      if (G.pay(40)) { this.addBond(id, 4); this.flags['th' + id] = 0; G.popups.spawn(G.humans.player.x, 3, G.humans.player.z, bi('Forgiven', '용서받았어요'), '#7fe0a0'); }
    } else if (node.id === 'tf_gift') {
      if (G.pay(20)) this.addBond(id, pers === 'merchant' ? 3 : 2);
    } else if (node.id === 'tf_chat') {
      if (this.cool(`chat${id}`, 40)) this.addBond(id, 1);
      if (this.bond(id) >= 3 && node.text === SAY[pers].perk) this.perk(id);
    }
  }

  /** A friend's little favour, by personality. */
  private perk(id: number): void {
    const G = this.G, pl = G.humans.player;
    if (G.society.mayor === id) { G.addHeat(-60); G.hud.toast(bi('The mayor puts in a word for you: your heat drops.', '시장이 힘을 써 줬어요: 수배 열기가 내려가요.'), 3000); G.saveDirty = true; return; }
    switch (CITIZENS[id].pers) {
      case 'kind': pl.hp = pl.maxHp; G.hud.toast(bi('You feel better.', '기운이 났어요.'), 2400); break;
      case 'merchant': { const v = Math.round(G.scaled(45 + this.bond(id) * 8, 0.5) * G.society.mult(this.life[id].shop)); G.addCash(v, 'other'); G.hud.toast(bi(`A tip: +$${v}`, `팁 +$${v}`), 2400); break; }
      case 'shy': G.addHeat(-40); G.hud.toast(bi('Your heat dropped a little.', '수배 열기가 조금 식었어요.'), 2400); break;
      case 'rowdy': { const v = Math.round(G.scaled(30 + this.bond(id) * 5, 0.5) * G.society.mult(this.life[id].fun)); G.addCash(v, 'other'); G.hud.toast(bi(`Pocket money: +$${v}`, `용돈 +$${v}`), 2400); break; }
      case 'curious': G.hud.toast(bi('A hint: explore the corners of the districts - chests hide at the edges.', '힌트: 구역 구석을 뒤져 보세요 - 상자는 가장자리에 숨어 있어요.'), 3400); break;
    }
    G.saveDirty = true;
  }

  /** Citizens who are ill at home today. */
  readonly sick = new Set<number>();
  /** A celebration today (a wedding or an opening day) that you can attend. */
  event: { kind: 'wedding' | 'opening'; a: number; b: number; lot: Lot; from: number; to: number; told: boolean; done: boolean } | null = null;
  private tripT = new Map<number, number>();
  private eventFor(id: number, hour: number): Lot | null {
    const e = this.event;
    return e && (id === e.a || id === e.b) && hour >= e.from && hour < e.to ? e.lot : null;
  }
  private lotName(l: Lot): [string, string] {
    const m: Record<string, [string, string]> = { suburb: ['the suburbs', '교외'], oldtown: ['Old Town', '올드타운'], beach: ['the beach', '해변'], downtown: ['Downtown', '시내'], plaza: ['the plaza', '광장'], park: ['the park', '공원'] };
    return m[l.district as string] ?? ['town', '마을'];
  }
  /** A new game day: who moves house, who is ill, and whether a celebration is on. */
  private newDay(day: number): void {
    const G = this.G, f = this.flags, lots = G.humans.walkable;
    this.sick.clear(); this.event = null;
    const ill = Math.floor(hash(day * 17 + 3) * CAST);
    if (hash(day * 19 + 5) < 0.35 && !this.away.has(ill)) this.sick.add(ill);
    const mv = Math.floor(hash(day * 23 + 9) * CAST);
    const shares = relatives(mv).some((r) => r.rel === 'sibling' || r.rel === 'couple');
    if (hash(day * 29 + 1) < 0.25 && !shares) {
      const to = lots.filter((l) => ['suburb', 'oldtown', 'beach'].includes(l.district as string));
      const l = to[Math.floor(hash(day * 31 + mv) * to.length) % to.length];
      if (l && l !== this.life[mv].home) {
        this.life[mv].home = l; f['mv' + mv] = lots.indexOf(l) + 1; G.saveDirty = true;
        if (this.bond(mv) >= 3) this.pendingNews.push([`${CITIZENS[mv].name[0]} has moved to ${this.lotName(l)[0]}.`, `${CITIZENS[mv].name[1]}이(가) ${this.lotName(l)[1]}(으)로 이사했어요.`]);
      }
    }
    if (this.sick.size) {
      const i = [...this.sick][0];
      if (this.bond(i) >= 3) this.pendingNews.push([`${CITIZENS[i].name[0]} is ill and stays in bed today.`, `${CITIZENS[i].name[1]}이(가) 아파서 오늘은 쉬어요.`]);
    }
    for (const [a, b, rel] of RELS) {
      if (this.bond(a) < 6 || this.bond(b) < 6 || this.sick.has(a) || this.sick.has(b) || this.away.has(a) || this.away.has(b)) continue;
      const key = (rel === 'couple' ? 'wed' : 'opn') + a;
      if (f[key]) continue;
      f[key] = 1; G.saveDirty = true;
      this.event = { kind: rel === 'couple' ? 'wedding' : 'opening', a, b, lot: this.life[a].fun, from: 16, to: 17.5, told: false, done: false };
      break;
    }
  }
  private pendingNews: [string, string][] = [];
  private updateEvent(): void {
    const G = this.G, e = this.event;
    if (G.state === 'play' && this.pendingNews.length && G.clock.hour >= 8) { const n = this.pendingNews.shift()!; G.hud.toast(bi(n[0], n[1]), 3200); }
    if (!e || e.done) return;
    const h = G.clock.hour;
    if (!e.told && h >= 8 && G.state === 'play') {
      e.told = true;
      const A = CITIZENS[e.a].name, B = CITIZENS[e.b].name, w = this.lotName(e.lot);
      G.hud.toast(e.kind === 'wedding' ? bi(`${A[0]} and ${B[0]} are getting married at 4 pm in ${w[0]}! You are invited.`, `${A[1]}와(과) ${B[1]}의 결혼식이 오후 4시 ${w[1]}에서 열려요! 초대받았어요.`) : bi(`${A[0]} and ${B[0]} open a shop together at 4 pm in ${w[0]}. Come by!`, `${A[1]}와(과) ${B[1]}가 오후 4시 ${w[1]}에서 함께 가게를 열어요. 들러 보세요!`), 4200);
    }
    if (h >= e.from && h < e.to && G.state === 'play' && !G.inside) {
      const p = G.humans.player, cx = (e.lot.x0 + e.lot.x1) / 2, cz = (e.lot.z0 + e.lot.z1) / 2;
      if (Math.hypot(p.x - cx, p.z - cz) < Math.max(e.lot.x1 - e.lot.x0, e.lot.z1 - e.lot.z0) * 0.5 + 18) {
        e.done = true;
        const gift = G.scaled(e.kind === 'wedding' ? 120 : 80, 0.5);
        G.addCash(gift, 'other'); G.audio.cash(); G.progress.add('quests');
        this.addBond(e.a, 2); this.addBond(e.b, 2);
        G.popups.spawn(p.x, 3.2, p.z, e.kind === 'wedding' ? bi(`The happy couple thank you! +$${gift}`, `신랑 신부가 고마워해요! +$${gift}`) : bi(`Opening-day gift! +$${gift}`, `개업 선물! +$${gift}`), '#ffd23a');
      }
    } else if (h >= e.to) e.done = true;
  }

  /** Close friends, sweethearts and siblings out together walk side by side. */
  private pairWalks(): void {
    for (const [a, b, rel] of RELS) {
      if (rel === 'rival' || rel === 'colleague') continue;
      const A = this.bound.get(a), B = this.bound.get(b);
      if (!A || !B) continue;
      const together = A.lot === B.lot && !A.dest && !B.dest && !A.cross && !B.cross && A.state === St.Walk && B.state === St.Walk && ['leisure', 'lunch', 'party'].includes(this.doing(a)) && this.doing(a) === this.doing(b);
      if (together && !B.buddy) { B.buddy = A; A.leads = true; }
      else if (!together && B.buddy === A) { B.buddy = null; A.leads = false; }
    }
  }

  /** Today's birthday (one citizen per game day, by the day count). */
  birthday = -1;
  private bdayDay = -1;
  private bdayToast = false;
  private updateBirthday(): void {
    const G = this.G, day = G.clock.day;
    if (day !== this.bdayDay) { this.bdayDay = day; this.newDay(day); this.birthday = Math.floor(hash(day * 31 + 7) * CAST); this.bdayToast = false; this.flags['bg' + this.birthday] = 0; }
    if (!this.bdayToast && G.clock.hour >= 8 && G.state === 'play') { this.bdayToast = true; G.hud.toast(bi(`Today is ${CITIZENS[this.birthday].name[0]}'s birthday!`, `오늘은 ${CITIZENS[this.birthday].name[1]}의 생일이에요!`), 3200); }
  }

  private wasInClinic = false;
  /** Walking into the clinic while somebody you hurt is a patient: a bedside visit (flowers, $25) that mends things. */
  private clinicVisit(): void {
    const G = this.G, here = G.inside?.id === 'hospital';
    const enter = here && !this.wasInClinic;
    this.wasInClinic = here;
    if (!enter || G.dialogue.active || this.chat) return;
    const id = [...this.away.keys()].find((k) => this.flags['th' + k] === 1);
    if (id === undefined) return;
    const c = CITIZENS[id], who: [string, string] = [`${c.name[0]} · ${bi('Patient', '환자')}`, `${c.name[1]} · ${'환자'}`];
    who[0] = `${c.name[0]} · Patient`;
    const can = G.cash >= 25;
    const script: DScript = {
      start: { id: 'start', who, text: ['*lies in bed with a bandage* You... came?', '*붕대를 감고 침대에 누워 있다* 당신이... 왔어요?'], choices: [{ label: can ? ['Bring flowers ($25)', '꽃을 건넨다 ($25)'] : ['Say sorry (no money for flowers)', '사과한다 (꽃 살 돈이 없어요)'], next: can ? 'tf_visit' : 'tf_walk' }, { label: ['Leave quietly', '조용히 나간다'], next: 'tf_walk' }] },
      tf_walk: { id: 'tf_walk', who, text: ['...Get well soon is all I can say.', '...어서 낫기만 바랄 뿐이에요.'] },
      tf_visit: { id: 'tf_visit', who, text: ['Flowers... for me? Alright. I forgive you. Just be careful out there.', '꽃을... 저에게요? 좋아요. 용서할게요. 밖에서 조심해요.'] },
    };
    this.chat = { id, script, last: '' };
    G.dialogue.start(script, 'start', null, () => { this.chat = null; });
  }

  /** While you stand inside a shop the town is paused, but a chat with the clerk still plays out. */
  insideTick(): void { if (this.chat) { this.chatFx(); if (!this.G.dialogue.active) this.chat = null; } }

  update(dt: number): void {
    const G = this.G, p = G.humans.player;
    this.clock += dt;
    this.clinicVisit();
    this.updateBirthday();
    this.updateEvent();
    this.pairWalks();
    // the clinic stays: patients get better by the game hour
    let dirty = false;
    for (const [id, a] of [...this.away]) {
      a.left -= dt / 60; this.flags['ta' + id] = Math.max(0, Math.ceil(a.left * 10) / 10);
      if (a.left <= 0) {
        this.away.delete(id); this.flags['ta' + id] = 0; dirty = true;
        if (this.flags['th' + id] === 1) G.hud.toast(bi(`${CITIZENS[id].name[0]} is back from the clinic, with a bandage on.`, `${CITIZENS[id].name[1]}이(가) 붕대를 감고 병원에서 돌아왔어요.`), 2800);
      }
    }
    for (const [id, left] of [...this.bandage]) {
      if (this.away.has(id)) continue;
      const n = left - dt / 60;
      if (n <= 0) { this.bandage.delete(id); this.flags['tg' + id] = 0; dirty = true; } else { this.bandage.set(id, n); this.flags['tg' + id] = Math.ceil(n * 10) / 10; }
    }
    if (dirty) G.saveDirty = true;
    // unbind the ones who left (or were re-used for somebody else)
    for (const [id, h] of [...this.bound]) {
      const gone = !h.active || h.citizen !== id || h.role !== Role.Civ || h.named;
      const far = !gone && Math.hypot(h.x - p.x, h.z - p.z) > 130;
      if (gone || far) { if (!gone && h.citizen === id) h.citizen = -1; this.bound.delete(id); this.dropTag(id); }
    }
    // the town lives by its timetable: each citizen is at the lot their plan says, once you are close enough to see
    this.scan -= dt;
    if (this.scan <= 0 && G.state === 'play') {
      this.scan = 0.6;
      for (const [id, h] of [...this.bound]) {
        const pl = this.plan(id), d = Math.hypot(h.x - p.x, h.z - p.z);
        if (pl.lot === h.lot) { h.dest = null; this.tripT.delete(id); continue; }
        if (h.buddy) { h.buddy = null; }
        h.leads = false;
        if (!pl.lot) { if (d >= 30) { h.citizen = -1; h.dest = null; this.bound.delete(id); this.dropTag(id); G.humans.board(h, 20); } continue; }   // indoors or asleep: gone once unseen
        if (d >= 90) { G.humans.settle(h, pl.lot, p.x, p.z, 30); h.dest = null; continue; }              // far away: simply there
        h.dest = pl.lot;                                                                                 // in view: walk there, crossing the roads
        const t = (this.tripT.get(id) ?? 0) + 0.6; this.tripT.set(id, t);
        if (t > 150 && d >= 30) { G.humans.settle(h, pl.lot, p.x, p.z, 30); h.dest = null; this.tripT.delete(id); }
      }
      if (this.bound.size < MAX_BOUND) {
        const lc = (l: Lot): number => Math.hypot((l.x0 + l.x1) / 2 - p.x, (l.z0 + l.z1) / 2 - p.z);
        const cands = CITIZENS.filter((c) => { if (!this.present(c.id) || this.bound.has(c.id) || this.away.has(c.id)) return false; const l = this.plan(c.id).lot; return !!l && lc(l) < 110; });
        if (cands.length) {
          const c = cands[Math.floor(rand01() * cands.length)];
          let spare: Human | null = null, bd = Infinity;
          for (const h of G.humans.list) {
            if (!this.eligible(h)) continue;
            const d = Math.hypot(h.x - p.x, h.z - p.z);
            if (d < 40 || d >= bd) continue;                                           // somebody out of sight to borrow
            bd = d; spare = h;
          }
          if (spare) {
            this.bind(c, spare); const lot = this.plan(c.id).lot!; G.humans.settle(spare, lot, p.x, p.z, 30);
            for (const r of relatives(c.id)) {                                      // a partner who is out at the same place arrives with them
              if (r.rel === 'rival' || r.rel === 'colleague' || this.bound.has(r.id) || this.away.has(r.id) || this.plan(r.id).lot !== lot || this.bound.size >= MAX_BOUND) continue;
              const mate = G.humans.list.find((h) => this.eligible(h) && h !== spare && Math.hypot(h.x - p.x, h.z - p.z) > 40);
              if (!mate) break;
              this.bind(CITIZENS[r.id], mate); mate.lot = spare.lot; mate.dir = spare.dir; mate.s = spare.s - spare.dir * 1.1; mate.x = spare.x; mate.z = spare.z;
            }
          }
        }
      }
    }
    // tags, bandages
    for (const [id, h] of this.bound) {
      let tag = this.tags.get(id);
      const vis = !G.inside && h.active && (G.state === 'play' || G.state === 'dialog') && Math.hypot(h.x - p.x, h.z - p.z) < 16;
      if (!vis) { if (tag) tag.visible = false; continue; }
      if (!tag) { tag = this.makeTag(CITIZENS[id]); this.tags.set(id, tag); }
      tag.visible = true; tag.position.set(h.x, h.y + 2.2, h.z);
      const mat = tag.material as THREE.SpriteMaterial;
      mat.color.set(this.isEnemy(id) ? 0xff8a8a : this.bond(id) >= 3 ? 0xc8ffd2 : this.bandaged(id) ? 0xffe9b0 : 0xffffff);
    }
    // what they are doing: an icon over the name, an occasional mutter, a word with a neighbour
    for (const [id, h] of this.bound) {
      const doing = this.doing(id);
      let ic = this.icons.get(id);
      const vis = !G.inside && h.active && G.state === 'play' && Math.hypot(h.x - p.x, h.z - p.z) < 16;
      if (!vis) { if (ic) ic.visible = false; continue; }
      if (!ic) { ic = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false, fog: false })); ic.scale.set(0.5, 0.5, 1); ic.renderOrder = 10; G.scene.add(ic); this.icons.set(id, ic); }
      const em = DOING_ICON[doing];
      let tex = this.iconTex.get(em);
      if (!tex) { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d')!; g.font = '48px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(em, 32, 36); tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; this.iconTex.set(em, tex); }
      const im = ic.material as THREE.SpriteMaterial; if (im.map !== tex) { im.map = tex; im.needsUpdate = true; }
      ic.visible = true; ic.position.set(h.x, h.y + 2.68, h.z);
      // mutter to themselves now and then (only when nobody is in a hurry)
      const lines = MUTTER[doing];
      if (lines && !h.fleeing && h.state === St.Walk && Math.hypot(h.x - p.x, h.z - p.z) < 12 && this.clock - (this.muttered.get(id) ?? -99) > 22 + hash(id * 7 + Math.floor(this.clock / 22)) * 20) {
        this.muttered.set(id, this.clock);
        const ln = lines[Math.floor(hash(id + Math.floor(this.clock)) * lines.length)];
        G.popups.spawn(h.x, h.y + 3.0, h.z, bi(ln[0], ln[1]), '#ffffff');
      }
    }
    // two citizens who meet: a short exchange
    const ids = [...this.bound.keys()];
    for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) {
      const a = this.bound.get(ids[i])!, b = this.bound.get(ids[j])!, key = ids[i] + '-' + ids[j];
      if (!a.active || !b.active || G.inside || a.fleeing || b.fleeing || Math.hypot(a.x - b.x, a.z - b.z) > 6 || Math.hypot(a.x - p.x, a.z - p.z) > 18) continue;
      if (this.clock - (this.met.get(key) ?? -999) < 120) continue;
      this.met.set(key, this.clock);
      const ex = NEIGHBOUR[Math.floor(hash(ids[i] * 13 + ids[j]) * NEIGHBOUR.length)];
      G.popups.spawn(a.x, a.y + 3.0, a.z, bi(ex[0], ex[1]), '#ffe9b0');
      this.later.push({ t: this.clock + 1.8, f: () => { if (b.active) G.popups.spawn(b.x, b.y + 3.0, b.z, bi(ex[2], ex[3]), '#ffe9b0'); } });
    }
    for (let i = this.later.length - 1; i >= 0; i--) if (this.clock >= this.later[i].t) { this.later[i].f(); this.later.splice(i, 1); }
    for (const [id, ic] of this.icons) if (!this.bound.has(id)) ic.visible = false;
    // bandage mark above the name
    for (const [id, h] of this.bound) {
      if (!this.bandaged(id) || !h.active) { const m = this.marks.get(id); if (m) m.visible = false; continue; }
      let m = this.marks.get(id);
      if (!m) { m = this.makeBandage(); this.marks.set(id, m); }
      m.visible = !G.inside; m.position.set(h.x, h.y + 2.62, h.z);
    }
    for (const [id, m] of this.marks) if (!this.bound.has(id)) m.visible = false;
    if (this.chat) { this.chatFx(); if (!G.dialogue.active) this.chat = null; }
    this.enemies_(dt);
    // friends of the thugs who are taken off after a while
    for (const t of [...this.thugs]) { t.t -= dt; if (t.t <= 0 || !t.h.active) { if (t.h.active) G.humans.removeGangLater(t.h); this.thugs.splice(this.thugs.indexOf(t), 1); } }
  }

  private marks = new Map<number, THREE.Mesh>();
  private makeBandage(): THREE.Mesh {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.12, 0.12), new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false }));
    m.renderOrder = 10; m.rotation.z = 0.35;
    this.G.scene.add(m);
    return m;
  }

  /** Enemies who spot you shout, call the police, and (the rowdy ones) bring friends. */
  private enemies_(dt: number): void {
    void dt;
    const G = this.G, p = G.humans.player;
    if (G.state !== 'play' || G.inside) return;
    for (const [id, h] of this.bound) {
      if (!this.isEnemy(id) || !h.active || h.state === St.Down) continue;
      if (Math.hypot(h.x - p.x, h.z - p.z) > 22) continue;
      if (!this.cool(`foe${id}`, 150)) continue;
      const c = CITIZENS[id];
      G.popups.spawn(h.x, h.y + 3, h.z, bi('There they are!', '저기 있다!'), '#ff6e6e');
      if (G.stars === 0) G.humans.startWitnesses(h.x, h.z, 4, 1);
      if (c.pers === 'rowdy' && this.thugs.length < 2) {
        for (let k = 0; k < 2; k++) {
          const t = G.humans.spawnGang(h.x + (k ? 2.5 : -2.5), h.z + 1.5, 0x8a3b3b, false);
          if (t) { t.hostile = true; this.thugs.push({ h: t, t: 35 }); }
        }
        G.hud.toast(bi(`${c.name[0]} brought some friends!`, `${c.name[1]}이(가) 친구들을 데려왔어요!`), 2800);
      }
    }
  }
}
