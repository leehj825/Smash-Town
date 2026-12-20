import type { Game } from './game';
import type { Room, StreetKind } from './interiors';
import type { DScript } from './dialogue';
import { SKILL_NAMES, type Skill } from './skills';
import { bi } from './i18n';
import { rand01 } from './rng';

type Pair = [string, string];

/** The five books of the bookshop: each one read (once) teaches one skill a little. */
export const BOOKS: { title: Pair; skill: Skill }[] = [
  { title: ['Corners and Clutches', '코너와 클러치'], skill: 'driving' },
  { title: ['Steady Hands', '흔들리지 않는 손'], skill: 'shooting' },
  { title: ['The Iron Fist', '강철 주먹'], skill: 'fighting' },
  { title: ['Winning Friends in Town', '동네에서 친구 사귀는 법'], skill: 'charm' },
  { title: ['Quiet Footsteps', '조용한 발걸음'], skill: 'stealth' },
];

/** Questions for the cinema's quiz night: [question, right answer, wrong answer] (each in English and Korean). */
const QUIZ: [Pair, Pair, Pair][] = [
  [['What sets off a planted C4 charge?', 'C4 폭탄은 무엇으로 터뜨리나요?'], ['A second press of HIT', 'HIT를 한 번 더 누르기'], ['A timer', '타이머']],
  [['Who runs the donut shop?', '도넛 가게 주인은 누구죠?'], ['Donna', '도나'], ['Bonnie', '보니']],
  [['What hides you from the police for a while?', '잠시 경찰에게서 숨겨 주는 것은?'], ['A smoke grenade', '연막탄'], ['A spike strip', '스파이크 스트립']],
  [['Where can you rest and save for free?', '무료로 쉬고 저장할 수 있는 곳은?'], ['Your own house', '우리 집'], ['The bank', '은행']],
  [['What do spike strips do?', '스파이크 스트립은 무엇을 하나요?'], ['Pop the tyres behind you', '뒤따르는 차의 바퀴를 터뜨려요'], ['Heal you', '체력을 채워 줘요']],
  [['Where do people wait out the rain?', '비가 오면 사람들은 어디서 기다리죠?'], ['Under the bus stop roofs', '버스 정류장 지붕 아래'], ['In the bank', '은행 안']],
  [['What can you smash for cash?', '부수면 돈이 되는 것은?'], ['Hydrants, benches and cans', '소화전, 벤치, 쓰레기통'], ['Only cars', '자동차만']],
  [['When does the Starlight Cinema close?', '스타라이트 영화관은 언제 문을 닫나요?'], ['Around two in the morning', '새벽 2시쯤'], ['At sunset', '해질 무렵']],
  [['What does a street band leave you for staying to listen?', '길거리 밴드의 연주를 끝까지 들으면?'], ['A tip from the hat', '모자에서 팁이 나와요'], ['A wanted star', '수배 별 하나']],
];

