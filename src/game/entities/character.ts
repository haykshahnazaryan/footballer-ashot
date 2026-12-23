import * as Phaser from 'phaser';
import type { HeroPack } from '../art/hero-pack';
import { ANIM_DEFS, ANIMS, FRAME, type AnimName } from '../art/poses';
import { paintFrame, type Look, type Outfit } from '../art/rig';

export interface CharacterSkin {
  key: string;
  outfit: Outfit;
  look: Look;
  /** Uses the pictures of the personalised atlas where an animation has them. */
  sheet?: HeroPack | null;
  anims?: readonly AnimName[];
  hero?: boolean;
}

const FW = FRAME.w * FRAME.scale;
const FH = FRAME.h * FRAME.scale;
const COLS = 12;

/** Paints every frame of a character into one texture atlas and registers its animations. */
export function ensureCharacter(scene: Phaser.Scene, skin: CharacterSkin): void {
  if (scene.textures.exists(skin.key)) return;
  const anims = skin.anims ?? ANIMS;
  const jobs: { name: string; paint: (c: CanvasRenderingContext2D, x: number, y: number) => void }[] = [];
  const frames = new Map<AnimName | `${AnimName}:left`, string[]>();
  const sheetFrame = new Map<string, string>();

  for (const a of anims) {
    const def = ANIM_DEFS[a];
    const names: string[] = [];
    const pack = skin.sheet;
    if (pack && def.sheet?.every((f) => pack.frames[f])) {
      for (const f of def.sheet) {
        let name = sheetFrame.get(f);
        if (!name) {
          name = `sheet-${f}`;
          sheetFrame.set(f, name);
          const { x: sx, y: sy } = pack.frames[f];
          jobs.push({ name, paint: (c, x, y) => c.drawImage(pack.atlas, sx, sy, FW, FH, x, y, FW, FH) });
        }
        names.push(name);
      }
    } else {
      const side = def.poses[0].view === 'side';
      // Nobody else shows a number from the side; Ashot's 20 gets its own frames for running left.
      const outfit = side && !skin.hero ? { ...skin.outfit, number: '' } : skin.outfit;
      def.poses.forEach((pose, i) => {
        names.push(`${a}-${i}`);
        jobs.push({ name: `${a}-${i}`, paint: (c, x, y) => paintFrame(c, x, y, pose, outfit, skin.look) });
      });
      if (side && skin.hero) {
        def.poses.forEach((pose, i) => jobs.push({ name: `${a}-${i}-left`, paint: (c, x, y) => paintFrame(c, x, y, pose, { ...outfit, mirrored: true }, skin.look) }));
        frames.set(`${a}:left`, def.poses.map((_, i) => `${a}-${i}-left`));
      }
    }
    frames.set(a, names);
  }

  const tex = scene.textures.createCanvas(skin.key, Math.min(COLS, jobs.length) * FW, Math.ceil(jobs.length / COLS) * FH);
  if (!tex) return;
  jobs.forEach((j, i) => {
    const x = (i % COLS) * FW;
    const y = Math.floor(i / COLS) * FH;
    j.paint(tex.getContext(), x, y);
    tex.add(j.name, 0, x, y, FW, FH);
  });
  tex.refresh();
  for (const [name, names] of frames) {
    const def = ANIM_DEFS[name.split(':')[0] as AnimName];
    scene.anims.create({
      key: `${skin.key}:${name}`,
      frames: names.map((frame) => ({ key: skin.key, frame })),
      frameRate: def.fps,
      repeat: def.loop ? -1 : 0,
    });
  }
}

/** A sprite with a shadow and a height above the ground. Its position is always between the feet. */
export class Character {
  readonly sprite: Phaser.GameObjects.Sprite;
  readonly shadow: Phaser.GameObjects.Image;
  lift = 0;
  private current: AnimName | null = null;
  private lockUntil = 0;
  private left = false;

  constructor(private readonly scene: Phaser.Scene, readonly key: string, public x: number, public y: number, public size = 1) {
    this.shadow = scene.add.image(x, y, 'shadow');
    this.sprite = scene.add.sprite(x, y, key).setOrigin(FRAME.anchorX / FRAME.w, FRAME.anchorY / FRAME.h);
    this.play('idle');
    this.sync();
  }

  play(a: AnimName, restart = false): this {
    if (!restart && (this.current === a || this.scene.time.now < this.lockUntil)) return this;
    this.current = a;
    this.show(0);
    return this;
  }

  /** Plays an animation that others may not interrupt for a moment. */
  act(a: AnimName, ms: number): this {
    this.lockUntil = 0;
    this.play(a, true);
    this.lockUntil = this.scene.time.now + ms;
    return this;
  }

  get busy(): boolean {
    return this.scene.time.now < this.lockUntil;
  }

  face(dx: number): this {
    if (Math.abs(dx) > 0.05 && this.left !== dx < 0) {
      this.left = dx < 0;
      if (this.current) this.show(Math.max(0, (this.sprite.anims.currentFrame?.index ?? 1) - 1));
    }
    return this;
  }

  get facesLeft(): boolean {
    return this.left;
  }

  /** Side views are mirrored to look left; front views never are, so numbers stay readable. */
  private show(startFrame: number): void {
    const a = this.current!;
    const left = `${this.key}:${a}:left`;
    this.sprite.setFlipX(this.left && ANIM_DEFS[a].poses[0].view === 'side');
    this.sprite.play({ key: this.left && this.scene.anims.exists(left) ? left : `${this.key}:${a}`, startFrame });
  }

  /** Chooses idle, walk, run or sprint from the speed. */
  locomotion(speed: number, dribbling: boolean, sprinting: boolean): this {
    return this.play(speed < 24 ? 'idle' : speed < 90 ? 'walk' : sprinting ? 'sprint' : dribbling ? 'dribble' : 'run');
  }

  sync(depth = this.y): this {
    const s = this.size / FRAME.scale;
    this.sprite.setPosition(this.x, this.y - this.lift).setScale(s).setDepth(depth);
    const k = Math.max(0.35, 1 - this.lift / 260);
    this.shadow.setPosition(this.x, this.y).setScale((this.size / 2) * k * 0.95).setAlpha(k).setDepth(depth - 0.5);
    return this;
  }

  setVisible(v: boolean): this {
    this.sprite.setVisible(v);
    this.shadow.setVisible(v);
    return this;
  }

  destroy(): void {
    this.sprite.destroy();
    this.shadow.destroy();
  }
}
