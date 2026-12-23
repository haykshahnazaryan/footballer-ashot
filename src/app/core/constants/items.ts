import type { TranslationKey } from '../i18n/translate';
import type { ItemSlot } from '../models/progress';

export type KitId = 'home' | 'away' | 'keeper' | 'training' | 'alternative' | 'champion';

export interface ShopItem {
  id: string;
  slot: ItemSlot;
  name: TranslationKey;
  price: number;
  /** Career level needed before it can be bought. */
  level: number;
  /** Main colour used by the game art. */
  color: string;
  accent?: string;
  /** Given for a trophy instead of being sold. */
  trophyOnly?: boolean;
}

const item = (id: string, slot: ItemSlot, name: TranslationKey, price: number, level: number, color: string, accent?: string, trophyOnly = false): ShopItem =>
  ({ id, slot, name, price, level, color, accent, trophyOnly });

export const ITEMS: readonly ShopItem[] = [
  item('kit-home', 'kit', 'item.kit-home', 0, 1, '#d42a2f', '#1f3f9e'),
  item('kit-away', 'kit', 'item.kit-away', 60, 1, '#f7f9ff', '#2450c4'),
  item('kit-training', 'kit', 'item.kit-training', 120, 2, '#1d1f27', '#f2a51d'),
  item('kit-alternative', 'kit', 'item.kit-alternative', 180, 3, '#ffcf1a', '#1c2f6b'),
  item('kit-keeper', 'kit', 'item.kit-keeper', 150, 2, '#1ba3e6', '#123a86'),
  item('kit-champion', 'kit', 'item.kit-champion', 0, 1, '#f0b92b', '#8a5200', true),

  item('ball-classic', 'ball', 'item.ball-classic', 0, 1, '#ffffff', '#1b1d24'),
  item('ball-tricolor', 'ball', 'item.ball-tricolor', 50, 1, '#ffffff', '#d42a2f'),
  item('ball-sky', 'ball', 'item.ball-sky', 90, 2, '#dff3ff', '#1b7fd6'),
  item('ball-fire', 'ball', 'item.ball-fire', 140, 4, '#ffe08a', '#e2470f'),
  item('ball-gold', 'ball', 'item.ball-gold', 300, 5, '#ffe27a', '#a86a00'),

  item('boots-white', 'boots', 'item.boots-white', 0, 1, '#f5f6fa'),
  item('boots-red', 'boots', 'item.boots-red', 50, 1, '#e2352f'),
  item('boots-blue', 'boots', 'item.boots-blue', 70, 2, '#2f7de0'),
  item('boots-orange', 'boots', 'item.boots-orange', 90, 3, '#ff8b1f'),
  item('boots-gold', 'boots', 'item.boots-gold', 220, 5, '#f3c033'),

  item('socks-team', 'socks', 'item.socks-team', 0, 1, ''),
  item('socks-orange', 'socks', 'item.socks-orange', 30, 1, '#f59a1b', '#d42a2f'),
  item('socks-blue', 'socks', 'item.socks-blue', 30, 1, '#2d5bd0', '#ffffff'),
  item('socks-tricolor', 'socks', 'item.socks-tricolor', 60, 3, '#d42a2f', '#f59a1b'),

  item('gloves-none', 'gloves', 'item.gloves-none', 0, 1, ''),
  item('gloves-yellow', 'gloves', 'item.gloves-yellow', 40, 1, '#ffc91f'),
  item('gloves-black', 'gloves', 'item.gloves-black', 60, 2, '#23252e'),

  item('armband-none', 'armband', 'item.armband-none', 0, 1, ''),
  item('armband-captain', 'armband', 'item.armband-captain', 80, 4, '#ffb01f'),
  item('armband-blue', 'armband', 'item.armband-blue', 80, 4, '#3f8cff'),

  item('decoration-none', 'decoration', 'item.decoration-none', 0, 1, ''),
  item('decoration-flags', 'decoration', 'item.decoration-flags', 60, 1, '#f59a1b'),
  item('decoration-balloons', 'decoration', 'item.decoration-balloons', 90, 2, '#ff5f8f'),
  item('decoration-lights', 'decoration', 'item.decoration-lights', 150, 4, '#ffe27a'),
];

export const DEFAULT_EQUIPPED: Record<ItemSlot, string> = {
  kit: 'kit-home', ball: 'ball-classic', boots: 'boots-white', socks: 'socks-team',
  gloves: 'gloves-none', armband: 'armband-none', decoration: 'decoration-none',
};

export const ITEM_BY_ID: ReadonlyMap<string, ShopItem> = new Map(ITEMS.map((i) => [i.id, i]));

export function kitIdOf(itemId: string): KitId {
  return itemId.replace('kit-', '') as KitId;
}