/** Each street shop keeper has a short tale for each rank you reach (the second one is a clue about G or the town). */
const TALES: Record<string, { who: Pair; a: Pair; b: Pair }> = {
  mart: { who: ["Mr. Oh", "오 사장"], a: ["I opened at six every day for twenty years. You are one of the few who say good morning back. Here, a regular's tip: the scratch cards pay best on rainy days.", "이십 년 동안 매일 여섯 시에 문을 열었어요. 아침 인사를 받아 주는 건 몇 안 돼요. 단골 팁 하나: 복권은 비 오는 날이 제일 잘 맞아요."], b: ["Bigsby's men came for 'protection money' last spring. I paid. I am ashamed of it. Seeing you walk in every day makes me feel like I could say no next time.", "작년 봄에 빅스비 부하들이 '보호비'를 받으러 왔어요. 냈죠. 부끄러워요. 매일 당신이 들어오는 걸 보면 다음엔 거절할 수 있을 것 같아요."] },
  books: { who: ["Clerk Ivy", "점원 아이비"], a: ["Nobody asks for the dusty shelf. I keep it anyway: books nobody wants are the ones that taught me the most.", "먼지 쌓인 선반을 찾는 사람은 없어요. 그래도 둬요. 아무도 안 찾는 책이 제게 제일 많이 가르쳐 줬거든요."], b: ["Old Mrs. May used to bring her pupils here. One of them was Bigsby, if you can believe it. He bought a book on how towns are run and never returned the receipt.", "그랜마 메이가 제자들을 여기 데려오곤 했어요. 그중 한 명이 빅스비였다니까요. 도시가 어떻게 운영되는지 쓴 책을 사 가고는 영수증도 안 돌려줬죠."] },
  pizza: { who: ["Tony", "토니"], a: ["My grandfather built this oven brick by brick. The secret is not the dough. It is that you never leave the fire alone.", "할아버지가 이 화덕을 벽돌 하나씩 쌓았어요. 비법은 반죽이 아니에요. 불을 혼자 두지 않는 거죠."], b: ["One night a man in a grey coat ordered twelve pizzas to the harbour and paid triple. Twelve. For a boat with no crew in sight. I keep the receipt.", "어느 밤 회색 코트의 남자가 항구로 피자 열두 판을 시키고 세 배를 냈어요. 열두 판. 선원도 안 보이는 배에요. 영수증은 보관 중이에요."] },
  barber: { who: ["Marco", "마르코"], a: ["People tell their barber everything. Half the town's secrets pass through this chair. I cut them and forget them. Mostly.", "사람들은 이발사에게 다 말해요. 동네 비밀의 절반이 이 의자를 지나가죠. 머리와 같이 자르고 잊어요. 대부분은요."], b: ["A man who works at City Hall sat here and muttered about 'the letter G' while I trimmed him. I said nothing. You are the first person I am telling.", "시청 직원이 여기 앉아 '글자 G'에 대해 중얼거렸어요. 머리를 다듬는 동안 아무 말 안 했죠. 이걸 말하는 건 당신이 처음이에요."] },
  flowers: { who: ["Lily", "릴리"], a: ["Flowers are the only honest gift. They die, and everyone knows it, and people still give them.", "꽃은 유일하게 정직한 선물이에요. 시들 걸 다 알면서도 사람들은 주죠."], b: ["The mayor's office orders two hundred roses before every election and none after. I stopped asking who they are for. I wonder what they are covering.", "시장실은 선거 전에 장미 이백 송이를 주문하고 선거 뒤엔 안 해요. 누구한테 가는지 묻지 않게 됐죠. 무엇을 덮으려는 걸까요."] },
  cinema: { who: ["Projectionist Vic", "영사기사 빅"], a: ["Thirty years in a dark room, watching people watch. They are most honest when the lights go out.", "삼십 년째 어두운 방에서 사람들이 영화 보는 걸 봐요. 불이 꺼질 때 제일 솔직해지죠."], b: ["I screen a film for the mayor every year, alone, midnight. A comedy. He never laughs. Not once. Whatever he is hiding, it is heavy.", "해마다 시장을 위해 혼자, 자정에 영화를 틀어요. 코미디로요. 한 번도 안 웃어요. 뭘 숨기든 무거운 거예요."] },
  gym: { who: ["Coach Dee", "디 코치"], a: ["I tell every kid the same thing: nobody is born tough. You train until you stop being afraid of the person you were.", "아이들에게 늘 같은 말을 해요. 강하게 태어나는 사람은 없다고. 겁내던 자신이 무섭지 않아질 때까지 훈련하는 거라고."], b: ["Two of Bigsby's men trained here until they got their tattoo. Then they stopped coming. I do not think the gym was the problem. I think the letter was.", "빅스비 부하 둘이 문신을 받기 전까지 여기서 운동했어요. 그 뒤로 안 왔죠. 문제는 체육관이 아니라 그 글자였다고 생각해요."] },
  karaoke: { who: ["Mama Sun", "선 마마"], a: ["Nobody sings well here. That is the whole point. Come back and be bad with us.", "여기선 아무도 노래를 못해요. 그게 핵심이죠. 또 와서 우리랑 같이 못 불러요."], b: ["On festival night I lock up early and listen from the roof. Leo plays the finale. If you are there, wave, so I know the town still has people like you.", "축제의 밤엔 일찍 문을 닫고 옥상에서 들어요. 레오가 마지막 연주를 하죠. 당신이 거기 있으면 손을 흔들어요. 이 마을에 당신 같은 사람이 아직 있다는 걸 알게요."] },
};
interface Timing { kind: 'gym' | 'karaoke'; total: number; round: number; t: number; speed: number; score: number; pause: number; last: string }

