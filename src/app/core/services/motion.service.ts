import { Injectable, computed, inject, signal } from '@angular/core';
import { GameStateService } from './game-state.service';

@Injectable({ providedIn: 'root' })
export class MotionService {
  private readonly state = inject(GameStateService);
  private readonly system = signal(false);

  readonly reduced = computed(() => {
    const m = this.state.settings().motion;
    return m === 'reduced' || (m === 'auto' && this.system());
  });

  constructor() {
    const q = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
    if (q) {
      this.system.set(q.matches);
      q.addEventListener('change', (e) => this.system.set(e.matches));
    }
  }
}
