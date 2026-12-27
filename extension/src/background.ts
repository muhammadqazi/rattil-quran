import type { AudioCmd, AudioState } from './audio';
import { translate } from './i18n';
import { nextPrayer, type PrayerName } from './prayer';
import { getSettings } from './settings';

/**
 * The service worker: the next prayer's countdown on the toolbar icon, and a notification at each
 * prayer time. Everything is worked out here from the saved place; nothing goes over the network.
 */

/** Sets the alarm for the next prayer. Only on a change or once a prayer has come, never from the badge tick, so it can't move an alarm that is about to fire. */
async function schedule() {
  const s = await getSettings();
  await chrome.alarms.clear('prayer');
  if (!s.place) return;
  const next = nextPrayer(s.place, s, new Date());
  await chrome.storage.local.set({ due: { name: next.name, at: next.at.getTime() } });
  if (s.notify) await chrome.alarms.create('prayer', { when: next.at.getTime() });
}

/** The countdown on the icon ("25m", "3h"; unless turned off) and in its tooltip. */
async function badge() {
  const s = await getSettings();
  if (!s.place || !s.badge) {
    await chrome.action.setBadgeText({ text: '' });
    if (!s.place) return;
  }
  const next = nextPrayer(s.place, s, new Date());
  const mins = Math.max(0, Math.ceil((next.at.getTime() - Date.now()) / 60000));
  if (s.badge) {
    await chrome.action.setBadgeText({ text: mins < 60 ? `${mins}m` : `${Math.floor(mins / 60)}h` });
    // Black and white, as the app: a black badge with white figures.
    await chrome.action.setBadgeBackgroundColor({ color: '#000000' });
    await chrome.action.setBadgeTextColor({ color: '#ffffff' });
  }
  const name = translate(s.lang, `prayer.name.${next.name}`);
  const countdown =
    mins < 60 ? translate(s.lang, 'prayer.countdown.m', { m: mins }) : translate(s.lang, 'prayer.countdown.hm', { h: Math.floor(mins / 60), m: mins % 60 });
  await chrome.action.setTitle({ title: `${name} ${translate(s.lang, 'prayer.screen.inCountdown', { countdown })}` });
}

async function announce() {
  const s = await getSettings();
  const due = (await chrome.storage.local.get('due')).due as { name: PrayerName; at: number } | undefined;
  // Only when the alarm is on time: a computer that slept through a prayer doesn't announce it late.
  if (s.place && s.notify && due && Math.abs(Date.now() - due.at) < 10 * 60000) {
    const prayer = translate(s.lang, `prayer.name.${due.name}`);
    const place = s.place.name ?? translate(s.lang, 'yourLocation');
    chrome.notifications.create(`prayer-${due.at}`, {
      type: 'basic',
      iconUrl: 'icons/128.png',
      title: prayer,
      message: translate(s.lang, 'notify.prayer.body', { prayer, place }),
      priority: 2,
    });
  }
}

async function start() {
  await chrome.alarms.create('tick', { periodInMinutes: 1 });
  await schedule();
  await badge();
}

chrome.runtime.onInstalled.addListener(start);
chrome.runtime.onStartup.addListener(start);
chrome.storage.onChanged.addListener(async (changes) => {
  if (!changes.settings) return;
  await schedule();
  await badge();
});
chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === 'prayer') {
    await announce();
    await schedule();
  } else if (!(await chrome.alarms.get('prayer'))) {
    // Lost (an update, a long sleep): set it again.
    await schedule();
  }
  await badge();
});
chrome.notifications.onClicked.addListener((id) => chrome.notifications.clear(id));

// ---- Recitation ---------------------------------------------------------------------------------
// The audio plays in an offscreen document (player.html), which outlives the popup. Commands from the
// popup come here, the player is opened if it isn't, and its state is kept in storage.session for the popup.

let opening: Promise<void> | null = null;
/** Commands sent while the player was still opening; it asks for them once it is ready. */
const waiting: AudioCmd[] = [];

async function ensurePlayer() {
  const open = await chrome.runtime.getContexts({ contextTypes: [chrome.runtime.ContextType.OFFSCREEN_DOCUMENT] });
  if (open.length) return true;
  opening ??= chrome.offscreen
    .createDocument({ url: 'player.html', reasons: [chrome.offscreen.Reason.AUDIO_PLAYBACK], justification: 'Plays the Quran recitation the reader chose, also while the popup is closed.' })
    .finally(() => (opening = null));
  await opening;
  return false;
}

chrome.runtime.onMessage.addListener((msg: { type?: string; cmd?: AudioCmd; state?: AudioState }) => {
  if (msg.type === 'audio' && msg.cmd) {
    const cmd = msg.cmd;
    ensurePlayer().then(async (wasOpen) => {
      if (wasOpen) return chrome.runtime.sendMessage({ target: 'player', cmd }).catch(() => waiting.push(cmd));
      // Chrome closes an audio page after about 30 seconds of silence, so a recitation paused for longer
      // starts again from the verse it paused on.
      const last = (await chrome.storage.session.get('audio')).audio as AudioState | undefined;
      if (cmd.op === 'toggle' && last && last.status !== 'idle') waiting.push({ op: 'play', reciter: last.reciter, surah: last.surah, verse: last.verse });
      else if (cmd.op === 'play') waiting.push(cmd);
      else if (cmd.op === 'stop') chrome.storage.session.set({ audio: { ...(last ?? { reciter: 10, surah: 1, verse: 1 }), status: 'idle' } });
    });
  } else if (msg.type === 'player-ready') {
    for (const cmd of waiting.splice(0)) chrome.runtime.sendMessage({ target: 'player', cmd }).catch(() => {});
  } else if (msg.type === 'audio-state' && msg.state) {
    chrome.storage.session.set({ audio: msg.state });
    // Stopped: the player closes until it is wanted again.
    if (msg.state.status === 'idle') chrome.offscreen.closeDocument().catch(() => {});
  }
});
