'use client';

import { useNow } from '@/lib/client-stores';
import { countdown } from '@/lib/prayer';

/** "Asr in 1 h 12 min", ticking in the browser from the server-rendered times. */
export function NextPrayer({ times }: { times: { name: string; at: string }[] }) {
  const now = useNow();
  if (now === null) return <p className="h-7" />;
  const next = times.find((t) => new Date(t.at).getTime() > now);
  return (
    <p className="text-[19px] text-ink" aria-live="polite">
      {next ? `${next.name} in ${countdown(new Date(next.at).getTime() - now)}` : 'Isha has begun. Fajr is next.'}
    </p>
  );
}
