import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type ListRowProps = {
  title: string;
  subtitle?: string;
  /** Content on the leading edge, e.g. a number circle or icon. */
  leading?: ReactNode;
  /** Content on the trailing edge, e.g. a value, toggle or Arabic name. */
  trailing?: ReactNode;
  onPress?: () => void;
  /** Hide the bottom hairline on the last row of a group. */
  last?: boolean;
  /** The chosen row: its title in semibold. */
  selected?: boolean;
};

/** Plain list row with a hairline separator — the default way to show items (no cards). */
export function ListRow({ title, subtitle, leading, trailing, onPress, last, selected }: ListRowProps) {
  const colors = useTheme();

  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityState={selected ? { selected } : undefined}
      style={({ pressed }) => [
        pressed && onPress && { opacity: 0.6 },
        styles.row,
        !last && { borderBottomWidth: 1, borderBottomColor: colors.divider },
      ]}>
      {leading}
      <View style={styles.text}>
        <ThemedText style={[styles.title, selected && styles.titleSelected]}>{title}</ThemedText>
        {subtitle ? (
          <ThemedText themeColor="textSecondary" style={styles.subtitle}>
            {subtitle}
          </ThemedText>
        ) : null}
      </View>
      {trailing}
    </Pressable>
  );
}

/** Small grey section label above a group of rows. */
export function SectionLabel({ children }: { children: string }) {
  return (
    <ThemedText themeColor="textSecondary" style={styles.section}>
      {children}
    </ThemedText>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 58,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: Spacing.two,
  },
  text: {
    flex: 1,
    gap: Spacing.half,
  },
  title: {
    fontSize: 17,
    lineHeight: 22,
    fontWeight: 500,
    letterSpacing: -0.2,
  },
  titleSelected: {
    fontWeight: 600,
  },
  subtitle: {
    fontSize: 13,
    lineHeight: 18,
  },
  section: {
    fontSize: 13,
    lineHeight: 18,
    marginBottom: Spacing.one,
  },
});
