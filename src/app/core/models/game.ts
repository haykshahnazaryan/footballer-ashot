import type { Category, Difficulty } from './question';

export const GAME_MODES = [
  'academy', 'math-penalty', 'logic-dribble', 'letters', 'football-quiz',
  'memory', 'quick', 'armenia', 'coach', 'match', 'shootout',
] as const;
export type GameMode = (typeof GAME_MODES)[number];

export type StadiumId = 'academy' | 'yerevan' | 'armenia' | 'europe' | 'world' | 'legend';

export const CITY_IDS = ['yerevan', 'gyumri', 'vanadzor', 'sevan', 'dilijan', 'goris', 'kapan', 'garni', 'tatev'] as const;
export type CityId = (typeof CITY_IDS)[number];

export interface TeamInfo {
  id: string;
  name: string;
  shirt: string;
  trim: string;
  shorts: string;
}

/** Everything a scene needs to know to start; built by Angular, read by Phaser. */
export interface SessionConfig {
  mode: GameMode;
  title: string;
  stadium: StadiumId;
  difficulty: Difficulty;
  /** Questions or rounds in the session. */
  rounds: number;
  categories?: Category[];
  missionId?: string;
  tournamentId?: string;
  tournamentRound?: number;
  city?: CityId;
  opponent?: TeamInfo;
  /** Outfield players per side in a match. */
  teamSize?: 1 | 2 | 3;
  halfSeconds?: number;
}

export interface SessionResult {
  mode: GameMode;
  completed: boolean;
  won: boolean;
  goals: number;
  conceded: number;
  correct: number;
  answered: number;
  saves: number;
  passes: number;
  coinsCollected: number;
}

export function emptyResult(mode: GameMode): SessionResult {
  return { mode, completed: false, won: false, goals: 0, conceded: 0, correct: 0, answered: 0, saves: 0, passes: 0, coinsCollected: 0 };
}
