import { Injectable, inject, signal } from '@angular/core';
import { GameStateService } from './game-state.service';

/** Armenian narration when the device has an Armenian voice; otherwise the text on screen is the fallback. */
@Injectable({ providedIn: 'root' })
export class VoiceService {
  private readonly state = inject(GameStateService);
  private readonly synth = typeof speechSynthesis === 'undefined' ? null : speechSynthesis;
  private voice: SpeechSynthesisVoice | null = null;

  readonly available = signal(false);

  constructor() {
    const find = () => {
      this.voice = this.synth?.getVoices().find((v) => /^hy\b/i.test(v.lang)) ?? null;
      this.available.set(!!this.voice);
    };
    find();
    this.synth?.addEventListener?.('voiceschanged', find);
  }

  say(text: string): void {
    if (!this.synth || !this.voice || !this.state.settings().voice) return;
    this.synth.cancel();
    const u = new SpeechSynthesisUtterance(text.replace(/[«»]/g, ''));
    u.voice = this.voice;
    u.lang = this.voice.lang;
    u.rate = 0.9;
    this.synth.speak(u);
  }

  stop(): void {
    this.synth?.cancel();
  }
}
