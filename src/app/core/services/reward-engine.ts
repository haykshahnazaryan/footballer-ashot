import { REWARDS, type Reward } from '../constants/rewards';
import type { SessionResult } from '../models/game';
import type { Difficulty } from '../models/question';

/** A right answer always pays; a second try pays half, a wrong one never costs anything. */
export function answerReward(difficulty: Difficulty, firstTry: boolean): Reward {
  const k = REWARDS.difficultyBonus[difficulty] * (firstTry ? 1 : REWARDS.secondTry);
  return { xp: Math.round(REWARDS.correctAnswer.xp * k), coins: Math.round(REWARDS.correctAnswer.coins * k) };
}

/** Stars come from learning where there were questions, otherwise from the football. */
export function sessionStars(r: SessionResult): number {
  if (!r.completed) return 0;
  if (r.mode === 'match' || r.mode === 'shootout') {
    if (!r.won) return 1;
    return r.goals - r.conceded >= 2 || r.conceded === 0 ? 3 : 2;
  }
  if (!r.answered) return 3;
  const share = r.correct / r.answered;
  return share >= REWARDS.stars.three ? 3 : share >= REWARDS.stars.two ? 2 : 1;
}

/** Paid once at the end, on top of the goals and answers paid during play. */
export function sessionReward(r: SessionResult, firstCompletion: boolean, championship: boolean): Reward {
  if (!r.completed) return { xp: 0, coins: 0 };
  const parts: Reward[] = [];
  if (r.mode === 'match' || r.mode === 'shootout') parts.push(r.won ? REWARDS.matchWin : REWARDS.matchPlayed);
  else parts.push(REWARDS.training);
  if (firstCompletion) parts.push(REWARDS.mission);
  if (championship) parts.push(REWARDS.championship);
  return parts.reduce((a, b) => ({ xp: a.xp + b.xp, coins: a.coins + b.coins }), { xp: 0, coins: 0 });
}
