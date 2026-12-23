import { DEFAULT_EQUIPPED, ITEM_BY_ID, ITEMS } from '../constants/items';
import { MISSION_BY_ID, TOURNAMENT_BY_ID } from '../constants/worlds';
import { CITY_IDS } from '../models/game';
import { CATEGORIES, DIFFICULTIES } from '../models/question';
import { SAVE_VERSION, type AdaptiveState, type ItemSlot, type SaveData, type Score, type Settings } from '../models/progress';
import { unlockedWorlds } from './career-rules';

export const HISTORY_LIMIT = 400;

export function defaultSettings(): Settings {
  return { music: 0.5, sfx: 0.8, voice: false, timer: false, motion: 'auto', largeText: false, difficulty: 'auto', aiDifficulty: 'easy', playLimit: 0 };
}

export function newSave(): SaveData {
  return {
    version: SAVE_VERSION,
    profile: { firstName: 'Աշոտ', lastName: '', number: 20 },
    xp: 0, coins: 0, stars: 0,
    trophies: [], missions: {}, unlockedWorlds: ['academy'], cities: [],
    owned: ITEMS.filter((i) => i.price === 0 && !i.trophyOnly).map((i) => i.id),
    equipped: { ...DEFAULT_EQUIPPED },
    achievements: {},
    counters: { goals: 0, saves: 0, passes: 0, matchesPlayed: 0, matchesWon: 0, winStreak: 0, answered: 0, correct: 0, memoryRounds: 0, coinsEarned: 0, playSeconds: 0, sessions: 0 },
    history: [], performance: {}, missed: {}, adaptive: {}, tournaments: {},
    settings: defaultSettings(),
    today: { date: '', seconds: 0 },
  };
}

type Dict = Record<string, unknown>;
const isDict = (v: unknown): v is Dict => typeof v === 'object' && v !== null && !Array.isArray(v);
const dict = (v: unknown): Dict => (isDict(v) ? v : {});
const num = (v: unknown, fallback = 0, min = 0, max = 1e9): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback;
const int = (v: unknown, fallback = 0, min = 0, max = 1e9): number => Math.round(num(v, fallback, min, max));
const bool = (v: unknown, fallback: boolean): boolean => (typeof v === 'boolean' ? v : fallback);
const text = (v: unknown, fallback: string, max = 24): string => (typeof v === 'string' ? v.trim().slice(0, max) : fallback);
const oneOf = <T extends string>(v: unknown, all: readonly T[], fallback: T): T => (all.includes(v as T) ? (v as T) : fallback);
const list = (v: unknown, ok: (s: string) => boolean): string[] =>
  Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === 'string' && ok(x)))] : [];
const safeKey = (k: string): boolean => /^[a-z0-9-]{1,48}$/.test(k);

/** Older layouts are lifted step by step to the current one. */
const MIGRATIONS: Record<number, (d: Dict) => Dict> = {
  // v1 kept one `playerName` and a flat `outfit`.
  1: (d) => ({ ...d, version: 2, profile: { firstName: d['playerName'], lastName: '', number: 20 }, equipped: { kit: d['outfit'] } }),
};

