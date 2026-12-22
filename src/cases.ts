import * as THREE from 'three';
import type { Game } from './game';
import type { Choice } from './choices';
import type { Human } from './humans';
import { bi } from './i18n';
import { rand01 } from './rng';
import { AREA_NAMES } from './reputation';

export type CaseKind = 'smuggle' | 'burglary' | 'arson';
interface Clue { x: number; z: number; found: boolean; mesh: THREE.Group; en: string; ko: string }
interface Case { kind: CaseKind; x: number; z: number; ax: number; az: number; heading: number; clues: Clue[]; stage: 'clues' | 'culprit'; culprits: Human[]; want: number; armed: boolean; born: number; caught0: number; retry: number }

const INFO: Record<CaseKind, { en: string; ko: string; clue: [string, string][]; news: [string, string]; pay: number }> = {
  smuggle: {
    en: 'Smuggling', ko: '밀수',
    clue: [['A crate with a fresh stencil, pried open.', '새로 칠한 표시가 있는 상자, 억지로 열린 흔적.'], ['A cut rope and a dropped glove.', '끊어진 밧줄과 떨어뜨린 장갑.'], ['A delivery note: "Midnight, behind the lot."', '배달 쪽지: "자정, 주차장 뒤."']],
    news: ['Dockhands report strange crates and men in the dark.', '부두 일꾼들이 수상한 상자와 어둠 속 사람들을 봤다고 해요.'], pay: 260,
  },
  burglary: {
    en: 'Burglary', ko: '빈집털이',
    clue: [['A broken window latch and glass on the path.', '깨진 창문 걸쇠와 길 위의 유리 조각.'], ['Muddy footprints leading away.', '멀어지는 진흙 발자국.'], ['A dropped bag with a torn strap.', '끈이 찢어진 가방 하나.']],
    news: ['A house window was smashed last night. Somebody saw a figure run off.', '어젯밤 한 집 창문이 깨졌어요. 달아나는 사람을 봤다는 이야기가 있어요.'], pay: 220,
  },
  arson: {
    en: 'Arson attempt', ko: '방화 시도',
    clue: [['A red fuel can behind the shop.', '가게 뒤에 놓인 빨간 기름통.'], ['A burnt match book.', '타다 만 성냥갑.'], ['Boot prints in spilled fuel.', '엎질러진 기름 속 부츠 자국.']],
    news: ['The smell of fuel behind a shop. Neighbours are worried.', '가게 뒤에서 기름 냄새가 나요. 이웃들이 불안해해요.'], pay: 240,
  },
};
const KINDS = Object.keys(INFO) as CaseKind[];
const REPORT_PAY = 120;

/**
 * Night cases. Now and then, at night, something fishy happens in a part of town: smuggling, a burglary or an arson attempt. The radio and the day's list
 * point at the area (a rough mark on the map). Find three clues there (F at each; they glint from far off with the flashlight) and the culprits show on the map.
 * Then catch them yourself (more pay) or report them to the police (safe, a good word in the neighbourhood). The case starts at night but is worked at any
 * hour; a case nobody solves goes cold after two days. One at a time. Not saved across a reload.
 */
export class Cases {
  private cur: Case | null = null;
  private timer = 240;
  private mats = { a: new THREE.MeshLambertMaterial({ color: 0x8a6a45 }), b: new THREE.MeshLambertMaterial({ color: 0xc23a3a }), glint: new THREE.MeshBasicMaterial({ color: 0xb48bff, transparent: true, opacity: 0.9, fog: false }) };
  /** Cases solved this session, by kind (for the tests). */
  solved: Record<CaseKind, number> = { smuggle: 0, burglary: 0, arson: 0 };

  constructor(private game: Game) {}

