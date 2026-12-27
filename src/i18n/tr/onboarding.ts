import type en from '../en/onboarding';

export default {
  'onboarding.nav.getStarted': 'Başlayalım',
  'onboarding.nav.continue': 'Devam',
  'onboarding.nav.begin': 'Okumaya başla',
  'onboarding.nav.skip': 'Geç',
  'onboarding.nav.skipLabel': 'Tanıtımı geç',
  'onboarding.nav.progress': 'Adım {step}/{total}',

  'onboarding.welcome.title': 'Hoş geldiniz',
  'onboarding.welcome.subtitle':
    'Medine mushafını okuyun, büyük kârileri dinleyin ve her namazı vaktinde kılın; hepsi tek ve huzurlu bir yerde.',

  'onboarding.reading.title': 'Nasıl okumak istersiniz?',
  'onboarding.reading.subtitle': 'Kur’an sekmesinden dilediğiniz zaman değiştirebilirsiniz.',
  'onboarding.reading.preview': 'Önizleme: {mode}',

  'onboarding.translation.title': 'Bir meal seçin',
  'onboarding.translation.subtitle': '{languages} dilde {count} meal. Bir kez indirilir, sonra çevrimdışı çalışır.',
  'onboarding.translation.downloading': 'İndiriliyor…',
  'onboarding.translation.ready': 'Çevrimdışı hazır',

  'onboarding.reciter.title': 'Kârinizi seçin',
  'onboarding.reciter.subtitle': 'Fâtiha’yı dinlemek için oynata dokunun. Kâri okurken mushaf da onu takip eder.',
  'onboarding.reciter.stop': 'Durdur: {name}',
  'onboarding.reciter.play': 'Örnek dinle: {name}',

  'onboarding.prayer.title': 'Her yerde namaz vakitleri',
  'onboarding.prayer.subtitle': 'Namaz vakitleri ve kıble telefonunuzda hesaplanır. Konumunuz yalnızca yakındaki camileri bulmak için gönderilir ve asla saklanmaz.',
  'onboarding.prayer.change': 'Değiştir',
  'onboarding.prayer.locationOff': 'Konum kapalı; bunun yerine şehrinizi seçin.',
  'onboarding.prayer.useLocation': 'Konumumu kullan',
  'onboarding.prayer.chooseCity': 'Şehir seçin',

  'onboarding.alerts.title': 'Hiçbir namazı kaçırmayın',
  'onboarding.alerts.subtitle': 'Her namaz vaktinde ezan. Dilediğiniz zaman değiştirin.',
  'onboarding.alerts.allPrayers': 'Beş vakit namazın tamamı',
  'onboarding.alerts.somePrayers': 'Beş vakitten {count} tanesi',
  'onboarding.alerts.preAlert': '{minutes} dakika önce hatırlatma',
  'onboarding.alerts.noPreAlert': 'Önceden hatırlatma yok',
  'onboarding.alerts.defaultSound': 'Ezan',
  'onboarding.alerts.on': 'Namaz bildirimleri açık',
  'onboarding.alerts.onNoPlace': 'Bildirimler açık. Vakitler için bir konum belirleyin.',
  'onboarding.alerts.openSettings': 'Ayarlar’dan bildirimlere izin verin',
  'onboarding.alerts.turnOn': 'Namaz bildirimlerini aç',
  'onboarding.alerts.badge': '{minutes} dk',

  'onboarding.widgets.title': 'Ana ekranınızda bulunsun',
  'onboarding.widgets.subtitle': 'Sıradaki namaz ve günün ayeti, bir bakışta.',
  'onboarding.widgets.nextPrayer': 'Sıradaki namaz',
  'onboarding.widgets.verseOfDay': 'Günün ayeti',
  'onboarding.widgets.addNextPrayer': 'Sıradaki namazı ekle',
  'onboarding.widgets.addVerse': 'Günün ayetini ekle',
  'onboarding.widgets.howHold': 'Ana ekranınızda boş bir yere dokunup basılı tutun',
  'onboarding.widgets.howAndroidTap': 'Widget’lar’a dokunun',
  'onboarding.widgets.howAndroidFind': 'Rattil Quran’ı bulun ve bir widget’ı sürükleyin',
  'onboarding.widgets.howIosEdit': 'Düzenle’ye, ardından Widget Ekle’ye dokunun',
  'onboarding.widgets.howIosSearch': 'Rattil’i arayın ve bir widget seçin',

  'onboarding.ready.title': 'Her şey hazır',
  'onboarding.ready.basmalaLabel': 'Bismillahirrahmanirrahim',
  'onboarding.ready.note': 'Allah’ın adıyla başlayın. Nerede bırakırsanız kaldığınız yer saklanır.',
  'onboarding.language.title': 'Dilinizi seçin',
} satisfies Record<keyof typeof en, string>;
