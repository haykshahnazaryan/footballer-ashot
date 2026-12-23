import * as Phaser from 'phaser';
import { emptyResult, type SessionResult } from '../../app/core/models/game';
import type { ChoiceQuestion } from '../../app/core/models/question';
import { ITEM_BY_ID } from '../../app/core/constants/items';
import type { AnimName } from '../art/poses';
import { heroOutfit, KEEPER_OUTFIT, MATES, RIVALS, teamKeeperOutfit, teamOutfit, usesSheet } from '../art/outfits';
import { heroLook } from '../art/rig';
import { makeProps, makeStadium } from '../art/textures';
import { STADIUMS, type StadiumTheme } from '../config/stadiums';
import { ensureCharacter } from '../entities/character';
import type { Controls, HudState, Tone } from '../events/game-bus';
import { SESSION_KEY, type GameSession } from '../events/session';
import { InputSystem } from '../systems/input';

export const FONT = '"Noto Sans Armenian", sans-serif';
export const NO_CONTROLS: Controls = { joystick: false, buttons: [] };

/** Shared ground for every scene: session, input, camera, stadium, effects and clean-up. */
export abstract class StageScene extends Phaser.Scene {
  protected session!: GameSession;
  protected keysAndTouch!: InputSystem;
  protected result!: SessionResult;
  protected theme!: StadiumTheme;
  private off: (() => void)[] = [];
  private crowd: Phaser.GameObjects.TileSprite[] = [];
  private confettiEmitter?: Phaser.GameObjects.Particles.ParticleEmitter;
  private sparkEmitter?: Phaser.GameObjects.Particles.ParticleEmitter;
  private ended = false;

  init(): void {
    this.session = this.registry.get(SESSION_KEY) as GameSession;
    this.result = emptyResult(this.session.config.mode);
    this.theme = STADIUMS[this.session.config.stadium];
    this.keysAndTouch = new InputSystem(this.session.bus);
    this.off = [];
    this.crowd = [];
    this.ended = false;
    // Zoom from the top-left corner, so world positions map to the screen without surprises.
    this.cameras.main.setOrigin(0, 0);
    const resize = () => this.frameCamera();
    this.scale.on('resize', resize);
    this.events.once('shutdown', () => {
      this.scale.off('resize', resize);
      this.off.forEach((f) => f());
      this.keysAndTouch.destroy();
      this.confettiEmitter = this.sparkEmitter = undefined;
    });
    this.listen(this.session.bus.on('game:pause', (p) => (p ? this.pauseAll() : this.resumeAll())));
    const ball = ITEM_BY_ID.get(this.session.hero.equipped.ball);
    makeProps(this, { color: ball?.color ?? '#ffffff', accent: ball?.accent ?? '#1b1d24' });
  }

  protected listen(off: () => void): void {
    this.off.push(off);
  }

  protected pauseAll(): void {
    this.keysAndTouch.reset();
    if (this.scene.isActive()) this.scene.pause();
  }
  protected resumeAll(): void {
    if (this.scene.isPaused()) this.scene.resume();
  }

  /** Tells Angular that the scene can be played. */
  protected ready(controls: Controls, hud: Partial<HudState> = {}): void {
    this.frameCamera();
    this.session.bus.emit('hud', { score: null, rivals: '', seconds: null, round: null, collected: null, controls, ...hud });
    this.session.bus.emit('scene:ready', { scene: this.scene.key });
  }

  protected hud(h: Partial<HudState>): void {
    this.session.bus.emit('hud', h);
  }

  protected toast(text: string, tone: Tone = 'info'): void {
    this.session.bus.emit('toast', { text, tone });
  }

  /** Waits for the child to read an explanation, then goes on. */
  protected explain(q: ChoiceQuestion, retry: boolean, then: () => void): void {
    const { bus } = this.session;
    const off = bus.on('explain:closed', () => {
      off();
      then();
    });
    this.listen(off);
    bus.emit('explain', {
      title: this.session.t(retry ? 'play.almost' : 'play.letsLearn'),
      text: retry ? q.hint : q.explanation,
      tone: 'try',
    });
  }

  protected finish(won = true): void {
    if (this.ended) return;
    this.ended = true;
    this.result.completed = true;
    this.result.won = won;
    this.session.bus.emit('question', null);
    this.session.bus.emit('finished', { ...this.result });
  }

  // Camera ---------------------------------------------------------------

  /** Every scene says what must stay visible on any screen shape. */
  protected abstract frameCamera(): void;

  /** Shows the whole rectangle, whatever the shape of the screen. */
  protected fitRect(x: number, y: number, w: number, h: number, alignY = 0.5): void {
    const cam = this.cameras.main;
    const zoom = Math.min(this.scale.width / w, this.scale.height / h);
    const vw = this.scale.width / zoom;
    const vh = this.scale.height / zoom;
    cam.setZoom(zoom);
    cam.setScroll(x - (vw - w) / 2, y - (vh - h) * alignY);
  }

