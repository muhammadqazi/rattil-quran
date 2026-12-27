import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useSQLiteContext } from 'expo-sqlite';
import { useState, useSyncExternalStore, type ReactNode } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';

import { Loader } from '@/components/loader';
import { dailyGoal, GOAL_OPTIONS } from '@/utils/reading-stats';
import { ReaderPreview } from '@/components/reader-preview';
import { SectionLabel } from '@/components/list-row';
import { ThemedText } from '@/components/themed-text';
import { Chip, ToolScroll } from '@/components/tool-layout';
import { Radius, Spacing, type ReaderTone } from '@/constants/theme';
import { PICKTHALL } from '@/data/quran-db';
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
  ARABIC_SIZES,
  arabicSize,
  READING_MODES,
  readerTone,
  readingMode,
  readingStyleChosen,
  TRANSLATION_SIZES,
  translationId,
  translationLayout,
  translationSize,
  type ReadingMode,
  type TextSize,
  type TranslationLayout,
} from '@/utils/reader-prefs';

const SIZES: { key: TextSize; labelKey: Key }[] = [
  { key: 'small', labelKey: 'reader.settings.small' },
  { key: 'medium', labelKey: 'reader.settings.medium' },
  { key: 'large', labelKey: 'reader.settings.large' },
];

/** Everything about how the Quran is shown, in one place. Every choice is saved. */
export function ReadingSettingsScreen() {
  const tone = readerTone.useValue();
  const goal = dailyGoal.useValue();
  const colors = useTheme();
  const { t } = useT();
  const mode = readingMode.useValue();
  const layout = translationLayout.useValue();
  const appearance = useSyncExternalStore(subscribeAppearance, getAppearancePreference);
  const tSize = translationSize.useValue();
  const aSize = arabicSize.useValue();

  const chooseMode = (m: ReadingMode) => {
    readingMode.set(m);
    readingStyleChosen.set(true);
  };

  return (
    <ToolScroll title={t('reader.settings.title')} subtitle={t('reader.settings.subtitle')} leading="close">
      <View>
        <SectionLabel>{t('reader.settings.howToRead')}</SectionLabel>
        <ReadingModeCards value={mode} onChange={chooseMode} />
      </View>

      {mode === 'page' ? (
        <View>
          <SectionLabel>{t('reader.settings.where')}</SectionLabel>
          <View style={styles.cards}>
            {(
              [
                { key: 'below', title: t('reader.settings.below'), art: <RealArt mode="page" layout="below" /> },
                {
                  key: 'side',
                  title: t('reader.settings.side'),
                  art: <RealArt mode="page" layout="side" />,
                  note: t('reader.settings.bestOnIpad'),
                },
              ] as { key: TranslationLayout; title: string; art: ReactNode; note?: string }[]
            ).map((o) => (
              <OptionCard
                key={o.key}
                selected={layout === o.key}
                title={o.title}
                subtitle={o.note}
                art={o.art}
                onPress={() => translationLayout.set(o.key)}
              />
            ))}
          </View>
        </View>
      ) : null}

      {mode !== 'mushaf' ? <TranslationPicker /> : null}

      <View>
        <SectionLabel>{t('reader.settings.textSize')}</SectionLabel>
        {mode === 'verses' ? (
          <SizeRow
            label={t('reader.settings.arabic')}
            value={aSize}
            onChange={arabicSize.set}
            preview={
              <ThemedText style={{ fontSize: ARABIC_SIZES[aSize].fontSize * 0.75, lineHeight: ARABIC_SIZES[aSize].lineHeight * 0.8 }}>
                بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
              </ThemedText>
            }
          />
        ) : null}
        {mode !== 'mushaf' ? (
          <SizeRow
            label={t('reader.settings.translation')}
            value={tSize}
            onChange={translationSize.set}
            preview={
              <ThemedText style={[styles.previewText, TRANSLATION_SIZES[tSize], { color: colors.translationText }]}>
                In the name of Allah, the Beneficent, the Merciful.
              </ThemedText>
            }
          />
        ) : (
          <ThemedText type="small" themeColor="textSecondary">
            {t('reader.settings.sizeNote')}
          </ThemedText>
        )}
      </View>

      <View>
        <SectionLabel>{t('reader.settings.theme')}</SectionLabel>
        <View style={styles.chips}>
          {(
            [
              ['dark', 'reader.settings.dark'],
              ['light', 'reader.settings.light'],
              ['system', 'reader.settings.system'],
            ] as [AppearancePreference, Key][]
          ).map(([value, label]) => (
            <Chip key={value} label={t(label)} selected={appearance === value} onPress={() => setAppearancePreference(value)} />
          ))}
        </View>
      </View>

      <View>
        <SectionLabel>{t('reader.settings.goal')}</SectionLabel>
        <View style={styles.chips}>
          {GOAL_OPTIONS.map((n) => (
            <Chip key={n} label={
                n
                  ? t(n === 1 ? 'reader.count.pages.one' : 'reader.count.pages.other', { n })
                  : t('reader.settings.goalOff')
              } selected={goal === n} onPress={() => dailyGoal.set(n)} />
          ))}
        </View>
      </View>

      <View>
        <SectionLabel>{t('reader.settings.tone')}</SectionLabel>
        <View style={styles.chips}>
          {(
            [
              ['default', 'reader.settings.standard'],
              ['sepia', 'reader.settings.sepia'],
            ] as [ReaderTone, Key][]
          ).map(([value, label]) => (
            <Chip key={value} label={t(label)} selected={tone === value} onPress={() => readerTone.set(value)} />
          ))}
        </View>
        <ThemedText type="small" themeColor="textSecondary" style={styles.toneNote}>
          {t('reader.settings.toneNote')}
        </ThemedText>
      </View>
    </ToolScroll>
  );
}

