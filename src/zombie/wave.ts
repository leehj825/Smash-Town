import { bi } from '../i18n';
import { rand01 } from '../rng';
import { keyHint, loadZ, type ZombieGame, type ZRules } from './core';
import type { ZType } from './horde';

/** Who comes in wave `n` (1 = the first). */
export function waveList(n: number): ZType[] {
  const out: ZType[] = [];
  const count = 5 + n * 3;
  for (let i = 0; i < count; i++) {
    const r = rand01();
    out.push(n >= 4 && r < 0.12 ? 'shield' : n >= 3 && r < 0.2 ? 'screamer' : n >= 2 && r < 0.45 ? 'runner' : 'walker');
  }
  for (let i = 0; i < Math.floor(n / 5); i++) out.push('tank');
  return out;
}

/** Wave defence: hold the plaza. Between waves there is a short break to buy supplies and build. */
export class WaveRules implements ZRules {
  readonly title: [string, string] = ['WAVE DEFENCE', '웨이브 디펜스'];
  readonly help: [string, string] = ['Hold the plaza. Buy supplies and build barricades between waves.', '광장을 지키세요. 쉬는 동안 보급과 방벽을 준비해요.'];
  readonly canBuild = true;
  readonly canShop = true;
  wave = 0;
  /** Seconds left of the break (0 while a wave is on). */
  rest = 0;
  queue: ZType[] = [];
  private spawnT = 0;
  private home = { x: 0, z: 0 };

  bonus = 0;

  constructor(private z: ZombieGame) {}

  start(): void {
    const Z = this.z, G = Z.game;
    const lot = G.world.lots.find((l) => l.district === 'plaza') ?? G.world.lots[0];
    this.home = { x: (lot.x0 + lot.x1) / 2, z: lot.z0 + 6 };
    Z.sky('sunset', 'clear');
    Z.setCash(150);
    Z.parts = 4;
    Z.place(this.home.x, this.home.z - 4);
    Z.beacon(this.home.x, this.home.z, 0x6ef2c2, 2.5);
    this.wave = 0; this.queue = []; this.rest = 8; this.bonus = 0;
  }

  update(dt: number): void {
    const Z = this.z, G = Z.game;
    if (this.rest > 0) {
      this.rest = Math.max(0, this.rest - dt);
      if (this.rest === 0) this.nextWave();
      return;
    }
    this.spawnT -= dt;
    if (this.queue.length && this.spawnT <= 0 && Z.horde.alive() < Z.horde.cap) {
      this.spawnT = 0.55;
      if (Z.spawnNear(this.queue[0], G.focusX, G.focusZ, 22, 46, true)) this.queue.shift();
    }
    for (const q of Z.horde.list()) q.alerted = 30;
    if (!this.queue.length && Z.horde.alive() === 0) this.cleared();
  }

  nextWave(): void {
    this.bonus = 0; // (the offer stands only during the break)
    this.wave++;
    this.queue = waveList(this.wave);
    this.rest = 0;
    const G = this.z.game;
    G.hud.toast(bi(`Wave ${this.wave}!`, `${this.wave}번째 웨이브!`), 2500);
    G.audio.scream();
  }

  private cleared(): void {
    const Z = this.z, G = Z.game, pay = 60 + this.wave * 25;
    Z.setCash(G.cash + pay);
    if (this.wave % 3 === 0) Z.vaccine++;
    Z.parts += 2;
    if (Z.act !== null && this.wave >= 5) {
      Z.end(true, bi('The plaza holds!', '광장을 지켰어요!'), bi(`Five waves turned back. Knocked out or cured: ${Z.knockouts}.`, `웨이브 5번을 모두 막았어요. 쓰러뜨리거나 치료한 수: ${Z.knockouts}.`));
      return;
    }
    this.rest = 16;
    this.bonus = pay;
    G.audio.jingle();
    G.hud.toast(bi(`Wave ${this.wave} cleared! +$${pay}`, `${this.wave}번째 웨이브를 막았어요! +$${pay}`), 3000);
    if (this.wave > (loadZ().bestWave ?? 0)) Z.save({ bestWave: this.wave });
  }

  /** The break between waves is the time to buy. */
  hint(): string | null {
    return this.rest > 0 ? bi(`Buy guns now:${keyHint('8')} \u{1F6D2} Supplies ($${this.z.game.cash})`, `지금 총 사기:${keyHint('8')} \u{1F6D2} 보급 (보유 $${this.z.game.cash})`) : null;
  }

  objective(): { text: string; x?: number; z?: number } {
    const Z = this.z, G = Z.game;
    const away = Math.hypot(G.focusX - this.home.x, G.focusZ - this.home.z) > 40;
    const at = away ? { x: this.home.x, z: this.home.z } : {};
    return this.rest > 0
      ? { text: bi(`Next wave in ${Math.ceil(this.rest)} s: get ready`, `${Math.ceil(this.rest)}초 뒤 다음 웨이브: 준비하세요`), ...at }
      : { text: bi(`Wave ${this.wave}: ${this.queue.length + Z.horde.alive()} left`, `${this.wave}번째 웨이브: ${this.queue.length + Z.horde.alive()}명 남음`), ...at };
  }

  stats(): string {
    return bi(`Wave ${this.wave} · best ${Math.max(this.wave - 1, loadZ().bestWave ?? 0)}`, `웨이브 ${this.wave} · 최고 ${Math.max(this.wave - 1, loadZ().bestWave ?? 0)}`);
  }
}
