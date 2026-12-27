import type en from '../en/onboarding';

export default {
  'onboarding.nav.getStarted': 'Начать',
  'onboarding.nav.continue': 'Далее',
  'onboarding.nav.begin': 'Начать чтение',
  'onboarding.nav.skip': 'Пропустить',
  'onboarding.nav.skipLabel': 'Пропустить знакомство',
  'onboarding.nav.progress': 'Шаг {step} из {total}',

  'onboarding.welcome.title': 'Добро пожаловать',
  'onboarding.welcome.subtitle':
    'Читайте мединский мусхаф, слушайте великих чтецов и совершайте каждый намаз вовремя — всё в одном спокойном месте.',

  'onboarding.reading.title': 'Как вам удобнее читать?',
  'onboarding.reading.subtitle': 'Это можно изменить в любой момент во вкладке «Коран».',
  'onboarding.reading.preview': 'Пример: {mode}',

  'onboarding.translation.title': 'Выберите перевод',
  'onboarding.translation.subtitle': 'Переводов: {count}, языков: {languages}. Скачивается один раз, потом работает без интернета.',
  'onboarding.translation.downloading': 'Скачивание…',
  'onboarding.translation.ready': 'Доступен офлайн',

  'onboarding.reciter.title': 'Выберите чтеца',
  'onboarding.reciter.subtitle': 'Нажмите, чтобы послушать аль-Фатиху. Мусхаф следует за чтением.',
  'onboarding.reciter.stop': 'Остановить: {name}',
  'onboarding.reciter.play': 'Послушать отрывок: {name}',

  'onboarding.prayer.title': 'Время намаза где угодно',
  'onboarding.prayer.subtitle': 'Время намаза и кибла рассчитываются на телефоне. Местоположение отправляется только для поиска мечетей рядом и никогда не сохраняется.',
  'onboarding.prayer.change': 'Изменить',
  'onboarding.prayer.locationOff': 'Геолокация выключена, поэтому выберите свой город.',
  'onboarding.prayer.useLocation': 'Определить моё место',
  'onboarding.prayer.chooseCity': 'Выбрать город',

  'onboarding.alerts.title': 'Не пропускайте намаз',
  'onboarding.alerts.subtitle': 'Азан к каждому намазу. Это можно изменить в любой момент.',
  'onboarding.alerts.allPrayers': 'Все пять ежедневных намазов',
  'onboarding.alerts.somePrayers': 'Намазов: {count} из пяти',
  'onboarding.alerts.preAlert': 'Напоминание за {minutes} мин',
  'onboarding.alerts.noPreAlert': 'Без заблаговременного напоминания',
  'onboarding.alerts.defaultSound': 'Азан',
  'onboarding.alerts.on': 'Напоминания о намазе включены',
  'onboarding.alerts.onNoPlace': 'Напоминания включены. Укажите место, чтобы рассчитать время.',
  'onboarding.alerts.openSettings': 'Разрешите уведомления в Настройках',
  'onboarding.alerts.turnOn': 'Включить напоминания о намазе',
  'onboarding.alerts.badge': '{minutes} мин',

  'onboarding.widgets.title': 'Держите на главном экране',
  'onboarding.widgets.subtitle': 'Ближайший намаз и аят дня — с одного взгляда.',
  'onboarding.widgets.nextPrayer': 'Ближайший намаз',
  'onboarding.widgets.verseOfDay': 'Аят дня',
  'onboarding.widgets.addNextPrayer': 'Добавить «Ближайший намаз»',
  'onboarding.widgets.addVerse': 'Добавить «Аят дня»',
  'onboarding.widgets.howHold': 'Нажмите и удерживайте пустое место на главном экране',
  'onboarding.widgets.howAndroidTap': 'Нажмите «Виджеты»',
  'onboarding.widgets.howAndroidFind': 'Найдите Rattil Quran и перетащите виджет',
  'onboarding.widgets.howIosEdit': 'Нажмите «Изменить», затем «Добавить виджет»',
  'onboarding.widgets.howIosSearch': 'Найдите Rattil и выберите виджет',

  'onboarding.ready.title': 'Всё готово',
  'onboarding.ready.basmalaLabel': 'Бисмилляхи-р-Рахмани-р-Рахим',
  'onboarding.ready.note': 'Начните с именем Аллаха. Ваше место сохранится, где бы вы ни остановились.',
  'onboarding.language.title': 'Выберите язык',
} satisfies Record<keyof typeof en, string>;
