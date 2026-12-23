import type { Difficulty } from '../../app/core/models/question';

/** The pitch in game units. Boards surround it, so the ball never leaves play. */
export const PITCH = { w: 1700, h: 900, goalHalf: 135, goalHeight: 120 } as const;
export const HERO = 0;

export interface Player {
  id: number;
  team: 0 | 1;
  role: 'field' | 'keeper';
  x: number; y: number;
  vx: number; vy: number;
  /** Facing direction in radians. */
  dir: number;
  /** Seconds left without control after losing the ball or kicking it. */
  stun: number;
  noTouch: number;
  /** Set for a moment after a kick so the scene can play the right animation. */
  kicking: number;
  think: number;
  goalX: number; goalY: number;
}

export interface Ball { x: number; y: number; z: number; vx: number; vy: number; vz: number; owner: number | null; last: number; fire: boolean }

export interface MatchInput { x: number; y: number; sprint: boolean; shootHeld: boolean; shootReleased: boolean; pass: boolean }
export const NO_INPUT: MatchInput = { x: 0, y: 0, sprint: false, shootHeld: false, shootReleased: false, pass: false };

export type MatchEvent =
  | { type: 'goal'; team: 0 | 1; scorer: number }
  | { type: 'kick' | 'pass'; player: number }
  | { type: 'save'; team: 0 | 1 }
  | { type: 'steal'; player: number }
  | { type: 'bounce' | 'post' }
  | { type: 'halftime' | 'fulltime' | 'golden' | 'kickoff' };

export interface MatchOptions {
  teamSize: number;
  difficulty: Difficulty;
  halfSeconds: number;
  /** A drawn cup match goes on until the next goal. */
  goldenGoal?: boolean;
  /** Free training: no rivals, no keepers, no clock. */
  practice?: boolean;
  random?: () => number;
}

interface Skill { speed: number; think: number; range: number; spread: number; tackle: number; keeper: number; reach: number }
const RIVAL: Record<Difficulty, Skill> = {
  easy: { speed: 165, think: 0.55, range: 380, spread: 190, tackle: 1.0, keeper: 120, reach: 40 },
  medium: { speed: 205, think: 0.38, range: 480, spread: 140, tackle: 0.7, keeper: 165, reach: 48 },
  hard: { speed: 238, think: 0.24, range: 560, spread: 95, tackle: 0.48, keeper: 210, reach: 56 },
};
const MATE: Skill = { speed: 215, think: 0.35, range: 420, spread: 110, tackle: 0.6, keeper: 185, reach: 54 };
const HERO_SPEED = 245;
const SPRINT = 1.45;
const GRAVITY = 900;

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/** Football rules, physics and AI without any drawing, so all of it can be tested. */
export class MatchEngine {
  readonly players: Player[] = [];
  readonly ball: Ball = { x: PITCH.w / 2, y: PITCH.h / 2, z: 0, vx: 0, vy: 0, vz: 0, owner: null, last: HERO, fire: false };
  readonly score: [number, number] = [0, 0];
  half: 1 | 2 | 3 = 1;
  timeLeft: number;
  /** Seconds before play starts after a kick-off. */
  freeze = 1.2;
  over = false;
  stamina = 1;
  charge = 0;
  boost = false;
  /** The next shot cannot be held by the keeper. */
  superShot = false;
  private paused = false;
  private tackle = 0;
  private events: MatchEvent[] = [];
  private readonly random: () => number;

  constructor(private readonly o: MatchOptions) {
    this.random = o.random ?? Math.random;
    this.timeLeft = o.halfSeconds;
    const add = (team: 0 | 1, role: Player['role']) =>
      this.players.push({ id: this.players.length, team, role, x: 0, y: 0, vx: 0, vy: 0, dir: team ? Math.PI : 0, stun: 0, noTouch: 0, kicking: 0, think: 0, goalX: 0, goalY: 0 });
    for (let i = 0; i < o.teamSize; i++) add(0, 'field');
    if (!o.practice) {
      add(0, 'keeper');
      for (let i = 0; i < o.teamSize; i++) add(1, 'field');
      add(1, 'keeper');
    }
    this.kickoff(0);
  }