/** The three reading styles as illustrated cards (also used on the Quran tab). */
export function ReadingModeCards({ value, onChange }: { value: ReadingMode | null; onChange: (m: ReadingMode) => void }) {
  const { t } = useT();
  return (
    <View style={styles.cards}>
      {READING_MODES.map((m) => (
        <OptionCard
          key={m.key}
          selected={value === m.key}
          title={t(`reader.mode.${m.key}.title` as const)}
          art={<RealArt mode={m.key} />}
          onPress={() => onChange(m.key)}
          accessibilityHint={t(`reader.mode.${m.key}.subtitle` as const)}
        />
      ))}
    </View>
  );
}

function OptionCard({
  selected,
  title,
  subtitle,
  art,
  onPress,
  accessibilityHint,
}: {
  selected: boolean;
  title: string;
  subtitle?: string;
  art: ReactNode;
  onPress: () => void;
  accessibilityHint?: string;
}) {
  const colors = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      accessibilityLabel={title}
      accessibilityHint={accessibilityHint}
      style={({ pressed }) => [
        styles.card,
        {
          borderColor: selected ? colors.text : colors.border,
          backgroundColor: colors.backgroundElement,
        },
        pressed && { opacity: 0.8 },
      ]}>
      <View style={styles.art}>{art}</View>
      <ThemedText type="smallBold" style={styles.cardTitle}>
        {title}
      </ThemedText>
      {subtitle ? (
        <ThemedText type="small" themeColor="textSecondary" style={styles.cardTitle}>
          {subtitle}
        </ThemedText>
      ) : null}
      {selected ? (
        <View style={[styles.check, { backgroundColor: colors.accent }]}>
          <MaterialCommunityIcons name="check" size={12} color={colors.onAccent} />
        </View>
      ) : null}
    </Pressable>
  );
}

/** The real reader page in a small frame (the drawn art until page 1's font is ready). */
function RealArt({ mode, layout }: { mode: ReadingMode; layout?: TranslationLayout }) {
  return (
    <ReaderPreview
      mode={mode}
      layout={layout}
      width={84}
      fallback={layout ? <LayoutArt kind={layout} /> : <ModeArt mode={mode} />}
      label=""
    />
  );
}

/** Bars standing for Arabic lines (text colour, right-aligned) and translation lines (grey). */
function Bar({ width, arabic, align = 'right' }: { width: number; arabic?: boolean; align?: 'left' | 'right' }) {
  const colors = useTheme();
  return (
    <View
      style={{
        height: arabic ? 4 : 2.5,
        width: `${width}%`,
        borderRadius: 2,
        alignSelf: align === 'right' ? 'flex-end' : 'flex-start',
        backgroundColor: arabic ? colors.pageText : colors.textSecondary,
        opacity: arabic ? 0.85 : 0.55,
      }}
    />
  );
}

