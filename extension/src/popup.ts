// The popup, laid out like the app's black-and-white design: a home with the ayah where you stopped, a
// full-popup menu instead of tabs, the Quran list, prayer times, recitations and settings, and the Quran
// read right here a printed page at a time, with a recitation that keeps playing after the popup closes.
import { RECITERS, audioState, onAudio, preferredReciter, reciterOf, sendAudio, type AudioState } from './audio';
import mushaf from './data/mushaf.json';
import surahs from './data/surahs.json';
import { h, searchable } from './dom';
import { LANGS, LANGUAGE_INFO, translate, type Key, type Lang } from './i18n';
import { ic, logoMark, type IconName } from './icons';
import { readQuranAt, type QuranAt } from './open-quran';
import { CITIES, METHOD_NAMES, PRAYERS, nextPrayer, timesToday, zoneCountry, type Method } from './prayer';
import { placeOf, showReader, type ReaderStart } from './reader';
import { getSettings, saveSettings, type Settings } from './settings';

type View = 'home' | 'menu' | 'quran' | 'prayer' | 'hadith' | 'listen' | 'settings' | 'reader';
type Surah = (typeof surahs)[number];
type PageVerse = { s: number; a: number; ar: string; en?: string };

const SITE = 'https://ratilquran.com';
const PICKTHALL = 'Marmaduke Pickthall';
const app = document.getElementById('app')!;
let view: View = 'home';
/** The screens Back returns through; the menu is never kept in it. */
let stack: View[] = [];
let s: Settings;
let quranAt: QuranAt | null = null;
let audio: AudioState;
let reciter = RECITERS[0].id;
let saved: string[] = [];
let listTab: 'surahs' | 'juz' | 'saved' = 'surahs';
let choosingReciter = false;
let query = '';
let citySearch = '';
let readerStart: ReaderStart | null = null;
let stopReader: (() => void) | null = null;

const t = (key: Key, vars?: Record<string, string | number>) => translate(s.lang, key, vars);
const tag = () => LANGUAGE_INFO[s.lang].tag;
const num = (n: number) => n.toLocaleString(tag());
const arabicUi = () => s.lang === 'ar' || s.lang === 'ur';
const nameOf = (x: Surah) => (arabicUi() ? x.arabic : x.name);
/** A page of the site in the reader's language: English at the root, the rest under /<code>. */
const site = (path: string) => `${SITE}${s.lang === 'en' ? path : `/${s.lang}${path === '/' ? '' : path}`}`;
const pageOf = (surah: number, verse: number) => mushaf.versePages[surah - 1]?.[verse - 1] ?? surahs[surah - 1].page;
const verseKey = (sv: number, a: number) => `${num(sv)}:${num(a)}`;

/** The same daily pick on every computer: the day's number since 1970 in local time. */
function dayNumber() {
  const d = new Date();
  return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
}

function countdown(ms: number) {
  const total = Math.max(0, Math.ceil(ms / 60000));
  const hrs = Math.floor(total / 60);
  const mins = total % 60;
  const c = hrs ? t('prayer.countdown.hm', { h: num(hrs), m: num(mins) }) : t('prayer.countdown.m', { m: num(mins) });
  return t('prayer.screen.inCountdown', { countdown: c });
}

function hijri(opts: Intl.DateTimeFormatOptions) {
  try {
    return new Intl.DateTimeFormat(`${tag()}-u-ca-islamic-umalqura`, opts).format(new Date());
  } catch {
    return '';
  }
}

const clock = (d: Date) => d.toLocaleTimeString(tag(), { hour: 'numeric', minute: '2-digit', timeZone: s.place?.tz });

// ---- Our own controls (no native selects or checkboxes) ---------------------------------------------

function iconBtn(name: IconName, label: string, onclick: () => void, size = 20) {
  return h('button', { class: 'icon-btn', type: 'button', 'aria-label': label, title: label, onclick }, ic(name, size));
}

/** A round button: the filled one is the screen's main action. */
function circle(name: IconName, label: string, onclick: () => void, primary = false, size = 40, filled = false) {
  return h(
    'button',
    { class: `circle${primary ? ' primary' : ''}`, type: 'button', style: `--size:${size}px`, 'aria-label': label, title: label, onclick },
    ic(name, primary ? Math.round(size / 2.6) : Math.round(size * 0.45), { filled }),
  );
}

