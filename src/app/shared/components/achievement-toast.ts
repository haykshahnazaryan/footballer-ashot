import { ChangeDetectionStrategy, Component, computed, effect, inject, input } from '@angular/core';
import { ACHIEVEMENTS, achievementTitle } from '../../core/constants/achievements';
import { AudioService } from '../../core/services/audio.service';
import { GameStateService } from '../../core/services/game-state.service';
import { TPipe } from '../pipes/t.pipe';

/** Shows new achievements one after another, over any page. */
@Component({
  selector: 'app-achievement-toast',
  imports: [TPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { role: 'status', '[class.corner]': 'corner()' },
  template: `
    @if (current(); as a) {
      <div class="card">
        <span class="medal">{{ a.icon }}</span>
        <span><small>{{ 'achievements.new' | t }}</small><b>{{ title(a.id) | t }}</b></span>
      </div>
    }
  `,
  styles: `
    :host { position: fixed; top: max(.8rem, env(safe-area-inset-top)); left: 50%; translate: -50% 0; z-index: 80; pointer-events: none; }
    /* On the pitch it moves beside the pause button, so the question stays readable. */
    :host(.corner) { left: calc(max(.7rem, env(safe-area-inset-left)) + 3.6rem); top: max(.5rem, env(safe-area-inset-top)); translate: 0; transform: scale(.8); transform-origin: top left; }
    .card { display: flex; align-items: center; gap: .8rem; padding: .6rem 1.2rem .6rem .7rem; border-radius: 99px; background: linear-gradient(#fff3b8, #ffc928); color: #3b2400; border: 3px solid #fff; box-shadow: 0 8px 24px rgb(6 14 40 / .45); animation: drop .5s cubic-bezier(.3, 1.5, .5, 1); white-space: nowrap; }
    .medal { display: grid; place-items: center; width: 2.9rem; height: 2.9rem; border-radius: 50%; background: #0d1f4f; font-size: 1.5rem; }
    small, b { display: block; } small { font-size: .8rem; font-weight: 700; } b { font-size: 1.1rem; }
    @keyframes drop { from { transform: translateY(-140%); } }
  `,
})
export class AchievementToast {
  readonly corner = input(false);
  private readonly state = inject(GameStateService);
  private readonly audio = inject(AudioService);
  protected readonly title = achievementTitle;
  protected readonly current = computed(() => {
    const id = this.state.unlockedQueue()[0];
    return id ? ACHIEVEMENTS.find((a) => a.id === id) : undefined;
  });

  constructor() {
    effect((onCleanup) => {
      if (!this.current()) return;
      this.audio.play('achievement');
      const t = setTimeout(() => this.state.shiftAchievement(), 3200);
      onCleanup(() => clearTimeout(t));
    });
  }
}
