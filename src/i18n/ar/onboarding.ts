import type en from '../en/onboarding';

export default {
  'onboarding.nav.getStarted': 'لنبدأ',
  'onboarding.nav.continue': 'متابعة',
  'onboarding.nav.begin': 'ابدأ القراءة',
  'onboarding.nav.skip': 'تخطٍّ',
  'onboarding.nav.skipLabel': 'تخطّي المقدمة',
  'onboarding.nav.progress': 'الخطوة {step} من {total}',

  'onboarding.welcome.title': 'أهلًا بك',
  'onboarding.welcome.subtitle':
    'اقرأ مصحف المدينة، واستمع إلى كبار القرّاء، وأدِّ كل صلاة في وقتها، في مكان واحد هادئ.',

  'onboarding.reading.title': 'كيف تحب أن تقرأ؟',
  'onboarding.reading.subtitle': 'يمكنك تغيير ذلك متى شئت من تبويب القرآن.',
  'onboarding.reading.preview': 'معاينة {mode}',

  'onboarding.translation.title': 'اختر ترجمة',
  'onboarding.translation.subtitle': '{count} ترجمة بـ{languages} لغة. تُنزَّل مرة واحدة، ثم تعمل دون اتصال.',
  'onboarding.translation.downloading': 'جارٍ التنزيل…',
  'onboarding.translation.ready': 'جاهزة دون اتصال',

  'onboarding.reciter.title': 'اختر قارئك',
  'onboarding.reciter.subtitle': 'اضغط تشغيل لتسمع الفاتحة، وستتابع صفحة المصحف التلاوة معك.',
  'onboarding.reciter.stop': 'إيقاف {name}',
  'onboarding.reciter.play': 'تشغيل مقطع بصوت {name}',

  'onboarding.prayer.title': 'مواقيت الصلاة أينما كنت',
  'onboarding.prayer.subtitle': 'تُحسب مواقيت الصلاة والقبلة على هاتفك. لا يُرسَل موقعك إلا للبحث عن المساجد القريبة، ولا يُحفظ أبدًا.',
  'onboarding.prayer.change': 'تغيير',
  'onboarding.prayer.locationOff': 'خدمة الموقع متوقفة، فاختر مدينتك بدلًا من ذلك.',
  'onboarding.prayer.useLocation': 'استخدم موقعي',
  'onboarding.prayer.chooseCity': 'اختر مدينة',

  'onboarding.alerts.title': 'لا تفوّتك صلاة',
  'onboarding.alerts.subtitle': 'أذان عند كل صلاة، ويمكنك تغييره متى شئت.',
  'onboarding.alerts.allPrayers': 'الصلوات الخمس كلها',
  'onboarding.alerts.somePrayers': '{count} من الصلوات الخمس',
  'onboarding.alerts.preAlert': 'تذكير قبلها بـ{minutes} دقيقة',
  'onboarding.alerts.noPreAlert': 'دون تذكير مسبق',
  'onboarding.alerts.defaultSound': 'الأذان',
  'onboarding.alerts.on': 'تنبيهات الصلاة مفعّلة',
  'onboarding.alerts.onNoPlace': 'التنبيهات مفعّلة. حدّد مكانك لضبط مواعيدها.',
  'onboarding.alerts.openSettings': 'اسمح بالإشعارات من الإعدادات',
  'onboarding.alerts.turnOn': 'فعّل تنبيهات الصلاة',
  'onboarding.alerts.badge': '{minutes} د',

  'onboarding.widgets.title': 'أبقِه على شاشتك الرئيسية',
  'onboarding.widgets.subtitle': 'الصلاة القادمة وآية كل يوم، بنظرة واحدة.',
  'onboarding.widgets.nextPrayer': 'الصلاة القادمة',
  'onboarding.widgets.verseOfDay': 'آية اليوم',
  'onboarding.widgets.addNextPrayer': 'أضف أداة الصلاة القادمة',
  'onboarding.widgets.addVerse': 'أضف أداة آية اليوم',
  'onboarding.widgets.howHold': 'المس مطولًا مكانًا فارغًا في شاشتك الرئيسية',
  'onboarding.widgets.howAndroidTap': 'اضغط «الأدوات»',
  'onboarding.widgets.howAndroidFind': 'ابحث عن Rattil Quran واسحب إحدى أدواته',
  'onboarding.widgets.howIosEdit': 'اضغط «تعديل»، ثم «إضافة أداة»',
  'onboarding.widgets.howIosSearch': 'ابحث عن Rattil واختر أداة',

  'onboarding.ready.title': 'كل شيء جاهز',
  'onboarding.ready.basmalaLabel': 'بسم الله الرحمن الرحيم',
  'onboarding.ready.note': 'ابدأ باسم الله. وسيُحفظ موضعك أينما توقفت.',
  'onboarding.language.title': 'اختر لغتك',
} satisfies Record<keyof typeof en, string>;
