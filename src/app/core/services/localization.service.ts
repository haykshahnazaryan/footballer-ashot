import { Injectable, inject } from '@angular/core';
import { translate, vocative, type Params, type TranslationKey } from '../i18n/translate';
import { GameStateService } from './game-state.service';

@Injectable({ providedIn: 'root' })
export class LocalizationService {
  private readonly state = inject(GameStateService);
  readonly locale = 'hy-AM';

  /** Fills `{name}` and the calling form `{call}` with the player's first name everywhere. */
  t(key: TranslationKey, params?: Params): string {
    const name = this.state.data().profile.firstName;
    return translate(key, { name, call: vocative(name), ...params });
  }
}
