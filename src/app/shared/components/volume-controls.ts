import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { AudioService } from '../../core/services/audio.service';
import { GameStateService } from '../../core/services/game-state.service';
import { TPipe } from '../pipes/t.pipe';

@Component({
  selector: 'app-volume-controls',
  imports: [TPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <label><span>🎵 {{ 'settings.music' | t }}</span><input type="range" min="0" max="100" step="5" [value]="state.settings().music * 100" (input)="set('music', $event)" /></label>
    <label><span>🔊 {{ 'settings.sfx' | t }}</span><input type="range" min="0" max="100" step="5" [value]="state.settings().sfx * 100" (input)="set('sfx', $event)" (change)="audio.play('kick')" /></label>
  `,
  styles: `
    :host { display: grid; gap: .7rem; width: 100%; }
    label { display: grid; grid-template-columns: minmax(9rem, 1fr) 1.4fr; align-items: center; gap: .9rem; font-weight: 700; text-align: left; }
    input { width: 100%; height: 2.2rem; accent-color: var(--gold); cursor: pointer; }
  `,
})
export class VolumeControls {
  protected readonly state = inject(GameStateService);
  protected readonly audio = inject(AudioService);

  protected set(key: 'music' | 'sfx', e: Event): void {
    this.state.updateSettings({ [key]: Number((e.target as HTMLInputElement).value) / 100 });
  }
}
