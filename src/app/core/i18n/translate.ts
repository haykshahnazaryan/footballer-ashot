import hy from './hy.json';

export type TranslationKey = keyof typeof hy;
export type Params = Record<string, string | number>;

/** Pure lookup, shared by Angular and the Phaser scenes. */
export function translate(key: TranslationKey, params?: Params): string {
  const text: string = hy[key] ?? key;
  return params ? text.replace(/\{(\w+)\}/g, (_, k: string) => String(params[k] ?? '')) : text;
}

/** Calls somebody by name: the Armenian stress mark follows the last vowel, «Աշոտ» → «Աշո՛տ». */
export function vocative(name: string): string {
  const m = /^(.*(?:ու|[աեէըիոօԱԵԷԸԻՈՕ]))(.*)$/u.exec(name);
  return m ? `${m[1]}՛${m[2]}` : name;
}
