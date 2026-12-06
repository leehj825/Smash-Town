import * as THREE from 'three';
import { bi } from './i18n';
import type { Game } from './game';
import { Role, type Human } from './humans';
import { St } from './combat';
import type { Lot } from './world';
import type { DScript } from './dialogue';
import { TOWN_STORIES, chapterScript } from './townstories';
import { rand01 } from './rng';

export type Pers = 'kind' | 'shy' | 'rowdy' | 'merchant' | 'curious';
export interface Citizen {
  id: number;
  name: [string, string];
  job: [string, string];
  pers: Pers;
  /** Hours of the day they are out and about: [from, to] (wraps past midnight). */
  shift: [number, number];
  look: { shirt: number; pants: number; skin: number; hair: number; shoe: number; cap: boolean; model: string };
  scale: number;
}

const NAMES: [string, string][] = [
  ['Ari', '아리'], ['Bo', '보'], ['Cleo', '클레오'], ['Dex', '덱스'], ['Elsa', '엘사'], ['Finn', '핀'], ['Gus', '거스'], ['Hana', '하나'], ['Ivy', '아이비'], ['Jun', '준'],
  ['Kira', '키라'], ['Leo', '레오'], ['Mina', '미나'], ['Noah', '노아'], ['Olga', '올가'], ['Pablo', '파블로'], ['Quinn', '퀸'], ['Rosa', '로사'], ['Sam', '샘'], ['Tara', '타라'],
  ['Uri', '우리'], ['Vera', '베라'], ['Walt', '월트'], ['Zena', '제나'], ['Yuri', '유리'], ['Zed', '제드'], ['Abby', '애비'], ['Boris', '보리스'], ['Chloe', '클로이'], ['Dino', '디노'],
  ['Esme', '에스미'], ['Felix', '펠릭스'], ['Gina', '지나'], ['Hugo', '휴고'], ['Iris', '아이리스'], ['Jax', '잭스'], ['Kit', '킷'], ['Lena', '레나'], ['Milo', '마일로'], ['Nina', '니나'],
  // the newcomers (ids 40-49) move into town over time
  ['Anya', '아냐'], ['Bruno', '브루노'], ['Camila', '카밀라'], ['Dara', '다라'], ['Emil', '에밀'], ['Fiona', '피오나'], ['Gabe', '게이브'], ['Holly', '홀리'], ['Ian', '이안'], ['Jade', '제이드'],
  ['Kai', '카이'], ['Lola', '롤라'], ['Max', '맥스'], ['Noor', '누르'], ['Owen', '오웬'], ['Pia', '피아'], ['Quin', '퀸'], ['Rosa', '로사'], ['Sven', '스벤'], ['Tess', '테스'],
];
export const CAST = 40;
/** [en, ko, shift] */
const JOBS: [string, string, [number, number]][] = [
  ['Bus driver', '버스 기사', [5, 19]], ['Nurse', '간호사', [6, 22]], ['Barista', '바리스타', [6, 18]], ['Courier', '택배 기사', [8, 20]], ['Teacher', '선생님', [7, 18]], ['Baker', '제빵사', [4, 15]],
  ['Street musician', '길거리 음악가', [10, 24]], ['Accountant', '회계사', [8, 19]], ['Student', '학생', [8, 22]], ['Taxi driver', '택시 기사', [14, 28]], ['Painter', '화가', [9, 21]], ['Night guard', '야간 경비원', [18, 30]],
  ['Chef', '요리사', [9, 23]], ['Mail carrier', '집배원', [8, 17]], ['Florist', '꽃집 주인', [8, 19]], ['Barber', '이발사', [9, 19]], ['Librarian', '사서', [9, 18]], ['Plumber', '배관공', [7, 17]],
  ['Photographer', '사진가', [8, 20]], ['Bartender', '바텐더', [17, 29]], ['Dog walker', '강아지 산책 도우미', [7, 20]], ['Tailor', '재단사', [9, 18]], ['Fisher', '낚시꾼', [4, 14]], ['Cashier', '계산원', [8, 21]],
  ['Gardener', '정원사', [6, 16]], ['Window cleaner', '유리창 청소부', [8, 16]], ['Street cook', '길거리 요리사', [11, 24]], ['Mechanic apprentice', '정비 견습생', [8, 18]], ['Journalist', '기자', [9, 22]], ['Delivery cyclist', '자전거 배달원', [11, 23]],
  ['Pharmacist', '약사', [9, 20]], ['Carpenter', '목수', [7, 17]], ['Dancer', '댄서', [12, 26]], ['Retired sailor', '은퇴한 선원', [6, 20]], ['Shop assistant', '가게 점원', [9, 21]], ['Vendor', '노점상', [7, 19]],
  ['Clerk', '사무원', [8, 19]], ['Poet', '시인', [10, 24]], ['Hobbyist inventor', '발명가', [9, 23]], ['Baby-sitter', '베이비시터', [8, 21]],
  ['Surf instructor', '서핑 강사', [8, 18]], ['Police officer', '경찰관', [6, 14]], ['Pet groomer', '반려동물 미용사', [9, 18]], ['Violinist', '바이올린 연주자', [10, 23]], ['Food critic', '음식 평론가', [11, 24]],
  ['Lifeguard', '인명구조원', [7, 17]], ['Tour guide', '관광 가이드', [9, 19]], ['Police officer', '경찰관', [14, 22]], ['Skateboarder', '스케이트 보더', [12, 26]], ['Pastry chef', '제과 장인', [5, 15]],
  ['Ice-cream vendor', '아이스크림 장수', [11, 20]], ['Librarian', '사서', [9, 18]], ['Bike courier', '자전거 배달원', [8, 17]], ['Fortune teller', '점술가', [14, 24]], ['Street sweeper', '환경미화원', [5, 13]],
  ['Dog trainer', '반려견 훈련사', [9, 17]], ['Bus conductor', '버스 안내원', [7, 15]], ['Magician', '마술사', [13, 23]], ['Tailor', '재단사', [9, 18]], ['Night-market cook', '야시장 요리사', [17, 27]],
];
const PERS: Pers[] = ['kind', 'shy', 'rowdy', 'merchant', 'curious'];
const SHIRTS = [0xd94f4f, 0x4f8fd9, 0x59c27a, 0xe2b13c, 0x9a64d1, 0xef8a4b, 0x3fb7b0, 0xe96ea5, 0x8d939c, 0x6a7de0];
const PANTS = [0x23262f, 0x3a3f58, 0x4a3b2a, 0x2f4f4f, 0x555a66, 0x1d1d28];
const SKINS = [0xf1c27d, 0xe0ac69, 0xc68642, 0x8d5524, 0xffdbac];
const HAIRS = [0x1a1a1a, 0x3b2a1a, 0x7a4a22, 0xc9a04a, 0x9a9a9a, 0x7a2a2a];
const MODELS = ['ped_female', 'ped_male', 'civic', 'student_girl', 'taxi_passenger', 'ped_male'];
const MAX_BOUND = 7;
const BOND_MIN = -12, BOND_MAX = 12;
const AWAY_HOURS = 8;       // game hours in hospital after being knocked out (a game hour is a real minute)
const BANDAGE_HOURS = 3;    // game hours the bandage stays on after they come back
export const ENEMY_AT = -8;

