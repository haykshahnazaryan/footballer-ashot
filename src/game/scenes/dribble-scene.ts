import * as Phaser from 'phaser';
import type { ChoiceQuestion } from '../../app/core/models/question';
import { Character } from '../entities/character';
import { Runner } from '../entities/runner';
import { StageScene } from './stage-scene';

const TOP = 330;
const BOTTOM = 664;
const FIRST = 760;
const STEP = 1050;
const COLORS = [0x2f7de0, 0xe2352f, 0xf59a1b, 0x8a55e0];

interface Gate { y0: number; y1: number; closed: boolean; frame: Phaser.GameObjects.Graphics; label: Phaser.GameObjects.Text }
interface GateLine { x: number; q: ChoiceQuestion; gates: Gate[]; tries: number; passed: boolean }
interface Obstacle { x: number; y: number; img: Phaser.GameObjects.Image; hit: number }
interface Guard { body: Character; y0: number; y1: number; speed: number; dir: number }

/** «Տրամաբանական դրիբլինգ»: a course where the gate with the right answer lets Ashot through. */
export class DribbleScene extends StageScene {
  private runner!: Runner;
  private lines: GateLine[] = [];
  private cones: Obstacle[] = [];
  private coins: Phaser.GameObjects.Image[] = [];
  private guards: Guard[] = [];
  private index = 0;
  private frozen = false;
  private worldW = 0;
  private finishing = false;

  constructor() {
    super('dribble');
  }

  create(): void {
    this.lines = [];
    this.cones = [];
    this.coins = [];
    this.guards = [];
    this.index = 0;
    this.frozen = this.finishing = false;
    const { rounds, difficulty } = this.session.config;
    this.worldW = FIRST + rounds * STEP + 380;

    this.drawStadium(-900, this.worldW + 1800, TOP - 30, 2);
    this.drawGrass(-900, TOP - 30, this.worldW + 1800, 1500);
    const lines = this.add.graphics().setDepth(-960).lineStyle(6, 0xffffff, 0.85);
    lines.strokeRect(20, TOP - 12, this.worldW - 40, BOTTOM - TOP + 34);
    this.makeHero();
    this.makeTeams(2, 0);

    for (let i = 0; i < rounds; i++) {
      const x = FIRST + i * STEP;
      this.scatter(x - STEP + 330, x - 190, difficulty !== 'easy' && i > 0, i);
    }
    this.drawFinish();
    this.runner = new Runner(this, 120, (TOP + BOTTOM) / 2, { x: 40, y: TOP, w: this.worldW - 80, h: BOTTOM - TOP });

    this.ready({ joystick: true, buttons: ['sprint'] }, { round: [1, rounds] });
    this.session.sfx('whistle');
    this.toast(this.session.t('dribble.how'));
    this.addLine();
  }

  protected frameCamera(): void {
    this.track(1);
  }

  private track(ease: number): void {
    const x = this.runner ? this.runner.x + (this.scale.width > this.scale.height ? 190 : 110) : 0;
    this.follow(x, 380, { x: 0, y: -40, w: this.worldW, h: 760 }, 640, 720, ease);
  }

  private scatter(x0: number, x1: number, guard: boolean, seed: number): void {
    const mid = (TOP + BOTTOM) / 2;
    for (let k = 0; k < 4; k++) {
      const x = x0 + ((x1 - x0) / 4) * (k + 0.5);
      const up = (k + seed) % 2 === 0;
      const y = up ? TOP + 70 : BOTTOM - 60;
      if (k < 3) {
        for (const dy of [0, up ? 62 : -62]) {
          const cy = y + dy;
          this.cones.push({ x, y: cy, img: this.add.image(x, cy, 'cone').setOrigin(0.5, 0.88).setScale(0.62).setDepth(cy), hit: 0 });
        }
      }
      const coin = this.add.image(x, up ? BOTTOM - 70 : TOP + 70, 'coin').setScale(0.6);
      coin.setDepth(coin.y);
      this.coins.push(coin);
      if (!this.session.reducedMotion) this.tweens.add({ targets: coin, scaleX: 0.12, duration: 520, yoyo: true, repeat: -1, delay: k * 120 });
    }
    if (guard) {
      const body = new Character(this, `rival-${seed % 2}`, (x0 + x1) / 2 + 60, mid);
      this.guards.push({ body, y0: TOP + 30, y1: BOTTOM - 20, speed: this.session.config.difficulty === 'hard' ? 150 : 105, dir: 1 });
    }
  }

