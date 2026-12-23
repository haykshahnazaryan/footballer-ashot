import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ALL_MISSIONS } from '../../core/constants/worlds';
import type { TranslationKey } from '../../core/i18n/translate';
import type { DifficultySetting } from '../../core/models/progress';
import { DIFFICULTIES, isChoice, type Difficulty, type Question } from '../../core/models/question';
import { levelInfo } from '../../core/services/career-rules';
import { GameStateService } from '../../core/services/game-state.service';
import { HeroAssetService } from '../../core/services/hero-asset.service';
import { LocalizationService } from '../../core/services/localization.service';
import { localDate } from '../../core/services/play-time.service';
import { QuestionService } from '../../core/services/question.service';
import { Modal } from '../../shared/components/modal';
import { VolumeControls } from '../../shared/components/volume-controls';
import { TPipe } from '../../shared/pipes/t.pipe';
import { byDifficulty, bySubject, mostMissed } from './stats';

/** A calm, light page for adults, opened with a small sum a seven-year-old rarely knows by heart. */
@Component({
  selector: 'app-parent-dashboard',
  imports: [TPipe, RouterLink, VolumeControls, Modal],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './parent-dashboard.html',
  styleUrl: './parent-dashboard.scss',
})
export class ParentDashboard {
  protected readonly state = inject(GameStateService);
  protected readonly hero = inject(HeroAssetService);
  private readonly l10n = inject(LocalizationService);
  private readonly questions = inject(QuestionService);

  protected readonly sum = { a: 12 + Math.floor(Math.random() * 7), b: 3 + Math.floor(Math.random() * 6) };
  protected readonly open = signal(false);
  protected readonly gateWrong = signal(false);
  protected readonly asking = signal(false);
  protected readonly note = signal<{ at: 'data' | 'hero' | 'profile'; key: TranslationKey } | null>(null);
  private readonly bank = signal<Map<string, Question>>(new Map());

  protected readonly totalMissions = ALL_MISSIONS.length;
  protected readonly title = computed(() => levelInfo(this.state.level()).title);
  protected readonly subjects = computed(() => bySubject(this.state.data()));
  protected readonly levels = computed(() => byDifficulty(this.state.data()));
  protected readonly accuracy = computed(() => {
    const c = this.state.data().counters;
    return c.answered ? Math.round((c.correct / c.answered) * 100) : null;
  });
  protected readonly missed = computed(() =>
    mostMissed(this.state.data()).flatMap((m) => {
      const q = this.bank().get(m.id);
      return q ? [{ ...m, question: q.question, answer: isChoice(q) ? q.options[q.correctAnswerIndex] : q.explanation }] : [];
    }),
  );
  protected readonly playTime = computed(() => this.time(this.state.data().counters.playSeconds));
  protected readonly today = computed(() => {
    const t = this.state.data().today;
    return this.time(t.date === localDate() ? t.seconds : 0);
  });

  protected readonly difficulties: DifficultySetting[] = ['auto', ...DIFFICULTIES];
  protected readonly rivals = DIFFICULTIES;
  protected readonly limits = [0, 15, 30, 45, 60, 90];

  constructor() {
    effect(() => {
      if (this.open() && !this.bank().size) void this.questions.load().then((l) => this.bank.set(new Map(l.map((q) => [q.id, q])))).catch(() => undefined);
    });
  }

  protected enter(e: Event, value: string): void {
    e.preventDefault();
    if (Number(value) === this.sum.a * this.sum.b) this.open.set(true);
    else this.gateWrong.set(true);
  }

  protected percent(share: number | null): string {
    return share === null ? '—' : `${Math.round(share * 100)}%`;
  }
  protected categoryKey(c: string): TranslationKey {
    return `category.${c}` as TranslationKey;
  }
  protected difficultyKey(d: string): TranslationKey {
    return (d === 'auto' ? 'parents.auto' : `difficulty.${d}`) as TranslationKey;
  }
  protected adaptive(c: string): TranslationKey {
    const a = this.state.data().adaptive[c as keyof ReturnType<typeof this.state.data>['adaptive']];
    return `difficulty.${DIFFICULTIES[a?.level ?? 0]}` as TranslationKey;
  }

  protected setDifficulty(v: string): void {
    this.state.updateSettings({ difficulty: v as DifficultySetting });
  }
  protected setRivals(v: string): void {
    this.state.updateSettings({ aiDifficulty: v as Difficulty });
  }
  protected setLimit(v: string): void {
    this.state.updateSettings({ playLimit: Number(v) });
  }
  protected saveProfile(e: Event, first: string, last: string): void {
    e.preventDefault();
    this.state.setProfile(first, last);
    this.note.set({ at: 'profile', key: 'parents.saved' });
  }

  protected exportSave(): void {
    const url = URL.createObjectURL(new Blob([this.state.exportText()], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `footballer-ashot-${localDate()}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  protected async importSave(e: Event): Promise<void> {
    const file = takeFile(e);
    if (!file) return;
    const ok = file.size < 3_000_000 && this.state.importText(await file.text());
    this.note.set({ at: 'data', key: ok ? 'parents.imported' : 'parents.importBad' });
  }

  protected async importHero(e: Event): Promise<void> {
    const file = takeFile(e);
    if (file) this.note.set({ at: 'hero', key: (await this.hero.import(file)) ? 'parents.avatarDone' : 'parents.avatarBad' });
  }

  protected reset(): void {
    this.state.reset();
    this.asking.set(false);
  }

  private time(seconds: number): string {
    const m = Math.round(seconds / 60);
    return m < 60 ? this.l10n.t('common.minutes', { n: m }) : this.l10n.t('common.hours', { h: Math.floor(m / 60), m: m % 60 });
  }
}

/** Clears the field, so the same file can be chosen twice. */
function takeFile(e: Event): File | undefined {
  const input = e.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  return file;
}
