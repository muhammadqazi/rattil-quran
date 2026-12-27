import type en from '../en/onboarding';

export default {
  'onboarding.nav.getStarted': 'Los geht’s',
  'onboarding.nav.continue': 'Weiter',
  'onboarding.nav.begin': 'Mit dem Lesen beginnen',
  'onboarding.nav.skip': 'Überspringen',
  'onboarding.nav.skipLabel': 'Einführung überspringen',
  'onboarding.nav.progress': 'Schritt {step} von {total}',

  'onboarding.welcome.title': 'Willkommen',
  'onboarding.welcome.subtitle':
    'Lies den Madina-Mushaf, höre die großen Rezitatoren und verpasse kein Gebet, alles an einem ruhigen Ort.',

  'onboarding.reading.title': 'Wie möchtest du lesen?',
  'onboarding.reading.subtitle': 'Du kannst es jederzeit im Koran-Tab ändern.',
  'onboarding.reading.preview': 'Vorschau: {mode}',

  'onboarding.translation.title': 'Wähle eine Übersetzung',
  'onboarding.translation.subtitle': '{count} Übersetzungen in {languages} Sprachen. Einmal geladen, dann offline.',
  'onboarding.translation.downloading': 'Wird geladen…',
  'onboarding.translation.ready': 'Offline bereit',

  'onboarding.reciter.title': 'Wähle deinen Rezitator',
  'onboarding.reciter.subtitle': 'Tippe auf Abspielen, um Al-Fatiha zu hören. Der Mushaf folgt der Rezitation.',
  'onboarding.reciter.stop': '{name} stoppen',
  'onboarding.reciter.play': 'Hörprobe von {name} abspielen',

  'onboarding.prayer.title': 'Gebetszeiten, überall',
  'onboarding.prayer.subtitle': 'Gebetszeiten und Qibla werden auf deinem Handy berechnet. Dein Standort wird nur gesendet, um Moscheen in der Nähe zu finden, und nie gespeichert.',
  'onboarding.prayer.change': 'Ändern',
  'onboarding.prayer.locationOff': 'Der Standort ist aus, wähle stattdessen deine Stadt.',
  'onboarding.prayer.useLocation': 'Meinen Standort verwenden',
  'onboarding.prayer.chooseCity': 'Stadt wählen',

  'onboarding.alerts.title': 'Verpasse kein Gebet',
  'onboarding.alerts.subtitle': 'Ein Adhan zu jedem Gebet. Jederzeit änderbar.',
  'onboarding.alerts.allPrayers': 'Alle fünf täglichen Gebete',
  'onboarding.alerts.somePrayers': '{count} der fünf Gebete',
  'onboarding.alerts.preAlert': 'Eine Erinnerung {minutes} Minuten vorher',
  'onboarding.alerts.noPreAlert': 'Keine Vorab-Erinnerung',
  'onboarding.alerts.defaultSound': 'Adhan',
  'onboarding.alerts.on': 'Gebetserinnerungen sind an',
  'onboarding.alerts.onNoPlace': 'Erinnerungen sind an. Lege einen Ort fest, um sie zu timen.',
  'onboarding.alerts.openSettings': 'Mitteilungen in den Einstellungen erlauben',
  'onboarding.alerts.turnOn': 'Gebetserinnerungen einschalten',
  'onboarding.alerts.badge': '{minutes} Min.',

  'onboarding.widgets.title': 'Auf deinem Home-Bildschirm',
  'onboarding.widgets.subtitle': 'Das nächste Gebet und ein Vers am Tag, auf einen Blick.',
  'onboarding.widgets.nextPrayer': 'Nächstes Gebet',
  'onboarding.widgets.verseOfDay': 'Vers des Tages',
  'onboarding.widgets.addNextPrayer': '„Nächstes Gebet“ hinzufügen',
  'onboarding.widgets.addVerse': '„Vers des Tages“ hinzufügen',
  'onboarding.widgets.howHold': 'Halte eine leere Stelle auf deinem Home-Bildschirm gedrückt',
  'onboarding.widgets.howAndroidTap': 'Tippe auf „Widgets“',
  'onboarding.widgets.howAndroidFind': 'Suche Rattil Quran und zieh ein Widget heraus',
  'onboarding.widgets.howIosEdit': 'Tippe auf „Bearbeiten“, dann auf „Widget hinzufügen“',
  'onboarding.widgets.howIosSearch': 'Suche nach Rattil und wähle ein Widget',

  'onboarding.ready.title': 'Alles bereit',
  'onboarding.ready.basmalaLabel': 'Bismillah ir-Rahman ir-Rahim',
  'onboarding.ready.note': 'Beginne im Namen Allahs. Deine Stelle wird gemerkt, wo immer du aufhörst.',
  'onboarding.language.title': 'Wähle deine Sprache',
} satisfies Record<keyof typeof en, string>;
