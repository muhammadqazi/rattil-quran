// Arabic search normalisation. Keep in sync with src/utils/arabic-normalize.ts.
// Drops diacritics, Quranic marks and tatweel, and folds letter variants people type
// interchangeably (alef forms, alef maqsura/ya, ta marbuta/ha, hamza seats).
export function normalizeArabic(text) {
  return text
    .normalize('NFC')
    .replace(/[ؐ-ًؚ-ٰٟۖ-ۭـ]/g, '')
    .replace(/[آأإٱٲٳ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/[^ء-ي\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}
