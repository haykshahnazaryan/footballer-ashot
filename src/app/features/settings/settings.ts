import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { TranslationKey } from '../../core/i18n/translate';
import type { MotionSetting } from '../../core/models/progress';
import { GameStateService } from '../../core/services/game-state.service';
import { LocalizationService } from '../../core/services/localization.service';
import { VoiceService } from '../../core/services/voice.service';
import { Page } from '../../shared/components/page';
import { VolumeControls } from '../../shared/components/volume-controls';
import { TapSoundDirective } from '../../shared/directives/tap-sound.directive';
import { TPipe } from '../../shared/pipes/t.pipe';

@Component({
  selector: 'app-settings',
  imports: [Page, TPipe, VolumeControls, RouterLink, TapSoundDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let s = state.settings();
    <app-page [heading]="l10n.t('settings.title')" [wallet]="false">
      <div class="grid">
        <section class="panel">
          <h2>{{ 'settings.sound' | t }}</h2>
          <app-volume-controls />
          <label class="check"><input type="checkbox" [checked]="s.voice" [disabled]="!voice.available()" (change)="toggle('voice', $event)" /><span>{{ 'settings.voice' | t }}</span></label>
          @if (!voice.available()) { <p>{{ 'settings.voiceOff' | t }}</p> }
        </section>
        <section class="panel">
          <h2>{{ 'settings.view' | t }}</h2>
          <fieldset><legend>{{ 'settings.motion' | t }}</legend>
            @for (m of motions; track m) { <label class="check"><input type="radio" name="motion" [checked]="s.motion === m" (change)="state.updateSettings({ motion: m })" /><span>{{ key(m) | t }}</span></label> }
          </fieldset>
          <label class="check"><input type="checkbox" [checked]="s.largeText" (change)="toggle('largeText', $event)" /><span>{{ 'settings.largeText' | t }}</span></label>
          <label class="check"><input type="checkbox" [checked]="s.timer" (change)="toggle('timer', $event)" /><span>{{ 'settings.timer' | t }}</span></label>
          <p>{{ 'settings.timerHint' | t }}</p>
        </section>
        <section class="panel">
          <h2>{{ 'settings.keys' | t }}</h2>
          <dl>
            <div><dt>{{ 'settings.key.move' | t }}</dt><dd>{{ 'settings.key.arrows' | t }}</dd></div>
            <div><dt>{{ 'settings.key.shoot' | t }}</dt><dd><kbd>{{ 'settings.key.space' | t }}</kbd></dd></div>
            <div><dt>{{ 'settings.key.pass' | t }}</dt><dd><kbd>E</kbd></dd></div>
            <div><dt>{{ 'settings.key.sprint' | t }}</dt><dd><kbd>Shift</kbd></dd></div>
            <div><dt>{{ 'settings.key.pause' | t }}</dt><dd><kbd>Esc</kbd></dd></div>
          </dl>
          <a appTap class="btn blue" routerLink="/parents">🔒 {{ 'settings.parents' | t }}</a>
        </section>
      </div>
    </app-page>
  `,
  styles: `
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(19rem, 1fr)); gap: 1rem; max-width: 72rem; margin: 0 auto; align-items: start; } section { display: grid; gap: .8rem; padding: 1.2rem; } h2 { font-size: 1.25rem; }
    .check { display: flex; align-items: center; gap: .7rem; min-height: 2.6rem; font-weight: 700; cursor: pointer; } .check input { flex: none; width: 1.6rem; height: 1.6rem; accent-color: var(--gold); }
    p { font-size: .92rem; color: var(--soft); } fieldset { margin: 0; padding: 0; border: 0; } legend { padding: 0; font-weight: 700; color: var(--soft); }
    dl { margin: 0; display: grid; gap: .4rem; } dl div { display: flex; justify-content: space-between; align-items: center; gap: 1rem; } dt { font-weight: 700; } dd { margin: 0; text-align: right; } kbd { display: inline-block; margin: .15rem 0; line-height: 1.4; padding: .1rem .7rem; border-radius: .5rem; background: #fff; color: var(--navy); font: inherit; font-weight: 900; box-shadow: 0 3px 0 #9db7e6; }
  `,
})
export class SettingsPage {
  protected readonly state = inject(GameStateService);
  protected readonly voice = inject(VoiceService);
  protected readonly l10n = inject(LocalizationService);
  protected readonly motions: MotionSetting[] = ['auto', 'full', 'reduced'];

  protected key(m: MotionSetting): TranslationKey {
    return `settings.motion.${m}`;
  }
  protected toggle(k: 'voice' | 'largeText' | 'timer', e: Event): void {
    this.state.updateSettings({ [k]: (e.target as HTMLInputElement).checked });
  }
}
