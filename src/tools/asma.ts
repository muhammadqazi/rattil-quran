import ASMA from '@/assets/data/asma.json';

/** The 99 Names of Allah with transliteration and meaning. */
export type Name = { n: number; ar: string; tr: string; en: string };
export const NAMES = ASMA as Name[];
