import type { TranslationKey } from '../i18n/translate';
import type { CityId, GameMode, StadiumId } from '../models/game';
import type { Category, Difficulty } from '../models/question';
import type { TeamId } from './teams';

export interface Mission {
  id: string;
  title: TranslationKey;
  mode: GameMode;
  difficulty: Difficulty;
  rounds: number;
  icon: string;
  categories?: Category[];
  city?: CityId;
  opponent?: TeamId;
  teamSize?: 1 | 2 | 3;
  /** The mission is finished by winning this cup. */
  tournament?: string;
}

export interface World {
  id: string;
  title: TranslationKey;
  text: TranslationKey;
  stadium: StadiumId;
  color: string;
  icon: string;
  missions: Mission[];
}

export interface Tournament {
  id: string;
  title: TranslationKey;
  stadium: StadiumId;
  level: number;
  difficulty: Difficulty;
  teamSize: 1 | 2 | 3;
  opponents: TeamId[];
  trophy: string;
}

export const TOURNAMENTS: readonly Tournament[] = [
  { id: 'cup-academy', title: 'cup.academy', stadium: 'academy', level: 1, difficulty: 'easy', teamSize: 1, opponents: ['sparks', 'swallows'], trophy: '🏅' },
  { id: 'cup-yerevan', title: 'cup.yerevan', stadium: 'yerevan', level: 2, difficulty: 'easy', teamSize: 2, opponents: ['fountains', 'tuff'], trophy: '🥉' },
  { id: 'cup-armenia', title: 'cup.armenia', stadium: 'armenia', level: 4, difficulty: 'medium', teamSize: 2, opponents: ['leopards', 'waves', 'eagles'], trophy: '🥈' },
  { id: 'cup-europe', title: 'cup.europe', stadium: 'europe', level: 5, difficulty: 'medium', teamSize: 3, opponents: ['foxes', 'gondolas', 'knights'], trophy: '🥇' },
  { id: 'cup-world', title: 'cup.world', stadium: 'world', level: 6, difficulty: 'hard', teamSize: 3, opponents: ['kangaroos', 'pharaohs', 'comets', 'toucans'], trophy: '🏆' },
  { id: 'cup-legend', title: 'cup.legend', stadium: 'legend', level: 7, difficulty: 'hard', teamSize: 3, opponents: ['dragons', 'titans', 'legends'], trophy: '👑' },
];

const m = (id: string, title: TranslationKey, mode: GameMode, difficulty: Difficulty, rounds: number, icon: string, extra: Partial<Mission> = {}): Mission =>
  ({ id, title, mode, difficulty, rounds, icon, ...extra });

const city = (id: CityId, difficulty: Difficulty): Mission =>
  m(`armenia-${id}`, `city.${id}`, 'armenia', difficulty, 4, '🏔️', { city: id, categories: ['armenia', 'nature', 'general'] });

