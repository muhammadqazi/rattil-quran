import type { Metadata } from 'next';

import { pageMeta } from '@/lib/i18n/server';
import Link from '@/components/link';

import { ProsePage } from '@/components/prose-page';
import { SITE } from '@/lib/site';
import { ACCOUNTS } from '@/lib/features';

export const metadata: Metadata = pageMeta({
  lang: 'en',
  english: true,
  path: '/terms',
  title: 'Terms of Use for the Rattil Quran App and Website',
  description: 'The terms for using the free Rattil Quran app and website: what we provide, the sources we credit, and what you can expect from us in return.',
});

export default function Terms() {
  return (
    <ProsePage path="/terms" title="Terms of use" intro={<p>Effective 15 October 2026.</p>}>
      <p>
        Rattil Quran is made by {SITE.publisher}. By using the app or this website you agree to these terms. They are written to be read, so
        they are short.
      </p>

      <h2>Using Rattil Quran</h2>
      <ul>
        <li>The app and website are free for personal use.</li>
        <li>Please don’t copy the app or the website’s design, or present them as your own.</li>
        <li>Don’t use the website in a way that harms it or other people, such as overloading it with automated requests.</li>
      </ul>

      <h2>The content</h2>
      <p>
        The Quran text, translations, commentary, hadith and recitations come from the sources credited on the{' '}
        <Link href="/sources">sources and credits</Link> page and in the app. Each remains under its own terms. The Arabic Quran text is
        reproduced exactly as published by the Tanzil Project.
      </p>
      <p>
        We take great care that every text is accurate and from an authentic source. If you find a mistake, please tell us at{' '}
        <a href={`mailto:${SITE.email}`}>{SITE.email}</a> and we will correct it.
      </p>

      {ACCOUNTS && (
        <>
      <h2>Accounts and articles</h2>
      <p>
        A website account is optional. Keep your password to yourself; you are responsible for what is done with your account. If you write
        for us, you confirm that your article is your own work and that every Quran and hadith reference in it is accurate. You allow us to
        publish, edit and remove it. Moderators review every article before it is published, and may return it or take it down.
      </p>
        </>
      )}

      <h2>Prayer times and the Qibla</h2>
      <p>
        Prayer times and the Qibla direction are calculated from your location using standard astronomical methods. They can differ by a few
        minutes from your local mosque’s timetable. Where it matters, follow your local mosque, and use the app’s adjustments to match it.
      </p>

      <h2>No warranty</h2>
      <p>
        Rattil Quran is provided as it is, without warranties of any kind. To the extent the law allows, {SITE.publisher} is not liable for
        any loss arising from using it.
      </p>

      <h2>Privacy</h2>
      <p>
        How we handle (and don’t collect) information is described in our <Link href="/privacy">privacy policy</Link>.
      </p>

      <h2>Changes and contact</h2>
      <p>
        If these terms change, the new version will be posted here with a new effective date. Questions:{' '}
        <a href={`mailto:${SITE.email}`}>{SITE.email}</a>.
      </p>
    </ProsePage>
  );
}
