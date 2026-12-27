import { Manrope_300Light } from '@expo-google-fonts/manrope/300Light';
import { Manrope_400Regular } from '@expo-google-fonts/manrope/400Regular';
import { Manrope_500Medium } from '@expo-google-fonts/manrope/500Medium';
import { Manrope_600SemiBold } from '@expo-google-fonts/manrope/600SemiBold';
import { Manrope_700Bold } from '@expo-google-fonts/manrope/700Bold';
import * as Notifications from 'expo-notifications';
import {
  DarkTheme,
  DefaultTheme,
  router,
  LocaleProvider,
  Stack,
  ThemeProvider,
  type Href,

} from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { SQLiteProvider, useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { AppState, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { setSurahTitleResolver } from '@/audio/player';
import { AnimatedSplash } from '@/components/animated-splash';
import { DialogHost } from '@/components/app-dialog';
import { SideDrawer } from '@/components/side-drawer';
import { DRAWER_ROUTES } from '@/constants/drawer';
import { Colors, Manrope } from '@/constants/theme';
import { getSurahs, initQuranDb, QURAN_DB_NAME, QURAN_DB_OPTIONS, QURAN_DB_SOURCE } from '@/data/quran-db';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { downloadTranslation, getTranslations, loadDownloadedTranslations, URDU_USMANI } from '@/data/translations';
import { appLanguage, LANGUAGE_INFO, t, useT } from '@/i18n';
import { followLanguage } from '@/i18n/choose';
import { translationId } from '@/utils/reader-prefs';
import { place, refreshDeviceLocation } from '@/tools/location';
import { prayerSettings } from '@/tools/prayer';
import { prayerCountdown, syncPrayerActivity, trackListening, updateListenWidget, updatePrayerWidget, updateVerseWidget } from '@/widgets/sync';
import { downloadWholeMushaf, mushafDownload, readyPage, registerDownloadedPages, useRegisteredFont } from '@/utils/page-fonts';
import { getLastReadPage } from '@/utils/reading-progress';
import { askForNotificationsOnce, rescheduleReminders, setDailyVersePicker } from '@/tools/reminders';
import { applyStoredAppearance } from '@/utils/appearance';
import { Onboarding } from '@/screens/onboarding';
import { ARABIC_UI_FONT, ARABIC_UI_FONT_BOLD, SALAWAT_FONT } from '@/components/themed-text';
import { onboardingDone, splashDone } from '@/utils/onboarding';

// Apply the saved appearance (dark by default) before anything renders.
applyStoredAppearance();

const SALAWAT_SOURCE = require('@/assets/fonts/Salawat.ttf');
const CAIRO_SOURCE = require('@/assets/fonts/Cairo-Regular.ttf');
const CAIRO_BOLD_SOURCE = require('@/assets/fonts/Cairo-Bold.ttf');

// Keep the native splash up until the animated splash has mounted.
SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const scheme = useColorScheme();
  const isDark = scheme === 'dark';
  // The ﷺ glyph: text drawn before its font is in place keeps the system glyph, so the first
  // screen waits for it (a 2.5 KB font, behind the splash).
  const salawatReady = useRegisteredFont(SALAWAT_FONT, SALAWAT_SOURCE);
  // Cairo for Arabic and Urdu: loaded at launch, waited for only when the app speaks one of them.
  const cairoReady = useRegisteredFont(ARABIC_UI_FONT, CAIRO_SOURCE);
  const cairoBoldReady = useRegisteredFont(ARABIC_UI_FONT_BOLD, CAIRO_BOLD_SOURCE);
  // Manrope for Latin text, bundled with the app: the first screen waits for it, behind the splash.
  const manropeReady = [
    useRegisteredFont(Manrope.light, Manrope_300Light),
    useRegisteredFont(Manrope.regular, Manrope_400Regular),
    useRegisteredFont(Manrope.medium, Manrope_500Medium),
    useRegisteredFont(Manrope.semibold, Manrope_600SemiBold),
    useRegisteredFont(Manrope.bold, Manrope_700Bold),
  ].every(Boolean);
  const colors = Colors[isDark ? 'dark' : 'light'];
  const base = isDark ? DarkTheme : DefaultTheme;
  const [showSplash, setShowSplash] = useState(true);
  // Arabic and Urdu mirror the whole layout. Set here rather than through I18nManager, so a new
  // language takes effect at once, with no restart.
  const { rtl } = useT();

  if (!salawatReady || !manropeReady || (LANGUAGE_INFO[appLanguage.get()].rtl && !(cairoReady && cairoBoldReady))) return null;
  return (
    <LocaleProvider direction={rtl ? 'rtl' : 'ltr'}>
    <View style={{ flex: 1, direction: rtl ? 'rtl' : 'ltr' }}>
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ThemeProvider
        value={{
          ...base,
          colors: {
            ...base.colors,
            primary: colors.accent,
            background: colors.background,
            card: colors.background,
            text: colors.text,
            border: colors.hairline,
          },
        }}>
        {/* The bundled offline Quran database; copied from the app bundle on first launch. */}
        <SQLiteProvider
          databaseName={QURAN_DB_NAME}
          assetSource={QURAN_DB_SOURCE}
          options={QURAN_DB_OPTIONS}
          onInit={initQuranDb}>
          <SideDrawer>
          <Stack
            screenOptions={{ headerShown: false, statusBarStyle: isDark ? 'light' : 'dark' }}>
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="settings" options={{ presentation: 'modal' }} />
            <Stack.Screen name="search" options={{ presentation: 'modal' }} />
            <Stack.Screen name="reading-settings" options={{ presentation: 'modal' }} />
            <Stack.Screen name="player" options={{ presentation: 'modal' }} />
            <Stack.Screen name="continue" options={{ animation: 'none' }} />
            <Stack.Screen name="play" options={{ animation: 'none' }} />
            <Stack.Screen name="credits" options={{ presentation: 'modal' }} />
            {/* The full-screen menu that replaced the tab bar and side drawer. */}
            <Stack.Screen name="menu" options={{ presentation: 'fullScreenModal', animation: 'fade' }} />
            {/* The drawer's pages replace one another, so there's no swipe back between them. */}
            {DRAWER_ROUTES.filter((r) => r.route !== '(tabs)').map((r) => (
              <Stack.Screen key={r.route} name={r.route} options={{ animation: 'fade', gestureEnabled: false }} />
            ))}
            {/* The reader lives outside the tabs so it can be fully immersive (no tab bar, no status bar). */}
            <Stack.Screen
              name="reader"
              options={{
                presentation: 'fullScreenModal',
                animation: 'fade',
                gestureEnabled: false,
                statusBarHidden: true,
                navigationBarHidden: true,
              }}
            />
          </Stack>
          </SideDrawer>
          <AppBridge />
          <WelcomeTour />
          <DialogHost />
        </SQLiteProvider>
        {showSplash ? (
          <AnimatedSplash
            onFinish={() => {
              setShowSplash(false);
              splashDone.set(true);
            }}
          />
        ) : null}
      </ThemeProvider>
    </GestureHandlerRootView>
    </View>
    </LocaleProvider>
  );
}

/**
 * First launch: the walkthrough waits under the splash, then takes over from it. It reads its
 * state from stores because SQLiteProvider is memoised and doesn't re-render its children.
 */
function WelcomeTour() {
  const welcomed = onboardingDone.useValue();
  const introDone = splashDone.useValue();
  return welcomed ? null : <Onboarding introDone={introDone} />;
}

/** Notification taps already acted on, so a reload doesn't replay them. */
const handledNotifications = new Set<string>();


/**
 * App-wide services that need the Quran database: surah names for the lock screen, the
 * daily-verse reminder, keeping reminders scheduled, and opening the screen a reminder points to.
 */
function AppBridge() {
  const db = useSQLiteContext();
  useEffect(() => {
    loadDownloadedTranslations();
    // Have the pages around where the reader left off ready before they tap Resume.
    readyPage(getLastReadPage(), 2000).then(() => registerDownloadedPages(getLastReadPage()));
    // When the whole mushaf finishes downloading, register the rest so nothing ever loads.
    const unsubDownload = mushafDownload.subscribe(() => {
      if (mushafDownload.get().state === 'done') registerDownloadedPages(getLastReadPage());
    });
    // Fetch the chosen translation (Mufti Taqi Usmani, English, by default) up front so the reader opens ready.
    downloadTranslation(db, translationId.get()).catch(() => {});
    // Mufti Taqi Usmani's Urdu is kept on the phone too, ready to switch to.
    downloadTranslation(db, URDU_USMANI).catch(() => {});
    const surahs = getSurahs(db);
    setSurahTitleResolver((n) => `${surahs[n - 1]?.name ?? t('common.surahN', { n })} · ${surahs[n - 1]?.nameArabic ?? ''}`);
    setDailyVersePicker((day) => {
      const v = db.getFirstSync<{ key: string; surah: number; page: number; text: string }>(
        `SELECT v.key, v.surah, v.page, t.text FROM verses v JOIN translations t ON t.verse_key = v.key
         ORDER BY v.surah, v.ayah LIMIT 1 OFFSET ?`,
        (day * 7919) % 6236,
      );
      // In the reader's chosen translation when it's on the phone (Pickthall otherwise).
      const local = v ? getTranslations(db, [v.key], translationId.get())[0]?.t : undefined;
      const name = v ? (appLanguage.get() === 'ar' ? surahs[v.surah - 1]?.nameArabic : surahs[v.surah - 1]?.name) : '';
      const text = local ?? v?.text ?? '';
      return {
        title: t('notify.verse.title', { surah: name ?? '', ref: v?.key ?? '' }),
        body: text.length > 180 ? `${text.slice(0, 177)}…` : text,
        page: v?.page ?? 1,
      };
    });
    // Prayer alerts are scheduled days ahead, so top them up (after checking whether the
    // reader has travelled) at launch and whenever the app returns to the foreground.
    // Home Screen widgets and the Lock Screen countdown follow the place and prayer settings.
    const refreshWidgets = () => {
      updatePrayerWidget(place.get(), prayerSettings.get());
      updateVerseWidget(db);
      updateListenWidget(db);
      syncPrayerActivity(place.get(), prayerSettings.get());
    };
    // The Listen widget follows what's playing.
    const untrackListening = trackListening(db);
    const unsubPlace = place.subscribe(refreshWidgets);
    // A new language: notifications, widgets and the Lock Screen countdown speak it from now on.
    const unsubLanguage = appLanguage.subscribe(() => {
      followLanguage(db);
      refreshWidgets();
      rescheduleReminders();
    });
    // The language may have changed before this ran (first launch, a new phone language).
    followLanguage(db);
    const unsubSettings = prayerSettings.subscribe(refreshWidgets);
    const unsubCountdown = prayerCountdown.subscribe(refreshWidgets);
    const refresh = () => {
      refreshDeviceLocation()
        .finally(() => {
          refreshWidgets();
          return rescheduleReminders();
        })
        .then(() => (place.get() && onboardingDone.get() ? askForNotificationsOnce() : false));
      // Keep the whole mushaf on the phone so every page opens instantly (resumes where it stopped).
      if (mushafDownload.get().state !== 'running' && mushafDownload.get().state !== 'done') downloadWholeMushaf();
    };
    refresh();
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh();
    });
    return () => {
      appState.remove();
      unsubDownload();
      unsubPlace();
      unsubLanguage();
      unsubSettings();
      unsubCountdown();
      untrackListening();
    };
  }, [db]);

  // Opening a reminder goes to its screen, whether it launched the app or arrived while open.
  useEffect(() => {
    let live = true;
    const open = (response: Notifications.NotificationResponse | null) => {
      const id = response?.notification.request.identifier;
      const url = response?.notification.request.content.data?.url;
      if (!id || handledNotifications.has(id) || typeof url !== 'string') return;
      handledNotifications.add(id);
      router.push(url as Href);
    };
    Notifications.getLastNotificationResponseAsync().then((r) => live && open(r));
    const sub = Notifications.addNotificationResponseReceivedListener(open);
    return () => {
      live = false;
      sub.remove();
    };
  }, []);
  return null;
}