  /** Follows a point inside a world. At least `minW`×`minH` is always visible. */
  protected follow(x: number, y: number, world: { x: number; y: number; w: number; h: number }, minW: number, minH: number, ease = 1): void {
    const cam = this.cameras.main;
    const zoom = Math.min(this.scale.width / minW, this.scale.height / minH);
    const vw = this.scale.width / zoom;
    const vh = this.scale.height / zoom;
    const at = (c: number, v: number, a: number, len: number) => (v >= len ? a + (len - v) / 2 : Phaser.Math.Clamp(c - v / 2, a, a + len - v));
    const tx = at(x, vw, world.x, world.w);
    const ty = at(y, vh, world.y, world.h);
    cam.setZoom(zoom);
    cam.setScroll(cam.scrollX + (tx - cam.scrollX) * ease, cam.scrollY + (ty - cam.scrollY) * ease);
  }

  /** The part of the world on screen now. */
  protected get view(): { x: number; y: number; w: number; h: number } {
    const c = this.cameras.main;
    return { x: c.scrollX, y: c.scrollY, w: this.scale.width / c.zoom, h: this.scale.height / c.zoom };
  }

  // Characters -----------------------------------------------------------

  protected makeHero(): void {
    const { equipped, pack } = this.session.hero;
    const look = heroLook(pack);
    ensureCharacter(this, { key: 'hero', outfit: heroOutfit(equipped), look, sheet: usesSheet(equipped) ? pack : null, hero: true });
  }

  protected makeHeroKeeper(): void {
    ensureCharacter(this, { key: 'hero-keeper', outfit: KEEPER_OUTFIT, look: heroLook(this.session.hero.pack), anims: ['idle', 'ready', 'dive', 'celebrate'] });
  }

  protected makeTeams(rivals: number, mates: number): void {
    const anims: AnimName[] = ['idle', 'walk', 'run', 'sprint', 'dribble', 'pass', 'shoot', 'celebrate'];
    const t = this.session.config.opponent;
    const shirt = heroOutfit(this.session.hero.equipped);
    for (let i = 0; i < mates; i++) ensureCharacter(this, { key: `mate-${i}`, outfit: { ...shirt, number: String(7 + i * 2), armband: undefined, gloves: undefined, longSleeves: false }, look: MATES[i % MATES.length], anims });
    if (!t) return;
    for (let i = 0; i < rivals; i++) ensureCharacter(this, { key: `rival-${i}`, outfit: teamOutfit(t, String(4 + i * 3)), look: RIVALS[(i + t.id.length) % RIVALS.length], anims });
  }

  protected makeKeepers(mine: boolean): void {
    const t = this.session.config.opponent ?? { id: 'x', name: '', shirt: '#43c96b', trim: '#0f5b2c', shorts: '#1c2b22' };
    const anims: AnimName[] = ['idle', 'walk', 'run', 'ready', 'dive', 'pass', 'shoot'];
    ensureCharacter(this, { key: 'keeper', outfit: teamKeeperOutfit(t), look: RIVALS[(t.id.length + 1) % RIVALS.length], anims });
    if (mine) ensureCharacter(this, { key: 'my-keeper', outfit: KEEPER_OUTFIT, look: MATES[1], anims });
  }

  // Stadium --------------------------------------------------------------

  /** Sky, moving crowd and boards. `y` is where the grass begins. */
  protected drawStadium(x: number, w: number, y: number, rows = 2): void {
    const id = this.session.config.stadium;
    makeStadium(this, id);
    const standH = rows * 92 + 24;
    const top = y - 40 - standH;
    this.add.rectangle(x, top - 1400, w, 1000, Phaser.Display.Color.HexStringToColor(this.theme.sky[0]).color).setOrigin(0).setDepth(-1000);
    const skyW = Math.max(w, 1600);
    this.add.image(x + w / 2, top + 30, `sky-${id}`).setOrigin(0.5, 1).setDisplaySize(skyW, 460 * Math.max(1, skyW / 2600)).setDepth(-999);
    this.add.rectangle(x, top, w, standH, Phaser.Display.Color.HexStringToColor(this.theme.stand).color).setOrigin(0).setDepth(-990);
    this.add.rectangle(x, top, w, 10, Phaser.Display.Color.HexStringToColor(this.theme.standTrim).color).setOrigin(0).setDepth(-989);
    for (let r = 0; r < rows; r++) {
      for (const [i, k] of (['a', 'b'] as const).entries()) {
        const s = this.add.tileSprite(x, top + 14 + r * 92, w, 110, `crowd-${id}-${k}`).setOrigin(0).setDepth(-980 + r * 2 + i).setTileScale(1 / 1.5);
        s.tilePositionX = r * 130 + i * 18;
        s.setAlpha(i ? 1 : 0.92);
        this.crowd.push(s);
      }
    }
    if (!this.session.reducedMotion) {
      this.crowd.forEach((s, i) => this.tweens.add({ targets: s, y: s.y - 6, duration: 380 + (i % 3) * 90, yoyo: true, repeat: -1, ease: 'Sine.easeInOut', delay: i * 120 }));
    }
    this.add.tileSprite(x, y - 40, w, 40, `boards-${id}`).setOrigin(0).setDepth(-960).setTileScale(1 / 2);
    this.drawDecoration(x, w, top);
  }

