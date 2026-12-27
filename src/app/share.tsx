import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { captureRef } from 'react-native-view-shot';

import { DEFAULT_RECITER, findReciter, preferredReciterId } from '@/audio/reciters';
import { Icon, type IconName } from '@/components/icon';
import { LogoMark } from '@/components/logo-mark';
import { CARD_BACKGROUNDS, cardBackground, shareBackground, shareLogo, SWATCH_EDGE } from '@/components/share/backgrounds';
import { CardBackground } from '@/components/share/card-background';
import { ThemedText } from '@/components/themed-text';
import { Chip, IconButton, Txt, Type } from '@/components/ui';
import { Colors, Manrope } from '@/constants/theme';
import { TOTAL_PAGES } from '@/data/quran-db';
import { translationById } from '@/data/translations';
import { useTheme } from '@/hooks/use-theme';
import { useVerseDetail } from '@/hooks/use-translation';
import { useT } from '@/i18n';
import { verseShareText } from '@/screens/reader/verse-sheet';
import { pageFontFamily, usePageFont } from '@/utils/page-fonts';
import { translationId } from '@/utils/reader-prefs';

type Format = 'post' | 'story';
type Kind = 'image' | 'video';
/** Height over width. The card keeps this shape and only grows taller when a long verse needs it. */
const RATIO: Record<Format, number> = { post: 5 / 4, story: 16 / 9 };
const WIDTH: Record<Format, number> = { post: 272, story: 228 };
const VIDEO_WIDTH = 200;

/** Smaller type for longer verses, so most fit the card; anything longer grows the card. */
const tier = (n: number, steps: [number, number][], last: number) => steps.find(([max]) => n <= max)?.[1] ?? last;
const glyphSize = (count: number) => tier(count, [[8, 26], [20, 22], [45, 18], [100, 15]], 13);
const meaningSize = (chars: number) => tier(chars, [[120, 13], [300, 12], [600, 11]], 10);

/** ShareImage / ShareVideo boards: `/share?key=67:1`. The image is made on the phone, nothing uploaded. */
export default function ShareRoute() {
  const { key } = useLocalSearchParams<{ key?: string }>();
  if (!key || !/^\d{1,3}:\d{1,3}$/.test(key)) return null;
  return <ShareScreen verseKey={key} />;
}

