import type { Chapter } from './townstories';

type P = [string, string];
const ch = (genre: Chapter['genre'], te: string, tk: string, la: P, ra: P, ba: number, ca: number, lb: P, rb: P, bb: number): Chapter =>
  ({ genre, text: [te, tk], a: [la, ra, ba, ca || undefined], b: [lb, rb, bb] });

/** Two chapters each for the newcomers (ids 40-59), who move into town one by one. */
export const TOWN_STORIES_3: Record<number, Chapter[]> = {
  40: [ // Anya, surf instructor
    ch('comedy', 'My first student fell off the board nine times and was so happy. I should charge extra for the laughs.', '첫 제자가 보드에서 아홉 번 떨어지고도 너무 행복해했어요. 웃음 값을 더 받아야겠어요.', ['Book a lesson', '수업을 예약해요'], ['Falling is half the fun! Tip for the support.', '넘어지는 게 절반의 재미죠! 응원 팁이에요.'], 2, 20, ['Watch from the beach', '해변에서 구경해요'], ['Safe and dry. Wise.', '안전하고 보송하죠. 현명해요.'], 1),
    ch('warm', 'The sea is new to me here, but the people already feel like a tide that brings me back. Thank you for saying hello.', '여기 바다는 낯설지만 사람들이 벌써 저를 데려오는 파도 같아요. 인사해 줘서 고마워요.', ['Welcome to town', '마을에 온 걸 환영해요'], ['Now it feels like home. Here, a small thank-you.', '이제 집 같아요. 작은 감사예요.'], 2, 30, ['Show her the plaza', '광장을 보여 줘요'], ['A good tour. Thanks.', '좋은 안내였어요. 고마워요.'], 2),
  ],
  41: [ // Bruno, police officer (morning shift)
    ch('mystery', 'Somebody keeps returning lost umbrellas to the station with a note: "Not mine, but somebody\'s". Who?', '누군가 "내 건 아니지만 누군가의 것"이라는 쪽지와 함께 잃어버린 우산을 서에 갖다 놔요. 누굴까요?', ['Stake out the station', '서 앞을 지켜봐요'], ['A little old man! He cannot stand wasted umbrellas. Here.', '작은 할아버지였어요! 버려진 우산을 못 보신대요. 받아요.'], 2, 25, ['Leave it a mystery', '미스터리로 남겨 둬요'], ['Some mysteries are kind.', '어떤 미스터리는 다정해요.'], 2),
    ch('warm', 'The night shift Officer Ian leaves me a coffee every morning. We have never met face to face. Funny.', '야간조 이안 경관이 매일 아침 커피를 남겨 줘요. 얼굴을 맞댄 적은 없어요. 웃기죠.', ['Leave a note', '쪽지를 남겨요'], ['He wrote back: "Thanks". Teamwork. Here.', '"고마워요"라고 답이 왔어요. 팀워크죠. 받아요.'], 2, 25, ['Meet him at the change', '교대 때 만나요'], ['Handshake at shift change. Nice.', '교대 때 악수했어요. 좋아요.'], 2),
  ],
  42: [ // Camila, pet groomer
    ch('comedy', 'A poodle refused to leave after the bath. He now sleeps in my shop window and has fans.', '푸들이 목욕 뒤 집에 안 가요. 이제 쇼윈도에서 자고 팬까지 생겼어요.', ['Make him the mascot', '마스코트로 삼아요'], ['A star! Tip for the idea.', '스타네요! 아이디어 팁이에요.'], 2, 20, ['Call the owner', '주인에게 연락해요'], ['Sad, but right.', '아쉽지만 맞아요.'], 1),
    ch('warm', 'A shy boy came in to watch me brush the dogs for an hour. He said he wants to do it when he grows up.', '수줍은 소년이 한 시간 동안 개 빗질을 구경했어요. 크면 하고 싶대요.', ['Offer him a Saturday job', '토요일 일을 제안해요'], ['He cried happy tears. Here, thanks.', '기쁜 눈물을 흘렸어요. 고마워요.'], 2, 30, ['Give him a brush', '솔을 선물해요'], ['He sleeps with it.', '솔을 안고 잔대요.'], 2),
  ],
  43: [ // Dara, violinist
    ch('romance', 'I play for the crowd, but every night one person in the third row closes their eyes and smiles. I want to know them.', '관객을 위해 연주하지만 밤마다 세 번째 줄 한 분이 눈을 감고 웃어요. 알고 싶어요.', ['Go say hello', '인사하러 가요'], ['A lovely person. Thanks for the push. Here.', '멋진 분이었어요. 용기를 줘서 고마워요.'], 2, 25, ['Play for them tonight', '오늘 밤 그분께 연주해요'], ['They cried and clapped.', '울면서 박수 쳤어요.'], 2),
    ch('adventure', 'I want to play on the old bridge at dusk, where the echo is the best in town. Hold my case?', '해 질 녘 마을에서 울림이 제일 좋은 옛 다리에서 연주하고 싶어요. 케이스를 들어 줄래요?', ['Hold the case', '케이스를 들어요'], ['The whole river listened. Thank you.', '강이 다 들었어요. 고마워요.'], 3, 40, ['Bring a lantern', '등불을 가져가요'], ['Perfect light.', '완벽한 빛이에요.'], 2),
  ],
  44: [ // Emil, food critic
    ch('rivalry', 'I gave the donut shop two stars. The owner now sends me one donut a day with a tiny sign: "Three?"', '도넛 가게에 별 두 개를 줬더니 사장님이 매일 도넛 하나와 "세 개?"라는 쪽지를 보내요.', ['Give it three', '별 세 개 줘요'], ['Fair is fair! Tip for the honesty.', '공정해요! 솔직한 팁이에요.'], 2, 20, ['Hold at two', '두 개를 지켜요'], ['Stubborn taste. I respect it.', '고집스런 입맛이에요. 존중해요.'], 1),
    ch('comedy', 'I was recognized at the pizza place and given a free pie. I cannot review it. I am too moved.', '피자집에서 알아보고 공짜 피자를 줬어요. 감동해서 평가를 못 쓰겠어요.', ['Write it anyway', '그래도 써요'], ['Five stars and a tear. Here.', '별 다섯 개와 눈물이에요. 받아요.'], 2, 25, ['Pay for it', '값을 내요'], ['Integrity! Dessert is on me.', '청렴하네요! 디저트는 제가 사요.'], 2),
  ],
  45: [ // Fiona, lifeguard
    ch('adventure', 'A dolphin has been circling the swimming zone all week. I want to name it before the kids do.', '이번 주 내내 돌고래가 수영 구역을 돌아요. 아이들보다 먼저 이름을 짓고 싶어요.', ['Name it Captain', '캡틴이라 불러요'], ['Captain it is! Here.', '캡틴으로 정했어요! 받아요.'], 2, 20, ['Call it Bubbles', '버블스라 불러요'], ['The kids will love it.', '아이들이 좋아하겠네요.'], 2),
    ch('warm', 'A swimmer thanked me for a rescue I do not even remember. Little things become big for others.', '기억도 안 나는 구조에 대해 한 분이 고맙다고 했어요. 작은 일이 누군가에겐 커요.', ['Say you are proud', '자랑스럽다고 말해요'], ['I needed that today. Thank you.', '오늘 필요한 말이었어요. 고마워요.'], 2, 25, ['Buy her an ice cream', '아이스크림을 사 줘요'], ['Strawberry. Of course.', '딸기 맛이죠. 당연히.'], 2),
  ],
  46: [ // Gabe, tour guide
    ch('comedy', 'Today a tourist asked me where the "real" Smash Town is. I said: you are standing on it, sir. He wanted a refund.', '오늘 관광객이 "진짜" 스마시 타운이 어디냐고 물었어요. 지금 서 계신 곳이라고 했더니 환불을 원했어요.', ['Tell him the legend', '전설을 들려줘요'], ['He loved it and tipped. Share for you.', '좋아하며 팁을 줬어요. 당신 몫이에요.'], 2, 20, ['Offer a free tour', '무료 투어를 제안해요'], ['He left five stars.', '별 다섯 개를 남겼어요.'], 2),
    ch('mystery', 'My tour has a stop where the crowd always goes quiet at the same minute. Nobody knows why. Neither do I.', '투어 코스 중 사람들이 항상 같은 순간에 조용해지는 곳이 있어요. 이유는 아무도 몰라요.', ['Listen with the group', '같이 귀 기울여요'], ['A distant church bell! Tiny secret. Here.', '멀리서 종소리가 들려요! 작은 비밀이에요.'], 2, 25, ['Add it to the tour', '투어에 추가해요'], ['A new stop: "The Quiet Minute".', '새 코스: "고요한 일분".'], 2),
  ],
  47: [ // Holly, police officer (afternoon shift)
    ch('rivalry', 'Officer Bruno claims the morning is the real shift. I say afternoons see the real city. Judge us!', '브루노 경관은 아침이 진짜 근무래요. 전 오후에 진짜 도시가 보인다고 해요. 판정해 줘요!', ['Holly wins', '홀리 승'], ['Of course! Here.', '당연하죠! 받아요.'], 2, 25, ['Bruno wins', '브루노 승'], ['Traitor. ...Fine.', '배신자. ...좋아요.'], -1),
    ch('warm', 'I found a lost kid, a lost dog and a lost wallet on one patrol. All three are home now.', '순찰 한 번에 길 잃은 아이와 개와 지갑을 찾았어요. 셋 다 집에 갔어요.', ['Great shift', '멋진 근무였어요'], ['Best day on the job. Thank you.', '일하며 최고의 날이었어요. 고마워요.'], 2, 25, ['Buy coffee', '커피를 사요'], ['Tea, actually. But thanks.', '사실 차예요. 고마워요.'], 2),
  ],
  48: [ // Ian, skateboarder
    ch('comedy', 'I landed a trick I have tried for a year. Nobody saw. The bench saw. The bench is my witness.', '1년 동안 시도한 기술을 성공했는데 아무도 못 봤어요. 벤치가 증인이에요.', ['I believe the bench', '벤치를 믿어요'], ['Finally! Someone gets it. Here.', '드디어 알아주네요! 받아요.'], 2, 20, ['Ask for a replay', '다시 보여 달라고 해요'], ['Pressure! ...Okay, again.', '압박이네요! ...좋아요, 한 번 더.'], 1),
    ch('warm', 'A kid asked me to teach him. I said: fall a lot. He fell all afternoon and grinned the whole time.', '한 아이가 가르쳐 달래서 많이 넘어지라고 했어요. 오후 내내 넘어지며 웃었어요.', ['Be his coach', '코치가 되어 줘요'], ['A tiny rider. Thank you for the idea.', '꼬마 라이더네요. 아이디어 고마워요.'], 2, 25, ['Bring knee pads', '무릎 보호대를 가져와요'], ['Safety first. Mom approves.', '안전 제일. 엄마도 좋아해요.'], 2),
  ],
  49: [ // Jade, pastry chef
    ch('comedy', 'I made a croissant so flaky that it exploded when the customer bit it. He wants another one.', '너무 바삭한 크루아상이 손님이 베어 물자 터졌어요. 하나 더 달래요.', ['Sell it as "explosive"', '"폭발 크루아상"으로 팔아요'], ['A new menu item! Share for you.', '신메뉴예요! 당신 몫이에요.'], 2, 20, ['Warn customers', '손님에게 경고해요'], ['A small sign. Safe.', '작은 안내문이면 되겠죠.'], 1),
    ch('warm', 'At 5 a.m. the whole street smells of butter. People wave from windows. That is why I bake.', '새벽 5시면 거리 전체가 버터 향이에요. 창문마다 손을 흔들어요. 그래서 굽는 거예요.', ['Bring a box to the street', '거리에 한 상자 돌려요'], ['The street is happy. Thank you. Here.', '거리가 행복해요. 고마워요. 받아요.'], 2, 30, ['Come early and smell it', '일찍 와서 맡아 봐요'], ['Breakfast on the house.', '아침은 서비스예요.'], 2),
  ],
  50: [ // Kai, ice-cream vendor
    ch('comedy', 'My cart plays a jingle that makes every dog howl. Business is great anyway.', '카트 노래에 모든 개가 따라 울어요. 그래도 장사는 잘돼요.', ['Join the howl', '같이 울어요'], ['Ha! Free cone for you.', '하하! 콘 하나 서비스예요.'], 2, 15, ['Change the jingle', '노래를 바꿔요'], ['Never! It is a classic.', '절대요! 명곡이에요.'], 1),
    ch('warm', 'A girl saved her coins for a week for one scoop. I gave her two. Do not tell my accountant.', '한 아이가 일주일 동안 모은 동전으로 한 스쿱을 샀어요. 두 스쿱을 줬어요. 회계사에겐 비밀이에요.', ['Your secret is safe', '비밀로 해요'], ['Thanks. Here, a share.', '고마워요. 받아요.'], 2, 20, ['Do it again', '또 해요'], ['Every Friday, then.', '그럼 매주 금요일에.'], 2),
  ],
  51: [ // Lola, librarian
    ch('mystery', 'Somebody returns books with a pressed flower inside. Always a different flower, always the same page.', '누군가 책마다 눌린 꽃을 끼워 반납해요. 꽃은 매번 다르고 쪽수는 늘 같아요.', ['Check the page', '그 쪽을 확인해요'], ['A love poem! A shy admirer. Here.', '사랑 시예요! 수줍은 팬이에요. 받아요.'], 2, 25, ['Leave a flower back', '꽃을 돌려놔요'], ['A quiet reply. Lovely.', '조용한 답장이에요. 멋져요.'], 2),
    ch('warm', 'A child asked for "the book with the blue dragon". I do not have it. We wrote it together on napkins.', '아이가 "파란 용이 나오는 책"을 찾았어요. 없어서 냅킨에 같이 썼어요.', ['Bind it', '제본해 줘요'], ['It is on the shelf now. Thank you.', '지금 서가에 있어요. 고마워요.'], 2, 25, ['Read it out loud', '소리 내어 읽어요'], ['The whole room listened.', '모두가 귀 기울였어요.'], 2),
  ],
  52: [ // Max, bike courier
    ch('adventure', 'I delivered a cake across the town in ten minutes. The cake was fine. I was not.', '케이크를 10분 만에 마을 반대편에 배달했어요. 케이크는 멀쩡, 저는 아니었어요.', ['Time the next run', '다음 배달을 재요'], ['New record! Here.', '신기록이에요! 받아요.'], 2, 25, ['Offer water', '물을 건네요'], ['Life saver.', '생명의 은인이에요.'], 1),
    ch('comedy', 'A customer tipped me a parrot. I did not order a parrot. It knows my route better than I do.', '손님이 팁으로 앵무새를 줬어요. 제 길을 저보다 잘 알아요.', ['Name him Captain Route', '캡틴 루트라 불러요'], ['Perfect. He nods. Here.', '완벽해요. 고개를 끄덕여요.'], 2, 20, ['Return the parrot', '돌려줘요'], ['He refused to leave.', '안 떠난대요.'], 1),
  ],
  53: [ // Noor, fortune teller
    ch('mystery', 'Last night I read my own cards. They said: "A friend arrives wearing a blue jacket." I do not own one.', '어젯밤 제 카드를 봤더니 "파란 재킷을 입은 친구가 온다"고 나왔어요. 저는 재킷이 없어요.', ['I will wear blue', '파란 옷을 입고 올게요'], ['Ha! The cards were right. Here.', '하하! 카드가 맞았네요. 받아요.'], 2, 20, ['Buy a blue jacket', '파란 재킷을 사요'], ['Now the cards are happy.', '이제 카드가 기뻐해요.'], 1),
    ch('warm', 'The best fortune I tell is the one I do not read from cards: "You are doing better than you think."', '카드로 읽지 않는 최고의 점괘가 있어요. "생각보다 잘하고 있어요."', ['Thank you', '고마워요'], ['It is always free. Here, keep it.', '늘 공짜예요. 받아요.'], 2, 25, ['Say it back', '똑같이 말해 줘요'], ['I needed that. Thank you.', '필요했어요. 고마워요.'], 2),
  ],
  54: [ // Owen, street sweeper
    ch('comedy', 'Today I swept up a trumpet, three umbrellas, and a wedding ring. The ring is back with its owner.', '오늘 트럼펫, 우산 세 개, 결혼반지를 쓸어 담았어요. 반지는 주인 품으로 갔어요.', ['Hero of the street', '거리의 영웅이에요'], ['Quiet work, loud heart. Here.', '조용한 일, 큰 마음이에요. 받아요.'], 2, 20, ['Keep the trumpet', '트럼펫은 가져요'], ['I will learn it!', '배워 볼게요!'], 1),
    ch('warm', 'People step aside when I sweep. Some say thanks. Today a child gave me a drawing of me with a cape.', '쓸 때 비켜 주고 더러 고맙다고 해요. 오늘은 망토 입은 제 그림을 받았어요.', ['Put it on the wall', '벽에 붙여요'], ['It is on my cart. Thank you.', '카트에 붙였어요. 고마워요.'], 2, 25, ['Sweep with me', '같이 쓸어요'], ['A clean street. Teamwork.', '깨끗한 거리. 팀워크예요.'], 2),
  ],
  55: [ // Pia, dog trainer
    ch('comedy', 'I teach "sit". The dog teaches me "treat". Who is training whom?', '저는 "앉아"를 가르치고 개는 "간식"을 가르쳐요. 누가 누굴 훈련하는 걸까요?', ['The dog wins', '개가 이겨요'], ['A smart one. Here, a tip.', '똑똑한 아이예요. 팁이에요.'], 2, 20, ['You win', '선생님이 이겨요'], ['Thanks! A treat for both.', '고마워요! 둘 다 간식이에요.'], 1),
    ch('warm', 'A grumpy old man walked a shy dog. Now they greet the whole street together. I made that happen.', '무뚝뚝한 할아버지가 수줍은 개와 산책해요. 이제 둘이 거리에 인사해요. 제가 이어 줬어요.', ['Great work', '잘했어요'], ['The best kind of job. Thanks.', '최고의 일이에요. 고마워요.'], 2, 25, ['Have a walk with them', '같이 걸어요'], ['They like you.', '당신을 좋아해요.'], 2),
  ],
  56: [ // Quin, bus conductor
    ch('mystery', 'A passenger rides to the last stop every evening and gets off, looks around, and rides back. What is he looking for?', '매일 저녁 종점까지 와서 내려 둘러보고 돌아가는 승객이 있어요. 뭘 찾는 걸까요?', ['Ask kindly', '다정하게 물어요'], ['His old house, now a park. Sweet. Here.', '옛집이었던 공원이래요. 다정하죠. 받아요.'], 2, 25, ['Leave him a seat', '자리를 비워 줘요'], ['A kind gesture.', '다정한 배려예요.'], 2),
    ch('comedy', 'A goat boarded the bus. The goat paid. I am not allowed to say how.', '염소가 버스에 탔어요. 요금도 냈어요. 방법은 말할 수 없어요.', ['Give him a seat', '자리를 줘요'], ['The goat was gracious. Here.', '염소가 품위 있었어요. 받아요.'], 2, 20, ['Check the ticket', '표를 확인해요'], ['Valid. Weird.', '유효해요. 이상해요.'], 1),
  ],
  57: [ // Rosa, magician
    ch('comedy', 'My rabbit vanished mid-show. It was not part of the trick. He reappeared in the front row eating popcorn.', '공연 중 토끼가 사라졌어요. 계획에 없던 일이에요. 맨 앞줄에서 팝콘을 먹고 있더군요.', ['Pick a card', '카드를 골라요'], ['Magic! Here, take a tip.', '마법이에요! 팁이에요.'], 2, 20, ['Applaud the rabbit', '토끼에게 박수쳐요'], ['He bows. Naturally.', '토끼가 인사해요. 당연하죠.'], 1),
    ch('warm', 'A girl asked me to make her sadness disappear. I cannot. But we ate ice cream and it got smaller.', '한 아이가 슬픔을 없애 달래요. 못 해요. 하지만 아이스크림을 먹었더니 작아졌어요.', ['Tell her it works', '그게 마법이라고 말해요'], ['The best trick. Thank you.', '최고의 마술이에요. 고마워요.'], 2, 25, ['Join the show', '공연에 함께해요'], ['Assistant of the year!', '올해의 어시스턴트예요!'], 2),
  ],
  58: [ // Sven, tailor
    ch('romance', 'I sewed a tiny heart inside a stranger\'s coat. He wore it for a week. Now he is back. For another tiny heart.', '낯선 이의 코트 안쪽에 작은 하트를 꿰맸어요. 일주일 입고 돌아왔어요. 또 달아 달래요.', ['Sew a bigger one', '더 크게 달아요'], ['Perfect. Here, share.', '완벽해요. 당신 몫이에요.'], 2, 25, ['Keep it small', '작게 해요'], ['Subtle. Like him.', '은은하게요. 그분처럼.'], 1),
    ch('comedy', 'A customer wants a suit that fits "in a good mood". I measured his mood. It is very wide.', '"기분 좋을 때 맞는" 정장을 원하는 손님이 있어요. 기분을 쟀더니 아주 넓었어요.', ['Add stretch', '신축성을 더해요'], ['Genius. A tip for you.', '천재적이에요. 팁이에요.'], 2, 20, ['Make two sizes', '두 가지 사이즈로 해요'], ['Good and bad moods covered.', '좋은 기분과 나쁜 기분 모두 대비했어요.'], 1),
  ],
  59: [ // Tess, night-market cook
    ch('comedy', 'My noodles are called "Midnight Surprise". The surprise is that they are actually spicy. People sweat. They come back.', '제 국수는 "한밤의 서프라이즈"예요. 서프라이즈는 진짜 맵다는 거죠. 땀 흘리면서도 또 와요.', ['Try a bowl', '한 그릇 먹어요'], ['Brave! Free refill.', '용감하네요! 리필 서비스예요.'], 2, 15, ['Order mild', '순한 맛으로 해요'], ['Mild? ...Fine, a tiny one.', '순한 맛이요? ...좋아요, 작은 걸로.'], 1),
    ch('warm', 'At 2 a.m. the night guards, bakers and taxi drivers all end up at my stall. We call it "the club".', '새벽 2시면 경비원, 제빵사, 택시 기사가 모두 제 포장마차에 모여요. 우리끼리 "클럽"이라고 불러요.', ['Join the club', '클럽에 들어가요'], ['Welcome! Membership is a smile. Here.', '환영해요! 회원비는 미소예요. 받아요.'], 2, 30, ['Bring a friend', '친구를 데려와요'], ['The club grows. Thanks.', '클럽이 커져요. 고마워요.'], 2),
  ],
};
