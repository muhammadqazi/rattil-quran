import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, type IconName } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { Chip, CircleButton, IconButton, Txt, Type } from '@/components/ui';
import { Manrope, MaxContentWidth } from '@/constants/theme';
import type { VerseDetail } from '@/data/quran-db';
import { preferredTafsir, TAFSIRS, useTafsir, type TafsirId } from '@/data/tafsir';
import { getNote, saveNote } from '@/data/user-db';
import { useTheme } from '@/hooks/use-theme';
import { useVerseDetail } from '@/hooks/use-translation';
import { useT } from '@/i18n';
import { toArabicDigits } from '@/utils/arabic-digits';
import { pageFontFamily } from '@/utils/page-fonts';

/** Plain-text form of a verse for copying and sharing. */
export function verseShareText(v: VerseDetail & { translationName?: string }) {
  return `${v.text} ﴿${toArabicDigits(v.ayah)}﴾\n\n${v.translation}\n\n— ${v.surah.name} ${v.key} (${v.translationName ?? 'Pickthall'})`;
}

/** Opens the share screen for a verse. */
export const openShare = (verseKey: string) => router.push({ pathname: '/share', params: { key: verseKey } });

/**
 * VerseSheet board: press and hold a verse. The verse, its meaning, Play / Copy / Share / Note,
 * then the tafsir from the reader's chosen book (an excerpt, with "Read the full tafsir").
 */
export function VerseSheet({
  verseKey,
  onClose,
  onPlay,
}: {
  verseKey: string | null;
  onClose: () => void;
  /** Plays the recitation from this verse; omitted where audio isn't available. */
  onPlay?: (verseKey: string) => void;
}) {
  const colors = useTheme();
  const { t } = useT();
  const insets = useSafeAreaInsets();

  return (
    <Modal visible={verseKey !== null} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior="padding" style={styles.fill}>
        <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel={t('reader.verse.close')} />
        <View
          style={[
            styles.sheet,
            { backgroundColor: colors.surface, borderColor: colors.border, paddingBottom: insets.bottom + 8 },
          ]}>
          <View style={[styles.grabber, { backgroundColor: colors.border }]} />
          {verseKey ? <VerseSheetBody key={verseKey} verseKey={verseKey} onClose={onClose} onPlay={onPlay} /> : null}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function VerseSheetBody({
  verseKey,
  onClose,
  onPlay,
}: {
  verseKey: string;
  onClose: () => void;
  onPlay?: (verseKey: string) => void;
}) {
  const colors = useTheme();
  const { t } = useT();
  const verse = useVerseDetail(verseKey);
  const [savedNote, setSavedNote] = useState(() => getNote(verseKey));
  const [draft, setDraft] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [books, setBooks] = useState(false);
  const tafsirId = preferredTafsir.useValue();
  const tafsirName = TAFSIRS.find((b) => b.id === tafsirId)?.name ?? '';

  const copy = async () => {
    await Clipboard.setStringAsync(verseShareText(verse));
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setCopied(true);
  };

  const commitNote = () => {
    if (draft === null) return;
    saveNote(verseKey, draft);
    setSavedNote(draft.trim());
    setDraft(null);
  };

  const actions: { icon: IconName; label: string; onPress: () => void; primary?: boolean; active?: boolean }[] = [
    ...(onPlay ? [{ icon: 'play' as const, label: t('reader.verse.play'), onPress: () => onPlay(verseKey), primary: true }] : []),
    { icon: copied ? 'check' : 'copy', label: copied ? t('reader.verse.copied') : t('reader.verse.copy'), onPress: copy },
    {
      icon: 'share',
      label: t('reader.verse.share'),
      onPress: () => {
        onClose();
        openShare(verseKey);
      },
    },
    {
      icon: 'type',
      label: savedNote ? t('reader.verse.editNote') : t('reader.verse.note'),
      onPress: () => setDraft(savedNote),
      active: !!savedNote,
    },
  ];

  return (
    <>
      <View style={styles.header}>
        <Txt kind="caption" muted style={{ flex: 1 }}>
          {t('reader.verse.meta', { key: verse.key, page: verse.page, juz: verse.juz })}
        </Txt>
        <IconButton icon="close" size={20} label={t('reader.verse.closeButton')} onPress={onClose} />
      </View>

      <ScrollView style={styles.scroll} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <View style={styles.glyphs} accessible accessibilityLabel={verse.text} accessibilityLanguage="ar">
          {verse.glyphs.map((g, i) => (
            <ThemedText key={i} style={[styles.glyph, { fontFamily: pageFontFamily(g.page), color: colors.pageText }]}>
              {g.code}
            </ThemedText>
          ))}
        </View>

        <ThemedText style={[Type.body, styles.translation]}>{verse.translation}</ThemedText>

        <View style={styles.actions}>
          {actions.map((a) => (
            <View key={a.icon} style={styles.action}>
              <CircleButton icon={a.icon} label={a.label} primary={a.primary} active={a.active} onPress={a.onPress} />
              <ThemedText numberOfLines={1} style={[Type.tiny, styles.actionLabel]}>
                {a.label}
              </ThemedText>
            </View>
          ))}
        </View>

        {draft !== null ? (
          <View style={[styles.noteBox, { borderColor: colors.border, backgroundColor: colors.background }]}>
            <TextInput
              value={draft}
              onChangeText={setDraft}
              placeholder={t('reader.verse.notePlaceholder')}
              placeholderTextColor={colors.textTertiary}
              multiline
              autoFocus
              style={[styles.noteInput, { color: colors.text }]}
            />
            <View style={styles.noteButtons}>
              <Chip label={t('reader.cancel')} onPress={() => setDraft(null)} />
              <Chip label={t('reader.verse.save')} selected onPress={commitNote} />
            </View>
          </View>
        ) : savedNote ? (
          <Pressable onPress={() => setDraft(savedNote)} style={[styles.noteBox, { borderColor: colors.border }]}>
            <Txt kind="caption" muted>
              {t('reader.verse.myNote')}
            </Txt>
            <Txt>{savedNote}</Txt>
          </Pressable>
        ) : null}

        <View style={[styles.tafsirHead, { borderTopColor: colors.border }]}>
          <Txt kind="label">{t('reader.verse.tafsir')}</Txt>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: books }}
            onPress={() => setBooks((b) => !b)}
            style={({ pressed }) => [styles.bookChip, { borderColor: colors.border }, pressed && { opacity: 0.6 }]}>
            <ThemedText numberOfLines={1} style={[Type.caption, { flexShrink: 1 }]}>
              {tafsirName}
            </ThemedText>
            <Icon name="forward" size={14} color={colors.text} />
          </Pressable>
        </View>
        {books ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.books}>
            {TAFSIRS.map((b) => (
              <Chip
                key={b.id}
                label={b.name}
                selected={b.id === tafsirId}
                onPress={() => {
                  preferredTafsir.set(b.id);
                  setBooks(false);
                }}
              />
            ))}
          </ScrollView>
        ) : null}
        <TafsirText id={tafsirId} verseKey={verseKey} />
      </ScrollView>
    </>
  );
}

