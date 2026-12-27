# Credits and content licences

The source code in this repository is MIT-licensed ([LICENSE](../LICENSE)). The content below is
not: each work keeps its own licence and terms, and we are grateful to everyone who made it
available. If you reuse this code, check these terms before you ship any of the content.

## Not in this repository
Some content can't be redistributed in a public repository, so you build or download it from its
source (README, "Build the content"). These paths are in `.gitignore`.

| File | What | How to get it |
|---|---|---|
| `assets/db/quran.db` | Madinah mushaf page layout, glyph codes, Uthmani and imla'i text, Pickthall's translation | `npm run build:data` (Quran.com API v4) |
| `assets/fonts/qpc-v2/p1.ttf`, `p2.ttf` | KFGQPC V2 page fonts for the first two pages | `npm run fetch:fonts` (Quran Foundation's font URL) |
| `assets/fonts/qpc-surah/QCF_SurahHeader_COLOR-Regular.ttf` | KFGQPC printed surah headers, used only to build `quran.db` | Download from Tarteel's [Quranic Universal Library](https://qul.tarteel.ai) |
| `assets/data/hisn.json` | Hisn al-Muslim, Arabic and English | `npm run build:content` (hisnmuslim.com) |
| `web/data/hadith/`, `extension/src/data/hadith.json` | Hadith collections and an-Nawawi's Forty with translations | `npm run hadith` in `web/` (fawazahmed0/hadith-api) |

## The app

| Content | Source | Licence / terms |
|---|---|---|
| Quran page fonts (KFGQPC V2), page layout and text | King Fahd Glorious Quran Printing Complex, via [Quran Foundation](https://quran.foundation) and the [Quran.com](https://quran.com) API | KFGQPC and Quran Foundation terms: the fonts are used unmodified and never offered separately |
| English translation: Marmaduke Pickthall, *The Meaning of the Glorious Koran* (1930) | Quran.com API | Public domain |
| Other translations, word-by-word meanings and tafsir | Quran.com API, downloaded by the app on demand; Mufti Taqi Usmani's Urdu via [fawazahmed0/quran-api](https://github.com/fawazahmed0/quran-api) | Each work's own terms, credited in the app |
| Recitations with verse timings | Quran.com and [QuranicAudio](https://quranicaudio.com), streamed | Their terms; each reciter is credited |
| Recitations (200+ reciters) | [mp3quran.net](https://mp3quran.net), streamed | Free for use, with credit |
| Hadith collections | [fawazahmed0/hadith-api](https://github.com/fawazahmed0/hadith-api), downloaded on demand | Unlicense for the dataset; the translations belong to their translators |
| Hisn al-Muslim (Sa'id al-Qahtani) | [hisnmuslim.com](https://www.hisnmuslim.com) | Their terms |
| The 99 Names of Allah | [Aladhan API](https://aladhan.com) | Free API, with credit |
| Prayer times and Qibla | [adhan-js](https://github.com/batoulapps/adhan-js) | MIT |

## Fonts in this repository

| Font | Licence |
|---|---|
| Aref Ruqaa (`assets/fonts/ArefRuqaa-Bold.ttf`) | SIL Open Font License 1.1 (`ArefRuqaa-OFL.txt`) |
| Amiri, subset to ﷺ (`assets/fonts/Salawat.ttf`) | SIL Open Font License 1.1 (`Amiri-OFL.txt`) |
| Cairo (`assets/fonts/Cairo-*.ttf`) | SIL Open Font License 1.1 (`Cairo-OFL.txt`) |
| Marhey Bold, the رتّل logo (`assets/fonts/Marhey-Bold.ttf`) | SIL Open Font License 1.1 (`Marhey-OFL.txt`) |

## The website and the extension

| Content | Source | Licence / terms |
|---|---|---|
| Quran text (Uthmani) in `web/data` and `extension/src/data` | [Tanzil Project](https://tanzil.net) | Creative Commons Attribution 3.0, verbatim copy |
| Translations in `web/data/trans` (each file names its translator) | [Tanzil translations](https://tanzil.net/trans/) | Verbatim, non-commercial use, with a link back to Tanzil |
| English: Pickthall (1930) | via Tanzil | Public domain |

## Nearby mosques and maps

| Data | Licence |
|---|---|
| © OpenStreetMap contributors | ODbL 1.0 |
| © Overture Maps Foundation | CDLA-Permissive-2.0 |
| Wikidata | CC0 1.0 |
| Ministry of Endowments and Islamic Affairs, Qatar: mosque locations (2024) | Their terms |
| Map tiles: [OpenFreeMap](https://openfreemap.org), © OpenMapTiles, OpenStreetMap data | Their terms |
| Mosque photos from Wikimedia Commons | Each photo is credited to its author and licence |

Found a mistake in a credit, or own a work listed here? Email dev@voultrex.com.
