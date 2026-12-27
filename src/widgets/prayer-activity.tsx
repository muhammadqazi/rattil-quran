import { HStack, Spacer, Text, VStack } from '@expo/ui/swift-ui';
import {
  activityBackgroundTint,
  font,
  foregroundStyle,
  frame,
  lineLimit,
  minimumScaleFactor,
  monospacedDigit,
  padding,
} from '@expo/ui/swift-ui/modifiers';
import { createLiveActivity, type LiveActivityEnvironment } from 'expo-widgets';

export type PrayerActivityProps = {
  name: string;
  ar: string;
  time: string;
  /** When the prayer begins (ms since epoch); the countdown runs to it on its own. */
  at: number;
  /** When the countdown started, for the progress range. */
  from: number;
  place: string;
  /** Words in the app's language, translated by the app: "NEXT PRAYER · London", "at 5:42 PM". */
  label: string;
  atTime: string;
};

/**
 * A countdown to the next prayer on the Lock Screen and in the Dynamic Island. The timer is
 * drawn by the system, so it keeps time while the app is closed. Laid out like the canvas:
 * name on the left, a large light countdown on the right, black card with white type.
 */
const PrayerActivity = (props: PrayerActivityProps, env: LiveActivityEnvironment) => {
  'widget';
  // Always a black card with white type, so it reads clearly on any wallpaper.
  const ink = '#FFFFFF';
  const muted = '#9A9A9A';
  const range = { lower: new Date(props.from), upper: new Date(props.at) };
  const timer = (size: number, width: number, weight: 'light' | 'semibold' = 'light') => (
    <Text
      timerInterval={range}
      countsDown
      modifiers={[
        font({ size, weight }),
        monospacedDigit(),
        foregroundStyle(ink),
        lineLimit(1),
        minimumScaleFactor(0.6),
        frame({ width, alignment: 'trailing' }),
      ]}
    />
  );
  const name = (size: number) => (
    <HStack spacing={8} alignment="firstTextBaseline">
      <Text modifiers={[font({ size, weight: 'semibold' }), foregroundStyle(ink), lineLimit(1)]}>{props.name}</Text>
      <Text modifiers={[font({ size: size - 4 }), foregroundStyle(muted), lineLimit(1)]}>{props.ar}</Text>
    </HStack>
  );

  return {
    banner: (
      <HStack spacing={12} modifiers={[padding({ horizontal: 18, vertical: 16 }), activityBackgroundTint('#000000')]}>
        <VStack alignment="leading" spacing={2}>
          <Text modifiers={[font({ size: 12 }), foregroundStyle(muted), lineLimit(1)]}>{props.label}</Text>
          {name(20)}
        </VStack>
        <Spacer />
        <VStack alignment="trailing" spacing={0}>
          {timer(28, 130)}
          <Text modifiers={[font({ size: 12 }), foregroundStyle(muted), lineLimit(1)]}>{props.atTime}</Text>
        </VStack>
      </HStack>
    ),
    compactLeading: <Text modifiers={[font({ size: 13, weight: 'semibold' }), foregroundStyle(ink), lineLimit(1)]}>{props.name}</Text>,
    compactTrailing: timer(13, 56, 'semibold'),
    minimal: timer(11, 40, 'semibold'),
    expandedLeading: <VStack alignment="leading" spacing={2} modifiers={[padding({ leading: 6 })]}>{name(20)}</VStack>,
    expandedTrailing: (
      <VStack alignment="trailing" spacing={0} modifiers={[padding({ trailing: 6 })]}>
        {timer(28, 130)}
        <Text modifiers={[font({ size: 12 }), foregroundStyle(muted), lineLimit(1)]}>{`${props.atTime} · ${props.place}`}</Text>
      </VStack>
    ),
  };
};

export default createLiveActivity('PrayerActivity', PrayerActivity);
