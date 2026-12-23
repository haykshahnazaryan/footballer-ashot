import { Injectable, computed, inject } from '@angular/core';
import { GameStateService } from './game-state.service';

const TICK = 10;

/** Counts seconds in a visible game and checks the parent's optional daily limit. */
@Injectable({ providedIn: 'root' })
export class PlayTimeService {
  private readonly state = inject(GameStateService);
  private timer: ReturnType<typeof setInterval> | undefined;

  readonly limitReached = computed(() => {
    const { today, settings } = this.state.data();
    return settings.playLimit > 0 && today.date === localDate() && today.seconds >= settings.playLimit * 60;
  });

  start(): void {
    this.stop();
    this.timer = setInterval(() => {
      if (!document.hidden) this.state.addPlayTime(TICK, localDate());
    }, TICK * 1000);
  }

  stop(): void {
    clearInterval(this.timer);
    this.timer = undefined;
  }
}

export function localDate(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
