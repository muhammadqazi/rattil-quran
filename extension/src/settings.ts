import { browserLang, isLang, type Lang } from './i18n';
import type { Calc, Place } from './prayer';

/** Everything the extension keeps, in chrome.storage.local on this computer only. */
export type Settings = Calc & {
  lang: Lang;
  /** Set once the reader has chosen one; until then the browser's language is followed. */
  langChosen: boolean;
  place: Place | null;
  notify: boolean;
  /** The next prayer's countdown on the toolbar icon. */
  badge: boolean;
};

const DEFAULTS = (): Settings => ({ lang: browserLang(), langChosen: false, place: null, notify: true, badge: true, method: 'auto', hanafi: false });

export async function getSettings(): Promise<Settings> {
  const saved = (await chrome.storage.local.get('settings')).settings as Partial<Settings> | undefined;
  const s = { ...DEFAULTS(), ...saved };
  if (!s.langChosen || !isLang(s.lang)) s.lang = browserLang();
  return s;
}

export async function saveSettings(change: Partial<Settings>): Promise<Settings> {
  const s = { ...(await getSettings()), ...change };
  await chrome.storage.local.set({ settings: s });
  return s;
}
