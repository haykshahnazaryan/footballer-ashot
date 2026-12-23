/** One frame size and one anchor (between the feet) for every character and every animation. */
export const FRAME = { w: 140, h: 156, anchorX: 70, anchorY: 150, scale: 2 } as const;

/**
 * Angles are in degrees. 0 hangs straight down, positive swings towards the right of the screen.
 * The second number is the bend of the elbow or knee relative to the first bone.
 */
export interface Pose {
  view: 'front' | 'side';
  /** Lifts the whole body. */
  up?: number;
  lean?: number;
  head?: number;
  armL: [number, number];
  armR: [number, number];
  legL: [number, number];
  legR: [number, number];
  face?: 'calm' | 'happy';
  trophy?: boolean;
  /** Turns the whole figure around its hips, for slides and dives. */
  turn?: number;
}

export const ANIMS = ['idle', 'walk', 'run', 'sprint', 'jump', 'dribble', 'pass', 'shoot', 'slide', 'celebrate', 'victory', 'trophy', 'ready', 'dive'] as const;
export type AnimName = (typeof ANIMS)[number];

export interface AnimDef {
  fps: number;
  loop: boolean;
  poses: Pose[];
  /** Frames of the personalised atlas that replace the drawn ones in the red home kit. */
  sheet?: string[];
}

const front = (p: Partial<Pose> = {}): Pose => ({ view: 'front', armL: [-9, -3], armR: [9, 3], legL: [-7, 3], legR: [7, -3], ...p });
const side = (p: Partial<Pose>): Pose => ({ view: 'side', armL: [0, 20], armR: [0, 20], legL: [0, 0], legR: [0, 0], ...p });

/** R is the near side when the character looks right. */
const stride = (a: number, lift: number, lean: number, up: number): Pose =>
  side({ lean, up, legR: [a, a > 0 ? -8 - lift : -28 - lift], legL: [-a, a > 0 ? -28 - lift : -8 - lift], armR: [-a * 0.95, 62], armL: [a * 0.95, 62] });

const cycle = (reach: number, lean: number, bounce: number, lift: number): Pose[] => [
  stride(reach, 0, lean, 0),
  stride(reach * 0.35, lift, lean, bounce),
  stride(-reach * 0.35, lift * 1.6, lean, bounce * 1.4),
  stride(-reach, 0, lean, 0),
  stride(-reach * 0.35, lift, lean, bounce),
  stride(reach * 0.35, lift * 1.6, lean, bounce * 1.4),
];

