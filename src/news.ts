import type { Game } from './game';
import { bi, getLang } from './i18n';
import { rand01 } from './rng';

type Kind = 'murder' | 'hurt' | 'wanted3' | 'wanted5' | 'escaped' | 'heist' | 'police' | 'race' | 'bounty' | 'blackout' | 'festival' | 'explosion' | 'turf' | 'fire' | 'theft' | 'riot' | 'crossfire' | 'truck' | 'rumor' | 'recap';
const HEADLINES: Record<Kind, [string, string][]> = {
  hurt: [
    ['A resident was knocked out in a street fight and taken to the clinic. They should be home soon.', '시민 한 명이 거리 싸움에 기절해 병원으로 옮겨졌어요. 곧 집에 돌아올 거예요.'],
    ['An ambulance took a knocked-out pedestrian to Sunset Clinic. Doctors expect a quick recovery.', '기절한 보행자가 선셋 병원으로 이송됐어요. 의료진은 금방 회복할 거라고 해요.'],
  ],
  murder: [
    ['A pedestrian was killed downtown. Police are looking for a suspect.', '시내에서 보행자가 숨졌습니다. 경찰이 용의자를 쫓고 있습니다.'],
    ['Panic on the streets: a violent attack leaves one dead.', '거리에 공포: 폭행 사건으로 한 명이 사망했습니다.'],
  ],
  wanted3: [
    ['Police chase underway! Several units are pursuing a suspect.', '경찰 추격전! 여러 대의 순찰차가 용의자를 쫓고 있습니다.'],
    ['Drivers, avoid the city centre: a high-speed chase is on.', '운전자 여러분, 시내 중심은 피하세요. 고속 추격전이 벌어지고 있습니다.'],
  ],
  wanted5: [
    ['City on lockdown! Helicopters and armoured units are on the scene.', '도시 비상! 헬기와 장갑차가 현장에 출동했습니다.'],
  ],
  escaped: [
    ['The suspect slipped away. Police have called off the search.', '용의자가 달아났습니다. 경찰이 수색을 중단했습니다.'],
  ],
  heist: [
    ['Smash Bank was robbed tonight. Losses are in the thousands.', '스매시 뱅크에 강도가 들었습니다. 피해액은 수천 달러에 이릅니다.'],
  ],
  police: [
    ['Officers down: several police have been knocked out in clashes.', '경찰관 여러 명이 충돌 중 쓰러졌습니다.'],
  ],
  race: [
    ['Illegal street racing has the city on edge.', '불법 거리 레이스로 도시가 술렁입니다.'],
  ],
  blackout: [
    ['Storm knocks out power across the city - the lights are off.', '폭풍으로 도시 곳곳이 정전됐습니다.'],
  ],
  explosion: [
    ['A huge explosion shook the city centre - the cause is not yet known.', '도심에서 큰 폭발이 있었습니다. 원인은 아직 알려지지 않았습니다.'],
    ['Residents report a blast and thick smoke downtown.', '시민들이 폭발음과 짙은 연기를 신고하고 있습니다.'],
  ],
  fire: [
    ['Fire crews are battling a blaze in the street - keep clear.', '소방대가 길가의 화재를 진압하고 있습니다. 접근하지 마세요.'],
    ['Smoke over the city: a fire has broken out.', '도시 위로 연기가 피어오릅니다. 화재가 발생했습니다.'],
  ],
  rumor: [
    ['Late-night callers say a mysterious figure called G has been pulling strings in Sunset Bay.', '심야 방송 청취자들이 말하길, G라는 정체불명의 인물이 선셋 베이를 뒤에서 움직이고 있대요.'],
    ["Radio talk: Mayor Bigsby's police patrol times seem to leak. Who is selling them?", '라디오 소문: 빅스비 시장의 순찰 시간이 새고 있대요. 누가 팔고 있을까요?'],
    ['DJ Rico: Sunset Bay has a new hero making Old Town loud... and somebody with deep pockets is not amused.', 'DJ 리코: 선셋 베이에 올드타운을 시끄럽게 만드는 새 영웅이 나타났어요... 돈 많은 누군가는 심기가 불편하대요.'],
    ['Rumour on the airwaves: the Harbor Stash belongs to G. Festival night will be interesting.', '방송 소문: 항구 창고의 주인은 G래요. 축제의 밤이 흥미로워질 거예요.'],
  ],
  truck: [
    ['An armoured cash truck was hit in broad daylight. The robbers are on the run.', '현금 수송 장갑차가 대낮에 털렸습니다. 강도들은 도주 중입니다.'],
  ],
  crossfire: [
    ['Police and a gang are exchanging fire - avoid the area.', '경찰과 갱단이 총격전을 벌이고 있습니다. 해당 지역을 피하세요.'],
  ],
  riot: [
    ['Unrest in the streets: a crowd has gone out of control. Police are on their way.', '거리에 소요 사태: 군중이 통제를 벗어났습니다. 경찰이 출동했습니다.'],
  ],
  theft: [
    ['A bag snatcher is on the run - police ask for help.', '가방 날치기범이 도주 중입니다. 경찰이 도움을 요청했습니다.'],
  ],
  turf: [
    ['A gang lost a block of the city to an outsider overnight.', '갱단이 하룻밤 사이에 한 구역을 외부인에게 빼앗겼습니다.'],
    ['Gang territory has changed hands - police warn of retaliation.', '갱단 구역의 주인이 바뀌었습니다. 경찰은 보복을 경고했습니다.'],
  ],
  festival: [
    ['A street party and fireworks show are under way in the plaza.', '광장에서 거리 축제와 불꽃놀이가 한창입니다.'],
  ],
  recap: [
    ['Yesterday in town.', '어제 동네 소식입니다.'],
  ],
  bounty: [
    ['A bounty hunter is reported to be tracking a wanted driver.', '현상금 사냥꾼이 수배 중인 운전자를 추적 중이라고 합니다.'],
  ],
};

