import { Beacon } from './beacon';
import type { Game } from './game';
import { bi } from './i18n';
import { rand01 } from './rng';

type Phase = 'idle' | 'pickup' | 'ride';

/**
 * Taxi fares. Drive a taxi and a passenger appears nearby; stop at the yellow marker to pick them up, then take them to the green marker before
 * the meter runs out. The fare grows with the distance and the time you save, and shrinks if you wreck the car on the way.
 */
export class TaxiJob {
  private phase: Phase = 'idle';
  private pick = new Beacon(0xffd23a, 4.2);
  private drop = new Beacon(0x3dff8a, 5);
  private from = { x: 0, z: 0 };
  private to = { x: 0, z: 0 };
  private time = 0;
  private dist = 0;
  private hpAtStart = 1;
  private cooldown = 6;
  private fares = 0;
  /** The passenger's small talk on the way: a line when they get in (where to) and a short story part way there. */
  private story: { at: number; line: string } | null = null;
  lastChat = '';
  private kind: 'normal' | 'rush' | 'vip' | 'group' = 'normal';
  private legs = 1;

  constructor(private game: Game) {
    game.scene.add(this.pick.group, this.drop.group);
    this.pick.visible = false; this.drop.visible = false;
  }

  get active(): boolean { return this.phase !== 'idle'; }
  get completed(): number { return this.fares; }

  markers(): { x: number; z: number; color: string }[] {
    if (this.phase === 'pickup') return [{ ...this.from, color: '#ffd23a' }];
    if (this.phase === 'ride') return [{ ...this.to, color: '#3dff8a' }];
    return [];
  }

  private roadPoint(minD: number, maxD: number): { x: number; z: number } | null {
    const G = this.game;
    const fx = G.focusX, fz = G.focusZ;
    const segs = G.world.segments.filter((s) => s.len >= 34 && s.hw >= 5.5);
    for (let tries = 0; tries < 60; tries++) {
      const s = segs[Math.floor(rand01() * segs.length)];
      const d = Math.hypot(s.x - fx, s.z - fz);
      if (d >= minD && d <= maxD) return { x: s.x + s.dx * (rand01() - 0.5) * s.len * 0.5, z: s.z + s.dz * (rand01() - 0.5) * s.len * 0.5 };
    }
    return null;
  }

  private cancel(msg?: string): void {
    this.phase = 'idle';
    for (const v of this.game.vehicles) if (v.passengers && (v.kind === 'taxi' || v.kind === 'tuktuk')) v.setPassengers(0);
    this.pick.visible = false; this.drop.visible = false;
    this.game.hud.showGig(false);
    this.cooldown = 8;
    if (msg) this.game.hud.toast(msg, 2400);
  }

