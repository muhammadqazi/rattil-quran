import { createPersistedState } from '@/utils/persisted-state';
import { createStore } from '@/utils/store';

/** True once the welcome walkthrough has been finished or skipped (replayable from Settings). */
export const onboardingDone = createPersistedState<boolean>(
  'onboardingDone',
  false,
  (v): v is boolean => typeof v === 'boolean',
);

/** Whether the animated splash has finished (the walkthrough takes over from it). */
export const splashDone = createStore(false);
