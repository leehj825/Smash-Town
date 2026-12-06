import type { DScript } from './dialogue';
import { TOWN_STORIES_2 } from './townstories2';
import { TOWN_STORIES_3 } from './townstories3';

type Pair = [string, string];
/** One choice of a chapter: its label, the reply, how the bond changes and the cash gift. */
type Opt = [Pair, Pair, number, number?];
export interface Chapter { genre: 'comedy' | 'family' | 'warm' | 'mystery' | 'rivalry' | 'adventure' | 'romance'; text: Pair; a: Opt; b: Opt }

export const GENRE: Record<Chapter['genre'], Pair> = {
  comedy: ['Comedy', '코미디'], family: ['Family', '가족'], warm: ['Warm', '따뜻한 이야기'], mystery: ['Mystery', '미스터리'],
  rivalry: ['Rivalry', '라이벌'], adventure: ['Adventure', '모험'], romance: ['Romance', '로맨스'],
};

/**
 * Short stories: three chapters per citizen (index = their id in townsfolk.ts), unlocked at bond 3, 6 and 9. Each chapter is a few lines and one choice
 * that moves the bond (the node ids `ra+2`, `rb-1`... carry the change; townsfolk.ts applies it). The stories overlap: Ari and Bo are siblings, Cleo and Dex
 * are rivals who like each other, Elsa's mystery ends with Finn. More characters follow in later batches.
 */
