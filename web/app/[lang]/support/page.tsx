import type { Metadata } from 'next';

import { pageMeta } from '@/lib/i18n/server';

import { ProsePage } from '@/components/prose-page';
import { SITE } from '@/lib/site';

export const metadata: Metadata = pageMeta({
  lang: 'en',
  english: true,
  path: '/support',
  title: 'Help and Support for the Rattil Quran App',
  description: 'Help with Rattil Quran: prayer times and adhan notifications, offline listening, the Qibla compass, Home Screen widgets, and how to reach us.',
});

export default function Support() {
  return (
    <ProsePage path="/support"
      title="Support"
      intro={
        <p>
          Questions, a mistake in the text, or a feature request? Email <a href={`mailto:${SITE.email}`} className="text-accent">{SITE.email}</a> and
          include your phone model and the app version (Settings, then About).
        </p>
      }>
      <h2>Prayer times look a few minutes off</h2>
      <p>
        Open Tools, then Prayer times, then Method, and pick the calculation method used where you live. You can also adjust each prayer by
        minutes to match your mosque.
      </p>
      <h2>Notifications don’t arrive</h2>
      <p>Allow notifications for Rattil Quran in your phone’s settings, then use Alerts, then Send a test notification.</p>
      <h2>Listening offline</h2>
      <p>Open a reciter in the Listen tab and tap the download arrow next to each surah.</p>
      <h2>The Qibla compass drifts</h2>
      <p>Hold the phone flat, away from metal, and move it in a figure eight to calibrate the compass.</p>
      <h2>Adding a widget</h2>
      <p>
        On iPhone, touch and hold an empty spot on your Home Screen, tap Edit, then Add Widget, and search for Rattil. On Android, touch and
        hold the Home Screen, tap Widgets, and find Rattil Quran.
      </p>
    </ProsePage>
  );
}
