import type { GameSession } from '../../../game/events/session';
import { GameBus } from '../../../game/events/game-bus';
import type { Params, TranslationKey } from '../../core/i18n/translate';
import type { SessionConfig } from '../../core/models/game';
import { CHOICE_TYPES, isChoice, type Category, type ChoiceQuestion, type CollectionQuestion, type Difficulty, type Question } from '../../core/models/question';
import type { AudioService, Sfx } from '../../core/services/audio.service';
import type { GameStateService } from '../../core/services/game-state.service';
import type { HeroAssetService } from '../../core/services/hero-asset.service';
import type { LocalizationService } from '../../core/services/localization.service';
import type { QuestionPicker } from '../../core/services/question-engine';
import type { QuestionService } from '../../core/services/question.service';
import { rivalDifficulty } from '../../core/services/session-builder';
import type { VoiceService } from '../../core/services/voice.service';

/** On the pitch a question has to be readable at a glance, so memory cards stay on the coach board. */
const PITCH_TYPES = CHOICE_TYPES.filter((t) => t !== 'memory');

export interface SessionServices {
  state: GameStateService;
  questions: QuestionService;
  audio: AudioService;
  voice: VoiceService;
  l10n: LocalizationService;
  hero: HeroAssetService;
  reducedMotion: boolean;
}

/** The Angular side of one game session. */
export class AngularSession implements GameSession {
  readonly bus = new GameBus();
  readonly hero: GameSession['hero'];
  readonly reducedMotion: boolean;
  readonly timer: boolean;
  readonly aiDifficulty: Difficulty;
  private turn = Math.floor(Math.random() * 10);

  constructor(readonly config: SessionConfig, private readonly picker: QuestionPicker, private readonly s: SessionServices) {
    const settings = s.state.settings();
    this.hero = { equipped: s.state.data().equipped, pack: s.hero.pack() };
    this.reducedMotion = s.reducedMotion;
    this.timer = settings.timer;
    this.aiDifficulty = rivalDifficulty(config.difficulty, settings.aiDifficulty);
  }

  t(key: TranslationKey, params?: Params): string {
    return this.s.l10n.t(key, params);
  }

  nextChoice(maxOptionLength?: number): ChoiceQuestion {
    const q = this.next({ types: PITCH_TYPES, maxOptionLength });
    if (!q || !isChoice(q)) throw new Error('No question fits this session');
    return q;
  }

  nextCollection(): CollectionQuestion | null {
    const q = this.next({ types: ['object-collection'] });
    return q?.type === 'object-collection' ? q : null;
  }

  /** Any type, for the coach board. */
  nextAny(): Question {
    const kinds = [['matching-pairs', 'ordering'], ['memory'], ['ordering', 'matching-pairs'], PITCH_TYPES] as const;
    const q = this.next({ types: kinds[this.turn % kinds.length] }) ?? this.next({ types: PITCH_TYPES });
    if (!q) throw new Error('No question fits this session');
    return q;
  }

  answer(q: Question, correct: boolean, firstTry: boolean): void {
    this.s.state.answer(q, correct, firstTry);
  }

  sfx(name: Sfx): void {
    this.s.audio.play(name);
  }

  say(text: string): void {
    this.s.voice.say(text);
  }

  /** Subjects take turns; each one has its own difficulty. */
  private next(filter: { types: readonly Question['type'][]; maxOptionLength?: number }): Question | null {
    const all = this.config.categories ?? [];
    for (let i = 0; i < all.length; i++) {
      const category: Category = all[this.turn++ % all.length];
      const q = this.picker.next({ ...filter, categories: [category], difficulty: this.s.questions.difficultyFor(category, this.config.difficulty) });
      if (q) return q;
    }
    return null;
  }
}
