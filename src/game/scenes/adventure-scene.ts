import * as Phaser from 'phaser';
import type { TranslationKey } from '../../app/core/i18n/translate';
import type { ChoiceQuestion } from '../../app/core/models/question';
import { seeded } from '../art/scenery';
import { makeCity } from '../art/textures';
import { Character } from '../entities/character';
import { landOn, stepJump, type Platform } from '../systems/platformer';
import { StageScene } from './stage-scene';

const GROUND = 604;
const START = 900;
const STEP = 1350;
const LEVELS = 112;
const COLORS = [0x2f7de0, 0xe2352f, 0xf59a1b, 0x8a55e0];

interface Board { y: number; frame: Phaser.GameObjects.Graphics; label: Phaser.GameObjects.Text; closed: boolean }
interface Station { x: number; q: ChoiceQuestion; boards: Board[]; open: boolean; tries: number }
interface Hurdle { x: number; img: Phaser.GameObjects.Image; hit: number }
interface Roller { img: Phaser.GameObjects.Image; shadow: Phaser.GameObjects.Image; x: number; from: number; to: number; dir: number; speed: number }

/** «Իմ Հայաստանը»: a run through one Armenian town with jumps, coins and shots at the right answer. */
export class AdventureScene extends StageScene {
  private hero!: Character;
  private ball!: Phaser.GameObjects.Image;
  private ballShadow!: Phaser.GameObjects.Image;
  private backdrop!: Phaser.GameObjects.Image;
  private platforms: Platform[] = [];
  private hurdles: Hurdle[] = [];
  private rollers: Roller[] = [];
  private coins: Phaser.GameObjects.Image[] = [];
  private stations: Station[] = [];
  private index = 0;
  private vx = 0;
  private vy = 0;
  private stun = 0;
  private grounded = true;
  private coyote = 0;
  private frozen = false;
  private jumpHeld = false;
  private worldW = 0;
  private ending = false;
  private shot: { x: number; y: number; to: number; board: Board } | null = null;

  constructor() {
    super('adventure');
  }

  create(): void {
    this.platforms = [];
    this.hurdles = [];
    this.rollers = [];
    this.coins = [];
    this.stations = [];
    this.index = this.vx = this.vy = this.stun = 0;
    this.grounded = true;
    this.frozen = this.ending = false;
    this.shot = null;
    const { rounds, difficulty } = this.session.config;
    const city = this.session.config.city ?? 'yerevan';
    this.worldW = START + rounds * STEP + 520;

    makeCity(this, city);
    this.backdrop = this.add.image(0, 0, `city-${city}`).setOrigin(0).setDepth(-1000);
    this.drawGround();
    this.makeHero();
    const r = seeded(city.charCodeAt(0) * 97 + city.length);
    for (let i = 0; i < rounds; i++) this.buildSection(START + i * STEP - 620, i, r, difficulty !== 'easy');
    this.finishFlag(city);

    this.hero = new Character(this, 'hero', 130, GROUND);
    this.ballShadow = this.add.image(160, GROUND, 'shadow').setScale(0.24).setDepth(90);
    this.ball = this.add.image(160, GROUND - 9, 'ball').setScale(0.26).setDepth(101);
    this.ready({ joystick: true, buttons: ['shoot', 'jump', 'sprint'] }, { round: [1, rounds] });
    this.session.sfx('whistle');
    this.toast(this.session.t('adventure.how'));
    this.addStation();
  }

  protected frameCamera(): void {
    this.track(1);
  }

  private track(ease: number): void {
    const x = this.hero ? this.hero.x + (this.scale.width > this.scale.height ? 200 : 90) : 0;
    this.follow(x, 340, { x: 0, y: -40, w: this.worldW, h: 760 }, 640, 720, ease);
    const v = this.view;
    const s = Math.max((v.w * 1.25) / 1500, (GROUND + 60 - v.y) / 600);
    const w = 1500 * s;
    const p = Phaser.Math.Clamp(v.x / Math.max(1, this.worldW - v.w), 0, 1);
    this.backdrop.setDisplaySize(w, 720 * s).setPosition(v.x - p * (w - v.w), GROUND + 60 - 600 * s);
  }

