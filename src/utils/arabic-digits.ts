const ARABIC_INDIC = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];

/** Converts a number to Arabic-Indic digits (e.g. 12 → "١٢") for verse markers and page numbers. */
export function toArabicDigits(value: number): string {
  return String(value).replace(/\d/g, (d) => ARABIC_INDIC[Number(d)]);
}
