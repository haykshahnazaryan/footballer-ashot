import { Directive, inject } from '@angular/core';
import { AudioService } from '../../core/services/audio.service';

/** Every game button clicks. */
@Directive({ selector: 'button[appTap], a[appTap]', host: { '(click)': 'audio.play("click")' } })
export class TapSoundDirective {
  protected readonly audio = inject(AudioService);
}
