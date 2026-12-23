import * as Phaser from 'phaser';
import type { GameMode } from '../app/core/models/game';
import { SESSION_KEY, type GameSession } from './events/session';
import { AcademyScene } from './scenes/academy-scene';
import { AdventureScene } from './scenes/adventure-scene';
import { DribbleScene } from './scenes/dribble-scene';
import { LettersScene } from './scenes/letters-scene';
import { MatchScene } from './scenes/match-scene';
import { MemoryScene } from './scenes/memory-scene';
import { PenaltyScene } from './scenes/penalty-scene';

/** `coach` is a tactics board in HTML and has no Phaser scene. */
const SCENES: Record<Exclude<GameMode, 'coach'>, new () => Phaser.Scene> = {
  academy: AcademyScene, 'math-penalty': PenaltyScene, 'football-quiz': PenaltyScene, quick: PenaltyScene, shootout: PenaltyScene,
  'logic-dribble': DribbleScene, letters: LettersScene, memory: MemoryScene, armenia: AdventureScene, match: MatchScene,
};

export interface RunningGame { destroy(): void }

/** Dense screens get dense pixels, within what a phone can paint smoothly. */
function pixelRatio(w: number, h: number): number {
  const wanted = Math.min(window.devicePixelRatio || 1, 2);
  return Math.max(1, Math.min(wanted, Math.sqrt(2_800_000 / Math.max(1, w * h))));
}

export function createGame(parent: HTMLElement, session: GameSession): RunningGame {
  const mode = session.config.mode;
  if (mode === 'coach') throw new Error('The coach board does not run in Phaser');
  const size = () => {
    const w = Math.max(200, parent.clientWidth);
    const h = Math.max(200, parent.clientHeight);
    const k = pixelRatio(w, h);
    return { w: Math.round(w * k), h: Math.round(h * k), zoom: 1 / k };
  };
  const s = size();
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    backgroundColor: '#49b3ff',
    banner: false,
    disableContextMenu: true,
    audio: { noAudio: true },
    input: { keyboard: false, gamepad: false, activePointers: 3 },
    fps: { smoothStep: true },
    render: { antialias: true, powerPreference: 'high-performance' },
    scale: { mode: Phaser.Scale.NONE, width: s.w, height: s.h, zoom: s.zoom },
    callbacks: { preBoot: (g) => g.registry.set(SESSION_KEY, session) },
    scene: [SCENES[mode]],
  });
  let frame = 0;
  const observer = new ResizeObserver(() => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      if (!game.isBooted) return;
      const n = size();
      game.scale.setZoom(n.zoom);
      game.scale.resize(n.w, n.h);
    });
  });
  observer.observe(parent);
  return {
    destroy: () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      game.destroy(true);
    },
  };
}
