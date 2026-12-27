import type en from '../en/onboarding';

export default {
  'onboarding.nav.getStarted': 'Commencer',
  'onboarding.nav.continue': 'Continuer',
  'onboarding.nav.begin': 'Commencer la lecture',
  'onboarding.nav.skip': 'Passer',
  'onboarding.nav.skipLabel': 'Passer l’introduction',
  'onboarding.nav.progress': 'Étape {step} sur {total}',

  'onboarding.welcome.title': 'Bienvenue',
  'onboarding.welcome.subtitle':
    'Lisez le mushaf de Médine, écoutez les grands récitateurs et accomplissez chaque prière à l’heure, dans un seul endroit apaisant.',

  'onboarding.reading.title': 'Comment souhaitez-vous lire ?',
  'onboarding.reading.subtitle': 'Modifiable à tout moment depuis l’onglet Coran.',
  'onboarding.reading.preview': 'Aperçu : {mode}',

  'onboarding.translation.title': 'Choisissez une traduction',
  'onboarding.translation.subtitle': '{count} traductions en {languages} langues. Téléchargées une fois, puis hors ligne.',
  'onboarding.translation.downloading': 'Téléchargement…',
  'onboarding.translation.ready': 'Disponible hors ligne',

  'onboarding.reciter.title': 'Choisissez votre récitateur',
  'onboarding.reciter.subtitle': 'Touchez lecture pour écouter Al-Fatiha. Le mushaf suit la récitation.',
  'onboarding.reciter.stop': 'Arrêter {name}',
  'onboarding.reciter.play': 'Écouter un extrait de {name}',

  'onboarding.prayer.title': 'Les horaires de prière, partout',
  'onboarding.prayer.subtitle': 'Les horaires de prière et la Qibla sont calculés sur votre téléphone. Votre position n’est envoyée que pour trouver les mosquées proches, et n’est jamais conservée.',
  'onboarding.prayer.change': 'Modifier',
  'onboarding.prayer.locationOff': 'La localisation est désactivée : choisissez plutôt votre ville.',
  'onboarding.prayer.useLocation': 'Utiliser ma position',
  'onboarding.prayer.chooseCity': 'Choisir une ville',

  'onboarding.alerts.title': 'Ne manquez aucune prière',
  'onboarding.alerts.subtitle': 'Un adhan à chaque prière. Modifiable à tout moment.',
  'onboarding.alerts.allPrayers': 'Les cinq prières quotidiennes',
  'onboarding.alerts.somePrayers': '{count} des cinq prières',
  'onboarding.alerts.preAlert': 'Un rappel {minutes} minutes avant',
  'onboarding.alerts.noPreAlert': 'Pas de rappel anticipé',
  'onboarding.alerts.defaultSound': 'Adhan',
  'onboarding.alerts.on': 'Les alertes de prière sont activées',
  'onboarding.alerts.onNoPlace': 'Alertes activées. Indiquez un lieu pour les programmer.',
  'onboarding.alerts.openSettings': 'Autoriser les notifications dans Réglages',
  'onboarding.alerts.turnOn': 'Activer les alertes de prière',
  'onboarding.alerts.badge': '{minutes} min',

  'onboarding.widgets.title': 'Gardez-la sur votre écran d’accueil',
  'onboarding.widgets.subtitle': 'La prochaine prière et un verset par jour, en un coup d’œil.',
  'onboarding.widgets.nextPrayer': 'Prochaine prière',
  'onboarding.widgets.verseOfDay': 'Verset du jour',
  'onboarding.widgets.addNextPrayer': 'Ajouter Prochaine prière',
  'onboarding.widgets.addVerse': 'Ajouter Verset du jour',
  'onboarding.widgets.howHold': 'Touchez longuement un espace vide de votre écran d’accueil',
  'onboarding.widgets.howAndroidTap': 'Touchez Widgets',
  'onboarding.widgets.howAndroidFind': 'Trouvez Rattil Quran et faites glisser un widget',
  'onboarding.widgets.howIosEdit': 'Touchez Modifier, puis Ajouter un widget',
  'onboarding.widgets.howIosSearch': 'Recherchez Rattil et choisissez un widget',

  'onboarding.ready.title': 'Tout est prêt',
  'onboarding.ready.basmalaLabel': 'Bismillah ir-Rahman ir-Rahim',
  'onboarding.ready.note': 'Commencez au nom d’Allah. Votre page est gardée là où vous vous arrêtez.',
  'onboarding.language.title': 'Choisissez votre langue',
} satisfies Record<keyof typeof en, string>;
