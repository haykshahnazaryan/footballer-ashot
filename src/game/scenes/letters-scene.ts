import * as Phaser from 'phaser';
import type { ChoiceQuestion, CollectionQuestion } from '../../app/core/models/question';
import { shuffle } from '../../app/core/services/question-engine';
import { Character } from '../entities/character';
import { Runner } from '../entities/runner';
import { StageScene } from './stage-scene';

const FIELD = { x: 60, y: 330, w: 1380, h: 350 };
const WORLD = { x: 0, y: -40, w: 1500, h: 760 };
const COLORS = [0x2f7de0, 0xe2352f, 0xf59a1b, 0x8a55e0, 0x15a38a, 0xd9488b, 0x5b6bd6, 0x2fa84f];

interface Token { text: string; x: number; y: number; box: Phaser.GameObjects.Container; index: number; off: boolean }

/** «Հայոց լեզվի գոլեր»: Ashot dribbles or shoots to the right letter, or collects a whole word. */
export class LettersScene extends StageScene {
  private runner!: Runner;
  private tokens: Token[] = [];
  private guards: { body: Character; vx: number; vy: number; think: number }[] = [];
  private round = 0;
  private choice: ChoiceQuestion | null = null;
  private word: CollectionQuestion | null = null;
  private collected: string[] = [];
  private tries = 0;
  private mistakes = 0;
  private busy = false;
  private shot: { x: number; y: number; vx: number; vy: number; life: number } | null = null;

  constructor() {
    super('letters');
  }

  create(): void {
    this.tokens = [];
    this.guards = [];
    this.round = 0;
    this.busy = false;
    this.shot = null;
    this.drawStadium(-900, 3300, FIELD.y - 40, 2);
    this.drawGrass(-900, FIELD.y - 40, 3300, 1500);
    const g = this.add.graphics().setDepth(-960).lineStyle(6, 0xffffff, 0.85);
    g.strokeRect(FIELD.x - 30, FIELD.y - 22, FIELD.w + 60, FIELD.h + 46);
    g.lineBetween(750, FIELD.y - 22, 750, FIELD.y + FIELD.h + 24).strokeEllipse(750, FIELD.y + FIELD.h / 2, 260, 160);
    this.makeHero();
    this.makeTeams(2, 0);
    this.runner = new Runner(this, 750, FIELD.y + FIELD.h / 2, FIELD);
    const n = { easy: 0, medium: 1, hard: 2 }[this.session.config.difficulty];
    for (let i = 0; i < n; i++) this.guards.push({ body: new Character(this, `rival-${i}`, 200 + i * 1000, 380), vx: 0, vy: 0, think: 0 });
    this.ready({ joystick: true, buttons: ['shoot', 'sprint'] }, { round: [1, this.session.config.rounds] });
    this.session.sfx('whistle');
    this.toast(this.session.t('letters.how'));
    this.next();
  }

  protected frameCamera(): void {
    this.track(1);
  }

  private track(ease: number): void {
    this.follow(this.runner?.x ?? 750, 380, WORLD, 640, 720, ease);
  }

  private next(): void {
    this.clear();
    if (this.round >= this.session.config.rounds) {
      this.runner.body.act('victory', 5000);
      this.finish(true);
      return;
    }
    this.round++;
    this.tries = this.mistakes = 0;
    this.collected = [];
    this.choice = this.word = null;
    this.word = this.round % 2 === 0 ? this.session.nextCollection() : null;
    if (!this.word) this.choice = this.session.nextChoice(12);
    const q = (this.word ?? this.choice)!;
    this.session.bus.emit('question', q);
    this.session.say(q.question);
    this.hud({ round: [this.round, this.session.config.rounds], collected: this.word ? { items: [], size: this.word.sequence.length } : null });
    this.place(this.word ? shuffle([...this.word.sequence, ...this.word.decoys]) : this.choice!.options);
    this.busy = false;
  }

