import * as Phaser from 'phaser';
import type { Sfx } from '../../app/core/services/audio.service';
import type { TranslationKey } from '../../app/core/i18n/translate';
import { CONE_COLORS, type ConeColor } from '../art/textures';
import { Character } from '../entities/character';
import { checkStep, makeDeck, makeSequence } from '../systems/memory';
import { StageScene } from './stage-scene';

const COLORS = Object.keys(CONE_COLORS) as ConeColor[];
const SHIRTS = [0xd42a2f, 0x2450c4, 0xffcf1a, 0x23252e, 0x1ba3e6, 0xf0b92b, 0x2fb457, 0x8a55e0];
const CENTER = { x: 640, y: 478 };

type Spot = { x: number; y: number; img: Phaser.GameObjects.Image | Phaser.GameObjects.Sprite; glow: Phaser.GameObjects.Graphics };
type Game = 'cones' | 'shirts' | 'passes' | 'positions';

/** «Հիշողության մարզում»: coloured cones, matching shirts, the order of passes and who stood where. */
export class MemoryScene extends StageScene {
  private hero!: Character;
  private ball!: Phaser.GameObjects.Image;
  private round = 0;
  private spots: Spot[] = [];
  private extras: Phaser.GameObjects.GameObject[] = [];
  private characters: Character[] = [];
  private sequence: number[] = [];
  private done = 0;
  private tries = 0;
  private accept: ((i: number) => void) | null = null;
  private cursor = -1;

  constructor() {
    super('memory');
  }

