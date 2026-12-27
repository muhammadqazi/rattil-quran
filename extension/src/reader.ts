// The Quran reader, shown inside the popup and laid out like the app's mushaf: one printed page at a
// time, with the printed mushaf's surah headers, the running head above and the page number below. The
// text is Tanzil's, verbatim, from the extension's own files; nothing about the reader is sent anywhere.
import mushaf from './data/mushaf.json';
import surahs from './data/surahs.json';
import tanzil from './data/tanzil.json';
import { audioState, onAudio, preferredReciter, sendAudio, type AudioState } from './audio';
import { h, searchable } from './dom';
import { ic, type IconName } from './icons';
import { TAFSIRS, isMark, loadPageWords, loadTafsir, type TafsirId } from './study';
import { LANGUAGE_INFO, translate, type Key } from './i18n';
import type { QuranAt } from './open-quran';
import type { Settings } from './settings';

type Verse = { s: number; a: number; ar: string; en?: string; sajdah?: boolean };
type Page = { juz: number; verses: Verse[] };
type Surah = (typeof surahs)[number];

const SITE = 'https://ratilquran.com';
const LAST_PAGE = 604;
/** Text size steps, as a share of the default size. */
const SCALES = [0.8, 0.9, 1, 1.12, 1.25, 1.4];
const DEFAULT_SCALE = 2;

const store = {
  get: async <T>(key: string): Promise<T | undefined> => (await chrome.storage.local.get(key))[key] as T | undefined,
  set: (key: string, value: unknown) => chrome.storage.local.set({ [key]: value }),
};

const SVG = 'http://www.w3.org/2000/svg';

const cache = new Map<string, Promise<unknown>>();
/** One of the extension's own files, read once while the popup is open. */
function file<T>(path: string): Promise<T> {
  if (!cache.has(path)) cache.set(path, fetch(path).then((r) => r.json()));
  return cache.get(path) as Promise<T>;
}
const loadPage = (n: number) => file<Page>(`pages/${n}.json`);
const loadHeader = (n: number) => file<{ name: string }>(`headers/${n}.json`);
const pageOf = (surah: number, verse: number) => mushaf.versePages[surah - 1]?.[verse - 1] ?? surahs[surah - 1].page;

/** Where the reader opens: a page, the verse that is the reading position, and whether to light it. */
export type ReaderStart = { page: number; verse: string | null; lit?: boolean };

/** The page of a surah ("18": where it begins) or a verse ("18:10": lit). */
export function placeOf(at: string): ReaderStart {
  const [n, a] = at.split(':').map(Number);
  const surah = Math.min(114, Math.max(1, n || 1));
  const verse = a ? Math.min(a, surahs[surah - 1].verses) : 1;
  return { page: pageOf(surah, verse), verse: `${surah}:${verse}`, lit: Boolean(a) };
}

/**
 * Shows the reader in `root` at `page` (with `verse` lit, if given). `onBack` returns to the popup's home.
 * Returns a function that removes the reader's key and wheel handlers.
 */
