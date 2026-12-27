import type en from '../en/onboarding';

export default {
  'onboarding.nav.getStarted': 'Mulai',
  'onboarding.nav.continue': 'Lanjut',
  'onboarding.nav.begin': 'Mulai membaca',
  'onboarding.nav.skip': 'Lewati',
  'onboarding.nav.skipLabel': 'Lewati perkenalan',
  'onboarding.nav.progress': 'Langkah {step} dari {total}',

  'onboarding.welcome.title': 'Selamat datang',
  'onboarding.welcome.subtitle':
    'Baca mushaf Madinah, dengarkan para qari terkemuka, dan jaga setiap salat tepat waktu, dalam satu tempat yang tenang.',

  'onboarding.reading.title': 'Bagaimana Anda ingin membaca?',
  'onboarding.reading.subtitle': 'Bisa diubah kapan saja dari tab Al-Qur’an.',
  'onboarding.reading.preview': 'Pratinjau {mode}',

  'onboarding.translation.title': 'Pilih terjemahan',
  'onboarding.translation.subtitle': '{count} terjemahan dalam {languages} bahasa. Cukup diunduh sekali, lalu bisa offline.',
  'onboarding.translation.downloading': 'Mengunduh…',
  'onboarding.translation.ready': 'Siap offline',

  'onboarding.reciter.title': 'Pilih qari Anda',
  'onboarding.reciter.subtitle': 'Ketuk putar untuk mendengarkan Al-Fatihah. Mushaf mengikuti bacaan sang qari.',
  'onboarding.reciter.stop': 'Hentikan {name}',
  'onboarding.reciter.play': 'Putar contoh bacaan {name}',

  'onboarding.prayer.title': 'Jadwal salat, di mana saja',
  'onboarding.prayer.subtitle': 'Jadwal salat dan arah kiblat dihitung di ponsel Anda. Lokasi Anda hanya dikirim untuk mencari masjid terdekat, dan tidak pernah disimpan.',
  'onboarding.prayer.change': 'Ubah',
  'onboarding.prayer.locationOff': 'Lokasi tidak aktif, jadi pilih kota Anda.',
  'onboarding.prayer.useLocation': 'Gunakan lokasi saya',
  'onboarding.prayer.chooseCity': 'Pilih kota',

  'onboarding.alerts.title': 'Jangan lewatkan satu salat pun',
  'onboarding.alerts.subtitle': 'Azan di setiap waktu salat. Bisa diubah kapan saja.',
  'onboarding.alerts.allPrayers': 'Kelima salat wajib',
  'onboarding.alerts.somePrayers': '{count} dari lima salat',
  'onboarding.alerts.preAlert': 'Pengingat {minutes} menit sebelumnya',
  'onboarding.alerts.noPreAlert': 'Tanpa pengingat awal',
  'onboarding.alerts.defaultSound': 'Azan',
  'onboarding.alerts.on': 'Pengingat salat aktif',
  'onboarding.alerts.onNoPlace': 'Pengingat aktif. Atur lokasi agar waktunya tepat.',
  'onboarding.alerts.openSettings': 'Izinkan notifikasi di Pengaturan',
  'onboarding.alerts.turnOn': 'Aktifkan pengingat salat',
  'onboarding.alerts.badge': '{minutes} mnt',

  'onboarding.widgets.title': 'Pasang di Layar Utama Anda',
  'onboarding.widgets.subtitle': 'Salat berikutnya dan satu ayat setiap hari, dalam sekali lihat.',
  'onboarding.widgets.nextPrayer': 'Salat berikutnya',
  'onboarding.widgets.verseOfDay': 'Ayat hari ini',
  'onboarding.widgets.addNextPrayer': 'Tambah Salat berikutnya',
  'onboarding.widgets.addVerse': 'Tambah Ayat hari ini',
  'onboarding.widgets.howHold': 'Sentuh dan tahan area kosong di Layar Utama Anda',
  'onboarding.widgets.howAndroidTap': 'Ketuk Widget',
  'onboarding.widgets.howAndroidFind': 'Cari Rattil Quran lalu seret widgetnya keluar',
  'onboarding.widgets.howIosEdit': 'Ketuk Edit, lalu Tambah Widget',
  'onboarding.widgets.howIosSearch': 'Cari Rattil lalu pilih widget',

  'onboarding.ready.title': 'Semua sudah siap',
  'onboarding.ready.basmalaLabel': 'Bismillahirrahmanirrahim',
  'onboarding.ready.note': 'Mulailah dengan nama Allah. Posisi bacaan Anda tersimpan di mana pun Anda berhenti.',
  'onboarding.language.title': 'Pilih bahasa Anda',
} satisfies Record<keyof typeof en, string>;
