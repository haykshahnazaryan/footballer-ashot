import type { Difficulty } from '../models/question';

/** Tune the whole economy here. Rewards are only ever added, never taken away. */
export const REWARDS = {
  correctAnswer: { xp: 10, coins: 5 },
  difficultyBonus: { easy: 1, medium: 1.5, hard: 2 } satisfies Record<Difficulty, number>,
  secondTry: 0.5,
  goal: { xp: 5, coins: 10 },
  save: { xp: 5, coins: 5 },
  coinPickup: { xp: 0, coins: 1 },
  training: { xp: 20, coins: 25 },
  mission: { xp: 40, coins: 50 },
  matchWin: { xp: 50, coins: 40 },
  matchPlayed: { xp: 20, coins: 15 },
  championship: { xp: 150, coins: 100 },
  /** Share of correct answers needed for the second and the third star. */
  stars: { two: 0.6, three: 0.9 },
} as const;

export interface Reward { xp: number; coins: number }
