// The offscreen player (player.html): plays a surah's recitation from Quran.com's audio and follows its
// verse timings, so the popup can light the verse being recited. It lives on after the popup closes. An
// offscreen document has only chrome.runtime, so it reports its state to the service worker, which keeps it.
import type { AudioCmd, AudioState } from './audio';

type Timing = { verse: number; from: number; to: number };

const audio = new Audio();
audio.preload = 'auto';
let state: AudioState = { status: 'idle', reciter: 10, surah: 1, verse: 1 };
let timings: Timing[] = [];
/** Bumped on each new request, so a slow answer for an earlier surah is ignored. */
let request = 0;

function report(change: Partial<AudioState>) {
  state = { ...state, ...change };
  chrome.runtime.sendMessage({ type: 'audio-state', state }).catch(() => {});
}

async function play(reciter: number, surah: number, verse = 1) {
  const mine = ++request;
  audio.pause();
  report({ status: 'loading', reciter, surah, verse });
  try {
    const res = await fetch(`https://api.qurancdn.com/api/qdc/audio/reciters/${reciter}/audio_files?chapter=${surah}&segments=true`);
    if (!res.ok) throw new Error(String(res.status));
    const file = ((await res.json()) as { audio_files?: { audio_url: string; verse_timings?: { verse_key: string; timestamp_from: number; timestamp_to: number }[] }[] }).audio_files?.[0];
    if (!file) throw new Error('no recording');
    if (mine !== request) return;
    timings = (file.verse_timings ?? []).map((t) => ({ verse: Number(t.verse_key.split(':')[1]), from: t.timestamp_from / 1000, to: t.timestamp_to / 1000 }));
    audio.src = file.audio_url;
    const start = timings.find((t) => t.verse === verse)?.from ?? 0;
    await new Promise<void>((done, fail) => {
      audio.addEventListener('loadedmetadata', () => done(), { once: true });
      audio.addEventListener('error', () => fail(new Error('audio')), { once: true });
    });
    if (mine !== request) return;
    audio.currentTime = start;
    await audio.play();
    report({ status: 'playing' });
  } catch {
    if (mine === request) report({ status: 'offline' });
  }
}

function seekVerse(verse: number) {
  const t = timings.find((x) => x.verse === verse);
  if (!t) return;
  audio.currentTime = t.from;
  report({ verse });
}

audio.addEventListener('timeupdate', () => {
  const now = audio.currentTime;
  const t = timings.find((x) => now >= x.from && now < x.to);
  if (t && t.verse !== state.verse) report({ verse: t.verse });
});
/** The surah is over: on into the next, as a recitation of the whole Quran. */
let finished = -1;
function onEnded() {
  // The pause at the end and the "ended" that follows are one ending.
  if (finished === request || state.status === 'loading') return;
  finished = request;
  if (state.surah < 114) play(state.reciter, state.surah + 1, 1);
  else report({ status: 'idle' });
}
audio.addEventListener('ended', onEnded);
// The end of a file also pauses it; that is the surah finishing, not the listener pausing.
audio.addEventListener('pause', () => {
  if (audio.ended || (audio.duration && audio.currentTime >= audio.duration - 0.25)) onEnded();
  else if (state.status === 'playing') report({ status: 'paused' });
});
audio.addEventListener('play', () => state.status === 'paused' && report({ status: 'playing' }));

function run(cmd: AudioCmd) {
  if (cmd.op === 'play') play(cmd.reciter, cmd.surah, cmd.verse);
  else if (cmd.op === 'toggle') {
    if (state.status === 'offline') play(state.reciter, state.surah, state.verse);
    else if (audio.paused) audio.play().catch(() => report({ status: 'offline' }));
    else audio.pause();
  } else if (cmd.op === 'step') {
    const next = state.verse + cmd.by;
    if (timings.some((t) => t.verse === next)) seekVerse(next);
  } else if (cmd.op === 'stop') {
    request++;
    audio.pause();
    audio.removeAttribute('src');
    report({ status: 'idle' });
  }
}

chrome.runtime.onMessage.addListener((msg: { target?: string; cmd?: AudioCmd }) => {
  if (msg.target === 'player' && msg.cmd) run(msg.cmd);
});
// Ready: the service worker sends what was asked for while this page was opening.
chrome.runtime.sendMessage({ type: 'player-ready' }).catch(() => {});