export function ModeArt({ mode }: { mode: ReadingMode }) {
  const colors = useTheme();
  return (
    <View style={[styles.sheet, { backgroundColor: colors.page, borderColor: colors.border }]}>
      {mode === 'mushaf' ? (
        <>
          <View style={[styles.miniHeader, { borderColor: colors.text }]} />
          {[100, 100, 100, 100, 100, 100, 70].map((w, i) => (
            <Bar key={i} width={w} arabic />
          ))}
        </>
      ) : mode === 'page' ? (
        <>
          {[100, 100, 100, 75].map((w, i) => (
            <Bar key={i} width={w} arabic />
          ))}
          <View style={[styles.miniRule, { backgroundColor: colors.border }]} />
          {[100, 100, 100, 60].map((w, i) => (
            <Bar key={`t${i}`} width={w} align="left" />
          ))}
        </>
      ) : (
        <>
          {[0, 1, 2].map((i) => (
            <View key={i} style={styles.miniVerse}>
              <Bar width={i === 1 ? 70 : 90} arabic />
              <Bar width={100} align="left" />
              <Bar width={55} align="left" />
            </View>
          ))}
        </>
      )}
    </View>
  );
}

function LayoutArt({ kind }: { kind: TranslationLayout }) {
  const colors = useTheme();
  if (kind === 'below') return <ModeArt mode="page" />;
  return (
    <View style={[styles.sheet, styles.sideArt, { backgroundColor: colors.page, borderColor: colors.border }]}>
      <View style={styles.sideCol}>
        {[100, 100, 100, 100, 60].map((w, i) => (
          <Bar key={i} width={w} align="left" />
        ))}
      </View>
      <View style={[styles.sideRule, { backgroundColor: colors.border }]} />
      <View style={styles.sideCol}>
        {[100, 100, 100, 100, 100, 70].map((w, i) => (
          <Bar key={i} width={w} arabic />
        ))}
      </View>
    </View>
  );
}

function SizeRow({
  label,
  value,
  onChange,
  preview,
}: {
  label: string;
  value: TextSize;
  onChange: (s: TextSize) => void;
  preview: ReactNode;
}) {
  const colors = useTheme();
  const { t } = useT();
  return (
    <View style={[styles.sizeBox, { borderColor: colors.border }]}>
      <View style={styles.sizeHead}>
        <ThemedText>{label}</ThemedText>
        <View style={styles.chips}>
          {SIZES.map((s) => (
            <Chip key={s.key} label={t(s.labelKey)} selected={value === s.key} onPress={() => onChange(s.key)} />
          ))}
        </View>
      </View>
      <View style={styles.preview}>{preview}</View>
    </View>
  );
}

