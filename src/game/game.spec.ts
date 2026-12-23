import { rng } from '../testing/questions';
import { GameBus, type GameEvents } from './events/game-bus';
import { InputSystem } from './systems/input';
import { crossedGoalLine, goalAt, HERO, MatchEngine, NO_INPUT, PITCH, type MatchEvent } from './systems/match-engine';
import { checkStep, makeDeck, makeSequence } from './systems/memory';
import { landOn, stepJump } from './systems/platformer';
import { flightTime, goalZones, hitsWall, keeperGuess, resolveShot, shootoutOver, type Rect } from './systems/shot';

const GOAL: Rect = { x: 100, y: 100, w: 400, h: 200 };

describe('GameBus', () => {
  it('delivers typed events until the handler leaves', () => {
    const bus = new GameBus();
    const got: GameEvents['finished'][] = [];
    const off = bus.on('finished', (r) => got.push(r));
    const r = { mode: 'match', completed: true, won: true, goals: 2, conceded: 1, correct: 0, answered: 0, saves: 0, passes: 0, coinsCollected: 0 } as const;
    bus.emit('finished', r);
    off();
    bus.emit('finished', r);
    expect(got).toEqual([r]);
  });

  it('allows a handler to unsubscribe while events are delivered and clears everything', () => {
    const bus = new GameBus();
    let n = 0;
    const off = bus.on('goal', () => { n++; off(); });
    bus.on('goal', () => n++);
    bus.emit('goal');
    expect(n).toBe(2);
    bus.clear();
    bus.emit('goal');
    expect(n).toBe(2);
  });
});

describe('InputSystem', () => {
  const key = (type: string, code: string) => window.dispatchEvent(new KeyboardEvent(type, { code, cancelable: true }));

  it('joins keyboard and joystick and reports edges once', () => {
    const bus = new GameBus();
    const input = new InputSystem(bus);
    key('keydown', 'KeyD');
    key('keydown', 'ArrowUp');
    expect(Math.hypot(input.move.x, input.move.y)).toBeCloseTo(1);
    key('keyup', 'KeyD');
    key('keyup', 'ArrowUp');
    bus.emit('input:move', { x: -0.5, y: 0 });
    expect(input.move).toEqual({ x: -0.5, y: 0 });
    bus.emit('input:button', { button: 'shoot', down: true });
    expect([input.pressed('shoot'), input.isDown('shoot')]).toEqual([true, true]);
    input.endFrame();
    expect([input.pressed('shoot'), input.isDown('shoot')]).toEqual([false, true]);
    key('keydown', 'Space');
    key('keyup', 'Space');
    expect(input.released('shoot')).toBe(true);
    input.destroy();
    key('keydown', 'KeyD');
    expect(input.move).toEqual({ x: 0, y: 0 });
  });

  it('asks for a pause with Escape', () => {
    const bus = new GameBus();
    const input = new InputSystem(bus);
    let n = 0;
    bus.on('pause:request', () => n++);
    key('keydown', 'Escape');
    expect(n).toBe(1);
    input.destroy();
  });
});