function ShareScreen({ verseKey }: { verseKey: string }) {
  const colors = useTheme();
  const insets = useSafeAreaInsets();
  const { t } = useT();
  const verse = useVerseDetail(verseKey);
  const background = shareBackground.useValue();
  const logo = shareLogo.useValue();
  const reciterId = preferredReciterId.useValue();
  const reciter = findReciter(reciterId) ?? DEFAULT_RECITER;
  const rtl = translationById(translationId.useValue()).rtl ?? false;
  const card = useRef<View>(null);
  const [kind, setKind] = useState<Kind>('image');
  const [format, setFormat] = useState<Format>('post');
  const [arabicOnly, setArabicOnly] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  // The verse is drawn in the mushaf's own page fonts; a verse can cross onto the next page.
  const firstPage = verse.glyphs[0]?.page ?? verse.page;
  const font = usePageFont(firstPage);
  const nextFont = usePageFont(Math.min(firstPage + 1, TOTAL_PAGES));
  const crosses = verse.glyphs.some((g) => g.page !== firstPage);
  const fontsReady = font.state === 'ready' && (!crosses || nextFont.state === 'ready');

  const video = kind === 'video';
  const shape: Format = video ? 'story' : format;
  const width = video ? VIDEO_WIDTH : WIDTH[format];
  const bg = cardBackground(background);
  const fg = bg.tone === 'dark' ? Colors.dark.text : Colors.light.text;
  const showMeaning = !arabicOnly && !!verse.translation;
  const reference = `${verse.surah.name} ${verse.key}`;
  const gSize = glyphSize(verse.glyphs.length) * (video ? 0.85 : 1);
  const mSize = meaningSize(verse.translation.length) * (video ? 0.85 : 1);

  const capture = () => captureRef(card, { format: 'png', quality: 1, result: 'tmpfile', fileName: `rattil-${verse.key.replace(':', '-')}` });

  /** Runs one action with the buttons disabled; a failure shows one message under the card. */
  const run = async (action: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    setNotice(null);
    try {
      await action();
    } catch (error) {
      if (__DEV__) console.warn('share failed', error);
      setNotice(t('read.share.failed'));
    } finally {
      setBusy(false);
    }
  };

  // Photos access needs expo-media-library, which isn't in this build: Save opens the share
  // sheet, whose "Save Image" puts it in Photos.
  const shareImage = () =>
    run(async () => {
      await Sharing.shareAsync(await capture(), { mimeType: 'image/png', UTI: 'public.png', dialogTitle: reference });
    });

  const copy = () =>
    run(async () => {
      await Clipboard.setStringAsync(arabicOnly ? `${verse.text}\n\n— ${reference}` : verseShareText(verse));
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setNotice(t('read.share.copied'));
    });

  return (
    <View style={[styles.screen, { backgroundColor: colors.background, paddingTop: insets.top, paddingBottom: insets.bottom + 8 }]}>
      <View style={styles.header}>
        <IconButton icon="close" label={t('common.close')} onPress={() => router.back()} />
        <View accessibilityRole="tablist" accessibilityLabel={t('read.share.as')} style={styles.kinds}>
          <Chip label={t('read.share.image')} selected={!video} onPress={() => setKind('image')} />
          <Chip label={t('read.share.video')} selected={video} onPress={() => setKind('video')} />
        </View>
        <View style={{ width: 44 }} />
      </View>

      <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {/* The frame rounds the preview; the captured card inside stays square, so the image has no clear corners. */}
        <View style={[styles.frame, bg.tone === 'light' && { borderWidth: 1, borderColor: SWATCH_EDGE }]}>
          <View
            ref={card}
            collapsable={false}
            accessibilityLabel={t('read.share.preview')}
            style={[styles.card, { width, minHeight: width * RATIO[shape] }]}>
            <CardBackground id={background} />
            <View style={styles.cardBody}>
              {fontsReady ? (
                <View style={[styles.glyphs, { columnGap: gSize * 0.2 }]} accessible accessibilityLabel={verse.text} accessibilityLanguage="ar">
                  {verse.glyphs.map((g, i) => (
                    <Text key={i} style={{ color: fg, fontFamily: pageFontFamily(g.page), fontSize: gSize, lineHeight: gSize * 1.9 }}>
                      {g.code}
                    </Text>
                  ))}
                </View>
              ) : (
                <ActivityIndicator color={fg} />
              )}
              {showMeaning ? (
                <Text
                  style={[
                    styles.meaning,
                    { color: fg, fontSize: mSize, lineHeight: Math.round(mSize * 1.45) },
                    rtl && { writingDirection: 'rtl' },
                  ]}>
                  {verse.translation}
                </Text>
              ) : null}
              <Text style={[styles.reference, { color: fg }]}>{reference}</Text>
            </View>
            {logo ? (
              <View style={styles.brand}>
                <LogoMark height={13} color={fg} />
                <Text style={[styles.brandText, { color: fg }]}>{t('menu.appName')}</Text>
              </View>
            ) : null}
          </View>
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.swatchScroll} contentContainerStyle={styles.swatches}>
          <View accessibilityRole="radiogroup" accessibilityLabel={t('read.share.background')} style={styles.swatchRow}>
            {CARD_BACKGROUNDS.map((b) => (
              <Pressable
                key={b.id}
                accessibilityRole="radio"
                accessibilityLabel={t(b.label)}
                accessibilityState={{ checked: background === b.id }}
                onPress={() => shareBackground.set(b.id)}
                style={[styles.ring, { borderColor: background === b.id ? colors.text : 'transparent' }]}>
                <View style={[styles.swatch, b.tone === 'light' && { borderWidth: 1, borderColor: SWATCH_EDGE }]}>
                  <CardBackground id={b.id} />
                </View>
              </Pressable>
            ))}
          </View>
        </ScrollView>

        <View style={styles.chips}>
          {!video ? (
            <>
              <Chip label={t('read.share.post')} selected={format === 'post'} onPress={() => setFormat('post')} />
              <Chip label={t('read.share.story')} selected={format === 'story'} onPress={() => setFormat('story')} />
            </>
          ) : null}
          {verse.translation ? <Chip label={t('read.share.arabicOnly')} selected={arabicOnly} onPress={() => setArabicOnly((v) => !v)} /> : null}
          <Chip label={t('read.share.logo')} selected={logo} onPress={() => shareLogo.set(!logo)} />
        </View>

        {video ? (
          <View style={[styles.info, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <InfoRow label={t('read.share.recitation')} value={reciter.name} divider />
            <InfoRow label={t('read.share.wordsLight')} value={reciter.timed ? t('read.share.on') : t('read.share.stillCard')} />
          </View>
        ) : null}

        {video || notice ? (
          <Txt kind="caption" muted style={{ textAlign: 'center' }}>
            {video ? t('read.share.videoSoon') : notice}
          </Txt>
        ) : null}
      </ScrollView>

      <View style={styles.targets}>
        {video ? (
          <Target icon="more" label={t('read.share.more')} disabled onPress={() => {}} />
        ) : (
          <>
            <Target icon="download" label={t('read.share.save')} disabled={busy || !fontsReady} onPress={shareImage} />
            <Target icon="copy" label={t('read.share.copy')} disabled={busy} onPress={copy} />
            <Target icon="more" label={t('read.share.more')} disabled={busy || !fontsReady} onPress={shareImage} />
          </>
        )}
      </View>
    </View>
  );
}

function InfoRow({ label, value, divider = false }: { label: string; value: string; divider?: boolean }) {
  const colors = useTheme();
  return (
    <View style={[styles.infoRow, divider && { borderBottomWidth: 1, borderBottomColor: colors.border }]}>
      <Txt kind="small">{label}</Txt>
      <Txt kind="small" muted numberOfLines={1} style={{ flexShrink: 1, textAlign: 'right' }}>
        {value}
      </Txt>
    </View>
  );
}

function Target({ icon, label, disabled, onPress }: { icon: IconName; label: string; disabled: boolean; onPress: () => void }) {
  const colors = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.target,
        { backgroundColor: colors.surface, borderColor: colors.border },
        (pressed || disabled) && { opacity: 0.5 },
      ]}>
      <Icon name={icon} color={colors.text} size={20} />
      <ThemedText style={[Type.caption, { fontSize: 12, fontFamily: Manrope.medium }]}>{label}</ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 10, height: 44 },
  kinds: { flexDirection: 'row', gap: 6 },
  content: { alignItems: 'center', gap: 22, paddingHorizontal: 24, paddingTop: 22, paddingBottom: 24 },
  frame: { borderRadius: 22, overflow: 'hidden' },
  card: { paddingTop: 28, paddingHorizontal: 22, paddingBottom: 18, alignItems: 'center', gap: 16 },
  cardBody: { flexGrow: 1, justifyContent: 'center', gap: 14, alignSelf: 'stretch', alignItems: 'center' },
  // The verse's words run right to left in every language.
  glyphs: { direction: 'ltr', flexDirection: 'row-reverse', flexWrap: 'wrap', justifyContent: 'center' },
  meaning: { fontFamily: Manrope.medium, textAlign: 'center' },
  reference: { fontFamily: Manrope.regular, fontSize: 11, lineHeight: 14, opacity: 0.6, textAlign: 'center' },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 6, opacity: 0.8 },
  brandText: { fontFamily: Manrope.semibold, fontSize: 11 },
  swatchScroll: { flexGrow: 0, alignSelf: 'stretch' },
  swatches: { flexGrow: 1, justifyContent: 'center' },
  swatchRow: { flexDirection: 'row', gap: 4 },
  ring: { width: 42, height: 42, borderRadius: 21, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  swatch: { width: 34, height: 34, borderRadius: 17, overflow: 'hidden' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 },
  info: { alignSelf: 'stretch', borderRadius: 18, borderWidth: 1, paddingHorizontal: 16 },
  infoRow: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 16 },
  targets: { flexDirection: 'row', gap: 8, paddingHorizontal: 24 },
  target: { flex: 1, height: 72, borderRadius: 16, borderWidth: 1, alignItems: 'center', justifyContent: 'center', gap: 6 },
});
