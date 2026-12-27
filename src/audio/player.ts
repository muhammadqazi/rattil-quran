import { createAudioPlayer, setAudioModeAsync, type AudioPlayer, type AudioStatus } from 'expo-audio';

import { DEFAULT_RECITER, preferredReciterId, resolveReciter, type Reciter } from '@/audio/reciters';
import { resolveTrack, type VerseTiming } from '@/audio/tracks';
import { t } from '@/i18n';
import { createPersistedState } from '@/utils/persisted-state';
import { createStore } from '@/utils/store';

export type RepeatMode = 'off' | 'verse' | 'surah';
export const PLAYBACK_RATES = [0.75, 1, 1.25, 1.5] as const;
export type PlaybackRate = (typeof PLAYBACK_RATES)[number];

/** Minutes until the sleep timer pauses playback; 'surah' pauses at the end of the surah. */
export type SleepTimer = 15 | 30 | 60 | 'surah' | null;

export type PlayerState = {
  reciter: Reciter | null;
  surah: number | null;
  status: 'idle' | 'loading' | 'playing' | 'paused' | 'error';
  error: string | null;
  position: number;
  duration: number;
  /** The verse being recited (only for reciters with verse timings). */
  verseKey: string | null;
  timed: boolean;
  repeat: RepeatMode;
  rate: PlaybackRate;
  sleep: SleepTimer;
  sleepAt: number | null;
};

const initial: PlayerState = {
  reciter: null,
  surah: null,
  status: 'idle',
  error: null,
  position: 0,
  duration: 0,
  verseKey: null,
  timed: false,
  repeat: 'off',
  rate: 1,
  sleep: null,
  sleepAt: null,
};

/** Shared playback state; screens read it with `playerState.useValue()`. */
export const playerState = createStore<PlayerState>(initial);

/**
 * The word being recited right now (verse and its 1-based position), for reciters whose
 * recordings carry word timings. Kept apart from `playerState` because it changes often and
 * only the mushaf page needs it.
 */
export const recitedWord = createStore<{ key: string; position: number } | null>(null);

function setRecitedWord(next: { key: string; position: number } | null) {
  const cur = recitedWord.get();
  if (cur?.key === next?.key && cur?.position === next?.position) return;
  recitedWord.set(next);
}

/** When on, the open mushaf turns its pages to follow the recitation. */
export const followRecitation = createPersistedState<boolean>(
  'followRecitation',
  true,
  (v): v is boolean => typeof v === 'boolean',
);

/** Surah names for the lock screen, supplied by the app once the database is open. */
let surahTitle: (surah: number) => string = (n) => t('common.surahN', { n });
export function setSurahTitleResolver(fn: (surah: number) => string) {
  surahTitle = fn;
}

let player: AudioPlayer | null = null;
let timings: VerseTiming[] | null = null;
let loadToken = 0;
/** A verse to jump to as soon as the new recording is ready. */
let pendingSeek: number | null = null;
/** Whether the listener asked to play (playback may still be loading or buffering). */
let wantPlaying = false;
/** When playback last stopped while wanted, to tell buffering from an outside pause. */
let stalledSince: number | null = null;
/** True while the next recording's address and timings are being fetched. */
let resolving = false;

const patch = (p: Partial<PlayerState>) => playerState.set((s) => ({ ...s, ...p }));

function verseAt(t: number): VerseTiming | null {
  if (!timings?.length) return null;
  let lo = 0;
  let hi = timings.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (t < timings[mid].from) hi = mid - 1;
    else if (t >= timings[mid].to) lo = mid + 1;
    else return timings[mid];
  }
  return timings[Math.min(lo, timings.length - 1)] ?? null;
}

/** Where a verse starts and ends in the loaded recording, when the reciter has verse timings. */
export function verseSpan(key: string): { from: number; to: number } | null {
  const v = timings?.find((t) => t.key === key);
  return v ? { from: v.from, to: v.to } : null;
}