const hash = (n: number): number => { let x = (n + 1) * 2654435761; x ^= x >>> 13; x = Math.imul(x, 1274126177); x ^= x >>> 16; return (x >>> 0) / 4294967296; };

export const CITIZENS: Citizen[] = NAMES.map((name, i) => {
  const job = JOBS[i % JOBS.length];
  return {
    id: i, name, job: [job[0], job[1]], pers: PERS[(i * 3 + Math.floor(i / 5)) % 5], shift: job[2],
    look: { shirt: SHIRTS[Math.floor(hash(i) * SHIRTS.length)], pants: PANTS[Math.floor(hash(i + 50) * PANTS.length)], skin: SKINS[Math.floor(hash(i + 100) * SKINS.length)], hair: HAIRS[Math.floor(hash(i + 150) * HAIRS.length)], shoe: 0x2a2a30, cap: hash(i + 200) < 0.2, model: MODELS[i % MODELS.length] },
    scale: 0.93 + hash(i + 250) * 0.14,
  };
});

/** What each personality says (stranger / friend / angry / enemy / coming back from the clinic after a hit). */
const SAY: Record<Pers, { hi: [string, string][]; friend: [string, string][]; angry: [string, string]; enemy: [string, string]; hurt: [string, string]; perk: [string, string] }> = {
  kind: {
    hi: [['Oh, hello! Lovely day for a walk, isn\'t it?', '어머, 안녕하세요! 산책하기 좋은 날이죠?'], ['Take care of yourself out there, okay?', '밖에서 몸조심하세요, 알겠죠?']],
    friend: [['There you are! I saved you something for later.', '왔네요! 이따 먹으라고 챙겨 뒀어요.'], ['You always make my day better.', '당신 덕분에 늘 하루가 즐거워요.']],
    angry: ['I thought you were nice... that really hurt.', '좋은 사람인 줄 알았는데... 정말 아팠어요.'], enemy: ['Stay away from me. I mean it.', '저한테 오지 마세요. 진심이에요.'],
    hurt: ['I spent the night at the clinic because of you... but everyone gets one chance.', '당신 때문에 병원에서 밤을 보냈어요... 그래도 누구나 한 번은 기회가 있죠.'],
    perk: ['Here, a little care package: you look worn out.', '자, 작은 선물이에요. 지쳐 보여서요.'],
  },
  shy: {
    hi: [['Oh! Um... hi. Sorry, I\'m not great with people.', '어! 음... 안녕하세요. 죄송해요, 사람 만나는 게 서툴러서요.'], ['I like the quiet streets best.', '전 조용한 거리가 제일 좋아요.']],
    friend: [['Y-you came to say hi? That makes me really happy.', '인, 인사하러 오셨어요? 정말 기뻐요.'], ['I wrote something for you. Don\'t read it in front of me!', '당신 얘기를 적어 봤어요. 제 앞에선 읽지 마세요!']],
    angry: ['*looks away* ...I don\'t want to talk right now.', '*눈을 피한다* ...지금은 말하고 싶지 않아요.'], enemy: ['Please... just leave me alone!', '제발... 저 좀 내버려 둬요!'],
    hurt: ['I was so scared in that bed... please don\'t do it again.', '병원 침대에서 너무 무서웠어요... 다시는 그러지 마세요.'],
    perk: ['Here. I... noticed the police watching you. This should help.', '저기... 경찰이 당신을 지켜보는 걸 봤어요. 이게 도움이 될 거예요.'],
  },
  rowdy: {
    hi: [['Hey! You want trouble or a drink? Ha, I\'m kidding!', '어이! 싸울래, 한잔할래? 하하, 농담이야!'], ['This town needs more fun. Got any plans?', '이 동네엔 재미가 부족해. 무슨 계획 있어?']],
    friend: [['My buddy! Anyone bothers you, you tell me!', '내 친구! 누가 괴롭히면 나한테 말해!'], ['Come on, let\'s cause some good trouble!', '가자, 신나는 소동 한번 벌여 보자!']],
    angry: ['You\'ve got a nerve showing your face here.', '여기 얼굴을 들이밀다니 간도 크네.'], enemy: ['You again?! I\'m done being nice!', '또 너야?! 이제 곱게 안 넘어가!'],
    hurt: ['You put me in a hospital bed! ...Fine. I respect a good swing. Don\'t push it.', '날 병원에 눕혔잖아! ...좋아, 주먹은 인정해 주지. 선 넘지 마.'],
    perk: ['Here, take some cash. Don\'t tell anyone I\'m a softie.', '자, 용돈이야. 내가 무르다고 소문내지 마.'],
  },
  merchant: {
    hi: [['Business is business, friend. Need anything?', '장사는 장사죠. 필요한 거 있어요?'], ['I know a good deal when I see one. And you look like one.', '좋은 거래는 딱 보면 알죠. 당신이 그래 보여요.']],
    friend: [['For you? Friend price. Always.', '당신한테요? 친구 가격이죠. 언제나.'], ['A word of advice: buy low, sell high. And be kind.', '조언 하나: 싸게 사서 비싸게 팔고, 친절하세요.']],
    angry: ['You owe me an apology, and I don\'t do refunds.', '사과하셔야죠. 그리고 환불은 없어요.'], enemy: ['You\'re bad for business. Get out of my sight.', '당신은 장사에 해로워요. 눈앞에서 사라져요.'],
    hurt: ['The clinic bill was not cheap. We will talk about compensation.', '병원비가 만만치 않았어요. 보상 얘기를 하죠.'],
    perk: ['A small tip from one entrepreneur to another.', '사업가끼리 드리는 작은 팁이에요.'],
  },
  curious: {
    hi: [['Have you noticed the little details of this town? So much to see!', '이 마을의 작은 부분들을 눈여겨봤어요? 볼 게 정말 많아요!'], ['I keep a notebook of everything strange. Want to hear one?', '이상한 일은 다 수첩에 적어요. 하나 들려줄까요?']],
    friend: [['I found something new! Come, let me show you later.', '새로운 걸 발견했어요! 나중에 보여 줄게요.'], ['You are my favourite mystery in town.', '당신은 이 마을에서 제일 좋아하는 수수께끼예요.']],
    angry: ['I\'m writing this in my notebook, you know.', '이거 수첩에 적어 둘 거예요, 알죠?'], enemy: ['I know what you did. I\'m telling everyone.', '당신이 한 일 다 알아요. 모두에게 말할 거예요.'],
    hurt: ['I have a lot of time to think in a clinic. Let\'s start over, shall we?', '병원에선 생각할 시간이 많더라고요. 다시 시작해 볼까요?'],
    perk: ['A rumour I overheard... it might be worth something to you.', '어디서 주워들은 소문인데... 당신에게 쓸모가 있을지도요.'],
  },
};

