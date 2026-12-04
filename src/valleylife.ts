import * as THREE from 'three';
import { Beacon } from './beacon';
import { bi } from './i18n';
import type { Game } from './game';
import type { Room, ValleyKind } from './interiors';

type Pair = [string, string];
type Spot = { x: number; z: number };

/** Small talk and tips the tea house and the noodle bar hand out. */
const GOSSIP: Pair[] = [
  ['"The tunnel was dug in one winter. They say the mountain did not want to let the city through."', '"터널은 한 겨울에 뚫었대요. 산이 도시를 통과시키기 싫어했다나."'],
  ['"Old Han swears the pond has a pike as long as a canoe. Nobody believes him. Everybody fishes there."', '"한 영감님은 연못에 카누만 한 강꼬치고기가 있대요. 아무도 안 믿지만 다들 거기서 낚시해요."'],
  ['"Quiet town, yes. But the post office never closes its books before the last parcel is delivered."', '"조용한 동네 맞아요. 그래도 우체국은 마지막 소포가 도착해야 장부를 덮죠."'],
  ['"Hardware Hal can fix anything and sells you three things you did not need."', '"철물점 핼 아저씨는 뭐든 고쳐 주고, 필요 없는 걸 세 개 더 팔아요."'],
  ['"On a still night you can hear the city from the church hill. Faint, like the sea."', '"고요한 밤엔 교회 언덕에서 도시 소리가 들려요. 바다처럼 희미하게."'],
  ['"Mrs. Sol\'s cat has run off again. It likes the church, the barn and the pond. Never the same one twice."', '"솔 아주머니네 고양이가 또 도망갔대요. 교회, 헛간, 연못을 좋아하는데 같은 곳은 두 번 안 가요."'],
  ['"If you are going to speed, do it on the ring road. The sheriff here is a sleepy man."', '"과속할 거면 순환로에서 하세요. 여기 보안관은 졸린 사람이에요."'],
  ['"Fruit from Han\'s stand tastes better in the rain. Do not ask me why."', '"한 씨 직판장 과일은 비 오는 날 더 맛있어요. 왜인지는 묻지 마세요."'],
];

type JobKind = 'parcel' | 'crates' | 'cat';
interface Job {
  kind: JobKind;
  /** Seconds left. */
  left: number;
  total: number;
  /** Parcel: the houses in order, then maybe the express stop in the city. Cat: the way home. */
  stops: Spot[];
  i: number;
  /** Crates picked up / the cat has been found. */
  got: number;
  need: number;
  express: boolean;
}

/**
 * What the shops and jobs of Pinewood Heights do (the doors and rooms are made in interiors.ts, the valley itself in outskirts.ts):
 *  - Post Office: a postcard for a friend, and the PARCEL ROUND (three houses on foot or by car, then an express parcel to a city shop through the tunnel).
 *  - Pine Tea House: tea and gossip, and MRS. SOL'S CAT (find it in one of five hiding places by its meow; carry it home).
 *  - Pine Needle Noodles: a hot bowl or a shift in the kitchen.
 *  - Heights Hardware: a work vest and spike strips.
 *  - Han's Farm Stand: a fruit basket, and the CRATE ROUNDUP (six crates have fallen off the cart across the fields).
 * Shops are used with F; the job of a shop with H (or the HIT button), like the scratch card in the city's Lucky Mart.
 */
export class ValleyLife {
  readonly group = new THREE.Group();
  private beacon = new Beacon(0xe8c04a, 3.2);
  job: Job | null = null;
  private cooldown = 0;
  private crates: { x: number; z: number; mesh: THREE.Object3D; taken: boolean }[] = [];
  private cat: { x: number; z: number; mesh: THREE.Object3D } | null = null;
  private hintT = 0;
  /** For the tests. */
  done = 0;

  constructor(private G: Game) {
    G.scene.add(this.group, this.beacon.group);
    this.beacon.visible = false;
  }

