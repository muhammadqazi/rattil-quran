import { Redirect, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';

import { playerState, playSurah, togglePlay } from '@/audio/player';
import { DEFAULT_RECITER, preferredReciterId, resolveReciter } from '@/audio/reciters';

/**
 * `app.rattil.quran://play?surah=67` (Siri, Shortcuts, the Listen widget): plays a surah with your
 * reciter. The widget also passes `reciter=qdc:7` and `verse=18:12` to carry on where you stopped.
 */
export default function PlayRoute() {
  const { surah, reciter, verse } = useLocalSearchParams<{ surah?: string; reciter?: string; verse?: string }>();
  const n = Math.min(Math.max(Number(surah) || 1, 1), 114);
  const id = reciter && /^(qdc|mp3):\d+$/.test(reciter) ? reciter : preferredReciterId.get();
  useEffect(() => {
    // Already on this surah with this reciter: keep its place (and resume it if paused).
    const s = playerState.get();
    if (s.surah === n && s.reciter?.id === id && s.status !== 'error' && s.status !== 'idle') {
      if (s.status === 'paused') togglePlay();
      return;
    }
    resolveReciter(id).then((r) => {
      // A reciter who hasn't recorded this surah gives way to the default one.
      const usable = !r.surahs || r.surahs.includes(n) ? r : DEFAULT_RECITER;
      const from = usable.timed && verse?.startsWith(`${n}:`) ? verse : undefined;
      playSurah(usable, n, from);
    });
  }, [n, id, verse]);
  return <Redirect href="/player" />;
}