export type Rel = 'sibling' | 'rival' | 'couple' | 'friend' | 'colleague';
/** Who is connected to whom (the same threads the stories pull on). */
export const RELS: [number, number, Rel][] = [
  [0, 1, 'sibling'], [2, 3, 'rival'], [4, 5, 'friend'], [6, 32, 'couple'], [7, 36, 'colleague'], [8, 37, 'friend'], [11, 23, 'couple'], [12, 26, 'rival'],
  [13, 14, 'couple'], [15, 21, 'couple'], [16, 28, 'colleague'], [17, 27, 'colleague'], [18, 10, 'friend'], [19, 33, 'friend'], [20, 39, 'friend'],
  [22, 24, 'friend'], [29, 35, 'colleague'], [30, 31, 'couple'], [34, 38, 'friend'], [9, 25, 'friend'],
];
export const REL_TEXT: Record<Rel, [string, string]> = { sibling: ['sibling', '남매'], rival: ['rival', '라이벌'], couple: ['sweetheart', '연인'], friend: ['close friend', '절친'], colleague: ['colleague', '동료'] };
/** The people close to this citizen. */
export function relatives(id: number): { id: number; rel: Rel }[] { return RELS.filter((r) => r[0] === id || r[1] === id).map((r) => ({ id: r[0] === id ? r[1] : r[0], rel: r[2] })); }