export const ANIM_DEFS: Record<AnimName, AnimDef> = {
  idle: { fps: 4, loop: true, poses: [front(), front({ up: 0.6, armL: [-10, -4], armR: [10, 4] }), front({ up: 1 }), front({ up: 0.6, armL: [-8, -2], armR: [8, 2] })], sheet: ['cel0', 'cel0', 'cel0', 'cel0', 'cel0', 'cel0', 'cel1', 'cel1'] },
  walk: { fps: 7, loop: true, poses: cycle(24, 3, 1, 10), sheet: ['dribble2', 'dribble3', 'dribble0', 'dribble3'] },
  run: { fps: 11, loop: true, poses: cycle(44, 11, 3, 30), sheet: ['run0', 'run1', 'run2', 'run3', 'run4'] },
  sprint: { fps: 16, loop: true, poses: cycle(56, 20, 4, 42), sheet: ['run0', 'run1', 'run2', 'run3', 'run4'] },
  jump: {
    fps: 9, loop: false, sheet: ['jump0', 'jump1', 'jump2', 'jump3'],
    poses: [
      side({ up: -5, lean: 14, legL: [38, -78], legR: [30, -72], armL: [-34, 30], armR: [-44, 30] }),
      side({ up: 1, lean: 4, legL: [-14, -34], legR: [12, -26], armL: [70, 30], armR: [-52, 24] }),
      side({ up: 1, lean: 6, legL: [36, -96], legR: [50, -104], armL: [78, 24], armR: [-68, 20] }),
      side({ up: -3, lean: 8, legL: [44, -66], legR: [4, -34], armL: [84, 10], armR: [-84, 10] }),
    ],
  },
  dribble: { fps: 11, loop: true, poses: cycle(32, 8, 2, 22), sheet: ['dribble0', 'dribble2', 'dribble3', 'dribble2'] },
  pass: {
    fps: 12, loop: false, sheet: ['run1', 'kick2', 'kick2', 'idle0'],
    poses: [
      side({ lean: 6, legL: [0, -10], legR: [-30, -40], armL: [30, 30], armR: [-24, 30] }),
      side({ lean: 0, legL: [-6, -8], legR: [22, -10], armL: [-22, 30], armR: [30, 30] }),
      side({ lean: -3, legL: [-8, -6], legR: [38, -6], armL: [-32, 26], armR: [34, 26] }),
      side({ lean: 2, legL: [-4, -4], legR: [8, -8], armL: [0, 20], armR: [4, 20] }),
    ],
  },
  shoot: {
    fps: 13, loop: false, sheet: ['run3', 'run2', 'kick3', 'kick1', 'kick0', 'kick2'],
    poses: [
      side({ lean: 12, legL: [18, -24], legR: [-36, -40], armL: [44, 40], armR: [-36, 40] }),
      side({ lean: 8, legL: [6, -12], legR: [-52, -72], armL: [62, 20], armR: [-56, 20] }),
      side({ lean: -4, legL: [-8, -8], legR: [30, -14], armL: [-30, 20], armR: [42, 20] }),
      side({ lean: -12, legL: [-12, -6], legR: [82, -4], armL: [-58, 14], armR: [66, 14] }),
      side({ lean: -10, legL: [-12, -6], legR: [66, -8], armL: [-48, 18], armR: [56, 18] }),
      side({ lean: 0, legL: [-4, -6], legR: [18, -12], armL: [-10, 24], armR: [14, 24] }),
    ],
  },
  slide: {
    fps: 8, loop: false, sheet: ['kick0', 'slide0', 'slide0'],
    poses: [
      side({ lean: -14, legL: [10, -40], legR: [40, -10], armL: [-40, 20], armR: [30, 20] }),
      side({ up: -26, lean: -58, head: 34, legL: [64, -52], legR: [84, -4], armL: [-92, 10], armR: [30, 26] }),
      side({ up: -27, lean: -62, head: 38, legL: [66, -56], legR: [86, -2], armL: [-96, 6], armR: [34, 30] }),
    ],
  },
  celebrate: {
    fps: 6, loop: true, sheet: ['cel3', 'cel2', 'cel3', 'cel2'],
    poses: [
      front({ up: 2, face: 'happy', armL: [-122, -14], armR: [122, 14], legL: [-14, 6], legR: [14, -6] }),
      front({ up: 7, face: 'happy', armL: [-134, -8], armR: [134, 8], legL: [-20, 18], legR: [20, -18] }),
      front({ up: 2, face: 'happy', armL: [-40, 118], armR: [132, 8], legL: [-12, 4], legR: [16, -8] }),
      front({ up: 7, face: 'happy', armL: [-132, -8], armR: [40, -118], legL: [-18, 14], legR: [18, -14] }),
    ],
  },
  victory: {
    fps: 5, loop: true, sheet: ['cel2', 'cel3'],
    poses: [
      front({ up: 0, face: 'happy', armL: [-118, -20], armR: [118, 20], legL: [-18, 4], legR: [18, -4] }),
      front({ up: 5, face: 'happy', armL: [-130, -12], armR: [130, 12], legL: [-22, 12], legR: [22, -12] }),
    ],
  },
  trophy: {
    fps: 3, loop: true, sheet: ['cel4', 'cel4'],
    poses: [
      front({ face: 'happy', trophy: true, armL: [-146, -18], armR: [30, -16], legL: [-12, 3], legR: [12, -3] }),
      front({ up: 1.4, face: 'happy', trophy: true, armL: [-150, -16], armR: [34, -20], legL: [-12, 3], legR: [12, -3] }),
    ],
  },
  ready: {
    fps: 5, loop: true,
    poses: [
      front({ up: -4, armL: [-52, -26], armR: [52, 26], legL: [-20, 26], legR: [20, -26] }),
      front({ up: -2, armL: [-58, -22], armR: [58, 22], legL: [-18, 20], legR: [18, -20] }),
    ],
  },
  dive: { fps: 10, loop: false, poses: [front({ up: 2, armL: [-146, -8], armR: [146, 8], legL: [-14, 20], legR: [16, -10] })] },
};