function chip(content: (Node | string | false)[], onclick: () => void, on = false, label?: string) {
  return h('button', { class: `chip${on ? ' is-on' : ''}`, type: 'button', 'aria-pressed': on ? 'true' : undefined, 'aria-label': label, onclick }, ...content);
}

function segmented<T extends string>(options: [T, string][], value: T, onpick: (v: T) => void) {
  return h(
    'div',
    { class: 'segmented', role: 'tablist' },
    ...options.map(([v, label]) => h('button', { type: 'button', role: 'tab', 'aria-selected': String(v === value), onclick: () => onpick(v) }, label)),
  );
}

/** The app's switch: white track and black knob when on. */
function toggleRow(title: string, sub: string, on: boolean, onchange: (v: boolean) => void) {
  const id = `t-${Math.random().toString(36).slice(2, 8)}`;
  const sw = h('button', { class: 'switch', type: 'button', role: 'switch', 'aria-checked': String(on), 'aria-labelledby': id }, h('span', { class: 'knob' }));
  sw.addEventListener('click', () => {
    const next = sw.getAttribute('aria-checked') !== 'true';
    sw.setAttribute('aria-checked', String(next));
    onchange(next);
  });
  return h('div', { class: 'toggle-row' }, h('span', { class: 'toggle-text' }, h('span', { class: 'toggle-title', id }, title), sub && h('span', { class: 'toggle-sub' }, sub)), sw);
}

/** A row in a list of choices, with a check on the one chosen. */
function choice(label: Node | string, on: boolean, onpick: () => void, sub?: string) {
  return h(
    'button',
    { class: `choice${on ? ' is-on' : ''}`, type: 'button', role: 'radio', 'aria-checked': String(on), onclick: onpick },
    h('span', { class: 'choice-text' }, h('span', { class: 'choice-label' }, label), sub && h('span', { class: 'choice-sub' }, sub)),
    on ? ic('check', 18) : h('span', { class: 'icon' }),
  );
}

function header(left: Node | null, title: string | Node | null, right: Node | null) {
  return h(
    'header',
    { class: 'bar' },
    left ?? h('span', { class: 'spacer' }),
    typeof title === 'string' ? h('h1', { class: 'bar-title' }, title) : (title ?? h('span')),
    right ?? h('span', { class: 'spacer' }),
  );
}

/** A screen's header with Back. */
const subHeader = (title: string, right: Node | null = null) => header(iconBtn('back', t('common.back'), back), title, right);

/** Opens a screen. From the menu, Back leads home; elsewhere, to the screen it was opened from. */
function go(next: View) {
  if (next === 'home') stack = [];
  else if (view === 'menu') stack = next === 'menu' ? stack : ['home'];
  else if (next !== view) stack.push(view);
  view = next;
  choosingReciter = false;
  render();
}

function back() {
  view = stack.pop() ?? 'home';
  choosingReciter = false;
  render();
}

/** Opens the Quran in the popup at a surah ("18"), a verse ("18:10") or where it was left. */
function openReader(at: string | null = null) {
  readerStart = at ? placeOf(at) : { page: quranAt?.page ?? 1, verse: quranAt ? `${quranAt.s}:${quranAt.a}` : '1:1' };
  go('reader');
}

const pages = new Map<number, Promise<{ verses: PageVerse[] }>>();
function loadPage(n: number) {
  if (!pages.has(n)) pages.set(n, fetch(`pages/${n}.json`).then((r) => r.json()));
  return pages.get(n)!;
}

/** A verse's text without the Bismillah that Tanzil carries at the start of verse 1 (as the reader shows it). */
async function verseText(v: PageVerse) {
  if (v.a !== 1 || v.s === 1 || v.s === 9) return v.ar;
  const tail = (await loadPage(1)).verses[0].ar.split(' ').slice(1).join(' ');
  const words = v.ar.split(' ');
  return words.slice(1, 4).join(' ') === tail ? words.slice(4).join(' ') : v.ar;
}

/** The English meaning (Pickthall), set left to right; none for the Arabic interface. */
function meaningLine(text: string | undefined, cls: string) {
  if (!text || s.lang === 'ar') return null;
  return h('p', { class: cls, lang: 'en', dir: 'ltr', title: t('meaningBy', { translator: PICKTHALL }) }, text);
}

// ---- Home: the ayah where you stopped -------------------------------------------------------------

async function toggleSaved(key: string) {
  saved = saved.includes(key) ? saved.filter((k) => k !== key) : [key, ...saved];
  await chrome.storage.local.set({ saved });
}

