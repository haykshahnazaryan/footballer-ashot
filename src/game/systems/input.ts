import type { GameBus, GameButton } from '../events/game-bus';

const MOVE: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0],
  ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1],
};
const BUTTONS: Record<string, GameButton> = { Space: 'shoot', KeyE: 'pass', ShiftLeft: 'sprint', ShiftRight: 'sprint' };

/** Joins the keyboard with the on-screen joystick. Uses key positions, so an Armenian layout works too. */
export class InputSystem {
  private readonly keys = new Set<string>();
  private readonly held = new Set<GameButton>();
  private readonly pressedNow = new Set<GameButton>();
  private readonly releasedNow = new Set<GameButton>();
  private stick = { x: 0, y: 0 };
  private readonly off: (() => void)[] = [];

  constructor(bus: GameBus, target: Pick<Window, 'addEventListener' | 'removeEventListener'> = window) {
    const down = (e: Event) => {
      const k = e as KeyboardEvent;
      if (isTyping(k.target)) return;
      if (k.code === 'Escape') {
        if (!k.repeat) bus.emit('pause:request');
        return;
      }
      if (!(k.code in MOVE) && !(k.code in BUTTONS)) return;
      // A focused HTML button keeps its own Space.
      if (k.code === 'Space' && (k.target as HTMLElement | null)?.tagName === 'BUTTON') return;
      k.preventDefault();
      if (k.repeat) return;
      this.keys.add(k.code);
      const b = BUTTONS[k.code];
      if (b) this.press(b, true);
    };
    const up = (e: Event) => {
      const code = (e as KeyboardEvent).code;
      this.keys.delete(code);
      const b = BUTTONS[code];
      if (b) this.press(b, false);
    };
    const blur = () => this.reset();
    target.addEventListener('keydown', down);
    target.addEventListener('keyup', up);
    target.addEventListener('blur', blur);
    this.off.push(
      () => target.removeEventListener('keydown', down),
      () => target.removeEventListener('keyup', up),
      () => target.removeEventListener('blur', blur),
      bus.on('input:move', (v) => (this.stick = v)),
      bus.on('input:button', ({ button, down: d }) => this.press(button, d)),
    );
  }

  /** Direction with a length of at most 1. */
  get move(): { x: number; y: number } {
    let { x, y } = this.stick;
    for (const k of this.keys) {
      const m = MOVE[k];
      if (m) {
        x += m[0];
        y += m[1];
      }
    }
    const l = Math.hypot(x, y);
    return l > 1 ? { x: x / l, y: y / l } : { x, y };
  }

  isDown(b: GameButton): boolean {
    return this.held.has(b);
  }
  pressed(b: GameButton): boolean {
    return this.pressedNow.has(b);
  }
  released(b: GameButton): boolean {
    return this.releasedNow.has(b);
  }

  /** Call at the end of every frame. */
  endFrame(): void {
    this.pressedNow.clear();
    this.releasedNow.clear();
  }

  reset(): void {
    this.keys.clear();
    this.held.clear();
    this.stick = { x: 0, y: 0 };
    this.endFrame();
  }

  destroy(): void {
    this.off.forEach((f) => f());
    this.reset();
  }

  private press(b: GameButton, down: boolean): void {
    if (down === this.held.has(b)) return;
    if (down) {
      this.held.add(b);
      this.pressedNow.add(b);
    } else {
      this.held.delete(b);
      this.releasedNow.add(b);
    }
  }
}

function isTyping(t: EventTarget | null): boolean {
  const tag = (t as HTMLElement | null)?.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
}