/** The word of `verse` being spoken at `t`, holding the last one through the short gaps between words. */
function wordAt(verse: VerseTiming | null, t: number): number | null {
  const words = verse?.words;
  if (!words?.length || t < words[0][1] - 0.05) return null;
  let found: number | null = null;
  for (const [position, from] of words) {
    if (t >= from - 0.05) found = position;
    else break;
  }
  return found;
}

function ensurePlayer(): AudioPlayer {
  if (player) return player;
  setAudioModeAsync({ playsInSilentMode: true, shouldPlayInBackground: true, interruptionMode: 'doNotMix' }).catch(
    () => {},
  );
  // Frequent updates keep the word highlight in step; the shared state is still updated less often.
  player = createAudioPlayer(null, { updateInterval: 100 });
  player.addListener('playbackStatusUpdate', onStatus);
  return player;
}

function onStatus(status: AudioStatus) {
  const s = playerState.get();
  if (!s.surah || !player || resolving) return;

  if (status.isLoaded && pendingSeek !== null) {
    const to = pendingSeek;
    pendingSeek = null;
    player.seekTo(to).catch(() => {});
    return;
  }

  const position = status.currentTime;
  const verse = verseAt(position);

  // Repeat the current verse: jump back to its start when it ends.
  if (s.repeat === 'verse' && verse && status.playing && position >= verse.to - 0.15) {
    player.seekTo(verse.from).catch(() => {});
    return;
  }

  // Sleep timer (minutes).
  if (s.sleepAt && Date.now() >= s.sleepAt && status.playing) {
    wantPlaying = false;
    player.pause();
    patch({ status: 'paused', sleep: null, sleepAt: null });
    return;
  }

  if (status.didJustFinish) {
    onFinished();
    return;
  }

  let next: PlayerState['status'] = s.status === 'error' ? 'error' : 'paused';
  if (status.playing) {
    stalledSince = null;
    next = 'playing';
  } else if (wantPlaying) {
    // Buffering shows as loading; a stop that lasts (a call, another app) becomes a pause.
    stalledSince ??= Date.now();
    const waiting = !status.isLoaded || status.isBuffering;
    if (waiting || Date.now() - stalledSince < 1500) next = s.status === 'playing' && !waiting ? 'playing' : 'loading';
    else wantPlaying = false;
  }

  const word = status.playing && verse ? wordAt(verse, position) : null;
  setRecitedWord(word !== null && verse ? { key: verse.key, position: word } : status.playing ? null : recitedWord.get());

  // Everything else re-renders on this; a quarter-second step is plenty for it.
  const verseKey = verse?.key ?? s.verseKey;
  const changed =
    next !== s.status || verseKey !== s.verseKey || (status.duration || s.duration) !== s.duration;
  if (!changed && Math.abs(position - s.position) < 0.25) return;
  patch({
    position,
    duration: status.duration || s.duration,
    verseKey,
    status: next,
  });
}

function onFinished() {
  const s = playerState.get();
  if (!s.reciter || !s.surah || !player) return;
  if (s.repeat === 'surah') {
    player.seekTo(0).then(() => player?.play(), () => {});
    return;
  }
  if (s.sleep === 'surah') {
    wantPlaying = false;
    patch({ status: 'paused', sleep: null, position: 0 });
    return;
  }
  const next = nextAvailableSurah(s.reciter, s.surah, 1);
  if (next) playSurah(s.reciter, next);
  else {
    wantPlaying = false;
    patch({ status: 'paused', position: 0 });
  }
}

function nextAvailableSurah(reciter: Reciter, surah: number, step: 1 | -1): number | null {
  for (let n = surah + step; n >= 1 && n <= 114; n += step) {
    if (!reciter.surahs || reciter.surahs.includes(n)) return n;
  }
  return null;
}

