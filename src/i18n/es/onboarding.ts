import type en from '../en/onboarding';

export default {
  'onboarding.nav.getStarted': 'Empezar',
  'onboarding.nav.continue': 'Continuar',
  'onboarding.nav.begin': 'Empezar a leer',
  'onboarding.nav.skip': 'Omitir',
  'onboarding.nav.skipLabel': 'Omitir la introducción',
  'onboarding.nav.progress': 'Paso {step} de {total}',

  'onboarding.welcome.title': 'Te damos la bienvenida',
  'onboarding.welcome.subtitle':
    'Lee el mushaf de Medina, escucha a los grandes recitadores y no te pierdas ninguna oración, todo en un lugar tranquilo.',

  'onboarding.reading.title': '¿Cómo quieres leer?',
  'onboarding.reading.subtitle': 'Puedes cambiarlo cuando quieras desde la pestaña Corán.',
  'onboarding.reading.preview': 'Vista previa de {mode}',

  'onboarding.translation.title': 'Elige una traducción',
  'onboarding.translation.subtitle': '{count} traducciones en {languages} idiomas. Se descargan una vez y funcionan sin conexión.',
  'onboarding.translation.downloading': 'Descargando…',
  'onboarding.translation.ready': 'Lista sin conexión',

  'onboarding.reciter.title': 'Elige tu recitador',
  'onboarding.reciter.subtitle': 'Toca reproducir para escuchar Al-Fatiha. El mushaf sigue la recitación.',
  'onboarding.reciter.stop': 'Detener a {name}',
  'onboarding.reciter.play': 'Escuchar una muestra de {name}',

  'onboarding.prayer.title': 'Horarios de oración, estés donde estés',
  'onboarding.prayer.subtitle': 'Los horarios de oración y la Qibla se calculan en tu teléfono. Tu ubicación solo se envía para encontrar mezquitas cercanas, y nunca se guarda.',
  'onboarding.prayer.change': 'Cambiar',
  'onboarding.prayer.locationOff': 'La ubicación está desactivada, así que elige tu ciudad.',
  'onboarding.prayer.useLocation': 'Usar mi ubicación',
  'onboarding.prayer.chooseCity': 'Elegir una ciudad',

  'onboarding.alerts.title': 'No te pierdas ninguna oración',
  'onboarding.alerts.subtitle': 'Un adhan en cada oración. Cámbialo cuando quieras.',
  'onboarding.alerts.allPrayers': 'Las cinco oraciones del día',
  'onboarding.alerts.somePrayers': '{count} de las cinco oraciones',
  'onboarding.alerts.preAlert': 'Un recordatorio {minutes} minutos antes',
  'onboarding.alerts.noPreAlert': 'Sin recordatorio previo',
  'onboarding.alerts.defaultSound': 'Adhan',
  'onboarding.alerts.on': 'Los avisos de oración están activados',
  'onboarding.alerts.onNoPlace': 'Avisos activados. Indica un lugar para calcular las horas.',
  'onboarding.alerts.openSettings': 'Permite las notificaciones en Ajustes',
  'onboarding.alerts.turnOn': 'Activar avisos de oración',
  'onboarding.alerts.badge': '{minutes} min',

  'onboarding.widgets.title': 'Tenlo en tu pantalla de inicio',
  'onboarding.widgets.subtitle': 'La próxima oración y una aleya al día, de un vistazo.',
  'onboarding.widgets.nextPrayer': 'Próxima oración',
  'onboarding.widgets.verseOfDay': 'Aleya del día',
  'onboarding.widgets.addNextPrayer': 'Añadir Próxima oración',
  'onboarding.widgets.addVerse': 'Añadir Aleya del día',
  'onboarding.widgets.howHold': 'Mantén pulsado un espacio vacío de tu pantalla de inicio',
  'onboarding.widgets.howAndroidTap': 'Toca Widgets',
  'onboarding.widgets.howAndroidFind': 'Busca Rattil Quran y arrastra un widget',
  'onboarding.widgets.howIosEdit': 'Toca Editar y luego Añadir widget',
  'onboarding.widgets.howIosSearch': 'Busca Rattil y elige un widget',

  'onboarding.ready.title': 'Todo listo',
  'onboarding.ready.basmalaLabel': 'Bismillah ir-Rahman ir-Rahim',
  'onboarding.ready.note': 'Empieza en el nombre de Allah. Guardamos tu lugar dondequiera que te detengas.',
  'onboarding.language.title': 'Elige tu idioma',
} satisfies Record<keyof typeof en, string>;
