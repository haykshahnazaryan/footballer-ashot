import type { SessionResult } from '../../app/core/models/game';
import type { Question } from '../../app/core/models/question';

export type GameButton = 'shoot' | 'pass' | 'sprint' | 'jump';

export interface Controls {
  joystick: boolean;
  buttons: GameButton[];
}

export interface HudState {
  score: [number, number] | null;
  rivals: string;
  seconds: number | null;
  round: [number, number] | null;
  /** Letters or items collected so far, with the full length. */
  collected: { items: string[]; size: number } | null;
  controls: Controls;
}

export type Tone = 'good' | 'info' | 'try';

/** Shown in a card; the game waits for the child to tap it. */
export interface Explanation { title: string; text: string; tone: Tone }

/** Every message between Angular and Phaser, in one typed place. */
export interface GameEvents {
  // Angular → Phaser
  'input:move': { x: number; y: number };
  'input:button': { button: GameButton; down: boolean };
  'game:pause': boolean;
  'explain:closed': void;
  'halftime:done': { boost: boolean };
  // Phaser → Angular
  'scene:ready': { scene: string };
  'load:progress': number;
  hud: Partial<HudState>;
  question: Question | null;
  toast: { text: string; tone: Tone };
  explain: Explanation;
  halftime: void;
  'pause:request': void;
  goal: void;
  save: void;
  coin: void;
  'memory:round': void;
  finished: SessionResult;
}

export type GameEventName = keyof GameEvents;
type Handler<K extends GameEventName> = (payload: GameEvents[K]) => void;

export class GameBus {
  private readonly handlers = new Map<GameEventName, Set<Handler<GameEventName>>>();

  on<K extends GameEventName>(name: K, handler: Handler<K>): () => void {
    let set = this.handlers.get(name);
    if (!set) this.handlers.set(name, (set = new Set()));
    set.add(handler as Handler<GameEventName>);
    return () => set.delete(handler as Handler<GameEventName>);
  }

  emit<K extends GameEventName>(name: K, ...payload: GameEvents[K] extends void ? [] : [GameEvents[K]]): void {
    for (const h of [...(this.handlers.get(name) ?? [])]) (h as Handler<K>)(payload[0] as GameEvents[K]);
  }

  clear(): void {
    this.handlers.clear();
  }
}