  // ---- regulars (a tenth off from the fifth purchase, a fifth off from the fifteenth)
  visits(id: string): number { return this.G.save.flags?.['vv-' + id] ?? 0; }
  tier(id: string): number { const v = this.visits(id); return v >= 15 ? 2 : v >= 5 ? 1 : 0; }
  price(id: string, base: number): number { return Math.max(1, Math.round(base * (1 - this.tier(id) * 0.1))); }
  private buy(room: Room, base: number): boolean {
    const G = this.G, before = this.tier(room.id);
    if (!G.pay(this.price(room.id, base))) return false;
    G.progress.add('buys');
    const f = (G.save.flags ??= {}); f['vv-' + room.id] = (f['vv-' + room.id] ?? 0) + 1; G.saveDirty = true;
    const now = this.tier(room.id);
    if (now > before) G.hud.toast(bi(`The folks here know you now: a ${now === 1 ? 'Regular' : 'VIP'} (${now * 10}% off).`, `이제 이 가게의 ${now === 1 ? '단골' : 'VIP'}이에요 (${now * 10}% 할인).`), 3400);
    return true;
  }

  private hurt(): boolean { const pl = this.G.humans.player; return pl.hp < pl.maxHp; }

  prompt(room: Room): string | null {
    const id = room.id as ValleyKind, p = (b: number): number => this.price(id, b);
    const job = (en: string, ko: string): string => this.job ? '' : `   ${bi(`[H / HIT] ${en}`, `[H / HIT] ${ko}`)}`;
    switch (id) {
      case 'post': return bi(`[F] Send a postcard - $${p(6)} (a friend likes you more)`, `[F] 엽서 보내기 - $${p(6)} (친구와 더 친해져요)`) + job('Parcel round (job)', '소포 배달 (일)');
      case 'tea': return bi(`[F] A pot of tea - $${p(8)} (+30% HP, and gossip)`, `[F] 차 한 주전자 - $${p(8)} (체력 +30%, 동네 소문)`) + job("Mrs. Sol's lost cat (job)", '솔 아주머니의 잃어버린 고양이 (일)');
      case 'noodles': return this.hurt() ? bi(`[F] Hot noodles - $${p(12)} (+60% HP)`, `[F] 따끈한 국수 - $${p(12)} (체력 +60%)`) : bi('[F] Work a shift in the kitchen', '[F] 주방 일 돕기 (짧은 근무)');
      case 'hardware': return bi(`[F] Work vest - $${p(150)} (+armour)   [H / HIT] Spike strip - $${p(190)}`, `[F] 작업 조끼 - $${p(150)} (방탄)   [H / HIT] 스파이크 스트립 - $${p(190)}`);
      case 'farmstand': return bi(`[F] A fruit basket - $${p(10)} (+40% HP)`, `[F] 과일 바구니 - $${p(10)} (체력 +40%)`) + job('Crate roundup (job)', '상자 모으기 (일)');
    }
    return null;
  }

