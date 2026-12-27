import * as Haptics from 'expo-haptics';
import { useSQLiteContext } from 'expo-sqlite';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { Icon } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { Type } from '@/components/ui';
import { useTheme } from '@/hooks/use-theme';
import { LANGUAGE_INFO, LANGUAGES, useT } from '@/i18n';
import { chooseLanguage } from '@/i18n/choose';

/**
 * The eleven languages, each in its own script with its English name beside it. Choosing one
 * changes the whole app at once (and the Quran translation with it).
 */
export function LanguageList() {
  const colors = useTheme();
  const db = useSQLiteContext();
  const { lang } = useT();
  return (
    <View style={styles.list} accessibilityRole="radiogroup">
      {LANGUAGES.map((code) => {
        const info = LANGUAGE_INFO[code];
        const selected = code === lang;
        return (
          <Pressable
            key={code}
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              chooseLanguage(code, db);
            }}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            accessibilityLabel={code === 'en' ? info.name : `${info.name}, ${info.english}`}
            style={({ pressed }) => [styles.row, { borderBottomColor: colors.divider }, pressed && styles.pressed]}>
            <ThemedText style={[styles.name, selected && styles.selected, { writingDirection: info.rtl ? 'rtl' : 'ltr' }]}>{info.name}</ThemedText>
            {code === 'en' ? null : (
              <ThemedText themeColor="textSecondary" style={Type.small}>
                {info.english}
              </ThemedText>
            )}
            <View style={styles.check}>
              {selected ? (
                <Animated.View entering={FadeIn.duration(200)}>
                  <Icon name="check" size={18} color={colors.text} />
                </Animated.View>
              ) : null}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  list: {},
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, borderBottomWidth: 1 },
  pressed: { opacity: 0.6 },
  name: { flex: 1, fontSize: 16, lineHeight: 22, fontWeight: '500' },
  selected: { fontWeight: '600' },
  check: { width: 22, alignItems: 'center' },
});