/**
 * What the shops of the downtown shopping street do (the doors and rooms are made in interiors.ts): a snack and a scratch card, books that teach
 * skills, pizza, haircuts, flowers for a friend, quiz night at the cinema, a workout and karaoke. The two games with a moving marker are played
 * with H (or the HIT button on a touch screen), like the bowling in the arcade.
 */
export class StreetShops {
  constructor(private G: Game) {}

  private tm: Timing | null = null;
  private get st(): { books?: number; hair?: number; visits?: Record<string, number>; safe?: Record<string, number> } { return (this.G.save.street ??= {}); }

  /** How many times you have paid at this shop. */
  visits(id: string): number { return this.st.visits?.[id] ?? 0; }
  /** 0 newcomer, 1 regular (from 5 purchases), 2 VIP (from 15): regulars get a discount and bigger prizes. */
  tier(id: string): number { const v = this.visits(id); return v >= 15 ? 2 : v >= 5 ? 1 : 0; }
  static readonly TIER_NAME: Pair[] = [['', ''], ['Regular', '단골'], ['VIP', 'VIP']];
  price(id: string, base: number): number { return Math.max(1, Math.round(base * (1 - this.tier(id) * 0.1) * (this.sale?.id === id ? 0.7 : 1) * (this.st.safe?.[id] ? 0.95 : 1) * (this.G.cityEvents?.marketDay && (id === 'mart' || id === 'flowers') ? 0.9 : 1))); }

  /** The shop that holds a sale right now (30% off for a minute and a half), and the timer for the next one. */
  sale: { id: string; left: number } | null = null;
  private saleIn = 420;
  /** Runs outside: every 7 to 11 minutes one open shop on the street has a sale and the town hears about it. */
  tick(dt: number): void {
    const G = this.G;
    if (G.state !== 'play') return;
    if (this.sale) {
      this.sale.left -= dt;
      if (this.sale.left <= 0) { this.sale = null; this.saleIn = 420 + rand01() * 240; }
      return;
    }
    this.saleIn -= dt;
    if (this.saleIn > 0) return;
    const open = G.interiors.rooms.filter((r) => r.street && G.interiors.isOpen(r, G.clock.hour));
    if (!open.length) { this.saleIn = 60; return; }
    const r = open[Math.floor(rand01() * open.length)];
    this.sale = { id: r.id, left: 90 };
    G.hud.toast(bi(`SALE on Main Street: ${r.en} is 30% off for a minute and a half!`, `번화가 세일: ${r.ko} 90초 동안 30% 할인!`), 4200);
  }
  /** Pays for something at a street shop (with the regular's discount) and counts the visit; says so when you reach a new rank. */
  private buy(room: Room, base: number): boolean {
    const G = this.G, before = this.tier(room.id);
    if (G.reputation.refuses(room.door.x, room.door.z)) { G.hud.toast(bi('"We do not serve you." Win the neighbourhood back first.', '"당신한텐 안 팔아요." 먼저 동네의 마음을 돌리세요.'), 2800); return false; }
    if (!G.pay(this.price(room.id, base))) return false;
    G.progress.add('buys');
    const v = (this.st.visits ??= {});
    v[room.id] = (v[room.id] ?? 0) + 1;
    const now = this.tier(room.id);
    if (now > before) {
      const n = StreetShops.TIER_NAME[now];
      G.hud.toast(bi(`They know you here now: you are a ${n[0]} (${now * 10}% off, bigger prizes).`, `이제 이 가게의 ${n[1]}이에요 (${now * 10}% 할인, 상금 보너스).`), 3800);
      G.popups.spawn(G.humans.player.x, 3.4, G.humans.player.z, bi(n[0] + '!', n[1] + '!'), '#ffd23a');
      const tale = TALES[room.id];
      if (tale && G.mode === 'story') {
        const lines = now === 1 ? tale.a : tale.b;
        window.setTimeout(() => {
          if (G.dialogue.active || G.state !== 'play') return;
          G.dialogue.start({ t: { id: 't', who: tale.who, text: lines, fx: now === 2 ? { clue: 'shop-' + room.id, cash: 100 } : { cash: 40 } } }, 't', null);
        }, 1200);
      }
    }
    return true;
  }