function nextPill() {
  if (!s.place) return h('button', { class: 'pill', type: 'button', onclick: () => go('prayer') }, ic('clock', 14), t('prayer.screen.title'));
  const now = new Date();
  const next = nextPrayer(s.place, s, now);
  return h(
    'button',
    { class: 'pill', type: 'button', onclick: () => go('prayer') },
    ic('clock', 14),
    `${t(`prayer.name.${next.name}`)} ${clock(next.at)}`,
    h('span', { class: 'muted' }, countdown(next.at.getTime() - now.getTime())),
  );
}

function homeView() {
  const at = quranAt ?? { s: 1, a: 1, page: 1 };
  const key = `${at.s}:${at.a}`;
  const surah = surahs[at.s - 1];
  const ar = h('p', { class: 'ayah-ar', lang: 'ar', dir: 'rtl' });
  const meaning = h('div', { class: 'ayah-meaning-slot' });
  loadPage(at.page)
    .then(async (p) => {
      const v = p.verses.find((x) => x.s === at.s && x.a === at.a) ?? p.verses[0];
      ar.textContent = await verseText(v);
      meaning.replaceChildren(meaningLine(v.en, 'ayah-meaning') ?? '');
    })
    .catch(() => {});

  const thisPlaying = audio.status !== 'idle';
  const playing = audio.status === 'playing' || audio.status === 'loading';
  const isSaved = saved.includes(key);
  const share = circle('share', t('copyLink'), async () => {
    await navigator.clipboard.writeText(site(`/quran/${surah.slug}/${at.a}`)).catch(() => {});
    share.replaceChildren(ic('check', 18));
    share.title = t('linkCopied');
    share.setAttribute('aria-label', t('linkCopied'));
  });
  const rail = h(
    'nav',
    { class: 'rail', 'aria-label': surah.name },
    circle(playing ? 'pause' : 'play', thisPlaying ? (playing ? t('audio.pause') : t('audio.play')) : t('listenFromHere'), () =>
      thisPlaying ? sendAudio({ op: 'toggle' }) : sendAudio({ op: 'play', reciter, surah: at.s, verse: at.a }),
    true),
    circle('bookmark', isSaved ? t('reader.controls.removeBookmark') : t('reader.verse.save'), async () => {
      await toggleSaved(key);
      render();
    }, false, 40, isSaved),
    share,
  );

  return [
    header(h('span', { class: 'bar-logo' }, logoMark(22, t('logoLabel'))), null, h('span', { class: 'bar-actions' }, iconBtn('search', t('reader.home.search'), () => go('quran'), 19), iconBtn('menu', t('common.menu'), () => go('menu'), 21))),
    nextPill(),
    h(
      'section',
      { class: 'ayah' },
      h(
        'button',
        { class: 'ayah-text', type: 'button', onclick: () => openReader() },
        ar,
        meaning,
        h('span', { class: 'ayah-ref' }, `${nameOf(surah)} ${verseKey(at.s, at.a)} · ${t('reader.page', { n: num(at.page) })}`),
      ),
      rail,
    ),
    h('button', { class: 'pill-cta', type: 'button', onclick: () => openReader() }, ic('book', 16), quranAt ? t('reader.home.continue') : t('startReading')),
    h(
      'section',
      { class: 'browse' },
      h(
        'nav',
        { class: 'links' },
        h('button', { type: 'button', onclick: () => go('quran') }, t('reader.tab.surahs')),
        h('button', { type: 'button', onclick: () => go('listen') }, t('audio.listen.title')),
        h('button', { type: 'button', onclick: () => go('prayer') }, t('prayer.screen.title')),
      ),
      h('p', { class: 'caption' }, t('oftenRead')),
      h('div', { class: 'chips' }, ...[18, 36, 55, 56, 67].map((n) => chip([nameOf(surahs[n - 1])], () => openReader(String(n))))),
    ),
  ];
}

// ---- The menu --------------------------------------------------------------------------------------