  private place(texts: string[]): void {
    const spots = shuffle([[200, 385], [480, 370], [1020, 370], [1300, 385], [180, 640], [470, 655], [1030, 655], [1310, 640], [330, 510], [1170, 510]]);
    texts.forEach((text, index) => {
      const [x, y] = spots[index % spots.length];
      const wide = [...text].length > 2;
      const w = wide ? Math.min(210, 60 + [...text].length * 17) : 78;
      const back = this.add.graphics();
      back.fillStyle(0x0d1a3f, 0.28).fillEllipse(0, 6, w * 0.8, 18);
      back.fillStyle(0xffffff).fillRoundedRect(-w / 2, -84, w, 72, 20);
      back.fillStyle(COLORS[index % COLORS.length]).fillRoundedRect(-w / 2 + 5, -79, w - 10, 62, 16);
      const label = this.fitLabel(0, -48, text, w - 14, 56, wide ? 28 : 46);
      const box = this.add.container(x, y, [back, label]).setDepth(y);
      this.tokens.push({ text, x, y, box, index, off: false });
      if (!this.session.reducedMotion) {
        box.setScale(0);
        this.tweens.add({ targets: box, scale: 1, duration: 300, delay: index * 50, ease: 'Back.easeOut' });
        this.tweens.add({ targets: [back, label], y: '-=7', duration: 800 + index * 60, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      }
    });
  }

  private clear(): void {
    for (const t of this.tokens) this.dropToken(t);
    this.tokens = [];
  }

  private dropToken(t: Token): void {
    this.tweens.killTweensOf(t.box);
    this.tweens.killTweensOf(t.box.list);
    t.box.destroy();
  }

  private touch(t: Token): void {
    if (this.choice) this.touchChoice(this.choice, t);
    else if (this.word) this.touchWord(this.word, t);
  }

  private bounceOff(t: Token): void {
    const a = Math.atan2(this.runner.y - t.y, this.runner.x - t.x);
    this.runner.knockBack(Math.cos(a) * 340, Math.sin(a) * 240, 0.3);
  }

  private touchChoice(q: ChoiceQuestion, t: Token): void {
    const correct = t.index === q.correctAnswerIndex;
    const first = this.tries === 0;
    if (first) {
      this.result.answered++;
      if (correct) this.result.correct++;
    }
    if (first || correct) this.session.answer(q, correct, first);
    if (correct) {
      this.win(t);
      return;
    }
    this.tries++;
    this.session.sfx('wrong');
    t.off = true;
    t.box.setAlpha(0.35);
    this.bounceOff(t);
    this.busy = true;
    const last = this.tries >= 2;
    this.explain(q, !last, () => {
      this.busy = false;
      if (last) this.next();
    });
  }

  private touchWord(q: CollectionQuestion, t: Token): void {
    if (t.text !== q.sequence[this.collected.length]) {
      this.mistakes++;
      this.session.sfx('wrong');
      this.bounceOff(t);
      this.toast(this.session.t('letters.other', { letter: q.sequence[this.collected.length] }), 'try');
      return;
    }
    this.collected.push(t.text);
    this.session.sfx('coin');
    this.sparkle(t.x, t.y - 45, 0xffffff);
    this.dropToken(t);
    this.tokens = this.tokens.filter((x) => x !== t);
    this.hud({ collected: { items: [...this.collected], size: q.sequence.length } });
    if (this.collected.length < q.sequence.length) return;
    const clean = this.mistakes <= 1;
    this.result.answered++;
    if (clean) this.result.correct++;
    this.session.answer(q, clean, true);
    if (!clean) this.session.answer(q, true, false);
    this.win(null, q.explanation);
  }

  private win(t: Token | null, text?: string): void {
    this.busy = true;
    this.session.sfx('goal');
    this.result.goals++;
    this.session.bus.emit('goal');
    this.celebrate(t?.x ?? this.runner.x, (t?.y ?? this.runner.y) - 60);
    this.runner.body.act('celebrate', 1300);
    const praise = this.session.t(Phaser.Math.RND.pick(['say.correct', 'say.great', 'say.bravo'] as const));
    this.toast(text ? `${praise}։ ${text}` : praise, 'good');
    this.session.say(praise);
    if (t && !this.session.reducedMotion) this.tweens.add({ targets: t.box, scale: 1.35, duration: 180, yoyo: true });
    this.time.delayedCall(1900, () => this.next());
  }

  private shoot(): void {
    const r = this.runner;
    if (!r.hasBall || this.shot) return;
    const l = Math.hypot(r.dirX, r.dirY) || 1;
    // A little help: the ball turns towards the letter Ashot is looking at.
    let a = Math.atan2(r.dirY / l, r.dirX / l);
    let best = 0.55;
    for (const t of this.tokens) {
      if (t.off) continue;
      const d = Math.atan2(t.y - r.y, t.x - r.x);
      const turn = Math.abs(Math.atan2(Math.sin(d - a), Math.cos(d - a)));
      if (turn < best) {
        best = turn;
        a = d;
      }
    }
    r.body.act('shoot', 380);
    r.hasBall = false;
    this.session.sfx('kick');
    this.shot = { x: r.x, y: r.y, vx: Math.cos(a) * 760, vy: Math.sin(a) * 760, life: 0.75 };
  }

  override update(_: number, ms: number): void {
    const dt = Math.min(ms / 1000, 0.05);
    const r = this.runner;
    if (this.keysAndTouch.pressed('shoot') && !this.busy) this.shoot();
    r.step(dt, this.keysAndTouch, this.busy);
    if (this.shot) this.moveShot(dt);
    if (!this.busy) {
      const hit = this.tokens.find((t) => !t.off && Math.hypot(t.x - r.x, (t.y - r.y) * 1.3) < 46);
      if (hit) this.touch(hit);
    }
    for (const g of this.guards) {
      g.think -= dt;
      if (g.think <= 0) {
        g.think = 1.2 + Math.random();
        const a = Math.random() < 0.55 ? Math.atan2(r.y - g.body.y, r.x - g.body.x) : Math.random() * Math.PI * 2;
        g.vx = Math.cos(a) * 125;
        g.vy = Math.sin(a) * 95;
      }
      if (!this.busy) {
        g.body.x = Phaser.Math.Clamp(g.body.x + g.vx * dt, FIELD.x, FIELD.x + FIELD.w);
        g.body.y = Phaser.Math.Clamp(g.body.y + g.vy * dt, FIELD.y, FIELD.y + FIELD.h);
      }
      g.body.face(g.vx).locomotion(this.busy ? 0 : 130, false, false).sync();
      if (!r.stun && r.hasBall && Math.hypot(g.body.x - r.x, g.body.y - r.y) < 34) {
        this.session.sfx('pass');
        r.knockBack(-g.vx, -g.vy, 0.4);
        r.loseBall(g.vx * 2, g.vy * 2);
      }
    }
    this.track(Math.min(1, dt * 6));
    this.keysAndTouch.endFrame();
  }

  private moveShot(dt: number): void {
    const s = this.shot!;
    const r = this.runner;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.life -= dt;
    r.ball.setPosition(s.x, s.y - 26).setDepth(s.y + 1);
    r.ballShadow.setPosition(s.x, s.y).setDepth(s.y);
    const hit = this.busy ? undefined : this.tokens.find((t) => !t.off && Math.hypot(t.x - s.x, (t.y - s.y) * 1.2) < 54);
    const out = s.x < FIELD.x || s.x > FIELD.x + FIELD.w || s.y < FIELD.y || s.y > FIELD.y + FIELD.h;
    if (!hit && !out && s.life > 0) return;
    this.shot = null;
    r.hasBall = true;
    r.loseBall(-s.vx * 0.25, -s.vy * 0.25);
    if (hit) this.touch(hit);
  }
}
