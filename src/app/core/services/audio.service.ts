import { Injectable, effect, inject } from '@angular/core';
import { GameStateService } from './game-state.service';

export type Sfx = 'kick' | 'pass' | 'goal' | 'whistle' | 'coin' | 'correct' | 'wrong' | 'click' | 'achievement' | 'bounce' | 'save' | 'jump' | 'tone1' | 'tone2' | 'tone3' | 'tone4' | 'tone5' | 'tone6';
export type Track = 'menu' | 'stadium';

const NOTE = (n: number) => 440 * 2 ** ((n - 69) / 12);

/** Two original loops, written as [bass root, melody notes] per bar of eight steps. 0 is a rest. */
const TRACKS: Record<Track, { bpm: number; bars: [number, number[]][] }> = {
  menu: {
    bpm: 112,
    bars: [
      [45, [69, 0, 72, 74, 76, 0, 74, 72]], [41, [69, 0, 72, 0, 77, 76, 74, 0]],
      [48, [67, 0, 72, 74, 76, 0, 79, 76]], [43, [74, 0, 71, 0, 74, 72, 71, 0]],
      [45, [76, 0, 76, 77, 79, 0, 77, 76]], [41, [77, 0, 76, 74, 72, 0, 69, 0]],
      [43, [71, 0, 74, 76, 74, 0, 71, 67]], [45, [69, 0, 0, 72, 69, 0, 0, 0]],
    ],
  },
  stadium: {
    bpm: 126,
    bars: [
      [38, [62, 0, 65, 0, 69, 0, 65, 69]], [46, [70, 0, 69, 65, 62, 0, 0, 0]],
      [41, [65, 0, 69, 0, 72, 0, 69, 72]], [48, [74, 0, 72, 67, 64, 0, 0, 0]],
      [38, [74, 0, 72, 69, 65, 0, 69, 0]], [43, [70, 0, 67, 0, 62, 0, 67, 0]],
      [45, [69, 0, 73, 0, 76, 0, 73, 69]], [38, [74, 0, 0, 69, 62, 0, 0, 0]],
    ],
  },
};

/** All sound is synthesised here, so nothing is downloaded and nothing needs a licence. */
@Injectable({ providedIn: 'root' })
export class AudioService {
  private readonly state = inject(GameStateService);
  private ctx: AudioContext | null = null;
  private musicBus!: GainNode;
  private sfxBus!: GainNode;
  private noise!: AudioBuffer;
  private crowd: { gain: GainNode; stop: () => void } | null = null;
  private track: Track | null = null;
  private step = 0;
  private nextTime = 0;
  private timer: ReturnType<typeof setInterval> | undefined;