function menuView() {
  const playing = audio.status !== 'idle' ? `${nameOf(surahs[audio.surah - 1])} · ${reciterOf(audio.reciter).name}` : reciterOf(reciter).name;
  const next = s.place ? nextPrayer(s.place, s, new Date()) : null;
  const items: [View, string, string][] = [
    ['home', t('common.drawer.home'), hijri({ day: 'numeric', month: 'long' })],
    ['quran', t('reader.home.title'), num(114)],
    ['prayer', t('prayer.screen.title'), next ? `${t(`prayer.name.${next.name}`)} ${clock(next.at)}` : ''],
    ['listen', t('audio.listen.title'), playing],
    ['settings', t('common.settings.title'), ''],
  ];
  const current = stack[stack.length - 1] ?? 'home';
  return [
    header(iconBtn('close', t('common.close'), back, 19), null, h('span', { class: 'bar-logo end' }, logoMark(22, t('logoLabel')))),
    h(
      'nav',
      { class: 'menu', 'aria-label': t('common.menu') },
      ...items.map(([v, label, meta]) =>
        h(
          'button',
          { class: `menu-item${v === current ? ' is-on' : ''}`, type: 'button', 'aria-current': v === current ? 'page' : undefined, onclick: () => go(v) },
          h('span', { class: 'menu-label' }, label),
          meta && h('span', { class: 'menu-meta' }, meta),
        ),
      ),
      // The website's page finds mosques near you (it asks for the location itself), so the extension
      // sends nothing and needs no new permission.
      h(
        'a',
        { class: 'menu-item', href: site('/nearby-mosques'), target: '_blank', rel: 'noopener' },
        h('span', { class: 'menu-label' }, t('common.drawer.mosques')),
        h('span', { class: 'menu-meta' }, ic('forward', 14)),
      ),
    ),
    h(
      'div',
      { class: 'toggles' },
      toggleRow(t('countdownIcon'), t('countdownIconSub'), s.badge, async (v) => (s = await saveSettings({ badge: v }))),
      toggleRow(t('prayerAlerts'), t('prayerAlertsSub'), s.notify, async (v) => (s = await saveSettings({ notify: v }))),
    ),
    h('div', { class: 'grow' }),
    h(
      'div',
      { class: 'chips wrap' },
      chip([ic('globe', 15), LANGUAGE_INFO[s.lang].name], () => go('settings')),
      h('a', { class: 'chip', href: site('/'), target: '_blank', rel: 'noopener' }, t('openSite'), ic('forward', 14)),
    ),
  ];
}

// ---- Quran: search, surahs, juz and what was saved ----------------------------------------------------

function surahRow(x: Surah, onclick: () => void, trailing?: Node | null, current = false, arabicName = !arabicUi()) {
  const place = t(x.place === 'Madinah' ? 'reader.medinan' : 'reader.meccan');
  const sub =
    s.lang === 'en'
      ? t('reader.home.surahSubtitle', { meaning: x.meaning, verses: num(x.verses), place })
      : t('reader.index.surahSubtitle', { place, verses: num(x.verses), page: num(x.page) });
  return h(
    'div',
    { class: `row${current ? ' is-current' : ''}` },
    h(
      'button',
      { class: 'row-main', type: 'button', onclick },
      h('span', { class: 'n' }, num(x.n)),
      h('span', { class: 'names' }, h('span', { class: 'name' }, nameOf(x)), h('span', { class: 'sub' }, sub)),
      arabicName && h('span', { class: 'arn', lang: 'ar' }, x.arabic),
    ),
    trailing ?? null,
  );
}

/** "2:255", "2 255" or "2.255": a verse to go to. */
function parseVerse(q: string): [number, number] | null {
  const m = q.trim().match(/^(\d{1,3})\s*[:.\s]\s*(\d{1,3})$/);
  if (!m) return null;
  const [sv, a] = [Number(m[1]), Number(m[2])];
  return sv >= 1 && sv <= 114 && a >= 1 && a <= surahs[sv - 1].verses ? [sv, a] : null;
}

