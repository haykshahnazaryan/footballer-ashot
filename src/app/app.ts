import { ChangeDetectionStrategy, Component, effect, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { AudioService } from './core/services/audio.service';
import { GameStateService } from './core/services/game-state.service';
import { MotionService } from './core/services/motion.service';
import { AchievementToast } from './shared/components/achievement-toast';
import { Backdrop } from './shared/components/backdrop';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, Backdrop, AchievementToast],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (!playing()) { <app-backdrop /> }
    <router-outlet />
    <app-achievement-toast [corner]="playing()" />
  `,
})
export class App {
  protected readonly playing = signal(false);

  constructor() {
    const state = inject(GameStateService);
    const motion = inject(MotionService);
    const audio = inject(AudioService);
    const router = inject(Router);
    effect(() => {
      const root = document.documentElement.classList;
      root.toggle('large', state.settings().largeText);
      root.toggle('calm', motion.reduced());
    });
    router.events.pipe(takeUntilDestroyed()).subscribe((e) => {
      if (!(e instanceof NavigationEnd)) return;
      const playing = e.urlAfterRedirects.startsWith('/play');
      this.playing.set(playing);
      audio.playMusic(playing ? 'stadium' : 'menu');
      audio.setCrowd(playing);
    });
  }
}
