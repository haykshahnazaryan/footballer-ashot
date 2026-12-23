import { Pipe, inject, type PipeTransform } from '@angular/core';
import type { Params, TranslationKey } from '../../core/i18n/translate';
import { LocalizationService } from '../../core/services/localization.service';

/** `{{ 'menu.start' | t }}`. Impure, because a changed player name changes the text. */
@Pipe({ name: 't', pure: false })
export class TPipe implements PipeTransform {
  private readonly l10n = inject(LocalizationService);

  transform(key: TranslationKey, params?: Params): string {
    return this.l10n.t(key, params);
  }
}