  create(): void {
    this.round = 0;
    this.spots = [];
    this.extras = [];
    this.characters = [];
    this.accept = null;
    this.drawStadium(-900, 3080, 268, 2);
    this.drawGrass(-900, 268, 3080, 1700);
    const g = this.add.graphics().setDepth(-960).lineStyle(6, 0xffffff, 0.8);
    g.strokeEllipse(CENTER.x, CENTER.y + 10, 640, 330).fillStyle(0xffffff, 0.8).fillEllipse(CENTER.x, CENTER.y + 10, 16, 9);
    this.makeHero();
    this.makeTeams(1, 3);
    this.hero = new Character(this, 'hero', CENTER.x, CENTER.y + 20, 1.05);
    this.ball = this.add.image(CENTER.x + 34, CENTER.y + 12, 'ball').setScale(0.28);
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      const w = this.cameras.main.getWorldPoint(p.x, p.y);
      let best = -1;
      let bestD = 78;
      this.spots.forEach((s, i) => {
        const d = Math.hypot(s.x - w.x, s.y - 28 - w.y);
        if (d < bestD) {
          bestD = d;
          best = i;
        }
      });
      if (best >= 0) this.choose(best);
    });
    this.ready({ joystick: false, buttons: [] }, { round: [1, this.session.config.rounds] });
    this.next();
  }

  protected frameCamera(): void {
    this.fitRect(286, 150, 708, 560, this.scale.height > this.scale.width ? 0.55 : 0.85);
  }

  private get level(): number {
    return { easy: 0, medium: 1, hard: 2 }[this.session.config.difficulty];
  }

  private next(): void {
    this.wipe();
    if (this.round >= this.session.config.rounds) {
      this.hero.act('victory', 5000);
      this.finish(true);
      return;
    }
    const game = (['cones', 'shirts', 'passes', 'positions'] as Game[])[this.round % 4];
    this.round++;
    this.tries = 0;
    this.hud({ round: [this.round, this.session.config.rounds] });
    this.hero.setVisible(game === 'cones' || game === 'passes');
    this.ball.setVisible(game === 'cones' || game === 'passes');
    this.toast(this.session.t(`memory.${game}` as TranslationKey));
    this.session.say(this.session.t(`memory.${game}` as TranslationKey));
    if (game === 'shirts') this.playShirts();
    else if (game === 'positions') this.playPositions();
    else this.playSequence(game);
  }

  private wipe(): void {
    this.accept = null;
    this.cursor = -1;
    for (const s of this.spots) {
      this.tweens.killTweensOf(s.img);
      s.img.destroy();
      s.glow.destroy();
    }
    this.characters.forEach((c) => c.destroy());
    this.extras.forEach((e) => e.destroy());
    this.spots = [];
    this.characters = [];
    this.extras = [];
  }

  private passed(): void {
    this.accept = null;
    const first = this.tries === 0;
    this.result.answered++;
    if (first) this.result.correct++;
    this.session.bus.emit('memory:round');
    this.session.sfx('goal');
    this.celebrate(CENTER.x, CENTER.y - 60);
    if (this.hero.sprite.visible) this.hero.act('celebrate', 1300);
    const text = this.session.t(Phaser.Math.RND.pick(['say.memory', 'say.great', 'say.bravo'] as const));
    this.toast(text, 'good');
    this.session.say(text);
    this.time.delayedCall(1800, () => this.next());
  }

  private choose(i: number): void {
    this.accept?.(i);
  }

  // Cones and passes -----------------------------------------------------

  private playSequence(game: 'cones' | 'passes'): void {
    const n = game === 'cones' ? 4 + this.level : 3 + (this.level ? 1 : 0);
    for (let i = 0; i < n; i++) {
      const a = Math.PI + (Math.PI * (i + 0.5)) / n;
      const spread = game === 'cones' ? a * 2 - Math.PI / 2 : a;
      const x = CENTER.x + Math.cos(game === 'cones' ? spread : a) * 280;
      const y = CENTER.y + 14 + Math.sin(game === 'cones' ? spread : a) * 136;
      const glow = this.add.graphics().setDepth(y - 1);
      if (game === 'cones') {
        const img = this.add.image(x, y, `cone-${COLORS[i]}`).setOrigin(0.5, 0.88).setScale(1.05).setDepth(y);
        this.spots.push({ x, y, img, glow });
      } else {
        const c = new Character(this, i < 3 ? `mate-${i}` : 'rival-0', x, y + 26, 0.95).face(CENTER.x - x).sync();
        this.characters.push(c);
        const badge = this.label(x, y - 104, String(i + 1), 30, '#ffe27a').setDepth(2000);
        this.extras.push(badge);
        this.spots.push({ x, y: y + 26, img: c.sprite, glow });
      }
    }
    this.sequence = makeSequence(3 + this.level + (this.round > 4 ? 1 : 0), n);
    this.time.delayedCall(1300, () => this.show());
  }

  private show(): void {
    this.accept = null;
    this.done = 0;
    this.resetBall();
    const step = this.level === 2 ? 620 : 780;
    this.sequence.forEach((s, i) => this.time.delayedCall(i * step, () => this.flash(s, step * 0.72, true)));
    this.time.delayedCall(this.sequence.length * step + 150, () => {
      this.toast(this.session.t('memory.yourTurn'));
      this.resetBall();
      this.accept = (i) => this.pick(i);
    });
  }

  private flash(i: number, ms: number, withBall: boolean): void {
    const s = this.spots[i];
    if (!s) return;
    this.session.sfx(`tone${(i % 6) + 1}` as Sfx);
    s.glow.clear().fillStyle(0xffe27a, 0.75).fillEllipse(s.x, s.y + 2, 112, 44).lineStyle(5, 0xffffff).strokeEllipse(s.x, s.y + 2, 112, 44);
    this.time.delayedCall(ms, () => s.glow.active && s.glow.clear());
    if (!this.session.reducedMotion) this.tweens.add({ targets: s.img, scale: s.img.scale * 1.16, duration: ms / 2, yoyo: true });
    if (withBall) this.roll(s);
  }

  private roll(s: Spot): void {
    this.tweens.add({ targets: this.ball, x: s.x, y: s.y - 6, angle: this.ball.angle + 360, duration: 260, onUpdate: () => this.ball.setDepth(this.ball.y + 2) });
  }

  private resetBall(): void {
    this.tweens.add({ targets: this.ball, x: this.hero.x + 34, y: this.hero.y - 8, duration: 220 });
  }

  private pick(i: number): void {
    const r = checkStep(this.sequence, this.done, i);
    this.hero.face(this.spots[i].x - this.hero.x);
    this.hero.act('pass', 300);
    this.flash(i, 300, true);
    if (r === 'wrong') {
      this.accept = null;
      this.tries++;
      this.time.delayedCall(320, () => this.session.sfx('wrong'));
      this.toast(this.session.t('memory.again'), 'try');
      this.time.delayedCall(1300, () => this.show());
      return;
    }
    this.done++;
    if (r === 'complete') this.time.delayedCall(350, () => this.passed());
  }

  // Shirts ---------------------------------------------------------------

  private drawCard(g: Phaser.GameObjects.Graphics, shirt: number | null): void {
    g.clear().fillStyle(0x0d1a3f, 0.35).fillRoundedRect(-47, -53, 98, 114, 14);
    g.fillStyle(shirt === null ? 0x2450c4 : 0xffffff).fillRoundedRect(-49, -57, 98, 114, 14).lineStyle(4, 0xffffff).strokeRoundedRect(-49, -57, 98, 114, 14);
    if (shirt === null) {
      g.fillStyle(0xf59a1b).fillCircle(0, 0, 23).fillStyle(0xffffff).fillCircle(0, 0, 15);
      return;
    }
    const color = SHIRTS[shirt];
    g.fillStyle(color).lineStyle(3, 0x1a1c2e);
    const pts = [[-18, -34], [-38, -20], [-29, -3], [-20, -9], [-20, 36], [20, 36], [20, -9], [29, -3], [38, -20], [18, -34], [0, -26]].map(([x, y]) => new Phaser.Math.Vector2(x, y));
    g.fillPoints(pts, true).strokePoints(pts, true);
    // Stripes and dots keep the pairs distinct without relying on colour.
    g.fillStyle(0xffffff, 0.92);
    const mark = shirt % 4;
    if (mark === 0) g.fillRect(-20, 4, 40, 8);
    else if (mark === 1) g.fillRect(-5, -26, 10, 62);
    else if (mark === 2) g.fillCircle(0, 6, 10);
    else g.fillTriangle(-13, 18, 13, 18, 0, -8);
    if (shirt >= 4) g.fillRect(-20, 27, 40, 5);
  }

  private playShirts(): void {
    const pairs = 4 + this.level;
    const cols = pairs > 4 ? pairs : 4;
    const deck = makeDeck(pairs);
    const cards: { g: Phaser.GameObjects.Graphics; v: number; open: boolean; gone: boolean }[] = [];
    let open: number[] = [];
    let left = pairs;
    let misses = 0;
    deck.forEach((v, i) => {
      const x = CENTER.x + ((i % cols) - (cols - 1) / 2) * 110;
      const y = 390 + Math.floor(i / cols) * 140;
      const g = this.add.graphics({ x, y }).setDepth(1500);
      this.extras.push(g);
      this.drawCard(g, v);
      cards.push({ g, v, open: false, gone: false });
      const glow = this.add.graphics().setDepth(1400);
      const img = this.add.image(x, y, 'spark').setAlpha(0.001);
      this.spots.push({ x, y: y + 28, img, glow });
    });
    const flip = (i: number, face: boolean) => {
      const c = cards[i];
      c.open = face;
      if (this.session.reducedMotion) {
        this.drawCard(c.g, face ? c.v : null);
        return;
      }
      this.tweens.add({ targets: c.g, scaleX: 0, duration: 110, onComplete: () => {
        this.drawCard(c.g, face ? c.v : null);
        this.tweens.add({ targets: c.g, scaleX: 1, duration: 110 });
      } });
    };
    // Every card is shown at first, so this is memory and not luck.
    this.time.delayedCall(2600 + pairs * 350, () => {
      cards.forEach((_, i) => flip(i, false));
      this.accept = (i) => {
        const c = cards[i];
        if (c.open || c.gone || open.length === 2) return;
        this.session.sfx('click');
        flip(i, true);
        open.push(i);
        if (open.length < 2) return;
        const [a, b] = open;
        if (cards[a].v === cards[b].v) {
          open = [];
          left--;
          cards[a].gone = cards[b].gone = true;
          this.time.delayedCall(260, () => {
            this.session.sfx('correct');
            for (const k of [a, b]) this.sparkle(this.spots[k].x, this.spots[k].y - 28);
          });
          if (!left) {
            this.tries = misses > pairs ? 1 : 0;
            this.time.delayedCall(650, () => this.passed());
          }
        } else {
          misses++;
          this.time.delayedCall(850, () => {
            flip(a, false);
            flip(b, false);
            open = [];
          });
        }
      };
    });
  }

  // Positions ------------------------------------------------------------

  private playPositions(): void {
    const n = 4 + this.level;
    const order = makeDeck(8).filter((v, i, all) => all.indexOf(v) === i).slice(0, n);
    const cards: Phaser.GameObjects.Graphics[] = [];
    order.forEach((v, i) => {
      const x = CENTER.x + ((i % 3) - 1) * 190;
      const y = 386 + Math.floor(i / 3) * 150;
      const g = this.add.graphics({ x, y }).setDepth(1500);
      this.drawCard(g, v);
      this.extras.push(g);
      cards.push(g);
      this.spots.push({ x, y: y + 28, img: this.add.image(x, y, 'spark').setAlpha(0.001), glow: this.add.graphics() });
    });
    const target = Math.floor(Math.random() * n);
    this.time.delayedCall(2400 + n * 300, () => {
      cards.forEach((c) => this.drawCard(c, null));
      const ask = this.add.graphics({ x: CENTER.x, y: 238 }).setDepth(1600).setScale(0.8);
      this.drawCard(ask, order[target]);
      this.extras.push(ask);
      this.toast(this.session.t('memory.where'));
      this.accept = (i) => {
        this.drawCard(cards[i], order[i]);
        if (i === target) {
          this.sparkle(this.spots[i].x, this.spots[i].y - 28);
          this.passed();
          return;
        }
        this.tries++;
        this.session.sfx('wrong');
        this.toast(this.session.t('say.again'), 'try');
        this.time.delayedCall(900, () => cards[i].active && this.accept && this.drawCard(cards[i], null));
      };
    });
  }

  override update(): void {
    // Keyboard: arrows walk through the spots, Space chooses.
    const m = this.keysAndTouch.move;
    if (this.accept && this.spots.length) {
      const dir = Math.abs(m.x) > 0.5 ? Math.sign(m.x) : Math.abs(m.y) > 0.5 ? Math.sign(m.y) : 0;
      if (dir && !this.data.get('held')) {
        this.data.set('held', true);
        this.cursor = Phaser.Math.Wrap(this.cursor + dir, 0, this.spots.length);
        this.spots.forEach((s, i) => {
          s.glow.clear();
          if (i === this.cursor) s.glow.lineStyle(6, 0xffe27a).strokeEllipse(s.x, s.y + 2, 124, 50);
        });
      } else if (!dir) this.data.set('held', false);
      if (this.keysAndTouch.pressed('shoot') && this.cursor >= 0) this.choose(this.cursor);
    }
    this.keysAndTouch.endFrame();
  }
}
