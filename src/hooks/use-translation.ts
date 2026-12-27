import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useMemo, useState } from 'react';

import { getVerse, type TranslatedVerse, type VerseDetail } from '@/data/quran-db';
import { downloadTranslation, getTranslations, translationById, translationState } from '@/data/translations';
import { translationId } from '@/utils/reader-prefs';

export type TranslationResult = {
  verses: TranslatedVerse[];
  status: 'ready' | 'downloading' | 'error';
  name: string;
  rtl: boolean;
  retry: () => void;
};

/** The reader's chosen translation for some verses; downloads it the first time it's needed. */
export function useTranslation(keys: readonly string[]): TranslationResult {
  const db = useSQLiteContext();
  const id = translationId.useValue();
  const state = translationState.useValue();
  const ready = state.ready.has(id);
  const [failedFor, setFailedFor] = useState<number | null>(null);
  const [attempt, setAttempt] = useState(0);
  const info = translationById(id);

  useEffect(() => {
    if (ready) return;
    let live = true;
    downloadTranslation(db, id).catch(() => live && setFailedFor(id));
    return () => {
      live = false;
    };
  }, [db, id, ready, attempt]);

  const keyList = keys.join(',');
  // eslint-disable-next-line react-hooks/exhaustive-deps -- keyed by the joined list
  const verses = useMemo(() => (ready ? getTranslations(db, keys, id) : []), [db, keyList, id, ready]);

  return {
    verses,
    status: ready ? 'ready' : failedFor === id ? 'error' : 'downloading',
    name: info.name,
    rtl: !!info.rtl,
    retry: () => {
      setFailedFor(null);
      setAttempt((a) => a + 1);
    },
  };
}

/** A verse with the reader's chosen translation (Pickthall until that one has downloaded). */
export function useVerseDetail(verseKey: string): VerseDetail & { translationName: string } {
  const db = useSQLiteContext();
  const base = useMemo(() => getVerse(db, verseKey), [db, verseKey]);
  const keys = useMemo(() => [verseKey], [verseKey]);
  const chosen = useTranslation(keys);
  const text = chosen.verses[0]?.t;
  return useMemo(
    () => ({
      ...base,
      translation: text ?? base.translation,
      translationName: text ? chosen.name : 'Pickthall',
    }),
    [base, text, chosen.name],
  );
}
