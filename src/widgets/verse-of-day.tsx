import { HStack, Spacer, Text, VStack } from '@expo/ui/swift-ui';
import {
  containerBackground,
  font,
  foregroundStyle,
  frame,
  lineLimit,
  lineSpacing,
  minimumScaleFactor,
  multilineTextAlignment,
  widgetURL,
} from '@expo/ui/swift-ui/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';

export type VerseOfDayProps = {
  /** The verse in Arabic, its meaning, and where it is ("Al-Baqarah 2:255"). */
  ar: string;
  text: string;
  ref: string;
  page: number;
  /** "VERSE OF THE DAY" in the app's language, translated by the app (the widget has no dictionary). */
  label: string;
};

/**
 * A verse a day: the Arabic centred, its meaning beneath; tapping opens it in the mushaf. Large
 * gives the verse the whole card, set in the middle.
 */
const VerseOfDay = (props: VerseOfDayProps, env: WidgetEnvironment) => {
  'widget';
  const dark = env.colorScheme === 'dark';
  const bg = dark ? '#000000' : '#FFFFFF';
  const ink = dark ? '#FFFFFF' : '#000000';
  const muted = dark ? '#9A9A9A' : '#6B6B6B';
  const large = env.widgetFamily === 'systemLarge';
  const caption = [font({ size: large ? 12 : 11, weight: 'medium' }), foregroundStyle(muted), lineLimit(1)];

  return (
    <VStack
      spacing={large ? 14 : 6}
      modifiers={[
        widgetURL(`app.rattil.quran://reader?page=${props.page}`),
        containerBackground(bg, 'widget'),
        frame({ maxWidth: 1000, maxHeight: 1000, alignment: 'top' }),
      ]}>
      <HStack>
        <Text modifiers={caption}>{props.label}</Text>
        <Spacer />
        <Text modifiers={caption}>{props.ref}</Text>
      </HStack>
      {large ? <Spacer /> : null}
      <Text
        modifiers={[
          font({ size: large ? 24 : 18 }),
          foregroundStyle(ink),
          multilineTextAlignment('center'),
          frame({ maxWidth: 1000, alignment: 'center' }),
          lineLimit(large ? 5 : 2),
          lineSpacing(large ? 8 : 4),
          minimumScaleFactor(0.75),
        ]}>
        {props.ar}
      </Text>
      <Text
        modifiers={[
          font({ size: large ? 16 : 13, weight: large ? 'medium' : 'regular' }),
          foregroundStyle(ink),
          multilineTextAlignment('center'),
          frame({ maxWidth: 1000, alignment: 'center' }),
          lineLimit(large ? 6 : 2),
          minimumScaleFactor(0.85),
        ]}>
        {props.text}
      </Text>
      {large ? <Spacer /> : null}
    </VStack>
  );
};

export default createWidget('VerseOfDay', VerseOfDay);