  update(dt: number): void {
    const G = this.game;
    this.pick.update(dt); this.drop.update(dt);
    const d = G.driving;
    const taxi = !!d && !G.onFoot && (d.kind === 'taxi' || d.kind === 'tuktuk') && !G.inside && G.state === 'play';
    if (!taxi) { if (this.phase !== 'idle') this.cancel(bi('Fare cancelled', '손님 호출이 취소됐어요')); return; }
    if (G.stars > 0 && this.phase !== 'idle') { this.cancel(bi('Fare cancelled - the police are after you', '경찰이 쫓아와서 손님이 내렸어요')); return; }
    if (this.phase === 'idle') {
      this.cooldown -= dt;
      if (this.cooldown > 0 || G.stars > 0 || G.gigs.active || G.range.running || G.race.active || G.delivery.active) return;
      const p = this.roadPoint(60, 160);
      if (!p) { this.cooldown = 5; return; }
      const r = rand01();
      this.kind = r < 0.5 ? 'normal' : r < 0.7 ? 'rush' : r < 0.85 ? 'vip' : 'group';
      this.from = p; this.phase = 'pickup';
      this.pick.setPosition(p.x, p.z); this.pick.visible = true;
      const label = this.kind === 'rush' ? bi('A passenger in a hurry!', '급한 손님이에요!') : this.kind === 'vip' ? bi('A VIP passenger - double fare!', 'VIP 손님 - 요금 두 배!') : this.kind === 'group' ? bi('A group of friends - two stops!', '일행 손님 - 두 곳에 내려 주세요!') : bi('A passenger is waiting', '손님이 기다려요');
      G.hud.toast(`${bi('Taxi!', '택시!')} ${label} ${bi('Follow the yellow marker.', '노란 마커로 가세요.')}`, 3400);
      return;
    }
    const sp = d!.ctrl.speed;
    if (this.phase === 'pickup') {
      G.hud.showGig(true, bi('TAXI', '택시'), bi('Pick up the passenger', '손님 태우기'), `${Math.round(Math.hypot(this.from.x - d!.x, this.from.z - d!.z))} m`);
      if (Math.hypot(this.from.x - d!.x, this.from.z - d!.z) < 7 && sp < 7) {
        const dest = this.roadPoint(240, 620);
        if (!dest) { this.cancel(); return; }
        this.to = dest;
        this.dist = Math.hypot(dest.x - this.from.x, dest.z - this.from.z);
        this.time = (22 + this.dist / 9) * (this.kind === 'rush' ? 0.65 : 1);
        this.legs = this.kind === 'group' ? 2 : 1;
        this.hpAtStart = d!.ctrl.hp;
        this.phase = 'ride';
        d!.setPassengers(this.kind === 'group' ? 2 : 1);
        this.pick.visible = false;
        this.drop.setPosition(dest.x, dest.z); this.drop.visible = true;
        G.audio.cash();
        const chat = this.chat(dest.x, dest.z);
        this.story = { at: this.dist * 0.45, line: chat.story };
        this.lastChat = chat.go;
        G.hud.toast(`${bi('Passenger on board!', '손님 탑승!')} ${chat.go}`, 3600);
      }
      return;
    }
    // ride
    this.time -= dt;
    const left = Math.hypot(this.to.x - d!.x, this.to.z - d!.z);
    if (this.story && left < this.story.at) { G.hud.toast(this.story.line, 4200); this.lastChat = this.story.line; this.story = null; }
    G.hud.showGig(true, bi('TAXI', '택시'), `${bi('Destination', '목적지')}: ${Math.round(left)} m`, `${Math.max(0, Math.ceil(this.time))}s`);
    if (left < 8 && sp < 8) {
      const damage = Math.max(0, this.hpAtStart - d!.ctrl.hp);
      const mult = (this.kind === 'vip' ? 2 : this.kind === 'rush' ? 1.5 : 1) * G.clock.workPay();   // (night and rush-hour work pays more)
      const base = (120 + this.dist * 0.5) * (d!.kind === 'tuktuk' ? 0.85 : 1);
      const bonus = Math.max(0, this.time) * (this.kind === 'rush' ? 6 : 3);
      const fare = Math.max(40, Math.round((base + bonus) * mult - damage * 250));
      G.addCash(fare, 'gigs');
      G.progress.add('gigs');
      G.progress.add('fares');
      G.bus.emit({ type: 'helped', x: d!.x, z: d!.z, amount: 1 });
      this.fares++;
      G.popups.spawn(d!.x, 3, d!.z, `+$${fare}`, '#ffd23a');
      G.hud.toast(`${bi('Fare paid', '요금')} $${fare}${bonus > 20 ? ` (${bi('tip!', '팁!')})` : ''}`, 2600);
      if (this.legs > 1) {
        // the group wants a second stop, a bit further on
        const next = this.roadPoint(180, 480);
        if (next) {
          this.legs--;
          this.from = { x: d!.x, z: d!.z };
          this.to = next;
          this.dist = Math.hypot(next.x - d!.x, next.z - d!.z);
          this.time = 20 + this.dist / 9;
          this.hpAtStart = d!.ctrl.hp;
          this.drop.setPosition(next.x, next.z);
          G.hud.toast(bi('Next stop: the green marker.', '다음 목적지: 초록 마커.'), 2200);
          return;
        }
      }
      this.cancel();
      this.cooldown = 5;
    } else if (this.time <= -10) {
      this.cancel(bi('The passenger got out and walked away.', '손님이 화가 나서 내렸어요.'));
    }
  }

  /** Where they are going (by the district of the drop-off point) and a little story to go with it. */
  private chat(x: number, z: number): { go: string; story: string } {
    const lot = this.game.world.lots.find((l) => x >= l.x0 && x <= l.x1 && z >= l.z0 && z <= l.z1);
    const T: Record<string, [string, string, string, string]> = {
      beach: ['To the beach, please!', '해변으로 가 주세요!', '"I proposed there ten years ago. We go back every summer."', '"십 년 전에 거기서 청혼했어요. 여름마다 가요."'],
      oldtown: ['To the old town, please.', '구시가지로 가 주세요.', '"My grandma still sells dumplings there. Best in town."', '"할머니가 아직도 거기서 만두를 팔아요. 최고예요."'],
      downtown: ['Downtown, please. I am late!', '시내로요. 늦었어요!', '"Job interview. Wish me luck, I really need this one."', '"면접이에요. 행운을 빌어 주세요, 꼭 붙어야 해요."'],
      harbor: ['To the harbor, please.', '항구로 가 주세요.', '"My brother\'s boat comes in tonight. He has been away two years."', '"형 배가 오늘 밤 들어와요. 이 년 만이에요."'],
      suburb: ['Home, please. The suburbs.', '집으로 가 주세요. 주택가요.', '"Long day. My dog waits by the door every single evening."', '"긴 하루였어요. 강아지가 매일 저녁 문 앞에서 기다려요."'],
      park: ['To the park, please.', '공원으로 가 주세요.', '"I am meeting someone from the internet. Is that crazy? Be honest."', '"인터넷에서 만난 사람을 만나요. 이상한가요? 솔직히 말해 줘요."'],
      plaza: ['To the plaza, please.', '광장으로 가 주세요.', '"There is a street band tonight. They are friends of mine!"', '"오늘 밤 거리 공연이 있어요. 제 친구들이에요!"'],
    };
    const e = T[lot?.district ?? 'plaza'] ?? T.plaza;
    return { go: bi(e[0], e[1]), story: bi(e[2], e[3]) };
  }
}