describe('penalty shots', () => {
  const zones = goalZones(GOAL, 4);

  it('divides the goal into zones that cover it', () => {
    expect(zones).toHaveLength(4);
    expect(zones.reduce((a, z) => a + z.w * z.h, 0)).toBe(GOAL.w * GOAL.h);
    expect(goalZones(GOAL, 3).map((z) => z.h)).toEqual([200, 200, 200]);
  });

  it('tells the zone of a goal from every kind of miss', () => {
    expect(resolveShot({ x: 150, y: 150, power: 0.7 }, GOAL, zones, 3)).toEqual({ kind: 'in', zone: 0 });
    expect(resolveShot({ x: 450, y: 250, power: 0.7 }, GOAL, zones, null)).toEqual({ kind: 'in', zone: 3 });
    expect(resolveShot({ x: 450, y: 250, power: 0.7 }, GOAL, zones, 3).kind).toBe('saved');
    expect(resolveShot({ x: 450, y: 250, power: 0.99 }, GOAL, zones, null).kind).toBe('over');
    expect(resolveShot({ x: 40, y: 150, power: 0.7 }, GOAL, zones, null).kind).toBe('wide');
    expect(resolveShot({ x: 103, y: 150, power: 0.7 }, GOAL, zones, null).kind).toBe('post');
  });

  it('has keepers that read more on higher levels and less against strong shots', () => {
    const saves = (d: 'easy' | 'hard', p: number) => {
      const r = rng(11);
      return Array.from({ length: 3000 }, () => keeperGuess(1, 4, d, p, r)).filter((g) => g === 1).length;
    };
    expect(saves('hard', 0.5)).toBeGreaterThan(saves('easy', 0.5));
    expect(saves('hard', 0.9)).toBeLessThan(saves('hard', 0.5));
    expect(saves('easy', 0.7) / 3000).toBeLessThan(0.15);
    expect(flightTime(0.9)).toBeLessThan(flightTime(0.5));
  });

  it('stops low shots at the wall only', () => {
    expect(hitsWall(300, 300, true, 300, 80)).toBe(true);
    expect(hitsWall(300, 300, false, 300, 80)).toBe(false);
    expect(hitsWall(300, 300, true, 500, 80)).toBe(false);
  });

  it('ends a shootout as soon as it is decided', () => {
    expect(shootoutOver(3, 0, 3, 2, 5)).toBe(false);
    expect(shootoutOver(3, 0, 3, 3, 5)).toBe(true);
    expect(shootoutOver(4, 4, 5, 5, 5)).toBe(false);
    expect(shootoutOver(5, 4, 6, 5, 5)).toBe(false);
    expect(shootoutOver(5, 4, 6, 6, 5)).toBe(true);
  });
});