  /** Shifts worked at a shop (save.flags). From the fifth you are on the staff: 40% more pay. */
  shifts(id: string): number { return this.G.save.flags?.['shift-' + id] ?? 0; }
  employee(id: string): boolean { return this.shifts(id) >= 5; }
  worked(id: string): void {
    const G = this.G, f = (G.save.flags ??= {});
    f['shift-' + id] = (f['shift-' + id] ?? 0) + 1;
    G.saveDirty = true;
    if (f['shift-' + id] === 5) G.hud.toast(bi('You are on the staff now: 40% more pay for shifts here.', '이제 직원이에요: 이 가게 근무 수당 40% 인상.'), 3800);
  }
  wage(id: string, base: number): number { return Math.round(base * (this.employee(id) ? 1.4 : 1)); }

  isStreet(room: Room): boolean { return !!room.street; }
  booksRead(): number { const b = this.st.books ?? 0; return BOOKS.filter((_, i) => b & (1 << i)).length; }

  prompt(room: Room): string | null {
    const r = this.rawPrompt(room), t = this.tier(room.id);
    const sale = this.sale?.id === room.id ? `  ${bi('SALE -30%', '세일 -30%')}` : '';
    return r && (t || sale) ? `${r}${t ? `   (${bi(StreetShops.TIER_NAME[t][0], StreetShops.TIER_NAME[t][1])})` : ''}${sale}` : r;
  }
  private rawPrompt(room: Room): string | null {
    const G = this.G;
    switch (room.id as StreetKind) {
      case 'mart': return bi(`[F] Snack - $${this.price('mart', 6)} (+25% HP)   [H / HIT] Scratch card - $${this.price('mart', 10)}`, `[F] 간식 - $${this.price('mart', 6)} (체력 +25%)   [H / HIT] 복권 - $${this.price('mart', 10)}`);
      case 'books': {
        const n = this.booksRead();
        return n >= BOOKS.length ? bi('[F] Help in the shop - a short shift', '[F] 서점 일 돕기 - 짧은 근무') : bi(`[F] Buy and read the next book - $${this.price('books', 30)} (${n}/${BOOKS.length} read)`, `[F] 다음 책 사서 읽기 - $${this.price('books', 30)} (${n}/${BOOKS.length}권 읽음)`);
      }
      case 'pizza': return G.humans.player.hp >= G.humans.player.maxHp ? bi('[F] Work a shift at the oven', '[F] 화덕 일 돕기 (짧은 근무)') : bi(`[F] A pizza - $${this.price('pizza', 15)} (+50% HP)`, `[F] 피자 - $${this.price('pizza', 15)} (체력 +50%)`);
      case 'barber': return bi(`[F] A haircut - $${this.price('barber', 40)} (a new hair colour)`, `[F] 이발 - $${this.price('barber', 40)} (머리색이 바뀌어요)`);
      case 'flowers': return bi(`[F] A bouquet for a friend - $${this.price('flowers', 25)} (they like you more)`, `[F] 친구에게 꽃다발 - $${this.price('flowers', 25)} (더 친해져요)`);
      case 'cinema': return bi(`[F] Quiz night - ticket $${this.price('cinema', 20)} (up to $120 in prizes)`, `[F] 퀴즈의 밤 - 입장권 $${this.price('cinema', 20)} (상금 최대 $120)`);
      case 'gym': return this.tm ? bi('Press [H / HIT] in the green!', '초록 구간에서 [H / HIT]!') : bi(`[F] Workout - $${this.price('gym', 25)} (a better fighter)`, `[F] 운동 - $${this.price('gym', 25)} (격투 실력 향상)`);
      case 'karaoke': return this.tm ? bi('Press [H / HIT] on the beat!', '박자에 맞춰 [H / HIT]!') : bi(`[F] Sing - $${this.price('karaoke', 30)} (prizes for a good score)`, `[F] 노래하기 - $${this.price('karaoke', 30)} (점수가 좋으면 상금)`);
    }
    return null;
  }