export async function showReader(root: HTMLElement, s: Settings, start: ReaderStart, onBack: () => void) {
  const t = (key: Key, vars?: Record<string, string | number>) => translate(s.lang, key, vars);
  const num = (n: number) => n.toLocaleString(LANGUAGE_INFO[s.lang].tag);
  const arabicDigits = (n: number) => String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]);
  const arabicUi = s.lang === 'ar' || s.lang === 'ur';
  const nameOf = (x: Surah) => (arabicUi ? x.arabic : x.name);

  // Everything the first page needs, asked for at once rather than one after another.
  const kept = chrome.storage.local.get(['readerTipSeen', 'quranScale', 'tafsir']);
  const opening = loadPage(1);
  loadPage(start.page);
  const audioNow = audioState();
  const fontsIn = document.fonts.load('24px "Amiri Quran"').catch(() => {});

  let pageNo = start.page;
  let currentJuz = 1;
  // Once: how to reach a word's meaning and a verse's tafsir.
  // Shown once only: it counts as seen as soon as it appears, and goes at the first click, key or page
  // turn, or after a few seconds.
  const tipSeen = Boolean((await kept).readerTipSeen);
  const tip = h('p', { class: 'tip', role: 'status', hidden: tipSeen }, t('readerTip'));
  const hideTip = () => {
    if (tip.hidden || tip.classList.contains('is-going')) return;
    tip.classList.add('is-going');
    setTimeout(() => (tip.hidden = true), 250);
  };
  if (!tipSeen) {
    store.set('readerTipSeen', true);
    setTimeout(hideTip, 8000);
    root.addEventListener('pointerdown', hideTip, { once: true });
    document.addEventListener('keydown', hideTip, { once: true });
  }
  /** The reading position on this page (a surah begun mid-page), and whether it is lit (a verse asked for). */
  let marked = start.verse;
  let lit = start.lit ?? false;
  let scale = ((await kept).quranScale as number | undefined) ?? DEFAULT_SCALE;

  // Tanzil's text carries the Bismillah at the start of verse 1 of every surah but Al-Fatihah (where it
  // is verse 1) and At-Tawbah (which has none). Like the printed mushaf, it is shown as the surah's
  // opening line and the rest as verse 1, the words unchanged (as on the website, web/lib/quran.ts
  // openingOf). In 95 and 97 its first word carries a shadda, so the words after it are matched.
  const bismillahTail = (await opening).verses[0].ar.split(' ').slice(1).join(' ');
  const openingOf = (v: Verse): { bismillah: string | null; text: string } => {
    if (v.s === 1 || v.s === 9 || v.a !== 1) return { bismillah: null, text: v.ar };
    const words = v.ar.split(' ');
    if (words.slice(1, 4).join(' ') !== bismillahTail) return { bismillah: null, text: v.ar };
    return { bismillah: words.slice(0, 4).join(' '), text: words.slice(4).join(' ') };
  };

  // ---- The page ---------------------------------------------------------------------------------

  const sheet = h('article', { class: 'sheet', lang: 'ar', dir: 'rtl' });
  const scroller = h('div', { class: 'rv-scroll' }, sheet);
  /** The top bar's title: the surah, then the page and juz. */
  const pageLabel = h('h1', { class: 'rv-title', 'aria-live': 'polite' });
  const iconBtn = (name: IconName, label: string, onclick: () => void, size = 20) =>
    h('button', { class: 'icon-btn', type: 'button', 'aria-label': label, title: label, onclick }, ic(name, size));

  async function surahHeader(n: number) {
    const surah = surahs[n - 1];
    const svg = document.createElementNS(SVG, 'svg');
    const { viewBox, frame: framePath } = await file<{ viewBox: string; frame: string }>('headers/frame.json');
    svg.setAttribute('viewBox', viewBox);
    svg.setAttribute('aria-hidden', 'true');
    const frame = document.createElementNS(SVG, 'path');
    frame.setAttribute('d', framePath);
    frame.setAttribute('class', 'frame-line');
    const name = document.createElementNS(SVG, 'path');
    name.setAttribute('d', (await loadHeader(n)).name);
    name.setAttribute('class', 'frame-name');
    svg.append(frame, name);
    const place = surah.place === 'Madinah' ? 'reader.medinan' : 'reader.meccan';
    return h(
      'div',
      { class: 'surah-head', role: 'heading', 'aria-level': '2', 'aria-label': t('reader.surahHeaderLabel', { name: surah.name, place: t(place), verses: num(surah.verses) }) },
      svg,
      h('span', { class: 'side place', 'aria-hidden': 'true' }, surah.place === 'Madinah' ? 'مدنية' : 'مكية'),
      h('span', { class: 'side count', 'aria-hidden': 'true' }, `آياتها ${arabicDigits(surah.verses)}`),
    );
  }

  async function renderPage() {
    const page = await loadPage(pageNo);
    const first = page.verses[0];
    const blocks: HTMLElement[] = [];
    let para: HTMLParagraphElement | null = null;
    for (const v of page.verses) {
      if (v.a === 1) {
        blocks.push(await surahHeader(v.s));
        const { bismillah } = openingOf(v);
        if (bismillah) blocks.push(h('p', { class: 'bismillah' }, bismillah));
        para = null;
      }
      if (!para) {
        para = h('p', { class: 'text' });
        blocks.push(para);
      }
      const key = `${v.s}:${v.a}`;
      para.append(
        h('span', { class: `verse${lit && marked === key ? ' is-marked' : ''}`, 'data-key': key }, ...words(openingOf(v).text), ' ', h('span', { class: 'end' }, `۝${arabicDigits(v.a)}`)),
        ' ',
      );
    }
    // The first two pages are set as a short centred panel in the mushaf.
    sheet.className = `sheet${pageNo <= 2 ? ' opening' : ''}`;
    sheet.replaceChildren(...blocks);

    const surah = surahs[first.s - 1];
    currentJuz = page.juz;
    pageLabel.replaceChildren(nameOf(surah), h('span', { class: 'rv-detail' }, ` · ${t('reader.page', { n: num(pageNo) })} · ${t('reader.juz', { n: num(page.juz) })}`));
    fit();
    markPlaying();
    prevBtn.disabled = pageNo <= 1;
    nextBtn.disabled = pageNo >= LAST_PAGE;
    const at = marked ? sheet.querySelector<HTMLElement>(`[data-key="${marked}"]`) : null;
    // A surah begun mid-page opens at its header; a verse asked for, just under the top.
    const surahStart = marked?.endsWith(':1') ? at?.closest('.text')?.previousElementSibling : null;
    const target = (surahStart?.classList.contains('bismillah') ? surahStart.previousElementSibling : surahStart) ?? at;
    scroller.scrollTop = target instanceof HTMLElement ? Math.max(0, target.offsetTop - 40) : 0;

    const [ms, ma] = marked ? marked.split(':').map(Number) : [first.s, first.a];
    store.set('quranAt', { s: ms, a: ma, page: pageNo } satisfies QuranAt);
    logReading(pageNo);
    // The pages either side load while this one is read.
    if (pageNo < LAST_PAGE) loadPage(pageNo + 1);
    if (pageNo > 1) loadPage(pageNo - 1);
  }

  /** The largest text at which the whole page shows without scrolling (at the reader's own size, 1). */
  function fit() {
    root.style.setProperty('--scale', '1');
    let lo = 14;
    let hi = 40;
    for (let i = 0; i < 7; i++) {
      const mid = (lo + hi) / 2;
      root.style.setProperty('--fit', `${mid}px`);
      if (scroller.scrollHeight <= scroller.clientHeight) lo = mid;
      else hi = mid;
    }
    root.style.setProperty('--fit', `${lo}px`);
    root.style.setProperty('--scale', String(SCALES[scale]));
  }

  // ---- Recitation: the play button, the verse being recited lit, and the page following it -------------

  let audio: AudioState = await audioNow;
  const playBtn = h('button', { class: 'circle primary', type: 'button', style: '--size:36px', onclick: () => play() });
  function syncPlay() {
    const on = audio.status === 'playing' || audio.status === 'loading';
    playBtn.replaceChildren(ic(on ? 'pause' : 'play', 14));
    playBtn.setAttribute('aria-label', on ? t('audio.pause') : t('audio.play'));
    playBtn.title = audio.status === 'offline' ? t('audioOffline') : on ? t('audio.pause') : t('audio.play');
    playBtn.classList.toggle('is-on', audio.status !== 'idle');
    offline.hidden = audio.status !== 'offline';
  }
  const offline = h('p', { class: 'offline', role: 'status' });
  async function play() {
    if (audio.status !== 'idle') return sendAudio({ op: 'toggle' });
    const [ps, pa] = (marked ?? sheet.querySelector<HTMLElement>('.verse')?.dataset.key ?? '1:1').split(':').map(Number);
    sendAudio({ op: 'play', reciter: await preferredReciter(), surah: ps, verse: pa });
  }
  function markPlaying() {
    sheet.querySelector('.is-playing')?.classList.remove('is-playing');
    if (audio.status === 'idle') return;
    const v = sheet.querySelector<HTMLElement>(`[data-key="${audio.surah}:${audio.verse}"]`);
    v?.classList.add('is-playing');
    if (v && (v.offsetTop < scroller.scrollTop || v.offsetTop > scroller.scrollTop + scroller.clientHeight - 120)) scroller.scrollTop = Math.max(0, v.offsetTop - 60);
  }
  const stopAudio = onAudio((next) => {
    audio = next;
    syncPlay();
    if (audio.status === 'idle') return markPlaying();
    // Follow the recitation onto the next page.
    const page = pageOf(audio.surah, audio.verse);
    if ((audio.status === 'playing' || audio.status === 'loading') && page !== pageNo) go(page, `${audio.surah}:${audio.verse}`);
    else markPlaying();
  });

  /** Pages read each day, kept like the app's reading log ({ day: [pages] }), counted after a few seconds on a page. */
  let logTimer = 0;
  function logReading(n: number) {
    clearTimeout(logTimer);
    logTimer = window.setTimeout(async () => {
      const d = new Date();
      const day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const log = (await store.get<Record<string, number[]>>('readingLog')) ?? {};
      if (log[day]?.includes(n)) return;
      log[day] = [...(log[day] ?? []), n];
      store.set('readingLog', log);
    }, 4000);
  }

  /** A verse's text as words to click (numbered as Quran.com numbers them) and the marks between them. */
  function words(text: string): (Node | string)[] {
    let n = 0;
    return text.split(' ').flatMap((token, i) => [i ? ' ' : '', isMark(token) ? token : h('span', { class: 'w', 'data-w': String(++n) }, token)]);
  }

  // ---- A word's meaning, on a click -------------------------------------------------------------------

  const card = h('div', { class: 'word-card', role: 'dialog', hidden: true });
  function closeCard() {
    card.hidden = true;
    sheet.querySelector('.w.is-on')?.classList.remove('is-on');
  }
  async function showWord(w: HTMLElement) {
    const key = `${w.closest<HTMLElement>('.verse')!.dataset.key}#${w.dataset.w}`;
    closeCard();
    w.classList.add('is-on');
    const place = () => {
      const box = w.getBoundingClientRect();
      const host = root.getBoundingClientRect();
      const width = card.offsetWidth;
      card.style.left = `${Math.min(host.width - width - 12, Math.max(12, box.left - host.left + box.width / 2 - width / 2))}px`;
      const above = box.top - host.top - card.offsetHeight - 8;
      card.style.top = `${above > 8 ? above : box.bottom - host.top + 8}px`;
    };
    card.replaceChildren(h('p', { class: 'word-ar', lang: 'ar' }, w.textContent ?? ''), h('p', { class: 'word-meaning muted' }, '…'));
    card.hidden = false;
    place();
    try {
      const meaning = (await loadPageWords(pageNo, s.lang))[key];
      if (card.hidden || !w.classList.contains('is-on')) return;
      card.replaceChildren(
        h('p', { class: 'word-ar', lang: 'ar' }, w.textContent ?? ''),
        ...(meaning?.translit ? [h('p', { class: 'word-translit' }, meaning.translit)] : []),
        h('p', { class: 'word-meaning' }, meaning?.meaning || t('reader.word.none')),
      );
    } catch {
      card.replaceChildren(h('p', { class: 'word-ar', lang: 'ar' }, w.textContent ?? ''), h('p', { class: 'word-meaning muted' }, t('reader.word.offline')));
    }
    place();
  }

  // ---- A verse's tafsir, on a press and hold (or a right click) ---------------------------------------

  const tafsirSheet = h('aside', { class: 'tafsir', 'aria-label': t('audio.tafsir.title') });
  let tafsirId: TafsirId = ((await kept).tafsir as TafsirId | undefined) ?? (s.lang === 'ar' ? 16 : 169);
  let tafsirKey: string | null = null;
  const closeTafsir = () => {
    if (!root.classList.contains('tafsir-open')) return;
    root.classList.remove('tafsir-open');
    tafsirKey = null;
    sheet.querySelector('.is-studied')?.classList.remove('is-studied');
    fit();
  };
  async function showTafsir(key: string, choosing = false) {
    closeCard();
    tafsirKey = key;
    const [vs, va] = key.split(':').map(Number);
    const surah = surahs[vs - 1];
    const verseEl = sheet.querySelector<HTMLElement>(`[data-key="${key}"]`);
    sheet.querySelector('.is-studied')?.classList.remove('is-studied');
    verseEl?.classList.add('is-studied');
    const verse = (await loadPage(pageOf(vs, va))).verses.find((v) => v.s === vs && v.a === va);
    const verseText = verse ? openingOf(verse).text : (verseEl?.textContent ?? '');
    const body = h('div', { class: 'tafsir-body' }, h('p', { class: 'muted' }, '…'));
    const book = TAFSIRS.find((b) => b.id === tafsirId)!;
    const books = h(
      'div',
      { class: 'books', role: 'radiogroup', 'aria-label': t('tafsirBooks'), hidden: !choosing },
      ...TAFSIRS.map((b) =>
        h(
          'button',
          {
            class: `book${b.id === tafsirId ? ' is-on' : ''}`,
            type: 'button',
            role: 'radio',
            'aria-checked': String(b.id === tafsirId),
            lang: b.arabic ? 'ar' : 'en',
            onclick: () => {
              tafsirId = b.id;
              store.set('tafsir', tafsirId);
              showTafsir(key);
            },
          },
          h('span', {}, b.name),
          b.id === tafsirId ? ic('check', 16) : null,
        ),
      ),
    );
    const bookChip = h(
      'button',
      { class: 'chip small', type: 'button', 'aria-expanded': String(choosing), onclick: () => showTafsir(key, Boolean(books.hidden)) },
      h('span', { lang: book.arabic ? 'ar' : 'en' }, book.name),
      ic('forward', 12),
    );
    const playHere = h('button', { class: 'chip small', type: 'button', onclick: async () => sendAudio({ op: 'play', reciter: await preferredReciter(), surah: vs, verse: va }) }, ic('play', 11), t('reader.verse.play'));
    const copy = h('button', { class: 'chip small', type: 'button' }, ic('copy', 13), t('reader.verse.copy'));
    copy.addEventListener('click', async () => {
      await navigator.clipboard.writeText(`${verseText}\n— ${surah.name} ${vs}:${va}`).catch(() => {});
      copy.replaceChildren(ic('check', 13), t('reader.verse.copied'));
    });
    tafsirSheet.replaceChildren(
      h('header', { class: 'tafsir-head' }, h('p', { class: 'muted' }, `${nameOf(surah)} · ${t('verseKey', { key: `${num(vs)}:${num(va)}` })}`), iconBtn('close', t('reader.verse.close'), closeTafsir, 17)),
      h(
        'div',
        { class: 'tafsir-scroll' },
        h('p', { class: 'tafsir-verse', lang: 'ar', dir: 'rtl' }, verseText),
        verse?.en && s.lang !== 'ar' ? h('p', { class: 'tafsir-meaning', lang: 'en', dir: 'ltr', title: t('meaningBy', { translator: 'Marmaduke Pickthall' }) }, verse.en) : null,
        h('div', { class: 'actions' }, playHere, copy),
        h('div', { class: 'tafsir-title' }, h('h2', {}, t('audio.tafsir.title')), bookChip),
        books,
        body,
      ),
    );
    const wasOpen = root.classList.contains('tafsir-open');
    root.classList.add('tafsir-open');
    if (!wasOpen) fit();
    if (choosing) return;
    try {
      const tafsir = await loadTafsir(tafsirId, key);
      if (tafsirKey !== key) return;
      if (tafsir.together) body.replaceChildren(h('p', {}, t('common.tafsir.explainedTogether', { verses: tafsir.together.join(', ') })));
      else
        body.replaceChildren(
          ...tafsir.blocks.map((b) => h(b.type === 'heading' ? 'h3' : 'p', { class: b.arabic ? 'ar-block' : undefined, lang: b.arabic ? 'ar' : undefined, dir: b.arabic ? 'rtl' : undefined }, b.text)),
        );
    } catch {
      body.replaceChildren(h('p', { class: 'muted' }, t('audio.tafsir.offline')));
    }
  }

  // Clicks, holds and right clicks on the text.
  let hold = 0;
  let held = false;
  let pressAt: { x: number; y: number } | null = null;
  sheet.addEventListener('pointerdown', (e) => {
    const verse = (e.target as HTMLElement).closest<HTMLElement>('.verse');
    held = false;
    if (!verse || e.button !== 0) return;
    pressAt = { x: e.clientX, y: e.clientY };
    verse.classList.add('is-pressing');
    hold = window.setTimeout(() => {
      held = true;
      verse.classList.remove('is-pressing');
      showTafsir(verse.dataset.key!);
    }, 500);
  });
  const cancelHold = () => {
    clearTimeout(hold);
    sheet.querySelector('.is-pressing')?.classList.remove('is-pressing');
  };
  sheet.addEventListener('pointerup', cancelHold);
  sheet.addEventListener('pointerleave', cancelHold);
  sheet.addEventListener('pointermove', (e) => pressAt && Math.hypot(e.clientX - pressAt.x, e.clientY - pressAt.y) > 8 && cancelHold());
  sheet.addEventListener('click', (e) => {
    if (held) return void (held = false);
    const w = (e.target as HTMLElement).closest<HTMLElement>('.w');
    if (w) showWord(w);
    else closeCard();
  });
  sheet.addEventListener('contextmenu', (e) => {
    const verse = (e.target as HTMLElement).closest<HTMLElement>('.verse');
    if (!verse) return;
    e.preventDefault();
    showTafsir(verse.dataset.key!);
  });

  function go(n: number, verse: string | null = null, light = false) {
    pageNo = Math.min(LAST_PAGE, Math.max(1, n));
    marked = verse;
    lit = light;
    hideTip();
    closeCard();
    closeTafsir();
    closeList();
    renderPage();
  }

  // ---- Turning pages: the edges, the keys and the wheel. An Arabic book opens from the right, so the
  // next page is to the left. ---------------------------------------------------------------------------

  const nextBtn = h('button', { class: 'circle turn', type: 'button', style: '--size:36px', 'aria-label': t('nextPage'), title: t('nextPage'), onclick: () => go(pageNo + 1) }, ic('back', 16, { fixed: true }));
  const prevBtn = h('button', { class: 'circle turn', type: 'button', style: '--size:36px', 'aria-label': t('prevPage'), title: t('prevPage'), onclick: () => go(pageNo - 1) }, ic('forward', 16, { fixed: true }));

  function onKey(e: KeyboardEvent) {
    if (e.key === 'Escape' && !sizes.hidden) {
      e.preventDefault();
      return (sizes.hidden = true);
    }
    if (e.key === 'Escape' && (root.classList.contains('tafsir-open') || !card.hidden)) {
      e.preventDefault();
      if (!card.hidden) return closeCard();
      return closeTafsir();
    }
    if (e.key === 'Escape' && root.classList.contains('list-open')) {
      e.preventDefault();
      return closeList();
    }
    if ((e.target as HTMLElement).matches('input') || root.classList.contains('list-open')) return;
    if (e.key === 'ArrowLeft' || e.key === 'PageDown') go(pageNo + 1);
    else if (e.key === 'ArrowRight' || e.key === 'PageUp') go(pageNo - 1);
    else return;
    e.preventDefault();
  }

  // At the end of a page that scrolls (or on one that doesn't), a firm turn of the wheel turns the page.
  let wheelPull = 0;
  let wheelRest = 0;
  function onWheel(e: WheelEvent) {
    if (root.classList.contains('list-open')) return;
    const atEnd = scroller.clientHeight + scroller.scrollTop >= scroller.scrollHeight - 2;
    const atStart = scroller.scrollTop <= 0;
    if ((e.deltaY > 0 && !atEnd) || (e.deltaY < 0 && !atStart)) {
      wheelPull = 0;
      return;
    }
    if (Date.now() < wheelRest) return;
    wheelPull += e.deltaY;
    if (Math.abs(wheelPull) > 160) {
      go(pageNo + Math.sign(wheelPull));
      wheelPull = 0;
      wheelRest = Date.now() + 600;
    }
  }

  // ---- Surah and juz lists -----------------------------------------------------------------------------

  const filter = h('input', { type: 'search', class: 'filter', placeholder: t('findSurah'), 'aria-label': t('findSurah') });
  const list = h('nav', { class: 'list' });
  let tab: 'surahs' | 'juz' = 'surahs';
  const closeList = () => root.classList.remove('list-open');

  function renderList() {
    const current = Number(sheet.querySelector<HTMLElement>('.verse')?.dataset.key?.split(':')[0] ?? 1);
    if (tab === 'juz') {
      list.replaceChildren(
        ...mushaf.juz.map((j) => {
          const page = pageOf(j.s, j.a);
          const following = mushaf.juz[j.n];
          const here = pageNo >= page && pageNo < (following ? pageOf(following.s, following.a) : LAST_PAGE + 1);
          return h(
            'button',
            { type: 'button', class: `item${here ? ' is-current' : ''}`, 'aria-current': here ? 'page' : undefined, onclick: () => go(page, `${j.s}:${j.a}`) },
            h('span', { class: 'n' }, h('span', {}, num(j.n))),
            h('span', { class: 'names' }, h('span', { class: 'name' }, t('reader.juz', { n: num(j.n) })), h('span', { class: 'sub' }, `${nameOf(surahs[j.s - 1])} ${num(j.s)}:${num(j.a)}`)),
            h('span', { class: 'pg' }, num(page)),
          );
        }),
      );
      return;
    }
    const q = searchable(filter.value);
    const shown = q ? surahs.filter((x) => String(x.n) === q || searchable(x.name).includes(q) || searchable(x.arabic).includes(q) || searchable(x.meaning).includes(q)) : surahs;
    list.replaceChildren(
      ...shown.map((x) => {
        const here = x.n === current;
        const sub = t('reader.index.surahSubtitle', { place: t(x.place === 'Madinah' ? 'reader.medinan' : 'reader.meccan'), verses: num(x.verses), page: num(x.page) });
        return h(
          'button',
          { type: 'button', class: `item${here ? ' is-current' : ''}`, 'aria-current': here ? 'page' : undefined, onclick: () => go(x.page, `${x.n}:1`) },
          h('span', { class: 'n' }, h('span', {}, num(x.n))),
          h('span', { class: 'names' }, h('span', { class: 'name' }, nameOf(x)), h('span', { class: 'sub' }, s.lang === 'en' ? `${x.meaning} · ${sub}` : sub)),
          !arabicUi && h('span', { class: 'arn', lang: 'ar' }, x.arabic),
        );
      }),
    );
  }

  function openList() {
    root.classList.add('list-open');
    renderList();
    const item = list.querySelector<HTMLElement>('.is-current');
    if (item) list.scrollTop = item.offsetTop - list.clientHeight / 3;
    filter.focus({ preventScroll: true });
  }

  const tabs = (['surahs', 'juz'] as const).map((k) =>
    h('button', { class: 'tab', type: 'button', role: 'tab', 'data-tab': k, onclick: () => ((tab = k), syncTabs(), renderList()) }, t(k === 'surahs' ? 'reader.tab.surahs' : 'reader.tab.juz')),
  );
  const syncTabs = () => tabs.forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === tab)));
  syncTabs();
  filter.addEventListener('input', () => {
    tab = 'surahs';
    syncTabs();
    renderList();
  });

  // ---- Text size ---------------------------------------------------------------------------------------

  const applyScale = () => {
    root.style.setProperty('--scale', String(SCALES[scale]));
    store.set('quranScale', scale);
  };
  root.style.setProperty('--fit', '24px');
  const sizeButton = (step: number, label: string, glyph: string) =>
    h(
      'button',
      {
        class: 'chip size',
        type: 'button',
        'aria-label': label,
        title: label,
        onclick: () => {
          scale = Math.min(SCALES.length - 1, Math.max(0, scale + step));
          applyScale();
  /** A− and A+, under the text size button. */
  const sizes = h('div', { class: 'sizes', role: 'group', 'aria-label': t('reader.settings.textSize'), hidden: true }, sizeButton(-1, t('smaller'), 'A−'), sizeButton(1, t('larger'), 'A+'));
  const sizeBtn = iconBtn('type', t('reader.settings.textSize'), () => (sizes.hidden = !sizes.hidden), 19);
  root.addEventListener('pointerdown', (e) => {
    if (!sizes.hidden && !sizes.contains(e.target as Node) && !sizeBtn.contains(e.target as Node)) sizes.hidden = true;
  });
        },
      },
      glyph,
    );
  applyScale();
  /** A− and A+, under the text size button. */
  const sizes = h('div', { class: 'sizes', role: 'group', 'aria-label': t('reader.settings.textSize'), hidden: true }, sizeButton(-1, t('smaller'), 'A−'), sizeButton(1, t('larger'), 'A+'));
  const sizeBtn = iconBtn('type', t('reader.settings.textSize'), () => (sizes.hidden = !sizes.hidden), 19);
  root.addEventListener('pointerdown', (e) => {
    if (!sizes.hidden && !sizes.contains(e.target as Node) && !sizeBtn.contains(e.target as Node)) sizes.hidden = true;
  });

  // ---- Together ----------------------------------------------------------------------------------------

  const credit = h(
    'footer',
    { class: 'credit' },
    h('a', { href: `${SITE}${s.lang === 'en' ? '' : `/${s.lang}`}/quran`, target: '_blank', rel: 'noopener' }, t('moreOnSite')),
    h('p', {}, tanzil.notice),
    h('p', {}, 'Surah headers: King Fahd Glorious Quran Printing Complex.'),
  );

  offline.textContent = t('audioOffline');
  syncPlay();
  root.className = 'rv';
  root.replaceChildren(
    h(
      'div',
      { class: 'rv-main' },
      h(
        'header',
        { class: 'rv-bar' },
        iconBtn('back', t('common.back'), onBack),
        pageLabel,
        h(
          'span',
          { class: 'rv-actions' },
          iconBtn('list', t('reader.tab.surahs'), openList, 19),
          iconBtn('book', t('openTafsir'), () => {
            if (root.classList.contains('tafsir-open')) return closeTafsir();
            const key = (audio.status !== 'idle' && sheet.querySelector(`[data-key="${audio.surah}:${audio.verse}"]`) ? `${audio.surah}:${audio.verse}` : null) ?? (marked && sheet.querySelector(`[data-key="${marked}"]`) ? marked : null) ?? sheet.querySelector<HTMLElement>('.verse')?.dataset.key;
            if (key) showTafsir(key);
          }, 19),
          playBtn,
          sizeBtn,
        ),
        sizes,
      ),
      h('div', { class: 'rv-stage' }, nextBtn, scroller, prevBtn),
    ),
    tafsirSheet,
    offline,
    card,
    tip,
    h('div', { class: 'scrim', onclick: closeList }),
    h('aside', { class: 'index', 'aria-label': t('reader.tab.surahs') }, h('div', { class: 'tabs', role: 'tablist' }, ...tabs), filter, list, credit),
  );

  document.addEventListener('keydown', onKey);
  scroller.addEventListener('wheel', onWheel, { passive: true });
  // Both faces in before the first page is measured, or it is sized for the fallback fonts.
  await fontsIn;
  await renderPage();
  return () => {
    document.removeEventListener('keydown', onKey);
    stopAudio();
  };
}
