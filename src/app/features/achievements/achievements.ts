import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { ACHIEVEMENTS, achievementText, achievementTitle } from '../../core/constants/achievements';
import { TOURNAMENTS } from '../../core/constants/worlds';
import { GameStateService } from '../../core/services/game-state.service';
import { LocalizationService } from '../../core/services/localization.service';
import { HeroView } from '../../shared/components/hero-view';
import { Page } from '../../shared/components/page';
import { TPipe } from '../../shared/pipes/t.pipe';

@Component({
  selector: 'app-achievements',
  imports: [Page, TPipe, HeroView],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-page [heading]="l10n.t('achievements.title')">
      <section class="panel cabinet">
        <div class="hero"><app-hero-view [pose]="cups().length ? 'trophy' : 'idle'" kind="portrait" /></div>
        <div>
          <h2>{{ 'achievements.trophies' | t }}</h2>
          <div class="cups">@for (c of all; track c.id) { <figure [class.won]="has(c.id)"><span>{{ c.trophy }}</span><figcaption>{{ c.title | t }}</figcaption></figure> }</div>
          @if (!cups().length) { <p>{{ 'achievements.noTrophies' | t }}</p> }
          <p class="count">{{ 'achievements.count' | t: { done: done(), all: list().length } }}</p>
        </div>
      </section>
      <ul>
        @for (a of list(); track a.id) {
          <li class="panel" [class.done]="a.done">
            <span class="medal">{{ a.icon }}</span>
            <div><h3>{{ title(a.id) | t }}</h3><p>{{ text(a.id) | t }}</p>
              <div class="bar" role="img" [attr.aria-label]="a.now + ' / ' + a.goal"><i [style.width.%]="(a.now / a.goal) * 100"></i><span>{{ a.now }} / {{ a.goal }}</span></div>
            </div>
          </li>
        }
      </ul>
    </app-page>
  `,
  styles: `
    .cabinet { display: grid; grid-template-columns: 11rem minmax(0, 1fr); align-items: end; gap: 1rem; max-width: 68rem; margin: 0 auto 1rem; padding: 1rem 1.2rem 1rem .8rem; background: linear-gradient(180deg, #7a4313, #4a2407); border-color: #e0a75c; } .hero { height: 13rem; } h2 { font-size: 1.3rem; }
    .cups { display: grid; grid-template-columns: repeat(auto-fit, minmax(6.4rem, 1fr)); gap: .4rem; margin: .5rem 0; border-bottom: 10px solid #2c1504; } figure { margin: 0; text-align: center; } figure span { font-size: 3rem; line-height: 1.15; filter: grayscale(1) brightness(.4); } .won span { filter: drop-shadow(0 0 10px #ffd95a); } figcaption { font-size: .78rem; font-weight: 700; padding-bottom: .2rem; line-height: 1.2; }
    .count { font-weight: 900; color: var(--gold); }
    ul { list-style: none; margin: 0 auto; padding: 0; max-width: 68rem; display: grid; grid-template-columns: repeat(auto-fit, minmax(18rem, 1fr)); gap: .8rem; }
    li { display: flex; align-items: center; gap: .9rem; padding: .8rem 1rem; } li div { flex: 1; min-width: 0; } h3 { font-size: 1.05rem; line-height: 1.2; } li p { font-size: .88rem; color: var(--soft); }
    .medal { flex: none; display: grid; place-items: center; width: 3.9rem; height: 3.9rem; border-radius: 50%; font-size: 1.9rem; background: #5b6478; border: 4px solid #8794b5; filter: grayscale(.9); } .done .medal { background: radial-gradient(#fff3b8, #ffc928); border-color: #fff; filter: none; } .done { border-color: var(--gold); }
    .bar { position: relative; height: 1.25rem; margin-top: .3rem; border-radius: 99px; background: rgb(6 14 40 / .55); overflow: hidden; } .bar i { position: absolute; inset: 0 auto 0 0; background: #1d7f42; border-radius: 99px; } .bar span { position: relative; display: block; text-align: center; font-size: .78rem; font-weight: 700; line-height: 1.25rem; font-variant-numeric: tabular-nums; }
    @media (max-width: 560px) { .cabinet { grid-template-columns: 1fr; } .hero { display: none; } }
  `,
})
export class AchievementsPage {
  private readonly state = inject(GameStateService);
  protected readonly l10n = inject(LocalizationService);
  protected readonly title = achievementTitle;
  protected readonly text = achievementText;
  protected readonly all = TOURNAMENTS;
  protected readonly cups = computed(() => this.state.data().trophies);
  protected readonly list = computed(() => {
    const s = this.state.data();
    return ACHIEVEMENTS.map((a) => {
      const done = !!s.achievements[a.id];
      return { ...a, done, now: done ? a.goal : Math.min(a.goal, a.progress(s)) };
    }).sort((a, b) => Number(b.done) - Number(a.done));
  });
  protected readonly done = computed(() => this.list().filter((a) => a.done).length);

  protected has(id: string): boolean {
    return this.cups().includes(id);
  }
}