/** Turns anything into a valid save, or returns null when it is not one of ours. */
export function parseSave(raw: unknown): SaveData | null {
  if (!isDict(raw) || typeof raw['version'] !== 'number') return null;
  let d = raw;
  while (typeof d['version'] === 'number' && d['version'] < SAVE_VERSION) {
    const step = MIGRATIONS[d['version']];
    if (!step) return null;
    d = step(d);
  }
  if (d['version'] !== SAVE_VERSION) return null;

  const base = newSave();
  const profile = dict(d['profile']);
  const settings = dict(d['settings']);
  const counters = dict(d['counters']);
  const today = dict(d['today']);

  const missions: SaveData['missions'] = {};
  for (const [id, v] of Object.entries(dict(d['missions']))) {
    if (MISSION_BY_ID.has(id) && isDict(v)) {
      missions[id] = { stars: int(v['stars'], 1, 1, 3), plays: int(v['plays'], 1, 1), completedAt: text(v['completedAt'], '', 40) };
    }
  }
  const performance: SaveData['performance'] = {};
  const perfIn = dict(d['performance']);
  for (const c of CATEGORIES) {
    const byDiff: Partial<Record<(typeof DIFFICULTIES)[number], Score>> = {};
    for (const k of DIFFICULTIES) {
      const v = dict(dict(perfIn[c])[k]);
      const answered = int(v['answered']);
      if (answered) byDiff[k] = { answered, correct: int(v['correct'], 0, 0, answered) };
    }
    if (Object.keys(byDiff).length) performance[c] = byDiff;
  }
  const adaptive: SaveData['adaptive'] = {};
  const adIn = dict(d['adaptive']);
  for (const c of CATEGORIES) {
    if (isDict(adIn[c])) {
      const v = dict(adIn[c]);
      adaptive[c] = { level: int(v['level'], 0, 0, 2) as AdaptiveState['level'], right: int(v['right'], 0, 0, 99), wrong: int(v['wrong'], 0, 0, 99) };
    }
  }
  const owned = [...new Set([...base.owned, ...list(d['owned'], (i) => ITEM_BY_ID.has(i))])];
  const equipped = { ...base.equipped };
  const eqIn = dict(d['equipped']);
  for (const slot of Object.keys(equipped) as ItemSlot[]) {
    const id = eqIn[slot];
    if (typeof id === 'string' && owned.includes(id) && ITEM_BY_ID.get(id)?.slot === slot) equipped[slot] = id;
  }
  const achievements: Record<string, string> = {};
  for (const [k, v] of Object.entries(dict(d['achievements']))) if (safeKey(k) && typeof v === 'string') achievements[k] = v.slice(0, 40);
  const missed: Record<string, number> = {};
  for (const [k, v] of Object.entries(dict(d['missed']))) if (safeKey(k)) missed[k] = int(v, 1, 1, 999);
  const tournaments: Record<string, number> = {};
  for (const [k, v] of Object.entries(dict(d['tournaments']))) {
    const t = TOURNAMENT_BY_ID.get(k);
    if (t) tournaments[k] = int(v, 0, 0, t.opponents.length);
  }
  const history = (Array.isArray(d['history']) ? d['history'] : [])
    .filter((h): h is Dict => isDict(h) && typeof h['id'] === 'string' && safeKey(h['id']))
    .slice(-HISTORY_LIMIT)
    .map((h) => ({ id: h['id'] as string, ok: h['ok'] === true, at: int(h['at'], 0, 0, 1e14) }));

  return {
    version: SAVE_VERSION,
    profile: { firstName: text(profile['firstName'], '') || base.profile.firstName, lastName: text(profile['lastName'], '', 32), number: 20 },
    xp: int(d['xp']), coins: int(d['coins']),
    stars: Object.values(missions).reduce((n, x) => n + x.stars, 0),
    trophies: list(d['trophies'], (t) => TOURNAMENT_BY_ID.has(t)),
    missions,
    unlockedWorlds: unlockedWorlds({ missions }),
    cities: list(d['cities'], (c) => (CITY_IDS as readonly string[]).includes(c)),
    owned, equipped, achievements,
    counters: Object.fromEntries(Object.keys(base.counters).map((k) => [k, int(counters[k])])) as unknown as SaveData['counters'],
    history, performance, missed, adaptive, tournaments,
    settings: {
      music: num(settings['music'], base.settings.music, 0, 1),
      sfx: num(settings['sfx'], base.settings.sfx, 0, 1),
      voice: bool(settings['voice'], base.settings.voice),
      timer: bool(settings['timer'], base.settings.timer),
      motion: oneOf(settings['motion'], ['auto', 'reduced', 'full'] as const, 'auto'),
      largeText: bool(settings['largeText'], false),
      difficulty: oneOf(settings['difficulty'], ['auto', ...DIFFICULTIES] as const, 'auto'),
      aiDifficulty: oneOf(settings['aiDifficulty'], DIFFICULTIES, 'easy'),
      playLimit: int(settings['playLimit'], 0, 0, 600),
    },
    today: { date: text(today['date'], '', 10), seconds: int(today['seconds'], 0, 0, 86400) },
  };
}
