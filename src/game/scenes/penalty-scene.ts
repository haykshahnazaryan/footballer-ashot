import * as Phaser from 'phaser';
import type { ChoiceQuestion } from '../../app/core/models/question';
import { Character } from '../entities/character';
import { aimPoint, flightTime, goalZones, hitsWall, inside, keeperGuess, MIN_POWER, resolveShot, shootoutOver, TOO_STRONG, type Rect, type Shot, type ShotOutcome } from '../systems/shot';
import { StageScene } from './stage-scene';

const GOAL: Rect = { x: 330, y: 168, w: 620, h: 236 };
const SPOT = { x: 640, y: 606 };
const HERO_START = { x: 440, y: 646 };
const ZONE_COLORS = [0x2f7de0, 0xe2352f, 0xf59a1b, 0x8a55e0];
const TARGET_R = 74;

interface Zone { rect: Rect; panel: Phaser.GameObjects.Graphics; label: Phaser.GameObjects.Text; closed: boolean; phase: number }
type State = 'wait' | 'aim' | 'charge' | 'flight' | 'keep';

/**
 * One goal seen from behind the ball. Modes: maths penalties, football free kicks with a wall,
 * quick targets without a keeper, and the shootout in which Ashot also stands in goal.
 */
export class PenaltyScene extends StageScene {
  private state: State = 'wait';
  private zones: Zone[] = [];
  private question: ChoiceQuestion | null = null;
  private round = 0;
  private tries = 0;
  private aim = { x: SPOT.x, y: 290 };
  private power = 0;
  private powerDir = 1;
  private hero!: Character;
  private keeper: Character | null = null;
  private heroKeeper: Character | null = null;
  private rival: Character | null = null;
  private wall: Character[] = [];
  private wallX = SPOT.x;
  private ball!: Phaser.GameObjects.Image;
  private ballShadow!: Phaser.GameObjects.Image;
  private reticle!: Phaser.GameObjects.Graphics;
  private meter!: Phaser.GameObjects.Graphics;
  private marker!: Phaser.GameObjects.Graphics;
  private taken = { us: 0, them: 0 };
  private incoming: { x: number; y: number; t: number; total: number } | null = null;
  private countdown = 0;
  private net!: Phaser.GameObjects.Graphics;

  constructor() {
    super('penalty');
  }

  private get mode() {
    return this.session.config.mode;
  }

