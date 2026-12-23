/** A platform you can jump through from below. */
export interface Platform { x: number; y: number; w: number }

export const GRAVITY = 2050;

/** Holding the jump button makes the jump a little higher. */
export function stepJump(y: number, vy: number, dt: number, held: boolean): { y: number; vy: number } {
  const g = vy < 0 && !held ? GRAVITY * 1.7 : GRAVITY;
  const v = Math.min(vy + g * dt, 1100);
  return { y: y + v * dt, vy: v };
}

/** The floor the feet reach between two heights, or null while still in the air. */
export function landOn(platforms: readonly Platform[], x: number, from: number, to: number, ground: number, drop: boolean): number | null {
  let floor: number | null = to >= ground ? ground : null;
  if (drop) return floor;
  for (const p of platforms) {
    if (x >= p.x - 12 && x <= p.x + p.w + 12 && from <= p.y + 1 && to >= p.y && (floor === null || p.y < floor)) floor = p.y;
  }
  return floor;
}
