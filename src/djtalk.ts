// DJ chatter, adverts and news bulletins between the songs. Shown as a caption while the radio is on.
import type { Game } from './game';
import type { Radio } from './radio';
import { bi } from './i18n';
import { rand01 } from './rng';
import { CHAPTERS } from './story';

type Line = [string, string];
export type DjKind = 'town' | 'ad' | 'weather' | 'news' | 'event' | 'station' | 'story' | 'react';

/** Each station has its own host, voice and sign-off (index = station id; 3 is the rainy lo-fi one). */
const HOSTS: { name: Line; tag: Line }[] = [
  { name: ['DJ Coral', 'DJ 코랄'], tag: ['Stay salty, Sunset Bay.', '짭짤하게 지내요, 선셋 베이.'] },
  { name: ['Neon Nina', '네온 니나'], tag: ['Keep the lights on, downtown.', '다운타운, 불을 켜 두세요.'] },
  { name: ['Big Rudy', '빅 루디'], tag: ['Steel and salt, folks.', '강철과 소금이다, 친구들.'] },
  { name: ['Mellow Moe', '멜로 모'], tag: ['Stay dry. Stay slow.', '젖지 말고, 천천히요.'] },
];

const WEATHER: Record<string, Line[]> = {
  clear: [['Clear skies over the bay. Roll the windows down.', '만 위로 맑은 하늘이에요. 창문을 내리세요.']],
  rain: [['Rain on the roofs. Slow down on the corners, drivers.', '지붕 위로 비가 와요. 커브에서는 속도를 줄이세요.']],
  storm: [['Storm warning! Lightning is close and the power may flicker.', '폭풍 경보! 번개가 가깝고 정전이 날 수 있어요.']],
  fog: [['Fog is rolling in. Headlights on, folks.', '안개가 몰려와요. 전조등을 켜세요.']],
  snow: [['Snow is coming down. Chains on, and be gentle on the brakes.', '눈이 내려요. 체인을 감고 브레이크는 살살.']],
};

/** What the DJs gossip about while each story chapter is the current one (keyed by the chapter's English title). */
const STORY_TALK: Record<string, Line> = {
  'Broke in Sunset Bay': ['A newcomer is in town with empty pockets. Say hi to Mr. Park at the 24h Motel, he knows everybody.', '빈털터리 새 얼굴이 마을에 왔어요. 24시 모텔의 박 영감님께 인사해 보세요. 모르는 사람이 없으니까요.'],
  'Welcome to Sunset Bay': ["They say Mayor Bigsby's crew has been leaning on Donna's Donut Shop. Somebody ought to help her out.", '빅스비 시장 패거리가 도나네 도넛 가게를 괴롭힌다는 소문이에요. 누가 좀 도와야 할 텐데요.'],
  'Smash for Good': ['Old Mr. Park at the motel is collecting names against the mall. Take a pen over to City Hall, folks.', '모텔의 박 영감님이 쇼핑몰 반대 서명을 받고 있어요. 시청에 펜을 들고 가 보세요.'],
  'Inside Job': ["The mayor's black limo is parked at City Hall, and the harbor gate guards are on edge today.", '시장의 검은 리무진이 시청 앞에 서 있어요. 오늘 항구 경비는 신경이 곤두서 있대요.'],
  'The Big Shipment': ['Three crates of blueprints are sitting around the harbor. Bigsby would pay a lot to get them back.', '설계도 상자 세 개가 항구에 흩어져 있대요. 빅스비가 되찾으려고 큰돈을 쓸 거예요.'],
  'Save the Day': ["Sunset Bay's big day is almost here. Keep the plaza clean, and keep an eye on the sky.", '선셋 베이의 큰 날이 다가와요. 광장을 깨끗이 하고 하늘을 지켜보세요.'],
  'Arcade Rumors': ['Word on the street: the arcade owner keeps hearing about a stranger who goes by G.', '거리 소문입니다. 오락실 주인이 G라는 낯선 사람 이야기를 자꾸 듣는대요.'],
  'The Harbor Stash': ['Dock workers swear the locked stash at the harbor is only unguarded when the fireworks go off.', '부두 노동자들 말로는 항구의 잠긴 창고는 불꽃놀이가 터질 때만 경비가 빈대요.'],
  'Festival Night': ['Festival night at the plaza! Fireworks at dusk, and somebody is up to no good in the crowd.', '광장의 축제의 밤! 해질녘엔 불꽃놀이, 그리고 군중 속에 수상한 사람이 있다는 소문이에요.'],
};
const STORY_DONE: Line = ['Sunset Bay is saved, and nobody can say who we have to thank. Stay golden, town.', '선셋 베이가 구해졌어요. 누구 덕인지는 아무도 몰라요. 모두 빛나는 하루 보내세요.'];