  get hero(): Player {
    return this.players[HERO];
  }

  /** Advances the match and returns what happened. */
  step(dt: number, input: MatchInput): MatchEvent[] {
    this.events = [];
    if (this.over || this.paused) return this.events;
    dt = Math.min(dt, 0.05);
    if (this.freeze > 0) {
      this.freeze -= dt;
      if (this.freeze <= 0) this.events.push({ type: 'kickoff' });
      return this.events;
    }
    for (const p of this.players) {
      p.stun = Math.max(0, p.stun - dt);
      p.noTouch = Math.max(0, p.noTouch - dt);
      p.kicking = Math.max(0, p.kicking - dt);
    }
    this.moveHero(dt, input);
    for (const p of this.players) if (p.id !== HERO) this.think(p, dt);
    for (const p of this.players) this.movePlayer(p, dt);
    this.separate();
    this.moveBall(dt);
    this.contest(dt);
    if (!this.o.practice) this.clock(dt);
    return this.events;
  }

  resume(boost: boolean): void {
    this.paused = false;
    this.boost = this.boost || boost;
  }

  placeBall(x: number, y: number): void {
    Object.assign(this.ball, { x, y, z: 0, vx: 0, vy: 0, vz: 0, owner: null, fire: false });
  }

  private kickoff(team: 0 | 1): void {
    const { w, h } = PITCH;
    this.placeBall(w / 2, h / 2);
    for (const side of [0, 1] as const) {
      const s = side ? -1 : 1;
      const field = this.players.filter((p) => p.team === side && p.role === 'field');
      field.forEach((p, i) => {
        const first = i === 0;
        p.x = w / 2 - s * (first ? (team === side ? 46 : 210) : 330);
        p.y = h / 2 + (first ? 0 : i === 1 ? -210 : 210);
      });
      const k = this.players.find((p) => p.team === side && p.role === 'keeper');
      if (k) {
        k.x = side ? w - 46 : 46;
        k.y = h / 2;
      }
    }
    for (const p of this.players) Object.assign(p, { vx: 0, vy: 0, dir: p.team ? Math.PI : 0, stun: 0, noTouch: 0, kicking: 0 });
    this.freeze = this.o.practice ? 0 : 1.2;
    this.charge = 0;
    this.tackle = 0;
  }

  private moveHero(dt: number, i: MatchInput): void {
    const p = this.hero;
    const moving = Math.hypot(i.x, i.y) > 0.12;
    const sprinting = i.sprint && moving && this.stamina > 0.02;
    this.stamina = clamp(this.stamina + (sprinting ? -dt / 4 : dt / 3), 0, 1);
    const speed = (p.stun ? 0.45 : 1) * HERO_SPEED * (sprinting ? SPRINT : 1) * (this.boost ? 1.12 : 1) * (this.ball.owner === HERO ? 0.94 : 1);
    this.steer(p, i.x * speed, i.y * speed, dt, 12);
    if (moving) p.dir = Math.atan2(i.y, i.x);
    if (this.ball.owner !== HERO) {
      this.charge = 0;
      return;
    }
    if (i.shootHeld) this.charge = Math.min(1, this.charge + dt / 0.8);
    if (i.shootReleased) this.shootHero(Math.max(0.3, this.charge), i.y);
    else if (i.pass) this.pass(p);
  }

  /** Aims for the goal when Ashot faces it; up or down picks the corner. */
  private shootHero(power: number, aimY: number): void {
    const p = this.hero;
    const gx = PITCH.w;
    const ty = PITCH.h / 2 + clamp(aimY, -1, 1) * PITCH.goalHalf * 0.72;
    const toGoal = Math.atan2(ty - p.y, gx - p.x);
    const facing = Math.cos(p.dir) > -0.25;
    this.kick(p, facing ? toGoal : p.dir, 640 + power * (this.boost ? 620 : 520), 60 + power * 210, 'kick');
    this.ball.fire = this.superShot;
    this.superShot = false;
    this.charge = 0;
  }

