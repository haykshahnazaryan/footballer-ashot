import type { TranslationKey } from '../i18n/translate';

export interface CareerLevel {
  level: number;
  title: TranslationKey;
  xp: number;
  missions: number;
  unlocks: TranslationKey;
  icon: string;
}

export const CAREER: readonly CareerLevel[] = [
  { level: 1, title: 'career.1', xp: 0, missions: 0, unlocks: 'career.unlock.1', icon: '🌱' },
  { level: 2, title: 'career.2', xp: 200, missions: 3, unlocks: 'career.unlock.2', icon: '⚡' },
  { level: 3, title: 'career.3', xp: 600, missions: 7, unlocks: 'career.unlock.3', icon: '🎯' },
  { level: 4, title: 'career.4', xp: 1200, missions: 12, unlocks: 'career.unlock.4', icon: '🛡️' },
  { level: 5, title: 'career.5', xp: 2200, missions: 19, unlocks: 'career.unlock.5', icon: '🇦🇲' },
  { level: 6, title: 'career.6', xp: 3400, missions: 26, unlocks: 'career.unlock.6', icon: '⭐' },
  { level: 7, title: 'career.7', xp: 4700, missions: 32, unlocks: 'career.unlock.7', icon: '🌍' },
  { level: 8, title: 'career.8', xp: 5800, missions: 37, unlocks: 'career.unlock.8', icon: '👑' },
];
