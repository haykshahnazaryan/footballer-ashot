import { CATEGORIES, DIFFICULTIES, type Category, type Difficulty } from '../../core/models/question';
import type { SaveData, Score } from '../../core/models/progress';

export interface Row<T extends string> extends Score { key: T; share: number | null }

const add = (a: Score, b?: Score): Score => ({ answered: a.answered + (b?.answered ?? 0), correct: a.correct + (b?.correct ?? 0) });
const row = <T extends string>(key: T, s: Score): Row<T> => ({ key, ...s, share: s.answered ? s.correct / s.answered : null });

export const bySubject = (s: SaveData): Row<Category>[] =>
  CATEGORIES.map((c) => row(c, DIFFICULTIES.reduce<Score>((n, d) => add(n, s.performance[c]?.[d]), { answered: 0, correct: 0 })));

export const byDifficulty = (s: SaveData): Row<Difficulty>[] =>
  DIFFICULTIES.map((d) => row(d, CATEGORIES.reduce<Score>((n, c) => add(n, s.performance[c]?.[d]), { answered: 0, correct: 0 })));

export const mostMissed = (s: SaveData, limit = 6): { id: string; times: number }[] =>
  Object.entries(s.missed).map(([id, times]) => ({ id, times })).sort((a, b) => b.times - a.times).slice(0, limit);
