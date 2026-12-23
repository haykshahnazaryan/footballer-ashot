export const CATEGORIES = [
  'mathematics', 'logic', 'armenian', 'football', 'armenia',
  'nature', 'space', 'general', 'memory', 'visual',
] as const;
export type Category = (typeof CATEGORIES)[number];

export const DIFFICULTIES = ['easy', 'medium', 'hard'] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];

export const CHOICE_TYPES = [
  'single-choice', 'true-false', 'missing-letter', 'missing-number', 'picture', 'football-target', 'memory',
] as const;
export type ChoiceType = (typeof CHOICE_TYPES)[number];
export type QuestionType = ChoiceType | 'matching-pairs' | 'ordering' | 'object-collection';

interface QuestionBase {
  id: string;
  category: Category;
  difficulty: Difficulty;
  question: string;
  explanation: string;
  hint: string;
  points: number;
  coins: number;
  /** Emoji or symbols shown large under the question. */
  visual?: string;
}

export interface ChoiceQuestion extends QuestionBase {
  type: ChoiceType;
  options: string[];
  correctAnswerIndex: number;
  /** Arithmetic expression that must equal the correct option; checked by the tests. */
  verify?: string;
  /** For `memory`: shown first, then hidden before the question appears. */
  stimulus?: string[];
}

/** Drag or tap: connect every left item with its right partner. */
export interface MatchingQuestion extends QuestionBase {
  type: 'matching-pairs';
  pairs: [string, string][];
}

/** Drag or tap: put the items into this order. */
export interface OrderingQuestion extends QuestionBase {
  type: 'ordering';
  sequence: string[];
}

/** Collect these objects on the pitch, in order. `decoys` are wrong objects lying around. */
export interface CollectionQuestion extends QuestionBase {
  type: 'object-collection';
  sequence: string[];
  decoys: string[];
}

export type Question = ChoiceQuestion | MatchingQuestion | OrderingQuestion | CollectionQuestion;

export function isChoice(q: Question): q is ChoiceQuestion {
  return (CHOICE_TYPES as readonly string[]).includes(q.type);
}

export interface QuestionFilter {
  categories?: readonly Category[];
  types?: readonly QuestionType[];
  difficulty?: Difficulty;
  /** Longest option allowed, so the answer fits on a goal target. */
  maxOptionLength?: number;
}
