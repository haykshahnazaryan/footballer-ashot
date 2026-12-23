import { ChangeDetectionStrategy, Component, ElementRef, afterNextRender, computed, inject, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { paintBall } from '../../../game/art/textures';
import { ITEM_BY_ID } from '../../core/constants/items';
import { TOURNAMENTS } from '../../core/constants/worlds';
import { levelInfo } from '../../core/services/career-rules';
import { GameStateService } from '../../core/services/game-state.service';
import { MotionService } from '../../core/services/motion.service';
import { HeroView } from '../../shared/components/hero-view';
import { Logo } from '../../shared/components/logo';
import { Wallet } from '../../shared/components/wallet';
import { TapSoundDirective } from '../../shared/directives/tap-sound.directive';
import { TPipe } from '../../shared/pipes/t.pipe';

@Component({
  selector: 'app-home',
  imports: [RouterLink, HeroView, Logo, Wallet, TPipe, TapSoundDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './home.html',
  styleUrl: './home.scss',
})
export class Home {
  protected readonly state = inject(GameStateService);
  protected readonly motion = inject(MotionService);
  private readonly ball = viewChild.required<ElementRef<HTMLCanvasElement>>('ball');

  protected readonly next = this.state.nextMission;
  protected readonly title = computed(() => levelInfo(this.state.level()).title);
  /** A new player goes straight into the first training; later the map is the start. */
  protected readonly startLink = computed(() => (this.state.hasProgress() ? ['/map'] : ['/play', 'mission', 'academy-basics']));
  protected readonly continueLink = computed(() => {
    const m = this.next();
    return m ? ['/play', 'mission', m.id] : ['/map'];
  });
  protected readonly cups = computed(() => TOURNAMENTS.map((t) => ({ ...t, won: this.state.data().trophies.includes(t.id) })));

  constructor() {
    afterNextRender(() => {
      const el = this.ball().nativeElement;
      const c = el.getContext('2d');
      const item = ITEM_BY_ID.get(this.state.data().equipped.ball);
      if (c) paintBall(c, 80, item?.color ?? '#ffffff', item?.accent ?? '#1b1d24');
    });
  }
}