/** The chosen translation, and every other one (downloaded once, then offline). */
function TranslationPicker() {
  const db = useSQLiteContext();
  const colors = useTheme();
  const { t } = useT();
  const current = translationId.useValue();
  const state = translationState.useValue();
  const [open, setOpen] = useState(false);
  const info = translationById(current);

  const choose = (id: number) => {
    translationId.set(id);
    if (!state.ready.has(id)) {
      downloadTranslation(db, id).catch(() =>
        Alert.alert(
          t('reader.settings.downloadFailed'),
          t('reader.settings.downloadFailedBody', { name: translationById(id).name }),
        ),
      );
    }
  };

  const remove = (id: number) =>
    Alert.alert(t('reader.settings.removeTitle'), t('reader.settings.removeBody', { name: translationById(id).name }), [
      { text: t('reader.cancel'), style: 'cancel' },
      {
        text: t('reader.settings.remove'),
        style: 'destructive',
        onPress: () => {
          if (current === id) translationId.set(PICKTHALL);
          deleteTranslation(id);
        },
      },
    ]);

  return (
    <View>
      <SectionLabel>{t('reader.settings.translation')}</SectionLabel>
      <Pressable
        onPress={() => setOpen((o) => !o)}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        style={[styles.current, { borderColor: colors.border, backgroundColor: colors.backgroundElement }]}>
        <MaterialCommunityIcons name="translate" size={22} color={colors.text} />
        <View style={styles.flex}>
          <ThemedText>{info.name}</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {state.downloading.has(current)
              ? t('reader.settings.downloading', { language: info.language })
              : info.language}
          </ThemedText>
        </View>
        <ThemedText type="smallBold">
          {open ? t('reader.settings.done') : t('reader.change')}
        </ThemedText>
      </Pressable>

      {open ? (
        <View style={styles.list}>
          {TRANSLATIONS.map((tr, i) => {
            const header = i === 0 || TRANSLATIONS[i - 1].language !== tr.language ? tr.language : null;
            const selected = tr.id === current;
            const ready = state.ready.has(tr.id);
            const busy = state.downloading.has(tr.id);
            return (
              <View key={tr.id}>
                {header ? (
                  <ThemedText type="small" themeColor="textSecondary" style={styles.language}>
                    {header}
                  </ThemedText>
                ) : null}
                <Pressable
                  onPress={() => choose(tr.id)}
                  onLongPress={ready && tr.id !== PICKTHALL ? () => remove(tr.id) : undefined}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  style={[styles.option, { borderBottomColor: colors.border }]}>
                  <ThemedText style={[styles.flex, selected && styles.selectedName]}>
                    {tr.name}
                  </ThemedText>
                  {busy ? (
                    <Loader size={22} color={colors.text} />
                  ) : selected ? (
                    <MaterialCommunityIcons name="check" size={20} color={colors.text} />
                  ) : ready ? (
                    <ThemedText type="small" themeColor="textSecondary">
                      {tr.id === PICKTHALL ? t('reader.settings.builtIn') : t('reader.settings.downloaded')}
                    </ThemedText>
                  ) : (
                    <MaterialCommunityIcons name="arrow-down-circle-outline" size={20} color={colors.textSecondary} />
                  )}
                </Pressable>
              </View>
            );
          })}
          <ThemedText type="small" themeColor="textSecondary" style={styles.listNote}>
            {t('reader.settings.listNote')}
          </ThemedText>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  toneNote: {
    marginTop: Spacing.two,
  },
  flex: {
    flex: 1,
  },
  cards: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  card: {
    flex: 1,
    borderWidth: 1,
    borderRadius: Radius.card,
    padding: Spacing.two,
    paddingBottom: Spacing.three,
    alignItems: 'center',
    gap: Spacing.one,
  },
  cardTitle: {
    textAlign: 'center',
  },
  art: {
    width: '100%',
    alignItems: 'center',
    paddingVertical: Spacing.one,
  },
  check: {
    position: 'absolute',
    top: Spacing.two,
    end: Spacing.two,
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // The drawn page keeps the mushaf's geometry (Arabic on the right) in every language.
  sheet: {
    direction: 'ltr',
    width: 84,
    height: 116,
    borderWidth: 1,
    borderRadius: 6,
    padding: 7,
    gap: 4,
    justifyContent: 'center',
  },
  miniHeader: {
    height: 7,
    borderWidth: 1,
    borderRadius: 4,
    marginBottom: 2,
  },
  miniRule: {
    height: StyleSheet.hairlineWidth,
    marginVertical: 2,
  },
  miniVerse: {
    gap: 3,
    marginBottom: 3,
  },
  sideArt: {
    flexDirection: 'row',
    gap: 4,
  },
  sideCol: {
    flex: 1,
    gap: 4,
    justifyContent: 'center',
  },
  sideRule: {
    width: StyleSheet.hairlineWidth,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  sizeBox: {
    borderWidth: 1,
    borderRadius: Radius.card,
    padding: Spacing.three,
    gap: Spacing.two,
    marginBottom: Spacing.two,
  },
  sizeHead: {
    gap: Spacing.two,
  },
  preview: {
    minHeight: 40,
    justifyContent: 'center',
  },
  previewText: {
    fontWeight: 400,
  },
  current: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    borderWidth: 1,
    borderRadius: Radius.card,
    padding: Spacing.three,
  },
  list: {
    marginTop: Spacing.two,
  },
  language: {
    marginTop: Spacing.three,
    marginBottom: Spacing.one,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    minHeight: 48,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  listNote: {
    marginTop: Spacing.three,
  },
  selectedName: {
    fontWeight: 600,
  },
});