  private drawDecoration(x: number, w: number, top: number): void {
    const d = this.session.hero.equipped.decoration;
    if (d === 'decoration-none') return;
    const step = 190;
    for (let i = 0; i * step < w; i++) {
      const px = x + 60 + i * step;
      if (d === 'decoration-flags') this.add.image(px, top + 6, 'flag').setOrigin(0, 1).setScale(0.62).setDepth(-988);
      else if (d === 'decoration-balloons') {
        const b = this.add.image(px, top + 4, 'balloon').setScale(0.6).setTint([0xff5f8f, 0xffd22e, 0x48a7ff, 0x5ed66b][i % 4]).setDepth(-988);
        if (!this.session.reducedMotion) this.tweens.add({ targets: b, y: b.y - 14, duration: 1300 + i * 40, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      } else {
        const b = this.add.image(px, top + 5, 'spark').setScale(1.7).setTint([0xffe27a, 0xff8b5e, 0x7fe0ff][i % 3]).setDepth(-988);
        if (!this.session.reducedMotion) this.tweens.add({ targets: b, alpha: 0.35, duration: 500, yoyo: true, repeat: -1, delay: i * 90 });
      }
    }
  }

  /** Mown stripes. */
  protected drawGrass(x: number, y: number, w: number, h: number, stripe = 140): void {
    const g = this.add.graphics().setDepth(-970);
    const [a, b] = this.theme.grass.map((k) => Phaser.Display.Color.HexStringToColor(k).color);
    for (let i = 0; i * stripe < w; i++) g.fillStyle(i % 2 ? b : a).fillRect(x + i * stripe, y, Math.min(stripe, w - i * stripe), h);
  }

  // Effects --------------------------------------------------------------

  protected celebrate(x: number, y: number, big = false): void {
    if (this.session.reducedMotion) return;
    this.confettiEmitter ??= this.add
      .particles(0, 0, 'paper', {
        speed: { min: 160, max: 520 }, angle: { min: 215, max: 325 }, gravityY: 620, lifespan: 1700, scale: { min: 0.4, max: 0.9 }, rotate: { start: 0, end: 540 },
        tint: [0xe23b3b, 0x2f62d9, 0xf59a1b, 0xffd22e, 0xffffff], emitting: false,
      })
      .setDepth(5000);
    this.confettiEmitter.explode(big ? 90 : 40, x, y);
  }

  protected sparkle(x: number, y: number, tint = 0xffe27a, n = 12): void {
    if (this.session.reducedMotion) return;
    this.sparkEmitter ??= this.add
      .particles(0, 0, 'spark', { speed: { min: 60, max: 240 }, lifespan: 480, scale: { start: 1, end: 0 }, blendMode: 'ADD', emitting: false })
      .setDepth(4999);
    this.sparkEmitter.setParticleTint(tint);
    this.sparkEmitter.explode(n, x, y);
  }

  protected floatText(x: number, y: number, s: string, color = '#ffffff'): void {
    const t = this.label(x, y, s, 34, color).setDepth(6000);
    this.tweens.add({ targets: t, y: y - 80, alpha: 0, duration: 1100, ease: 'Cubic.easeOut', onComplete: () => t.destroy() });
  }

  protected label(x: number, y: number, s: string, size: number, color = '#ffffff', stroke = '#0d1a3f'): Phaser.GameObjects.Text {
    return this.add
      .text(x, y, s, { fontFamily: FONT, fontSize: size, fontStyle: '900', color, stroke, strokeThickness: Math.max(3, size / 7), align: 'center', padding: { x: 6, y: 6 } })
      .setOrigin(0.5)
      .setResolution(Math.min(3, Math.max(1.5, this.cameras.main.zoom)));
  }

  /** Shrinks and wraps the text until it fits the box. */
  protected fitLabel(x: number, y: number, s: string, w: number, h: number, size: number, color = '#ffffff', stroke = '#0d1a3f'): Phaser.GameObjects.Text {
    const t = this.label(x, y, s, size, color, stroke);
    t.setWordWrapWidth(w);
    while (size > 14 && (t.width > w + 12 || t.height > h + 12)) t.setFontSize((size -= 2));
    return t;
  }

  protected shake(power = 0.006): void {
    if (!this.session.reducedMotion) this.cameras.main.shake(180, power);
  }

  protected coinAt(x: number, y: number): void {
    this.result.coinsCollected++;
    this.session.bus.emit('coin');
    this.session.sfx('coin');
    this.sparkle(x, y, 0xffd22e, 8);
  }
}
