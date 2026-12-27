import { Redirect } from 'expo-router';

import { getLastReadPage } from '@/utils/reading-progress';

/** `app.rattil.quran://continue` (Siri, Shortcuts): opens the reader where you left off. */
export default function ContinueRoute() {
  return <Redirect href={{ pathname: '/reader', params: { page: String(getLastReadPage()) } }} />;
}
