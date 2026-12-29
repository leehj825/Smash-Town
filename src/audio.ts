import { rand01 } from './rng';
/** Procedural Web Audio: engine, tire screech, crash/smash thuds, siren, cash blip. Zero asset loading. */
export interface AudioState {
  inCar: boolean;
  speedRatio: number; // 0..1.5
  throttle: number;
  slip: number; // 0..1
  nitro: boolean;
  /** Distance to the nearest active siren (m), or null. */
  sirenDist: number | null;
  /** Which vehicle the player is in (its engine has its own voice). */
  kind?: string;
}

/** The voice of each engine: pitch (1 = the old single sound), brightness of the filter, loudness, the second oscillator's ratio and the waveform. */
export const ENGINES: Record<string, { pitch: number; bright: number; vol: number; ratio: number; wave: OscillatorType }> = {
  sports: { pitch: 1.2, bright: 1.25, vol: 1.0, ratio: 0.5, wave: 'sawtooth' },
  supercar: { pitch: 1.4, bright: 1.5, vol: 1.1, ratio: 0.5, wave: 'sawtooth' },
  muscle: { pitch: 0.78, bright: 0.9, vol: 1.2, ratio: 0.5, wave: 'square' },
  sedan: { pitch: 1, bright: 0.9, vol: 0.85, ratio: 0.5, wave: 'triangle' },
  taxi: { pitch: 1, bright: 0.85, vol: 0.9, ratio: 0.5, wave: 'triangle' },
  limo: { pitch: 0.9, bright: 0.7, vol: 0.8, ratio: 0.5, wave: 'triangle' },
  pickup: { pitch: 0.75, bright: 0.8, vol: 1.1, ratio: 0.5, wave: 'sawtooth' },
  monster: { pitch: 0.6, bright: 0.8, vol: 1.4, ratio: 0.5, wave: 'square' },
  bus: { pitch: 0.62, bright: 0.65, vol: 1.2, ratio: 0.5, wave: 'sawtooth' },
  ambulance: { pitch: 0.85, bright: 0.85, vol: 1.0, ratio: 0.5, wave: 'sawtooth' },
  firetruck: { pitch: 0.7, bright: 0.75, vol: 1.2, ratio: 0.5, wave: 'sawtooth' },
  police: { pitch: 1.05, bright: 1.1, vol: 1.0, ratio: 0.5, wave: 'sawtooth' },
  interceptor: { pitch: 1.3, bright: 1.35, vol: 1.05, ratio: 0.5, wave: 'sawtooth' },
  swat: { pitch: 0.7, bright: 0.8, vol: 1.2, ratio: 0.5, wave: 'sawtooth' },
  armored: { pitch: 0.65, bright: 0.7, vol: 1.3, ratio: 0.5, wave: 'square' },
  scooter: { pitch: 1.7, bright: 1.6, vol: 0.7, ratio: 0.75, wave: 'sawtooth' },
  motorbike: { pitch: 1.5, bright: 1.7, vol: 0.9, ratio: 0.75, wave: 'sawtooth' },
  bicycle: { pitch: 1, bright: 1, vol: 0, ratio: 0.5, wave: 'triangle' },
  van: { pitch: 0.82, bright: 0.8, vol: 1.0, ratio: 0.5, wave: 'sawtooth' },
  foodtruck: { pitch: 0.7, bright: 0.7, vol: 1.1, ratio: 0.5, wave: 'square' },
  tuktuk: { pitch: 1.6, bright: 1.3, vol: 0.8, ratio: 0.75, wave: 'square' },
  boat: { pitch: 0.55, bright: 0.7, vol: 1.1, ratio: 0.5, wave: 'sawtooth' },
  buggy: { pitch: 1.1, bright: 1.3, vol: 1.0, ratio: 0.5, wave: 'sawtooth' },
  plane: { pitch: 0.9, bright: 1.1, vol: 1.1, ratio: 0.5, wave: 'sawtooth' },
  heli: { pitch: 0.6, bright: 0.9, vol: 1.2, ratio: 0.5, wave: 'square' },
};

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private noiseBuf!: AudioBuffer;
  private o1!: OscillatorNode;
  private o2!: OscillatorNode;
  private engFilter!: BiquadFilterNode;
  private engGain!: GainNode;
  private scrGain!: GainNode;
  private scrFilter!: BiquadFilterNode;
  private sirenOsc!: OscillatorNode;
  private sirenGain!: GainNode;
  private rainGain!: GainNode;
  private cityGain!: GainNode;
  private waveGain!: GainNode;
  private ambArea = 'downtown';
  private streetLv = 0;
  private lifeT = 20;
  private streetT = 0;
  private streetStep = 0;
  private ambNight = 0;
  private ambInside = false;
  private birdT = 2;
  private hornT = 30;
  private t = 0;
  enabled = true;
  volume = 0.8;

  get context(): AudioContext | null { return this.ctx; }

  /** The app went to the background (or came back): stop all sound, including the radio and any spoken news, and resume it later. */
  setBackground(bg: boolean): void {
    if (bg) {
      try { window.speechSynthesis?.cancel(); } catch { /* no speech */ }
      void this.ctx?.suspend();
    } else {
      void this.ctx?.resume();
    }
  }
  get output(): GainNode | null { return this.ctx ? this.master : null; }

  /** Must be called from a user gesture (the PLAY button). */
  init(): void {
    if (this.ctx) {
      void this.ctx.resume();
      return;
    }
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    const ctx = (this.ctx = new AC());
    this.master = ctx.createGain();
    this.master.gain.value = this.enabled ? this.volume : 0;
    this.master.connect(ctx.destination);

    this.noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 1.5, ctx.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = rand01() * 2 - 1;

    // engine: dual osc -> lowpass
    this.o1 = ctx.createOscillator(); this.o1.type = 'sawtooth';
    this.o2 = ctx.createOscillator(); this.o2.type = 'triangle';
    this.engFilter = ctx.createBiquadFilter(); this.engFilter.type = 'lowpass'; this.engFilter.frequency.value = 400;
    this.engGain = ctx.createGain(); this.engGain.gain.value = 0;
    this.o1.connect(this.engFilter); this.o2.connect(this.engFilter);
    this.engFilter.connect(this.engGain); this.engGain.connect(this.master);
    this.o1.start(); this.o2.start();

    // tire screech: looping noise -> bandpass
    const scr = ctx.createBufferSource(); scr.buffer = this.noiseBuf; scr.loop = true;
    this.scrFilter = ctx.createBiquadFilter(); this.scrFilter.type = 'bandpass'; this.scrFilter.frequency.value = 1700; this.scrFilter.Q.value = 3;
    this.scrGain = ctx.createGain(); this.scrGain.gain.value = 0;
    scr.connect(this.scrFilter); this.scrFilter.connect(this.scrGain); this.scrGain.connect(this.master);
    scr.start();

    // rain: looping noise through a band-pass, level set by the weather
    const rain = ctx.createBufferSource(); rain.buffer = this.noiseBuf; rain.loop = true;
    const rf = ctx.createBiquadFilter(); rf.type = 'bandpass'; rf.frequency.value = 3600; rf.Q.value = 0.5;
    this.rainGain = ctx.createGain(); this.rainGain.gain.value = 0;
    rain.connect(rf); rf.connect(this.rainGain); this.rainGain.connect(this.master);

    // the city: a low rumble of distant traffic and crowds (looping noise through a low-pass), louder downtown
    const city = ctx.createBufferSource(); city.buffer = this.noiseBuf; city.loop = true;
    const cf = ctx.createBiquadFilter(); cf.type = 'lowpass'; cf.frequency.value = 260;
    this.cityGain = ctx.createGain(); this.cityGain.gain.value = 0;
    city.connect(cf); cf.connect(this.cityGain); this.cityGain.connect(this.master);
    city.start();
    rain.start();

    // the sea: noise through a low-pass, swelling and fading like waves (harbour and beach only)
    const wave = ctx.createBufferSource(); wave.buffer = this.noiseBuf; wave.loop = true;
    const wf = ctx.createBiquadFilter(); wf.type = 'lowpass'; wf.frequency.value = 520;
    this.waveGain = ctx.createGain(); this.waveGain.gain.value = 0;
    wave.connect(wf); wf.connect(this.waveGain); this.waveGain.connect(this.master);
    wave.start();

    // siren
    this.sirenOsc = ctx.createOscillator(); this.sirenOsc.type = 'square';
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1800;
    this.sirenGain = ctx.createGain(); this.sirenGain.gain.value = 0;
    this.sirenOsc.connect(lp); lp.connect(this.sirenGain); this.sirenGain.connect(this.master);
    this.sirenOsc.start();
  }

  /** Browsers may leave the context suspended until a trusted gesture; call this on any input to resume it. */
  ensureRunning(): void {
    if (this.ctx && this.ctx.state === 'suspended') void this.ctx.resume();
  }

  setEnabled(on: boolean): void {
    this.enabled = on;
    if (this.ctx) this.master.gain.setTargetAtTime(on ? this.volume : 0, this.ctx.currentTime, 0.05);
  }

  update(dt: number, s: AudioState): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.t += dt;
    const rpm = s.inCar ? 0.12 + Math.min(1.4, s.speedRatio) * 0.9 + s.throttle * 0.06 + (s.nitro ? 0.15 : 0) : 0;
    const e = ENGINES[s.kind ?? ''] ?? { pitch: 1, bright: 1, vol: 1, ratio: 0.5, wave: 'sawtooth' as OscillatorType };
    if (this.o1.type !== e.wave) this.o1.type = e.wave;
    const base = (52 + rpm * 120) * e.pitch;
    this.o1.frequency.setTargetAtTime(base, now, 0.05);
    this.o2.frequency.setTargetAtTime(base * e.ratio, now, 0.05);
    this.engFilter.frequency.setTargetAtTime((260 + rpm * 900) * e.bright, now, 0.08);
    this.engGain.gain.setTargetAtTime(s.inCar ? (0.09 + Math.max(0, s.throttle) * 0.05) * e.vol : 0, now, 0.1);

    this.scrGain.gain.setTargetAtTime(s.inCar ? Math.min(0.2, s.slip * 0.22) : 0, now, 0.05);
    this.scrFilter.frequency.setTargetAtTime(1400 + s.slip * 900, now, 0.1);

    this.ambience(dt, now);
    if (s.sirenDist !== null) {
      const wail = 0.5 + 0.5 * Math.sin(this.t * 3.2);
      this.sirenOsc.frequency.setTargetAtTime(650 + wail * 520, now, 0.02);
      this.sirenGain.gain.setTargetAtTime(Math.max(0, 1 - s.sirenDist / 160) * 0.07, now, 0.1);
    } else {
      this.sirenGain.gain.setTargetAtTime(0, now, 0.1);
    }
  }

  private burst(dur: number, freq: number, gain: number): void {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const src = ctx.createBufferSource(); src.buffer = this.noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    src.connect(f); f.connect(g); g.connect(this.master);
    src.start(ctx.currentTime, rand01());
    src.stop(ctx.currentTime + dur + 0.05);
  }

  private thud(freq: number, dur: number, gain: number): void {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const o = ctx.createOscillator(); o.type = 'sine';
    const pitch = 1 + (rand01() - 0.5) * 0.2; // +/-10% variety
    o.frequency.setValueAtTime(freq * pitch, ctx.currentTime);
    o.frequency.exponentialRampToValueAtTime(freq * 0.35 * pitch, ctx.currentTime + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    o.connect(g); g.connect(this.master);
    o.start(); o.stop(ctx.currentTime + dur + 0.05);
  }

  crash(strength: number): void {
    const k = Math.min(1, strength / 20);
    this.burst(0.25 + k * 0.3, 2400, 0.25 + k * 0.4);
    this.thud(150, 0.3, 0.4 + k * 0.4);
  }
  /** A prop breaking: `pitch` climbs with the combo, and the big props (benches, news stands, lamps) get a deeper thump under it. */
  smash(pitch = 1, heavy = false): void {
    this.burst(0.22, 3200 * pitch, 0.3);
    this.thud(210 * pitch, 0.18, 0.35);
    if (heavy) this.thud(110 * pitch, 0.26, 0.5);
  }
  thump(): void {
    this.thud(120, 0.25, 0.5);
  }
  /** Gunshots: a noise crack plus a body thump, tuned per gun. */
  gun(kind: 'pistol' | 'smg' | 'shotgun' | 'rocket' | 'paint'): void {
    // each shot is a sharp crack, a rounder bang and a body thump (and for the big guns a long tail)
    if (kind === 'pistol') { this.burst(0.05, 4200, 0.35); this.burst(0.16, 1300, 0.4); this.thud(200, 0.11, 0.55); }
    else if (kind === 'smg') { this.burst(0.04, 4600, 0.26); this.burst(0.09, 1600, 0.22); this.thud(240, 0.07, 0.4); }
    else if (kind === 'shotgun') { this.burst(0.08, 3400, 0.5); this.burst(0.4, 800, 0.6); this.thud(95, 0.26, 0.8); }
    else if (kind === 'rocket') { this.burst(0.3, 700, 0.55); this.burst(0.7, 320, 0.5); this.thud(65, 0.5, 0.7); }
    else { this.burst(0.04, 4800, 0.18); this.thud(420, 0.04, 0.2); }
  }
  /** A spent case hitting the ground. */
  tink(): void { this.burst(0.03, 6800, 0.1); }
  click(): void { this.burst(0.03, 5200, 0.25); }
  reload(): void { this.burst(0.05, 4000, 0.25); window.setTimeout(() => this.burst(0.05, 3000, 0.3), 280); }
  /** Which part of town you are in, how dark it is, and whether you are indoors: the ambience follows (waves, birds, crickets, a ship's horn). */
  setAmbience(area: string, night: number, inside: boolean): void {
    this.ambArea = area; this.ambNight = night; this.ambInside = inside;
  }

  /** How close you are to an open shop on the shopping street, 0..1: a soft tune drifts out of its door. */
  setStreet(level: number): void { this.streetLv = level; }
  private pluck(freq: number, gain: number): void {
    if (!this.ctx) return;
    const ctx = this.ctx, o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(gain, ctx.currentTime + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.5);
    o.connect(g); g.connect(this.master);
    o.start(); o.stop(ctx.currentTime + 0.55);
  }

  /** A dog barking somewhere (two short falling growls). */
  private bark(): void {
    if (!this.ctx) return;
    const ctx = this.ctx;
    for (let k = 0; k < 2; k++) {
      const t0 = ctx.currentTime + k * 0.22;
      const o = ctx.createOscillator(); o.type = 'sawtooth';
      o.frequency.setValueAtTime(420 - k * 40, t0); o.frequency.exponentialRampToValueAtTime(170, t0 + 0.14);
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.05, t0 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.16);
      o.connect(lp); lp.connect(g); g.connect(this.master);
      o.start(t0); o.stop(t0 + 0.2);
    }
  }
  /** A two-note stop chime, like a bus announcement. */
  private chime(): void { this.pluck(660, 0.03); window.setTimeout(() => this.pluck(520, 0.03), 380); }

  private chirp(base: number, dur: number, gain: number): void {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const o = ctx.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(base, ctx.currentTime);
    o.frequency.exponentialRampToValueAtTime(base * 1.4, ctx.currentTime + dur * 0.5);
    o.frequency.exponentialRampToValueAtTime(base * 0.9, ctx.currentTime + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(gain, ctx.currentTime + dur * 0.2);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
    o.connect(g); g.connect(this.master);
    o.start(); o.stop(ctx.currentTime + dur + 0.05);
  }

  /** The room the player stands in ('' outside): every kind of shop has a sound of its own. */
  setRoom(id: string): void { this.roomId = id; this.roomT = 1.5; }
  private roomId = ''; private roomT = 0;
  /** Called every frame while the player is inside a shop (the town's audio update does not run indoors). */
  tickRoom(dt: number): void { if (this.ctx) this.roomSound(dt); }
  private roomSound(dt: number): void {
    const id = this.roomId; if (!id) return;
    this.roomT -= dt; if (this.roomT > 0) return;
    this.roomT = 2.2 + rand01() * 3.6;
    const P = [0, 2, 4, 7, 9], pent = (oct: number): number => 330 * oct * Math.pow(2, P[Math.floor(rand01() * P.length)] / 12);
    if (['cafe', 'diner', 'bakery', 'tea', 'noodles', 'pizza', 'aircafe', 'donut', 'oasis'].includes(id)) { this.pluck(2600 + rand01() * 600, 0.02); this.burst(0.35, 900, 0.03); }           // a cup on a saucer, a hiss
    else if (id === 'gym') { this.burst(0.09, 1800, 0.22); this.pluck(180, 0.05); }                                                                                                       // a plate clanks
    else if (id === 'cinema') this.burst(0.9, 260, 0.12);                                                                                                                              // a low rumble from the film
    else if (id === 'karaoke') { this.pluck(pent(1), 0.05); window.setTimeout(() => this.pluck(pent(1), 0.05), 260); window.setTimeout(() => this.pluck(pent(1.5), 0.05), 520); }       // a wobbly tune
    else if (id === 'arcade' || id === 'casino') { for (let k = 0; k < 3; k++) window.setTimeout(() => this.pluck(pent(2 + k * 0.5), 0.03), k * 90); }                                // machine bleeps
    else if (id === 'police' || id === 'firehouse') { this.burst(0.12, 2300, 0.07); window.setTimeout(() => this.burst(0.18, 1800, 0.06), 190); }                                       // radio chatter
    else if (id === 'hospital') this.pluck(880, 0.03);                                                                                                                                // a monitor beep
    else if (id === 'garage' || id === 'warehouse' || id === 'hardware' || id === 'feed') { this.burst(0.06, 1400, 0.16); window.setTimeout(() => this.burst(0.3, 3000, 0.04), 160); } // a clank and a hiss
    else if (id === 'barber') { this.burst(0.03, 7000, 0.08); window.setTimeout(() => this.burst(0.03, 7000, 0.08), 120); }                                                           // snip snip
    else if (id === 'bank' || id === 'cityhall') this.burst(0.05, 1100, 0.08);                                                                                                         // a footstep echo
    else if (id === 'books' || id === 'post') this.burst(0.08, 5200, 0.04);                                                                                                            // a page turns
    else this.burst(0.05, 1000, 0.05);
  }

  private ambience(dt: number, now: number): void {
    const a = this.ambArea, out = !this.ambInside;
    if (!out) this.roomSound(dt);
    if (out && this.ambNight < 0.4) {                    // everyday sounds of a town in daylight: a dog in the parks and suburbs, a stop chime downtown
      this.lifeT -= dt;
      if (this.lifeT <= 0) {
        this.lifeT = 22 + rand01() * 30;
        if (a === 'park' || a === 'suburb') this.bark();
        else if (a === 'downtown' || a === 'plaza') this.chime();
      }
    }
    if (out && this.streetLv > 0.03) {
      this.streetT -= dt;
      if (this.streetT <= 0) {
        this.streetT = 0.42;
        const TUNE = [0, 2, 4, 7, 4, 2, 4, 9, 7, 4, 2, 0, 2, 4, 2, -3];        // a pentatonic shop-door tune
        const n = TUNE[this.streetStep++ % TUNE.length];
        this.pluck(330 * Math.pow(2, n / 12), 0.035 * this.streetLv);
      }
    }
    const sea = out ? (a === 'beach' ? 0.14 : a === 'harbor' ? 0.1 : 0) : 0;
    this.waveGain.gain.setTargetAtTime(sea * (0.65 + 0.35 * Math.sin(this.t * 0.6)), now, 0.4);
    const green = out && (a === 'park' || a === 'suburb' || a === 'beach');
    if (green && this.ambNight < 0.4) {
      this.birdT -= dt;
      if (this.birdT <= 0) { this.birdT = 1.2 + rand01() * 4; const f = 2300 + rand01() * 1400; this.chirp(f, 0.14, 0.04); if (rand01() < 0.5) window.setTimeout(() => this.chirp(f * 1.1, 0.1, 0.035), 170); }
    } else if (green && this.ambNight > 0.5) {
      this.birdT -= dt;
      if (this.birdT <= 0) { this.birdT = 0.22; this.chirp(4300, 0.05, 0.018); }   // crickets
    }
    if (out && a === 'harbor') {
      this.hornT -= dt;
      if (this.hornT <= 0) {
        this.hornT = 30 + rand01() * 40;
        const ctx = this.ctx!;
        const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 110;
        const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, ctx.currentTime); g.gain.exponentialRampToValueAtTime(0.06, ctx.currentTime + 0.25); g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 1.5);
        o.connect(lp); lp.connect(g); g.connect(this.master);
        o.start(); o.stop(ctx.currentTime + 1.6);
      }
    }
  }

  /** Background city hum 0..1 (traffic and crowds near you). */
  setCity(level: number): void {
    if (this.ctx) this.cityGain.gain.setTargetAtTime(level * 0.09, this.ctx.currentTime, 0.8);
  }
  /** A car horn heard from `dist` metres away (two close tones, a short double honk). */
  horn(dist: number, pitch = 1): void {
    if (!this.ctx || dist > 70) return;
    const ctx = this.ctx;
    const vol = 0.13 * Math.max(0.05, 1 - dist / 70);
    for (const [f, d] of [[0, 0], [0, 0.32]] as const) {
      for (const base of [392, 494]) {
        const o = ctx.createOscillator(); o.type = 'square'; o.frequency.value = base * pitch;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, ctx.currentTime + d);
        g.gain.exponentialRampToValueAtTime(vol, ctx.currentTime + d + 0.02);
        g.gain.setValueAtTime(vol, ctx.currentTime + d + 0.18);
        g.gain.exponentialRampToValueAtTime(0.0005, ctx.currentTime + d + 0.26);
        const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1800;
        o.connect(lp); lp.connect(g); g.connect(this.master);
        o.start(ctx.currentTime + d); o.stop(ctx.currentTime + d + 0.3);
      }
      void f;
    }
  }
  /** Rain loudness 0..1. */
  setRain(level: number): void {
    if (this.ctx) this.rainGain.gain.setTargetAtTime(level * 0.1, this.ctx.currentTime, 0.4);
  }
  thunder(): void {
    this.burst(1.4, 260, 0.55);
    this.thud(55, 1.0, 0.7);
  }
  explosion(): void {
    this.burst(0.9, 900, 0.7);
    this.thud(90, 0.7, 0.7);
  }
  /** Soft low-passed footstep tap. */
  step(): void {
    this.burst(0.07, 500 + rand01() * 200, 0.07);
  }
  /** A roll-down shop shutter: rattling metal for about a second and a half. */
  shutter(): void {
    if (!this.ctx) return;
    const ctx = this.ctx, now = ctx.currentTime;
    const src = ctx.createBufferSource(); src.buffer = this.noiseBuf; src.loop = true;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 5; f.frequency.value = 1400;
    const lfo = ctx.createOscillator(); lfo.frequency.value = 26;                 // the slats clatter
    const lg = ctx.createGain(); lg.gain.value = 0.07;
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, now); g.gain.linearRampToValueAtTime(0.1, now + 0.15); g.gain.setValueAtTime(0.1, now + 1.2); g.gain.linearRampToValueAtTime(0.0001, now + 1.5);
    lfo.connect(lg); lg.connect(g.gain);
    src.connect(f); f.connect(g); g.connect(this.master);
    src.start(now); lfo.start(now); src.stop(now + 1.6); lfo.stop(now + 1.6);
    this.burst(0.08, 300, 0.2);
  }
  /** Fast-sweeping bandpass whoosh for punches, kicks and swings. */
  whoosh(heavy: boolean): void {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const src = ctx.createBufferSource(); src.buffer = this.noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 2.2;
    const d = heavy ? 0.22 : 0.14;
    f.frequency.setValueAtTime(heavy ? 500 : 900, ctx.currentTime);
    f.frequency.exponentialRampToValueAtTime(heavy ? 2600 : 3200, ctx.currentTime + d);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(heavy ? 0.28 : 0.18, ctx.currentTime + d * 0.4);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + d);
    src.connect(f); f.connect(g); g.connect(this.master);
    src.start(ctx.currentTime, rand01()); src.stop(ctx.currentTime + d + 0.05);
  }
  /** Pitch-dropping thud + short noise snap; the bat gets a higher, crisper crack. */
  impact(kind: 'punch' | 'kick' | 'bat'): void {
    const bat = kind === 'bat';
    this.thud(bat ? 180 : kind === 'kick' ? 95 : 130, bat ? 0.14 : 0.2, bat ? 0.4 : 0.55);
    this.burst(bat ? 0.09 : 0.07, bat ? 5200 : 2600, bat ? 0.4 : 0.3);
  }
  /** A short, rising scream-like warble. */
  /** A low moan from somewhere near (`level` 0..1). */
  groan(level: number): void {
    if (!this.ctx) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const o = ctx.createOscillator(); o.type = 'sawtooth';
    const base = 70 + Math.random() * 40;
    o.frequency.setValueAtTime(base, t);
    o.frequency.linearRampToValueAtTime(base * 1.35, t + 0.3);
    o.frequency.linearRampToValueAtTime(base * 0.8, t + 0.9);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.02 + 0.08 * Math.max(0, level), t + 0.15);
    g.gain.exponentialRampToValueAtTime(0.001, t + 1);
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 500;
    o.connect(f); f.connect(g); g.connect(this.master);
    o.start(t); o.stop(t + 1.05);
  }

  scream(): void {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const o = ctx.createOscillator(); o.type = 'sawtooth';
    const g = ctx.createGain();
    o.frequency.setValueAtTime(520, ctx.currentTime);
    o.frequency.linearRampToValueAtTime(900, ctx.currentTime + 0.25);
    o.frequency.linearRampToValueAtTime(700, ctx.currentTime + 0.5);
    g.gain.setValueAtTime(0.0001, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.07, ctx.currentTime + 0.05);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.55);
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1400;
    o.connect(f); f.connect(g); g.connect(this.master);
    o.start(); o.stop(ctx.currentTime + 0.6);
  }
  /** A short news-flash jingle. */
  jingle(): void {
    if (!this.ctx) return;
    const ctx = this.ctx;
    [[523, 0], [659, 0.12], [784, 0.24], [1046, 0.36]].forEach(([f, d]) => {
      const o = ctx.createOscillator(); o.type = 'square'; o.frequency.value = f;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, ctx.currentTime + d);
      g.gain.exponentialRampToValueAtTime(0.08, ctx.currentTime + d + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + d + 0.14);
      o.connect(g); g.connect(this.master);
      o.start(ctx.currentTime + d); o.stop(ctx.currentTime + d + 0.16);
    });
  }
  cash(): void {
    if (!this.ctx) return;
    const ctx = this.ctx;
    for (const [f, d] of [[880, 0], [1320, 0.07]] as const) {
      const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = f;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, ctx.currentTime + d);
      g.gain.exponentialRampToValueAtTime(0.14, ctx.currentTime + d + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + d + 0.18);
      o.connect(g); g.connect(this.master);
      o.start(ctx.currentTime + d); o.stop(ctx.currentTime + d + 0.2);
    }
  }
}