  private pass(p: Player): void {
    const mates = this.players.filter((m) => m.team === p.team && m.id !== p.id && m.role === 'field');
    let best: Player | null = null;
    let bestScore = Infinity;
    for (const m of mates) {
      const a = Math.atan2(m.y - p.y, m.x - p.x);
      const turn = Math.abs(Math.atan2(Math.sin(a - p.dir), Math.cos(a - p.dir)));
      const s = Math.hypot(m.x - p.x, m.y - p.y) * 0.6 + turn * 240;
      if (s < bestScore) {
        bestScore = s;
        best = m;
      }
    }
    if (best) {
      const d = Math.hypot(best.x - p.x, best.y - p.y);
      const t = clamp(d / 620, 0.2, 0.8);
      this.kick(p, Math.atan2(best.y + best.vy * t - p.y, best.x + best.vx * t - p.x), clamp(d * 1.25 + 230, 360, 900), 40, 'pass');
    } else {
      this.kick(p, p.dir, 430, 40, 'pass');
    }
  }

  private kick(p: Player, dir: number, speed: number, lift: number, type: 'kick' | 'pass'): void {
    const b = this.ball;
    b.owner = null;
    b.last = p.id;
    b.vx = Math.cos(dir) * speed;
    b.vy = Math.sin(dir) * speed;
    b.vz = lift;
    b.z = 4;
    b.fire = false;
    p.noTouch = 0.35;
    p.kicking = 0.34;
    p.dir = dir;
    this.events.push({ type, player: p.id });
  }

  private think(p: Player, dt: number): void {
    const s = p.team ? RIVAL[this.o.difficulty] : MATE;
    const b = this.ball;
    const { w, h } = PITCH;
    const ownX = p.team ? w : 0;
    const farX = p.team ? 0 : w;
    const forward = p.team ? -1 : 1;

    if (p.role === 'keeper') {
      if (b.owner === p.id) {
        p.think -= dt;
        this.steer(p, 0, 0, dt, 10);
        if (p.think <= 0) this.pass(p);
        return;
      }
      const line = ownX + forward * 46;
      const lead = Math.abs(b.x - ownX) < 700 && b.owner === null ? 0.25 : 0;
      const ty = clamp(b.y + b.vy * lead, h / 2 - PITCH.goalHalf + 22, h / 2 + PITCH.goalHalf - 22);
      const near = b.owner === null && Math.hypot(b.x - p.x, b.y - p.y) < 130 && Math.hypot(b.vx, b.vy) < 260;
      this.goTo(p, near ? b.x : line, near ? b.y : ty, s.keeper, dt);
      p.dir = Math.atan2(b.y - p.y, b.x - p.x);
      return;
    }

    if (b.owner === p.id && this.o.practice) {
      // In training the team-mate simply returns the pass.
      p.think -= dt;
      this.steer(p, 0, 0, dt, 10);
      p.dir = Math.atan2(this.hero.y - p.y, this.hero.x - p.x);
      if (p.think <= 0) this.pass(p);
      return;
    }
    if (b.owner === p.id) {
      p.think -= dt;
      const dist = Math.hypot(farX - p.x, h / 2 - p.y);
      const pressed = this.players.some((q) => q.team !== p.team && Math.hypot(q.x - p.x, q.y - p.y) < 85);
      if (p.think <= 0) {
        p.think = s.think;
        if (dist < s.range && this.random() < 0.7) {
          const ty = h / 2 + (this.random() - 0.5) * 2 * (PITCH.goalHalf * 0.8) + (this.random() - 0.5) * s.spread;
          this.kick(p, Math.atan2(ty - p.y, farX - p.x), 620 + this.random() * 220, 60 + this.random() * 150, 'kick');
          return;
        }
        if (this.o.teamSize > 1 && this.random() < (pressed ? 0.6 : 0.15)) {
          this.pass(p);
          return;
        }
        p.goalY = clamp(p.y + (this.random() - 0.5) * 320, 90, h - 90);
      }
      this.goTo(p, farX, dist < 420 ? h / 2 : p.goalY, s.speed * 0.9, dt);
      return;
    }

    const team = this.players.filter((q) => q.team === p.team && q.role === 'field' && (q.id !== HERO || p.team === 1));
    const toBall = (q: Player) => Math.hypot(q.x - b.x, q.y - b.y) + q.stun * 200;
    const chaser = team.reduce((a, q) => (toBall(q) < toBall(a) ? q : a), team[0]);
    const ours = b.owner !== null && this.players[b.owner].team === p.team;
    if (!ours && chaser === p && !(this.o.practice && b.owner === HERO)) {
      const lead = b.owner === null ? 0.25 : 0.12;
      this.goTo(p, b.x + b.vx * lead, b.y + b.vy * lead, s.speed * (p.stun ? 0.3 : 1), dt);
      return;
    }
    // Support: spread out ahead of the ball in attack, drop goal-side in defence.
    const lane = p.id % 2 ? -1 : 1;
    const tx = ours ? b.x + forward * 260 : (b.x + ownX) / 2;
    const ty = h / 2 + lane * (ours ? 240 : 130);
    this.goTo(p, clamp(tx, 120, w - 120), clamp(ty, 90, h - 90), s.speed * 0.85, dt);
  }