  private drawGround(): void {
    const g = this.add.graphics().setDepth(-900);
    g.fillStyle(0x8a5a34).fillRect(-1200, GROUND + 26, this.worldW + 2400, 1400);
    g.fillStyle(0x6f4526);
    for (let x = -1200; x < this.worldW + 1200; x += 74) g.fillRoundedRect(x + ((x * 7) % 31), GROUND + 58 + ((x * 13) % 60), 34, 12, 6);
    g.fillStyle(0x3fa845).fillRect(-1200, GROUND - 26, this.worldW + 2400, 58);
    g.fillStyle(0x57c65a).fillRect(-1200, GROUND - 26, this.worldW + 2400, 13);
    g.fillStyle(0xffffff, 0.75).fillRect(-1200, GROUND + 8, this.worldW + 2400, 5);
  }

  private platform(x: number, y: number, w: number): void {
    this.platforms.push({ x, y, w });
    const g = this.add.graphics().setDepth(20);
    g.fillStyle(0x0d1a3f, 0.18).fillRoundedRect(x + 4, y + 6, w, 26, 12);
    g.fillStyle(0x8a5a34).fillRoundedRect(x, y, w, 26, 12);
    g.fillStyle(0x57c65a).fillRoundedRect(x, y - 3, w, 14, { tl: 10, tr: 10, bl: 4, br: 4 });
  }

  private coin(x: number, y: number): void {
    const c = this.add.image(x, y, 'coin').setScale(0.6).setDepth(60);
    this.coins.push(c);
    if (!this.session.reducedMotion) this.tweens.add({ targets: c, scaleX: 0.12, duration: 520, yoyo: true, repeat: -1, delay: x % 400 });
  }

  /** Hurdles, platforms and coins on the way to a station. */
  private buildSection(x: number, i: number, r: () => number, moving: boolean): void {
    // The ground before the first step stays free, because that is where the child has to jump.
    for (const dx of i % 2 ? [40, 375] : [100, 385]) {
      const hx = x + dx + r() * 20;
      this.hurdles.push({ x: hx, img: this.add.image(hx, GROUND + 2, 'hurdle').setOrigin(0.5, 1).setScale(0.55).setDepth(70), hit: 0 });
      this.coin(hx, GROUND - 126);
    }
    const py = GROUND - 104 - r() * 14;
    this.platform(x + 200, py, 170);
    [230, 285, 340].forEach((dx) => this.coin(x + dx, py - 26));
    if (i % 2) {
      this.platform(x + 400, py - 98, 150);
      [440, 505].forEach((dx) => this.coin(x + dx, py - 124));
    }
    if (moving && i > 0) {
      const from = x - 60;
      const shadow = this.add.image(from, GROUND, 'shadow').setScale(0.34).setDepth(68);
      const img = this.add.image(from, GROUND - 17, 'ball').setScale(0.46).setTint(0xffb36b).setDepth(69);
      this.rollers.push({ img, shadow, x: from, from, to: x + 420, dir: 1, speed: this.session.config.difficulty === 'hard' ? 150 : 105 });
    }
  }

  private addStation(): void {
    const x = START + this.index * STEP + 380;
    const q = this.session.nextChoice(15);
    this.session.bus.emit('question', q);
    this.session.say(q.question);
    const n = q.options.length;
    // Steps climb towards the boards, one for every height.
    for (let k = 1; k < n; k++) this.platform(x - 230 - (n - 1 - k) * 128, GROUND - k * LEVELS, 118);
    const boards = q.options.map((o, i): Board => {
      const y = GROUND - 48 - i * LEVELS;
      const frame = this.add.graphics().setDepth(40);
      const board: Board = { y, frame, label: this.fitLabel(x + 60, y, o, 200, 78, 34).setDepth(41), closed: false };
      this.paintBoard(board, x, i, 'open');
      return board;
    });
    this.stations.push({ x, q, boards, open: false, tries: 0 });
    this.hud({ round: [this.index + 1, this.session.config.rounds] });
  }

  private paintBoard(b: Board, x: number, i: number, state: 'open' | 'right' | 'wrong'): void {
    const c = state === 'right' ? 0x2fb457 : state === 'wrong' ? 0x59607a : COLORS[i % 4];
    b.frame.clear().fillStyle(0x0d1a3f, 0.28).fillRoundedRect(x - 44, b.y - 42, 216, 96, 16);
    b.frame.fillStyle(0xffffff).fillRoundedRect(x - 50, b.y - 48, 216, 96, 16).fillStyle(c).fillRoundedRect(x - 44, b.y - 42, 204, 84, 12);
    b.frame.fillStyle(0xffffff).fillTriangle(x - 50, b.y - 13, x - 50, b.y + 13, x - 68, b.y);
    if (state === 'wrong') b.label.setAlpha(0.4);
  }

