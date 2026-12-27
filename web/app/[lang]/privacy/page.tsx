import type { Metadata } from 'next';

import { pageMeta } from '@/lib/i18n/server';

import Link from '@/components/link';
import { ProsePage } from '@/components/prose-page';
import { SITE } from '@/lib/site';
import { ACCOUNTS } from '@/lib/features';

export const metadata: Metadata = pageMeta({
  lang: 'en',
  english: true,
  path: '/privacy',
  title: 'Privacy Policy: Nothing About You Is Collected',
  description: 'Rattil Quran does not collect, store or share any personal information unless you send us a form. No accounts, no analytics, no advertising and no tracking.',
});

export default function Privacy() {
  return (
    <ProsePage path="/privacy" title="Privacy policy" intro={<p>Effective 6 October 2026. The website section was added on 15 October 2026, the forms and Nearby mosques sections on 20 October 2026, the place search on 21 October 2026, and Nearby mosques in the app on 31 October 2026.</p>}>
      <p>
        Rattil Quran does not collect, store or share any personal information, unless you choose to send us something through one of the
        forms below. There are no accounts, no analytics, no advertising and no tracking.{ACCOUNTS && ' On this website an account is optional; what it keeps is described below.'}
        Your location stays on your device, with one exception you choose: searching for mosques near you, on the website or in the app,
        sends the point you search from to our server, which uses it for that search only and keeps nothing (described below for{' '}
        <a href="#nearby-mosques-app">the app</a> and <a href="#nearby-mosques">the website</a>).
      </p>

      <h2>What stays on your phone</h2>
      <ul>
        <li>
          <strong>Location.</strong> If you allow it, your location is used on the device to calculate prayer times and the Qibla direction;
          for those it is never sent to us or anyone else. You can choose a city instead. The one time it leaves your phone is when you open
          Nearby mosques, <a href="#nearby-mosques-app">described below</a>.
        </li>
        <li>
          <strong>Your reading.</strong> Bookmarks, notes, reading progress, Khatmah plans, tasbih counts and settings are saved only on your
          device.
        </li>
        <li>
          <strong>Notifications.</strong> Reminders are scheduled locally on your device.
        </li>
      </ul>

      <h2 id="nearby-mosques-app">Nearby mosques in the app</h2>
      <ul>
        <li>
          When you open Nearby mosques and allow location access, the app sends your location, rounded to about 100 metres, to our API
          (api.ratilquran.com) to find the mosques around it. If you choose to search near your prayer-times city instead, that city’s point
          is sent. Nothing is sent until you open the screen.
        </li>
        <li>
          Our API looks the point up in our own mosque database and sends back the list. It keeps no request logs, so the point is not stored
          or logged anywhere. To stop abuse, it counts how many searches come from one network address in a minute, without keeping the
          address.
        </li>
        <li>
          The map is drawn with tiles from OpenFreeMap, which, like any web request, receives your IP address and the part of the map being
          shown. Mosque photos load from photos.ratilquran.com. Directions open Apple Maps or Google Maps with the mosque’s location, and from
          there their own privacy policies apply.
        </li>
        <li>
          “Request to add a mosque” opens <Link href="/mosques/add">the form on this website</Link> with its pin at the point you searched
          from. The pin travels after the # in the link, a part of a web address that browsers never send to a server; you can move it before
          sending. What the form keeps is described under <a href="#forms">the forms</a>.
        </li>
      </ul>

      <h2>Content downloaded by the app</h2>
      <p>
        To show tafsir, hadith and recitations, the app downloads them from public content services (Quran.com, QuranicAudio, mp3quran.net,
        the Hadith API on jsDelivr). Like any web request, these services receive your IP address and basic device information as part of
        the request. The app sends them nothing about you: no identifiers, no location, no account.
      </p>

      <h2>The Chrome extension</h2>
      <ul>
        <li>
          Prayer times are worked out in your browser from the location you allow, or a city you choose. The place is kept in the
          extension’s storage on your computer and never sent anywhere.
        </li>
        <li>The Quran text, the verse of the day and the hadith are built into the extension, as are your settings and reading progress.</li>
        <li>
          When you press play, click a word or open a tafsir, the extension fetches the recitation, the word’s meaning or the tafsir from
          Quran.com and QuranicAudio. Like any web request, they receive your IP address and basic browser information; the extension
          sends them nothing about you.
        </li>
      </ul>

      <h2>This website</h2>
      <ul>
        <li>{ACCOUNTS ? 'The website runs no analytics or advertising, and sets no cookies unless you sign in.' : 'The website sets no cookies and runs no analytics or advertising.'}</li>
        <li>
          If you choose to see prayer times for where you are, your browser works them out from your location on your own device. The
          location is not sent to us.
        </li>
        <li>
          Your theme, tasbih count and prayer alert settings (including the place you choose, rounded to about a kilometre) are kept in your
          browser’s storage, on your device. They are never sent to us.
        </li>
        <li>
          Recitations play from mp3quran.net, which receives your IP address and basic browser information when the audio loads, like any
          web request.
        </li>
      </ul>

      <h2 id="nearby-mosques">Nearby mosques on the website</h2>
      <ul>
        <li>
          When you use <Link href="/nearby-mosques">Nearby mosques</Link>, the point you choose is sent to our server to find the mosques
          around it: your location rounded to about 10 metres, if you tap “Use my location” and allow it; the city you pick; the place you
          pick from a place search; or a spot you tap on the map (or drag the marker to), also rounded to about 10 metres. Your browser only
          shares your location when you tap the button.
        </li>
        <li>
          If you search for a place, what you type is sent from our server (not from your browser) to OpenStreetMap’s Nominatim service,
          which finds matching places; Nominatim receives our server’s address, not yours, and its own{' '}
          <a href="https://osmfoundation.org/wiki/Privacy_Policy">privacy policy</a> applies to what it receives. We don’t log what you
          type. So the same search isn’t sent again, the places found are kept in our server’s cache for up to 7 days, filed under a scrambled
          form of the search (a hash) and with nothing about who searched. Please don’t type personal details there beyond a place or address.
        </li>
        <li>
          Our server asks our own mosque database for the mosques around that point and sends back the list. The point is sent in the body of
          the request, never in a web address, and it is not stored or logged. To stop abuse, we count how many searches come from one network
          address in a minute, without keeping the address.
        </li>
        <li>
          A city you pick is shown in the page’s address (for example <code>?city=makkah</code>) so the results can be shared; your own
          location never is.
        </li>
        <li>
          The map is drawn with tiles from OpenFreeMap, which, like any web request, receives your IP address and the part of the map being
          shown. Directions open Google Maps or Apple Maps with the mosque’s location, and from there their own privacy policies apply.
        </li>
        <li>Prayer times and the Qibla still never send your location anywhere: they are worked out in your browser.</li>
      </ul>

      <h2 id="forms">If you write to us</h2>
      <p>
        Three forms on this website send us what you type: <Link href="/mosques/add">Add a mosque</Link>,{' '}
        <Link href="/report">Report a problem</Link> and <Link href="/contact">Contact</Link>. Only what you send is kept:
      </p>
      <ul>
        <li>
          <strong>Add a mosque:</strong> the mosque’s name, its place on the map, its address, your notes, and a photo if you add one, with
          the name you give for the photo credit. Your email address only if you give it, and only to ask you about this mosque.
        </li>
        <li>
          <strong>Report a problem:</strong> what you write, the page or mosque it is about, and your email address only if you give it.
        </li>
        <li>
          <strong>Contact:</strong> your name, email address and message. A copy is emailed to us so we can reply.
        </li>
      </ul>
      <p>
        We don’t store your IP address with any of these. To stop bulk spam, Cloudflare Turnstile checks the form is sent by a person, and we
        count how many forms come from one network address in a minute without keeping the address. We use what you send only to review it
        and reply; a mosque you add is published only after we check it. To have something you sent deleted, email{' '}
        <a href={`mailto:${SITE.email}`}>{SITE.email}</a>.
      </p>

      {ACCOUNTS && (
        <>
      <h2>If you create an account on the website</h2>
      <p>Accounts are optional. Everything on the website works without one. If you create one, we keep:</p>
      <ul>
        <li>your name and email address, and your password stored only as a secure hash;</li>
        <li>the verses you bookmark, and any articles you write;</li>
        <li>one cookie that keeps you signed in. We don’t store your IP address.</li>
      </ul>
      <p>
        We use this only to run your account. We don’t share it or use it for advertising. To delete your account and everything in it, email{' '}
        <a href={`mailto:${SITE.email}`}>{SITE.email}</a> from the address you signed up with.
      </p>
        </>
      )}

      <h2>Children</h2>
      <p>
        The app and website are suitable for all ages and collect no data from anyone, including children, beyond what someone chooses to send through the forms above.
        {ACCOUNTS && ' Children should not create a website account without a parent.'}
      </p>

      <h2>Changes and contact</h2>
      <p>
        If this policy changes, the new version will be posted here with a new effective date. Questions:{' '}
        <a href={`mailto:${SITE.email}`}>{SITE.email}</a>.
      </p>
    </ProsePage>
  );
}