  private goTo(p: Player, x: number, y: number, speed: number, dt: number): void {
    const dx = x - p.x;
    const dy = y - p.y;
    const d = Math.hypot(dx, dy);
    const v = d < 6 ? 0 : Math.min(speed, d * 5);
    this.steer(p, d ? (dx / d) * v : 0, d ? (dy / d) * v : 0, dt, 9);
    if (d > 12) p.dir = Math.atan2(dy, dx);
  }

  private steer(p: Player, vx: number, vy: number, dt: number, grip: number): void {
    const k = Math.min(1, grip * dt);
    p.vx += (vx - p.vx) * k;
    p.vy += (vy - p.vy) * k;
  }

  private movePlayer(p: Player, dt: number): void {
    p.x = clamp(p.x + p.vx * dt, 18, PITCH.w - 18);
    p.y = clamp(p.y + p.vy * dt, 18, PITCH.h - 18);
  }

  private separate(): void {
    for (let i = 0; i < this.players.length; i++) {
      for (let j = i + 1; j < this.players.length; j++) {
        const a = this.players[i];
        const b = this.players[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy) || 1;
        if (d < 36) {
          const push = (36 - d) / 2;
          a.x -= (dx / d) * push;
          a.y -= (dy / d) * push;
          b.x += (dx / d) * push;
          b.y += (dy / d) * push;
        }
      }
    }
  }

  private moveBall(dt: number): void {
    const b = this.ball;
    if (b.owner !== null) {
      const p = this.players[b.owner];
      const tx = p.x + Math.cos(p.dir) * 27;
      const ty = p.y + Math.sin(p.dir) * 20 + 2;
      const k = Math.min(1, dt * 22);
      b.x = clamp(b.x + (tx - b.x) * k, 6, PITCH.w - 6);
      b.y = clamp(b.y + (ty - b.y) * k, 6, PITCH.h - 6);
      b.z = 0;
      b.vx = p.vx;
      b.vy = p.vy;
      return;
    }
    const px = b.x;
    const py = b.y;
    const pz = b.z;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.z += b.vz * dt;
    b.vz -= GRAVITY * dt;
    if (b.z <= 0) {
      b.z = 0;
      if (b.vz < -90) this.events.push({ type: 'bounce' });
      b.vz = b.vz < -90 ? -b.vz * 0.5 : 0;
    }
    const drag = Math.exp(-(b.z > 0 ? 0.35 : 1.15) * dt);
    b.vx *= drag;
    b.vy *= drag;

    const side = crossedGoalLine(px, b.x);
    if (side !== null) {
      const line = side ? PITCH.w : 0;
      const t = b.x === px ? 0 : (line - px) / (b.x - px);
      const hit = goalAt(py + (b.y - py) * t, pz + (b.z - pz) * t);
      if (hit === 'in') {
        this.scored(side ? 0 : 1);
        return;
      }
      if (hit === 'post') this.events.push({ type: 'post' });
      else this.events.push({ type: 'bounce' });
      b.vx = -b.vx * 0.6;
      b.x = line + (side ? -2 : 2);
    }
    if (b.y < 0 || b.y > PITCH.h) {
      b.y = clamp(b.y, 0, PITCH.h);
      b.vy = -b.vy * 0.65;
      this.events.push({ type: 'bounce' });
    }
  }