/** Starts a surah, optionally from a given verse (e.g. "2:255"). */
export async function playSurah(reciter: Reciter, surah: number, fromVerse?: string) {
  const p = ensurePlayer();
  const token = ++loadToken;
  recitedWord.set(null);
  wantPlaying = false;
  resolving = true;
  p.pause();
  patch({
    reciter,
    surah,
    status: 'loading',
    error: null,
    position: 0,
    duration: 0,
    verseKey: fromVerse ?? null,
    timed: reciter.timed,
  });
  try {
    const track = await resolveTrack(reciter, surah);
    if (token !== loadToken) return;
    resolving = false;
    timings = track.timings;
    const start = fromVerse ? (timings?.find((t) => t.key === fromVerse)?.from ?? 0) : 0;
    pendingSeek = start > 0 ? start : null;
    p.replace({ uri: track.uri });
    p.setPlaybackRate(playerState.get().rate);
    wantPlaying = true;
    stalledSince = null;
    p.play();
    p.setActiveForLockScreen(true, {
      title: surahTitle(surah),
      artist: reciter.name,
      albumTitle: 'Rattil Quran',
    });
  } catch (err) {
    if (token !== loadToken) return;
    resolving = false;
    if (__DEV__) console.warn('Recitation failed to load', err);
    patch({ status: 'error', error: t('common.player.loadFailed') });
  }
}

/** Plays from a verse with the reader's preferred reciter. */
export async function playVerse(verseKey: string) {
  const reciter = await resolveReciter(preferredReciterId.get());
  const surah = Number(verseKey.split(':')[0]);
  // Reciters without timings can only start at the beginning of the surah.
  const usable = !reciter.surahs || reciter.surahs.includes(surah) ? reciter : DEFAULT_RECITER;
  return playSurah(usable, surah, usable.timed ? verseKey : undefined);
}

export function togglePlay() {
  const s = playerState.get();
  if (!player || !s.surah) return;
  if (s.status === 'error' && s.reciter) return playSurah(s.reciter, s.surah);
  if (wantPlaying) {
    wantPlaying = false;
    player.pause();
    patch({ status: 'paused' });
  } else {
    wantPlaying = true;
    stalledSince = null;
    player.play();
    patch({ status: 'playing' });
  }
}

export function seekTo(seconds: number) {
  if (!player) return;
  player.seekTo(Math.max(0, seconds)).catch(() => {});
  patch({ position: seconds, verseKey: verseAt(seconds)?.key ?? null });
}

export const skip = (seconds: number) => seekTo(playerState.get().position + seconds);

/** Next or previous verse when timings are known, otherwise ±10 seconds. */
export function stepVerse(step: 1 | -1) {
  const s = playerState.get();
  if (!timings?.length) return skip(step * 10);
  const i = timings.findIndex((t) => t.key === s.verseKey);
  const target = timings[Math.min(Math.max(i + step, 0), timings.length - 1)];
  seekTo(target.from);
}

export function stepSurah(step: 1 | -1) {
  const s = playerState.get();
  if (!s.reciter || !s.surah) return;
  const n = nextAvailableSurah(s.reciter, s.surah, step);
  if (n) playSurah(s.reciter, n);
}

export function setRate(rate: PlaybackRate) {
  player?.setPlaybackRate(rate);
  patch({ rate });
}

export function cycleRepeat() {
  const order: RepeatMode[] = ['off', 'verse', 'surah'];
  const s = playerState.get();
  const next = order[(order.indexOf(s.repeat) + 1) % order.length];
  // Repeating a verse needs verse timings.
  patch({ repeat: next === 'verse' && !s.timed ? 'surah' : next });
}

export function setSleep(sleep: SleepTimer) {
  patch({ sleep, sleepAt: typeof sleep === 'number' ? Date.now() + sleep * 60_000 : null });
}

export function stop() {
  loadToken++;
  wantPlaying = false;
  resolving = false;
  player?.pause();
  player?.clearLockScreenControls();
  timings = null;
  recitedWord.set(null);
  playerState.set(initial);
}
