import type { SQLiteDatabase } from 'expo-sqlite';

import { downloadTranslation, translationById } from '@/data/translations';
import { DEFAULT_TRANSLATION, translationId } from '@/utils/reader-prefs';

import { onboardingDone } from '@/utils/onboarding';
import { createPersistedState } from '@/utils/persisted-state';

import { appLanguage, LANGUAGE_INFO, type Language } from './index';
import { isLanguage } from './languages';

/**
 * Speak `lang` from now on. The Quran's meaning follows: the language's own translation is
 * downloaded and chosen, unless the reader already reads one in that language. Arabic keeps
 * whatever was chosen (an Arabic reader may still want a translation, or none).
 */
export function chooseLanguage(lang: Language, db?: SQLiteDatabase) {
  appLanguage.set(lang);
  followLanguage(db);
}

/** The app language the Quran translation was last matched to. */
const matchedTo = createPersistedState<Language | null>('translationMatchedTo', null, (v): v is Language | null => v === null || isLanguage(v));

/**
 * Brings the Quran translation in line with the app's language, once per language change
 * (however it changed: onboarding, Settings, the phone). A translation the reader picks
 * afterwards in another language is kept.
 */
export function followLanguage(db?: SQLiteDatabase) {
  const lang = appLanguage.get();
  if (matchedTo.get() === lang) return;
  const firstRunAfterUpdate = matchedTo.get() === null && onboardingDone.get();
  matchedTo.set(lang);
  // Someone updating from a version without languages keeps the translation they already chose.
  if (firstRunAfterUpdate) return;
  const wanted = lang === 'en' ? DEFAULT_TRANSLATION : LANGUAGE_INFO[lang].translation;
  if (wanted == null) return;
  const current = translationById(translationId.get());
  if (current.language === translationById(wanted).language) return;
  translationId.set(wanted);
  if (db) downloadTranslation(db, wanted).catch(() => {});
}
