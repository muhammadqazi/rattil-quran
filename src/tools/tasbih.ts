import { createPersistedState } from '@/utils/persisted-state';

export const PHRASES = [
  { ar: 'سُبْحَانَ اللَّهِ', en: 'SubhanAllah', meaning: 'Glory be to Allah' },
  { ar: 'الْحَمْدُ لِلَّهِ', en: 'Alhamdulillah', meaning: 'All praise is for Allah' },
  { ar: 'اللَّهُ أَكْبَرُ', en: 'Allahu Akbar', meaning: 'Allah is the Greatest' },
  { ar: 'لَا إِلَٰهَ إِلَّا اللَّهُ', en: 'La ilaha illa Allah', meaning: 'There is no god but Allah' },
  { ar: 'أَسْتَغْفِرُ اللَّهَ', en: 'Astaghfirullah', meaning: 'I seek forgiveness from Allah' },
  { ar: 'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ', en: 'SubhanAllahi wa bihamdih', meaning: 'Glory and praise be to Allah' },
  { ar: 'لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ', en: 'La hawla wa la quwwata illa billah', meaning: 'There is no power nor strength except with Allah' },
  { ar: 'اللَّهُمَّ صَلِّ عَلَى مُحَمَّدٍ', en: 'Allahumma salli ala Muhammad', meaning: 'O Allah, send blessings upon Muhammad' },
] as const;

export const TARGETS = [33, 99, 100, 1000] as const;

export type TasbihState = {
  phrase: number;
  target: (typeof TARGETS)[number];
  count: number;
  /** Everything counted today and in total. */
  day: string;
  today: number;
  total: number;
  haptics: boolean;
};

const DEFAULT: TasbihState = { phrase: 0, target: 33, count: 0, day: new Date().toDateString(), today: 0, total: 0, haptics: true };

export const tasbih = createPersistedState<TasbihState>(
  'tasbih',
  DEFAULT,
  (v): v is TasbihState => typeof v === 'object' && v !== null && typeof (v as TasbihState).count === 'number',
);

/** Counts one; returns true when the round's target is reached. */
export function countTasbih(): boolean {
  let completed = false;
  tasbih.set((s) => {
    const day = new Date().toDateString();
    const count = s.count + 1;
    completed = count % s.target === 0;
    return { ...s, count, day, today: (s.day === day ? s.today : 0) + 1, total: s.total + 1 };
  });
  return completed;
}
