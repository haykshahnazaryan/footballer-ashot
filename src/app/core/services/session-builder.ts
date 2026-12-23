import { TEAMS } from '../constants/teams';
import { MISSION_BY_ID, TOURNAMENT_BY_ID, WORLD_OF_MISSION, WORLDS, type Mission } from '../constants/worlds';
import { translate, type TranslationKey } from '../i18n/translate';
import { CITY_IDS, GAME_MODES, type CityId, type GameMode, type SessionConfig, type StadiumId } from '../models/game';
import { DIFFICULTIES, type Category, type Difficulty } from '../models/question';
import type { SaveData } from '../models/progress';
import { careerLevel, isMissionOpen } from './career-rules';

export const MODE_CATEGORIES: Record<GameMode, Category[]> = {
  academy: [],
  'math-penalty': ['mathematics'],
  'logic-dribble': ['logic', 'visual'],
  letters: ['armenian'],
  'football-quiz': ['football'],
  memory: [],
  quick: ['mathematics', 'logic', 'general', 'nature', 'space'],
  armenia: ['armenia', 'nature', 'general'],
  coach: ['mathematics', 'logic', 'armenian', 'football', 'armenia', 'nature', 'space', 'general', 'memory', 'visual'],
  match: ['mathematics', 'football', 'general', 'logic'],
  shootout: ['mathematics', 'football'],
};

export const HALF_SECONDS = 60;

/** Turns a route such as `mission/academy-gates` into a playable session, or null when it is locked or unknown. */
export function buildSession(kind: string, id: string, s: SaveData, random: () => number = Math.random): SessionConfig | null {
  switch (kind) {
    case 'mission': {
      const m = MISSION_BY_ID.get(id);
      const w = WORLD_OF_MISSION.get(id);
      if (!m || !w || !isMissionOpen(s, w, m)) return null;
      return m.tournament ? cup(m.tournament, s, m.id) : fromMission(m, w.stadium);
    }
    case 'cup': {
      const mission = [...MISSION_BY_ID.values()].find((m) => m.tournament === id);
      return cup(id, s, mission?.id);
    }
    case 'mode':
      return (GAME_MODES as readonly string[]).includes(id) ? free(id as GameMode, s, random) : null;
    case 'city':
      return (CITY_IDS as readonly string[]).includes(id) ? free('armenia', s, random, id as CityId) : null;
    case 'match': {
      const size = Number(id);
      return size === 1 || size === 2 || size === 3 ? { ...free('match', s, random), teamSize: size } : null;
    }
    case 'quick': {
      const modes: GameMode[] = ['math-penalty', 'logic-dribble', 'letters', 'football-quiz', 'quick', 'shootout', 'match', 'memory'];
      return { ...free(modes[Math.floor(random() * modes.length)], s, random), rounds: 4 };
    }
    default:
      return null;
  }
}

function fromMission(m: Mission, stadium: StadiumId): SessionConfig {
  return {
    mode: m.mode, title: translate(m.title), stadium, difficulty: m.difficulty, rounds: m.rounds, missionId: m.id, city: m.city,
    categories: m.categories ?? MODE_CATEGORIES[m.mode],
    opponent: TEAMS[m.opponent ?? 'sparks'], teamSize: m.teamSize ?? 1, halfSeconds: HALF_SECONDS,
  };
}

function cup(id: string, s: SaveData, missionId?: string): SessionConfig | null {
  const t = TOURNAMENT_BY_ID.get(id);
  if (!t || careerLevel(s) < t.level) return null;
  const round = Math.min(s.tournaments[id] ?? 0, t.opponents.length - 1);
  return {
    mode: 'match', title: `${translate(t.title)} · ${translate(roundName(round, t.opponents.length))}`, stadium: t.stadium, difficulty: t.difficulty, rounds: 2,
    categories: MODE_CATEGORIES.match, missionId, tournamentId: id, tournamentRound: round, opponent: TEAMS[t.opponents[round]], teamSize: t.teamSize, halfSeconds: HALF_SECONDS,
  };
}

function free(mode: GameMode, s: SaveData, random: () => number, city?: CityId): SessionConfig {
  const level = careerLevel(s);
  const open = WORLDS.filter((w) => s.unlockedWorlds.includes(w.id));
  const teams = Object.values(TEAMS);
  return {
    mode, title: translate((city ? `city.${city}` : `mode.${mode}`) as TranslationKey), stadium: open[Math.floor(random() * open.length)]?.stadium ?? 'academy',
    difficulty: DIFFICULTIES[level >= 6 ? 2 : level >= 3 ? 1 : 0], rounds: mode === 'memory' || mode === 'armenia' ? 4 : 5,
    categories: MODE_CATEGORIES[mode], opponent: teams[Math.floor(random() * Math.min(teams.length, 5 + level * 2))], teamSize: 1, halfSeconds: HALF_SECONDS,
    city: city ?? (mode === 'armenia' ? CITY_IDS[Math.floor(random() * CITY_IDS.length)] : undefined),
  };
}

export function roundName(round: number, total: number): TranslationKey {
  return (['cup.round.final', 'cup.round.semi', 'cup.round.quarter', 'cup.round.first'] as const)[Math.min(3, total - 1 - round)];
}

/** The parent sets how strong rivals are compared with the mission. The default is one step gentler. */
export function rivalDifficulty(mission: Difficulty, setting: Difficulty): Difficulty {
  const i = DIFFICULTIES.indexOf(mission) + DIFFICULTIES.indexOf(setting) - 1;
  return DIFFICULTIES[Math.min(2, Math.max(0, i))];
}
