// Static data of the named citizens: roster, jobs, speech lines, relations, daily-activity texts. Split out of townsfolk.ts.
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

export const NAMES: [string, string][] = [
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
export const JOBS: [string, string, [number, number]][] = [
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
export const PERS: Pers[] = ['kind', 'shy', 'rowdy', 'merchant', 'curious'];
export const SHIRTS = [0xd94f4f, 0x4f8fd9, 0x59c27a, 0xe2b13c, 0x9a64d1, 0xef8a4b, 0x3fb7b0, 0xe96ea5, 0x8d939c, 0x6a7de0];
export const PANTS = [0x23262f, 0x3a3f58, 0x4a3b2a, 0x2f4f4f, 0x555a66, 0x1d1d28];
export const SKINS = [0xf1c27d, 0xe0ac69, 0xc68642, 0x8d5524, 0xffdbac];
export const HAIRS = [0x1a1a1a, 0x3b2a1a, 0x7a4a22, 0xc9a04a, 0x9a9a9a, 0x7a2a2a];
export const MODELS = ['ped_female', 'ped_male', 'civic', 'student_girl', 'taxi_passenger', 'ped_male'];
export const MAX_BOUND = 10;
export const BOND_MIN = -12, BOND_MAX = 12;
export const AWAY_HOURS = 8;       // game hours in hospital after being knocked out (a game hour is a real minute)
export const BANDAGE_HOURS = 3;    // game hours the bandage stays on after they come back
export const ENEMY_AT = -8;

export const hash = (n: number): number => { let x = (n + 1) * 2654435761; x ^= x >>> 13; x = Math.imul(x, 1274126177); x ^= x >>> 16; return (x >>> 0) / 4294967296; };

export const CITIZENS: Citizen[] = NAMES.map((name, i) => {
  const job = JOBS[i % JOBS.length];
  return {
    id: i, name, job: [job[0], job[1]], pers: PERS[(i * 3 + Math.floor(i / 5)) % 5], shift: job[2],
    look: { shirt: SHIRTS[Math.floor(hash(i) * SHIRTS.length)], pants: PANTS[Math.floor(hash(i + 50) * PANTS.length)], skin: SKINS[Math.floor(hash(i + 100) * SKINS.length)], hair: HAIRS[Math.floor(hash(i + 150) * HAIRS.length)], shoe: 0x2a2a30, cap: hash(i + 200) < 0.2, model: MODELS[i % MODELS.length] },
    scale: 0.93 + hash(i + 250) * 0.14,
  };
});

/** What each personality says (stranger / friend / angry / enemy / coming back from the clinic after a hit). */
export const SAY: Record<Pers, { hi: [string, string][]; friend: [string, string][]; angry: [string, string]; enemy: [string, string]; hurt: [string, string]; perk: [string, string] }> = {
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
export const OUTDOOR = new Set([0, 3, 6, 9, 10, 11, 13, 17, 18, 20, 22, 24, 25, 26, 29, 32, 33, 35, 37, 40, 41, 45, 46, 47, 48, 50, 52, 54, 55]);
export type Doing = 'sleep' | 'commute' | 'work' | 'inside' | 'lunch' | 'leisure' | 'home' | 'leaving' | 'break' | 'party';
export const DOING_TEXT: Record<Doing, [string, string]> = {
  sleep: ['asleep', '자는 중'], commute: ['on the way to work', '출근 중'], work: ['working', '일하는 중'], inside: ['at work indoors', '실내 근무 중'],
  lunch: ['on a lunch break', '점심시간'], leisure: ['out for the evening', '저녁 나들이'], home: ['heading home', '귀가 중'], leaving: ['leaving work', '퇴근 중'], break: ['on a coffee break', '커피 휴식 중'], party: ['at the celebration', '축하 행사 중'],
};
/** A little icon over their head showing what they are up to. */
export const DOING_ICON: Record<Doing, string> = { sleep: '💤', commute: '🚶', work: '💼', inside: '🏪', lunch: '🍜', leisure: '🎶', home: '🏠', leaving: '🎒', break: '☕', party: '🎉' };
/** What people mutter to themselves (or to a friend) while they go about their day. */
export const MUTTER: Partial<Record<Doing, [string, string][]>> = {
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
export const NEIGHBOUR: [string, string, string, string][] = [
  ['Morning! How are the kids?', '안녕하세요! 아이들은 잘 지내요?', 'Loud as ever. And yours?', '여전히 시끄럽죠. 댁은요?'],
  ['Did you hear the news today?', '오늘 뉴스 들었어요?', 'Of course. Wild times.', '그럼요. 정신없는 시대예요.'],
  ['Nice weather, is it not?', '날씨 좋죠?', 'Better than yesterday!', '어제보다 낫네요!'],
  ['Coffee later?', '이따 커피 한잔 할까요?', 'Sure. My treat.', '좋아요. 제가 살게요.'],
];
/** Where somebody lives, works, shops and relaxes (lots of the city, fixed per citizen). */