  get active(): boolean { return !!this.cur; }
  get kind(): CaseKind | null { return this.cur?.kind ?? null; }
  get stage(): 'clues' | 'culprit' | null { return this.cur?.stage ?? null; }
  get found(): number { return this.cur ? this.cur.clues.filter((c) => c.found).length : 0; }
  get total(): number { return KINDS.reduce((n, k) => n + ((this.game.save.flags?.['case_' + k] ?? 0) > 0 ? 1 : 0), 0); }
  get count(): number { return this.game.save.flags?.case_n ?? 0; }
  get culprits(): Human[] { return this.cur?.culprits ?? []; }
  get clues(): { x: number; z: number; found: boolean }[] { return this.cur?.clues ?? []; }
  get target(): { x: number; z: number; label: string } | null {
    const c = this.cur;
    if (!c) return null;
    const nm = bi(INFO[c.kind].en, INFO[c.kind].ko);
    if (c.stage === 'culprit') { const h = c.culprits.find((q) => this.alive(q)); return { x: h?.x ?? c.x, z: h?.z ?? c.z, label: `${bi('Case', '사건')}: ${nm}` }; }
    return { x: c.ax, z: c.az, label: `${bi('Case', '사건')}: ${nm}` };
  }

  private alive(h: Human): boolean { return h.active && h.gang && !h.ko && h.hp > 0 && h.state !== 6 && h.state !== 7 && h.state !== 8; }
  private bad(): boolean { const w = this.game.weatherKind; return w === 'rain' || w === 'storm' || w === 'snow' || w === 'fog'; }

  markers(): { x: number; z: number; color: string; flash: boolean }[] {
    const c = this.cur, G = this.game;
    if (!c) return [];
    if (c.stage === 'culprit') {
      const list = c.culprits.filter((h) => this.alive(h)).map((h) => ({ x: h.x, z: h.z, color: '#ff5a5a', flash: true }));
      return list.length ? list : [{ x: c.x, z: c.z, color: '#ff5a5a', flash: true }];
    }
    const out = [{ x: c.ax, z: c.az, color: '#b48bff', flash: true }];
    // a good friend tells you where the first clue lies
    if (G.npcs.friendList().some((f) => f.level >= 1)) { const k = c.clues.find((q) => !q.found); if (k) out.push({ x: k.x, z: k.z, color: '#d9c2ff', flash: false }); }
    return out;
  }

  private spot(from: { x: number; z: number }, min: number, max: number): { x: number; z: number; heading: number; dx: number; dz: number; side: number; hw: number } | null {
    const segs = this.game.world.segments.filter((s) => s.len >= 24 && Math.hypot(s.x - from.x, s.z - from.z) > min && Math.hypot(s.x - from.x, s.z - from.z) < max);
    if (!segs.length) return null;
    const s = segs[Math.floor(rand01() * segs.length)];
    const side = rand01() < 0.5 ? 1 : -1, along = (rand01() - 0.5) * s.len * 0.2, off = s.hw + 2.4;   // (the pavement, like the chests: never inside a building)
    return { x: s.x + s.dx * along - s.dz * side * off, z: s.z + s.dz * along + s.dx * side * off, heading: Math.atan2(s.dx, s.dz), dx: s.dx, dz: s.dz, side, hw: s.hw };
  }

