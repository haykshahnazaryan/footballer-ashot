import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CITY_IDS, type GameMode } from '../../core/models/game';
import type { TranslationKey } from '../../core/i18n/translate';
import { LocalizationService } from '../../core/services/localization.service';
import { Page } from '../../shared/components/page';
import { TapSoundDirective } from '../../shared/directives/tap-sound.directive';
import { TPipe } from '../../shared/pipes/t.pipe';

const MODES: { mode: GameMode; icon: string; color: string }[] = [
  { mode: 'math-penalty', icon: '🧮', color: '#d42a2f' },
  { mode: 'logic-dribble', icon: '🧩', color: '#8a55e0' },
  { mode: 'letters', icon: '🔤', color: '#e07b00' },
  { mode: 'football-quiz', icon: '📋', color: '#1d7f42' },
  { mode: 'memory', icon: '🧠', color: '#c2417c' },
  { mode: 'quick', icon: '⚡', color: '#1b7fd6' },
  { mode: 'coach', icon: '📐', color: '#2f6d66' },
  { mode: 'shootout', icon: '🧤', color: '#30435f' },
  { mode: 'academy', icon: '👟', color: '#4c7a1f' },
];

@Component({
  selector: 'app-training',
  imports: [Page, TPipe, RouterLink, TapSoundDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-page [heading]="l10n.t('training.title')">
      <p class="lead">{{ 'training.lead' | t }}</p>
      <div class="grid">
        @for (m of modes; track m.mode) {
          <a appTap class="card" [style.--c]="m.color" [routerLink]="['/play', 'mode', m.mode]" [attr.data-testid]="'mode-' + m.mode">
            <span class="icon">{{ m.icon }}</span><b>{{ key(m.mode) | t }}</b><small>{{ textKey(m.mode) | t }}</small>
          </a>
        }
      </div>
      <section class="panel">
        <h2>⚽ {{ 'mode.match' | t }}</h2>
        <p>{{ 'mode.match.text' | t }}</p>
        <div class="row">
          @for (n of [1, 2, 3]; track n) { <a appTap class="btn" [routerLink]="['/play', 'match', n]" [attr.data-testid]="'match-' + n">{{ 'training.size' | t: { n } }}</a> }
        </div>
      </section>
      <section class="panel">
        <h2>🏔️ {{ 'mode.armenia' | t }}</h2>
        <p>{{ 'training.cities' | t }}</p>
        <div class="row">
          @for (c of cities; track c) { <a appTap class="btn blue" [routerLink]="['/play', 'city', c]" [attr.data-testid]="'city-' + c">{{ cityKey(c) | t }}</a> }
        </div>
      </section>
    </app-page>
  `,
  styles: `
    .lead { text-align: center; font-weight: 700; text-shadow: 0 2px 4px var(--navy); margin-bottom: .8rem; }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(16rem, 1fr)); gap: .9rem; max-width: 66rem; margin: 0 auto 1.1rem; }
    .card { display: grid; grid-template-columns: auto 1fr; gap: 0 .9rem; align-content: center; min-height: 6.4rem; padding: .8rem 1.1rem; border-radius: 1.3rem; background: var(--c); border: 4px solid rgb(255 255 255 / .85); box-shadow: 0 7px 0 rgb(6 14 40 / .4); color: #fff; text-decoration: none; transition: transform .12s; }
    .card:hover { transform: translateY(-3px) rotate(-.4deg); } .card:active { transform: translateY(4px); }
    .icon { grid-row: span 2; align-self: center; font-size: 2.5rem; } b { align-self: end; font-size: 1.08rem; line-height: 1.2; } small { font-size: .88rem; font-weight: 700; line-height: 1.3; }
    section { max-width: 66rem; margin: 0 auto 1.1rem; padding: 1rem 1.2rem 1.3rem; text-align: center; } section p { color: var(--soft); margin: .1rem 0 .8rem; } h2 { font-size: 1.3rem; }
    .row { display: flex; flex-wrap: wrap; justify-content: center; gap: .8rem; }
  `,
})
export class TrainingPage {
  protected readonly l10n = inject(LocalizationService);
  protected readonly modes = MODES;
  protected readonly cities = CITY_IDS;

  protected key(m: GameMode): TranslationKey {
    return `mode.${m}`;
  }
  protected textKey(m: GameMode): TranslationKey {
    return `mode.${m}.text`;
  }
  protected cityKey(c: string): TranslationKey {
    return `city.${c}` as TranslationKey;
  }
}
