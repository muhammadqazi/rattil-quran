"use client";

import { gsap } from "gsap/dist/gsap";
import { ScrollTrigger } from "gsap/dist/ScrollTrigger";
import { SplitText } from "gsap/dist/SplitText";
import { useEffect, useRef, type JSX } from "react";

gsap.registerPlugin(ScrollTrigger, SplitText);

export function LettersReveal({
  children,
  ElementTag = "p",
  subComponent,
  by = "chars",
  subTop,
  subInFlow = false,
}: {
  children: React.ReactNode;
  ElementTag?: keyof JSX.IntrinsicElements;
  subComponent?: React.ReactNode;
  /** "words" keeps each word whole: Arabic letters must stay joined, so never split it into chars. */
  by?: "chars" | "words";
  /** Where the line beneath sits, for headlines taller than one line (default: just below centre). */
  subTop?: string;
  /** Put the line beneath in the normal flow under the headline, so it can never overlap it. */
  subInFlow?: boolean;
}) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const subComponentRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!rootRef.current) {
      return;
    }
    const container = containerRef.current!;
    const ctx = gsap.context(() => {
      const split = SplitText.create(
        rootRef.current!.querySelectorAll(ElementTag),
        by === "words"
          ? { type: "words", wordsClass: "inline-block will-change-transform opacity-20" }
          : {
              type: "chars",
              charsClass: "inline-block will-change-transform opacity-20",
              reduceWhiteSpace: false,
            }
      );
      const items = (by === "words" ? split.words : split.chars) as HTMLElement[];

      items.forEach((el) => {
        const c = el as HTMLElement;
        gsap.set(c, { attr: { "data-content": c.innerHTML } });
      });

      // Find index of a 2nd word from the end
      const chars = items;
      let lastTwoWordsStartIndex = by === "words" ? Math.max(0, chars.length - 2) : chars.length - 1;
      let spaceCount = 0;
      for (let i = chars.length - 1; by === "chars" && i >= 0; i--) {
        if (chars[i].textContent!.trim() === "") {
          lastTwoWordsStartIndex = i + 1;
          spaceCount++;
          if (spaceCount === 2) {
            break;
          }
        }
      }

      ScrollTrigger.create({
        trigger: container,
        start: "top top",
        end: `bottom top`,
        scrub: true,
        onLeaveBack: () => {
          items.forEach((el) => {
            const c = el as HTMLElement;
            gsap.to(c, {
              opacity: 0.2,
              duration: 0.3,
              overwrite: true,
            });
          });
        },
        onUpdate: () => {
          const containerRect = container.getBoundingClientRect();
          const textRect = rootRef.current!.getBoundingClientRect();
          const bottomOffset = textRect.height + 200;

          const containerTop = Math.abs(containerRect.top);
          const containerHeight = containerRect.height;

          const chartsCount = items.length;
          const offsetPerChar = (containerHeight - bottomOffset) / chartsCount;

          items.forEach((el, index) => {
            const c = el as HTMLElement;
            const charOffsetStart = index * offsetPerChar;
            const opacity = containerTop > charOffsetStart ? 1 : 0.2;
            gsap.to(c, {
              opacity,
              duration: 0.3,
              overwrite: true,
            });
          });

          const isRevealComplete =
            containerTop > containerHeight - bottomOffset;
          if (isRevealComplete) {
            // Just highlight 2 last words when we are below the text
            items.forEach((el, index) => {
              const c = el as HTMLElement;
              const isLastTwoChars = index >= lastTwoWordsStartIndex;
              gsap.to(c, {
                opacity: isLastTwoChars ? 1 : 0.2,
                duration: 0.3,
                overwrite: true,
              });
            });

            gsap.to(subComponentRef.current, {
              opacity: 1,
              duration: 0.5,
              ease: "power2.out",
              filter: "blur(0px)",
              overwrite: true,
            });
          } else {
            gsap.to(subComponentRef.current, {
              opacity: 0,
              duration: 0.5,
              ease: "power2.out",
              filter: "blur(10px)",
              overwrite: true,
            });
          }
        },
      });
    }, container);

    return () => ctx.revert();
  }, []);

  return (
    <div
      ref={containerRef}
      className="will-change-transform h-[300vh] relative"
    >
      <div className="w-full h-[100vh] sticky top-[0] overflow-hidden">
        <div className="w-full h-full relative overflow-hidden">
          <div
            ref={rootRef}
            className="relative flex flex-col items-center justify-center h-full w-full"
          >
            {children}
            {subComponent && subInFlow && (
              <div className="opacity-0 blur-xl will-change-opacity will-change-filter" ref={subComponentRef}>
                {subComponent}
              </div>
            )}
          </div>
          {subComponent && !subInFlow && (
            <div
              className={`absolute left-0 right-0 opacity-0 blur-xl will-change-opacity will-change-filter ${subTop ? "" : "top-1/2 xl:translate-y-[75%] md:translate-y-[50%] translate-y-[25%]"}`}
              style={subTop ? { top: subTop } : undefined}
              ref={subComponentRef}
            >
              {subComponent}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
