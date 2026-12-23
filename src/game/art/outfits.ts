import { ITEM_BY_ID, kitIdOf, type KitId } from '../../app/core/constants/items';
import type { ItemSlot } from '../../app/core/models/progress';
import type { TeamInfo } from '../../app/core/models/game';
import type { Look, Outfit } from './rig';

/** Ashot is number 20 in every outfield kit; the goalkeeper kit carries the 1 from the concept sheet. */
const KITS: Record<KitId, Outfit> = {
  home: { shirt: '#d42a2f', trim: '#1f3f9e', shorts: '#1f2a52', socks: '#d42a2f', sockStripe: '#1f3f9e', boots: '#f5f6fa', number: '20', numberColor: '#ffffff' },
  away: { shirt: '#f7f9ff', trim: '#2450c4', shorts: '#f1f4ff', socks: '#f7f9ff', sockStripe: '#2450c4', boots: '#f5f6fa', number: '20', numberColor: '#2450c4' },
  keeper: { shirt: '#1ba3e6', trim: '#123a86', shorts: '#1d1f27', socks: '#1d4fa3', sockStripe: '#1ba3e6', boots: '#f5f6fa', number: '1', numberColor: '#ffffff', longSleeves: true, gloves: '#ffc91f' },
  training: { shirt: '#23252e', trim: '#f2a51d', shorts: '#23252e', socks: '#23252e', sockStripe: '#f2a51d', boots: '#f5f6fa', number: '20', numberColor: '#ffffff' },
  alternative: { shirt: '#ffcf1a', trim: '#1c2f6b', shorts: '#ffcf1a', socks: '#ffcf1a', sockStripe: '#1c2f6b', boots: '#f5f6fa', number: '20', numberColor: '#1c2f6b' },
  champion: { shirt: '#f0b92b', trim: '#8a5200', shorts: '#fff6dc', socks: '#f0b92b', sockStripe: '#8a5200', boots: '#fff6dc', number: '20', numberColor: '#6b3d00' },
};

export type Equipped = Record<ItemSlot, string>;

export function heroOutfit(e: Equipped): Outfit {
  const item = (slot: ItemSlot) => ITEM_BY_ID.get(e[slot]);
  const o: Outfit = { ...KITS[kitIdOf(e.kit)] };
  o.boots = item('boots')?.color || o.boots;
  if (e.socks !== 'socks-team') {
    o.socks = item('socks')?.color || o.socks;
    o.sockStripe = item('socks')?.accent || o.sockStripe;
  }
  if (e.gloves !== 'gloves-none') o.gloves = item('gloves')?.color || o.gloves;
  if (e.armband !== 'armband-none') o.armband = item('armband')?.color;
  return o;
}

/** The supplied pictures show the plain home kit, so any extra gear switches to the drawn body. */
export const usesSheet = (e: Equipped): boolean =>
  e.kit === 'kit-home' && e.boots === 'boots-white' && e.socks === 'socks-team' && e.gloves === 'gloves-none' && e.armband === 'armband-none';

export const KEEPER_OUTFIT = KITS.keeper;

export function teamOutfit(t: TeamInfo, number: string): Outfit {
  return { shirt: t.shirt, trim: t.trim, shorts: t.shorts, socks: t.shirt, sockStripe: t.trim, boots: '#2b2e3b', number, numberColor: t.trim };
}

export function teamKeeperOutfit(t: TeamInfo): Outfit {
  return { shirt: '#43c96b', trim: '#0f5b2c', shorts: t.shorts, socks: '#0f5b2c', sockStripe: '#43c96b', boots: '#2b2e3b', number: '1', numberColor: '#ffffff', longSleeves: true, gloves: '#ffffff' };
}

export const MATES: readonly Look[] = [
  { skin: '#f6c49a', hair: '#c98a3c', style: 'curly' },
  { skin: '#e2a273', hair: '#191514', style: 'short' },
  { skin: '#f3bd92', hair: '#7b3f1d', style: 'bun' },
];

export const RIVALS: readonly Look[] = [
  { skin: '#f3c39c', hair: '#e0b04a', style: 'spiky' },
  { skin: '#8f5a37', hair: '#15110f', style: 'curly' },
  { skin: '#d69a6a', hair: '#2b1b14', style: 'bun' },
  { skin: '#f1b98e', hair: '#a5431f', style: 'short' },
];