  private finishFlag(city: string): void {
    const x = this.worldW - 230;
    const g = this.add.graphics().setDepth(30);
    g.fillStyle(0x5b6478).fillRect(x - 5, GROUND - 250, 10, 250);
    ['0xd42a2f', '0x1f3f9e', '0xf59a1b'].forEach((c, i) => g.fillStyle(Number(c)).fillRect(x + 5, GROUND - 248 + i * 26, 130, 26));
    this.label(x + 10, GROUND - 290, this.session.t(`city.${city}` as TranslationKey), 40, '#ffe27a').setDepth(31);
  }

  private shoot(): void {
    const s = this.stations[this.index];
    if (this.shot || !s || s.open) return;
    this.hero.act('shoot', 380);
    this.session.sfx('kick');
    const near = this.hero.x > s.x - 800 && this.hero.x < s.x;
    const from = this.hero.y - 34;
    const board = near ? s.boards.filter((b) => !b.closed).reduce((a, b) => (Math.abs(b.y - from) < Math.abs(a.y - from) ? b : a)) : null;
    if (!board || Math.abs(board.y - from) > LEVELS * 0.62) {
      this.tweens.add({ targets: this.ball, x: this.hero.x + 170, duration: 260, yoyo: true, ease: 'Quad.easeOut' });
      this.toast(this.session.t(near ? 'adventure.closed' : 'adventure.far'));
      return;
    }
    this.hero.face(1);
    this.shot = { x: this.hero.x + 24, y: from, to: s.x - 40, board };
  }

  private hitBoard(b: Board): void {
    const s = this.stations[this.index];
    const i = s.boards.indexOf(b);
    const correct = i === s.q.correctAnswerIndex;
    const first = s.tries === 0;
    if (first) {
      this.result.answered++;
      if (correct) this.result.correct++;
    }
    if (first || correct) this.session.answer(s.q, correct, first);
    if (correct) {
      s.open = true;
      this.result.goals++;
      this.session.bus.emit('goal');
      this.session.sfx('goal');
      this.paintBoard(b, s.x, i, 'right');
      this.celebrate(s.x + 40, b.y);
      this.hero.act('celebrate', 900);
      const text = this.session.t(Phaser.Math.RND.pick(['say.correct', 'say.great', 'say.bravo'] as const));
      this.toast(`${text}։ ${s.q.explanation}`, 'good');
      this.session.say(text);
      s.boards.forEach((k) => this.tweens.add({ targets: [k.frame, k.label], y: '-=500', alpha: 0, duration: 700, delay: 500, ease: 'Back.easeIn' }));
      this.index++;
      if (this.index < this.session.config.rounds) this.addStation();
      else this.session.bus.emit('question', null);
      return;
    }
    s.tries++;
    b.closed = true;
    this.session.sfx('wrong');
    this.paintBoard(b, s.x, i, 'wrong');
    if (s.tries >= 2) this.paintBoard(s.boards[s.q.correctAnswerIndex], s.x, s.q.correctAnswerIndex, 'right');
    this.frozen = true;
    this.explain(s.q, s.tries < 2, () => (this.frozen = false));
  }

  override update(_: number, ms: number): void {
    const dt = Math.min(ms / 1000, 0.04);
    this.stun = Math.max(0, this.stun - dt);
    const m = this.frozen || this.ending ? { x: 0, y: 0 } : this.keysAndTouch.move;
    const sprint = this.keysAndTouch.isDown('sprint');
    const target = m.x * (sprint ? 400 : 285) * (this.stun ? 0.35 : 1);
    this.vx += (target - this.vx) * Math.min(1, dt * (this.grounded ? 12 : 6));

    // Jump: the button, or up on the keyboard and the joystick. A short grace time after an edge.
    const wantsJump = m.y < -0.6 || (!this.frozen && this.keysAndTouch.isDown('jump'));
    this.coyote = this.grounded ? 0.1 : Math.max(0, this.coyote - dt);
    if (wantsJump && !this.jumpHeld && this.coyote > 0) {
      this.vy = -800;
      this.grounded = false;
      this.coyote = 0;
      this.session.sfx('jump');
      this.hero.act('jump', 60);
    }
    this.jumpHeld = wantsJump;

    const station = this.stations[this.index];
    const wall = station && !station.open ? station.x - 74 : this.worldW - 120;
    this.hero.x = Phaser.Math.Clamp(this.hero.x + this.vx * dt, 40, wall);
    const before = this.hero.y;
    const fall = stepJump(this.hero.y, this.vy, dt, wantsJump);
    const drop = m.y > 0.6;
    const floor = landOn(this.platforms, this.hero.x, before, fall.y, GROUND, drop);
    if (fall.vy >= 0 && floor !== null) {
      this.hero.y = floor;
      this.vy = 0;
      this.grounded = true;
    } else {
      this.hero.y = fall.y;
      this.vy = fall.vy;
      this.grounded = false;
    }
    this.hero.face(this.vx);
    if (!this.grounded) this.hero.play('jump');
    else this.hero.locomotion(Math.abs(this.vx), true, sprint);
    this.hero.sync(100);
    this.hero.shadow.setPosition(this.hero.x, (landOn(this.platforms, this.hero.x, this.hero.y, 9999, GROUND, false) ?? GROUND));

    this.hitThings(dt);
    if (this.keysAndTouch.pressed('shoot') && !this.frozen) this.shoot();
    this.moveBall(dt);
    if (this.index >= this.session.config.rounds && !this.ending && this.hero.x > this.worldW - 300) this.arrive();
    this.track(Math.min(1, dt * 6));
    this.keysAndTouch.endFrame();
  }

