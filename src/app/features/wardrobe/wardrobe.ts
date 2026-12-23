import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { ITEMS, type ShopItem } from '../../core/constants/items';
import type { ItemSlot } from '../../core/models/progress';
import type { TranslationKey } from '../../core/i18n/translate';
import { AudioService } from '../../core/services/audio.service';
import { GameStateService } from '../../core/services/game-state.service';
import { LocalizationService } from '../../core/services/localization.service';
import { HeroView } from '../../shared/components/hero-view';
import { Page } from '../../shared/components/page';
import { TapSoundDirective } from '../../shared/directives/tap-sound.directive';
import { TPipe } from '../../shared/pipes/t.pipe';

const SLOTS: { slot: ItemSlot; icon: string }[] = [
  { slot: 'kit', icon: '👕' }, { slot: 'ball', icon: '⚽' }, { slot: 'boots', icon: '👟' }, { slot: 'socks', icon: '🧦' },
  { slot: 'gloves', icon: '🧤' }, { slot: 'armband', icon: '💪' }, { slot: 'decoration', icon: '🎈' },
];

/** «Իմ հերոսը»: tapping an item tries it on; buying costs coins earned in the game only. */
@Component({
  selector: 'app-wardrobe',
  imports: [Page, HeroView, TPipe, TapSoundDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-page [heading]="l10n.t('hero.title')">
      <div class="layout">
        <div class="mirror">
          <app-hero-view [outfit]="preview()" />
          <p><b>{{ state.data().profile.firstName }}</b> · {{ 'hero.number' | t }}</p>
        </div>
        <section class="panel">
          <div class="tabs" role="tablist">
            @for (s of slots; track s.slot) {
              <button appTap type="button" role="tab" [attr.aria-selected]="s.slot === slot()" [class.on]="s.slot === slot()" (click)="open(s.slot)"><span>{{ s.icon }}</span>{{ slotKey(s.slot) | t }}</button>
            }
          </div>
          <div class="items">
            @for (i of items(); track i.id) {
              <button type="button" class="item" [class.on]="i.id === chosen()" [class.worn]="i.worn" [attr.data-testid]="i.id" [attr.aria-pressed]="i.id === chosen()" (click)="tryOn(i.id)">
                @if (i.slot === 'kit') { <span class="fig"><app-hero-view [outfit]="with(i.id)" /></span> }
                @else { <span class="swatch" [class]="i.slot" [class.none]="!i.color" [style.--a]="i.color || '#8794b5'" [style.--b]="i.accent || i.color || '#8794b5'"></span> }
                <b>{{ i.name | t }}</b>
                <small>{{ i.label }}@if (i.status === 'ok') { <i class="coin"></i> }</small>
              </button>
            }
          </div>
          @if (current(); as i) {
            <div class="act">
              @switch (i.status) {
                @case ('owned') {
                  @if (i.worn) { <p class="ok">✓ {{ 'hero.worn' | t }}</p> } @else { <button appTap type="button" class="btn big green" data-testid="wear" (click)="wear(i.id)">{{ 'hero.wear' | t }}</button> }
                }
                @case ('ok') { <button type="button" class="btn big" data-testid="buy" (click)="buy(i.id)">{{ 'hero.buy' | t }} · {{ i.price }} <i class="coin"></i></button> }
                @default { <p>🔒 {{ i.label }}</p> }
              }
            </div>
          }
        </section>
      </div>
    </app-page>
  `,
  styles: `
    .layout { display: grid; grid-template-columns: minmax(0, 24rem) minmax(0, 44rem); justify-content: center; gap: 1.2rem; min-height: 100%; }
    .mirror { display: grid; grid-template-rows: minmax(0, 1fr) auto; height: min(74dvh, 44rem); position: sticky; top: 0; text-align: center; } .mirror p { justify-self: center; margin-top: .5rem; padding: .3rem 1.2rem; border-radius: 99px; background: rgb(13 31 79 / .88); border: 2px solid var(--line); }
    section { display: grid; grid-template-rows: auto 1fr auto; gap: .9rem; padding: 1rem; align-self: start; }
    .tabs { display: flex; flex-wrap: wrap; gap: .4rem; } .tabs button { flex: 1 0 auto; display: grid; justify-items: center; min-height: 3.4rem; padding: .3rem .6rem; border: 0; border-radius: .9rem; background: rgb(255 255 255 / .1); font-size: .78rem; font-weight: 700; cursor: pointer; } .tabs span { font-size: 1.35rem; line-height: 1.2; } .tabs .on { background: var(--gold); color: #3b2000; }
    .items { display: grid; grid-template-columns: repeat(auto-fill, minmax(8.6rem, 1fr)); gap: .7rem; }
    .item { display: grid; justify-items: center; align-content: end; gap: .2rem; padding: .7rem .4rem; border-radius: 1.1rem; border: 4px solid transparent; background: linear-gradient(180deg, #9cc4f5, #6d9fe0); color: var(--navy); cursor: pointer; line-height: 1.2; } .item.on { border-color: #fff; box-shadow: 0 0 0 4px var(--gold); } .item.worn { background: linear-gradient(180deg, #c8f08a, #86c93f); }
    .item b { font-size: .92rem; } .item small { font-weight: 700; font-size: .8rem; min-height: 1.2em; } .coin { display: inline-block; width: 1.05em; height: 1.05em; vertical-align: -.15em; margin-left: .25em; border-radius: 50%; background: radial-gradient(circle at 35% 30%, #fff0a0, #ffc928 55%, #e08a0a); box-shadow: inset 0 0 0 2px #c07c05; } .fig { height: 8.5rem; width: 100%; }
    .swatch { width: 4.4rem; height: 4.4rem; border-radius: 1rem; background: linear-gradient(135deg, var(--a) 55%, var(--b) 55%); border: 4px solid #fff; box-shadow: 0 4px 8px rgb(6 14 40 / .3); } .swatch.ball { border-radius: 50%; } .swatch.boots { border-radius: 1.8rem 2.2rem .6rem .6rem; height: 2.9rem; margin-block: .75rem; } .swatch.socks { width: 2.6rem; border-radius: .5rem .5rem 1.2rem 1.2rem; background: linear-gradient(180deg, var(--b) 24%, var(--a) 24%); } .swatch.armband { height: 1.9rem; margin-block: 1.25rem; border-radius: .4rem; } .swatch.none { background: repeating-linear-gradient(45deg, #dfe8fa 0 8px, #b9c9ea 8px 16px); }
    .act { display: grid; justify-items: center; min-height: 4.2rem; align-items: center; font-weight: 900; font-size: 1.1rem; } .ok { color: #9af0b4; }
    @media (max-width: 820px) and (orientation: portrait) { .layout { grid-template-columns: 1fr; min-height: 0; } .mirror { height: 32dvh; position: static; } }
    @media (max-height: 480px) { .layout { grid-template-columns: 12rem minmax(0, 1fr); } .fig { height: 5.5rem; } }
  `,
})
export class WardrobePage {
  protected readonly state = inject(GameStateService);
  protected readonly l10n = inject(LocalizationService);
  private readonly audio = inject(AudioService);
  protected readonly slots = SLOTS;
  protected readonly slot = signal<ItemSlot>('kit');
  protected readonly chosen = signal(this.state.data().equipped.kit);

  protected readonly preview = computed(() => ({ ...this.state.data().equipped, [this.slot()]: this.chosen() }));
  protected readonly items = computed(() => {
    const s = this.state.data();
    return ITEMS.filter((i) => i.slot === this.slot()).map((i) => {
      const status = this.state.canBuy(i.id);
      const worn = s.equipped[i.slot] === i.id;
      return { ...i, status, worn, label: this.label(i, status, worn) };
    });
  });
  protected readonly current = computed(() => this.items().find((i) => i.id === this.chosen()));

  protected slotKey(s: ItemSlot): TranslationKey {
    return `slot.${s}`;
  }
  protected open(s: ItemSlot): void {
    this.slot.set(s);
    this.chosen.set(this.state.data().equipped[s]);
  }
  protected with(id: string) {
    return { ...this.state.data().equipped, kit: id };
  }
  protected tryOn(id: string): void {
    this.audio.play('click');
    this.chosen.set(id);
  }
  protected wear(id: string): void {
    this.state.equip(id);
  }
  protected buy(id: string): void {
    if (this.state.buy(id)) this.audio.play('achievement');
  }

  private label(i: ShopItem, status: ReturnType<GameStateService['canBuy']>, worn: boolean): string {
    switch (status) {
      case 'owned': return worn ? this.l10n.t('hero.worn') : '';
      case 'trophy': return this.l10n.t('hero.needTrophy');
      case 'level': return this.l10n.t('hero.needLevel', { n: i.level });
      case 'coins': return this.l10n.t('hero.needCoins', { n: i.price - this.state.data().coins });
      default: return String(i.price);
    }
  }
}
