import * as Phaser from 'phaser';
import type { TranslationKey } from '../../app/core/i18n/translate';
import { HERO, PITCH } from '../systems/match-engine';
import { PitchScene, sy } from './pitch-scene';

const TASKS = ['run', 'coins', 'sprint', 'pass', 'shoot'] as const;
type Task = (typeof TASKS)[number];
interface Mark { x: number; y: number; img: Phaser.GameObjects.Image; glow: Phaser.GameObjects.Graphics }

/** The first training: move, dribble, sprint, pass and shoot, one small task at a time. */
export class AcademyScene extends PitchScene {
  private task = -1;
  private marks: Mark[] = [];
  private count = 0;
  private need = 0;
  private passed = false;
  private waiting = false;

  constructor() {
    super('academy');
  }

  create(): void {
    this.task = -1;
    this.marks = [];
    this.waiting = this.passed = false;
    this.buildPitch({ teamSize: 2, difficulty: 'easy', halfSeconds: 60, practice: true });
    this.ready({ joystick: true, buttons: ['shoot', 'pass', 'sprint'] }, { round: [1, TASKS.length] });
    this.session.sfx('whistle');
    this.nextTask();
  }

  private get current(): Task {
    return TASKS[this.task];
  }

  private nextTask(): void {
    this.waiting = false;
    this.clearMarks();
    this.task++;
    if (this.task >= TASKS.length) {
      this.views[HERO].act('victory', 6000);
      this.celebrate(this.views[HERO].x, this.views[HERO].y - 100, true);
      this.waiting = true;
      this.time.delayedCall(1600, () => this.finish(true));
      return;
    }
    this.count = 0;
    const h = this.engine.hero;
    const at = (dx: number, dy: number): [number, number] => [Phaser.Math.Clamp(h.x + dx, 120, PITCH.w - 120), Phaser.Math.Clamp(PITCH.h / 2 + dy, 90, PITCH.h - 90)];
    switch (this.current) {
      case 'run':
        [at(260, -250), at(-240, 230), at(320, 240)].forEach((p) => this.mark(p, 'flag'));
        break;
      case 'coins':
        [at(-300, -200), at(-120, 220), at(120, -240), at(280, 120), at(420, -80)].forEach((p) => this.mark(p, 'coin'));
        break;
      case 'sprint': {
        const x = h.x > PITCH.w / 2 ? 200 : PITCH.w - 200;
        this.mark([x, PITCH.h / 2], 'flag');
        break;
      }
      default:
    }
    this.need = this.current === 'pass' ? 3 : this.current === 'shoot' ? 2 : this.marks.length;
    const text = this.session.t(`academy.${this.current}` as TranslationKey);
    this.hud({ round: [this.task + 1, TASKS.length], collected: { items: [], size: this.need } });
    this.toast(text);
    this.session.say(text);
  }

  private mark([x, y]: [number, number], kind: 'flag' | 'coin'): void {
    const glow = this.add.graphics().setDepth(-850);
    glow.fillStyle(0xffe27a, 0.4).fillEllipse(x, sy(y), 90, 44).lineStyle(4, 0xffffff).strokeEllipse(x, sy(y), 90, 44);
    const img = this.add.image(x, sy(y) - (kind === 'coin' ? 24 : 0), kind).setOrigin(kind === 'coin' ? 0.5 : 0.1, kind === 'coin' ? 0.5 : 1).setDepth(sy(y));
    img.setScale(kind === 'coin' ? 0.7 : 0.8);
    this.marks.push({ x, y, img, glow });
  }

  private clearMarks(): void {
    this.marks.forEach((m) => {
      m.img.destroy();
      m.glow.destroy();
    });
    this.marks = [];
  }

  private progress(): void {
    this.count++;
    this.hud({ collected: { items: Array.from({ length: this.count }, () => '★'), size: this.need } });
    if (this.count < this.need) return;
    this.waiting = true;
    this.session.sfx('correct');
    this.toast(this.session.t(Phaser.Math.RND.pick(['say.great', 'say.bravo', 'say.can'] as const)), 'good');
    this.time.delayedCall(1200, () => this.nextTask());
  }

  override update(_: number, ms: number): void {
    const events = this.play(ms);
    const { hero, ball } = this.engine;
    for (const e of events) {
      if (e.type === 'goal') {
        this.session.sfx('goal');
        this.celebrate(e.team === 0 ? PITCH.w - 30 : 30, sy(PITCH.h / 2) - 80, true);
        if (e.team === 0) {
          this.result.goals++;
          this.session.bus.emit('goal');
          this.views[HERO].act('celebrate', 1200);
          if (this.current === 'shoot' && !this.waiting) this.progress();
        }
      }
      if (e.type === 'pass' && e.player === HERO) this.passed = true;
    }
    if (this.waiting || this.task < 0) return;
    if (this.passed && ball.owner !== null && ball.owner !== HERO) {
      this.passed = false;
      if (this.current === 'pass') this.progress();
    } else if (ball.owner === HERO) this.passed = false;

    const hit = this.marks.find((m) => Math.hypot(m.x - hero.x, m.y - hero.y) < 58);
    if (!hit) return;
    if (this.current === 'coins' && ball.owner !== HERO) return;
    if (this.current === 'sprint' && !this.keysAndTouch.isDown('sprint')) return;
    this.marks = this.marks.filter((m) => m !== hit);
    if (this.current === 'coins') this.coinAt(hit.img.x, hit.img.y);
    else {
      this.session.sfx('coin');
      this.sparkle(hit.x, sy(hit.y) - 40);
    }
    hit.img.destroy();
    hit.glow.destroy();
    this.progress();
  }
}
