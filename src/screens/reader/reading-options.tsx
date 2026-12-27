import { useSQLiteContext } from 'expo-sqlite';
import { useMemo, useState, useSyncExternalStore } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Icon } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { Chip, IconButton, Segmented, Sheet, Txt, Type } from '@/components/ui';
import { Manrope } from '@/constants/theme';
import { PICKTHALL } from '@/data/quran-db';
import { preferredTafsir, TAFSIRS } from '@/data/tafsir';
import { deleteTranslation, downloadTranslation, TRANSLATIONS, translationById, translationState } from '@/data/translations';
import { useTheme } from '@/hooks/use-theme';
import { useT, type Key } from '@/i18n';
import {
  getAppearancePreference,
  setAppearancePreference,
  subscribeAppearance,
  type AppearancePreference,
} from '@/utils/appearance';
import {
  arabicSize,
  READING_MODES,
  readingMode,
  readingStyleChosen,
  translationId,
  translationSize,
  type ReadingMode,
  type TextSize,
} from '@/utils/reader-prefs';

type Page = 'main' | 'translations' | 'tafsir';

const SIZE_KEYS: { value: TextSize; key: Key }[] = [
  { value: 'small', key: 'reader.settings.small' },
  { value: 'medium', key: 'reader.settings.medium' },
  { value: 'large', key: 'reader.settings.large' },
];

const THEME_KEYS: { value: AppearancePreference; key: Key }[] = [
  { value: 'dark', key: 'reader.settings.dark' },
  { value: 'light', key: 'reader.settings.light' },
  { value: 'system', key: 'reader.settings.system' },
];

/** ReadingOptions board as a bottom sheet over the reader. */
export function ReadingOptionsSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  return (
    <Sheet visible={visible} onClose={onClose} maxHeight="90%">
      {visible ? <ReadingOptions onDone={onClose} /> : null}
    </Sheet>
  );
}

/**
 * How the Quran is shown: reading mode, translation, tafsir book, text sizes and theme.
 * The translation and tafsir rows open their lists in place (with a back button).
 */
export function ReadingOptions({ onDone }: { onDone: () => void }) {
  const [page, setPage] = useState<Page>('main');
  if (page === 'translations') return <TranslationsPicker onBack={() => setPage('main')} />;
  if (page === 'tafsir') return <TafsirPicker onBack={() => setPage('main')} />;
  return <OptionsMain onDone={onDone} open={setPage} />;
}

function OptionsMain({ onDone, open }: { onDone: () => void; open: (p: Page) => void }) {
  const colors = useTheme();
  const { t } = useT();
  const mode = readingMode.useValue();
  const tr = translationById(translationId.useValue());
  const tafsir = TAFSIRS.find((b) => b.id === preferredTafsir.useValue()) ?? TAFSIRS[0];
  const aSize = arabicSize.useValue();
  const tSize = translationSize.useValue();
  const appearance = useSyncExternalStore(subscribeAppearance, getAppearancePreference);
  const sizes = SIZE_KEYS.map((s) => ({ value: s.value, label: t(s.key) }));

  const chooseMode = (m: ReadingMode) => {
    readingMode.set(m);
    readingStyleChosen.set(true);
  };

  return (
    <View>
      <View style={styles.head}>
        <ThemedText accessibilityRole="header" style={styles.h2}>
          {t('reader.settings.title')}
        </ThemedText>
        <Pressable accessibilityRole="button" onPress={onDone} hitSlop={12}>
          <Txt kind="label">{t('reader.settings.done')}</Txt>
        </Pressable>
      </View>

      <Txt kind="caption" muted style={styles.section}>
        {t('reader.settings.howToRead')}
      </Txt>
      <View accessibilityRole="radiogroup">
        {READING_MODES.map((m) => {
          const on = m.key === mode;
          return (
            <Pressable
              key={m.key}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              onPress={() => chooseMode(m.key)}
              style={({ pressed }) => [styles.modeRow, { borderBottomColor: colors.border }, pressed && { opacity: 0.6 }]}>
              <View style={{ flex: 1, gap: 2 }}>
                <ThemedText style={[Type.label, !on && { fontFamily: Manrope.medium }]}>{m.title}</ThemedText>
                <Txt kind="caption" muted>
                  {m.subtitle}
                </Txt>
              </View>
              <Radio on={on} />
            </Pressable>
          );
        })}
      </View>

      <LinkRow label={t('reader.settings.translation')} value={tr.name} onPress={() => open('translations')} />
      <LinkRow label={t('reader.verse.tafsir')} value={tafsir.name} onPress={() => open('tafsir')} />

      <Txt kind="caption" muted style={[styles.section, { marginTop: 22 }]}>
        {t('reader.settings.textSize')}
      </Txt>
      <View style={{ gap: 8 }}>
        <View style={styles.sizeRow}>
          <Txt kind="small" style={styles.sizeLabel}>
            {t('reader.settings.arabic')}
          </Txt>
          <View style={{ flex: 1 }}>
            <Segmented options={sizes} value={aSize} onChange={arabicSize.set} height={32} />
          </View>
        </View>
        <View style={styles.sizeRow}>
          <Txt kind="small" style={styles.sizeLabel}>
            {t('reader.settings.translation')}
          </Txt>
          <View style={{ flex: 1 }}>
            <Segmented options={sizes} value={tSize} onChange={translationSize.set} height={32} />
          </View>
        </View>
      </View>

      <Txt kind="caption" muted style={[styles.section, { marginTop: 22 }]}>
        {t('reader.settings.theme')}
      </Txt>
      <Segmented
        options={THEME_KEYS.map((o) => ({ value: o.value, label: t(o.key) }))}
        value={appearance}
        onChange={setAppearancePreference}
        height={32}
      />
    </View>
  );
}

