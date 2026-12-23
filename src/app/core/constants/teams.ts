import type { TeamInfo } from '../models/game';

/** Every team is fictional. */
export const TEAMS = {
  sparks: { id: 'sparks', name: 'Կայծեր', shirt: '#f59a1b', trim: '#7a3d00', shorts: '#3b2a1a' },
  swallows: { id: 'swallows', name: 'Ծիծեռնակներ', shirt: '#30435f', trim: '#dbe7ff', shorts: '#1b2638' },
  fountains: { id: 'fountains', name: 'Շատրվաններ', shirt: '#25b7c9', trim: '#ffffff', shorts: '#0d5f73' },
  tuff: { id: 'tuff', name: 'Վարդագույն Տուֆ', shirt: '#ef8fa0', trim: '#7d2f43', shorts: '#7d2f43' },
  leopards: { id: 'leopards', name: 'Լեռնային Ընձեր', shirt: '#e6c35a', trim: '#3b2f14', shorts: '#3b2f14' },
  waves: { id: 'waves', name: 'Սևանի Ալիքներ', shirt: '#2a6fd6', trim: '#bfe3ff', shorts: '#123a86' },
  eagles: { id: 'eagles', name: 'Քարե Արծիվներ', shirt: '#6b7280', trim: '#ffd35a', shorts: '#2b303b' },
  foxes: { id: 'foxes', name: 'Հյուսիսի Աղվեսներ', shirt: '#ff7a3d', trim: '#ffffff', shorts: '#ffffff' },
  knights: { id: 'knights', name: 'Ամրոցի Ասպետներ', shirt: '#7446c9', trim: '#e9dcff', shorts: '#3a1f73' },
  gondolas: { id: 'gondolas', name: 'Կապույտ Գոնդոլներ', shirt: '#1454a8', trim: '#ffe27a', shorts: '#0b2e63' },
  toucans: { id: 'toucans', name: 'Արևոտ Տուկաններ', shirt: '#1fae5b', trim: '#ffdf3d', shorts: '#1c4fb8' },
  kangaroos: { id: 'kangaroos', name: 'Ուրախ Կենգուրուներ', shirt: '#d98a2b', trim: '#1d5c39', shorts: '#1d5c39' },
  pharaohs: { id: 'pharaohs', name: 'Ոսկե Բուրգեր', shirt: '#cfa13a', trim: '#1d2a4d', shorts: '#1d2a4d' },
  comets: { id: 'comets', name: 'Արագ Գիսաստղեր', shirt: '#33d1ff', trim: '#062a44', shorts: '#062a44' },
  dragons: { id: 'dragons', name: 'Կանաչ Վիշապներ', shirt: '#178a4d', trim: '#d5ff9b', shorts: '#0c4a29' },
  titans: { id: 'titans', name: 'Տիտաններ', shirt: '#343a4b', trim: '#ff5d5d', shorts: '#14171f' },
  legends: { id: 'legends', name: 'Լեգենդների Թիմ', shirt: '#f6f0dc', trim: '#c9971c', shorts: '#c9971c' },
} as const satisfies Record<string, TeamInfo>;
export type TeamId = keyof typeof TEAMS;