  action(room: Room): void {
    const G = this.G, pl = G.humans.player;
    switch (room.id as ValleyKind) {
      case 'post': {
        const npcs = G.npcs;
        const pool = npcs.list.map((n) => n.def).filter((d) => npcs.level(d.id) < 2);
        if (!pool.length) { G.hud.toast(bi('Everyone in town already adores you!', '동네 사람들이 이미 당신을 좋아해요!')); return; }
        if (!this.buy(room, 6)) return;
        const d = pool[Math.floor(Math.random() * pool.length)];
        npcs.befriend(d.id, 1);
        G.popups.spawn(pl.x, 3, pl.z, bi(`A postcard for ${d.name[0]}!`, `${d.name[1]}에게 엽서!`), '#e8c04a');
        break;
      }
      case 'tea': {
        if (!this.buy(room, 8)) return;
        pl.hp = Math.min(pl.maxHp, pl.hp + pl.maxHp * 0.3);
        G.popups.spawn(pl.x, 3, pl.z, bi('Warm tea! +30% HP', '따뜻한 차! 체력 +30%'), '#7fc46a');
        const g = GOSSIP[Math.floor(Math.random() * GOSSIP.length)];
        G.hud.toast(bi(g[0], g[1]), 5200);
        G.skills.add('charm', 4);
        break;
      }
      case 'noodles':
        if (!this.hurt()) { G.streetShops.worked('noodles'); G.shops.shift('noodles', G.streetShops.wage('noodles', 38), ['Cook Bae', '배 요리사'], ['"Two more bowls for table four! Help me out: $#."', '"4번 테이블에 두 그릇 더요! 좀 도와줘요: #달러."'], ['Served the lunch rush', '점심 손님을 치렀어요']); return; }
        if (!this.buy(room, 12)) return;
        pl.hp = Math.min(pl.maxHp, pl.hp + pl.maxHp * 0.6);
        G.popups.spawn(pl.x, 3, pl.z, bi('Hot noodles! +60% HP', '따끈한 국수! 체력 +60%'), '#ff8a4d');
        break;
      case 'hardware':
        if (G.gear.count('vest') >= 5) { G.hud.toast(bi('You cannot carry more vests.', '조끼를 더 들고 다닐 수 없어요.')); return; }
        if (!this.buy(room, 150)) return;
        G.gear.give('vest', 1);
        G.popups.spawn(pl.x, 3, pl.z, bi('Work vest!', '작업 조끼!'), '#ff6a3d');
        break;
      case 'farmstand':
        if (!this.hurt()) { G.hud.toast(bi('You are not hungry!', '배고프지 않아요!')); return; }
        if (!this.buy(room, 10)) return;
        pl.hp = Math.min(pl.maxHp, pl.hp + pl.maxHp * 0.4);
        G.popups.spawn(pl.x, 3, pl.z, bi('Fresh fruit! +40% HP', '신선한 과일! 체력 +40%'), '#e85a4f');
        break;
    }
  }

  /** H (or HIT) inside a valley shop: the shop's job, or the hardware shop's spike strips. */
  press(room: Room): void {
    const G = this.G;
    switch (room.id as ValleyKind) {
      case 'hardware':
        if (G.gear.count('spikes') >= 4) { G.hud.toast(bi('You cannot carry more spike strips.', '스파이크 스트립을 더 들고 다닐 수 없어요.')); return; }
        if (!this.buy(room, 190)) return;
        G.gear.give('spikes', 1);
        G.popups.spawn(G.humans.player.x, 3, G.humans.player.z, bi('Spike strip!', '스파이크 스트립!'), '#ff6a3d');
        break;
      case 'post': this.start('parcel', room); break;
      case 'tea': this.start('cat', room); break;
      case 'farmstand': this.start('crates', room); break;
      default: break;
    }
  }

  // ---- the jobs
  private free(x: number, z: number): boolean {
    const w = this.G.world;
    if (w.boxes.some((b) => x > b.minX - 1.2 && x < b.maxX + 1.2 && z > b.minZ - 1.2 && z < b.maxZ + 1.2)) return false;
    if (w.circles.some((c) => Math.hypot(c.x - x, c.z - z) < c.r + 1.5)) return false;
    return true;
  }

