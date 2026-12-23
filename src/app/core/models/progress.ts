import type { Category, Difficulty } from './question';

export const SAVE_VERSION = 2;

export type DifficultySetting = 'auto' | Difficulty;
export type MotionSetting = 'auto' | 'reduced' | 'full';

export interface Settings {
  music: number;
  sfx: number;
  voice: boolean;
  timer: boolean;
  motion: MotionSetting;
  largeText: boolean;
  difficulty: DifficultySetting;
  aiDifficulty: Difficulty;
  /** Minutes per day; 0 means no limit. */
  playLimit: number;
}

export type ItemSlot = 'kit' | 'ball' | 'boots' | 'socks' | 'gloves' | 'armband' | 'decoration';

export interface Score { answered: number; correct: number }
export interface MissionRecord { stars: number; plays: number; completedAt: string }
export interface AdaptiveState { level: 0 | 1 | 2; right: number; wrong: number }
export interface HistoryEntry { id: string; ok: boolean; at: number }

export interface Counters {
  goals: number; saves: number; passes: number;
  matchesPlayed: number; matchesWon: number; winStreak: number;
  answered: number; correct: number; memoryRounds: number;
  coinsEarned: number; playSeconds: number; sessions: number;
}

export interface SaveData {
  version: typeof SAVE_VERSION;
  profile: { firstName: string; lastName: string; number: number };
  xp: number;
  coins: number;
  stars: number;
  trophies: string[];
  missions: Record<string, MissionRecord>;
  unlockedWorlds: string[];
  cities: string[];
  owned: string[];
  equipped: Record<ItemSlot, string>;
  achievements: Record<string, string>;
  counters: Counters;
  history: HistoryEntry[];
  performance: Partial<Record<Category, Partial<Record<Difficulty, Score>>>>;
  missed: Record<string, number>;
  adaptive: Partial<Record<Category, AdaptiveState>>;
  tournaments: Record<string, number>;
  settings: Settings;
  today: { date: string; seconds: number };
}
