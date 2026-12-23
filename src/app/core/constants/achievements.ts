import type { TranslationKey } from '../i18n/translate';
import type { SaveData } from '../models/progress';
import { careerLevel } from '../services/career-rules';

export interface Achievement {
  id: string;
  icon: string;
  goal: number;
  progress: (s: SaveData) => number;
}

const correctIn = (s: SaveData, ...cats: (keyof SaveData['performance'])[]): number =>
  cats.reduce((n, c) => n + Object.values(s.performance[c] ?? {}).reduce((a, d) => a + (d?.correct ?? 0), 0), 0);

export const ACHIEVEMENTS: readonly Achievement[] = [
  { id: 'first-goal', icon: '⚽', goal: 1, progress: (s) => s.counters.goals },
  { id: 'goal-king', icon: '👑', goal: 100, progress: (s) => s.counters.goals },
  { id: 'math-master', icon: '🧮', goal: 40, progress: (s) => correctIn(s, 'mathematics') },
  { id: 'logic-king', icon: '🧩', goal: 25, progress: (s) => correctIn(s, 'logic', 'visual') },
  { id: 'armenian-expert', icon: '📖', goal: 25, progress: (s) => correctIn(s, 'armenian') },
  { id: 'armenia-explorer', icon: '🏔️', goal: 9, progress: (s) => s.cities.length },
  { id: 'great-memory', icon: '🧠', goal: 15, progress: (s) => s.counters.memoryRounds },
  { id: 'football-scholar', icon: '🎓', goal: 25, progress: (s) => correctIn(s, 'football') },
  { id: 'stargazer', icon: '🚀', goal: 15, progress: (s) => correctIn(s, 'space', 'nature') },
  { id: 'safe-hands', icon: '🧤', goal: 15, progress: (s) => s.counters.saves },
  { id: 'captain', icon: '🛡️', goal: 4, progress: (s) => careerLevel(s) },
  { id: 'unbeaten', icon: '🔥', goal: 5, progress: (s) => s.counters.winStreak },
  { id: 'star-collector', icon: '⭐', goal: 60, progress: (s) => s.stars },
  { id: 'trophy-cabinet', icon: '🏆', goal: 3, progress: (s) => s.trophies.length },
  { id: 'legend', icon: '🌟', goal: 1, progress: (s) => (s.trophies.includes('cup-legend') ? 1 : 0) },
];

export const achievementTitle = (id: string): TranslationKey => `achievement.${id}` as TranslationKey;
export const achievementText = (id: string): TranslationKey => `achievement.${id}.text` as TranslationKey;
