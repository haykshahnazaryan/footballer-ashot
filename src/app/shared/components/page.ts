import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TapSoundDirective } from '../directives/tap-sound.directive';
import { TPipe } from '../pipes/t.pipe';
import { Wallet } from './wallet';

/** Frame of every menu page: back button, title and wallet above a scrolling body. */
@Component({
  selector: 'app-page',
  imports: [RouterLink, TPipe, Wallet, TapSoundDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header>
      <a appTap class="btn blue round" routerLink="/" [attr.aria-label]="'common.menu' | t">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 4 L7 12 L15 20" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" /></svg>
      </a>
      <h1>{{ heading() }}</h1>
      @if (wallet()) { <app-wallet /> }
    </header>
    <main><ng-content /></main>
  `,
  styles: `
    :host { position: relative; z-index: 1; display: flex; flex-direction: column; height: 100dvh; }
    header { display: flex; align-items: center; gap: .8rem; padding: max(.7rem, env(safe-area-inset-top)) max(1rem, env(safe-area-inset-right)) .5rem max(1rem, env(safe-area-inset-left)); }
    h1 { flex: 1; margin: 0; font-size: clamp(1.25rem, 3.4vw, 2.1rem); line-height: 1.15; color: #fff; text-shadow: 0 3px 0 #0d1f4f, 0 0 12px rgb(13 31 79 / .75); }
    main { flex: 1; min-height: 0; overflow-y: auto; padding: .5rem max(1rem, env(safe-area-inset-right)) calc(1.5rem + env(safe-area-inset-bottom)) max(1rem, env(safe-area-inset-left)); scrollbar-width: thin; }
    svg { width: 1.5rem; height: 1.5rem; display: block; }
    @media (max-width: 560px) { header { flex-wrap: wrap; } app-wallet { width: 100%; } }
  `,
})
export class Page {
  readonly heading = input.required<string>();
  readonly wallet = input(true);
}
