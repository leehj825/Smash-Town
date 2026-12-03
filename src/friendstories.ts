import type { Game } from './game';
import type { DEffect, DScript } from './dialogue';
import type { Human } from './humans';

type Pair = [string, string];

interface Stage {
  /** Chats needed (the friendship count). */
  need: number;
  a: Pair;
  b: Pair;
  fx: DEffect;
}

/** Three short chapters for each of four friends. Each unlocks with the friendship count and is told face to face the next time you talk. */
const STORIES: Record<string, { who: Pair; stages: Stage[] }> = {
  donna: {
    who: ['Donna', '도나'],
    stages: [
      { need: 3, a: ['You know, I opened this shop the week my husband left. People said a donut shop would not last a month.', '이 가게는 남편이 떠난 주에 열었어요. 다들 도넛 가게가 한 달도 못 간다고 했죠.'], b: ['Eight years on, I still get up at four. Here, take one for the road.', '8년이 지났는데도 새벽 네 시에 일어나요. 자, 가는 길에 하나 먹어요.'], fx: { gift: 'donut', friend: ['donna', 1] } },
      { need: 8, a: ['I made you a loyalty card. Every delivery you finish for the city, I stamp it.', '단골 카드를 만들었어요. 도시 배달을 한 번 끝낼 때마다 도장을 찍어 줄게요.'], b: ['Four stamps and a box of donuts is yours. Do not tell the Mayor, he thinks everything here is his.', '도장 네 개면 도넛 한 상자가 당신 거예요. 시장한텐 비밀이에요. 이 동네가 다 자기 거라고 생각하거든요.'], fx: { friend: ['donna', 1], rep: 4 } },
      { need: 14, a: ['When the Bigsby crew smashed my window, you were the only one who came. I will not forget that.', '빅스비 패거리가 내 유리창을 깼을 때 달려온 건 당신뿐이었어요. 잊지 않을게요.'], b: ['Take these. If you ever need to eat in a hurry, you will thank me.', '이거 받아요. 급하게 먹어야 할 때 고맙다고 할 거예요.'], fx: { gift: 'donut', friend: ['donna', 1], rep: 6 } },
    ],
  },
  park: {
    who: ['Mr. Park', '미스터 박'],
    stages: [
      { need: 3, a: ['Twenty years running a motel teaches you who sleeps where, and who pays in cash.', '모텔을 20년 하면 누가 어디서 자고 누가 현금을 내는지 다 알게 돼요.'], b: ['Everyone in this town leaves something behind. I keep my mouth shut, and my eyes open.', '이 동네 사람은 누구나 뭔가 놓고 가요. 난 입은 닫고 눈은 열어 둬요.'], fx: { friend: ['park', 1] } },
      { need: 8, a: ['A man in a grey coat rented room 6 for a month. Paid in new bills. Asked about Bigsby.', '회색 코트의 남자가 6호실을 한 달 빌렸어요. 새 돈으로 냈고, 빅스비에 대해 물었어요.'], b: ['He called someone "G" on the phone. Not Gee-something. Just G. I thought you should know.', '전화로 누군가를 "G"라고 불렀어요. 이름이 아니라 그냥 G. 알아 두면 좋을 것 같아서요.'], fx: { friend: ['park', 1], clue: 'park' } },
      { need: 14, a: ['I kept this envelope for the day somebody finally stood up to Bigsby. I think that is you.', '누군가 빅스비에게 맞서는 날을 위해 이 봉투를 보관해 왔어요. 당신인 것 같네요.'], b: ['Do not spend it all in one place.', '한곳에 다 쓰지는 말아요.'], fx: { friend: ['park', 1], cash: 150 } },
    ],
  },
  bonnie: {
    who: ['Bonnie', '보니'],
    stages: [
      { need: 3, a: ['I was a bouncer before this. Learned one rule: the loud ones are never the dangerous ones.', '여기 오기 전엔 클럽 경비였어요. 한 가지 배웠죠. 시끄러운 놈이 위험한 놈은 아니라는 거.'], b: ['If you want me to hit harder, buy me better gear. Call me on the phone.', '내가 더 세게 치길 원하면 좋은 장비를 사 줘요. 휴대폰으로 불러요.'], fx: { friend: ['bonnie', 1] } },
      { need: 8, a: ['People think I carry this bat for show. I took it from the man who hurt my brother.', '다들 내가 이 방망이를 멋으로 든다고 생각하죠. 동생을 다치게 한 놈한테서 뺏은 거예요.'], b: ['He worked for somebody. Never found out who. That is why I am still here.', '그 사람은 누군가를 위해 일했어요. 누군지는 못 알아냈고요. 그래서 아직 여기 있어요.'], fx: { friend: ['bonnie', 1] } },
      { need: 14, a: ['I found the name. Only a letter, scratched into the bat handle. G.', '이름을 찾았어요. 방망이 손잡이에 긁어 놓은 글자 하나. G.'], b: ['So we want the same man. Here, a free upgrade for my gear. I am in.', '그럼 우리는 같은 사람을 쫓는 거네요. 내 장비 업그레이드는 공짜로 해 둘게요. 나도 함께해요.'], fx: { friend: ['bonnie', 1], clue: 'bonnie', gearUp: 1 } },
    ],
  },
  kane: {
    who: ['Kane', '케인'],
    stages: [
      { need: 3, a: ['Information is a currency. I only trade with people who pay back.', '정보는 화폐예요. 갚을 줄 아는 사람하고만 거래해요.'], b: ['You are paying back. Stay that way.', '당신은 갚는 사람이네요. 계속 그래요.'], fx: { friend: ['kane', 1] } },
      { need: 8, a: ['The patrol times leak from inside City Hall. Somebody there sells them every Friday.', '순찰 시간은 시청 안에서 새요. 매주 금요일마다 누가 팔아요.'], b: ['The buyer signs with one letter. G. I have never seen the face.', '구매자는 글자 하나로 서명해요. G. 얼굴은 본 적 없어요.'], fx: { friend: ['kane', 1], clue: 'kane' } },
      { need: 14, a: ['I found where G keeps the money: the Harbor Stash, at the docks. Locked tight.', 'G가 돈을 숨기는 곳을 찾았어요. 부두의 항구 창고. 단단히 잠겨 있죠.'], b: ['Festival night, the guards leave to watch the fireworks. That is your window.', '축제의 밤엔 경비가 불꽃놀이를 보러 자리를 비워요. 그때가 기회예요.'], fx: { friend: ['kane', 1], clue: 'kane2', cash: 200 } },
    ],
  },
};