  private clueMesh(kind: CaseKind, i: number, x: number, z: number): THREE.Group {
    const g = new THREE.Group(), m = this.mats;
    if (kind === 'smuggle' && i === 0) g.add(new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.6, 0.7), m.a));
    else if (kind === 'arson' && i === 0) g.add(new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.5, 0.2), m.b));
    else if (kind === 'burglary' && i === 1) for (let k = 0; k < 3; k++) { const f = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.02, 0.32), m.a); f.position.set((k % 2 ? 0.14 : -0.14), 0.02, k * 0.45); g.add(f); }
    else g.add(new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.12, 0.3), i === 2 ? m.a : m.b));
    g.children.forEach((c) => { c.position.y += 0.12; c.castShadow = true; });
    const spark = new THREE.Mesh(new THREE.OctahedronGeometry(0.16), m.glint); spark.name = 'spark'; spark.position.y = 1.2; g.add(spark);
    g.position.set(x, 0, z);
    return g;
  }

  start(kind?: CaseKind): boolean {
    const G = this.game;
    if (this.cur) return false;
    kind ??= KINDS[Math.floor(rand01() * KINDS.length)];
    const me = { x: G.focusX, z: G.focusZ };
    const at = this.spot(me, 60, 200) ?? this.spot(me, 20, 400);
    if (!at) return false;
    const clues: Clue[] = [];
    for (let i = 0; i < 3; i++) {
      const along = (i - 1) * (kind === 'burglary' ? 7 : 4);   // a trail for the burglar, a cluster for the rest, all along the pavement
      const x = at.x + at.dx * along, z = at.z + at.dz * along;
      const info = INFO[kind].clue[i];
      const mesh = this.clueMesh(kind, i, x, z);
      G.scene.add(mesh);
      clues.push({ x, z, found: false, mesh, en: info[0], ko: info[1] });
    }
    // the rough mark on the map is off to one side so the area has to be searched
    const ja = rand01() * Math.PI * 2;
    this.cur = { kind, x: at.x, z: at.z, ax: at.x + Math.cos(ja) * 22, az: at.z + Math.sin(ja) * 22, heading: at.heading, clues, stage: 'clues', culprits: [], want: 0, armed: false, born: G.clock.day, caught0: G.thieves.caught, retry: 0 };
    const an = AREA_NAMES[G.reputation.area(at.x, at.z)], area = an ? bi(an[0], an[1]) : '';
    const [ne, nk] = INFO[kind].news;
    G.news.report('rumor', true, undefined, [ne, nk]);
    G.hud.toast(bi(`Night case: ${INFO[kind].en}${area ? ' near ' + area : ''}. Search the purple area for 3 clues (F). A flashlight shows them from far off.`, `밤 사건: ${INFO[kind].ko}${area ? ' (' + area + ' 근처)' : ''}. 보라색 구역에서 단서 3개를 찾으세요 (F). 손전등을 켜면 멀리서도 보여요.`), 5200);
    return true;
  }

  /** The sandbox's "clear the case" switch. */
  clear(): void { if (this.cur) this.end(null); }

  private end(msg: string | null): void {
    const c = this.cur;
    if (c) {
      for (const k of c.clues) { k.mesh.removeFromParent(); k.mesh.traverse((o) => { if ((o as THREE.Mesh).geometry) (o as THREE.Mesh).geometry.dispose(); }); }
      for (const h of c.culprits) if (h.active && h.gang) this.game.humans.removeGangLater(h);
    }
    this.cur = null;
    this.timer = 360 + rand01() * 240;
    if (msg) this.game.hud.toast(msg, 3000);
  }

  private nearClue(): Clue | null {
    const c = this.cur, p = this.game.humans.player;
    if (!c || c.stage !== 'clues') return null;
    let best: Clue | null = null, bd = 2.8;
    for (const k of c.clues) { if (k.found) continue; const d = Math.hypot(k.x - p.x, k.z - p.z); if (d < bd) { bd = d; best = k; } }
    return best;
  }

  /** What F offers here: examine a clue, or report the culprits (within reach of the scene). */
  options(): Choice[] {
    const G = this.game, c = this.cur, out: Choice[] = [];
    if (!c || !G.onFoot) return out;
    const k = this.nearClue();
    if (k) out.push({ label: bi('Examine the clue', '단서 살펴보기'), run: () => this.examine(k) });
    const p = G.humans.player;
    if (c.stage === 'culprit' && Math.hypot(p.x - c.x, p.z - c.z) < 60) out.push({ label: bi(`Report them to the police ($${REPORT_PAY} reward)`, `경찰에 신고하기 (사례금 $${REPORT_PAY})`), run: () => this.report() });
    return out;
  }

  examine(k: Clue): void {
    const G = this.game, c = this.cur;
    if (!c || k.found) return;
    k.found = true; k.mesh.visible = false;
    G.audio.tink();
    G.hud.toast(bi(`Clue ${this.found}/3: ${k.en}`, `단서 ${this.found}/3: ${k.ko}`), 3600);
    if (this.found >= 3) this.reveal();
  }

  /** All three clues are in: the culprits are where the trail ends. */
  private reveal(): void {
    const G = this.game, c = this.cur!;
    c.stage = 'culprit';
    const lx = c.x + Math.sin(c.heading) * 8, lz = c.z + Math.cos(c.heading) * 8;   // (on the same pavement: a few steps on)
    c.x = lx; c.z = lz;
    if (c.kind === 'burglary') {
      c.caught0 = G.thieves.caught;
      if (!G.thieves.start({ x: lx, z: lz })) { c.want = 1; this.gangAt(lx, lz); }
    } else { c.want = c.kind === 'smuggle' ? 3 : 2; c.armed = c.kind === 'smuggle'; this.gangAt(lx, lz); }
    G.hud.toast(bi('You know where they are (red marker). Catch them yourself, or report them to the police (F near the scene).', '범인이 있는 곳을 알아냈어요 (빨간 마커). 직접 잡거나 현장 근처에서 F로 경찰에 신고하세요.'), 5000);
  }

  /** Put the missing culprits at the end of the trail (the street has only a few gang places: the rest come as soon as one is free). */
  private gangAt(x: number, z: number): void {
    const G = this.game, c = this.cur!;
    while (c.culprits.length < c.want) {
      const k = c.culprits.length;
      const at = [x + (k - (c.want - 1) / 2) * 2.4, z + (k % 2) * 1.6] as const;
      const h = G.humans.spawnGang(at[0], at[1], 0x4a4458, c.armed && k !== 1, 'street_brawler') ?? (this.makeRoom() ? G.humans.spawnGang(at[0], at[1], 0x4a4458, c.armed && k !== 1, 'street_brawler') : null);
      if (!h) return;
      h.hp = h.maxHp = c.armed ? 70 : 60; h.hostile = true; h.shot = false; h.riot = false; h.shooter = c.armed && k === 2;
      c.culprits.push(h);
    }
  }

  /** All the gang places are taken by the street crews: send the one farthest from the scene (and from you) home. Not while a boss is out. */
  private makeRoom(): boolean {
    const G = this.game, c = this.cur!;
    if (G.bosses.current) return false;
    let best: Human | null = null, bd = -1;
    for (const h of G.humans.gangMembers()) {
      if (c.culprits.includes(h) || Math.hypot(h.x - G.focusX, h.z - G.focusZ) < 25) continue;
      const d = Math.hypot(h.x - c.x, h.z - c.z);
      if (d > bd) { bd = d; best = h; }
    }
    if (!best) return false;
    G.humans.removeGang(best);
    return true;
  }

  private report(): void {
    const G = this.game, c = this.cur;
    if (!c || c.stage !== 'culprit') return;
    if (G.stars > 0) { G.hud.toast(bi('The police are after you. Lose them first.', '경찰이 당신을 쫓고 있어요. 먼저 따돌리세요.'), 2600); return; }
    if (c.kind === 'burglary' && G.thieves.active) G.thieves.release(null);
    this.finish(true);
  }

  private finish(reported: boolean): void {
    const G = this.game, c = this.cur!, kind = c.kind;
    const base = reported ? REPORT_PAY : INFO[kind].pay;
    const night = G.clock.phase === 'night' ? 1.1 : 1;
    const pay = Math.round(G.scaled(base, 0.4) * G.delivery.weatherMul() * night);
    G.addCash(pay, 'other');
    G.reputation.add(c.x, c.z, reported ? 8 : 4);
    if (reported) G.coolHeat(40, 0.8);
    G.progress.add('quests');
    G.bus.emit({ type: 'helped', x: c.x, z: c.z, amount: reported ? 3 : 2 });
    G.popups.spawn(c.x, 3, c.z, `${bi('Case solved!', '사건 해결!')} +$${pay}`, '#d9c2ff');
    G.audio.cash();
    const fl = (G.save.flags ??= {});
    fl['case_' + kind] = 1; fl.case_n = (fl.case_n ?? 0) + 1; G.saveDirty = true;
    this.solved[kind]++;
    let extra = '';
    if (fl.case_n % 5 === 0) { const b = G.scaled(400, 0.4); G.addCash(b, 'other'); extra = bi(` Detective bonus +$${b}!`, ` 수사관 보너스 +$${b}!`); }
    this.end(reported ? bi(`The police take them away: +$${pay}.${extra}`, `경찰이 범인을 데려가요: +$${pay}.${extra}`) : bi(`Caught! +$${pay}.${extra}`, `잡았어요! +$${pay}.${extra}`));
  }

  /** The phone's notebook: where the case stands. */
  notebook(): string {
    const c = this.cur;
    if (!c) return bi(`No open case. They turn up at night. Solved: ${this.count}.`, `열린 사건이 없어요. 밤에 생겨요. 해결한 사건: ${this.count}건.`);
    const nm = bi(INFO[c.kind].en, INFO[c.kind].ko);
    return c.stage === 'clues'
      ? bi(`Case: ${nm}. Clues ${this.found}/3 - search the purple area.`, `사건: ${nm}. 단서 ${this.found}/3 - 보라색 구역을 찾아보세요.`)
      : bi(`Case: ${nm}. The culprits are at the red marker: catch them or report them.`, `사건: ${nm}. 범인이 빨간 마커에 있어요: 잡거나 신고하세요.`);
  }

  update(dt: number): void {
    const G = this.game;
    if (G.state !== 'play') return;
    const c = this.cur;
    if (!c) {
      if (G.clock.band !== 'night' || G.inside || G.stars > 0 || G.mode === 'sandbox' || G.daily.active || !G.clock.auto || !G.sideOpen) return;
      this.timer -= dt * G.clock.trouble();
      if (this.timer <= 0) { if (!this.start()) this.timer = 30; }
      return;
    }
    if (G.clock.day - c.born >= 3) { this.end(bi('The trail went cold. Nobody solved the case.', '단서가 식었어요. 사건은 해결되지 않았어요.')); return; }
    const t = performance.now() / 1000;
    if (c.stage === 'clues') {
      // the clues glint: from far with the torch, close by without it (closer in the dark and in bad weather)
      const reach = (G.locks.lightOn ? 40 : G.clock.band === 'night' ? 9 : 14) * (this.bad() ? 0.7 : 1);
      for (const k of c.clues) {
        if (k.found) continue;
        const sp = k.mesh.getObjectByName('spark')!;
        sp.visible = Math.hypot(k.x - G.focusX, k.z - G.focusZ) < reach;
        sp.position.y = 1.1 + Math.sin(t * 3 + k.x) * 0.15; sp.rotation.y = t * 2;
      }
      return;
    }
    // the culprits
    if (c.kind === 'burglary') {
      if (G.thieves.caught > c.caught0) { this.finish(false); return; }
      if (!G.thieves.active && !c.culprits.some((h) => this.alive(h))) {
        // he got away (or never came): another runs once things calm down
        c.retry -= dt;
        if (c.retry <= 0) { c.retry = 25; if (G.thieves.start({ x: G.focusX, z: G.focusZ })) c.caught0 = G.thieves.caught; }
      }
    }
    if (c.want && c.culprits.length < c.want && Math.hypot(c.x - G.focusX, c.z - G.focusZ) < 140) this.gangAt(c.x, c.z);
    if (c.culprits.length) {
      for (const h of c.culprits) if (this.alive(h)) h.hostile = true;
      if (!c.culprits.some((h) => this.alive(h)) && c.kind !== 'burglary') this.finish(false);
      else if (c.kind === 'burglary' && c.culprits.length && !c.culprits.some((h) => this.alive(h))) this.finish(false);
    }
  }
}
