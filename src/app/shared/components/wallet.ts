import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { GameStateService } from '../../core/services/game-state.service';
import { TPipe } from '../pipes/t.pipe';

@Component({
  selector: 'app-wallet',
  imports: [TPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="chip lv" [title]="'common.level' | t"><b>{{ state.level() }}</b><span class="word">{{ 'common.level' | t }}</span></span>
    <span class="chip" [title]="'common.coins' | t" data-testid="coins"><i class="coin"></i><b>{{ state.data().coins }}</b></span>
    <span class="chip" [title]="'common.stars' | t" data-testid="stars"><i>⭐</i><b>{{ state.data().stars }}</b></span>
    <span class="chip" [title]="'common.trophies' | t"><i>🏆</i><b>{{ state.data().trophies.length }}</b></span>
  `,
  styles: `
    :host { display: flex; gap: .4rem; flex-wrap: wrap; }
    .chip { display: inline-flex; align-items: center; gap: .35rem; padding: .3rem .7rem; border-radius: 99px; background: rgb(13 31 79 / .88); border: 2px solid #6fa3e6; color: #fff; font-size: 1rem; font-variant-numeric: tabular-nums; }
    i { font-style: normal; font-size: 1rem; line-height: 1; }
    .coin { width: 1.1rem; height: 1.1rem; border-radius: 50%; background: radial-gradient(circle at 35% 30%, #fff0a0, #ffc928 55%, #e08a0a); box-shadow: inset 0 0 0 2px #c07c05; }
    .lv { background: #d42a2f; border-color: #ffc928; }
    .word { font-size: .8rem; font-weight: 700; }
    @media (max-width: 560px) { .word { display: none; } .chip { padding: .2rem .55rem; } }
  `,
})
export class Wallet {
  protected readonly state = inject(GameStateService);
}
