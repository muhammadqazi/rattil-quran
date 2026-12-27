![Rattil Quran: read, listen and pray](docs/images/banner.jpg)

# Rattil Quran · رتّل القرآن

A free Quran app for iPhone and Android: the printed mushaf page by page, recitations, prayer times,
Qibla, adhkar, hadith and nearby mosques, in eleven languages.

[Website](https://ratilquran.com) · [App Store](https://apps.apple.com/app/id6819802177) ·
[Google Play](https://play.google.com/store/apps/details?id=app.rattil.quran) ·
[Developer API](https://developers.ratilquran.com) ·
[Chrome extension](https://chromewebstore.google.com/detail/fnbknkeklcgcmppeebmohpfdolfmdjmc)

## What's in it
- **Mushaf reader** with the King Fahd Complex page fonts, translation under each page, tafsir and search.
- **Recitations** from 200+ reciters, with verse-by-verse follow-along for timed recordings.
- **Prayer times and alerts** calculated on the device, with adhan sounds, Qibla and a Hijri calendar.
- **Adhkar** (Hisn al-Muslim), **hadith** collections, the 99 Names, tasbih, Khatmah planner and a Ramadan section.
- **Nearby mosques** on a map.
- **Home screen widgets** and eleven languages (Arabic and Urdu right to left).

## Screenshots

### The app
<p>
  <img src="docs/images/app-01-hero.jpg" width="200" alt="Home: pick up at the ayah where you stopped">
  <img src="docs/images/app-02-mushaf.jpg" width="200" alt="The Madinah mushaf, page for page">
  <img src="docs/images/app-03-meaning.jpg" width="200" alt="Read with its meaning, verse by verse">
  <img src="docs/images/app-04-tafsir.jpg" width="200" alt="Tafsir at a touch">
</p>
<p>
  <img src="docs/images/app-05-listen.jpg" width="200" alt="Listen to 200+ reciters as you read">
  <img src="docs/images/app-06-prayer.jpg" width="200" alt="Prayer times with an adhan alert">
  <img src="docs/images/app-07-widgets.jpg" width="200" alt="Home screen widgets">
  <img src="docs/images/app-08-mosques.jpg" width="200" alt="Find the mosques near you">
</p>

### The Chrome extension
<p>
  <img src="docs/images/extension-1-home.jpg" width="410" alt="Extension: pick up at the ayah where you stopped">
  <img src="docs/images/extension-2-prayer.jpg" width="410" alt="Extension: prayer times with a countdown on the icon">
</p>
<p>
  <img src="docs/images/extension-3-tafsir.jpg" width="410" alt="Extension: the mushaf with tafsir beside the page">
  <img src="docs/images/extension-4-listen.jpg" width="410" alt="Extension: listen to the whole Quran">
</p>
<p>
  <img src="docs/images/extension-5-hadith.jpg" width="410" alt="Extension: a hadith from an-Nawawi's Forty each day">
</p>

### The website and the developers site
<p>
  <a href="https://ratilquran.com"><img src="docs/images/website.jpg" width="410" alt="ratilquran.com"></a>
  <a href="https://developers.ratilquran.com"><img src="docs/images/developers.jpg" width="410" alt="developers.ratilquran.com"></a>
</p>

## What's in this repository
| Folder | What |
|---|---|
| `src/` | The app: Expo (SDK 57) and Expo Router, TypeScript |
| `web/` | ratilquran.com: Next.js on Cloudflare Workers |
| `api/` | api.ratilquran.com: the public mosques API (Cloudflare Worker) |
| `developers/` | developers.ratilquran.com: API docs, sign-in and keys |
| `extension/` | The Chrome extension |
| `scripts/` | Build scripts for the bundled Quran, hadith and other content |

Each folder has its own README with details.

## Run the app
You need Node.js 20+, and Xcode or Android Studio for a development build.

```bash
npm install
cp .env.example .env.local   # optional: add an API key for the Mosques tab
```

### Build the content
Some content isn't ours to redistribute, so it isn't in the repository. You build or download it
once from its source (see [`docs/CREDITS.md`](docs/CREDITS.md)):

1. **Surah-header font.** Download `QCF_SurahHeader_COLOR` (KFGQPC) from Tarteel's
   [Quranic Universal Library](https://qul.tarteel.ai) and save it as
   `assets/fonts/qpc-surah/QCF_SurahHeader_COLOR-Regular.ttf`.
2. Then run:

```bash
npm run fetch:fonts     # mushaf page fonts for pages 1 and 2 (the app downloads the rest itself)
npm run build:data      # assets/db/quran.db from the Quran.com API (page layout, text, Pickthall)
npm run build:content   # Hisn al-Muslim, the 99 Names and the hadith index
```

These files are listed in `.gitignore`; please don't commit them.

### Start it
```bash
npx expo run:ios             # or: npx expo run:android
```

The app uses native modules (widgets, audio, maps), so it runs in a development build, not Expo Go.

Before opening a pull request:

```bash
npm run typecheck
npx expo lint
```

## Content and credits
The code is MIT-licensed. The content is not ours to relicense: the Quran text, fonts, translations, tafsir,
hadith and recitations keep their own licences and terms, listed in [`docs/CREDITS.md`](docs/CREDITS.md).
If you reuse this code, check those terms before you ship any of the content.

Quran text and references are never typed by hand; they come from the sources in the credits and are
checked by the build scripts.

## Contributing
Bug reports, fixes and translations are welcome. Please read [CONTRIBUTING.md](CONTRIBUTING.md) first,
and use the **Content error** issue form for any mistake in Quran text, a translation or a hadith.

Security problems: see [SECURITY.md](SECURITY.md). Please follow our [code of conduct](CODE_OF_CONDUCT.md).

## Licence
[MIT](LICENSE) © 2026 Voultrex, for the source code. Content licences are listed in [`docs/CREDITS.md`](docs/CREDITS.md).