  private start(kind: JobKind, room: Room): void {
    const G = this.G, out = G.world.out;
    if (!out) return;
    if (this.job) { G.hud.toast(bi('You are already on a job.', '이미 일을 하고 있어요.'), 2000); return; }
    if (this.cooldown > 0) { G.hud.toast(bi(`Nothing to do right now. Try again in ${Math.ceil(this.cooldown)} s.`, `지금은 할 일이 없어요. ${Math.ceil(this.cooldown)}초 뒤에 다시 와요.`), 2200); return; }
    const door = room.door;
    const job: Job = { kind, left: 0, total: 0, stops: [], i: 0, got: 0, need: 0, express: false };
    if (kind === 'parcel') {
      const pool = out.houseDoors.filter((h) => Math.hypot(h.x - door.x, h.z - door.z) < 240 && Math.hypot(h.x - door.x, h.z - door.z) > 30).sort(() => Math.random() - 0.5);
      let from: Spot = door;
      for (let n = 0; n < 3 && pool.length; n++) {
        pool.sort((a, b) => Math.hypot(a.x - from.x, a.z - from.z) - Math.hypot(b.x - from.x, b.z - from.z));
        const pick = pool.splice(Math.min(pool.length - 1, Math.floor(Math.random() * 3)), 1)[0];
        job.stops.push(pick); from = pick;
      }
      if (job.stops.length < 2) return;
      job.left = job.total = 150 + job.stops.length * 25;
      job.need = job.stops.length;
      G.hud.toast(bi('Postmaster: "Three parcels for the houses. One more is for the city, but that comes later." (gold marker)', '우체국장: "집 세 곳에 소포를 전해 줘요. 도시로 가는 건 그다음에요." (금색 표시)'), 4200);
    } else if (kind === 'crates') {
      const f = out.farm;
      for (let tries = 0; tries < 400 && job.stops.length < 6; tries++) {
        const a = Math.random() * Math.PI * 2, r = 14 + Math.random() * 70;
        const x = f.x + Math.cos(a) * r, z = f.z + Math.sin(a) * r;
        if (!this.free(x, z) || Math.hypot(x - door.x, z - door.z) < 20) continue;
        if (!(x < -355 && x > -870 && z > 160 && z < 480)) continue;
        if (job.stops.some((s) => Math.hypot(s.x - x, s.z - z) < 14)) continue;
        job.stops.push({ x, z });
      }
      if (job.stops.length < 4) return;
      job.need = job.stops.length;
      job.left = job.total = 80 + job.need * 18;
      this.crates = job.stops.map((s) => { const m = this.crateMesh(); m.position.set(s.x, 0, s.z); this.group.add(m); return { x: s.x, z: s.z, mesh: m, taken: false }; });
      G.hud.toast(bi('Farmer Han: "My cart lost six crates of apples somewhere in the fields! Gather them up." (red markers)', '한 영감님: "수레에서 사과 상자 여섯 개가 들판 어딘가에 떨어졌어요! 모아 줘요." (빨간 표시)'), 4200);
    } else {
      const spots = out.hideouts.filter((h) => this.free(h.x, h.z));
      const at = spots[Math.floor(Math.random() * spots.length)] ?? out.hideouts[0];
      job.stops = [{ x: door.x, z: door.z }];
      job.need = 1;
      job.left = job.total = 260;
      const m = this.catMesh(); m.position.set(at.x, 0, at.z); this.group.add(m);
      this.cat = { x: at.x, z: at.z, mesh: m };
      this.hintT = 3;
      G.hud.toast(bi('Mrs. Sol: "Pepper has run off again! Listen for her meow: the church, the barn, the pond, the gas station, the playground..."', '솔 아주머니: "페퍼가 또 도망갔어요! 야옹 소리를 들어 봐요: 교회, 헛간, 연못, 주유소, 놀이터..."'), 5200);
    }
    this.job = job;
  }

