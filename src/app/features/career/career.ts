import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CAREER } from '../../core/constants/career';
import { GameStateService } from '../../core/services/game-state.service';
import { LocalizationService } from '../../core/services/localization.service';
import { HeroView } from '../../shared/components/hero-view';
import { Page } from '../../shared/components/page';
import { TapSoundDirective } from '../../shared/directives/tap-sound.directive';
import { TPipe } from '../../shared/pipes/t.pipe';

@Component({
  selector: 'app-career',
  imports: [Page, TPipe, HeroView, RouterLink, TapSoundDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let c = state.career();
    @let s = state.data();
    <app-page [heading]="l10n.t('career.title')">
      <div class="layout">
        <aside class="panel">
          <div class="pic"><app-hero-view kind="portrait" /></div>
          <p class="name">{{ s.profile.firstName }} {{ s.profile.lastName }}</p>
          <p class="rank">{{ levels[c.level - 1].icon }} {{ levels[c.level - 1].title | t }}</p>
          @if (c.next; as n) {
            <p class="to">{{ 'career.next' | t }}</p>
            <div class="meter"><i [style.width.%]="c.xpShare * 100"></i><span>{{ 'career.needXp' | t: { have: s.xp, need: n.xp } }}</span></div>
            <div class="meter"><i [style.width.%]="c.missionShare * 100"></i><span>{{ 'career.needMissions' | t: { have: state.missionsDone(), need: n.missions } }}</span></div>
          } @else { <p class="to">{{ 'career.top' | t }}</p> }
          <a appTap class="btn" routerLink="/map">{{ 'career.toMap' | t }}</a>
        </aside>
        <ol>
          @for (l of levels; track l.level) {
            <li class="panel" [class.done]="l.level < c.level" [class.now]="l.level === c.level" [class.later]="l.level > c.level" [attr.aria-current]="l.level === c.level ? 'step' : null">
              <span class="no">{{ l.level < c.level ? '✓' : l.level }}</span>
              <div><h2>{{ l.icon }} {{ l.title | t }}</h2><p>{{ 'career.unlocksTitle' | t }}՝ {{ l.unlocks | t }}</p></div>
            </li>
          }
        </ol>
      </div>
    </app-page>
  `,
  styles: `
    .layout { display: grid; grid-template-columns: minmax(15rem, 20rem) minmax(0, 40rem); justify-content: center; align-items: start; gap: 1.2rem; }
    aside { position: sticky; top: 0; display: grid; gap: .6rem; justify-items: center; padding: 1.1rem; text-align: center; }
    .pic { height: 17rem; width: 100%; } .name { font-weight: 900; font-size: 1.4rem; line-height: 1.2; } .rank { color: var(--gold); font-weight: 900; } .to { font-size: .92rem; color: var(--soft); }
    .meter { position: relative; width: 100%; height: 1.9rem; border-radius: 99px; background: rgb(6 14 40 / .55); overflow: hidden; } .meter i { position: absolute; inset: 0 auto 0 0; background: linear-gradient(#58d878, #1d7f42); border-radius: 99px; transition: width .6s; } .meter span { position: relative; display: grid; place-items: center; height: 100%; font-size: .85rem; font-weight: 700; text-shadow: 0 1px 2px #000; }
    ol { list-style: none; margin: 0; padding: 0; display: grid; gap: .7rem; }
    li { display: flex; align-items: center; gap: 1rem; padding: .8rem 1.1rem; } h2 { font-size: 1.15rem; line-height: 1.25; } li p { font-size: .92rem; color: var(--soft); }
    .no { flex: none; display: grid; place-items: center; width: 2.9rem; height: 2.9rem; border-radius: 50%; background: rgb(255 255 255 / .14); font-weight: 900; font-size: 1.3rem; }
    .done .no { background: var(--green); } li.now { border-color: var(--gold); background: linear-gradient(180deg, #7a3d00, #4a2200); } .now .no { background: var(--gold); color: #3b2000; } .later { opacity: .88; }
    @media (max-width: 760px) { .layout { grid-template-columns: 1fr; } aside { position: static; } .pic { height: 12rem; } }
  `,
})
export class CareerPage {
  protected readonly state = inject(GameStateService);
  protected readonly l10n = inject(LocalizationService);
  protected readonly levels = CAREER;
}