  private hitThings(dt: number): void {
    const { x, y } = this.hero;
    for (const h of this.hurdles) {
      h.hit = Math.max(0, h.hit - dt);
      if (!h.hit && Math.abs(h.x - x) < 24 && y > GROUND - 22) this.bump(h.img, () => (h.hit = 1.2), h.x);
    }
    for (const r of this.rollers) {
      if (!this.frozen) r.x += r.dir * r.speed * dt;
      if (r.x > r.to) r.dir = -1;
      if (r.x < r.from) r.dir = 1;
      r.img.setPosition(r.x, GROUND - 17).setAngle(r.img.angle + r.dir * r.speed * dt * 2.6);
      r.shadow.setX(r.x);
      if (!this.stun && Math.abs(r.x - x) < 34 && y > GROUND - 34) this.bump(null, () => undefined, r.x);
    }
    this.coins = this.coins.filter((c) => {
      if (Math.hypot(c.x - x, c.y - (y - 48)) > 52) return true;
      this.tweens.killTweensOf(c);
      this.coinAt(c.x, c.y);
      c.destroy();
      return false;
    });
  }

  private bump(img: Phaser.GameObjects.Image | null, mark: () => void, from: number): void {
    mark();
    this.stun = 0.5;
    this.vx = this.hero.x < from ? -240 : 240;
    this.session.sfx('bounce');
    if (img) this.tweens.add({ targets: img, angle: this.hero.x < from ? 24 : -24, duration: 120, yoyo: true, hold: 300 });
  }

  private moveBall(dt: number): void {
    const s = this.shot;
    if (s) {
      s.x += 1250 * dt;
      const y = s.y + (s.board.y - s.y) * Phaser.Math.Clamp(1 - (s.to - s.x) / 400, 0, 1);
      this.ball.setPosition(s.x, y).setAngle(this.ball.angle + 25);
      this.ballShadow.setVisible(false);
      if (s.x >= s.to) {
        this.shot = null;
        this.sparkle(s.to, y, 0xffffff);
        this.hitBoard(s.board);
      }
      return;
    }
    if (this.ending) return;
    const dir = this.hero.facesLeft ? -1 : 1;
    const speed = Math.abs(this.vx);
    const reach = 26 + (speed > 40 ? Math.max(0, Math.sin(this.time.now / 90)) * 12 : 0);
    const k = Math.min(1, dt * 18);
    const nx = this.ball.x + (this.hero.x + dir * reach - this.ball.x) * k;
    this.ball.angle += (nx - this.ball.x) * 4;
    this.ball.setPosition(nx, this.ball.y + (this.hero.y - 9 - this.ball.y) * Math.min(1, dt * 26));
    this.ballShadow.setVisible(this.grounded).setPosition(nx, this.hero.y);
  }

  private arrive(): void {
    this.ending = true;
    const city = this.session.config.city ?? 'yerevan';
    this.hero.act('victory', 6000);
    this.celebrate(this.worldW - 220, GROUND - 200, true);
    this.session.sfx('achievement');
    const text = this.session.t('adventure.arrived', { city: this.session.t(`city.${city}` as TranslationKey) });
    this.toast(text, 'good');
    this.session.say(text);
    this.time.delayedCall(2000, () => this.finish(true));
  }
}