function quranView() {
  const list = h('div', { class: 'list scroll' });
  const search = h('input', { type: 'search', class: 'search-input', value: query, placeholder: t('quranSearch'), 'aria-label': t('reader.home.search') });
  const fill = () => {
    const verse = parseVerse(query);
    if (verse) {
      const [sv, a] = verse;
      list.replaceChildren(surahRow(surahs[sv - 1], () => openReader(`${sv}:${a}`)), h('p', { class: 'hint' }, t('goToVerse', { key: verseKey(sv, a) })));
      return;
    }
    if (listTab === 'juz' && !query) {
      list.replaceChildren(
        ...mushaf.juz.map((j) =>
          h(
            'div',
            { class: 'row' },
            h(
              'button',
              { class: 'row-main', type: 'button', onclick: () => openReader(`${j.s}:${j.a}`) },
              h('span', { class: 'n' }, num(j.n)),
              h('span', { class: 'names' }, h('span', { class: 'name' }, t('reader.juz', { n: num(j.n) })), h('span', { class: 'sub' }, `${nameOf(surahs[j.s - 1])} ${verseKey(j.s, j.a)}`)),
              h('span', { class: 'pg' }, num(pageOf(j.s, j.a))),
            ),
          ),
        ),
      );
      return;
    }
    if (listTab === 'saved' && !query) {
      if (!saved.length) return list.replaceChildren(h('p', { class: 'hint' }, t('noBookmarks')));
      list.replaceChildren(
        ...saved.map((key) => {
          const [sv, a] = key.split(':').map(Number);
          const x = surahs[sv - 1];
          return h(
            'div',
            { class: 'row' },
            h(
              'button',
              { class: 'row-main', type: 'button', onclick: () => openReader(key) },
              h('span', { class: 'n' }, ic('bookmark', 16, { filled: true })),
              h('span', { class: 'names' }, h('span', { class: 'name' }, `${nameOf(x)} ${verseKey(sv, a)}`), h('span', { class: 'sub' }, t('reader.page', { n: num(pageOf(sv, a)) }))),
            ),
            iconBtn('close', t('reader.controls.removeBookmark'), async () => {
              await toggleSaved(key);
              fill();
            }, 16),
          );
        }),
      );
      return;
    }
    const q = searchable(query);
    const shown = q ? surahs.filter((x) => String(x.n) === q || searchable(x.name).includes(q) || searchable(x.arabic).includes(q) || searchable(x.meaning).includes(q)) : surahs;
    const current = quranAt?.s;
    list.replaceChildren(...(shown.length ? shown.map((x) => surahRow(x, () => openReader(String(x.n)), null, x.n === current)) : [h('p', { class: 'hint' }, t('nothingFound'))]));
  };
  search.addEventListener('input', () => {
    query = search.value;
    fill();
  });
  search.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    const verse = parseVerse(query);
    const first = list.querySelector<HTMLButtonElement>('.row-main');
    if (verse) openReader(`${verse[0]}:${verse[1]}`);
    else first?.click();
  });
  fill();
  const tabs: ['surahs' | 'juz' | 'saved', string][] = [
    ['surahs', t('reader.tab.surahs')],
    ['juz', t('reader.tab.juz')],
  ];
  if (saved.length || listTab === 'saved') tabs.push(['saved', t('reader.tab.bookmarks')]);
  queueMicrotask(() => search.focus({ preventScroll: true }));
  return [
    subHeader(t('reader.home.title')),
    h('label', { class: 'search' }, ic('search', 16), search),
    segmented(tabs, listTab, (v) => ((listTab = v), (query = ''), render())),
    list,
    playerPill(),
  ];
}

// ---- Prayer times, with the verse and hadith of the day -----------------------------------------------

const ARABIC_PRAYER = { fajr: 'الفجر', sunrise: 'الشروق', dhuhr: 'الظهر', asr: 'العصر', maghrib: 'المغرب', isha: 'العشاء' } as const;

/** "Where are you?": the browser's location, or a city from the list (searchable, our own list). */
/** `all`: the whole list of cities shows before anything is typed (when no place is set yet). */
function placePicker(all = false) {
  const error = h('p', { class: 'error', role: 'status' });
  const use = h('button', { class: 'pill-cta', type: 'button' }, ic('locate', 16), h('span', {}, t('prayer.location.useMine')));
  use.addEventListener('click', () => {
    use.disabled = true;
    use.lastChild!.textContent = t('prayer.location.finding');
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const round = (x: number) => Math.round(x * 10000) / 10000;
        const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
        s = await saveSettings({ place: { name: null, lat: round(pos.coords.latitude), lng: round(pos.coords.longitude), country: zoneCountry(), tz } });
        render();
      },
      () => {
        use.disabled = false;
        use.lastChild!.textContent = t('prayer.location.useMine');
        error.textContent = t('prayer.location.unavailable');
      },
      { timeout: 15000, maximumAge: 3600000 },
    );
  });
  const input = h('input', { type: 'search', class: 'search-input', value: citySearch, placeholder: t('prayer.location.search'), 'aria-label': t('prayer.location.chooseCity') });
  const cities = h('div', { class: 'choices', role: 'radiogroup', 'aria-label': t('prayer.location.chooseCity') });
  const fill = () => {
    const q = searchable(citySearch);
    if (!q && !all) return cities.replaceChildren();
    cities.replaceChildren(
      ...CITIES.filter((c) => !q || searchable(c.name).includes(q)).map((c) =>
        choice(c.name, s.place?.name === c.name, async () => {
          s = await saveSettings({ place: { name: c.name, lat: c.lat, lng: c.lng, country: c.country, tz: c.tz } });
          citySearch = '';
          render();
        }),
      ),
    );
  };
  input.addEventListener('input', () => {
    citySearch = input.value;
    fill();
  });
  fill();
  return h('div', { class: 'picker' }, use, error, h('p', { class: 'caption' }, t('prayer.location.chooseCity')), h('label', { class: 'search' }, ic('search', 16), input), cities);
}