  action(room: Room): void {
    const G = this.G, pl = G.humans.player;
    if (this.tm) return;
    switch (room.id as StreetKind) {
      case 'mart':
        if (pl.hp >= pl.maxHp) { G.hud.toast(bi('You are not hungry!', '배고프지 않아요!')); return; }
        if (!this.buy(room, 6)) return;
        pl.hp = Math.min(pl.maxHp, pl.hp + pl.maxHp * 0.25);
        G.popups.spawn(pl.x, 3, pl.z, bi('Snack! +25% HP', '간식! 체력 +25%'), '#4dd36e');
        break;
      case 'books': {
        const next = BOOKS.findIndex((_, i) => !((this.st.books ?? 0) & (1 << i)));
        if (next < 0) { this.worked('books'); G.shops.shift('books', this.wage(room.id, 35), ['Clerk Ivy', '점원 아이비'], ['"Everything read? Help me shelve the new stock: $#."', '"다 읽으셨네요? 새 책 정리를 도와주면 #달러."'], ['Shelved the new books', '새 책을 정리했어요']); return; }
        if (!this.buy(room, 30)) return;
        this.st.books = (this.st.books ?? 0) | (1 << next);
        const bk = BOOKS[next];
        G.skills.add(bk.skill, 45);
        G.popups.spawn(pl.x, 3, pl.z, `${bi(bk.title[0], bk.title[1])}: ${bi(SKILL_NAMES[bk.skill][0], SKILL_NAMES[bk.skill][1])} +`, '#d9a066');
        G.hud.toast(bi(`You read "${bk.title[0]}" (${this.booksRead()}/${BOOKS.length}). Your ${SKILL_NAMES[bk.skill][0]} improves.`, `"${bk.title[1]}"을(를) 읽었어요 (${this.booksRead()}/${BOOKS.length}). ${SKILL_NAMES[bk.skill][1]} 실력이 늘었어요.`), 3400);
        G.errands.onBook(this.booksRead());
        if (this.booksRead() >= BOOKS.length) { G.addCash(250, 'other'); G.popups.spawn(pl.x, 3.6, pl.z, bi('Bookworm! +$250', '책벌레! +$250'), '#ffd23a'); }
        G.flushSave();
        break;
      }
      case 'pizza':
        if (pl.hp >= pl.maxHp) { this.worked('pizza'); G.shops.shift('pizza', this.wage(room.id, 40), ['Tony', '토니'], ['"Oven is hungry! Help with the dough: $#."', '"화덕이 배고파요! 반죽 좀 도와주면 #달러."'], ['Fed the oven', '화덕 일을 마쳤어요']); return; }
        if (!this.buy(room, 15)) return;
        pl.hp = Math.min(pl.maxHp, pl.hp + pl.maxHp * 0.5);
        G.popups.spawn(pl.x, 3, pl.z, bi('Hot pizza! +50% HP', '따끈한 피자! 체력 +50%'), '#ff6b4a');
        break;
      case 'barber': {
        if (!this.buy(room, 40)) return;
        this.st.hair = ((this.st.hair ?? 0) + 1) % G.hairCount;
        G.applyHair(this.st.hair);
        G.popups.spawn(pl.x, 3, pl.z, bi('Fresh cut!', '새 머리!'), '#5aa9ff');
        G.flushSave();
        break;
      }
      case 'flowers': {
        const npcs = G.npcs;
        const pool = npcs.list.map((n) => n.def).filter((d) => npcs.level(d.id) < 2);
        const liked = pool.filter((d) => npcs.friendship(d.id) > 0);
        const pickFrom = liked.length ? liked : pool;
        if (!pickFrom.length) { G.hud.toast(bi('Everyone in town already adores you!', '동네 사람들이 이미 당신을 좋아해요!')); return; }
        if (!this.buy(room, 25)) return;
        const d = pickFrom[Math.floor(rand01() * pickFrom.length)];
        npcs.befriend(d.id, 2);
        G.popups.spawn(pl.x, 3, pl.z, bi(`Flowers for ${d.name[0]}!`, `${d.name[1]}에게 꽃다발!`), '#ff7fb0');
        G.flushSave();
        break;
      }
      case 'cinema':
        if (!this.buy(room, 20)) return;
        this.quiz();
        break;
      case 'gym':
        if (!this.buy(room, 25)) return;
        this.startTiming('gym', 5);
        break;
      case 'karaoke':
        if (!this.buy(room, 30)) return;
        this.startTiming('karaoke', 8);
        break;
    }
  }