// A fourth chapter for each, in which they talk about one another (the town's people know each other).
STORIES.donna.stages.push({ need: 20, a: ['Mr. Park comes by for a coffee cake every Sunday. Thirty years a motel man, and he still counts the change twice.', '박 사장님은 일요일마다 커피 케이크를 사 가요. 모텔만 30년 했는데도 거스름돈을 두 번 세죠.'], b: ['Kane pays in cash and never sits down. Nice boy. Bring him a donut, he will tell you something useful.', '케인은 현금으로 내고 앉지도 않아요. 착한 청년이에요. 도넛을 갖다 주면 쓸 만한 얘기를 해 줄 거예요.'], fx: { gift: 'donut', friend: ['donna', 1], rep: 4 } });
STORIES.park.stages.push({ need: 20, a: ['Donna sends donuts to my guests when the night shift ends. Bonnie guards my door when the street gets loud. I owe them both.', '도나는 야간 근무가 끝나면 우리 손님들에게 도넛을 보내 줘요. 보니는 거리가 시끄러울 때 우리 문을 지켜 주고요. 둘 다에게 신세를 졌죠.'], b: ['This town only works because people look out for each other. Remember that.', '이 동네는 서로 챙겨 줘서 굴러가요. 그걸 기억해 둬요.'], fx: { friend: ['park', 1], cash: 100 } });
STORIES.bonnie.stages.push({ need: 20, a: ['Kane and I do not get along. He sells what I would rather keep quiet. But he gave me the name, so I owe him.', '케인이랑은 사이가 안 좋아요. 난 덮어 두고 싶은 걸 그는 팔거든요. 그래도 이름을 알려 줬으니 빚이 있죠.'], b: ['Tell him we are even. And tell Donna her bat polish is the best in town.', '우린 비겼다고 전해 줘요. 그리고 도나한테 방망이 광내는 솜씨가 최고라고요.'], fx: { friend: ['bonnie', 1], rep: 5 } });
STORIES.kane.stages.push({ need: 20, a: ['Park keeps a ledger of who stays in his rooms. Bonnie keeps a list of who she has hit. I keep both, for a price.', '박 사장은 누가 자기 방에 묵었는지 장부를 써요. 보니는 누굴 때렸는지 목록을 적고요. 난 둘 다 갖고 있죠, 값을 받고요.'], b: ['For you, free. Call it a thank-you.', '당신한테는 공짜예요. 고맙다는 뜻으로요.'], fx: { friend: ['kane', 1], cash: 120 } });