  private drawFinish(): void {
    const x = this.worldW - 150;
    const g = this.add.graphics().setDepth(TOP);
    g.fillStyle(0x0b1a33, 0.28).fillRect(x, TOP + 50, 86, 190);
    g.lineStyle(2, 0xffffff, 0.5);
    for (let i = 0; i <= 5; i++) g.lineBetween(x + i * 17, TOP + 50, x + i * 17, TOP + 240);
    for (let i = 0; i <= 10; i++) g.lineBetween(x, TOP + 50 + i * 19, x + 86, TOP + 50 + i * 19);
    g.lineStyle(10, 0xffffff).strokeRect(x, TOP + 50, 86, 190);
  }

  private addLine(): void {
    const x = FIRST + this.index * STEP;
    const q = this.session.nextChoice(14);
    this.session.bus.emit('question', q);
    this.session.say(q.question);
    const n = q.options.length;
    const h = (BOTTOM + 14 - TOP + 8) / n;
    const gates = q.options.map((o, i): Gate => {
      const y0 = TOP - 8 + i * h;
      const y1 = y0 + h;
      const frame = this.add.graphics().setDepth(y1 - 4);
      const label = this.fitLabel(x + 6, y0 + h / 2 - 4, o, 184, h - 22, n > 3 ? 32 : 38).setDepth(y1 + 1);
      const gate = { y0, y1, closed: false, frame, label };
      this.paintGate(gate, x, i, 'open');
      return gate;
    });
    this.lines.push({ x, q, gates, tries: 0, passed: false });
    this.hud({ round: [this.index + 1, this.session.config.rounds] });
  }

  private paintGate(g: Gate, x: number, i: number, state: 'open' | 'right' | 'wrong'): void {
    const c = state === 'right' ? 0x2fb457 : state === 'wrong' ? 0x59607a : COLORS[i % 4];
    const h = g.y1 - g.y0;
    g.frame.clear();
    g.frame.fillStyle(0x0d1a3f, 0.25).fillRoundedRect(x - 96, g.y0 + 9, 204, h - 10, 14);
    g.frame.fillStyle(c, state === 'right' ? 0.55 : 0.92).fillRoundedRect(x - 100, g.y0 + 5, 204, h - 12, 14);
    g.frame.lineStyle(4, 0xffffff, 0.95).strokeRoundedRect(x - 100, g.y0 + 5, 204, h - 12, 14);
    if (state === 'wrong') {
      g.frame.lineStyle(7, 0xef3e3e, 0.95);
      g.frame.lineBetween(x - 88, g.y0 + 16, x + 92, g.y1 - 18).lineBetween(x - 88, g.y1 - 18, x + 92, g.y0 + 16);
      g.label.setAlpha(0.45);
    }
  }