type Daily = {
  translator: string;
  verses: { s: number; a: number; slug: string; name: string; arabicName: string; ar: string; meaning: string }[];
  hadith: { n: number; ar: string; meaning: string; english: boolean }[];
};
let daily: Promise<Daily> | null = null;
/** The verse and hadith of the day in the popup's language, read when they are first shown. */
const loadDaily = () => (daily ??= fetch(`daily/${s.lang}.json`).then((r) => r.json()));

/** The verse of the day, under the prayer times. */
function dailyPanel() {
  const slot = h('div', { class: 'daily-slot' });
  loadDaily().then((d) => {
    const v = d.verses[dayNumber() % d.verses.length];
    slot.replaceChildren(
      h(
        'button',
        { class: 'panel', type: 'button', onclick: () => openReader(`${v.s}:${v.a}`), title: t('readSurah') },
        h('p', { class: 'panel-ar clamp2', lang: 'ar', dir: 'rtl' }, v.ar),
        s.lang !== 'ar' && h('p', { class: 'panel-meaning clamp2', title: t('meaningBy', { translator: d.translator }) }, v.meaning),
        h('p', { class: 'panel-ref' }, `${arabicUi() ? v.arabicName : v.name} ${verseKey(v.s, v.a)}`),
      ),
    );
  });
  return slot;
}

const dailySwitch = (on: 'verse' | 'hadith') =>
  segmented(
    [
      ['verse', t('prayer.alerts.daily.dailyVerse')],
      ['hadith', t('hadithOfDay')],
    ],
    on,
    (v) => v !== on && (v === 'hadith' ? go('hadith') : back()),
  );

/** The hadith of the day (an-Nawawi's Forty), on its own screen as in the app. */
function hadithView() {
  const body = h('div', { class: 'hadith' });
  loadDaily().then((d) => {
    const hd = d.hadith[dayNumber() % d.hadith.length];
    body.replaceChildren(
      h('p', { class: 'caption' }, t('nawawi', { n: num(hd.n) })),
      h('p', { class: 'hadith-ar clamp4', lang: 'ar', dir: 'rtl' }, hd.ar),
      hd.meaning && h('p', { class: 'hadith-meaning clamp4', lang: hd.english ? 'en' : undefined, dir: hd.english ? 'ltr' : undefined }, hd.meaning),
      h('div', { class: 'grow' }),
      h('a', { class: 'chip big', href: site(`/hadith/nawawi-40/${hd.n}`), target: '_blank', rel: 'noopener' }, t('readInFull'), ic('forward', 14)),
    );
  });
  return [subHeader(t('hadithOfDay')), dailySwitch('hadith'), body];
}

function prayerView() {
  const pin = iconBtn('pin', t('changePlace'), () => go('settings'), 19);
  if (!s.place) return [subHeader(t('prayer.screen.title')), h('h2', { class: 'lead' }, t('prayer.location.where')), h('p', { class: 'note' }, t('privacy')), h('div', { class: 'scroll' }, placePicker(true))];
  const now = new Date();
  const times = timesToday(s.place, s, now);
  const next = nextPrayer(s.place, s, now);
  const nextIndex = next.tomorrow ? -1 : PRAYERS.indexOf(next.name);
  return [
    subHeader(t('prayer.screen.title'), pin),
    h('p', { class: 'caption top' }, `${t('prayer.screen.next')} · ${s.place.name ?? t('yourLocation')}`),
    h('h2', { class: 'lead', 'aria-live': 'polite' }, `${t(`prayer.name.${next.name}`)} ${countdown(next.at.getTime() - now.getTime())}`),
    h('p', { class: 'caption' }, hijri({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })),
    h(
      'ul',
      { class: 'times' },
      ...PRAYERS.map((p, i) => {
        const past = nextIndex === -1 || i < nextIndex;
        const isNext = i === nextIndex;
        return h(
          'li',
          { class: `${past ? 'is-past' : ''}${isNext ? ' is-next' : ''}` },
          h('span', { class: 'pname' }, t(`prayer.name.${p}`), s.lang !== 'ar' && h('span', { class: 'par', lang: 'ar' }, ARABIC_PRAYER[p]), isNext && h('span', { class: 'badge' }, t('nextBadge'))),
          h('time', {}, clock(times[p])),
          ic(p === 'sunrise' || !s.notify ? 'belloff' : 'bell', 17),
        );
      }),
    ),
    dailySwitch('verse'),
    dailyPanel(),
  ];
}

