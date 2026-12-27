/** Where the reader was left: the surah, the verse and its mushaf page. */
export type QuranAt = { s: number; a: number; page: number };

export async function readQuranAt(): Promise<QuranAt | null> {
  const { quranAt } = await chrome.storage.local.get('quranAt');
  return (quranAt as QuranAt | undefined) ?? null;
}
