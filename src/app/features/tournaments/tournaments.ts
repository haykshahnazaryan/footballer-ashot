import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TEAMS } from '../../core/constants/teams';
import { TOURNAMENTS } from '../../core/constants/worlds';
import { GameStateService } from '../../core/services/game-state.service';
import { LocalizationService } from '../../core/services/localization.service';
import { roundName } from '../../core/services/session-builder';
import { Page } from '../../shared/components/page';
import { TapSoundDirective } from '../../shared/directives/tap-sound.directive';
import { TPipe } from '../../shared/pipes/t.pipe';

@Component({
  selector: 'app-tournaments',
  imports: [Page, TPipe, RouterLink, TapSoundDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-page [heading]="l10n.t('tournaments.title')">
      <p class="lead">{{ 'tournaments.lead' | t }}</p>
      <div class="grid">
        @for (c of cups(); track c.id) {
          <article class="panel" [class.shut]="!c.open" [class.won]="c.won">
            <header><span class="cup">{{ c.open ? c.trophy : '🔒' }}</span><div><h2>{{ c.title | t }}</h2>@if (c.won) { <small>{{ 'cup.won' | t }}</small> }</div></header>
            <ol>
              @for (r of c.rounds; track r.team.id) {
                <li [class.done]="r.done" [class.now]="r.now"><i [style.background]="r.team.shirt" [style.border-color]="r.team.trim"></i><span>{{ r.team.name }}</span><small>{{ r.done ? '✓' : (r.name | t) }}</small></li>
              }
            </ol>
            @if (c.open) {
              <a appTap class="btn" [class.blue]="c.won && !c.started" [routerLink]="['/play', 'cup', c.id]" [attr.data-testid]="c.id">{{ (c.won && !c.started ? 'cup.replay' : 'cup.play') | t }}</a>
            } @else { <p class="need">{{ 'cup.level' | t: { n: c.level } }}</p> }
          </article>
        }
      </div>
    </app-page>
  `,
  styles: `
    .lead { text-align: center; font-weight: 700; text-shadow: 0 2px 4px var(--navy); margin-bottom: .8rem; }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(17.5rem, 1fr)); gap: 1rem; max-width: 70rem; margin: 0 auto; }
    article { display: grid; grid-template-rows: auto 1fr auto; gap: .8rem; padding: 1.1rem; } .won { border-color: var(--gold); } .shut { background: #26345c; }
    header { display: flex; align-items: center; gap: .8rem; } .cup { font-size: 2.7rem; line-height: 1; } h2 { font-size: 1.2rem; line-height: 1.2; } header small { color: var(--gold); font-weight: 700; }
    ol { list-style: none; margin: 0; padding: 0; display: grid; align-content: start; gap: .4rem; } li { display: grid; grid-template-columns: auto 1fr auto; align-items: center; gap: .6rem; padding: .4rem .7rem; border-radius: .8rem; background: rgb(6 14 40 / .4); font-weight: 700; font-size: .95rem; }
    li i { width: 1.5rem; height: 1.5rem; border-radius: .4rem; border: 4px solid; } li small { color: var(--soft); font-size: .78rem; } .done { background: #1d6b3a; } .now { box-shadow: 0 0 0 3px var(--gold); }
    .need { text-align: center; font-weight: 700; color: var(--soft); min-height: 3rem; display: grid; place-items: center; }
  `,
})
export class TournamentsPage {
  private readonly state = inject(GameStateService);
  protected readonly l10n = inject(LocalizationService);
  protected readonly cups = computed(() => {
    const s = this.state.data();
    const level = this.state.level();
    return TOURNAMENTS.map((t) => {
      const at = s.tournaments[t.id] ?? 0;
      return {
        ...t, open: level >= t.level, won: s.trophies.includes(t.id), started: at > 0,
        rounds: t.opponents.map((id, i) => ({ team: TEAMS[id], done: i < at, now: i === at && level >= t.level, name: roundName(i, t.opponents.length) })),
      };
    });
  });
}
