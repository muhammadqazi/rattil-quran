import { getLocales } from 'expo-localization';
import { useSyncExternalStore } from 'react';

import { createPersistedState } from '@/utils/persisted-state';

import { DICTIONARIES, en, type Key } from './dictionaries';
import { isLanguage, LANGUAGE_INFO, LANGUAGES, type Language } from './languages';

export { LANGUAGE_INFO, LANGUAGES, type Key, type Language };

/** The phone's first language the app speaks (Malay as "ms", Indonesian as "id"), else English. */
export function deviceLanguage(): Language {
  for (const l of getLocales()) {
    const code = l.languageCode?.toLowerCase();
    if (code === 'in') return 'id'; // Older Android reports Indonesian as "in".
    if (isLanguage(code)) return code;
  }
  return 'en';
}

/**
 * The language the app speaks, chosen first in onboarding (pre-selected from the phone) and
 * changeable in Settings. Saved, so notifications scheduled in the background use it too.
 */
export const appLanguage = createPersistedState<Language>('appLanguage', deviceLanguage(), isLanguage);

/**
 * When the phone's language (or this app's language in the phone's settings) changes, the app
 * follows it; a choice made in the app stands until then.
 */
const lastDeviceLanguage = createPersistedState<Language>('lastDeviceLanguage', deviceLanguage(), isLanguage);
if (lastDeviceLanguage.get() !== deviceLanguage()) {
  lastDeviceLanguage.set(deviceLanguage());
  appLanguage.set(deviceLanguage());
}

type Vars = Record<string, string | number>;

const fill = (s: string, vars?: Vars) => (vars ? s.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m)) : s);

/** The words for `key` in `lang` (English when that language has no entry yet). */
export function translate(lang: Language, key: Key, vars?: Vars): string {
  return fill(DICTIONARIES[lang][key] ?? en[key] ?? key, vars);
}

/** For code outside React (notifications, widgets): the current language's words. */
export const t = (key: Key, vars?: Vars) => translate(appLanguage.get(), key, vars);

/** Is the current language written right to left? */
export const isRTL = () => LANGUAGE_INFO[appLanguage.get()].rtl;

/** For components: `t`, the language, and its direction, re-rendering when the language changes. */
export function useT() {
  const lang = useSyncExternalStore(appLanguage.subscribe, appLanguage.get);
  return {
    t: (key: Key, vars?: Vars) => translate(lang, key, vars),
    lang,
    rtl: LANGUAGE_INFO[lang].rtl,
    /** Numbers and dates in the language's own digits and format. */
    tag: LANGUAGE_INFO[lang].tag,
  };
}
