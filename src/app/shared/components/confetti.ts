import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MotionService } from '../../core/services/motion.service';

const COLORS = ['#e23b3b', '#2f62d9', '#f59a1b', '#ffd22e', '#ffffff'];

@Component({
  selector: 'app-confetti',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'aria-hidden': 'true' },
  template: `
    @if (!motion.reduced()) {
      @for (p of pieces; track $index) {
        <i [style.left.%]="p.x" [style.background]="p.c" [style.animation-delay.s]="p.d" [style.animation-duration.s]="p.t"></i>
      }
    }
  `,
  styles: `
    :host { position: fixed; inset: 0; pointer-events: none; overflow: hidden; z-index: 60; }
    i { position: absolute; top: -20px; width: 10px; height: 15px; animation: fall linear infinite; }
    @keyframes fall { to { transform: translateY(110vh) rotate(900deg); } }
  `,
})
export class Confetti {
  protected readonly motion = inject(MotionService);
  protected readonly pieces = Array.from({ length: 46 }, (_, i) => ({ x: (i * 37) % 100, c: COLORS[i % COLORS.length], d: -((i * 0.31) % 3), t: 2.4 + ((i * 0.17) % 1.6) }));
}
