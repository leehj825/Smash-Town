// DJ chatter, adverts and news bulletins between the songs. Shown as a caption while the radio is on.
import type { Game } from './game';
import type { Radio } from './radio';
import { bi } from './i18n';
import { rand01 } from './rng';

type Line = [string, string];
export type DjKind = 'town' | 'ad' | 'weather' | 'news' | 'event' | 'station';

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

const TOWN_MOOD = (m: Line): Line => [`The town feels ${m[0]} today.`, `오늘 마을은 ${m[1]} 분위기예요.`];

export class DjTalk {
  private el: HTMLElement | null = document.getElementById('dj');
  private t = 14;                  // first words soon after the radio goes on
  private hide = 0;
  private seenNews = 0;
  private last: DjKind | null = null;
  /** Everything said so far (for tests and a later radio log). */
  readonly log: { kind: DjKind; station: number; en: string }[] = [];

  constructor(private G: Game, private radio: Radio, private weather: () => string) {}

  update(dt: number): void {
    const G = this.G;
    if (this.hide > 0) { this.hide -= dt; if (this.hide <= 0) this.el?.classList.remove('show'); }
    if (!this.radio.enabled || G.state !== 'play' || G.inside) { this.t = Math.max(this.t, 8); return; }
    // a fresh headline from the newsroom gets read out soon
    if (G.news.log.length > this.seenNews) { this.seenNews = G.news.log.length; this.t = Math.min(this.t, 5); this.pending = 'news'; }
    this.t -= dt;
    if (this.t > 0) return;
    this.t = 60 + rand01() * 50;
    this.say(this.pending ?? undefined);
    this.pending = null;
  }
  private pending: DjKind | null = null;

  /** Say something now: a given kind, or one picked from what is going on in town. */
  say(kind?: DjKind): void {
    const G = this.G;
    const pool: DjKind[] = ['town', 'ad', 'weather', 'station'];
    if (G.society.festival || G.society.election) pool.push('event', 'event');
    const k = kind ?? pool.filter((x) => x !== this.last)[Math.floor(rand01() * (pool.length - (pool.includes(this.last!) ? 1 : 0)))];
    const text = this.compose(k);
    if (!text) return;
    this.last = k;
    const id = this.radio.weatherMode ? 3 : this.radio.station, host = HOSTS[id];
    this.log.push({ kind: k, station: id, en: text[0] });
    if (this.el) {
      this.el.innerHTML = `<b>${bi(host.name[0], host.name[1])} · ${bi(k === 'ad' ? 'AD' : k === 'news' ? 'NEWS' : 'ON AIR', k === 'ad' ? '광고' : k === 'news' ? '뉴스' : '방송 중')}</b> ${bi(text[0], text[1])}`;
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