  private scored(team: 0 | 1): void {
    this.score[team]++;
    this.events.push({ type: 'goal', team, scorer: this.ball.last });
    if (this.half === 3) {
      this.finish();
      return;
    }
    this.kickoff(team ? 0 : 1);
    this.freeze = this.o.practice ? 0 : 2.6;
  }

  private contest(dt: number): void {
    const b = this.ball;
    if (b.owner === null) {
      let best: Player | null = null;
      let bestD = Infinity;
      for (const p of this.players) {
        if (p.noTouch || p.stun) continue;
        const skill = p.team ? RIVAL[this.o.difficulty] : MATE;
        const keeper = p.role === 'keeper';
        const reach = keeper ? skill.reach : p.id === HERO ? 40 : 32;
        const d = Math.hypot(b.x - p.x, (b.y - p.y) * (keeper ? 0.9 : 1));
        if (d < reach && b.z < (keeper ? 105 : 62) && d < bestD) {
          best = p;
          bestD = d;
        }
      }
      if (!best) return;
      const fast = Math.hypot(b.vx, b.vy) > 380;
      const saved = best.role === 'keeper' && fast && this.players[b.last].team !== best.team;
      if (saved && b.fire) return;
      if (saved) this.events.push({ type: 'save', team: best.team });
      this.take(best);
      return;
    }
    const carrier = this.players[b.owner];
    if (carrier.role === 'keeper') return;
    const rival = this.players.find((p) => p.team !== carrier.team && p.role === 'field' && !p.stun && Math.hypot(p.x - b.x, p.y - b.y) < 38);
    if (!rival) {
      this.tackle = Math.max(0, this.tackle - dt * 1.5);
      return;
    }
    this.tackle += dt;
    const need = rival.team ? RIVAL[this.o.difficulty].tackle : rival.id === HERO ? 0.22 : MATE.tackle;
    if (this.tackle >= need) {
      carrier.stun = carrier.id === HERO ? 0.45 : 0.9;
      carrier.noTouch = 0.7;
      this.take(rival);
      this.events.push({ type: 'steal', player: rival.id });
    }
  }

  private take(p: Player): void {
    const b = this.ball;
    b.owner = p.id;
    b.last = p.id;
    b.z = 0;
    b.vz = 0;
    b.fire = false;
    this.tackle = 0;
    p.think = p.role === 'keeper' ? 0.9 : 0.35;
    p.goalY = p.y;
  }

  private clock(dt: number): void {
    if (this.half === 3 || this.freeze > 0) return;
    this.timeLeft -= dt;
    if (this.timeLeft > 0) return;
    if (this.half === 1) {
      this.half = 2;
      this.timeLeft = this.o.halfSeconds;
      this.kickoff(1);
      this.paused = true;
      this.events.push({ type: 'halftime' });
    } else if (this.o.goldenGoal && this.score[0] === this.score[1]) {
      this.half = 3;
      this.timeLeft = 0;
      this.kickoff(0);
      this.events.push({ type: 'golden' });
    } else {
      this.finish();
    }
  }

  private finish(): void {
    this.over = true;
    this.timeLeft = 0;
    this.events.push({ type: 'fulltime' });
  }
}

/** Which goal line the ball crossed in this step: 0 is the left one, 1 the right one. */
export function crossedGoalLine(from: number, to: number): 0 | 1 | null {
  if (from > 0 && to <= 0) return 0;
  if (from < PITCH.w && to >= PITCH.w) return 1;
  return null;
}

export function goalAt(y: number, z: number): 'in' | 'post' | 'out' {
  const dy = Math.abs(y - PITCH.h / 2);
  if (dy < PITCH.goalHalf - 6 && z < PITCH.goalHeight - 6) return 'in';
  if (dy < PITCH.goalHalf + 8 && z < PITCH.goalHeight + 8) return 'post';
  return 'out';
}