  /** H (or HIT) inside a street shop: a press in the game that is running, or the scratch card in the mart. */
  press(room: Room): void {
    if (this.tm) { this.hit(); return; }
    if (room.id !== 'mart') return;
    const G = this.G, pl = G.humans.player;
    if (!this.buy(room, 10)) return;
    const r = rand01();
    if (r < 0.45) G.popups.spawn(pl.x, 3, pl.z, bi('Not a winner', '꽝'), '#9aa0ad');
    else if (r < 0.72) this.prize(15, room.id);
    else if (r < 0.87) this.prize(40, room.id);
    else if (r < 0.95) { G.gear.give('donut', 1); G.popups.spawn(pl.x, 3, pl.z, bi('A free donut!', '도넛 한 개 당첨!'), '#ff8fb8'); }
    else if (r < 0.99) this.prize(150, room.id);
    else this.prize(1000, room.id);
  }
  private prize(base: number, id: string): void {
    const G = this.G, pl = G.humans.player, n = Math.round(base * (1 + this.tier(id) * 0.15));
    G.addCash(n, 'other');
    G.popups.spawn(pl.x, 3, pl.z, `+$${n}`, '#ffd23a');
  }

  // ---- quiz night: three questions drawn from the pool, each right answer pays $40, told as a conversation with choices
  private quiz(): void {
    const G = this.G;
    const picks = [...QUIZ].sort(() => rand01() - 0.5).slice(0, 3);
    const who: Pair = ['Quiz host', '퀴즈 진행자'];
    const script: DScript = {};
    picks.forEach(([q, right, wrong], i) => {
      const next = i < 2 ? `q${i + 2}` : 'end';
      const a = { label: right, next, fx: { cash: 40 } }, b = { label: wrong, next };
      script[`q${i + 1}`] = { id: `q${i + 1}`, who, text: [`${i + 1}/3  ${q[0]}`, `${i + 1}/3  ${q[1]}`], choices: rand01() < 0.5 ? [a, b] : [b, a] };
    });
    script.end = { id: 'end', who, text: ['That is the end of quiz night. Thanks for playing!', '퀴즈의 밤은 여기까지예요. 참여해 줘서 고마워요!'] };
    G.dialogue.start(script, 'q1', null, () => { G.progress.add('shops'); });
  }