// ---- Listen ------------------------------------------------------------------------------------------

function listenView() {
  const reciterRow = h(
    'div',
    { class: 'reciter-row' },
    h('span', { class: 'toggle-text' }, h('span', { class: 'caption' }, t('audio.reciter.title')), h('span', { class: 'toggle-title' }, reciterOf(reciter).name)),
    chip([choosingReciter ? t('common.close') : t('reader.change')], () => ((choosingReciter = !choosingReciter), render()), choosingReciter),
  );
  if (choosingReciter) {
    return [
      subHeader(t('audio.listen.title')),
      reciterRow,
      h(
        'div',
        { class: 'choices scroll', role: 'radiogroup', 'aria-label': t('audio.listen.defaultReciter') },
        ...RECITERS.map((r) =>
          choice(r.name, r.id === reciter, async () => {
            reciter = r.id;
            choosingReciter = false;
            await chrome.storage.local.set({ reciter });
            render();
          }, t(`common.reciterStyle.${r.style}`)),
        ),
      ),
      playerPill(),
    ];
  }
  const isOn = (n: number) => audio.status !== 'idle' && audio.surah === n;
  const list = h(
    'div',
    { class: 'list scroll' },
    ...surahs.map((x) => {
      const on = isOn(x.n);
      const playing = on && (audio.status === 'playing' || audio.status === 'loading');
      const press = () => (on ? sendAudio({ op: 'toggle' }) : sendAudio({ op: 'play', reciter, surah: x.n }));
      const btn = circle(playing ? 'pause' : 'play', playing ? t('audio.pause') : t('audio.play'), press, false, 34);
      return surahRow(x, press, btn, on, false);
    }),
  );
  queueMicrotask(() => list.querySelector<HTMLElement>('.is-current')?.scrollIntoView({ block: 'center' }));
  return [subHeader(t('audio.listen.title')), reciterRow, list, playerPill() ?? h('p', { class: 'note' }, t('audioPrivacy'))];
}

/** What is playing: the surah and verse, how far through the surah, pause or play, and stop. */
function playerPill() {
  if (audio.status === 'idle') return null;
  const surah = surahs[audio.surah - 1];
  const playing = audio.status === 'playing' || audio.status === 'loading';
  const line = audio.status === 'loading' ? t('audio.listen.loading') : audio.status === 'offline' ? t('audioOffline') : null;
  return h(
    'div',
    { class: `player${audio.status === 'offline' ? ' is-offline' : ''}`, role: 'region', 'aria-label': t('audio.listen.nowPlaying') },
    h(
      'button',
      { class: 'player-text', type: 'button', onclick: () => openReader(`${audio.surah}:${audio.verse}`) },
      h('span', { class: 'player-title' }, `${nameOf(surah)} · ${verseKey(audio.surah, audio.verse)}`),
      line
        ? h('span', { class: 'player-line' }, line)
        : h('span', { class: 'progress', 'aria-hidden': 'true' }, h('span', { style: `width:${Math.max(2, Math.round((audio.verse / surah.verses) * 100))}%` })),
    ),
    h('span', { class: 'player-count' }, `${num(audio.verse)}/${num(surah.verses)}`),
    iconBtn('close', t('audio.player.stopClose'), () => sendAudio({ op: 'stop' }), 17),
    circle(playing ? 'pause' : 'play', playing ? t('audio.pause') : t('audio.play'), () => sendAudio({ op: 'toggle' }), true),
  );
}

// ---- Settings ------------------------------------------------------------------------------------------

