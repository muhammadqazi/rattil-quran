import { useState } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';

import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';

/** Height of the touch area; the track and the thumb are centred in it. */
const HIT = 32;

/** A slim, draggable progress bar (0…max), used for seeking within a recitation. */
export function SeekBar({
  value,
  max,
  onSeek,
  label,
}: {
  value: number;
  max: number;
  onSeek: (value: number) => void;
  label: string;
}) {
  const colors = useTheme();
  // In Arabic and Urdu the bar fills from the right, like the rest of the mirrored layout.
  const { rtl } = useT();
  const [width, setWidth] = useState(0);
  const [drag, setDrag] = useState<number | null>(null);
  const valueAt = (x: number) => (width > 0 ? Math.min(Math.max((rtl ? width - x : x) / width, 0), 1) * max : 0);

  const shown = drag ?? value;
  const fraction = max > 0 ? Math.min(Math.max(shown / max, 0), 1) : 0;

  return (
    <View
      style={styles.hit}
      onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: Math.round(max), now: Math.round(shown) }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => onSeek(Math.min(Math.max(value + (e.nativeEvent.actionName === 'increment' ? 10 : -10), 0), max))}
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderTerminationRequest={() => false}
      onResponderGrant={(e) => setDrag(valueAt(e.nativeEvent.locationX))}
      onResponderMove={(e) => setDrag(valueAt(e.nativeEvent.locationX))}
      onResponderRelease={(e) => {
        onSeek(valueAt(e.nativeEvent.locationX));
        setDrag(null);
      }}
      onResponderTerminate={() => setDrag(null)}>
      <View style={[styles.track, { backgroundColor: colors.border }]} pointerEvents="none">
        <View style={[styles.fill, { width: `${fraction * 100}%`, backgroundColor: colors.accent }]} />
      </View>
      <View
        pointerEvents="none"
        style={[
          styles.thumb,
          { start: fraction * width - (drag !== null ? 9 : 6), top: (HIT - (drag !== null ? 18 : 12)) / 2, backgroundColor: colors.accent },
          drag !== null && styles.thumbActive,
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  hit: {
    height: HIT,
    justifyContent: 'center',
  },
  track: {
    height: 3,
    borderRadius: 1.5,
    overflow: 'hidden',
  },
  fill: {
    height: 3,
  },
  thumb: {
    position: 'absolute',
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  thumbActive: {
    width: 18,
    height: 18,
    borderRadius: 9,
  },
});