export const WORLDS: readonly World[] = [
  {
    id: 'academy', title: 'world.academy', text: 'world.academy.text', stadium: 'academy', color: '#33b864', icon: '🏫',
    missions: [
      m('academy-basics', 'mission.basics', 'academy', 'easy', 5, '👟'),
      m('academy-penalty', 'mission.firstPenalties', 'math-penalty', 'easy', 5, '🥅', { categories: ['mathematics'] }),
      m('academy-gates', 'mission.firstGates', 'logic-dribble', 'easy', 4, '🚩', { categories: ['logic', 'visual'] }),
      m('academy-match', 'mission.firstMatch', 'match', 'easy', 2, '⚽', { opponent: 'sparks', teamSize: 1 }),
      m('academy-cup', 'cup.academy', 'match', 'easy', 2, '🏅', { tournament: 'cup-academy' }),
    ],
  },
  {
    id: 'yerevan', title: 'world.yerevan', text: 'world.yerevan.text', stadium: 'yerevan', color: '#e98aa0', icon: '🏛️',
    missions: [
      m('yerevan-letters', 'mission.letters', 'letters', 'easy', 5, '🔤', { categories: ['armenian'] }),
      m('yerevan-memory', 'mission.memory', 'memory', 'easy', 4, '🧠'),
      m('yerevan-logic', 'mission.logic', 'logic-dribble', 'medium', 5, '🧩', { categories: ['logic', 'visual'] }),
      m('yerevan-quiz', 'mission.freeKicks', 'football-quiz', 'easy', 5, '📋', { categories: ['football'] }),
      m('yerevan-shootout', 'mission.shootout', 'shootout', 'easy', 5, '🧤', { opponent: 'fountains' }),
      m('yerevan-cup', 'cup.yerevan', 'match', 'easy', 2, '🥉', { tournament: 'cup-yerevan' }),
    ],
  },
  {
    id: 'armenia', title: 'world.armenia', text: 'world.armenia.text', stadium: 'armenia', color: '#f59a1b', icon: '🇦🇲',
    missions: [
      city('yerevan', 'easy'), city('gyumri', 'easy'), city('vanadzor', 'easy'),
      city('sevan', 'medium'), city('dilijan', 'medium'), city('garni', 'medium'),
      city('goris', 'medium'), city('kapan', 'medium'), city('tatev', 'medium'),
      m('armenia-cup', 'cup.armenia', 'match', 'medium', 2, '🥈', { tournament: 'cup-armenia' }),
    ],
  },
  {
    id: 'europe', title: 'world.europe', text: 'world.europe.text', stadium: 'europe', color: '#4a7dff', icon: '🏰',
    missions: [
      m('europe-math', 'mission.mathMedium', 'math-penalty', 'medium', 6, '➗', { categories: ['mathematics'] }),
      m('europe-quick', 'mission.quick', 'quick', 'medium', 6, '⚡', { categories: ['mathematics', 'general', 'logic'] }),
      m('europe-coach', 'mission.coach', 'coach', 'medium', 6, '📐'),
      m('europe-letters', 'mission.words', 'letters', 'medium', 5, '📚', { categories: ['armenian'] }),
      m('europe-match', 'mission.bigMatch', 'match', 'medium', 2, '⚽', { opponent: 'foxes', teamSize: 2 }),
      m('europe-cup', 'cup.europe', 'match', 'medium', 2, '🥇', { tournament: 'cup-europe' }),
    ],
  },
  {
    id: 'world', title: 'world.world', text: 'world.world.text', stadium: 'world', color: '#7c5cff', icon: '🌍',
    missions: [
      m('world-quiz', 'mission.experts', 'football-quiz', 'medium', 6, '🎓', { categories: ['football'] }),
      m('world-space', 'mission.space', 'quick', 'medium', 6, '🚀', { categories: ['space', 'nature'] }),
      m('world-memory', 'mission.memoryHard', 'memory', 'hard', 5, '🧠'),
      m('world-logic', 'mission.logicHard', 'logic-dribble', 'hard', 5, '🧩', { categories: ['logic', 'visual', 'mathematics'] }),
      m('world-shootout', 'mission.shootoutHard', 'shootout', 'medium', 5, '🧤', { opponent: 'pharaohs' }),
      m('world-cup', 'cup.world', 'match', 'hard', 2, '🏆', { tournament: 'cup-world' }),
    ],
  },
  {
    id: 'legend', title: 'world.legend', text: 'world.legend.text', stadium: 'legend', color: '#e8b21e', icon: '👑',
    missions: [
      m('legend-math', 'mission.mathHard', 'math-penalty', 'hard', 7, '🧮', { categories: ['mathematics'] }),
      m('legend-coach', 'mission.coachHard', 'coach', 'hard', 7, '📐'),
      m('legend-mixed', 'mission.mixed', 'quick', 'hard', 8, '🌟', { categories: ['mathematics', 'logic', 'football', 'armenia', 'nature', 'space', 'general'] }),
      m('legend-match', 'mission.legendMatch', 'match', 'hard', 2, '⚽', { opponent: 'titans', teamSize: 3 }),
      m('legend-cup', 'cup.legend', 'match', 'hard', 2, '👑', { tournament: 'cup-legend' }),
    ],
  },
];

export const ALL_MISSIONS: readonly Mission[] = WORLDS.flatMap((w) => w.missions);
export const MISSION_BY_ID: ReadonlyMap<string, Mission> = new Map(ALL_MISSIONS.map((x) => [x.id, x]));
export const WORLD_OF_MISSION: ReadonlyMap<string, World> = new Map(WORLDS.flatMap((w) => w.missions.map((x) => [x.id, w] as const)));
export const TOURNAMENT_BY_ID: ReadonlyMap<string, Tournament> = new Map(TOURNAMENTS.map((t) => [t.id, t]));