/** A filled ring when chosen, an empty one otherwise (drawn by the app, not a native radio). */
export function Radio({ on }: { on: boolean }) {
  const colors = useTheme();
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.radio, on ? { borderWidth: 7, borderColor: colors.text } : { borderWidth: 1.5, borderColor: colors.border }]}
    />
  );
}

function LinkRow({ label, value, onPress }: { label: string; value: string; onPress: () => void }) {
  const colors = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.linkRow, { borderBottomColor: colors.border }, pressed && { opacity: 0.6 }]}>
      <ThemedText style={[Type.body, { flex: 1, fontFamily: Manrope.medium }]}>{label}</ThemedText>
      <Txt kind="small" muted numberOfLines={1} style={{ flexShrink: 1 }}>
        {value}
      </Txt>
      <Icon name="forward" color={colors.textSecondary} size={16} />
    </Pressable>
  );
}

function SubHeader({ title, onBack }: { title: string; onBack: () => void }) {
  const { t } = useT();
  return (
    <View style={styles.subHead}>
      <IconButton icon="back" label={t('reader.controls.back')} onPress={onBack} />
      <ThemedText accessibilityRole="header" style={[Type.label, { flex: 1, textAlign: 'center' }]}>
        {title}
      </ThemedText>
      <View style={{ width: 44 }} />
    </View>
  );
}

