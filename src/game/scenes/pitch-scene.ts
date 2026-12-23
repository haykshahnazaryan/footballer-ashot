import * as Phaser from 'phaser';
import { Character } from '../entities/character';
import { HERO, MatchEngine, PITCH, type MatchEvent, type MatchOptions, type Player } from '../systems/match-engine';
import { StageScene } from './stage-scene';

/** The pitch is drawn slightly from above: depth is squeezed, height goes straight up. */
const K = 0.56;
const TOP = 262;
export const sy = (y: number, z = 0): number => TOP + y * K - z;

/** Draws a `MatchEngine`. Matches and the academy both build on it. */
export abstract class PitchScene extends StageScene {
  protected engine!: MatchEngine;
  protected views: Character[] = [];
  protected ball!: Phaser.GameObjects.Image;
  private ballShadow!: Phaser.GameObjects.Image;
  private ring!: Phaser.GameObjects.Graphics;
  private bar!: Phaser.GameObjects.Graphics;
  private trail = 0;

  protected buildPitch(options: MatchOptions): void {
    this.engine = new MatchEngine(options);
    const { w, h } = PITCH;
    this.drawStadium(-1000, w + 2000, TOP - 26, 2);
    this.drawGrass(-1000, TOP - 26, w + 2000, 1700, 142);
    const g = this.add.graphics().setDepth(-960).lineStyle(6, 0xffffff, 0.85);
    g.strokeRect(0, sy(0), w, h * K).lineBetween(w / 2, sy(0), w / 2, sy(h));
    g.strokeEllipse(w / 2, sy(h / 2), 270, 270 * K);
    g.fillStyle(0xffffff, 0.85).fillEllipse(w / 2, sy(h / 2), 14, 8);
    g.strokeRect(0, sy(h / 2 - 235), 250, 470 * K).strokeRect(w - 250, sy(h / 2 - 235), 250, 470 * K);
    this.drawGoal(0, -1);
    this.drawGoal(w, 1);

    this.makeHero();
    this.makeTeams(options.practice ? 0 : options.teamSize, options.teamSize - 1);
    if (!options.practice) this.makeKeepers(true);
    let mate = 0;
    let rival = 0;
    this.views = this.engine.players.map((p) => {
      const key = p.id === HERO ? 'hero' : p.role === 'keeper' ? (p.team ? 'keeper' : 'my-keeper') : p.team ? `rival-${rival++}` : `mate-${mate++}`;
      return new Character(this, key, p.x, sy(p.y), 0.94);
    });
    this.ballShadow = this.add.image(0, 0, 'shadow').setScale(0.24);
    this.ball = this.add.image(0, 0, 'ball').setScale(0.27);
    this.ring = this.add.graphics().setDepth(-900);
    this.bar = this.add.graphics().setDepth(4000);
  }

  private drawGoal(x: number, dir: 1 | -1): void {
    const y0 = PITCH.h / 2 - PITCH.goalHalf;
    const y1 = PITCH.h / 2 + PITCH.goalHalf;
    const z = PITCH.goalHeight;
    const back = x + dir * 74;
    const net = this.add.graphics().setDepth(sy(y0));
    net.fillStyle(0x0b1a33, 0.2).fillPoints([[x, sy(y0, z)], [back, sy(y0, z * 0.72)], [back, sy(y1, z * 0.72)], [x, sy(y1, z)]].map(([a, b]) => new Phaser.Math.Vector2(a, b)), true);
    net.lineStyle(1.6, 0xffffff, 0.55);
    for (let i = 0; i <= 9; i++) {
      const y = y0 + ((y1 - y0) * i) / 9;
      net.lineBetween(x, sy(y, z), back, sy(y, z * 0.72)).lineBetween(back, sy(y, z * 0.72), back, sy(y));
    }
    for (let i = 0; i <= 5; i++) {
      const bz = (z * 0.72 * i) / 5;
      net.lineBetween(back, sy(y0, bz), back, sy(y1, bz));
      const tx = x + (dir * 74 * i) / 5;
      const tz = z - (z * 0.28 * i) / 5;
      net.lineBetween(tx, sy(y0, tz), tx, sy(y1, tz)).lineBetween(tx, sy(y0), tx, sy(y0, tz));
    }
    const far = this.add.graphics().setDepth(sy(y0) + 1);
    const near = this.add.graphics().setDepth(sy(y1) + 1);
    for (const [w, c] of [[13, 0x8d99b3], [9, 0xffffff]] as const) {
      far.lineStyle(w, c).lineBetween(x, sy(y0), x, sy(y0, z)).lineBetween(x, sy(y0, z), x, sy(y1, z));
      near.lineStyle(w, c).lineBetween(x, sy(y1), x, sy(y1, z));
    }
  }

