"use client";

import TextType from "./text-type";

// Amiri Quran draws ﴾ ﴿ low in their line (their ink sits ~0.4em under the middle of the label's
// lowercase letters), so they are lifted to sit level with the text.
const bracket = "quran not-italic text-[20px] leading-none text-accent -translate-y-[0.4em]";

/**
 * Adapted for Rattil: the label types itself out as on gorbital.dev, but between the Quran's
 * ornate brackets ﴾ ﴿ instead of code braces, in sentence case. On right-to-left pages the
 * brackets swap sides, the label isn't slanted, and it appears whole: typing Arabic or Urdu letter
 * by letter breaks the joins between letters.
 */
export function SectionSubheading({
  children,
  typingSpeed,
}: {
  children: string;
  typingSpeed?: number;
}) {
  typingSpeed ??= 1000 / children.length;
  return (
    <div className="mb-4 flex items-center gap-2 text-[15px] font-medium text-ink-2">
      <span aria-hidden className={`${bracket} rtl:hidden`}>﴾</span>
      <span aria-hidden className={`${bracket} hidden rtl:inline`}>﴿</span>
      <span className="rtl:hidden">
        {/* The typing cursor "_" (with its gap) sits after the text; an invisible twin before it keeps the label centred. */}
        <span aria-hidden className="invisible me-1 inline-block">_</span>
        <TextType text={children} typingSpeed={typingSpeed} loop={false} cursorCharacter="_" startOnVisible />
      </span>
      <span className="hidden rtl:inline">{children}</span>
      <span aria-hidden className={`${bracket} rtl:hidden`}>﴿</span>
      <span aria-hidden className={`${bracket} hidden rtl:inline`}>﴾</span>
    </div>
  );
}
