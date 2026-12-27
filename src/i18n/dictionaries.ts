import { en } from './en';
import { ar } from './ar';
import { ur } from './ur';
import { fr } from './fr';
import { es } from './es';
import { de } from './de';
import { ru } from './ru';
import { id } from './id';
import { tr } from './tr';
import { bn } from './bn';
import { ms } from './ms';
import type { Language } from './languages';

export { en };
export type Key = keyof typeof en;
/** A language's words: any key it hasn't translated yet falls back to English. */
export type Dictionary = Partial<Record<Key, string>>;

/** Each language's words (src/i18n/<code>/index.ts). */
export const DICTIONARIES: Record<Language, Dictionary> = {
  en,
  ar,
  ur,
  fr,
  es,
  de,
  ru,
  id,
  tr,
  bn,
  ms,
};