  create(): void {
    this.state = 'wait';
    this.zones = [];
    this.wall = [];
    this.keeper = this.heroKeeper = this.rival = null;
    this.round = 0;
    this.taken = { us: 0, them: 0 };
    this.incoming = null;
    this.question = null;

    this.drawStadium(-700, 2680, 330, 2);
    this.drawPitch();
    this.makeHero();
    if (this.mode === 'shootout') this.makeHeroKeeper();
    if (this.mode !== 'quick') this.makeKeepers(false);
    if (this.mode === 'football-quiz' || this.mode === 'shootout') this.makeTeams(3, 0);

    this.net = this.add.graphics().setDepth(10);
    this.drawNet(0, 0);
    this.drawPosts();
    if (this.mode !== 'quick') {
      this.keeper = new Character(this, 'keeper', SPOT.x, GOAL.y + GOAL.h + 4, 1.25).play('ready');
      this.keeper.sync(60);
    }
    if (this.mode === 'shootout') {
      this.heroKeeper = new Character(this, 'hero-keeper', SPOT.x, GOAL.y + GOAL.h + 4, 1.25).setVisible(false);
      this.rival = new Character(this, 'rival-0', HERO_START.x, HERO_START.y, 1.7).setVisible(false);
    }
    if (this.mode === 'football-quiz') {
      for (let i = 0; i < 3; i++) this.wall.push(new Character(this, `rival-${i}`, SPOT.x, 474, 1.15));
    }
    this.hero = new Character(this, 'hero', HERO_START.x, HERO_START.y, 1.7);
    this.hero.sync(700);
    this.ballShadow = this.add.image(SPOT.x, SPOT.y + 20, 'shadow').setDepth(640);
    this.ball = this.add.image(SPOT.x, SPOT.y, 'ball').setDepth(650).setScale(0.62);
    this.reticle = this.add.graphics().setDepth(900);
    this.meter = this.add.graphics().setDepth(901);
    this.marker = this.add.graphics().setDepth(300);

    this.input.on('pointermove', (p: Phaser.Input.Pointer) => this.pointAt(p));
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      this.pointAt(p);
      this.startCharge();
    });
    this.input.on('pointerup', () => this.release());
    this.input.on('pointerupoutside', () => this.release());

    this.ready({ joystick: false, buttons: [] }, this.mode === 'shootout' ? { score: [0, 0], rivals: this.session.config.opponent?.name ?? '' } : { round: [1, this.session.config.rounds] });
    this.session.sfx('whistle');
    this.toast(this.session.t('penalty.how'));
    this.nextRound();
  }

  protected frameCamera(): void {
    this.fitRect(292, 6, 696, 690, this.scale.height > this.scale.width ? 0.62 : 0.5);
  }

  // Drawing --------------------------------------------------------------

  private drawPitch(): void {
    const g = this.add.graphics().setDepth(-970);
    const [a, b] = this.theme.grass.map((k) => Phaser.Display.Color.HexStringToColor(k).color);
    let y = 330;
    for (let i = 0; y < 2000; i++) {
      const h = 22 + i * 13;
      g.fillStyle(i % 2 ? a : b).fillRect(-700, y, 2680, h);
      y += h;
    }
    g.lineStyle(6, 0xffffff, 0.85);
    g.lineBetween(-700, GOAL.y + GOAL.h + 6, 1980, GOAL.y + GOAL.h + 6);
    g.strokePoints([{ x: 216, y: 410 }, { x: 150, y: 492 }, { x: 1130, y: 492 }, { x: 1064, y: 410 }].map((p) => new Phaser.Math.Vector2(p.x, p.y)));
    g.strokePoints([{ x: -60, y: 410 }, { x: -260, y: 700 }, { x: 1540, y: 700 }, { x: 1340, y: 410 }].map((p) => new Phaser.Math.Vector2(p.x, p.y)));
    g.fillStyle(0xffffff, 0.9).fillEllipse(SPOT.x, SPOT.y + 21, 34, 12);
  }

  private drawPosts(): void {
    const g = this.add.graphics().setDepth(80);
    for (const [w, c] of [[19, 0x9aa5bd], [13, 0xffffff]] as const) {
      g.lineStyle(w, c);
      g.beginPath();
      g.moveTo(GOAL.x - 5, GOAL.y + GOAL.h + 6);
      g.lineTo(GOAL.x - 5, GOAL.y - 5);
      g.lineTo(GOAL.x + GOAL.w + 5, GOAL.y - 5);
      g.lineTo(GOAL.x + GOAL.w + 5, GOAL.y + GOAL.h + 6);
      g.strokePath();
    }
  }

  /** The net bulges where the ball hits it. */
  private drawNet(bx: number, amount: number, by = 0): void {
    const g = this.net.clear();
    g.fillStyle(0x0b1a33, 0.3).fillRect(GOAL.x, GOAL.y, GOAL.w, GOAL.h);
    g.lineStyle(2, 0xffffff, 0.42);
    const pull = (x: number, y: number) => {
      const d = Math.hypot(x - bx, y - by);
      const k = amount * Math.max(0, 1 - d / 150);
      return { x: x + (bx - x) * k * 0.16, y: y - k * 16 };
    };
    for (let x = 0; x <= GOAL.w; x += 31) {
      g.beginPath();
      for (let y = 0; y <= GOAL.h; y += 24) {
        const p = pull(GOAL.x + x, GOAL.y + y);
        if (y) g.lineTo(p.x, p.y);
        else g.moveTo(p.x, p.y);
      }
      g.strokePath();
    }
    for (let y = 0; y <= GOAL.h; y += 30) {
      g.beginPath();
      for (let x = 0; x <= GOAL.w; x += 31) {
        const p = pull(GOAL.x + x, GOAL.y + y);
        if (x) g.lineTo(p.x, p.y);
        else g.moveTo(p.x, p.y);
      }
      g.strokePath();
    }
  }

  private buildZones(q: ChoiceQuestion): void {
    this.clearZones();
    const rects = goalZones(GOAL, q.options.length);
    q.options.forEach((o, i) => {
      const rect = rects[i];
      const panel = this.add.graphics().setDepth(30);
      const label = this.fitLabel(rect.x + rect.w / 2, rect.y + rect.h / 2, o, (this.mode === 'quick' ? TARGET_R * 1.7 : rect.w - 26), rect.h - 16, o.length > 3 ? 42 : 58).setDepth(90);
      const zone: Zone = { rect, panel, label, closed: false, phase: i * 1.7 };
      this.zones.push(zone);
      this.paintZone(zone, i);
      if (!this.session.reducedMotion) {
        label.setScale(0);
        this.tweens.add({ targets: label, scale: 1, duration: 320, delay: i * 70, ease: 'Back.easeOut' });
      }
    });
  }

  private paintZone(z: Zone, i: number, state: 'open' | 'right' | 'wrong' = 'open'): void {
    const g = z.panel.clear();
    const c = state === 'right' ? 0x2fb457 : state === 'wrong' ? 0x6b7280 : ZONE_COLORS[i % 4];
    if (this.mode === 'quick') {
      const x = z.rect.x + z.rect.w / 2;
      const y = z.rect.y + z.rect.h / 2;
      g.fillStyle(0xffffff).fillCircle(x, y, TARGET_R).fillStyle(c).fillCircle(x, y, TARGET_R - 7).fillStyle(0xffffff, 0.16).fillCircle(x, y, TARGET_R - 22);
    } else {
      const { x, y, w, h } = z.rect;
      g.fillStyle(c, state === 'open' ? 0.5 : 0.75).fillRoundedRect(x + 7, y + 7, w - 14, h - 14, 16);
      g.lineStyle(4, 0xffffff, 0.75).strokeRoundedRect(x + 7, y + 7, w - 14, h - 14, 16);
    }
    if (state === 'wrong') {
      z.closed = true;
      z.label.setAlpha(0.4);
    }
  }

  private clearZones(): void {
    for (const z of this.zones) {
      this.tweens.killTweensOf(z.label);
      z.panel.destroy();
      z.label.destroy();
    }
    this.zones = [];
  }

  // Round flow -----------------------------------------------------------

  private nextRound(): void {
    if (this.mode !== 'shootout' && this.round >= this.session.config.rounds) {
      this.end();
      return;
    }
    this.round++;
    this.tries = 0;
    if (this.mode !== 'shootout') this.hud({ round: [this.round, this.session.config.rounds] });
    this.question = this.session.nextChoice(16);
    this.session.bus.emit('question', this.question);
    this.session.say(this.question.question);
    this.buildZones(this.question);
    this.setUpKick();
  }

  private setUpKick(): void {
    this.hero.setVisible(true);
    this.hero.x = HERO_START.x;
    this.hero.y = HERO_START.y;
    this.hero.play('idle', true).face(1).sync(700);
    this.keeper?.setVisible(true);
    if (this.keeper) {
      this.keeper.x = SPOT.x;
      this.keeper.lift = 0;
      this.keeper.sprite.setAngle(0);
      this.keeper.play('ready', true);
    }
    this.heroKeeper?.setVisible(false);
    this.rival?.setVisible(false);
    this.wallX = SPOT.x;
    this.resetBall();
    this.power = 0;
    this.aim = { x: SPOT.x, y: GOAL.y + GOAL.h * 0.45 };
    this.countdown = this.session.timer && this.mode === 'quick' ? 20 : 0;
    this.hud({ seconds: this.countdown || null });
    this.state = 'aim';
  }

  private resetBall(): void {
    this.tweens.killTweensOf(this.ball);
    this.ball.setPosition(SPOT.x, SPOT.y).setScale(0.62).setAngle(0).setAlpha(1).setDepth(650);
    this.ballShadow.setPosition(SPOT.x, SPOT.y + 20).setScale(0.62).setAlpha(1);
  }

  private pointAt(p: Phaser.Input.Pointer): void {
    if (this.state !== 'aim' && this.state !== 'charge' && this.state !== 'keep') return;
    const w = this.cameras.main.getWorldPoint(p.x, p.y);
    // A finger covers the target, so on touch the aim sits a little above it when it comes from below the goal.
    const lift = p.wasTouch && w.y > GOAL.y + GOAL.h ? Math.min(w.y - (GOAL.y + GOAL.h * 0.6), 330) : 0;
    this.aim.x = Phaser.Math.Clamp(w.x, GOAL.x - 90, GOAL.x + GOAL.w + 90);
    this.aim.y = Phaser.Math.Clamp(w.y - lift, GOAL.y - 60, GOAL.y + GOAL.h - 12);
  }

  private startCharge(): void {
    if (this.state !== 'aim') return;
    this.state = 'charge';
    this.power = MIN_POWER;
    this.powerDir = 1;
  }

  private release(): void {
    if (this.state !== 'charge') return;
    this.shoot({ x: this.aim.x, y: this.aim.y, power: this.power });
  }

  private shoot(shot: Shot): void {
    const q = this.question;
    if (!q) return;
    this.state = 'flight';
    this.reticle.clear();
    this.meter.clear();
    this.hero.play('run');
    this.tweens.add({
      targets: this.hero, x: SPOT.x - 62, y: SPOT.y + 24, duration: 360, ease: 'Quad.easeIn',
      onUpdate: () => this.hero.sync(700),
      onComplete: () => {
        this.hero.act('shoot', 460);
        this.time.delayedCall(130, () => this.fly(shot));
      },
    });
  }

  private fly(shot: Shot): void {
    this.session.sfx('kick');
    const { difficulty } = this.session.config;
    const time = flightTime(shot.power);
    let outcome: ShotOutcome;
    let to = aimPoint(shot, GOAL);
    const quickHit = this.mode === 'quick' ? this.targetAt(shot.x, shot.y, time) : -1;
    if (this.mode === 'quick') {
      const base = resolveShot(shot, GOAL, [GOAL], null);
      outcome = base.kind === 'in' ? (quickHit >= 0 ? { kind: 'in', zone: quickHit } : { kind: 'wide' }) : base;
    } else {
      const rects = this.zones.map((z) => z.rect);
      const aimed = rects.findIndex((r) => inside(r, to.x, to.y));
      const guess = aimed < 0 ? null : keeperGuess(aimed, rects.length, difficulty, shot.power);
      outcome = resolveShot(shot, GOAL, rects, guess);
      const low = shot.y > GOAL.y + GOAL.h * 0.5;
      if (this.wall.length && hitsWall(SPOT.x, shot.x, low, this.wallAt(time * 0.45), 84)) outcome = { kind: 'blocked' };
      this.dive(guess, outcome, to, time);
    }
    if (outcome.kind === 'blocked') to = { x: SPOT.x + (shot.x - SPOT.x) * 0.45, y: 430 };

    const from = { x: SPOT.x, y: SPOT.y };
    const arc = 46 + shot.power * 26;
    const p = { t: 0 };
    this.tweens.add({
      targets: p, t: 1, duration: time * 1000 * (outcome.kind === 'blocked' ? 0.45 : 1), ease: 'Quad.easeOut',
      onUpdate: () => {
        const x = from.x + (to.x - from.x) * p.t;
        const y = from.y + (to.y - from.y) * p.t - Math.sin(p.t * Math.PI) * arc;
        const s = 0.62 - 0.32 * p.t;
        this.ball.setPosition(x, y).setScale(s).setAngle(this.ball.angle + 14);
        this.ball.setDepth(p.t > 0.92 ? 70 : 650);
        this.ballShadow.setPosition(x, SPOT.y + 20 - (SPOT.y - GOAL.y - GOAL.h) * p.t).setScale(s).setAlpha(1 - p.t * 0.5);
      },
      onComplete: () => this.land(outcome, to),
    });
  }

  private targetAt(x: number, y: number, dt: number): number {
    return this.zones.findIndex((z, i) => {
      const c = this.targetCenter(z, i, this.time.now / 1000 + dt * 0.6);
      return !z.closed && Math.hypot(c.x - x, c.y - y) < TARGET_R + 8;
    });
  }

  private dive(guess: number | null, outcome: ShotOutcome, to: { x: number; y: number }, time: number): void {
    const k = this.keeper;
    if (!k) return;
    const rect = guess !== null && guess >= 0 ? this.zones[guess].rect : null;
    const tx = outcome.kind === 'saved' ? to.x : rect ? rect.x + rect.w / 2 : SPOT.x;
    const ty = outcome.kind === 'saved' ? to.y : rect ? rect.y + rect.h / 2 : GOAL.y + GOAL.h * 0.6;
    const side = Math.sign(tx - SPOT.x) || 1;
    const lift = Phaser.Math.Clamp(GOAL.y + GOAL.h - ty - 70, 0, 110);
    k.play('dive', true);
    const p = { t: 0 };
    this.tweens.add({
      targets: p, t: 1, duration: time * 820, delay: time * 160, ease: 'Quad.easeOut',
      onUpdate: () => {
        k.x = SPOT.x + (tx - side * 66 - SPOT.x) * p.t;
        k.lift = lift * p.t;
        k.sprite.setAngle(side * 58 * p.t);
        k.sync(60);
      },
    });
  }

  private land(outcome: ShotOutcome, at: { x: number; y: number }): void {
    const q = this.question!;
    if (outcome.kind !== 'in') {
      this.missed(outcome.kind, at);
      return;
    }
    const zone = this.zones[outcome.zone];
    this.session.sfx('bounce');
    this.bulge(at.x, at.y);
    this.dropBall(at);
    const correct = outcome.zone === q.correctAnswerIndex;
    const firstTry = this.tries === 0;
    if (firstTry || correct) this.session.answer(q, correct, firstTry);
    if (firstTry) {
      this.result.answered++;
      if (correct) this.result.correct++;
    }
    if (this.mode === 'shootout') {
      this.scoreShootout(correct, outcome.zone);
      return;
    }
    if (correct) {
      this.goal(outcome.zone, at);
      this.time.delayedCall(1900, () => this.nextRound());
      return;
    }
    this.tries++;
    this.session.sfx('wrong');
    this.paintZone(zone, outcome.zone, 'wrong');
    this.hero.play('idle', true);
    if (this.tries >= 2) {
      this.paintZone(this.zones[q.correctAnswerIndex], q.correctAnswerIndex, 'right');
      this.explain(q, false, () => this.nextRound());
    } else {
      this.explain(q, true, () => this.setUpKick());
    }
  }

  private goal(index: number, at: { x: number; y: number }): void {
    this.result.goals++;
    this.session.bus.emit('goal');
    this.session.sfx('goal');
    this.paintZone(this.zones[index], index, 'right');
    this.hero.act('celebrate', 1500);
    this.celebrate(at.x, at.y, true);
    this.shake();
    const line = this.session.t(Phaser.Math.RND.pick(['say.goal', 'say.correct', 'say.great'] as const));
    this.toast(line, 'good');
    this.session.say(line);
  }

  /** A miss is only a miss: the answer is not marked wrong and the same question stays. */
  private missed(kind: Exclude<ShotOutcome['kind'], 'in'>, at: { x: number; y: number }): void {
    this.session.sfx(kind === 'saved' ? 'save' : 'bounce');
    if (kind === 'post') this.shake(0.004);
    this.toast(this.session.t(`miss.${kind}`), 'try');
    const back = kind === 'saved' || kind === 'post' || kind === 'blocked';
    this.tweens.add({ targets: this.ball, x: at.x + (back ? Phaser.Math.Between(-90, 90) : (at.x - SPOT.x) * 0.25), y: back ? 520 : at.y - 60, scale: back ? 0.5 : 0.2, alpha: back ? 1 : 0, duration: 520, ease: 'Quad.easeOut' });
    this.hero.play('idle', true);
    this.time.delayedCall(1150, () => {
      if (this.mode === 'shootout') this.afterOurKick();
      else this.setUpKick();
    });
  }

  private bulge(x: number, y: number): void {
    const p = { a: 1 };
    this.tweens.add({ targets: p, a: 0, duration: 700, ease: 'Elastic.easeOut', onUpdate: () => this.drawNet(x, p.a, y), onComplete: () => this.drawNet(0, 0) });
  }

  private dropBall(at: { x: number; y: number }): void {
    this.tweens.add({ targets: this.ball, y: GOAL.y + GOAL.h - 12, duration: Math.max(120, (GOAL.y + GOAL.h - at.y) * 2.4), ease: 'Bounce.easeOut' });
  }

  private end(): void {
    this.state = 'wait';
    this.hero.act('victory', 5000);
    this.finish(true);
  }

  // Shootout -------------------------------------------------------------

  /** Any goal counts. The right answer makes it a golden goal with a reward. */
  private scoreShootout(correct: boolean, index: number): void {
    const q = this.question!;
    if (correct) {
      this.goal(index, { x: this.ball.x, y: this.ball.y });
      this.floatText(this.ball.x, this.ball.y - 30, this.session.t('shootout.golden'), '#ffe27a');
    } else {
      this.result.goals++;
      this.session.bus.emit('goal');
      this.session.sfx('goal');
      this.hero.act('celebrate', 1300);
      this.paintZone(this.zones[q.correctAnswerIndex], q.correctAnswerIndex, 'right');
      this.toast(`${this.session.t('say.goalPlain')} ${q.explanation}`, 'info');
    }
    this.taken.us++;
    this.showScore();
    this.time.delayedCall(correct ? 1900 : 3000, () => this.checkShootout(() => this.keepGoal()));
  }

  private afterOurKick(): void {
    this.taken.us++;
    this.showScore();
    this.checkShootout(() => this.keepGoal());
  }

  private showScore(): void {
    this.hud({ score: [this.result.goals, this.result.conceded] });
  }

  private checkShootout(next: () => void): void {
    if (shootoutOver(this.result.goals, this.result.conceded, this.taken.us, this.taken.them, this.session.config.rounds)) {
      const won = this.result.goals > this.result.conceded;
      this.state = 'wait';
      if (won) this.hero.setVisible(true).act('victory', 5000);
      this.finish(won);
    } else next();
  }

  private keepGoal(): void {
    this.clearZones();
    this.session.bus.emit('question', null);
    this.toast(this.session.t('shootout.keep'));
    this.hero.setVisible(false);
    this.keeper?.setVisible(false);
    this.resetBall();
    const me = this.heroKeeper!;
    me.setVisible(true);
    me.x = SPOT.x;
    me.lift = 0;
    me.sprite.setAngle(0);
    me.play('ready', true);
    me.sync(60);
    this.aim = { x: SPOT.x, y: GOAL.y + GOAL.h * 0.6 };
    const r = this.rival!;
    r.setVisible(true);
    r.x = HERO_START.x;
    r.y = HERO_START.y;
    r.play('idle', true).face(1).sync(700);
    this.state = 'keep';
    this.incoming = null;
    this.time.delayedCall(1300, () => {
      r.play('run');
      this.tweens.add({
        targets: r, x: SPOT.x - 62, y: SPOT.y + 24, duration: 460, onUpdate: () => r.sync(700),
        onComplete: () => {
          r.act('shoot', 460);
          this.time.delayedCall(130, () => this.rivalShot());
        },
      });
    });
  }

  private rivalShot(): void {
    this.session.sfx('kick');
    const total = { easy: 1.5, medium: 1.2, hard: 0.95 }[this.session.aiDifficulty];
    this.incoming = {
      x: Phaser.Math.Between(GOAL.x + 60, GOAL.x + GOAL.w - 60), y: Phaser.Math.Between(GOAL.y + 50, GOAL.y + GOAL.h - 30), t: 0, total,
    };
  }

  private updateKeeping(dt: number): void {
    const me = this.heroKeeper!;
    const m = this.keysAndTouch.move;
    this.aim.x = Phaser.Math.Clamp(this.aim.x + m.x * 760 * dt, GOAL.x, GOAL.x + GOAL.w);
    this.aim.y = Phaser.Math.Clamp(this.aim.y + m.y * 520 * dt, GOAL.y, GOAL.y + GOAL.h);
    const b = this.incoming;
    const speed = b ? 620 : 300;
    const dx = this.aim.x - me.x;
    me.x += Phaser.Math.Clamp(dx, -speed * dt, speed * dt);
    const wantLift = b ? Phaser.Math.Clamp(GOAL.y + GOAL.h - this.aim.y - 110, 0, 95) : 0;
    me.lift += (wantLift - me.lift) * Math.min(1, dt * 9);
    if (b) {
      me.play('dive');
      me.sprite.setAngle(Phaser.Math.Clamp(dx * 0.35, -48, 48));
    }
    me.sync(60);
    this.marker.clear();
    if (!b) return;
    b.t += dt;
    const k = Math.min(1, b.t / b.total);
    const from = SPOT;
    const s = 0.62 - 0.32 * k;
    this.ball.setPosition(from.x + (b.x - from.x) * k, from.y + (b.y - from.y) * k - Math.sin(k * Math.PI) * 60).setScale(s).setAngle(this.ball.angle + 12);
    this.ball.setDepth(k > 0.9 ? 70 : 650);
    this.ballShadow.setPosition(this.ball.x, SPOT.y + 20 - (SPOT.y - GOAL.y - GOAL.h) * k).setScale(s);
    this.marker.lineStyle(7, 0xffe27a, 0.95).strokeCircle(b.x, b.y, 28 + (1 - k) * 90).fillStyle(0xffe27a, 0.35).fillCircle(b.x, b.y, 22);
    if (k < 1) return;

    this.incoming = null;
    this.state = 'wait';
    this.marker.clear();
    const body = { x: me.x, y: GOAL.y + GOAL.h - 74 - me.lift };
    const saved = Math.abs(body.x - b.x) < 82 && Math.abs(body.y - b.y) < 118;
    this.taken.them++;
    if (saved) {
      this.result.saves++;
      this.session.bus.emit('save');
      this.session.sfx('save');
      this.sparkle(b.x, b.y, 0xffffff, 16);
      this.toast(this.session.t('say.save'), 'good');
      this.tweens.add({ targets: this.ball, x: b.x + Math.sign(b.x - SPOT.x || 1) * 130, y: 500, scale: 0.5, duration: 500 });
    } else {
      this.result.conceded++;
      this.session.sfx('bounce');
      this.bulge(b.x, b.y);
      this.dropBall(b);
      this.toast(this.session.t('shootout.conceded'), 'try');
    }
    this.showScore();
    this.time.delayedCall(1400, () => this.checkShootout(() => this.nextRound()));
  }

  // Frame loop -----------------------------------------------------------

  private targetCenter(z: Zone, i: number, seconds: number): { x: number; y: number } {
    const calm = this.session.reducedMotion ? 0 : { easy: 0.35, medium: 0.7, hard: 1 }[this.session.config.difficulty];
    return {
      x: z.rect.x + z.rect.w / 2 + Math.sin(seconds * 1.1 + z.phase) * 44 * calm,
      y: z.rect.y + z.rect.h / 2 + Math.cos(seconds * 1.4 + z.phase + i) * 18 * calm,
    };
  }

  private wallAt(ahead: number): number {
    const speed = { easy: 0.7, medium: 1, hard: 1.35 }[this.session.config.difficulty];
    return SPOT.x + Math.sin((this.time.now / 1000 + ahead) * speed) * 210;
  }

  override update(_: number, ms: number): void {
    const dt = Math.min(ms / 1000, 0.05);
    const now = this.time.now / 1000;
    if (this.mode === 'quick') {
      this.zones.forEach((z, i) => {
        const c = this.targetCenter(z, i, now);
        z.panel.setPosition(c.x - z.rect.x - z.rect.w / 2, c.y - z.rect.y - z.rect.h / 2);
        z.label.setPosition(c.x, c.y);
      });
    }
    if (this.wall.length) {
      this.wallX = this.wallAt(0);
      this.wall.forEach((w, i) => {
        w.x = this.wallX + (i - 1) * 54;
        w.sync(200 + i);
      });
    }
    if (this.keeper && (this.state === 'aim' || this.state === 'charge')) {
      this.keeper.x = SPOT.x + Math.sin(now * 1.5) * 46;
      this.keeper.sync(60);
    }
    if (this.state === 'keep') this.updateKeeping(dt);
    if (this.state === 'aim' || this.state === 'charge') this.updateAim(dt);
    this.keysAndTouch.endFrame();
  }

  private updateAim(dt: number): void {
    const m = this.keysAndTouch.move;
    this.aim.x = Phaser.Math.Clamp(this.aim.x + m.x * 520 * dt, GOAL.x - 60, GOAL.x + GOAL.w + 60);
    this.aim.y = Phaser.Math.Clamp(this.aim.y + m.y * 400 * dt, GOAL.y - 50, GOAL.y + GOAL.h - 12);
    if (this.keysAndTouch.pressed('shoot')) this.startCharge();
    if (this.keysAndTouch.released('shoot')) {
      this.release();
      return;
    }
    if (this.state === 'charge') {
      this.power += this.powerDir * dt * 0.62;
      if (this.power >= 1) {
        this.power = 1;
        this.powerDir = -1;
      } else if (this.power <= MIN_POWER) {
        this.power = MIN_POWER;
        this.powerDir = 1;
      }
    }
    if (this.countdown > 0) {
      const before = Math.ceil(this.countdown);
      this.countdown -= dt;
      if (Math.ceil(this.countdown) !== before) this.hud({ seconds: Math.max(0, Math.ceil(this.countdown)) });
      if (this.countdown <= 0) {
        this.toast(this.session.t('quick.timeUp'));
        this.countdown = 20;
      }
    }
    this.drawAim();
  }

  private drawAim(): void {
    const { x, y } = this.aim;
    const pulse = this.session.reducedMotion ? 0 : Math.sin(this.time.now / 140) * 3;
    const g = this.reticle.clear();
    g.lineStyle(9, 0x0d1a3f, 0.7).strokeCircle(x, y, 27 + pulse);
    g.lineStyle(5, 0xffffff, 1).strokeCircle(x, y, 27 + pulse);
    g.fillStyle(0xffe27a, 1).fillCircle(x, y, 6);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) g.lineBetween(x + dx * 19, y + dy * 19, x + dx * 38, y + dy * 38);
    // Dotted path from the ball to the aim.
    g.fillStyle(0xffffff, 0.75);
    for (let i = 1; i < 9; i++) {
      const t = i / 9;
      g.fillCircle(SPOT.x + (x - SPOT.x) * t, SPOT.y + (y - SPOT.y) * t - Math.sin(t * Math.PI) * 50, 5 - t * 2.4);
    }
    const m = this.meter.clear();
    if (this.state !== 'charge') return;
    const bx = SPOT.x + 74;
    const by = SPOT.y - 128;
    const h = 170;
    const k = (this.power - MIN_POWER) / (1 - MIN_POWER);
    const limit = (TOO_STRONG - MIN_POWER) / (1 - MIN_POWER);
    m.fillStyle(0x0d1a3f, 0.88).fillRoundedRect(bx - 5, by - 5, 40, h + 10, 14);
    m.fillStyle(0xe2352f).fillRoundedRect(bx, by, 30, h * (1 - limit) + 8, { tl: 10, tr: 10, bl: 0, br: 0 });
    m.fillStyle(0x38c25d).fillRoundedRect(bx, by + h * (1 - limit), 30, h * limit, { tl: 0, tr: 0, bl: 10, br: 10 });
    m.fillStyle(0xffffff).fillRoundedRect(bx - 11, by + h * (1 - k) - 6, 52, 12, 6);
  }
}