/** What the DJs say about the things you do: each is the DJ talking about "somebody" (they never name you). */
const REACT: Record<string, Line[]> = {
  truck: [["Did you hear? An armoured truck got hit on the avenue. Whoever did it left a lot of bags behind.", '들으셨어요? 큰길에서 장갑 수송차가 털렸대요. 범인은 돈 가방을 꽤 흘리고 갔답니다.']],
  casino: [['The Golden Ace back room is wide open and the safe is empty. That is not a break-in, that is a statement.', '골든 에이스 뒷방이 활짝 열렸고 금고는 텅 비었어요. 이건 도둑질이 아니라 선언이에요.']],
  quiet: [['They are calling it the quietest job in years: nobody heard a thing until the cash was gone. A professional, the police say, through gritted teeth.', '몇 년 만에 가장 조용한 작업이래요. 돈이 사라질 때까지 아무도 소리를 못 들었대요. 경찰은 이를 갈며 프로의 솜씨라고 하네요.']],
  loud: [['Sirens, smoke and a trail of wrecked cars: the getaway was the loudest thing this town has heard all year, and somehow they still got away.', '사이렌과 연기, 부서진 차들의 행렬: 올해 이 마을에서 가장 요란한 도주였는데, 그래도 어떻게든 빠져나갔대요.']],
  jewel: [['Glass everywhere at the jeweller. Whoever did it was in and out like a ghost, and the police are fuming.', '보석상이 유리 조각투성이예요. 범인은 유령처럼 들어왔다 나갔고, 경찰은 분통을 터뜨리고 있어요.']],
  bank: [['The bank vault is open and the alarm is ringing downtown. Somebody has nerve, I will give them that.', '다운타운 은행 금고가 열리고 경보가 울리고 있어요. 간이 큰 사람이네요.']],
  panic: [['Folks, a chain of blasts just rolled down the street and the whole block is running. Stay clear of parked cars!', '여러분, 연쇄 폭발이 거리를 휩쓸어서 블록 전체가 도망치고 있어요. 주차된 차 근처는 피하세요!']],
  betray: [['They say there is no honor among thieves, and tonight a crew just proved it: somebody skipped with the cash.', '도둑들 사이엔 의리가 없다더니, 오늘 밤 한 팀이 그걸 증명했어요. 누군가 돈을 들고 튀었답니다.']],
  five: [['Five stars on one driver! Every unit in the city is on the move. Pull over and let them pass, drivers.', '한 운전자에게 별 다섯 개! 도시의 모든 경찰이 출동했어요. 운전자 여러분, 길을 비켜 주세요.']],
  turf: [['A gang block changed hands today. New colours on the corner, new rules on the street.', '오늘 갱 구역 하나의 주인이 바뀌었어요. 모퉁이엔 새 색깔, 거리엔 새 규칙이 생겼네요.']],
};

const TOWN_MOOD = (m: Line): Line => [`The town feels ${m[0]} today.`, `오늘 마을은 ${m[1]} 분위기예요.`];

export class DjTalk {
  private el: HTMLElement | null = document.getElementById('dj');
  private t = 14;                  // first words soon after the radio goes on
  private hide = 0;
  private seenNews = 0;
  private last: DjKind | null = null;
  /** Everything said so far (for tests and a later radio log). */
  readonly log: { kind: DjKind; station: number; en: string }[] = [];

  private reacts: string[] = [];
  constructor(private G: Game, private radio: Radio, private weather: () => string) {
    const bus = G.bus;
    bus.on('truckRobbed', () => this.queue('truck'));
    bus.on('heist', () => this.queue('bank'));
    bus.on('jewelRobbed', () => this.queue('jewel'));
    bus.on('casinoRobbed', () => this.queue('casino'));
    bus.on('cleanGetaway', (e) => this.queue(e.quiet ? 'quiet' : 'loud'));
    bus.on('panic', () => this.queue('panic'));
    bus.on('crewBetrayed', () => this.queue('betray'));
    bus.on('wantedRaised', (e) => { if (e.stars >= 5) this.queue('five'); });
    bus.on('turfCaptured', () => this.queue('turf'));
  }
  /** Something worth talking about happened: say it on the next break, soon. */
  private queue(key: string): void {
    if (!this.reacts.includes(key)) this.reacts.push(key);
    this.t = Math.min(this.t, 7);
  }

