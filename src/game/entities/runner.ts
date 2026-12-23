import type * as Phaser from 'phaser';
import type { InputSystem } from '../systems/input';
import { Character } from './character';

/** Ashot running freely on the grass with the ball at his feet. */
export class Runner {
  readonly body: Character;
  readonly ball: Phaser.GameObjects.Image;
  readonly ballShadow: Phaser.GameObjects.Image;
  vx = 0;
  vy = 0;
  stun = 0;
  dirX = 1;
  dirY = 0;
  hasBall = true;
  private roll = 0;
  private loose = { x: 0, y: 0, vx: 0, vy: 0 };

  constructor(scene: Phaser.Scene, x: number, y: number, private readonly bounds: { x: number; y: number; w: number; h: number }, private readonly speed = 270) {
    this.body = new Character(scene, 'hero', x, y);
    this.ballShadow = scene.add.image(x + 30, y, 'shadow').setScale(0.24);
    this.ball = scene.add.image(x + 30, y - 9, 'ball').setScale(0.26);
  }

  get x(): number {
    return this.body.x;
  }
  get y(): number {
    return this.body.y;
  }

  step(dt: number, input: InputSystem, frozen = false): void {
    const m = frozen ? { x: 0, y: 0 } : input.move;
    this.stun = Math.max(0, this.stun - dt);
    const sprint = input.isDown('sprint');
    const v = this.speed * (sprint ? 1.45 : 1) * (this.stun ? 0.3 : 1);
    const k = Math.min(1, dt * 11);
    this.vx += (m.x * v - this.vx) * k;
    this.vy += (m.y * v * 0.82 - this.vy) * k;
    const b = this.bounds;
    this.body.x = Math.min(b.x + b.w, Math.max(b.x, this.body.x + this.vx * dt));
    this.body.y = Math.min(b.y + b.h, Math.max(b.y, this.body.y + this.vy * dt));
    if (Math.hypot(m.x, m.y) > 0.15) {
      this.dirX = m.x;
      this.dirY = m.y;
    }
    const speed = Math.hypot(this.vx, this.vy);
    this.body.face(this.vx).locomotion(speed, this.hasBall, sprint).sync();
    this.moveBall(dt, speed);
  }

  knockBack(dx: number, dy: number, seconds = 0.5): void {
    this.vx = dx;
    this.vy = dy;
    this.stun = seconds;
  }

  /** The ball rolls away and can be picked up again. */
  loseBall(vx: number, vy: number): void {
    if (!this.hasBall) return;
    this.hasBall = false;
    this.loose = { x: this.ball.x, y: this.body.y, vx, vy };
  }

  private moveBall(dt: number, speed: number): void {
    let x: number;
    let y: number;
    if (this.hasBall) {
      this.roll += dt * (4 + speed / 34);
      const reach = 27 + (speed > 40 ? Math.max(0, Math.sin(this.roll)) * 13 : 0);
      const l = Math.hypot(this.dirX, this.dirY) || 1;
      const side = this.body.facesLeft ? -1 : 1;
      const ax = Math.abs(this.dirX / l) > 0.3 ? (this.dirX / l) * reach : side * 14;
      const k = Math.min(1, dt * 20);
      x = this.ball.x + (this.body.x + ax - this.ball.x) * k;
      y = this.ball.y + 9 + (this.body.y + 4 + (this.dirY / l) * reach * 0.6 - this.ball.y - 9) * k;
    } else {
      const f = Math.exp(-1.6 * dt);
      const o = this.loose;
      o.vx *= f;
      o.vy *= f;
      o.x += o.vx * dt;
      o.y += o.vy * dt;
      const b = this.bounds;
      if (o.x < b.x || o.x > b.x + b.w) o.vx *= -1;
      if (o.y < b.y || o.y > b.y + b.h) o.vy *= -1;
      o.x = Math.min(b.x + b.w, Math.max(b.x, o.x));
      o.y = Math.min(b.y + b.h, Math.max(b.y, o.y));
      x = o.x;
      y = o.y;
      if (!this.stun && Math.hypot(x - this.body.x, y - this.body.y) < 42) this.hasBall = true;
    }
    this.ball.angle += (x - this.ball.x) * 4;
    this.ball.setPosition(x, y - 9).setDepth(y + 1);
    this.ballShadow.setPosition(x, y).setDepth(y);
  }

  kickTo(x: number, y: number, ms: number, scene: Phaser.Scene, done: () => void): void {
    this.hasBall = false;
    this.body.act('shoot', 420).face(x - this.body.x);
    this.loose = { x, y, vx: 0, vy: 0 };
    scene.tweens.add({ targets: [this.ball], x, y: y - 9, duration: ms, ease: 'Quad.easeOut', onComplete: done });
  }
}