  // ---- the workout and the karaoke: a marker sweeps over a bar; the nearer the middle when you press, the better the round
  private startTiming(kind: 'gym' | 'karaoke', total: number): void {
    this.tm = { kind, total, round: 0, t: 0, speed: kind === 'gym' ? 1.5 : 1.9, score: 0, pause: 0.6, last: '' };
    this.G.hud.toast(kind === 'gym' ? bi('Workout! Press H (or HIT) when the marker is in the middle.', '운동 시작! 마커가 가운데 올 때 H (또는 HIT)를 누르세요.') : bi('Sing! Press H (or HIT) on every beat.', '노래 시작! 박자마다 H (또는 HIT)를 누르세요.'), 2800);
  }
  private pos(): number { const t = this.tm!; const ph = (t.t * t.speed) % 2; return ph < 1 ? ph : 2 - ph; }
  private hit(): void {
    const t = this.tm;
    if (!t || t.pause > 0) return;
    const miss = Math.abs(this.pos() - 0.5) * 2;                     // 0 dead centre, 1 the edge
    const pts = miss < 0.18 ? 2 : miss < 0.45 ? 1 : 0;
    t.score += pts; t.last = pts === 2 ? bi('Perfect!', '완벽!') : pts === 1 ? bi('Good', '좋아요') : bi('Miss', '아쉬워요');
    t.round++; t.t = 0; t.pause = 0.7; t.speed *= 1.06;
    if (t.round >= t.total) this.finish();
  }
  private finish(): void {
    const G = this.G, t = this.tm!, pl = G.humans.player;
    this.tm = null;
    G.hud.showGig(false);
    const best = t.total * 2;
    if (t.kind === 'gym') {
      G.skills.add('fighting', 8 + t.score * 4);
      if (t.score >= best - 1) { pl.hp = pl.maxHp; }
      G.popups.spawn(pl.x, 3, pl.z, `${bi('Workout done', '운동 끝')} ${t.score}/${best}`, '#ff9a3d');
      G.hud.toast(bi(`Workout score ${t.score}/${best}. Your fighting improves${t.score >= best - 1 ? ' and you feel great (full HP)' : ''}.`, `운동 점수 ${t.score}/${best}. 격투 실력이 늘었어요${t.score >= best - 1 ? ' - 컨디션 최고 (체력 가득)' : ''}.`), 3600);
    } else {
      const n = t.score * 10;
      if (n > 0) this.prize(n, t.kind);
      G.popups.spawn(pl.x, 3.6, pl.z, `${bi('Score', '점수')} ${t.score}/${best}`, '#35e0ff');
      G.hud.toast(t.score >= best - 2 ? bi('The room goes wild! Encore!', '모두 열광해요! 앙코르!') : n > 0 ? bi('Nice voice! A tip from the room.', '노래 잘하시네요! 팁이 들어왔어요.') : bi('Maybe next time.', '다음엔 더 잘할 수 있을 거예요.'), 3000);
    }
    G.progress.add('shops');
  }

  /** Runs while you are inside a street shop. */
  update(dt: number, room: Room): void {
    const t = this.tm;
    if (!t) return;
    if (room.id !== t.kind) { this.tm = null; this.G.hud.showGig(false); return; }
    if (t.pause > 0) t.pause -= dt; else t.t += dt;
    const cells = 15, at = Math.round(this.pos() * (cells - 1));
    let bar = '';
    for (let i = 0; i < cells; i++) bar += i === at ? '◆' : i === Math.floor(cells / 2) ? '|' : '·';
    this.G.hud.showGig(true, t.kind === 'gym' ? bi('WORKOUT', '운동') : bi('KARAOKE', '노래방'), bar, `${t.round}/${t.total} ${t.last}`);
  }

  cancel(): void { if (this.tm) { this.tm = null; this.G.hud.showGig(false); } }
}
