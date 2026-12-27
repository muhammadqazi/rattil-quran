'use client';

import type { Dict } from '@/lib/i18n/dictionaries/en';
import { fmt } from '@/lib/i18n/fmt';

import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';

type V = { a: number; ar: string; en: string };

const digits = (n: number) => String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d]);

/** Al-Fatihah as it sits on the page; tap a verse and its meaning opens beneath, as in the app. */
export function FatihahDemo({ verses, t }: { verses: V[]; t: Dict['home']['demo'] }) {
  const [open, setOpen] = useState(1);
  const verse = verses[open - 1];

  return (
    <figure className="relative mx-auto w-full max-w-[560px]">
      <div className="rounded-[20px] border border-hairline bg-card px-6 pb-7 pt-6 sm:px-9">
        <div className="mb-5 flex items-center justify-between text-[13px] text-ink-3">
          <span>Al-Fatihah</span>
          <span lang="ar" className="font-ruqaa text-[20px] text-accent">
            الفاتحة
          </span>
          <span>Page 1</span>
        </div>
        <p lang="ar" dir="rtl" className="quran text-justify text-[clamp(22px,4.2vw,28px)] [text-align-last:center]">
          {verses.map((v) => (
            <button
              key={v.a}
              type="button"
              onClick={() => setOpen(v.a)}
              aria-pressed={open === v.a}
              aria-label={fmt(t.showMeaning, { a: v.a })}
              className={`rounded-lg px-1 transition-colors duration-200 ${open === v.a ? 'bg-wash text-ink' : 'text-ink hover:bg-surface-2'}`}>
              {v.ar}
              <span className="mx-1 text-accent">{`۝${digits(v.a)}`}</span>
            </button>
          ))}
        </p>
      </div>
      <div className="relative mt-4 min-h-[84px] px-2" aria-live="polite">
        <AnimatePresence mode="wait" initial={false}>
          <motion.figcaption
            key={verse.a}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
            className="text-center">
            <p className="text-pretty text-[18px] leading-relaxed text-translation">{verse.en}</p>
            <p className="mt-1.5 text-[13px] text-ink-3">Al-Fatihah 1:{verse.a}, Pickthall</p>
          </motion.figcaption>
        </AnimatePresence>
      </div>
    </figure>
  );
}