  update(dt: number): void {
    const G = this.G;
    if (this.hide > 0) { this.hide -= dt; if (this.hide <= 0) this.el?.classList.remove('show'); }
    if (!this.radio.enabled || G.state !== 'play' || G.inside) { this.t = Math.max(this.t, 8); return; }
    // a fresh headline from the newsroom gets read out soon
    if (G.news.log.length > this.seenNews) { this.seenNews = G.news.log.length; this.t = Math.min(this.t, 5); this.pending = 'news'; }
    // a new story chapter: the DJ has something to say about it soon
    if (G.mode === 'story' && G.story.ch !== this.lastCh) { if (this.lastCh >= 0) { this.t = Math.min(this.t, 12); this.pending = 'story'; } this.lastCh = G.story.ch; }
    this.t -= dt;
    if (this.t > 0) return;
    this.t = 60 + rand01() * 50;
    this.say(this.reacts.length ? 'react' : this.pending ?? undefined);
    this.pending = null;
  }
  private pending: DjKind | null = null;
  private lastCh = -1;

  /** Say something now: a given kind, or one picked from what is going on in town. */
  say(kind?: DjKind): void {
    const G = this.G;
    const pool: DjKind[] = ['town', 'ad', 'weather', 'station'];
    if (G.society.festival || G.society.election) pool.push('event', 'event');
    if (G.mode === 'story') pool.push('story', 'story');
    const k = kind ?? pool.filter((x) => x !== this.last)[Math.floor(rand01() * (pool.length - (pool.includes(this.last!) ? 1 : 0)))];
    const text = this.compose(k);
    if (!text) return;
    this.last = k;
    const id = this.radio.weatherMode ? 3 : this.radio.station, host = HOSTS[id];
    this.log.push({ kind: k, station: id, en: text[0] });
    if (this.el) {
      this.el.innerHTML = `<b>${bi(host.name[0], host.name[1])} · ${bi(k === 'ad' ? 'AD' : k === 'news' ? 'NEWS' : k === 'story' ? 'TOWN TALK' : k === 'react' ? 'HOT TOPIC' : 'ON AIR', k === 'ad' ? '광고' : k === 'news' ? '뉴스' : k === 'story' ? '동네 소문' : k === 'react' ? '화제' : '방송 중')}</b> ${bi(text[0], text[1])}`;
      this.el.classList.add('show');
      this.hide = 9;
    }
  }

  private compose(k: DjKind): Line | null {
    const G = this.G, id = this.radio.weatherMode ? 3 : this.radio.station, host = HOSTS[id];
    switch (k) {
      case 'town': {
        const day = G.clock.day;
        return [`It is day ${day} in Sunset Bay. ${TOWN_MOOD(G.society.townMood())[0]}`, `선셋 베이 ${day}일째예요. ${TOWN_MOOD(G.society.townMood())[1]}`];
      }
      case 'story': {
        if (G.mode !== 'story') return null;
        if (G.story.done) return STORY_DONE;
        return STORY_TALK[CHAPTERS[G.story.ch]?.title[0] ?? ''] ?? null;
      }
      case 'react': {
        const key = this.reacts.shift();
        const list = key ? REACT[key] : null;
        return list ? list[Math.floor(rand01() * list.length)] : null;
      }
      case 'weather': return (WEATHER[this.weather()] ?? WEATHER.clear)[0];
      case 'station': return [`You are listening to ${['Beach Chill', 'Downtown Synth', 'Harbor Industrial', 'Rainy Day Lo-fi'][id]}. ${host.tag[0]}`, `${['비치 칠', '다운타운 신스', '하버 인더스트리얼', '비 오는 날 로파이'][id]}를 듣고 계세요. ${host.tag[1]}`];
      case 'news': {
        const n = G.news.log[G.news.log.length - 1];
        return n ? [`Bulletin: ${n.en}`, `소식입니다: ${n.en}`] : null;
      }
      case 'event': {
        if (G.society.festival) return ['The street festival is on at the plaza tonight, 5 to 7. Bring a ticket for the raffle!', '오늘 저녁 5시부터 7시까지 광장에서 거리 축제가 열려요. 추첨권을 챙기세요!'];
        if (G.society.election) return ['Election day! Vote at the plaza by noon; the result comes in at one.', '선거일이에요! 정오까지 광장에서 투표하세요. 결과는 한 시에 나옵니다.'];
        return null;
      }
      case 'ad': {
        const open = G.interiors.rooms.filter((r) => r.hours && !G.society.shopShut(r) && G.interiors.isOpen(r, G.clock.hour));
        if (!open.length) return ['All the shops are shut. Go home and get some sleep.', '가게가 모두 닫았어요. 집에 가서 푹 쉬세요.'];
        const r = open[Math.floor(rand01() * open.length)], close = Math.floor(r.hours![1]) % 24;
        const dealt = G.society.priceMul(r.door.x, r.door.z) < 1;
        return [`${r.en} is open until ${close}:00${dealt ? ' with prices down this week' : ''}. Come say hi!`, `${r.ko}은(는) ${close}시까지 열어요${dealt ? '. 이번 주는 가격도 내렸어요' : ''}. 놀러 오세요!`];
      }
    }
  }
}
