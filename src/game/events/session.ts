import type { Params, TranslationKey } from '../../app/core/i18n/translate';
import type { SessionConfig } from '../../app/core/models/game';
import type { ChoiceQuestion, CollectionQuestion, Difficulty, Question } from '../../app/core/models/question';
import type { Sfx } from '../../app/core/services/audio.service';
import type { HeroPack } from '../art/hero-pack';
import type { Equipped } from '../art/outfits';
import type { GameBus } from './game-bus';

/** What the scenes may ask of the application. Angular implements it; scenes know nothing about Angular. */
export interface GameSession {
  readonly config: SessionConfig;
  readonly bus: GameBus;
  readonly hero: { equipped: Equipped; pack: HeroPack | null };
  readonly reducedMotion: boolean;
  /** Optional countdowns; off by default. */
  readonly timer: boolean;
  readonly aiDifficulty: Difficulty;
  t(key: TranslationKey, params?: Params): string;
  nextChoice(maxOptionLength?: number): ChoiceQuestion;
  nextCollection(): CollectionQuestion | null;
  answer(q: Question, correct: boolean, firstTry: boolean): void;
  sfx(name: Sfx): void;
  say(text: string): void;
}

export const SESSION_KEY = 'session';
