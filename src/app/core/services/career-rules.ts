import { CAREER, type CareerLevel } from '../constants/career';
import { TOURNAMENT_BY_ID, WORLDS, type Mission, type World } from '../constants/worlds';
import type { SaveData } from '../models/progress';

type CareerInput = Pick<SaveData, 'xp' | 'missions'>;

export const completedMissions = (s: Pick<SaveData, 'missions'>): number => Object.keys(s.missions).length;

/** A level needs both enough experience and enough finished missions. */
export function careerLevel(s: CareerInput): number {
  const done = completedMissions(s);
  let level = 1;
  for (const l of CAREER) if (s.xp >= l.xp && done >= l.missions) level = l.level; else break;
  return level;
}

export const levelInfo = (level: number): CareerLevel => CAREER[Math.min(Math.max(level, 1), CAREER.length) - 1];

export interface CareerProgress { level: number; next: CareerLevel | null; xpShare: number; missionShare: number; share: number }

export function careerProgress(s: CareerInput): CareerProgress {
  const level = careerLevel(s);
  const now = levelInfo(level);
  const next = level < CAREER.length ? CAREER[level] : null;
  if (!next) return { level, next, xpShare: 1, missionShare: 1, share: 1 };
  const part = (v: number, a: number, b: number) => Math.min(1, Math.max(0, (v - a) / Math.max(1, b - a)));
  const xpShare = part(s.xp, now.xp, next.xp);
  const missionShare = part(completedMissions(s), now.missions, next.missions);
  return { level, next, xpShare, missionShare, share: (xpShare + missionShare) / 2 };
}

/** The first world is always open; every other one opens when most of the previous world is done. */
export function unlockedWorlds(s: Pick<SaveData, 'missions'>): string[] {
  const open: string[] = [];
  for (let i = 0; i < WORLDS.length; i++) {
    if (i > 0) {
      const prev = WORLDS[i - 1].missions;
      const done = prev.filter((m) => s.missions[m.id]).length;
      if (done < prev.length - 1) break;
    }
    open.push(WORLDS[i].id);
  }
  return open;
}

/** Inside a world the next mission opens after the previous one; Armenian cities open together. */
export function isMissionOpen(s: CareerInput & Pick<SaveData, 'unlockedWorlds'>, world: World, mission: Mission): boolean {
  if (!s.unlockedWorlds.includes(world.id)) return false;
  if (s.missions[mission.id]) return true;
  if (mission.tournament && careerLevel(s) < (TOURNAMENT_BY_ID.get(mission.tournament)?.level ?? 1)) return false;
  if (mission.city) return true;
  const i = world.missions.indexOf(mission);
  return world.missions.slice(0, i).every((m) => s.missions[m.id]);
}

export function nextMission(s: CareerInput & Pick<SaveData, 'unlockedWorlds'>): Mission | null {
  for (const w of WORLDS) for (const m of w.missions) if (!s.missions[m.id] && isMissionOpen(s, w, m)) return m;
  return null;
}
