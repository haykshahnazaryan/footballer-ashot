import { ChangeDetectionStrategy, Component, ElementRef, afterNextRender, computed, inject, signal, viewChild } from '@angular/core';
import { paintCrowd, paintSkyline } from '../../../game/art/scenery';
import { STADIUMS } from '../../../game/config/stadiums';
import { WORLDS } from '../../core/constants/worlds';
import { GameStateService } from '../../core/services/game-state.service';
import { MotionService } from '../../core/services/motion.service';

/** The living stadium behind every menu, painted with the same art as the game. */
@Component({
  selector: 'app-backdrop',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'aria-hidden': 'true', '[class.calm]': 'motion.reduced()' },
  template: `
    <canvas #sky class="sky"></canvas>
    <div class="stand">
      <div class="crowd a" [style.background-image]="crowdA()"></div>
      <div class="crowd b" [style.background-image]="crowdB()"></div>
      <div class="crowd a low" [style.background-image]="crowdB()"></div>
      <div class="crowd b low" [style.background-image]="crowdA()"></div>
    </div>
    <div class="boards"></div>
    <div class="grass"></div>
    <div class="light l"></div>
    <div class="light r"></div>
  `,
  styles: `
    :host { position: fixed; inset: 0; overflow: hidden; background: #49b3ff; z-index: 0; --h: 46%; }
    .sky { position: absolute; inset: 0 0 auto; width: 100%; height: calc(var(--h) - 15vh); object-fit: cover; object-position: bottom; }
    .stand { position: absolute; left: 0; right: 0; top: calc(var(--h) - 17vh); height: 18vh; background: #2c3f7c; border-top: 6px solid #6fa3e6; overflow: hidden; }
    .crowd { position: absolute; inset: 8px -20px auto; height: 11vh; background-repeat: repeat-x; background-size: auto 100%; animation: bob .8s ease-in-out infinite alternate; }
    .b { background-position-x: 40px; animation-duration: 1.05s; animation-delay: -.4s; }
    .low { top: 8vh; }
    .boards { position: absolute; left: 0; right: 0; top: var(--h); height: 3.6vh; background: linear-gradient(90deg, #d42a2f 0 33.4%, #1f3f9e 0 66.7%, #f59a1b 0) 0 / 60vw 100%; border-bottom: 3px solid rgb(0 0 0 / .25); }
    .grass { position: absolute; inset: calc(var(--h) + 3.6vh) 0 0; background: repeating-linear-gradient(100deg, #4fbf4d 0 9vw, #45b045 9vw 18vw); box-shadow: inset 0 40px 60px -30px rgb(0 40 0 / .4); }
    .light { position: absolute; top: -12vh; width: 46vw; height: 90vh; background: radial-gradient(closest-side, rgb(255 253 225 / .5), transparent); mix-blend-mode: soft-light; animation: glow 4s ease-in-out infinite alternate; }
    .l { left: -14vw; } .r { right: -14vw; animation-delay: -2s; }
    .calm .crowd, .calm .light { animation: none; }
    @keyframes bob { to { transform: translateY(-6px); } }
    @keyframes glow { to { opacity: .55; } }
  `,
})
export class Backdrop {
  protected readonly motion = inject(MotionService);
  private readonly state = inject(GameStateService);
  private readonly sky = viewChild.required<ElementRef<HTMLCanvasElement>>('sky');
  protected readonly crowdA = signal('');
  protected readonly crowdB = signal('');

  /** The menu moves to the newest stadium the child has reached. */
  private readonly theme = computed(() => {
    const id = WORLDS.find((w) => w.id === this.state.data().unlockedWorlds.at(-1))?.stadium ?? 'academy';
    return STADIUMS[id === 'academy' ? 'armenia' : id];
  });

  constructor() {
    afterNextRender(() => {
      const t = this.theme();
      const el = this.sky().nativeElement;
      el.width = 1600;
      el.height = 460;
      const c = el.getContext('2d');
      if (c) paintSkyline(c, 1600, 460, t, false);
      this.crowdA.set(this.crowd(t.crowd, 3));
      this.crowdB.set(this.crowd(t.crowd, 8));
    });
  }

  private crowd(colors: readonly string[], seed: number): string {
    const el = document.createElement('canvas');
    el.width = 720;
    el.height = 165;
    const c = el.getContext('2d');
    if (!c) return '';
    c.scale(1.5, 1.5);
    paintCrowd(c, 480, colors, seed);
    return `url(${el.toDataURL()})`;
  }
}