function settingsView() {
  return [
    subHeader(t('common.settings.title')),
    h(
      'div',
      { class: 'scroll settings' },
      h('p', { class: 'caption' }, t('common.settings.language')),
      h(
        'div',
        { class: 'chips wrap', role: 'radiogroup', 'aria-label': t('common.settings.language') },
        ...LANGS.map((l: Lang) =>
          h(
            'button',
            {
              class: `chip${l === s.lang ? ' is-on' : ''}`,
              type: 'button',
              role: 'radio',
              'aria-checked': String(l === s.lang),
              lang: LANGUAGE_INFO[l].tag,
              onclick: async () => {
                s = await saveSettings({ lang: l, langChosen: true });
                daily = null;
                render();
              },
            },
            LANGUAGE_INFO[l].name,
          ),
        ),
      ),
      h('p', { class: 'caption section' }, t('prayer.location.title')),
      s.place && h('p', { class: 'current-place' }, ic('pin', 16), s.place.name ?? t('yourLocation')),
      placePicker(),
      h('p', { class: 'caption section' }, t('prayer.settings.method')),
      h(
        'div',
        { class: 'choices', role: 'radiogroup', 'aria-label': t('prayer.settings.method') },
        choice(t('prayer.method.auto'), s.method === 'auto', async () => ((s = await saveSettings({ method: 'auto' })), render())),
        ...Object.entries(METHOD_NAMES).map(([k, name]) => choice(name, s.method === k, async () => ((s = await saveSettings({ method: k as Method })), render()))),
      ),
      h(
        'div',
        { class: 'toggles' },
        toggleRow(t('prayer.screen.asr.hanafi'), '', s.hanafi, async (v) => (s = await saveSettings({ hanafi: v }))),
        toggleRow(t('countdownIcon'), t('countdownIconSub'), s.badge, async (v) => (s = await saveSettings({ badge: v }))),
        toggleRow(t('prayerAlerts'), t('prayerAlertsSub'), s.notify, async (v) => (s = await saveSettings({ notify: v }))),
      ),
      h('p', { class: 'note' }, t('privacy')),
      h('p', { class: 'note' }, t('audioPrivacy')),
    ),
  ];
}

// ---- Putting it together -------------------------------------------------------------------------------

async function render() {
  document.documentElement.lang = LANGUAGE_INFO[s.lang].tag;
  document.documentElement.dir = LANGUAGE_INFO[s.lang].rtl ? 'rtl' : 'ltr';
  stopReader?.();
  stopReader = null;
  document.body.classList.toggle('reading', view === 'reader');
  // Closed while reading, the popup opens to the Quran again, at the same page.
  chrome.storage.local.set({ reading: view === 'reader' });
  if (view === 'reader' && readerStart) {
    stopReader = await showReader(app, s, readerStart, async () => {
      quranAt = await readQuranAt();
      back();
    });
    return;
  }
  app.className = `screen is-${view}`;
  const body =
    view === 'menu' ? menuView() : view === 'quran' ? quranView() : view === 'prayer' ? prayerView() : view === 'hadith' ? hadithView() : view === 'listen' ? listenView() : view === 'settings' ? settingsView() : homeView();
  app.replaceChildren(...body.filter((x): x is HTMLElement => Boolean(x)));
}

// Everything the first screen needs, read at once so the popup opens without waiting on one read after another.
const [loaded, local] = await Promise.all([
  Promise.all([getSettings(), readQuranAt(), audioState(), preferredReciter()]),
  chrome.storage.local.get(['saved', 'reading']),
]);
[s, quranAt, audio, reciter] = loaded;
saved = (local.saved as string[] | undefined) ?? [];
if (local.reading && quranAt) openReader();
else render();

// The recitation's state: the home rail, the Listen list and the player follow it (the reader follows it itself).
onAudio((next) => {
  const changed = next.status !== audio.status || next.surah !== audio.surah || next.reciter !== audio.reciter;
  audio = next;
  if (view === 'reader' || view === 'settings') return;
  if (changed) {
    const scroll = app.querySelector('.scroll')?.scrollTop ?? 0;
    render();
    app.querySelector('.scroll')?.scrollTo(0, scroll);
  } else {
    const player = app.querySelector('.player');
    const fresh = playerPill();
    if (player && fresh) player.replaceWith(fresh);
  }
});
// The countdown moves on while the popup stays open.
setInterval(() => {
  if ((view === 'home' || view === 'prayer') && !document.activeElement?.matches('input')) render();
}, 30000);