/** How much of the tafsir shows before "Read the full tafsir". */
const EXCERPT_CHARS = 420;

function TafsirText({ id, verseKey }: { id: TafsirId; verseKey: string }) {
  const colors = useTheme();
  const { t } = useT();
  const tafsir = useTafsir(id, verseKey);
  const [full, setFull] = useState(false);

  if (tafsir.status === 'loading') return <ActivityIndicator color={colors.textSecondary} style={styles.tafsirState} />;
  if (tafsir.status === 'error') {
    return (
      <Pressable onPress={tafsir.retry} style={styles.tafsirState} accessibilityRole="button">
        <Txt kind="small" muted style={{ textAlign: 'center' }}>
          {t('reader.verse.tafsirOffline')}
        </Txt>
      </Pressable>
    );
  }
  if (!tafsir.blocks.length) {
    return (
      <Txt kind="small" muted style={styles.tafsirState}>
        {t('reader.verse.tafsirNone')}
      </Txt>
    );
  }

  // The excerpt: whole blocks until about EXCERPT_CHARS, never cutting a block.
  let shown = tafsir.blocks;
  if (!full) {
    let total = 0;
    shown = [];
    for (const b of tafsir.blocks) {
      if (shown.length && total + b.text.length > EXCERPT_CHARS) break;
      shown.push(b);
      total += b.text.length;
    }
  }
  const more = shown.length < tafsir.blocks.length;

  return (
    <View style={styles.tafsir}>
      {shown.map((b, i) => (
        <ThemedText
          key={i}
          style={[
            b.type === 'heading' ? Type.label : styles.tafsirText,
            b.type === 'text' && { color: colors.textSecondary },
            b.arabic && styles.arabicText,
          ]}>
          {b.text}
        </ThemedText>
      ))}
      {more ? (
        <Pressable accessibilityRole="button" onPress={() => setFull(true)} hitSlop={8}>
          <ThemedText style={[Type.small, { fontFamily: Manrope.semibold }]}>{t('read.tafsir.readFull')}</ThemedText>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0, 0, 0, 0.55)' },
  sheet: {
    maxHeight: '88%',
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderWidth: 1,
    borderBottomWidth: 0,
    paddingTop: 8,
  },
  grabber: { alignSelf: 'center', width: 36, height: 5, borderRadius: 3 },
  header: { flexDirection: 'row', alignItems: 'center', paddingStart: 20, paddingEnd: 8, marginTop: 4 },
  scroll: { flexGrow: 0 },
  content: { paddingHorizontal: 20, paddingBottom: 24 },
  // The verse's words run right to left in every language.
  glyphs: { direction: 'ltr', flexDirection: 'row-reverse', flexWrap: 'wrap', rowGap: 2, marginTop: 6 },
  glyph: { fontSize: 24, lineHeight: 50 },
  translation: { marginTop: 8 },
  actions: { flexDirection: 'row', marginTop: 18 },
  action: { flex: 1, alignItems: 'center', gap: 6 },
  actionLabel: { fontSize: 12, fontFamily: Manrope.medium },
  noteBox: { borderWidth: 1, borderRadius: 16, padding: 14, gap: 6, marginTop: 16 },
  noteInput: { fontFamily: Manrope.regular, minHeight: 72, fontSize: 15, lineHeight: 22, textAlignVertical: 'top' },
  noteButtons: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8 },
  tafsirHead: { marginTop: 20, paddingTop: 16, borderTopWidth: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  bookChip: { height: 32, paddingHorizontal: 12, borderRadius: 16, borderWidth: 1, flexDirection: 'row', alignItems: 'center', gap: 4, flexShrink: 1 },
  books: { gap: 8, paddingTop: 12 },
  tafsir: { gap: 10, marginTop: 10 },
  tafsirText: { fontFamily: Manrope.regular, fontSize: 14, lineHeight: 22 },
  arabicText: { fontFamily: undefined, fontSize: 19, lineHeight: 34, textAlign: 'right', writingDirection: 'rtl' },
  tafsirState: { paddingVertical: 24, alignItems: 'center' },
});