/** Breaking news: a banner (and a short jingle, and a voice if the browser has one) that reports what the player has been up to. */
export class News {
  private el: HTMLElement;
  private timer = 0;
  private cooldown = 0;
  /** Every headline shown so far (newest last); handy for tests and a later news screen. */
  readonly log: { kind: Kind; en: string }[] = [];
  voice = true;

  constructor(private game: Game) {
    this.el = document.getElementById('news')!;
    const bus = game.bus;
    bus.on('civKilled', (e) => { this.report(e.ko ? 'hurt' : 'murder'); });
    bus.on('wantedRaised', (e) => { if (e.stars >= 5) this.report('wanted5', true); else if (e.stars >= 3) this.report('wanted3'); });
    bus.on('wantedLost', () => this.report('escaped'));
    bus.on('copDown', (e) => { if (e.total % 6 === 0) this.report('police'); });
    bus.on('hunterSpawned', () => this.report('bounty'));
    bus.on('heist', () => this.report('heist', true));
    bus.on('blackout', () => this.report('blackout'));
    bus.on('fire', (e) => { if (Math.hypot(e.x - game.focusX, e.z - game.focusZ) < 200) this.report('fire'); });
    bus.on('theft', () => this.report('theft'));
    bus.on('riot', () => this.report('riot', true));
    bus.on('crossfire', () => this.report('crossfire', true));
    bus.on('truckRobbed', () => this.report('truck', true));
    bus.on('turfCaptured', () => this.report('turf', true));
    bus.on('explosion', (e) => { if (Math.hypot(e.x - game.focusX, e.z - game.focusZ) < 90) this.report('explosion'); });
  }

  update(dt: number): void { this.cooldown = Math.max(0, this.cooldown - dt); }

  report(kind: Kind, force = false, index?: number, text?: [string, string]): void {
    if (this.cooldown > 0 && !force) return;
    const list = HEADLINES[kind];
    const [en, ko] = text ?? list[index !== undefined ? Math.max(0, Math.min(list.length - 1, index)) : Math.floor(rand01() * list.length)];
    this.cooldown = 30;
    this.log.push({ kind, en });
    this.el.innerHTML = `<b>${kind === 'recap' ? bi('MORNING NEWS', '아침 뉴스') : kind === 'rumor' ? bi('ON THE RADIO', '라디오') : bi('BREAKING NEWS', '속보')}</b> ${bi(en, ko)}`;
    this.el.classList.add('show');
    window.clearTimeout(this.timer);
    this.timer = window.setTimeout(() => this.el.classList.remove('show'), 7000);
    this.game.audio.jingle();
    if (this.voice && this.game.audio.enabled && 'speechSynthesis' in window) {
      try {
        const u = new SpeechSynthesisUtterance(getLang() === 'ko' ? ko : en);
        u.lang = getLang() === 'ko' ? 'ko-KR' : 'en-US'; u.rate = 1.05; u.volume = 0.7;
        window.speechSynthesis.cancel(); window.speechSynthesis.speak(u);
      } catch { /* no voice available */ }
    }
  }
}
