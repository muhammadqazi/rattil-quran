import { router } from 'expo-router';

/**
 * Back, or home when there's nothing behind (a screen opened straight from a notification or
 * a link has no history to go back to).
 */
export function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}
