import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/hooks/use-theme';
import { ReadingOptions } from '@/screens/reader/reading-options';
import { goBack } from '@/utils/navigation';

/** Reading options as a page (opened from Settings and elsewhere); the reader shows them as a sheet. */
export default function ReadingSettingsRoute() {
  const colors = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 20, paddingTop: Math.max(insets.top, 16) + 8, paddingBottom: insets.bottom + 24 }}
        showsVerticalScrollIndicator={false}>
        <ReadingOptions onDone={goBack} />
      </ScrollView>
    </View>
  );
}
