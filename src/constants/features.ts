/**
 * A review build (EXPO_PUBLIC_REVIEW_BUILD=1) is the one given to a scholar to check the Seerah and
 * His way ﷺ content: both sections on, drafts included and marked as drafts. It goes to Play's
 * internal testing only, never to production.
 */
export const REVIEW_BUILD = process.env.EXPO_PUBLIC_REVIEW_BUILD === '1';

/**
 * Sections that are switched on in this build. Seerah and His way ﷺ are only in review builds while a
 * scholar checks their content (hidden in development too, so it looks like the store app).
 */
export const FEATURES = {
  seerah: REVIEW_BUILD,
  sunnah: REVIEW_BUILD,
} as const;