const FIRST: Record<number, Chapter[]> = {
  0: [ // Ari, bus driver
    { genre: 'comedy', text: ['My bus has been arriving at the wrong stop all week. Passengers keep thanking me for "the scenic route". Do you think my map is upside down?', '우리 버스가 일주일째 엉뚱한 정류장에 서요. 승객들은 "경치 좋은 길"이라고 고맙다고 하고요. 제 지도가 거꾸로 된 걸까요?'],
      a: [['Turn the map around for him', '지도를 돌려 준다'], ['Ha! It WAS upside down. I will tell everyone sorry... and thank you!', '하! 진짜 거꾸로였네요. 다들한테 미안하다고... 그리고 고맙다고 해야겠어요!'], 2, 20],
      b: [['Say the scenic route is better', '경치 좋은 길이 더 낫다고 한다'], ['Scenic route, yes! I will charge extra! ...kidding.', '경치 좋은 길이죠! 요금을 더 받아야겠네요! ...농담이에요.'], 1] },
    { genre: 'family', text: ['My sister Bo works nights at the clinic. We argued about Mom\'s birthday and have not spoken since. Could you tell her I am sorry?', '여동생 보는 밤마다 병원에서 일해요. 엄마 생신 때문에 다투고 말을 안 해요. 미안하다고 전해 줄래요?'],
      a: [['Promise to tell Bo', '보에게 전해 주겠다고 한다'], ['Thank you. Tell her I saved her the window seat.', '고마워요. 창가 자리 맡아 뒀다고 전해 줘요.'], 2],
      b: [['Tell him to call her himself', '직접 전화하라고 한다'], ['...You are right, but it is hard. Thanks anyway.', '...맞는 말이지만 어렵네요. 그래도 고마워요.'], 1] },
    { genre: 'warm', text: ['I saved enough for a little tea cart! Would you taste my very first cup?', '드디어 작은 찻수레를 살 돈을 모았어요! 첫 잔을 맛봐 줄래요?'],
      a: [['Drink it with a smile', '웃으며 마신다'], ['You like it?! Here, my lucky coin. It is the first money I ever earned.', '맛있어요?! 자, 행운의 동전이에요. 제가 처음 번 돈이거든요.'], 3, 60],
      b: [['Be honest: a bit bitter', '솔직히 조금 쓰다고 한다'], ['Ha, honest! Back to the recipe I go.', '하, 솔직하네요! 레시피를 다시 손볼게요.'], 1] },
  ],
  1: [ // Bo, nurse
    { genre: 'mystery', text: ['Every morning there is a bunch of daisies on the clinic desk. No note. Who keeps leaving them?', '매일 아침 병원 접수대에 데이지 꽃다발이 놓여 있어요. 쪽지도 없이요. 누굴까요?'],
      a: [['Offer to watch the door tonight', '오늘 밤 문을 지켜보겠다고 한다'], ['Please do. I will bring you a hot drink.', '그래 주세요. 따뜻한 음료를 가져다 드릴게요.'], 2],
      b: [['A secret admirer! Enjoy it', '비밀 팬이네요! 즐기세요'], ['Oh, stop it! ...though it is sweet.', '아, 그만해요! ...그래도 다정하긴 하네요.'], 1] },
    { genre: 'family', text: ['My brother Ari said sorry through you? ...Fine. For Mom\'s birthday I will bake the cake and he can bring the tea.', '오빠 아리가 당신을 통해 사과했다고요? ...좋아요. 엄마 생신엔 제가 케이크를 굽고, 오빠는 차를 가져오라고 하죠.'],
      a: [['Offer to carry the cake', '케이크를 옮겨 주겠다고 한다'], ['You would? Take this for the trouble. Do not drop it!', '그래 줄래요? 수고비예요. 떨어뜨리면 안 돼요!'], 2, 40],
      b: [['Suggest they make up in person', '직접 만나 화해하라고 한다'], ['Maybe you are right. I will call him tonight.', '그 말이 맞을지도요. 오늘 밤 전화할게요.'], 1] },
    { genre: 'mystery', text: ['I solved it! The daisies come from old Mr. Walt, a patient I nursed. He cannot walk now, so his grandson leaves them. Shall we visit him?', '풀렸어요! 데이지는 제가 간호했던 월트 할아버지가 보낸 거예요. 걷지 못하셔서 손자가 두고 가요. 같이 찾아가 볼까요?'],
      a: [['Visit Mr. Walt together', '월트 할아버지를 함께 찾아간다'], ['He cried happy tears. Here, he insisted I give you this.', '할아버지가 기뻐서 우셨어요. 자, 꼭 드리라고 하셨어요.'], 3, 50],
      b: [['Leave them to it', '두 사람에게 맡긴다'], ['Perhaps that is kinder. Thank you for caring.', '그게 더 따뜻할지도 모르겠네요. 마음 써 줘서 고마워요.'], 1] },
  ],
  2: [ // Cleo, barista
    { genre: 'rivalry', text: ['Dex from the courier crew says my latte tastes like cold soup. We bet: whichever drink you like more wins. Try mine!', '택배 하는 덱스가 제 라떼가 식은 수프 같대요. 내기했어요: 당신이 더 좋아하는 쪽이 이기는 거예요. 제 걸 마셔 봐요!'],
      a: [['Vote for the latte', '라떼에 한 표'], ['YES! I win! Coffee is on me... well, a little cash instead.', '예스! 내가 이겼어! 커피는 제가 쏠게요... 아니, 대신 용돈이에요.'], 2, 25],
      b: [['Say both are cold soup', '둘 다 식은 수프라고 한다'], ['Harsh! ...okay, that is a little funny.', '너무해요! ...근데 조금 웃기긴 하네요.'], -1] },
    { genre: 'rivalry', text: ['Dex dared me to a race: my coffee run against his delivery route! Quick, carry the cups across the street!', '덱스가 도전했어요: 제 커피 배달 대 그의 택배 코스! 빨리, 컵을 길 건너로 옮겨 줘요!'],
      a: [['Take the cups for her', '컵을 대신 옮겨 준다'], ['Not a drop spilled! You are my secret weapon.', '한 방울도 안 쏟았네요! 당신은 나의 비밀 병기예요.'], 2, 35],
      b: [['Tell her to relax: it is coffee', '커피일 뿐이니 진정하라고 한다'], ['Relax?! ...fine. Deep breath. Thanks.', '진정하라고요?! ...좋아요. 심호흡. 고마워요.'], 1] },
    { genre: 'romance', text: ['Okay, truth: Dex and I keep fighting because... I like him. Do not tell! Should I ask him out?', '솔직히 말할게요: 덱스랑 자꾸 싸우는 건... 제가 그를 좋아해서예요. 비밀이에요! 데이트 신청해 볼까요?'],
      a: [['Go for it!', '용기를 내요!'], ['You are right! I will ask him tomorrow. Here, for luck.', '맞아요! 내일 물어볼게요. 자, 행운을 빌어 줘요.'], 2, 40],
      b: [['Wait and see', '조금 더 지켜봐요'], ['Maybe. Cold soup can wait.', '그럴까요. 식은 수프는 기다려 주겠죠.'], 1] },
  ],
  3: [ // Dex, courier
    { genre: 'rivalry', text: ['That Cleo thinks she is faster than me. I once delivered a piano. In a rainstorm. Uphill.', '클레오는 자기가 나보다 빠르다고 생각해요. 전 피아노도 배달했다고요. 폭풍우 속에서. 오르막길로.'],
      a: [['Admit that is impressive', '대단하다고 인정한다'], ['Thank you! Finally somebody understands.', '고마워요! 드디어 알아주는 사람이 있네요.'], 2],
      b: [['Doubt the piano', '피아노 얘기를 의심한다'], ['I have photos! ...somewhere.', '사진도 있어요! ...어딘가에.'], 0] },
    { genre: 'adventure', text: ['A parcel with no address, only a drawing of a lighthouse. Any idea where it goes?', '주소 없이 등대 그림만 있는 소포가 있어요. 어디로 가는 건지 아세요?'],
      a: [['Suggest the harbour lighthouse', '항구 등대일 거라고 한다'], ['The keeper was waiting for it! He tipped me, and now I tip you.', '등대지기가 기다리던 거였어요! 제게 팁을 줬으니 당신께도 드릴게요.'], 2, 30],
      b: [['Just open it', '그냥 열어 보자고 한다'], ['Never open a parcel! ...but thanks for the thought.', '소포는 절대 열면 안 돼요! ...그래도 생각해 줘서 고마워요.'], -2] },
    { genre: 'romance', text: ['I confess: I look forward to Cleo\'s "cold soup" every morning. Tell nobody!', '고백할게요: 매일 아침 클레오의 "식은 수프"가 기다려져요. 아무한테도 말하지 마요!'],
      a: [['Tell him to ask her out', '그녀에게 말해 보라고 한다'], ['You are right. I will bring her a coffee, with a smile. Wish me luck!', '맞아요. 웃으면서 커피 한 잔 사다 줄게요. 행운을 빌어 줘요!'], 2, 40],
      b: [['Keep the secret and smirk', '비밀을 지키며 씩 웃는다'], ['Your face says you know. Stop smirking!', '표정에 다 드러나요. 그만 웃어요!'], 1] },
  ],
  4: [ // Elsa, teacher
    { genre: 'mystery', text: ['My students found a rusty key in the schoolyard, tagged "Library, room 3". There is no room 3!', '학생들이 운동장에서 녹슨 열쇠를 찾았어요. "도서관 3호실"이라는 꼬리표가 달려 있는데, 3호실은 없어요!'],
      a: [['Offer to look after class', '수업 후에 같이 찾아보자고 한다'], ['Wonderful! Meet me after the bell.', '좋아요! 종 치면 만나요.'], 2],
      b: [['Throw it away', '그냥 버리라고 한다'], ['Throw away a mystery?! ...no. I am keeping it.', '수수께끼를 버리라니요?! ...안 돼요. 간직할래요.'], -1] },
    { genre: 'adventure', text: ['Room 3 was behind the bookshelf! Inside, old class photos, and one face circled in red.', '3호실은 책장 뒤에 있었어요! 안에는 옛날 단체 사진이 있고, 얼굴 하나에 빨간 동그라미가 쳐져 있어요.'],
      a: [['Ask who the circled person is', '동그라미 친 사람이 누군지 묻는다'], ['Good question. Take this: for the dust you breathed.', '좋은 질문이에요. 먼지 마신 값이에요.'], 2, 30],
      b: [['Put the photos back', '사진을 제자리에 둔다'], ['Respectful. I will think about it overnight.', '예의 바르네요. 하룻밤 생각해 볼게요.'], 1] },
    { genre: 'warm', text: ['The circled face is Finn, the baker! My old teacher kept his childhood drawing for thirty years. I want to give it back.', '동그라미 친 얼굴은 빵집 핀이었어요! 제 옛 선생님이 핀의 어릴 적 그림을 30년이나 간직했어요. 돌려주고 싶어요.'],
      a: [['Bring Elsa to Finn', '엘사를 핀에게 데려간다'], ['He wept into the dough. Thank you! The bakery paid for this.', '핀이 반죽에 눈물을 떨궜어요. 고마워요! 빵집에서 드리는 사례예요.'], 3, 70],
      b: [['Let Finn find it himself', '핀이 직접 찾게 둔다'], ['A gentler way. I will leave it at the bakery door.', '더 부드러운 방법이네요. 빵집 문 앞에 놓아둘게요.'], 1] },
  ],
  5: [ // Finn, baker
    { genre: 'comedy', text: ['Every dawn I bake a hundred rolls. Today: ninety-nine! Something is eating them. Or someone.', '매일 새벽 롤빵을 백 개 구워요. 오늘은 아흔아홉 개예요! 뭔가가 먹고 있어요. 아니면 누군가가.'],
      a: [['Stake out the bakery', '빵집을 지켜보자고 한다'], ['A detective! Stand by the window with me.', '탐정이네요! 저랑 창가에서 지켜봐요.'], 2],
      b: [['Blame the pigeons', '비둘기 탓이라고 한다'], ['Pigeons! ...They do look guilty.', '비둘기! ...꽤 수상해 보이긴 하죠.'], 1] },
    { genre: 'warm', text: ['It was a stray cat! She left a paw print on the window. My landlord says no pets, but look at her face.', '길고양이였어요! 창문에 발자국을 남겼더라고요. 집주인은 반려동물 안 된다지만, 얼굴 좀 보세요.'],
      a: [['Hide her in the shop', '가게에 몰래 두자고 한다'], ['Our little secret! Take a sweet roll for the plan.', '우리만의 비밀이에요! 계획 값으로 단팥빵 하나 가져가세요.'], 2, 15],
      b: [['Ask the landlord nicely', '집주인에게 정중히 부탁하라고 한다'], ['Brave idea. I will bring him a cake first.', '용감한 생각이에요. 케이크부터 가져다 줘야겠어요.'], 2] },
    { genre: 'romance', text: ['A letter! Elsa found my old school drawing and wants to give it back. I am so nervous. What should I wear?', '편지가 왔어요! 엘사가 제 옛 그림을 찾아서 돌려주고 싶대요. 너무 긴장돼요. 뭘 입을까요?'],
      a: [['Your flour apron: it is you', '밀가루 앞치마요. 그게 당신이에요'], ['You are right! Be myself. Here, for the courage.', '맞아요! 저답게요. 자, 용기 값이에요.'], 2, 30],
      b: [['A suit', '정장이요'], ['A suit? In a bakery? ...I will think about it.', '빵집에서 정장이요? ...생각해 볼게요.'], 1] },
  ],
};