  private checkGate(): void {
    const line = this.lines[this.index];
    if (!line || line.passed || this.runner.x < line.x - 104) return;
    const i = line.gates.findIndex((g) => this.runner.y >= g.y0 && this.runner.y < g.y1);
    const gate = line.gates[Math.max(0, i)];
    if (gate.closed) {
      this.runner.body.x = line.x - 106;
      this.runner.knockBack(-260, 0, 0.25);
      return;
    }
    const correct = i === line.q.correctAnswerIndex;
    const first = line.tries === 0;
    if (first) {
      this.result.answered++;
      if (correct) this.result.correct++;
    }
    if (first || correct) this.session.answer(line.q, correct, first);
    if (correct) {
      line.passed = true;
      this.session.sfx('correct');
      line.gates.forEach((g, k) => {
        if (k === i) {
          this.paintGate(g, line.x, k, 'right');
          g.frame.setDepth(TOP - 20);
          g.label.setDepth(TOP - 19);
        }
        this.tweens.add({ targets: [g.frame, g.label], alpha: 0, delay: k === i ? 900 : 0, duration: 400 });
      });
      this.celebrate(line.x, gate.y0);
      const text = this.session.t(Phaser.Math.RND.pick(['say.correct', 'say.great', 'say.can'] as const));
      this.toast(text, 'good');
      this.session.say(text);
      this.index++;
      if (this.index < this.session.config.rounds) this.addLine();
      else {
        this.session.bus.emit('question', null);
        this.toast(this.session.t('dribble.finish'));
      }
      return;
    }
    line.tries++;
    gate.closed = true;
    this.session.sfx('wrong');
    this.paintGate(gate, line.x, i, 'wrong');
    this.runner.body.x = line.x - 110;
    this.runner.knockBack(-420, 0, 0.35);
    if (line.tries >= 2) this.paintGate(line.gates[line.q.correctAnswerIndex], line.x, line.q.correctAnswerIndex, 'right');
    this.frozen = true;
    this.explain(line.q, line.tries < 2, () => (this.frozen = false));
  }

  override update(_: number, ms: number): void {
    const dt = Math.min(ms / 1000, 0.05);
    this.runner.step(dt, this.keysAndTouch, this.frozen);
    const r = this.runner;
    for (const c of this.cones) {
      c.hit = Math.max(0, c.hit - dt);
      if (!c.hit && Math.hypot(c.x - r.x, (c.y - r.y) * 1.4) < 26) {
        c.hit = 1.2;
        this.session.sfx('bounce');
        r.knockBack(-r.vx * 0.5, (r.y > c.y ? 1 : -1) * 150, 0.4);
        r.loseBall(180, (r.y > c.y ? -1 : 1) * 90);
        this.tweens.add({ targets: c.img, angle: r.vx > 0 ? 55 : -55, duration: 140, yoyo: true, hold: 500 });
      }
    }
    this.coins = this.coins.filter((c) => {
      if (Math.hypot(c.x - r.x, c.y - r.y) > 40) return true;
      this.tweens.killTweensOf(c);
      this.coinAt(c.x, c.y);
      c.destroy();
      return false;
    });
    for (const g of this.guards) {
      if (!this.frozen) g.body.y += g.dir * g.speed * dt;
      if (g.body.y > g.y1) g.dir = -1;
      if (g.body.y < g.y0) g.dir = 1;
      g.body.face(r.x - g.body.x).locomotion(this.frozen ? 0 : g.speed, false, false).sync();
      if (!r.stun && Math.hypot(g.body.x - r.x, g.body.y - r.y) < 34) {
        this.session.sfx('pass');
        r.knockBack(-260, g.dir * 120, 0.5);
        r.loseBall(220, -g.dir * 120);
        this.toast(this.session.t('dribble.guard'));
      }
    }
    if (!this.frozen) this.checkGate();
    if (this.index >= this.session.config.rounds && !this.finishing && r.x > this.worldW - 330) this.shootFinish();
    this.track(Math.min(1, dt * 6));
    this.keysAndTouch.endFrame();
  }

  private shootFinish(): void {
    this.finishing = this.frozen = true;
    this.session.sfx('kick');
    const x = this.worldW - 105;
    const y = (TOP + BOTTOM) / 2 - 30;
    this.runner.kickTo(x, y, 420, this, () => {
      this.result.goals++;
      this.session.bus.emit('goal');
      this.session.sfx('goal');
      this.celebrate(x, y - 40, true);
      this.runner.body.act('celebrate', 4000);
      const text = this.session.t('say.goal');
      this.toast(text, 'good');
      this.session.say(text);
      this.time.delayedCall(1700, () => this.finish(true));
    });
  }
}
