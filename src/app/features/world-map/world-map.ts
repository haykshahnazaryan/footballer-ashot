import { ChangeDetectionStrategy, Component, computed, inject, linkedSignal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TOURNAMENT_BY_ID, WORLDS, type Mission } from '../../core/constants/worlds';
import { isMissionOpen } from '../../core/services/career-rules';
import { GameStateService } from '../../core/services/game-state.service';
import { LocalizationService } from '../../core/services/localization.service';
import { Page } from '../../shared/components/page';
import { TapSoundDirective } from '../../shared/directives/tap-sound.directive';
import { TPipe } from '../../shared/pipes/t.pipe';

/** Where the cities stand on the map of Armenia, in percent. */
const PLACES: Record<string, [number, number]> = {
  gyumri: [15, 26], vanadzor: [34, 18], dilijan: [51, 23], sevan: [60, 42], yerevan: [31, 50], garni: [48, 61], goris: [86, 71], tatev: [70, 80], kapan: [88, 91],
};

@Component({
  selector: 'app-world-map',
  imports: [Page, TPipe, RouterLink, TapSoundDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './world-map.html',
  styleUrl: './world-map.scss',
})
export class WorldMap {
  protected readonly state = inject(GameStateService);
  protected readonly l10n = inject(LocalizationService);
  protected readonly places = PLACES;

  protected readonly worlds = computed(() => {
    const s = this.state.data();
    return WORLDS.map((w) => ({
      ...w,
      open: s.unlockedWorlds.includes(w.id),
      done: w.missions.filter((m) => s.missions[m.id]).length,
      items: w.missions.map((m) => ({ ...m, open: isMissionOpen(s, w, m), stars: s.missions[m.id]?.stars ?? 0, needLevel: this.levelFor(m) })),
    }));
  });
  /** Opens at the newest world; the child can look at any other. */
  protected readonly selected = linkedSignal(() => this.state.data().unlockedWorlds.at(-1) ?? 'academy');
  protected readonly world = computed(() => this.worlds().find((w) => w.id === this.selected()) ?? this.worlds()[0]);

  private levelFor(m: Mission): number {
    const need = m.tournament ? (TOURNAMENT_BY_ID.get(m.tournament)?.level ?? 1) : 1;
    return need > this.state.level() ? need : 0;
  }
}
