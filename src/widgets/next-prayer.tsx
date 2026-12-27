import { Divider, HStack, Image, Spacer, Text, VStack } from '@expo/ui/swift-ui';
import {
  containerBackground,
  font,
  foregroundStyle,
  frame,
  lineLimit,
  minimumScaleFactor,
  monospacedDigit,
  padding,
  widgetURL,
} from '@expo/ui/swift-ui/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';

export type NextPrayerProps = {
  /** The next prayer, e.g. "Maghrib", with its Arabic name and time. */
  name: string;
  ar: string;
  time: string;
  /** When it begins (ms since epoch), for the live countdown. */
  at: number;
  place: string;
  /** Today's five prayers for the medium widget; `past` ones are drawn in grey. */
  times: { name: string; time: string; next: boolean; past: boolean }[];
  /** Words in the app's language, translated by the app (the widget has no dictionary): "NEXT PRAYER", "in". */
  label: string;
  until: string;
};

/**
 * Next prayer, glanceable: its name, the time large and light, and a countdown that ticks without the
 * app. Medium adds today's five prayers; the Lock Screen gets a compact line.
 * (Widget code runs in its own runtime: everything it needs is declared inside.)
 */
const NextPrayer = (props: NextPrayerProps, env: WidgetEnvironment) => {
  'widget';
  const dark = env.colorScheme === 'dark';
  const bg = dark ? '#000000' : '#FFFFFF';
  const ink = dark ? '#FFFFFF' : '#000000';
  const muted = dark ? '#9A9A9A' : '#6B6B6B';
  const at = new Date(props.at);
  const link = widgetURL('app.rattil.quran://prayer');

  if (env.widgetFamily === 'accessoryInline') {
    return (
      <HStack spacing={4} modifiers={[link]}>
        <Image systemName="clock" />
        <Text>{`${props.name} ${props.time}`}</Text>
      </HStack>
    );
  }
  if (env.widgetFamily === 'accessoryRectangular') {
    return (
      <VStack alignment="leading" spacing={1} modifiers={[link, frame({ maxWidth: 400, alignment: 'leading' })]}>
        <Text modifiers={[font({ size: 11, weight: 'semibold' }), foregroundStyle({ type: 'hierarchical', style: 'secondary' }), lineLimit(1)]}>
          {`${props.label} · ${props.place}`}
        </Text>
        <Text modifiers={[font({ size: 18, weight: 'semibold' }), lineLimit(1), minimumScaleFactor(0.7)]}>{`${props.name} ${props.time}`}</Text>
        <HStack spacing={3}>
          <Text modifiers={[font({ size: 13 }), foregroundStyle({ type: 'hierarchical', style: 'secondary' })]}>{props.until}</Text>
          <Text date={at} dateStyle="timer" modifiers={[font({ size: 13 }), monospacedDigit(), foregroundStyle({ type: 'hierarchical', style: 'secondary' })]} />
        </HStack>
      </VStack>
    );
  }

  const medium = env.widgetFamily === 'systemMedium';
  const caption = [font({ size: 11, weight: 'medium' }), foregroundStyle(muted)];
  const prayerName = (
    <Text modifiers={[font({ size: 22, weight: 'semibold' }), foregroundStyle(ink), lineLimit(1), minimumScaleFactor(0.6)]}>{props.name}</Text>
  );
  const arabic = <Text modifiers={[font({ size: 15 }), foregroundStyle(muted), lineLimit(1)]}>{props.ar}</Text>;
  const main = (
    <VStack alignment="leading" spacing={2} modifiers={[frame({ maxWidth: 400, maxHeight: 400, alignment: 'topLeading' })]}>
      <Text modifiers={caption}>{props.label}</Text>
      {medium ? (
        <VStack alignment="leading" spacing={0}>
          {prayerName}
          {arabic}
        </VStack>
      ) : (
        // Small: the Arabic name sits at the end of the name's line.
        <HStack alignment="firstTextBaseline">
          {prayerName}
          <Spacer />
          {arabic}
        </HStack>
      )}
      <Spacer />
      <Text modifiers={[font({ size: 30, weight: 'light' }), foregroundStyle(ink), lineLimit(1), minimumScaleFactor(0.7)]}>{props.time}</Text>
      <HStack spacing={3}>
        <Text modifiers={[font({ size: 12 }), foregroundStyle(muted)]}>{props.until}</Text>
        <Text date={at} dateStyle="timer" modifiers={[font({ size: 12 }), monospacedDigit(), foregroundStyle(muted)]} />
        {medium ? null : <Text modifiers={[font({ size: 12 }), foregroundStyle(muted), lineLimit(1)]}>{`· ${props.place}`}</Text>}
      </HStack>
    </VStack>
  );

  if (medium) {
    return (
      <HStack spacing={14} modifiers={[link, containerBackground(bg, 'widget')]}>
        {main}
        <Divider />
        <VStack alignment="leading" spacing={5} modifiers={[frame({ maxWidth: 400, alignment: 'leading' })]}>
          {props.times.map((t) => {
            // The next prayer in bold, the ones still to come in ink, those already passed in grey.
            const style = [font({ size: 14, weight: t.next ? 'semibold' : 'regular' }), monospacedDigit(), foregroundStyle(t.past ? muted : ink)];
            return (
              <HStack key={t.name}>
                <Text modifiers={style}>{t.name}</Text>
                <Spacer />
                <Text modifiers={style}>{t.time}</Text>
              </HStack>
            );
          })}
          <Text modifiers={[font({ size: 11 }), foregroundStyle(muted), lineLimit(1)]}>{props.place}</Text>
        </VStack>
      </HStack>
    );
  }

  return <VStack modifiers={[link, containerBackground(bg, 'widget'), padding({ all: 0 })]}>{main}</VStack>;
};

export default createWidget('NextPrayer', NextPrayer);
