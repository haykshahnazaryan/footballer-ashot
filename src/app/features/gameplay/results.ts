import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { achievementTitle } from '../../core/constants/achievements';
import { TOURNAMENT_BY_ID, WORLDS } from '../../core/constants/worlds';
import type { TranslationKey } from '../../core/i18n/translate';
import type { SessionSummary } from '../../core/services/game-state.service';
import { Confetti } from '../../shared/components/confetti';
import { HeroView } from '../../shared/components/hero-view';
import { TapSoundDirective } from '../../shared/directives/tap-sound.directive';
import { TPipe } from '../../shared/pipes/t.pipe';

@Component({
  selector: 'app-results',
  imports: [TPipe, HeroView, Confetti, RouterLink, TapSoundDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let s = summary();
    @if (happy()) { <app-confetti /> }
    <section class="panel" data-testid="results" [attr.aria-label]="heading() | t">
      <div class="hero"><app-hero-view [pose]="s.trophy ? 'trophy' : happy() ? 'victory' : 'idle'" /></div>
      <div class="body">
        <h2>{{ heading() | t }}</h2>
        @if (s.trophy) { <p class="cup"><span>{{ cupIcon() }}</span> {{ cupTitle() | t }}</p> }
        @if (!s.result.won && isMatch()) { <p>{{ 'result.loseText' | t }}</p> }
        <p class="stars" role="img" [attr.aria-label]="s.stars + ' / 3'">@for (i of [1, 2, 3]; track i) { <span [class.on]="i <= s.stars" [style.animation-delay.ms]="i * 170">★</span> }</p>
        <dl>
          @if (isMatch()) { <div><dt>{{ 'result.goals' | t }}</dt><dd>{{ s.result.goals }} : {{ s.result.conceded }}</dd></div> }
          @else if (s.result.goals) { <div><dt>{{ 'result.goals' | t }}</dt><dd>{{ s.result.goals }}</dd></div> }
          @if (s.result.saves) { <div><dt>{{ 'result.saves' | t }}</dt><dd>{{ s.result.saves }}</dd></div> }
          @if (s.result.answered) { <div><dt>{{ 'result.answers' | t }}</dt><dd>{{ s.result.correct }} / {{ s.result.answered }}</dd></div> }
          <div><dt>{{ 'result.earned' | t }}</dt><dd class="earned" data-testid="earned"><i></i>{{ earned() }}</dd></div>
        </dl>
        <ul>
          @if (s.levelUp; as l) { <li>⬆️ {{ 'result.levelUp' | t: { title: (levelTitle(l) | t) } }}</li> }
          @if (s.newWorld; as w) { <li>{{ world(w).icon }} {{ 'result.world' | t: { title: (world(w).title | t) } }}</li> }
          @if (s.cupAdvanced && !s.trophy) { <li>🏆 {{ 'result.cupNext' | t }}</li> }
          @for (a of s.achievements; track a) { <li>🏅 {{ title(a) | t }}</li> }
          @if (note()) { <li>📍 {{ note() }}</li> }
        </ul>
        <div class="actions">
          <button appTap type="button" class="btn blue" data-testid="replay" (click)="replay.emit()">{{ 'common.again' | t }}</button>
          @if (nextLink(); as n) { <button appTap type="button" class="btn big" data-testid="next" (click)="next.emit(n)">{{ 'result.next' | t }}</button> }
          <a appTap class="btn blue" routerLink="/" data-testid="to-menu">{{ 'common.menu' | t }}</a>
        </div>
      </div>
    </section>
  `,
  styles: `
    :host { position: absolute; inset: 0; z-index: 30; display: grid; place-items: center; padding: .8rem; background: rgb(6 14 40 / .55); overflow: auto; }
    section { display: grid; grid-template-columns: minmax(9rem, 15rem) minmax(0, 30rem); align-items: end; gap: 1.2rem; padding: 1.2rem 1.6rem 1.4rem 1rem; animation: rise .4s cubic-bezier(.3, 1.4, .6, 1); }
    .hero { height: min(19rem, 56vh); align-self: end; }
    .body { display: grid; gap: .7rem; text-align: center; align-self: center; }
    h2 { font-size: clamp(1.35rem, 3.6vw, 2.1rem); line-height: 1.2; text-wrap: balance; } .cup { font-size: 1.2rem; font-weight: 900; color: var(--gold); } .cup span { font-size: 1.8rem; vertical-align: middle; }
    .stars { font-size: 3.4rem; line-height: 1; } .stars span { color: rgb(255 255 255 / .2); display: inline-block; } .stars .on { color: var(--gold); text-shadow: 0 4px 0 #a86a00; animation: star .5s cubic-bezier(.3, 1.8, .5, 1) backwards; }
    dl { display: flex; flex-wrap: wrap; justify-content: center; gap: .5rem; margin: 0; } dl div { min-width: 6.4rem; padding: .4rem .8rem; border-radius: .9rem; background: rgb(255 255 255 / .1); }
    dt { font-size: .8rem; color: var(--soft); } dd { margin: 0; font-weight: 900; font-size: 1.3rem; font-variant-numeric: tabular-nums; }
    .earned { display: flex; align-items: center; justify-content: center; gap: .4rem; } .earned i { width: 1.2rem; height: 1.2rem; border-radius: 50%; background: radial-gradient(circle at 35% 30%, #fff0a0, #ffc928 55%, #e08a0a); }
    ul { list-style: none; margin: 0; padding: 0; display: grid; gap: .3rem; font-weight: 700; }
    .actions { display: flex; flex-wrap: wrap; justify-content: center; align-items: center; gap: .8rem; padding-top: .3rem; }
    @keyframes rise { from { transform: translateY(3rem) scale(.94); opacity: 0; } }
    @keyframes star { from { transform: scale(0) rotate(-90deg); } }
    @media (max-width: 640px) { section { grid-template-columns: 1fr; padding: 1rem; } .hero { height: 24vh; } }
    @media (max-height: 480px) { section { gap: .8rem; padding-block: .7rem; } .body { gap: .35rem; } .stars { font-size: 2.2rem; } .hero { height: 74vh; } h2 { font-size: 1.25rem; } }
  `,
})
export class Results {
  readonly summary = input.required<SessionSummary>();
  readonly earned = input(0);
  readonly note = input('');
  readonly nextLink = input<string[] | null>(null);
  readonly replay = output();
  readonly next = output<string[]>();

  protected readonly title = achievementTitle;
  protected readonly isMatch = computed(() => ['match', 'shootout'].includes(this.summary().result.mode));
  protected readonly happy = computed(() => !this.isMatch() || this.summary().result.won);
  protected readonly heading = computed<TranslationKey>(() => (this.summary().trophy ? 'result.trophy' : !this.isMatch() ? 'result.done' : this.summary().result.won ? 'result.win' : 'result.lose'));
  protected readonly cupTitle = computed<TranslationKey>(() => TOURNAMENT_BY_ID.get(this.summary().trophy ?? '')?.title ?? 'cup.won');
  protected readonly cupIcon = computed(() => TOURNAMENT_BY_ID.get(this.summary().trophy ?? '')?.trophy ?? '🏆');

  protected world(id: string) {
    return WORLDS.find((w) => w.id === id) ?? WORLDS[0];
  }
  protected levelTitle(l: number): TranslationKey {
    return `career.${l}` as TranslationKey;
  }
}