  private crateMesh(): THREE.Object3D {
    const g = new THREE.Group();
    const wood = new THREE.MeshStandardMaterial({ color: 0xb08968, roughness: 0.9 });
    g.add(new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.8, 0.9), wood));
    (g.children[0] as THREE.Mesh).position.y = 0.4;
    const fruit = new THREE.MeshStandardMaterial({ color: 0xe85a4f, roughness: 0.6 });
    for (let k = 0; k < 4; k++) { const f = new THREE.Mesh(new THREE.IcosahedronGeometry(0.2, 0), fruit); f.position.set(-0.3 + (k % 2) * 0.6, 0.9, -0.2 + Math.floor(k / 2) * 0.4); g.add(f); }
    return g;
  }

  private catMesh(): THREE.Object3D {
    const g = new THREE.Group();
    const fur = new THREE.MeshStandardMaterial({ color: 0xe0832f, roughness: 0.9 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.3, 0.7), fur); body.position.y = 0.3; g.add(body);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.28, 0.28), fur); head.position.set(0, 0.5, 0.42); g.add(head);
    for (const s of [-1, 1]) { const ear = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.12, 4), fur); ear.position.set(s * 0.1, 0.72, 0.42); g.add(ear); }
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.5), fur); tail.position.set(0, 0.55, -0.55); tail.rotation.x = -0.6; g.add(tail);
    g.scale.setScalar(1.3);
    return g;
  }

  private clear(): void {
    for (const c of this.crates) this.group.remove(c.mesh);
    this.crates = [];
    if (this.cat) { this.group.remove(this.cat.mesh); this.cat = null; }
    this.beacon.visible = false;
    this.G.hud.showGig(false);
  }

  private end(win: boolean, why?: string): void {
    const G = this.G, j = this.job;
    if (!j) return;
    const pl = G.humans.player;
    this.job = null;
    this.clear();
    this.cooldown = 25;
    if (!win) { G.hud.toast(why ?? bi('The job is over.', '일이 끝났어요.'), 3000); return; }
    this.done++;
    const f = (G.save.flags ??= {}); f.vvJobs = (f.vvJobs ?? 0) + 1; G.saveDirty = true;
    G.progress.add('quests');
    const fast = j.left > j.total * 0.4;
    if (j.kind === 'parcel') {
      const cash = G.scaled(55 * j.need + (fast ? 80 : 0) + (j.express ? 220 : 0), 0.5);
      G.addCash(cash, 'other'); G.skills.add('driving', 6);
      G.popups.spawn(pl.x, 3.4, pl.z, bi(`Parcel round done! +$${cash}${j.express ? ' (express too!)' : ''}`, `소포 배달 완료! +$${cash}${j.express ? ' (특급 포함!)' : ''}`), '#e8c04a');
    } else if (j.kind === 'crates') {
      const cash = G.scaled(45 * j.need + (fast ? 70 : 0), 0.5);
      G.addCash(cash, 'other'); G.skills.add('fighting', 4);
      G.popups.spawn(pl.x, 3.4, pl.z, bi(`All crates back! +$${cash}`, `상자를 다 찾았어요! +$${cash}`), '#e85a4f');
    } else {
      const cash = G.scaled(120 + (fast ? 40 : 0), 0.5);
      G.addCash(cash, 'other'); G.skills.add('charm', 20);
      G.popups.spawn(pl.x, 3.4, pl.z, bi(`Pepper is home! +$${cash}`, `페퍼가 집에 왔어요! +$${cash}`), '#7fc46a');
      G.hud.toast(bi('Mrs. Sol: "Bless you! There will always be a warm cup for you here."', '솔 아주머니: "고마워요! 여기엔 늘 따뜻한 차 한 잔이 있을 거예요."'), 3600);
    }
    G.flushSave();
  }

  /** The things to walk to now (for the minimaps). */
  markers(): { x: number; z: number; color: string }[] {
    const j = this.job;
    if (!j) return [];
    if (j.kind === 'crates') return this.crates.filter((c) => !c.taken).map((c) => ({ x: c.x, z: c.z, color: '#e85a4f' }));
    if (j.kind === 'cat') return j.got ? [{ ...j.stops[0], color: '#7fc46a' }] : [];
    const s = j.stops[j.i];
    return s ? [{ x: s.x, z: s.z, color: '#e8c04a' }] : [];
  }

  /** Outside, every frame. */
  update(dt: number): void {
    const G = this.G;
    this.cooldown = Math.max(0, this.cooldown - dt);
    this.beacon.update(dt);
    const j = this.job;
    if (!j) return;
    if (G.state !== 'play') return;
    if (G.inside) return;
    const px = G.focusX, pz = G.focusZ;
    j.left -= dt;
    const city = G.outskirts?.zone === 'city';
    if (city && !(j.kind === 'parcel' && j.i >= j.need)) { this.end(false, bi('You left the valley: the job is off.', '골짜기를 떠나서 일이 취소됐어요.')); return; }
    if (j.left <= 0) {
      if (j.kind === 'parcel' && j.i >= j.need) { j.express = false; G.hud.toast(bi('Too late for the express parcel, but the houses are done.', '특급 소포는 늦었지만 집 배달은 끝났어요.'), 2800); this.end(true); } else this.end(false, bi('Out of time!', '시간이 다 됐어요!'));
      return;
    }
    const mk = this.markers()[0];
    this.beacon.visible = !!mk && j.kind !== 'crates';
    if (mk && this.beacon.visible) this.beacon.setPosition(mk.x, mk.z);
    const t = `${Math.max(0, Math.ceil(j.left))}s`;
    if (j.kind === 'parcel') {
      G.hud.showGig(true, bi('PARCEL ROUND', '소포 배달'), j.i < j.need ? bi(`House ${j.i + 1}/${j.need}`, `${j.i + 1}/${j.need}번째 집`) : bi('Express to the city!', '도시로 특급 배달!'), t);
      const s = j.stops[j.i];
      if (s && Math.hypot(px - s.x, pz - s.z) < 4.2) {
        j.i++;
        if (j.i < j.need) { G.popups.spawn(px, 3, pz, bi('Delivered!', '배달 완료!'), '#e8c04a'); G.audio.cash(); }
        else if (!j.express) this.beginExpress(j);
        else this.end(true);
      }
    } else if (j.kind === 'crates') {
      G.hud.showGig(true, bi('CRATE ROUNDUP', '상자 모으기'), bi(`Crates ${j.got}/${j.need}`, `상자 ${j.got}/${j.need}`), t);
      for (const c of this.crates) {
        if (c.taken || Math.hypot(px - c.x, pz - c.z) > 2.6) continue;
        c.taken = true; c.mesh.visible = false; j.got++;
        G.popups.spawn(c.x, 2.4, c.z, bi('Crate!', '상자!'), '#e85a4f'); G.audio.cash();
        if (j.got >= j.need) { this.end(true); return; }
      }
    } else {
      const cat = this.cat;
      if (!j.got && cat) {
        const d = Math.hypot(px - cat.x, pz - cat.z);
        G.hud.showGig(true, bi('LOST CAT', '잃어버린 고양이'), bi('Listen for the meow...', '야옹 소리를 찾아요...'), t);
        this.hintT -= dt;
        if (this.hintT <= 0) {
          this.hintT = 4;
          G.hud.toast(d < 14 ? bi('Meow! Very close!', '야옹! 아주 가까워요!') : d < 35 ? bi('Meow... it is getting louder.', '야옹... 소리가 커져요.') : d < 80 ? bi('A faint meow somewhere.', '어디선가 희미한 야옹 소리.') : bi('Silence. Try another place.', '조용해요. 다른 곳을 찾아봐요.'), 1600);
        }
        if (d < 3.2) {
          j.got = 1; cat.mesh.visible = false;
          G.popups.spawn(cat.x, 2.4, cat.z, bi('Got Pepper! Take her home (green marker).', '페퍼를 찾았어요! 집으로 데려가요 (초록 표시).'), '#7fc46a');
        }
      } else {
        G.hud.showGig(true, bi('LOST CAT', '잃어버린 고양이'), bi('Take Pepper to the tea house', '페퍼를 찻집으로 데려가요'), t);
        const s = j.stops[0];
        if (Math.hypot(px - s.x, pz - s.z) < 4.2) this.end(true);
      }
    }
  }

  /** After the third house: one more parcel, for a shop in the city, through the tunnel. */
  private beginExpress(j: Job): void {
    const G = this.G;
    const mart = G.interiors.rooms.find((r) => r.id === 'mart');
    if (!mart || mart.door.x > 1e5) { this.end(true); return; }
    j.stops.push({ x: mart.door.x, z: mart.door.z });
    j.express = true;
    j.left += 140; j.total += 140;
    G.hud.toast(bi('Express parcel for Lucky Mart in the city! Drive through the tunnel (gold marker).', '도시 럭키 마트로 가는 특급 소포예요! 터널을 지나가요 (금색 표시).'), 4200);
  }
}
