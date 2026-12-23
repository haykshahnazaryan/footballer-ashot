import { FRAME } from './poses';

/** File format written by tools/hero/build_pack.py; see docs/HERO_ASSETS.md. */
interface RawPack {
  format: 'footballer-ashot-heropack';
  version: 1;
  number: number;
  frame: { w: number; h: number; anchorX: number; anchorY: number; pixelsPerUnit: number };
  atlas: string;
  frames: Record<string, { x: number; y: number }>;
  heads: Record<HeadName, { image: string; w: number; h: number; jointX: number; jointY: number; faceHeight: number }>;
  portrait: string;
  kits: Record<string, string>;
}

export type HeadName = 'front' | 'side' | 'happy';
export interface HeadImage { image: HTMLImageElement; jointX: number; jointY: number; faceHeight: number }

export interface HeroPack {
  raw: unknown;
  atlas: HTMLImageElement;
  frames: Record<string, { x: number; y: number }>;
  heads: Record<HeadName, HeadImage>;
  /** Data URLs for the menus. */
  portrait: string;
  kits: Record<string, string>;
}

const isImage = (v: unknown): v is string => typeof v === 'string' && /^data:image\/(webp|png);base64,[A-Za-z0-9+/=]+$/.test(v);
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

function check(v: unknown): RawPack | null {
  const p = v as RawPack;
  if (!p || typeof p !== 'object' || p.format !== 'footballer-ashot-heropack' || p.version !== 1) return null;
  if (!p.frame || p.frame.w !== FRAME.w * FRAME.scale || p.frame.h !== FRAME.h * FRAME.scale) return null;
  if (!isImage(p.atlas) || !isImage(p.portrait) || !p.frames || !p.heads || !p.kits) return null;
  if (!Object.values(p.frames).every((f) => isNum(f?.x) && isNum(f?.y))) return null;
  if (!Object.values(p.kits).every(isImage)) return null;
  for (const h of ['front', 'side', 'happy'] as const) {
    const d = p.heads[h];
    if (!d || !isImage(d.image) || ![d.jointX, d.jointY, d.faceHeight].every(isNum)) return null;
  }
  return p;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const i = new Image();
    i.onload = () => resolve(i);
    i.onerror = () => reject(new Error('hero image'));
    i.src = src;
  });
}

/** Validates an untrusted file and decodes its pictures. Returns null when it is not a hero pack. */
export async function parseHeroPack(value: unknown): Promise<HeroPack | null> {
  const p = check(value);
  if (!p) return null;
  const head = async (n: HeadName): Promise<HeadImage> => ({ image: await loadImage(p.heads[n].image), jointX: p.heads[n].jointX, jointY: p.heads[n].jointY, faceHeight: p.heads[n].faceHeight });
  const [atlas, front, side, happy] = await Promise.all([loadImage(p.atlas), head('front'), head('side'), head('happy')]);
  return { raw: value, atlas, frames: p.frames, heads: { front, side, happy }, portrait: p.portrait, kits: p.kits };
}
