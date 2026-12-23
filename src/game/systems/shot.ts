import type { Difficulty } from '../../app/core/models/question';

export interface Rect { x: number; y: number; w: number; h: number }
export interface Shot { x: number; y: number; power: number }

/** `in` is a clean goal through a zone. The other outcomes are physical misses, never wrong answers. */
export type ShotOutcome = { kind: 'in'; zone: number } | { kind: 'over' | 'wide' | 'post' | 'saved' | 'blocked' };

export const MIN_POWER = 0.45;
export const TOO_STRONG = 0.94;
const POST = 9;

/** Two answers stand side by side, three in a row, four in the corners. */
export function goalZones(goal: Rect, count: number): Rect[] {
  const cols = count === 4 ? 2 : count;
  const rows = Math.ceil(count / cols);
  const w = goal.w / cols;
  const h = goal.h / rows;
  return Array.from({ length: count }, (_, i) => ({ x: goal.x + (i % cols) * w, y: goal.y + Math.floor(i / cols) * h, w, h }));
}

export const inside = (r: Rect, x: number, y: number): boolean => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;

/** Where the ball ends up in the goal plane. Too much power lifts it over the bar. */
export function aimPoint(shot: Shot, goal: Rect): { x: number; y: number } {
  return shot.power > TOO_STRONG ? { x: shot.x, y: Math.min(shot.y - goal.h * 0.5, goal.y - 40) } : { x: shot.x, y: shot.y };
}

/** Pure goal detection for penalties and free kicks. */
export function resolveShot(shot: Shot, goal: Rect, zones: readonly Rect[], keeperZone: number | null): ShotOutcome {
  const p = aimPoint(shot, goal);
  if (p.y < goal.y - POST) return { kind: 'over' };
  if (p.x < goal.x - POST || p.x > goal.x + goal.w + POST || p.y > goal.y + goal.h + POST) return { kind: 'wide' };
  if (p.x < goal.x + POST || p.x > goal.x + goal.w - POST || p.y < goal.y + POST) return { kind: 'post' };
  const zone = zones.findIndex((z) => inside(z, p.x, p.y));
  if (zone < 0) return { kind: 'wide' };
  return keeperZone === zone ? { kind: 'saved' } : { kind: 'in', zone };
}

const READS: Record<Difficulty, number> = { easy: 0.12, medium: 0.24, hard: 0.36 };

/** The keeper guesses a zone. A strong shot is harder to read. */
export function keeperGuess(target: number, zones: number, difficulty: Difficulty, power: number, random: () => number = Math.random): number {
  const read = READS[difficulty] * (1.25 - power * 0.5);
  if (random() < read) return target;
  const others = Array.from({ length: zones }, (_, i) => i).filter((i) => i !== target);
  return others.length ? others[Math.floor(random() * others.length)] : -1;
}

/** Seconds the ball is in the air. */
export const flightTime = (power: number): number => 0.92 - power * 0.42;

/** The sliding wall stops low shots that pass through it. */
export function hitsWall(startX: number, targetX: number, low: boolean, wallX: number, halfWidth: number, depth = 0.45): boolean {
  return low && Math.abs(startX + (targetX - startX) * depth - wallX) < halfWidth;
}

/** Best-of-N shootout: over as soon as one side cannot be caught, then sudden death. */
export function shootoutOver(us: number, them: number, usTaken: number, themTaken: number, rounds: number): boolean {
  if (usTaken < rounds || themTaken < rounds) return us > them + (rounds - themTaken) || them > us + (rounds - usTaken);
  return usTaken === themTaken && us !== them;
}