  constructor() {
    effect(() => {
      const { music, sfx } = this.state.settings();
      if (this.ctx) {
        this.musicBus.gain.setTargetAtTime(music * 0.35, this.ctx.currentTime, 0.05);
        this.sfxBus.gain.setTargetAtTime(sfx, this.ctx.currentTime, 0.05);
      }
    });
    if (typeof document !== 'undefined') {
      // Browsers only allow sound after a touch or a key.
      const unlock = () => this.unlock();
      document.addEventListener('pointerdown', unlock, { passive: true });
      document.addEventListener('keydown', unlock);
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) void this.ctx?.suspend();
        else void this.ctx?.resume();
      });
    }
  }

  playMusic(track: Track | null): void {
    if (this.track === track) return;
    this.track = track;
    this.step = 0;
    if (this.ctx) this.startSequencer();
  }

  setCrowd(on: boolean): void {
    if (!this.ctx) {
      this.pendingCrowd = on;
      return;
    }
    if (!on) {
      this.crowd?.stop();
      this.crowd = null;
    } else if (!this.crowd) {
      const c = this.ctx;
      const src = c.createBufferSource();
      src.buffer = this.noise;
      src.loop = true;
      const band = c.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.value = 620;
      band.Q.value = 0.6;
      const gain = c.createGain();
      gain.gain.value = 0.035;
      src.connect(band).connect(gain).connect(this.sfxBus);
      src.start();
      this.crowd = { gain, stop: () => src.stop() };
    }
  }
  private pendingCrowd = false;

  /** The crowd roars and settles again. */
  cheer(): void {
    if (!this.ctx || !this.crowd) return;
    const g = this.crowd.gain.gain;
    const t = this.ctx.currentTime;
    g.cancelScheduledValues(t);
    g.setTargetAtTime(0.24, t, 0.12);
    g.setTargetAtTime(0.035, t + 1.6, 0.8);
  }

  play(s: Sfx): void {
    if (!this.ctx) return;
    switch (s) {
      case 'kick': this.thump(150, 45, 0.16, 0.9); this.hiss(1800, 0.05, 0.35); break;
      case 'pass': this.thump(190, 70, 0.1, 0.5); break;
      case 'bounce': this.thump(120, 60, 0.08, 0.35); break;
      case 'save': this.thump(110, 50, 0.14, 0.7); this.hiss(900, 0.12, 0.3); break;
      case 'jump': this.tone(300, 0.14, 'triangle', 0.25, 0, 620); break;
      case 'whistle': [0, 0.16].forEach((d) => { this.tone(2350, 0.13, 'square', 0.06, d, 2300); this.tone(2480, 0.13, 'sine', 0.12, d); }); break;
      case 'coin': this.tone(988, 0.07, 'square', 0.08); this.tone(1319, 0.18, 'square', 0.08, 0.07); break;
      case 'correct': [72, 76, 79].forEach((n, i) => this.tone(NOTE(n), 0.16, 'triangle', 0.25, i * 0.08)); break;
      case 'wrong': this.tone(330, 0.16, 'triangle', 0.16); this.tone(262, 0.22, 'triangle', 0.16, 0.14); break;
      case 'click': this.tone(660, 0.05, 'triangle', 0.14); break;
      case 'goal': [67, 72, 76, 79, 84].forEach((n, i) => this.tone(NOTE(n), 0.24, 'sawtooth', 0.09, i * 0.09)); this.cheer(); break;
      case 'achievement': [72, 76, 79, 84, 79, 84].forEach((n, i) => this.tone(NOTE(n), 0.2, 'triangle', 0.22, i * 0.1)); break;
      default: this.tone(NOTE(60 + [0, 4, 7, 11, 14, 17][Number(s.slice(4)) - 1]), 0.32, 'triangle', 0.3);
    }
  }

  private unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended' && !document.hidden) void this.ctx.resume();
      return;
    }
    if (typeof AudioContext === 'undefined') return;
    const c = (this.ctx = new AudioContext());
    const { music, sfx } = this.state.settings();
    this.musicBus = c.createGain();
    this.musicBus.gain.value = music * 0.35;
    this.sfxBus = c.createGain();
    this.sfxBus.gain.value = sfx;
    const out = c.createDynamicsCompressor();
    this.musicBus.connect(out);
    this.sfxBus.connect(out);
    out.connect(c.destination);
    this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.startSequencer();
    if (this.pendingCrowd) this.setCrowd(true);
  }

  private startSequencer(): void {
    clearInterval(this.timer);
    if (!this.track || !this.ctx) return;
    this.nextTime = this.ctx.currentTime + 0.08;
    this.timer = setInterval(() => this.schedule(), 60);
  }

  private schedule(): void {
    if (!this.ctx || !this.track || this.ctx.state !== 'running') return;
    const { bpm, bars } = TRACKS[this.track];
    const dur = 60 / bpm / 2;
    if (this.nextTime < this.ctx.currentTime) this.nextTime = this.ctx.currentTime + 0.05;
    while (this.nextTime < this.ctx.currentTime + 0.2) {
      const [root, melody] = bars[Math.floor(this.step / 8) % bars.length];
      const i = this.step % 8;
      const at = this.nextTime - this.ctx.currentTime;
      if (melody[i]) this.tone(NOTE(melody[i]), dur * 1.5, 'triangle', 0.3, at, undefined, this.musicBus);
      if (i % 2 === 0) this.tone(NOTE(root), dur * 1.2, 'sine', 0.5, at, undefined, this.musicBus);
      if (i % 4 === 2) this.tone(NOTE(root + 24), dur * 0.7, 'square', 0.05, at, undefined, this.musicBus);
      this.hiss(6500, 0.03, i % 2 ? 0.05 : 0.11, at, this.musicBus);
      this.nextTime += dur;
      this.step++;
    }
  }

  private tone(freq: number, dur: number, type: OscillatorType, vol: number, delay = 0, slide?: number, bus = this.sfxBus): void {
    const c = this.ctx!;
    const t = c.currentTime + Math.max(0, delay);
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(bus);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  private thump(from: number, to: number, dur: number, vol: number): void {
    this.tone(from, dur, 'sine', vol, 0, to);
  }

  private hiss(freq: number, dur: number, vol: number, delay = 0, bus = this.sfxBus): void {
    const c = this.ctx!;
    const t = c.currentTime + Math.max(0, delay);
    const src = c.createBufferSource();
    src.buffer = this.noise;
    const f = c.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.value = freq;
    const g = c.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(bus);
    src.start(t, Math.random());
    src.stop(t + dur + 0.02);
  }
}