// A fifth chapter for each: the four of them together (the story ends with the town, not with one person).
STORIES.donna.stages.push({ need: 28, a: ['I baked for six tonight. Park, Bonnie, Kane, you, and me. The first dinner at my table since the shop opened.', '오늘은 여섯 명 몫을 구웠어요. 박 사장님, 보니, 케인, 당신, 그리고 나. 가게를 연 뒤 처음으로 우리 가게에서 함께하는 저녁이에요.'], b: ['Everyone brought something. Kane even paid for his own plate. Take this, you earned the seat.', '다들 뭔가 가져왔어요. 케인은 자기 몫을 자기가 냈다니까요. 이거 받아요, 그 자리에 앉을 자격이 있어요.'], fx: { gift: 'donut', friend: ['donna', 1], rep: 6 } });
STORIES.park.stages.push({ need: 28, a: ['I took down the old "No Vacancy" sign. Donna says people will think I have gone soft. Let them.', '낡은 "만실" 간판을 내렸어요. 도나는 사람들이 내가 물러졌다고 할 거래요. 그러라고 하죠.'], b: ['Room 6 is yours whenever you need a quiet place. No questions, no ledger.', '6호실은 조용한 곳이 필요할 때 언제든 써요. 묻지도, 장부에 적지도 않을게요.'], fx: { friend: ['park', 1], cash: 200 } });
STORIES.bonnie.stages.push({ need: 28, a: ['I put the bat away. Hung it over the door of the gym, with the letter G scratched out.', '방망이는 치웠어요. 체육관 문 위에 걸어 놨어요. 긁어 놓은 G 자는 지웠고요.'], b: ['If trouble comes again, I will take it down. Until then, I teach kids how to fall properly.', '또 문제가 생기면 다시 내릴 거예요. 그때까지는 아이들에게 제대로 넘어지는 법을 가르쳐요.'], fx: { friend: ['bonnie', 1], rep: 8 } });
STORIES.kane.stages.push({ need: 28, a: ['I closed my ledger. Everything I knew about everyone, burned in a trash can behind the harbour.', '장부를 덮었어요. 내가 아는 모두에 대한 정보를, 항구 뒤 쓰레기통에서 태웠어요.'], b: ['A man who sells secrets has none left to sell. Strangely, I sleep better. Thank you.', '비밀을 파는 사람이 팔 게 없어졌네요. 이상하게도 잠은 더 잘 자요. 고마워요.'], fx: { friend: ['kane', 1], cash: 250 } });