  protected frameCamera(): void {
    this.track(1);
  }

  protected track(ease: number): void {
    if (!this.engine) return;
    const { hero, ball } = this.engine;
    const portrait = this.scale.height > this.scale.width;
    this.follow(hero.x * 0.6 + ball.x * 0.4, 430, { x: -150, y: 30, w: PITCH.w + 300, h: 790 }, portrait ? 760 : 860, 720, ease);
  }

  /** Moves the match on and shows it. */
  protected play(ms: number): MatchEvent[] {
    const dt = Math.min(ms / 1000, 0.05);
    const k = this.keysAndTouch;
    const m = k.move;
    const events = this.engine.step(dt, { x: m.x, y: m.y, sprint: k.isDown('sprint'), shootHeld: k.isDown('shoot'), shootReleased: k.released('shoot'), pass: k.pressed('pass') });
    for (const e of events) this.react(e);
    this.engine.players.forEach((p, i) => this.show(p, this.views[i]));
    this.showBall();
    this.showHeroMarks();
    this.track(Math.min(1, dt * 4.5));
    k.endFrame();
    return events;
  }

  private react(e: MatchEvent): void {
    switch (e.type) {
      case 'kick':
        this.session.sfx('kick');
        this.views[e.player].act('shoot', 340);
        break;
      case 'pass':
        this.session.sfx('pass');
        this.views[e.player].act('pass', 260);
        if (e.player === HERO) this.result.passes++;
        break;
      case 'bounce':
        if (Math.hypot(this.engine.ball.vx, this.engine.ball.vy) > 200) this.session.sfx('bounce');
        break;
      case 'post':
        this.session.sfx('bounce');
        this.shake(0.004);
        break;
      case 'save':
        this.session.sfx('save');
        break;
      default:
    }
  }

  private show(p: Player, c: Character): void {
    c.x = p.x;
    c.y = sy(p.y);
    const speed = Math.hypot(p.vx, p.vy);
    c.face(Math.abs(p.vx) > 20 ? p.vx : Math.cos(p.dir));
    const own = this.engine.ball.owner === p.id;
    if (!c.busy) {
      if (p.role === 'keeper' && !own && speed < 60) c.play('ready');
      else c.locomotion(speed, own, p.id === HERO && this.keysAndTouch.isDown('sprint'));
    }
    c.sync();
  }

  private showBall(): void {
    const b = this.engine.ball;
    const y = sy(b.y);
    this.ball.angle += b.vx * 0.05;
    this.ball.setPosition(b.x, y - 9 - b.z).setDepth(y + (b.owner !== null && Math.sin(this.engine.players[b.owner].dir) < -0.3 ? -2 : 2));
    this.ballShadow.setPosition(b.x, y).setDepth(y - 3).setAlpha(Math.max(0.3, 1 - b.z / 200));
    if (b.fire && ++this.trail % 2 === 0) this.sparkle(this.ball.x, this.ball.y, 0xff8b1f, 3);
  }

  private showHeroMarks(): void {
    const { hero, charge, stamina, superShot } = this.engine;
    const y = sy(hero.y);
    this.ring.clear().lineStyle(5, superShot ? 0xff8b1f : 0xffe27a, 0.95).strokeEllipse(hero.x, y, 62, 28);
    const b = this.bar.clear();
    if (stamina < 0.98) {
      b.fillStyle(0x0d1a3f, 0.7).fillRoundedRect(hero.x - 32, y + 16, 64, 9, 4);
      b.fillStyle(0x5fd0ff).fillRoundedRect(hero.x - 30, y + 18, Math.max(5, 60 * stamina), 5, 2);
    }
    if (charge > 0) {
      const top = y - 150;
      b.fillStyle(0x0d1a3f, 0.85).fillRoundedRect(hero.x - 44, top, 88, 17, 8);
      b.fillStyle(charge > 0.8 ? 0xff7a1a : 0x38c25d).fillRoundedRect(hero.x - 41, top + 3, Math.max(9, 82 * charge), 11, 5);
    }
  }
}
