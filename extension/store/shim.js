// Stand-ins for the chrome.* APIs, so the popup (and its offscreen player, in a hidden frame) can run in a
// normal page for the preview and the store images. ?ui=ur sets the browser language; ?settings=<json>
// starts with saved settings. Messages between the popup and the player go over a BroadcastChannel, and
// this page plays the service worker's part: it opens the player and keeps its state in storage.session.
const qs = new URLSearchParams(location.search);
const isPlayer = location.pathname.endsWith('player.html');
// ?settings=<json> (and ?local=<json>, ?session=<json> for anything else saved) start a fixed state, unsaved.
const fixed = qs.has('settings');
const local = fixed ? { settings: JSON.parse(qs.get('settings')), ...JSON.parse(qs.get('local') || '{}') } : JSON.parse(localStorage.getItem('shim') || '{}');
const session = JSON.parse(qs.get('session') || '{}');
// ?now=<ms since 1970> sets the clock (it still runs on from there), so the store images show the same
// prayer, countdown and day's verse and hadith each time they are made.
if (qs.has('now')) {
  const RealDate = Date;
  const offset = Number(qs.get('now')) - RealDate.now();
  window.Date = class extends RealDate {
    constructor(...args) {
      if (args.length) super(...args);
      else super(RealDate.now() + offset);
    }
    static now() {
      return RealDate.now() + offset;
    }
  };
}
const changeListeners = [];
const messageListeners = [];
const bus = new BroadcastChannel('rattil-shim');

function changed(area, key, newValue) {
  for (const fn of changeListeners) fn({ [key]: { newValue } }, area);
}
const area = (name, data, save) => ({
  get: async (k) => (typeof k === 'string' ? { [k]: data[k] } : { ...data }),
  set: async (o) => {
    for (const [k, v] of Object.entries(o)) {
      data[k] = v;
      changed(name, k, v);
    }
    save?.();
  },
});

let playerFrame = null;
const waiting = [];
function toPlayer(cmd) {
  if (!playerFrame) {
    playerFrame = document.createElement('iframe');
    playerFrame.src = 'player.html';
    playerFrame.hidden = true;
    document.body.append(playerFrame);
    waiting.push(cmd);
  } else bus.postMessage({ target: 'player', cmd });
}
// The service worker's part, in the popup's page.
bus.onmessage = (e) => {
  const msg = e.data;
  if (!isPlayer && msg.type === 'player-ready') for (const cmd of waiting.splice(0)) bus.postMessage({ target: 'player', cmd });
  else if (!isPlayer && msg.type === 'audio-state') window.chrome.storage.session.set({ audio: msg.state });
  for (const fn of messageListeners) fn(msg);
};

window.chrome = {
  i18n: { getUILanguage: () => qs.get('ui') || 'en-US' },
  storage: {
    local: area('local', local, () => !fixed && localStorage.setItem('shim', JSON.stringify(local))),
    session: area('session', session),
    onChanged: { addListener: (fn) => changeListeners.push(fn), removeListener: (fn) => changeListeners.splice(changeListeners.indexOf(fn), 1) },
  },
  runtime: {
    sendMessage: async (msg) => {
      if (!isPlayer && msg.type === 'audio') toPlayer(msg.cmd);
      else bus.postMessage(msg);
    },
    onMessage: { addListener: (fn) => messageListeners.push(fn) },
  },
};
