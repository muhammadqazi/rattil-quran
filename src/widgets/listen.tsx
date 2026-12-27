import { Circle, HStack, Image, Link, Spacer, Text, VStack, ZStack } from '@expo/ui/swift-ui';
import {
  accessibilityLabel,
  containerBackground,
  font,
  foregroundStyle,
  frame,
  lineLimit,
  minimumScaleFactor,
  offset,
  strokeBorder,
  widgetURL,
} from '@expo/ui/swift-ui/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';

export type ListenProps = {
  /** The last surah listened to (or Al-Fatiha before any): its English and Arabic names, and the reciter. */
  surah: number;
  name: string;
  ar: string;
  reciter: string;
  /**
   * The `play` links (path and query, no scheme) for this surah from where it stopped, and for the
   * surahs before and after with the same reciter; empty at either end (iOS widget storage cannot hold null).
   */
  play: string;
  prev: string;
  next: string;
  /** Words in the app's language, translated by the app (the widget has no dictionary): "Listen", "Continue from 18:12" (empty when unknown). */
  label: string;
  resume: string;
};

/**
 * Listen: the last surah and reciter with a play button, like a music app's. Small is one tap
 * target (WidgetKit allows links only from medium up), so all of it plays; medium has previous,
 * play and next, and the rest of the card opens the Audio screen.
 */
const Listen = (props: ListenProps, env: WidgetEnvironment) => {
  'widget';
  const dark = env.colorScheme === 'dark';
  const bg = dark ? '#000000' : '#FFFFFF';
  const ink = dark ? '#FFFFFF' : '#000000';
  const muted = dark ? '#9A9A9A' : '#6B6B6B';
  const rule = dark ? '#2A2A2A' : '#E5E5E5';
  const scheme = 'app.rattil.quran://';
  const medium = env.widgetFamily === 'systemMedium';

  // A filled circle in ink with the triangle in the background colour, nudged right to look centred.
  const playCircle = (size: number) => (
    <ZStack modifiers={[frame({ width: size, height: size })]}>
      <Circle modifiers={[foregroundStyle(ink)]} />
      <Image systemName="play.fill" size={size * 0.38} modifiers={[foregroundStyle(bg), offset({ x: size * 0.04 })]} />
    </ZStack>
  );

  const heading = (
    <VStack alignment="leading" spacing={2}>
      <Text modifiers={[font({ size: 11, weight: 'medium' }), foregroundStyle(muted), lineLimit(1)]}>{props.label}</Text>
      <Text modifiers={[font({ size: 22, weight: 'semibold' }), foregroundStyle(ink), lineLimit(1), minimumScaleFactor(0.6)]}>{props.name}</Text>
      <Text modifiers={[font({ size: 15 }), foregroundStyle(muted), lineLimit(1)]}>{props.ar}</Text>
    </VStack>
  );

  if (!medium) {
    return (
      <VStack
        alignment="leading"
        spacing={0}
        modifiers={[
          widgetURL(`${scheme}${props.play}`),
          containerBackground(bg, 'widget'),
          frame({ maxWidth: 1000, maxHeight: 1000, alignment: 'topLeading' }),
        ]}>
        {heading}
        <Spacer />
        <HStack alignment="bottom" spacing={8}>
          <Text modifiers={[font({ size: 12 }), foregroundStyle(muted), lineLimit(2)]}>{props.reciter}</Text>
          <Spacer />
          {playCircle(44)}
        </HStack>
      </VStack>
    );
  }

  // Previous and next: an outlined circle with a solid icon; dimmed and inert at the ends.
  const step = (link: string | null, symbol: 'backward.fill' | 'forward.fill') => {
    const circle = (
      <Image
        systemName={symbol}
        size={16}
        modifiers={[
          foregroundStyle(link ? ink : rule),
          frame({ width: 40, height: 40 }),
          strokeBorder({ content: rule, style: { lineWidth: 1 }, shape: 'circle' }),
        ]}
      />
    );
    return link ? (
      <Link destination={`${scheme}${link}`}>{circle}</Link>
    ) : (
      circle
    );
  };

  return (
    <HStack spacing={12} modifiers={[widgetURL(`${scheme}audio`), containerBackground(bg, 'widget')]}>
      <VStack alignment="leading" spacing={0} modifiers={[frame({ maxWidth: 1000, maxHeight: 1000, alignment: 'topLeading' })]}>
        {heading}
        <Spacer />
        <Text modifiers={[font({ size: 13, weight: 'medium' }), foregroundStyle(ink), lineLimit(1), minimumScaleFactor(0.8)]}>{props.reciter}</Text>
        {props.resume ? <Text modifiers={[font({ size: 12 }), foregroundStyle(muted), lineLimit(1)]}>{props.resume}</Text> : null}
      </VStack>
      <HStack spacing={14}>
        {step(props.prev, 'backward.fill')}
        <Link destination={`${scheme}${props.play}`} modifiers={[accessibilityLabel(props.label)]}>
          {playCircle(60)}
        </Link>
        {step(props.next, 'forward.fill')}
      </HStack>
    </HStack>
  );
};

export default createWidget('Listen', Listen);