/** Translations board: a language chip row, then that language's translations with their state. */
export function TranslationsPicker({ onBack, standalone = false }: { onBack: () => void; standalone?: boolean }) {
  const db = useSQLiteContext();
  const colors = useTheme();
  const { t } = useT();
  const current = translationId.useValue();
  const state = translationState.useValue();
  const languages = useMemo(() => [...new Set(TRANSLATIONS.map((tr) => tr.language))], []);
  const [language, setLanguage] = useState(() => translationById(current).language);
  const [confirm, setConfirm] = useState<number | null>(null);
  const [failed, setFailed] = useState<number | null>(null);
  const list = TRANSLATIONS.filter((tr) => tr.language === language);

  const choose = (id: number) => {
    setConfirm(null);
    setFailed(null);
    translationId.set(id);
    if (!state.ready.has(id)) downloadTranslation(db, id).catch(() => setFailed(id));
  };

  const remove = (id: number) => {
    if (current === id) translationId.set(PICKTHALL);
    deleteTranslation(id);
    setConfirm(null);
  };

  return (
    <View style={standalone ? { flex: 1 } : undefined}>
      <SubHeader title={t('reader.settings.translation')} onBack={onBack} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.langScroll} contentContainerStyle={styles.langs}>
        {languages.map((l) => (
          <Chip key={l} label={l} selected={l === language} onPress={() => setLanguage(l)} />
        ))}
      </ScrollView>
      <Txt kind="caption" muted style={styles.section}>
        {list.length === 1
          ? t('read.translations.count.one', { language })
          : t('read.translations.count', { language, n: list.length })}
      </Txt>
      <View accessibilityRole="radiogroup">
        {list.map((tr) => {
          const selected = tr.id === current;
          const ready = state.ready.has(tr.id);
          const busy = state.downloading.has(tr.id);
          const meta =
            failed === tr.id
              ? t('read.translations.failed', { name: tr.name })
              : ready
                ? tr.id === PICKTHALL
                  ? t('reader.settings.builtIn')
                  : t('reader.settings.downloaded')
                : t('read.translations.size');
          return (
            <View key={tr.id}>
              <Pressable
                accessibilityRole="radio"
                accessibilityState={{ checked: selected, busy }}
                onPress={() => choose(tr.id)}
                onLongPress={ready && tr.id !== PICKTHALL ? () => setConfirm(tr.id) : undefined}
                style={({ pressed }) => [styles.modeRow, { borderBottomColor: colors.border }, pressed && { opacity: 0.6 }]}>
                <View style={{ flex: 1, gap: 2 }}>
                  <ThemedText style={[Type.label, !selected && { fontFamily: Manrope.medium }]}>{tr.name}</ThemedText>
                  <Txt kind="caption" muted>
                    {meta}
                  </Txt>
                </View>
                {busy ? (
                  <ActivityIndicator color={colors.text} />
                ) : ready || selected ? (
                  <Radio on={selected} />
                ) : (
                  <View accessibilityLabel={t('read.translations.download')}>
                    <Icon name="download" color={colors.textSecondary} size={20} />
                  </View>
                )}
              </Pressable>
              {confirm === tr.id ? (
                <View style={[styles.confirm, { borderBottomColor: colors.border }]}>
                  <Txt kind="small" style={{ flex: 1 }}>
                    {t('read.translations.removeAsk', { name: tr.name })}
                  </Txt>
                  <Chip label={t('reader.cancel')} onPress={() => setConfirm(null)} />
                  <Chip label={t('reader.settings.remove')} selected onPress={() => remove(tr.id)} />
                </View>
              ) : null}
            </View>
          );
        })}
      </View>
      <Txt kind="caption" muted style={{ marginTop: 14 }}>
        {t('reader.settings.listNote')}
      </Txt>
    </View>
  );
}

/** The tafsir book the verse sheet shows. */
function TafsirPicker({ onBack }: { onBack: () => void }) {
  const colors = useTheme();
  const { t } = useT();
  const current = preferredTafsir.useValue();
  const groups = [
    { label: t('read.tafsir.english'), books: TAFSIRS.filter((b) => b.language === 'en') },
    { label: t('read.tafsir.arabic'), books: TAFSIRS.filter((b) => b.language === 'ar') },
  ];
  return (
    <View>
      <SubHeader title={t('read.tafsir.choose')} onBack={onBack} />
      {groups.map((g) => (
        <View key={g.label}>
          <Txt kind="caption" muted style={[styles.section, { marginTop: 14 }]}>
            {g.label}
          </Txt>
          <View accessibilityRole="radiogroup">
            {g.books.map((b) => {
              const on = b.id === current;
              return (
                <Pressable
                  key={b.id}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: on }}
                  onPress={() => preferredTafsir.set(b.id)}
                  style={({ pressed }) => [styles.linkRow, { borderBottomColor: colors.border }, pressed && { opacity: 0.6 }]}>
                  <ThemedText
                    style={
                      b.language === 'ar'
                        ? [styles.arabicName, { flex: 1 }]
                        : [Type.body, { flex: 1, fontFamily: on ? Manrope.semibold : Manrope.medium }]
                    }>
                    {b.name}
                  </ThemedText>
                  <Radio on={on} />
                </Pressable>
              );
            })}
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 },
  h2: { fontFamily: Manrope.semibold, fontSize: 22, lineHeight: 28, letterSpacing: -0.4 },
  section: { marginTop: 14, marginBottom: 8 },
  modeRow: { minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 12, borderBottomWidth: 1, paddingVertical: 8 },
  linkRow: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 12, borderBottomWidth: 1 },
  radio: { width: 22, height: 22, borderRadius: 11 },
  sizeRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  sizeLabel: { width: 84 },
  subHead: { flexDirection: 'row', alignItems: 'center', marginHorizontal: -12, minHeight: 44 },
  langScroll: { flexGrow: 0, marginHorizontal: -20, marginTop: 8 },
  langs: { gap: 8, paddingHorizontal: 20 },
  confirm: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 10, borderBottomWidth: 1 },
  arabicName: { fontSize: 19, lineHeight: 30, textAlign: 'right', writingDirection: 'rtl' },
});