// Three chapters for nine more townsfolk (the rest of the town has a story too).
const MORE: Record<string, { who: Pair; stages: Stage[] }> = {
  rosa: {
    who: ["Rosa", "로사"],
    stages: [
      { need: 3, a: ["Night shift at the clinic teaches you the town. Who limps in, who lies about how it happened.", "병원 야간 근무를 하면 동네를 알게 돼요. 누가 절뚝이며 오는지, 어떻게 다쳤는지 누가 거짓말하는지."], b: ["You never lie to me about your bruises. I noticed. It helps.", "당신은 멍에 대해 거짓말을 안 하죠. 알아챘어요. 도움이 돼요."], fx: {'friend': ['rosa', 1]} },
      { need: 8, a: ["Three of Bigsby's men came in this week with the same tattoo. Not a gang sign. A letter.", "이번 주에 빅스비 부하 셋이 같은 문신을 하고 왔어요. 갱단 표시가 아니라 글자 하나였어요."], b: ["A G, small, behind the ear. I treat them like everyone else. But I remember.", "귀 뒤에 작은 G. 다른 사람처럼 치료해요. 하지만 기억은 해 둬요."], fx: {'clue': 'g'} },
      { need: 14, a: ["I put by a first-aid kit for you. Not for the fights. For the days after.", "당신 몫으로 구급 상자를 챙겨 뒀어요. 싸움용이 아니라 그다음 날들을 위해서요."], b: ["Come by whenever you hurt. Free. The town owes you more than that.", "아플 때 언제든 와요. 무료예요. 도시가 당신께 진 빚은 그 이상이에요."], fx: {'gift': 'donut', 'friend': ['rosa', 1]} },
    ],
  },
  pete: {
    who: ["Old Pete", "올드 피트"],
    stages: [
      { need: 3, a: ["Forty years on the pier. The fish are the same. The town around them keeps changing.", "부두에서 마흔 해. 물고기는 그대로인데 둘러싼 마을만 계속 바뀌어요."], b: ["You stand still when you fish. Not many do. That is how I knew you were all right.", "낚시할 땐 가만히 서 있더군요. 그런 사람 드물어요. 그래서 괜찮은 사람인 줄 알았죠."], fx: {'friend': ['pete', 1]} },
      { need: 8, a: ["At night a boat comes in with no lights. Same hour, every Thursday. Nobody on the dock asks.", "밤마다 불 끈 배가 들어와요. 매주 목요일 같은 시각에. 부두에서는 아무도 묻지 않죠."], b: ["Captain Lou pretends he sleeps through it. He does not.", "루 선장은 자는 척해요. 사실은 안 자요."], fx: {'clue': 'boat'} },
      { need: 14, a: ["This was my wife's rod. She never caught anything. She said it was the waiting she liked.", "이건 아내의 낚싯대예요. 한 마리도 못 잡았죠. 기다리는 게 좋다고 했어요."], b: ["Take it. The fish will be easier for you than for me. And so will the waiting.", "가져가요. 당신한텐 물고기가 더 쉬울 거예요. 기다림도요."], fx: {'cash': 150, 'friend': ['pete', 1]} },
    ],
  },
  jay: {
    who: ["Jay", "제이"],
    stages: [
      { need: 3, a: ["Everyone thinks racing is about speed. It is about knowing the road better than the road knows you.", "다들 레이스는 속도라고 생각하죠. 사실은 도로가 나를 아는 것보다 내가 도로를 더 잘 아는 거예요."], b: ["You drive like you listen to the car. I like that.", "당신은 차 소리를 듣고 달리네요. 마음에 들어요."], fx: {'friend': ['jay', 1]} },
      { need: 8, a: ["Somebody paid me to lose last month. Big money. I took the race anyway. It cost me the car.", "지난달에 누가 돈을 줄 테니 져 달래요. 큰돈이었죠. 그래도 이겼어요. 그 때문에 차를 잃었어요."], b: ["The man who paid wore a grey coat. Smelled of the harbour.", "돈을 준 사람은 회색 코트를 입고 있었어요. 항구 냄새가 났죠."], fx: {'clue': 'grey'} },
      { need: 14, a: ["I rebuilt it. Rattles a bit. Still the fastest thing on the coast road.", "다시 고쳤어요. 좀 덜컹거리긴 해도 해안 도로에서는 여전히 제일 빨라요."], b: ["A lap with you in the passenger seat, next dawn race. Deal?", "다음 새벽 레이스에 조수석에 앉아 줘요. 어때요?"], fx: {'cash': 300, 'friend': ['jay', 1]} },
    ],
  },
  lou: {
    who: ["Captain Lou", "캡틴 루"],
    stages: [
      { need: 3, a: ["I have kept the harbour log for thirty years. Every ship, every crate. A town's memory is its dock.", "삼십 년째 항구 일지를 써 왔어요. 모든 배, 모든 상자. 마을의 기억은 부두에 있죠."], b: ["You log your deeds without being asked. That is rare.", "시키지 않아도 한 일을 기록하는군요. 드문 일이에요."], fx: {'friend': ['lou', 1]} },
      { need: 8, a: ["There is a page I tore out. Crate numbers that never reached a shop. I could not bear to burn it.", "찢어 낸 쪽이 하나 있어요. 가게에 닿지 않은 상자 번호들. 차마 태우지 못했어요."], b: ["It is in my coat. When the time is right, you will have it.", "내 외투 안에 있어요. 때가 되면 당신 차지가 될 거예요."], fx: {'clue': 'page'} },
      { need: 14, a: ["They offered me a quiet retirement to forget what I saw. I said the sea does not forget, so neither do I.", "내가 본 걸 잊는 대가로 조용한 은퇴를 제안하더군요. 바다는 잊지 않으니 나도 안 잊는다고 했죠."], b: ["Take the page. Be loud where I could not.", "그 쪽을 가져가요. 내가 못 한 만큼 크게 외쳐 줘요."], fx: {'cash': 400, 'friend': ['lou', 1]} },
    ],
  },
  may: {
    who: ["Grandma May", "그랜마 메이"],
    stages: [
      { need: 3, a: ["I taught three generations of this town to read. Half of them still owe me an essay.", "이 마을 삼 대에게 글을 가르쳤어요. 그중 절반은 아직도 내게 글짓기를 빚졌죠."], b: ["You stop and listen when an old woman talks. Come again.", "노인이 말하면 멈춰 서서 들어 주는군요. 또 와요."], fx: {'friend': ['may', 1]} },
      { need: 8, a: ["Bigsby was my pupil, you know. A clever boy. He asked why rules apply only to the poor.", "빅스비는 내 제자였어요. 영리한 아이였죠. 왜 규칙은 가난한 사람에게만 적용되냐고 물었어요."], b: ["I had no good answer then. I wish I had given him one.", "그땐 좋은 대답이 없었어요. 있었더라면 좋았을 텐데."], fx: {'friend': ['may', 1]} },
      { need: 14, a: ["I wrote him a letter this morning. Whatever happens, he should hear it from someone who remembers him small.", "오늘 아침 그에게 편지를 썼어요. 무슨 일이 있든, 어릴 적을 아는 사람의 말을 들어야 해요."], b: ["Would you carry it, when the time comes? Not to scold. To remind.", "때가 되면 전해 줄래요? 꾸짖으려는 게 아니라 일깨우려고요."], fx: {'cash': 200, 'friend': ['may', 1]} },
    ],
  },
  kai: {
    who: ["Kai", "카이"],
    stages: [
      { need: 3, a: ["The waves are honest. They show up, they hit hard, they leave. People should be so clear.", "파도는 정직해요. 와서, 세게 치고, 떠나죠. 사람도 그렇게 분명하면 좋을 텐데."], b: ["You paddle out when it is rough. I respect that.", "물이 거칠 때 노를 저어 나가는군요. 존경해요."], fx: {'friend': ['kai', 1]} },
      { need: 8, a: ["A crate washed up behind the rocks. Sealed. Stamped with the harbour mark and a G.", "바위 뒤로 상자 하나가 떠밀려 왔어요. 밀봉되어 있고 항구 표시와 G가 찍혀 있었죠."], b: ["I did not open it. I gave it to Lou. Some waves are better left alone.", "열지 않고 루 선장에게 줬어요. 어떤 파도는 가만두는 게 나아요."], fx: {'clue': 'crate'} },
      { need: 14, a: ["Big swell tomorrow, dawn. Nobody else will paddle out. Want to see the town from the water?", "내일 새벽에 큰 너울이 와요. 아무도 안 나갈 거예요. 바다에서 마을을 볼래요?"], b: ["Take my second board. Falling is the first lesson. Getting up is the whole sport.", "내 두 번째 보드를 가져가요. 넘어지는 건 첫 수업이에요. 일어나는 게 운동 전체죠."], fx: {'cash': 250, 'friend': ['kai', 1]} },
    ],
  },
  leo: {
    who: ["Leo", "레오"],
    stages: [
      { need: 3, a: ["I play on the corner because the walls here keep the sound. Concert halls just swallow it.", "이 모퉁이에서 연주하는 건 벽이 소리를 붙잡아 주기 때문이에요. 공연장은 소리를 삼켜 버리죠."], b: ["You stayed for the whole song. Most people leave at the chorus.", "노래 끝까지 들어 줬네요. 대개는 후렴에서 가요."], fx: {'friend': ['leo', 1]} },
      { need: 8, a: ["I wrote a tune about this town. People hum it and do not know where they heard it.", "이 마을에 대한 곡을 썼어요. 사람들은 흥얼거리면서도 어디서 들었는지 몰라요."], b: ["That is the best thing a song can do. Be everywhere and belong to nobody.", "그게 노래가 할 수 있는 최고예요. 어디에나 있고 누구의 것도 아닌 것."], fx: {'friend': ['leo', 1]} },
      { need: 14, a: ["Festival night, I play the finale. I want one verse about someone who helped without being asked.", "축제의 밤에 마지막 연주를 해요. 부탁받지 않고 도운 사람에 대한 한 소절을 넣고 싶어요."], b: ["Do not look so embarrassed. A town needs its stories sung.", "그렇게 쑥스러워하지 말아요. 마을은 이야기가 노래되어야 해요."], fx: {'cash': 200, 'friend': ['leo', 1]} },
    ],
  },
  ted: {
    who: ["Ranger Ted", "레인저 테드"],
    stages: [
      { need: 3, a: ["The park is the town's lungs. Nobody thinks about lungs until they hurt.", "공원은 마을의 폐예요. 아프기 전엔 아무도 폐를 생각하지 않죠."], b: ["You walk the paths, you do not cut across the flowers. Good.", "길로 다니고 꽃밭을 가로지르지 않는군요. 좋아요."], fx: {'friend': ['ted', 1]} },
      { need: 8, a: ["Someone has been dumping crates behind the old trail. Heavy ones. At night.", "누군가 낡은 산책로 뒤에 상자를 버려요. 무거운 것들을요. 밤에."], b: ["I marked the spot on your map. I cannot leave my post. You can look.", "지도에 위치를 표시해 뒀어요. 난 자리를 못 비워요. 당신은 가 볼 수 있죠."], fx: {'clue': 'dump'} },
      { need: 14, a: ["It was supplies for the Harbor Stash. They were using my trail like a back door.", "항구 창고로 가는 물자였어요. 내 산책로를 뒷문처럼 쓰고 있었죠."], b: ["Closed it off. Planted three oaks where the road was. Come see them in ten years.", "막아 버렸어요. 길이 있던 자리에 참나무 세 그루를 심었죠. 십 년 뒤에 보러 와요."], fx: {'cash': 250, 'friend': ['ted', 1]} },
    ],
  },
  hale: {
    who: ["Deputy Hale", "헤일 부시장"],
    stages: [
      { need: 3, a: ["People think a deputy mayor signs papers all day. Mostly I listen to complaints about benches.", "사람들은 부시장이 하루 종일 서류에 서명한다고 생각하죠. 대부분은 벤치 불평을 들어요."], b: ["You smash a lot of them, I hear. Do keep the city crews in business.", "당신이 많이 부순다죠. 시청 수리반 일감을 계속 만들어 주세요."], fx: {'friend': ['hale', 1]} },
      { need: 8, a: ["The mayor has been signing things without reading them. I read them after. I do not like what I find.", "시장이 읽지도 않고 서명한 서류가 있어요. 나는 뒤늦게 읽죠. 발견한 것들이 마음에 안 들어요."], b: ["Contracts to a firm that does not exist. The initial on the stamp is a G.", "존재하지 않는 회사와의 계약. 도장에 찍힌 머리글자는 G예요."], fx: {'clue': 'stamp'} },
      { need: 14, a: ["I cannot speak against my own mayor. But a deputy can leave a drawer unlocked.", "내 시장을 대놓고 비난할 순 없어요. 하지만 부시장이 서랍을 열어 둘 수는 있죠."], b: ["Third drawer. Take what you need. I was never here.", "세 번째 서랍. 필요한 걸 가져가요. 난 여기 없었어요."], fx: {'cash': 500, 'friend': ['hale', 1]} },
    ],
  },
};
for (const k of Object.keys(MORE)) STORIES[k] = MORE[k];

