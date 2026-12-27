// Recitation, shared by the popup and the player. The audio itself plays in an offscreen document
// (player.html, src/player.ts) that the service worker keeps open, so it goes on after the popup closes.
// The popup sends commands; the player reports its state, which the service worker keeps in
// chrome.storage.session for the popup to read and follow.

export type ReciterStyle = 'murattal' | 'mujawwad' | 'muallim';
export type Reciter = { id: number; name: string; style: ReciterStyle };

/** The app's Quran.com recitations with verse timings (src/audio/reciters.ts), Sheikh ash-Shuraim first and default. */
export const RECITERS: Reciter[] = [
  { id: 10, name: "Sa'ud ash-Shuraim", style: 'murattal' },
  { id: 7, name: 'Mishary Alafasy', style: 'murattal' },
  { id: 2, name: 'AbdulBaset AbdulSamad', style: 'murattal' },
  { id: 1, name: 'AbdulBaset AbdulSamad', style: 'mujawwad' },
  { id: 3, name: 'Abdur-Rahman as-Sudais', style: 'murattal' },
  { id: 4, name: 'Abu Bakr al-Shatri', style: 'murattal' },
  { id: 5, name: 'Hani ar-Rifai', style: 'murattal' },
  { id: 6, name: 'Mahmoud Khalil Al-Husary', style: 'murattal' },
  { id: 12, name: 'Mahmoud Khalil Al-Husary', style: 'muallim' },
  { id: 9, name: 'Mohamed Siddiq al-Minshawi', style: 'murattal' },
  { id: 97, name: 'Yasser Ad-Dussary', style: 'murattal' },
  { id: 161, name: 'Khalifah Al-Tunaiji', style: 'murattal' },
];
export const DEFAULT_RECITER = RECITERS[0].id;
export const reciterOf = (id: number) => RECITERS.find((r) => r.id === id) ?? RECITERS[0];

export type AudioStatus = 'idle' | 'loading' | 'playing' | 'paused' | 'offline';
export type AudioState = { status: AudioStatus; reciter: number; surah: number; verse: number };
export const IDLE: AudioState = { status: 'idle', reciter: DEFAULT_RECITER, surah: 1, verse: 1 };

export type AudioCmd =
  | { op: 'play'; reciter: number; surah: number; verse?: number }
  | { op: 'toggle' }
  | { op: 'step'; by: 1 | -1 }
  | { op: 'stop' };

/** Asks the player (through the service worker, which opens it if needed) to do something. */
export const sendAudio = (cmd: AudioCmd) => chrome.runtime.sendMessage({ type: 'audio', cmd }).catch(() => {});

export async function audioState(): Promise<AudioState> {
  return ((await chrome.storage.session.get('audio')).audio as AudioState | undefined) ?? IDLE;
}

/** Calls `fn` whenever the recitation's state changes; returns a function that stops listening. */
export function onAudio(fn: (s: AudioState) => void) {
  const listener = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
    if (area === 'session' && changes.audio) fn((changes.audio.newValue as AudioState | undefined) ?? IDLE);
  };
  chrome.storage.onChanged.addListener(listener);
  return () => chrome.storage.onChanged.removeListener(listener);
}

export async function preferredReciter(): Promise<number> {
  return ((await chrome.storage.local.get('reciter')).reciter as number | undefined) ?? DEFAULT_RECITER;
}
