# Chrome Web Store listing

Everything the developer dashboard asks for, ready to paste. Upload `extension/rattil-quran-extension.zip` (made by `npm run zip`) and the images in `store/images/` (made by `node store/make-images.mjs` from extension/, after `npm run build`).

## Package

- **File:** `extension/rattil-quran-extension.zip`

## Store listing

- **Description** (the name and the 132-character summary come from the package, in ten languages):

> A calm companion for your day, from the makers of the Rattil Quran app.
>
> Click the Rattil icon on any page to see:
>
> • The whole Quran in Arabic, right in the popup: a page of the Madinah mushaf at a time, with the surah and juz lists. It picks up where you left off and works offline.
> • Recitation of the whole Quran by ten well-known reciters. The verse being recited lights up, the page turns with it, and it keeps playing when you close the popup.
> • Click a word for its meaning, or press and hold a verse to read its tafsir.
> • Today's prayer times for your location or a city, with a countdown on the icon and an optional reminder at each prayer.
> • A verse of the Quran and a hadith from an-Nawawi's Forty Hadith each day.
>
> Available in eleven languages. It follows your browser's language, and you can change it in the settings.
>
> Private by design: prayer times are worked out on your computer and your settings stay in your browser. Recitations, word meanings and tafsir are fetched from Quran.com only when you ask for them. There is no account, no tracking and no ads.

- **Category:** Lifestyle
- **Language:** English
- **Store icon:** `store/images/store-icon.png` (128×128: 96×96 artwork with 16 px clear space, as the Web Store asks)
- **Version 1.2.2** (1.2.0 plus the reciter name "Mishary Alafasy") is the black-and-white redesign (as the app): a home with the ayah where you stopped, a menu instead of tabs, a switch for the countdown on the icon, and saved ayahs. No new permissions.
- **Version 1.1.1** (1.1.0 was rejected for the description) adds the Quran reader and recitations inside the popup, laid out like the app with three tabs. New permission: `offscreen` (shows no warning to users).
- **Screenshots (1280×800), in this order** (new for 1.2.0; remove the five old ones in the dashboard first):
  1. `store/images/1-home.png`: "Pick up at the ayah where you stopped"
  2. `store/images/2-prayer.png`: "Prayer times, with a countdown on the icon"
  3. `store/images/3-tafsir.png`: "Read the mushaf with tafsir beside the page"
  4. `store/images/4-listen.png`: "Listen to the whole Quran, even with the popup closed"
  5. `store/images/5-hadith.png` (the light one): "A hadith from an-Nawawi’s Forty each day"
- **Small promo tile (440×280):** `store/images/promo-tile.png`
- **Marquee promo tile (1400×560):** `store/images/marquee-tile.png`
- The old images (`1-quran.png`, `2-listen.png`, `4-home.png`, `5-prayer.png`) are gone from `store/images/`; `3-tafsir.png` and `promo-tile.png` keep their names. All show London on Monday 9 November 2026 at 1:29 PM, 25 minutes before Asr (the clock is set in `make-images.mjs`). The tafsir in `3-tafsir.png` and the marquee is fetched from api.quran.com while the images are made, so make them online.
- **Official URL / Homepage:** https://ratilquran.com
- **Support URL:** https://ratilquran.com/support

## Privacy practices

- **Single purpose:** A Muslim's daily companion: prayer times with reminders, the Quran to read in Arabic and listen to, and a verse and a hadith each day.
- **Permission justifications:**
  - `alarms`: to update the countdown on the toolbar icon each minute and to wake at the next prayer time.
  - `notifications`: to show the optional reminder at each prayer time.
  - `storage`: to keep the reader's settings (language, place, calculation method) in the browser.
  - `offscreen`: Used only to play the Quran recitation the user starts in the popup (the Listen screen, the play button on the home screen, or the play button while reading), so it keeps playing after the popup closes. The offscreen document holds a single audio element; it reads and changes no web page and collects no data, and it closes when the recitation stops.
  - `geolocation`: to calculate prayer times for where the reader is, only when they press "Use my location". The location stays on the computer.
- **Remote code:** No, I am not using remote code.
- **Data usage:** collects none of the listed data types. Tick the three certifications (not sold to third parties; not used for purposes unrelated to the single purpose; not used for creditworthiness or lending).
- **Privacy policy URL:** https://ratilquran.com/privacy

## Distribution

- **Visibility:** Public
- **Regions:** All regions
- **Price:** Free
