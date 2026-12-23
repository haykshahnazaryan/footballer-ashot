import type { AdaptiveState, DifficultySetting } from '../models/progress';
import { DIFFICULTIES, type Difficulty } from '../models/question';

export const RAISE_AFTER = 4;
export const LOWER_AFTER = 2;

export const newAdaptive = (): AdaptiveState => ({ level: 0, right: 0, wrong: 0 });

/** Four right in a row raise the level, two wrong in a row lower it. */
export function adapt(state: AdaptiveState, correct: boolean): AdaptiveState {
  if (correct) {
    const right = state.right + 1;
    return right >= RAISE_AFTER && state.level < 2
      ? { level: (state.level + 1) as AdaptiveState['level'], right: 0, wrong: 0 }
      : { ...state, right, wrong: 0 };
  }
  const wrong = state.wrong + 1;
  const level = (wrong >= LOWER_AFTER ? Math.max(0, state.level - 1) : state.level) as AdaptiveState['level'];
  return { level, right: 0, wrong };
}

/** A parent's fixed choice wins. Otherwise the mission sets the level: a struggling child gets easier questions, a strong one harder. */
export function pickDifficulty(setting: DifficultySetting, mission: Difficulty, state: AdaptiveState | undefined): Difficulty {
  if (setting !== 'auto') return setting;
  const base = DIFFICULTIES.indexOf(mission);
  const s = state ?? newAdaptive();
  if (s.wrong >= LOWER_AFTER) return DIFFICULTIES[Math.max(0, base - 1)];
  return DIFFICULTIES[s.level > base ? base + 1 : base];
}
