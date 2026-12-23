import { ChangeDetectionStrategy, Component, ElementRef, computed, effect, inject, input, viewChild } from '@angular/core';
import { drawCharacter, heroLook } from '../../../game/art/rig';
import { ANIM_DEFS, type AnimName } from '../../../game/art/poses';
import { heroOutfit } from '../../../game/art/outfits';
import { kitIdOf } from '../../core/constants/items';
import type { ItemSlot } from '../../core/models/progress';
import { GameStateService } from '../../core/services/game-state.service';
import { HeroAssetService } from '../../core/services/hero-asset.service';
import { LocalizationService } from '../../core/services/localization.service';

/** Ashot in the menus: the personalised picture when there is one, the drawn figure otherwise. */
@Component({
  selector: 'app-hero-view',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (picture(); as src) {
      <img [src]="src" [alt]="name()" draggable="false" />
    } @else if (assets.settled()) {
      <canvas #c role="img" [attr.aria-label]="name()"></canvas>
    }
  `,
  styles: `
    :host { display: block; height: 100%; min-height: 0; }
    img, canvas { display: block; height: 100%; width: 100%; object-fit: contain; object-position: bottom; filter: drop-shadow(0 10px 10px rgb(6 16 44 / .35)); user-select: none; }
  `,
})
export class HeroView {
  /** `portrait` is the big picture for menus; `figure` shows the chosen outfit. */
  readonly kind = input<'portrait' | 'figure'>('figure');
  readonly outfit = input<Record<ItemSlot, string> | null>(null);
  readonly pose = input<AnimName>('idle');

  private readonly state = inject(GameStateService);
  protected readonly assets = inject(HeroAssetService);
  private readonly l10n = inject(LocalizationService);
  private readonly canvas = viewChild<ElementRef<HTMLCanvasElement>>('c');

  private readonly equipped = computed(() => this.outfit() ?? this.state.data().equipped);
  protected readonly name = computed(() => this.l10n.t('app.title'));

  protected readonly picture = computed(() => {
    const pack = this.assets.pack();
    if (!pack || this.pose() !== 'idle') return null;
    const e = this.equipped();
    const plain = e.boots === 'boots-white' && e.socks === 'socks-team' && e.gloves === 'gloves-none' && e.armband === 'armband-none';
    if (!plain) return null;
    if (this.kind() === 'portrait' && e.kit === 'kit-home') return pack.portrait;
    return pack.kits[kitIdOf(e.kit)] ?? null;
  });

  constructor() {
    effect(() => {
      const el = this.canvas()?.nativeElement;
      if (!el) return;
      const pose = this.pose();
      const paint = () => {
        const scale = 6;
        const [w, h] = pose === 'idle' ? [76, 132] : [112, 156];
        el.width = w * scale;
        el.height = h * scale;
        const c = el.getContext('2d');
        if (!c) return;
        c.scale(scale, scale);
        c.translate(w / 2, h - 5);
        drawCharacter(c, ANIM_DEFS[pose].poses[0], heroOutfit(this.equipped()), heroLook(this.assets.pack()));
      };
      paint();
      // The number on the shirt needs the font.
      if (document.fonts?.status === 'loading') void document.fonts.ready.then(paint);
    });
  }
}
