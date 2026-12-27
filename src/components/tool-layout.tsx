import type { PropsWithChildren, ReactNode, Ref } from 'react';
import { Pressable, StyleSheet, View, type FlatList, type FlatListProps, type ViewStyle } from 'react-native';
import Animated from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';

import { TabFrame, useTabScroll, type HeaderProps } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/**
 * A scrolling page with the app's standard header (large light title that tucks into a compact
 * bar on scroll), used by every screen opened from the tabs or the drawer.
 */
export function ToolScroll({
  title,
  subtitle,
  accessory,
  leading,
  barTitle,
  children,
  contentStyle,
}: PropsWithChildren<HeaderProps & { contentStyle?: ViewStyle }>) {
  const { scrollY, onScroll, contentTop } = useTabScroll(leading);
  return (
    <TabFrame title={title} subtitle={subtitle} accessory={accessory} leading={leading} barTitle={barTitle} scrollY={scrollY}>
      <Animated.ScrollView
        showsVerticalScrollIndicator={false}
        onScroll={onScroll}
        scrollEventThrottle={16}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.content, { paddingTop: contentTop }, contentStyle]}>
        {children}
      </Animated.ScrollView>
    </TabFrame>
  );
}

/** A long list with the app's standard header; the list scrolls under it. */
export function ToolList<T>({
  title,
  subtitle,
  accessory,
  leading,
  barTitle,
  contentContainerStyle,
  listRef,
  ...list
}: HeaderProps & Omit<FlatListProps<T>, 'CellRendererComponent'> & { listRef?: Ref<FlatList<T>> }) {
  const { scrollY, onScroll, contentTop } = useTabScroll(leading);
  return (
    <TabFrame title={title} subtitle={subtitle} accessory={accessory} leading={leading} barTitle={barTitle} scrollY={scrollY}>
      <Animated.FlatList<T>
        {...list}
        ref={listRef as never}
        onScroll={onScroll}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[contentContainerStyle, { paddingTop: contentTop }]}
      />
    </TabFrame>
  );
}

/** A card for grouping content: the surface colour inside a hairline border (never a white box on black). */
export function Panel({ children, style }: PropsWithChildren<{ style?: ViewStyle }>) {
  const colors = useTheme();
  return (
    <View style={[styles.panel, { backgroundColor: colors.surface, borderColor: colors.border }, style]}>
      {children}
    </View>
  );
}

/** Selectable pill used for small option sets: outlined, filled when selected. */
export function Chip({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected?: boolean;
  onPress: () => void;
}) {
  const colors = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      style={({ pressed }) => [
        styles.chip,
        { borderColor: selected ? colors.accent : colors.border },
        selected && { backgroundColor: colors.accent },
        pressed && styles.pressed,
      ]}>
      <ThemedText type="small" themeColor={selected ? 'onAccent' : 'text'} style={styles.chipLabel}>
        {label}
      </ThemedText>
    </Pressable>
  );
}

/**
 * The app's button: a pill. `primary` is filled (one per screen), `secondary` is outlined.
 */
export function PillButton({
  label,
  onPress,
  variant = 'primary',
  icon,
  disabled,
  compact,
  style,
  accessibilityLabel,
}: {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary';
  /** Drawn before the label, in the label's colour. */
  icon?: (color: string) => ReactNode;
  disabled?: boolean;
  /** 40pt high instead of 52, for buttons inside cards. */
  compact?: boolean;
  style?: ViewStyle;
  accessibilityLabel?: string;
}) {
  const colors = useTheme();
  const primary = variant === 'primary';
  const fg = primary ? colors.onAccent : colors.text;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled: !!disabled }}
      style={({ pressed }) => [
        styles.button,
        compact && styles.buttonCompact,
        primary ? { backgroundColor: colors.accent } : { borderColor: colors.border, borderWidth: 1 },
        (pressed || disabled) && { opacity: disabled ? 0.4 : 0.7 },
        style,
      ]}>
      {icon?.(fg)}
      <ThemedText style={[styles.buttonLabel, { color: fg }]} numberOfLines={1}>
        {label}
      </ThemedText>
    </Pressable>
  );
}

/** A small grey number leading a list row (the design's plain index column). */
export function NumberCircle({ n, size = 24 }: { n: number | string; size?: number }) {
  return (
    <View style={[styles.number, { width: Math.min(size, 28) }]}>
      <ThemedText themeColor="textSecondary" style={styles.numberLabel} numberOfLines={1} adjustsFontSizeToFit>
        {n}
      </ThemedText>
    </View>
  );
}

/** Thin progress ring. */
export function ProgressRing({
  progress,
  size = 120,
  stroke = 3,
  children,
}: PropsWithChildren<{ progress: number; size?: number; stroke?: number }>) {
  const colors = useTheme();
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const p = Math.min(Math.max(progress, 0), 1);
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={colors.border} strokeWidth={stroke} fill="none" />
        {p > 0 ? (
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            stroke={colors.accent}
            strokeWidth={stroke}
            fill="none"
            strokeLinecap="round"
            strokeDasharray={`${c * p} ${c}`}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
        ) : null}
      </Svg>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: 24,
    paddingBottom: Spacing.six,
    gap: Spacing.four,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
  panel: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    gap: Spacing.two,
  },
  chip: {
    borderWidth: 1,
    borderRadius: 20,
    paddingHorizontal: 16,
    minHeight: 40,
    justifyContent: 'center',
  },
  chipLabel: {
    fontSize: 14,
    lineHeight: 20,
  },
  pressed: {
    opacity: 0.7,
  },
  button: {
    height: 56,
    borderRadius: Radius.full,
    paddingHorizontal: Spacing.four,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
  },
  buttonCompact: {
    height: 40,
    paddingHorizontal: Spacing.three,
  },
  buttonLabel: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: 600,
  },
  number: {
    justifyContent: 'center',
  },
  numberLabel: {
    fontSize: 13,
    lineHeight: 18,
    fontVariant: ['tabular-nums'],
  },
});
