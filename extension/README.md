# Rattil Quran for Chrome

A toolbar extension: click the icon for today's prayer times with a countdown, a verse of the day and a hadith of the day, and a surah search that opens ratilquran.com. The next prayer's countdown sits on the icon, and a notification can come at each prayer time.

Nothing leaves the computer. Prayer times are calculated on the device (adhan, the same rules as the app and the website), the verses and hadith are bundled, and settings live in `chrome.storage.local`. No host permissions.

## Build

```bash
npm install
(cd ../web && npm install && npm run hadith)   # once: the hadith data build-data reads (not in the repository)
npm run build      # dist/, load it at chrome://extensions → Developer mode → Load unpacked
npm run zip        # rattil-quran-extension.zip for the Chrome Web Store
```

- `scripts/build-data.mjs` makes `src/data/` from the website's data (`../web/data`) and the app's translations (`../src/i18n`): 63 verses that read well on their own, with the meaning in all eleven languages; an-Nawawi's Forty Hadith (Arabic, English, French, Turkish, Bengali; other languages show the English); the 114 surah names; and the app's words for prayers, countdowns and locations. The extension's own few phrases are in `src/i18n.ts` (the ones added for the 1.2 design are English only and fall back to English). Each mushaf page (`pages/N.json`) carries Pickthall's English meaning with the Arabic, for the home screen and the reader's verse panel. The logo outlines come from the app's `src/constants/logo.ts` (`src/data/logo.json`).
- The look is the app's black-and-white design (Manrope, bundled; dark with a light variant that follows the computer): a home with the ayah where you stopped, a full-popup menu instead of tabs, and the reader at 800×600 with tafsir in a side panel. Toolbar icons in `static/icons` are the رتّل mark on black.
- The popup follows the browser's language until one is chosen in its settings. Store listing names are in `static/_locales` (the Web Store has no Urdu locale).
- To look at the popup in a normal tab: copy `dist/` to `.preview/`, add `store/shim.js` (stands in for `chrome.storage` and `chrome.i18n`) with a `<script src="shim.js">` before the module script in `popup.html` and `player.html`, and start the `extension-test` preview (`scripts/preview-server.mjs`).
