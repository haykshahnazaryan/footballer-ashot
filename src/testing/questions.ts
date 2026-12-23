import armenia from '../../public/assets/questions/armenia.json';
import armenian from '../../public/assets/questions/armenian.json';
import football from '../../public/assets/questions/football.json';
import general from '../../public/assets/questions/general.json';
import logic from '../../public/assets/questions/logic.json';
import mathematics from '../../public/assets/questions/mathematics.json';
import memory from '../../public/assets/questions/memory.json';
import nature from '../../public/assets/questions/nature.json';
import space from '../../public/assets/questions/space.json';
import visual from '../../public/assets/questions/visual.json';
import type { Category, Question } from '../app/core/models/question';

export const FILES = { mathematics, logic, armenian, football, armenia, nature, space, general, memory, visual } as unknown as Record<Category, Question[]>;
export const ALL = Object.values(FILES).flat();

/** Repeatable random numbers. */
export function rng(seed = 1): () => number {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
}