/** Jobs done out in the street (the others are indoors: you see those people when they commute, lunch or relax). */
const OUTDOOR = new Set([0, 3, 6, 9, 10, 11, 13, 17, 18, 20, 22, 24, 25, 26, 29, 32, 33, 35, 37, 40, 41, 45, 46, 47, 48, 50, 52, 54, 55]);
export type Doing = 'sleep' | 'commute' | 'work' | 'inside' | 'lunch' | 'leisure' | 'home' | 'leaving' | 'break' | 'party';
export const DOING_TEXT: Record<Doing, [string, string]> = {
  sleep: ['asleep', '자는 중'], commute: ['on the way to work', '출근 중'], work: ['working', '일하는 중'], inside: ['at work indoors', '실내 근무 중'],
  lunch: ['on a lunch break', '점심시간'], leisure: ['out for the evening', '저녁 나들이'], home: ['heading home', '귀가 중'], leaving: ['leaving work', '퇴근 중'], break: ['on a coffee break', '커피 휴식 중'], party: ['at the celebration', '축하 행사 중'],
};
/** A little icon over their head showing what they are up to. */
const DOING_ICON: Record<Doing, string> = { sleep: '💤', commute: '🚶', work: '💼', inside: '🏪', lunch: '🍜', leisure: '🎶', home: '🏠', leaving: '🎒', break: '☕', party: '🎉' };
/** What people mutter to themselves (or to a friend) while they go about their day. */
const MUTTER: Partial<Record<Doing, [string, string][]>> = {
  commute: [['Late again...', '또 지각이네...'], ['Is it Friday yet?', '금요일 아직인가?'], ['Coffee first, then life.', '커피 먼저, 인생은 그다음.']],
  work: [['Almost done with this one.', '이것만 끝내면 돼.'], ['Where did I put my pen?', '펜 어디 뒀더라?'], ['Lunch soon...', '곧 점심인데...']],
  inside: [['Busy shift today.', '오늘 정신없네.'], ['Welcome in!', '어서 오세요!']],
  lunch: [['What should I eat?', '뭐 먹지?'], ['That smells so good.', '냄새 진짜 좋다.'], ['I could eat a horse.', '배고파 죽겠다.']],
  leisure: [['Nice evening for a walk.', '산책하기 좋은 저녁이네.'], ['Let us see what is on tonight.', '오늘 뭐 하나 볼까.'], ['I love this street.', '이 거리 좋아.']],
  home: [['Home sweet home soon.', '곧 집이야.'], ['My feet hurt.', '발 아파.'], ['What is for dinner?', '저녁은 뭐지?']],
  leaving: [['Finally, done for the day!', '드디어 퇴근!'], ['See you tomorrow.', '내일 봐요.']],
  break: [['Five minutes of peace.', '5분의 평화.'], ['Another coffee, why not.', '커피 한 잔 더 해야지.']],
};
/** What two neighbours say when they meet on the street. */
const NEIGHBOUR: [string, string, string, string][] = [
  ['Morning! How are the kids?', '안녕하세요! 아이들은 잘 지내요?', 'Loud as ever. And yours?', '여전히 시끄럽죠. 댁은요?'],
  ['Did you hear the news today?', '오늘 뉴스 들었어요?', 'Of course. Wild times.', '그럼요. 정신없는 시대예요.'],
  ['Nice weather, is it not?', '날씨 좋죠?', 'Better than yesterday!', '어제보다 낫네요!'],
  ['Coffee later?', '이따 커피 한잔 할까요?', 'Sure. My treat.', '좋아요. 제가 살게요.'],
];
/** Where somebody lives, works, shops and relaxes (lots of the city, fixed per citizen). */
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
      this.flags['tm' + id] = 1;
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