describe('MatchEngine', () => {
  const engine = (o = {}) => new MatchEngine({ teamSize: 1, difficulty: 'easy', halfSeconds: 30, random: rng(4), ...o });
  const run = (e: MatchEngine, seconds: number, input = NO_INPUT): MatchEvent[] => {
    const all: MatchEvent[] = [];
    for (let t = 0; t < seconds; t += 1 / 60) all.push(...e.step(1 / 60, input));
    return all;
  };

  it('detects goals, posts and shots over the bar', () => {
    expect(crossedGoalLine(5, -1)).toBe(0);
    expect(crossedGoalLine(PITCH.w - 5, PITCH.w + 1)).toBe(1);
    expect(crossedGoalLine(50, 60)).toBeNull();
    expect(goalAt(PITCH.h / 2, 20)).toBe('in');
    expect(goalAt(PITCH.h / 2 + PITCH.goalHalf, 20)).toBe('post');
    expect(goalAt(PITCH.h / 2, PITCH.goalHeight + 60)).toBe('out');
    expect(goalAt(20, 0)).toBe('out');
  });

  it('counts a goal for the right team and kicks off again', () => {
    const e = engine({ practice: true });
    e.placeBall(PITCH.w - 20, PITCH.h / 2);
    e.ball.vx = 900;
    const events = run(e, 0.3);
    expect(events.find((x) => x.type === 'goal')).toMatchObject({ team: 0 });
    expect(e.score).toEqual([1, 0]);
    expect(e.ball.x).toBeCloseTo(PITCH.w / 2, -2);
  });

  it('keeps the ball on the pitch when it misses the goal', () => {
    const e = engine({ practice: true });
    e.placeBall(PITCH.w - 20, 60);
    e.ball.vx = 900;
    run(e, 1);
    expect(e.score).toEqual([0, 0]);
    expect(e.ball.x).toBeLessThanOrEqual(PITCH.w);
  });

  it('lets Ashot take the ball, charge and score', () => {
    const e = engine({ practice: true });
    const right = { ...NO_INPUT, x: 1 };
    run(e, 3.4, right);
    expect(e.ball.owner).toBe(HERO);
    run(e, 0.4, { ...right, shootHeld: true });
    expect(e.charge).toBeGreaterThan(0.3);
    e.step(1 / 60, { ...right, shootReleased: true });
    expect(e.ball.owner).toBeNull();
    run(e, 2);
    expect(e.score[0]).toBe(1);
  });

  it('gets the ball to a team-mate with a pass and back again', () => {
    const e = engine({ practice: true, teamSize: 2 });
    run(e, 0.6, { ...NO_INPUT, x: 1 });
    e.step(1 / 60, { ...NO_INPUT, pass: true });
    const owners = new Set<number | null>();
    for (let i = 0; i < 240; i++) { e.step(1 / 60, NO_INPUT); owners.add(e.ball.owner); }
    expect(owners.has(1)).toBe(true);
    expect(owners.has(HERO)).toBe(true);
  });

  it('stops at half-time until play is resumed and ends after the second half', () => {
    const e = engine({ halfSeconds: 5 });
    expect(run(e, 40).some((x) => x.type === 'halftime')).toBe(true);
    expect(e.over).toBe(false);
    e.resume(true);
    expect(e.boost).toBe(true);
    expect(run(e, 40).some((x) => x.type === 'fulltime')).toBe(true);
    expect(e.over).toBe(true);
  });

  it.each([1, 2, 3])('plays whole %i-a-side cup matches without getting stuck, always with a winner', (teamSize) => {
    for (const difficulty of ['easy', 'hard'] as const) {
      const e = engine({ teamSize, difficulty, goldenGoal: true, random: rng(teamSize * 31) });
      let seconds = 0;
      while (!e.over && seconds < 900) {
        for (const x of e.step(1 / 30, NO_INPUT)) if (x.type === 'halftime') e.resume(false);
        seconds += 1 / 30;
        for (const p of e.players) if (!Number.isFinite(p.x + p.y)) throw new Error('lost player');
      }
      expect(e.over, `${difficulty} after ${seconds}s ${e.score}`).toBe(true);
      expect(e.score[0]).not.toBe(e.score[1]);
    }
  });

  it('is fair: a child who runs to the ball and shoots wins most easy matches', () => {
    let won = 0;
    for (let s = 1; s <= 12; s++) {
      const e = engine({ halfSeconds: 60, random: rng(s * 101) });
      let hold = 0;
      while (!e.over) {
        const { hero: h, ball: b } = e;
        const mine = b.owner === HERO;
        const tx = mine ? PITCH.w : b.x;
        const ty = mine ? PITCH.h / 2 : b.y;
        const d = Math.hypot(tx - h.x, ty - h.y) || 1;
        const close = mine && PITCH.w - h.x < 520;
        hold = close ? hold + 1 : 0;
        const events = e.step(1 / 30, { x: (tx - h.x) / d, y: (ty - h.y) / d, sprint: false, pass: false, shootHeld: close && hold < 14, shootReleased: hold === 14 });
        if (events.some((x) => x.type === 'halftime')) e.resume(false);
      }
      if (e.score[0] > e.score[1]) won++;
    }
    expect(won).toBeGreaterThanOrEqual(8);
  });
});

describe('memory rules', () => {
  it('makes sequences without repeats and checks the steps', () => {
    const s = makeSequence(8, 4, rng(9));
    expect(s.every((v, i) => i === 0 || v !== s[i - 1])).toBe(true);
    expect(checkStep([1, 2], 0, 2)).toBe('wrong');
    expect(checkStep([1, 2], 0, 1)).toBe('next');
    expect(checkStep([1, 2], 1, 2)).toBe('complete');
    expect(makeDeck(4, rng(3)).sort()).toEqual([0, 0, 1, 1, 2, 2, 3, 3]);
  });
});

describe('platformer', () => {
  it('reaches the next step with one jump and lands on it from above only', () => {
    let y = 0;
    let vy = -800;
    let top = 0;
    while (vy < 0) ({ y, vy } = stepJump(y, vy, 1 / 60, true)), (top = Math.min(top, y));
    expect(-top).toBeGreaterThan(125);
    const p = [{ x: 0, y: 100, w: 100 }];
    expect(landOn(p, 50, 95, 104, 300, false)).toBe(100);
    expect(landOn(p, 50, 110, 104, 300, false)).toBeNull();
    expect(landOn(p, 50, 95, 104, 300, true)).toBeNull();
    expect(landOn(p, 400, 290, 310, 300, false)).toBe(300);
  });
});