/** Friend stories: five chapters per friend, told as short face-to-face scenes. Never while the main story wants that person or an errand involves them. */
export class FriendStories {
  constructor(private game: Game) {}

  stage(id: string): number { return this.game.save.fstory?.[id] ?? 0; }

  /** The scene waiting for you with this person, or null. */
  next(id: string): { script: DScript; start: string; done: () => void } | null {
    const G = this.game;
    const def = STORIES[id];
    if (!def || G.mode !== 'story' || !G.sideOpen) return null;
    if (G.story.questNpc() === id || G.npcs.errand?.to === id || G.npcs.errand?.from === id) return null;
    const i = this.stage(id);
    const st = def.stages[i];
    if (!st || G.npcs.friendship(id) < st.need) return null;
    const script: DScript = {
      a: { id: 'a', who: def.who, text: st.a, next: 'b' },
      b: { id: 'b', who: def.who, text: st.b, fx: st.fx },
    };
    return { script, start: 'a', done: () => { (G.save.fstory ??= {})[id] = i + 1; G.saveDirty = true; } };
  }

  /** Start the scene, if there is one. Returns true when it did. */
  tryStart(id: string, human: Human): boolean {
    const n = this.next(id);
    if (!n) return false;
    this.game.dialogue.start(n.script, n.start, human, n.done);
    return true;
  }
}