/** A fourth, final chapter (bond 12) for the first six: where each story ends up. */
const FINALES: Chapter[] = [
  { genre: 'warm', text: ['The tea cart is open! Ari serves the first cup to his sister Bo, and the whole street queues. He wants you to cut the ribbon.', '찻수레가 문을 열었어요! 아리가 첫 잔을 동생 보에게 따르고, 거리 전체가 줄을 서요. 리본은 당신이 잘라 달래요.'],
    a: [['Cut the ribbon', '리본을 자른다'], ['Applause, tea, and a lifetime of free cups for you. And Ari painted your name on the cart.', '박수와 차, 그리고 평생 무료 찻잔이에요. 아리가 수레에 당신 이름도 그렸어요.'], 3, 120], b: [['Let Bo cut it', '보가 자르게 한다'], ['Bo cried happy tears. The cart now bears both their names.', '보가 기뻐서 울었어요. 수레엔 둘의 이름이 같이 적혔어요.'], 2, 40] },
  { genre: 'warm', text: ['Mr. Walt\'s window box has flowers now. Bo wants to throw him a small birthday party in the clinic garden. Will you come?', '월트 할아버지 창가에 꽃이 피었어요. 보가 병원 정원에서 작은 생일 파티를 열어 주고 싶대요. 올래요?'],
    a: [['Bring a cake', '케이크를 가져간다'], ['A garden full of laughter. Mr. Walt said you remind him of his son.', '웃음 가득한 정원이었어요. 월트 할아버지가 당신이 아들 같다고 하셨어요.'], 3, 120], b: [['Bring flowers', '꽃을 가져간다'], ['Daisies for the daisy man. Everybody cried a little.', '데이지 아저씨에게 데이지를요. 다들 조금씩 울었어요.'], 2, 40] },
  { genre: 'romance', text: ['Dex asked me out! In front of the whole cafe, with a coffee that said "cold soup" on the cup. What do I say?', '덱스가 데이트 신청을 했어요! 카페 사람들 앞에서 컵에 "식은 수프"라고 적은 커피를 들고요. 뭐라고 하죠?'],
    a: [['Say yes!', '좋다고 해요!'], ['She said yes, and the cafe cheered. The cold-soup cup is framed on the wall.', '클레오가 좋다고 했고 카페가 환호했어요. "식은 수프" 컵은 벽에 액자로 걸렸어요.'], 3, 120], b: [['Tease him first', '먼저 놀려요'], ['"Cold soup?!" she laughed, and said yes anyway. Dex is still blushing.', '"식은 수프?!" 하고 웃더니 그래도 좋다고 했어요. 덱스는 아직 얼굴이 빨개요.'], 2, 40] },
  { genre: 'romance', text: ['Cleo said yes! I delivered a piano once, but nothing scared me like that cafe. Will you be our best man at the first date?', '클레오가 좋다고 했어요! 피아노도 배달해 봤지만 그 카페만큼 떨린 적은 없어요. 첫 데이트에 들러리를 서 줄래요?'],
    a: [['Be the best man', '들러리를 선다'], ['The two of them argued over the bill, and it was perfect. You got a seat at their table forever.', '둘은 계산서로 다퉜고, 완벽했어요. 평생 그들의 식탁에 당신 자리가 생겼어요.'], 3, 120], b: [['Wish them luck from afar', '멀리서 행운을 빈다'], ['They waved from the window all evening.', '둘은 저녁 내내 창가에서 손을 흔들었어요.'], 2, 40] },
  { genre: 'adventure', text: ['The old library key opened another door: a trapdoor beneath room 3! There is a staircase down. Elsa will not go alone.', '낡은 도서관 열쇠가 또 하나의 문을 열었어요: 3호실 아래 바닥문이에요! 계단이 아래로 이어져요. 엘사는 혼자 안 가겠대요.'],
    a: [['Go down together', '같이 내려간다'], ['A hidden reading room, full of old school journals. Elsa made you honorary head of the school archive.', '옛 학교 일지가 가득한 비밀 서재였어요. 엘사가 당신을 학교 기록관 명예 관장으로 임명했어요.'], 3, 120], b: [['Hold the rope from above', '위에서 밧줄을 잡는다'], ['Elsa came back up covered in dust and happiness.', '엘사가 먼지와 행복을 뒤집어쓰고 올라왔어요.'], 2, 40] },
  { genre: 'comedy', text: ['The cat has had kittens! Seven of them, in my bakery, on the flour sacks. The landlord is coming. Help!', '고양이가 새끼를 낳았어요! 일곱 마리가요, 빵집 밀가루 포대 위에요. 집주인이 오고 있어요. 도와줘요!'],
    a: [['Hide them in the display', '진열대에 숨긴다'], ['The landlord adopted two on the spot. Finn named one after you.', '집주인이 그 자리에서 두 마리를 입양했어요. 핀이 한 마리에게 당신 이름을 붙였어요.'], 3, 120], b: [['Find homes for them', '입양처를 찾는다'], ['All seven found homes before sunset, with a loaf of bread each.', '해 지기 전에 일곱 마리 모두 빵 한 덩이씩과 함께 입양됐어요.'], 2, 40] },
];
FINALES.forEach((c, i) => FIRST[i].push(c));
export const TOWN_STORIES: Record<number, Chapter[]> = { ...FIRST, ...TOWN_STORIES_2, ...TOWN_STORIES_3 };

/** The conversation for one chapter of a citizen's story. */
export function chapterScript(who: Pair, ch: Chapter): DScript {
  const g = GENRE[ch.genre];
  const w: Pair = [`${who[0]} · ${g[0]}`, `${who[1]} · ${g[1]}`];
  const sign = (n: number): string => (n >= 0 ? `+${n}` : `${n}`);
  const reply = (id: string, o: Opt): DScript[string] => ({ id, who: w, text: o[1], fx: o[3] ? { cash: o[3] } : undefined });
  return {
    start: { id: 'start', who: w, text: ch.text, choices: [{ label: ch.a[0], next: `ra${sign(ch.a[2])}` }, { label: ch.b[0], next: `rb${sign(ch.b[2])}` }] },
    [`ra${sign(ch.a[2])}`]: reply(`ra${sign(ch.a[2])}`, ch.a),
    [`rb${sign(ch.b[2])}`]: reply(`rb${sign(ch.b[2])}`, ch.b),
  };
}
