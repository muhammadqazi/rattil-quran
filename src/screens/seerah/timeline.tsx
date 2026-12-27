import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View, type LayoutChangeEvent } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  interpolate,
  useAnimatedProps,
  useAnimatedReaction,
  useAnimatedRef,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';

import {
  SEERAH_NODES,
  SEERAH_PERIODS,
  SEERAH_PLACES,
  SEERAH_THREADS,
  seerahEpisode,
  seerahLastNode,
  seerahRead,
  type SeerahNode,
} from '@/books/seerah';
import { COLLAPSE, TAB_HEADER_HEIGHT, TabFrame } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Fonts, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useVerseDetail } from '@/hooks/use-translation';
import { openVerse } from '@/screens/seerah/blocks';

// The rail on the left: the main line, the Abyssinia thread beside it and the Ta'if loop.
const RAIL = 60;
const LINE_X = 40;
const ABYSSINIA_X = 12;
const TAIF_X = 25;
/** Where a node's dot sits, measured from the top of its row (level with the date line). */
const EVENT_DOT = 22;
const MARKER_DOT = 17;
/** Smaller events are slim rows between the cards; their dot sits level with the title. */
const MOMENT_DOT = 17;
/** The focus line, as a share of the visible height: what's above it has happened. */
const FOCUS = 0.32;
const EASE_IN_OUT = Easing.bezier(0.77, 0, 0.175, 1);

const AnimatedPath = Animated.createAnimatedComponent(Path);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

const dotOffset = (n: SeerahNode) => (n.kind === 'marker' ? MARKER_DOT : n.major ? EVENT_DOT : MOMENT_DOT);

/**
 * The life of the Prophet ﷺ as one journey: a line that draws itself as you scroll,
 * the Abyssinia thread and the Ta'if loop branching from it, and a header that keeps the year,
 * the period and the place on a small map.
 */
export function SeerahTimelineScreen() {
  const colors = useTheme();
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const nodes = SEERAH_NODES;
  const scrollRef = useAnimatedRef<Animated.ScrollView>();
  const scrollY = useSharedValue(0);
  const [viewport, setViewport] = useState(0);
  // Rows report where they landed one by one; publish the positions once, when all are in.
  const [rowTops, setRowTops] = useState<number[] | null>(null);
  const measured = useRef<(number | undefined)[]>(nodes.map(() => undefined));
  const onRowLayout = (i: number, y: number) => {
    measured.current[i] = y;
    const all = measured.current;
    if (all.every((t) => t !== undefined) && (!rowTops || all.some((t, j) => t !== rowTops[j]))) {
      setRowTops([...(all as number[])]);
    }
  };
  const [current, setCurrent] = useState(() =>
    Math.max(
      0,
      nodes.findIndex((n) => n.id === seerahLastNode.get()),
    ),
  );
  const read = seerahRead.useValue();

  const focus = Math.round(viewport * FOCUS);
  const centres = useMemo(() => (rowTops ? rowTops.map((t, i) => t + dotOffset(nodes[i])) : null), [rowTops, nodes]);
  const centresSV = useSharedValue<number[]>([]);
  useEffect(() => {
    if (centres) centresSV.set(centres);
  }, [centres, centresSV]);

  // Start where the reader left off, once every row has been measured.
  const restored = useRef(false);
  useEffect(() => {
    if (restored.current || !centres || !viewport) return;
    restored.current = true;
    if (current > 0)
      scrollRef.current?.scrollTo({
        y: centres[current] - focus,
        animated: false,
      });
  }, [centres, viewport, focus, current, scrollRef]);

  const onScroll = useAnimatedScrollHandler((e) => {
    scrollY.set(e.contentOffset.y);
  });

  const onStep = useCallback(
    (index: number, previous: number | null) => {
      setCurrent(index);
      seerahLastNode.set(nodes[index].id);
      // One tick as the line crosses into the Hijri years: the turning point of the journey.
      if (previous !== null && index > previous && nodes[index].kind === 'marker') Haptics.selectionAsync();
    },
    [nodes],
  );

  // Which node the focus line has reached; reported only when it changes, never per frame.
  useAnimatedReaction(
    () => {
      const c = centresSV.get();
      if (!c.length) return -1;
      const f = scrollY.get() + focus + 1;
      let at = 0;
      for (let i = 0; i < c.length; i++) if (c[i] <= f) at = i;
      return at;
    },
    (at, previous) => {
      if (at >= 0 && at !== previous) scheduleOnRN(onStep, at, previous === null || previous < 0 ? null : previous);
    },
    [focus, onStep],
  );

  const node = nodes[current];
  const event = node?.kind === 'event' ? node : findEventBefore(nodes, current);
  // The year panel and the timeline sit under the large title and rise with it as it compacts.
  const bodyStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: -Math.min(Math.max(scrollY.get(), 0), COLLAPSE) }],
  }));

  return (
    <TabFrame title="Seerah" subtitle="The life of the Prophet ﷺ" leading="menu" scrollY={scrollY}>
      <Animated.View
        style={[
          styles.body,
          {
            top: insets.top + TAB_HEADER_HEIGHT,
            bottom: -COLLAPSE,
            backgroundColor: colors.background,
          },
          bodyStyle,
        ]}>
        <View style={[styles.header, { borderBottomColor: colors.border }]}>
          <Animated.View key={current} entering={FadeIn.duration(200)} style={styles.headerText}>
            {event && event.when !== SEERAH_PERIODS[event.period] ? (
              <ThemedText type="small" themeColor="textSecondary">
                {SEERAH_PERIODS[event.period]}
              </ThemedText>
            ) : null}
            <ThemedText
              style={[styles.year, (event?.when.length ?? 0) > 12 && styles.yearLong, { color: colors.text }]}
              numberOfLines={2}>
              {event?.when}
            </ThemedText>
            {event?.note && event.note !== SEERAH_PERIODS[event.period] && event.note !== event.when ? (
              <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
                {event.note}
              </ThemedText>
            ) : null}
            {node?.draft && __DEV__ ? (
              <ThemedText type="small" themeColor="textSecondary" style={styles.draftTag}>
                Draft · awaiting review
              </ThemedText>
            ) : null}
          </Animated.View>
          <SeerahMap
            place={event?.place ?? 'makkah'}
            route={node?.kind === 'event' ? node.route : null}
            reduced={reduced}
          />
        </View>

        <View style={styles.flex} onLayout={(e) => setViewport(e.nativeEvent.layout.height)}>
          <Animated.ScrollView
            ref={scrollRef}
            onScroll={onScroll}
            scrollEventThrottle={16}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{
              paddingBottom: insets.bottom + Spacing.six,
            }}>
            {/* The opening fills the space above the first event, which starts on the focus line. */}
            <TimelineIntro minHeight={Math.max(focus - EVENT_DOT, 0)} />
            {centres ? (
              <Rail nodes={nodes} centres={centres} scrollY={scrollY} focus={focus} reduced={reduced} />
            ) : null}
            {nodes.map((n, i) => (
              <TimelineRow
                key={n.id}
                node={n}
                current={i === current}
                read={read.includes(n.id)}
                centre={centres?.[i]}
                scrollY={scrollY}
                focus={focus}
                onLayout={(e) => onRowLayout(i, e.nativeEvent.layout.y)}
              />
            ))}
            {/* The close fills the space after the last event, so it too can reach the focus line. */}
            <TimelineOutro
              minHeight={Math.max(viewport - focus - insets.bottom - Spacing.six, 0)}
              onRestart={() => scrollRef.current?.scrollTo({ y: 0, animated: !reduced })}
            />
          </Animated.ScrollView>
        </View>
      </Animated.View>
    </TabFrame>
  );
}

/** Above the first event: what this is, the verse that frames it, and a cue to start scrolling. */
/** After the last event: the verse of sending blessings on him ﷺ, how far the reader has come, and a way back. */
function TimelineOutro({ minHeight, onRestart }: { minHeight: number; onRestart: () => void }) {
  const colors = useTheme();
  const verse = useVerseDetail('33:56');
  const read = seerahRead.useValue();
  const episodes = SEERAH_NODES.filter((n) => n.kind === 'event' && n.episode && seerahEpisode(n.id));
  const done = episodes.filter((n) => read.includes(n.id)).length;
  return (
    <View style={[styles.outro, { minHeight }]}>
      <View style={[styles.outroRule, { backgroundColor: colors.accent }]} />
      <ThemedText style={[styles.introArabic, { color: colors.pageText }]}>{verse.text}</ThemedText>
      <ThemedText style={[styles.introTranslation, { color: colors.translationText }]}>{verse.translation}</ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        Al-Ahzab 33:56
      </ThemedText>
      <ThemedText type="small" themeColor="textSecondary" style={styles.outroProgress}>
        You have read {done} of {episodes.length} stories
      </ThemedText>
      <Pressable
        onPress={onRestart}
        accessibilityRole="button"
        style={({ pressed }) => [styles.outroButton, { borderColor: colors.border }, pressed && { opacity: 0.6 }]}>
        <MaterialCommunityIcons name="arrow-up" size={16} color={colors.text} />
        <ThemedText type="small" style={styles.medium}>
          Back to the beginning
        </ThemedText>
      </Pressable>
    </View>
  );
}

function TimelineIntro({ minHeight }: { minHeight: number }) {
  const colors = useTheme();
  const verse = useVerseDetail('33:21');
  const events = SEERAH_NODES.filter((n) => n.kind === 'event').length;
  // On short screens the verse's translation would push the first event out of sight.
  const short = useWindowDimensions().height < 740;
  return (
    <View style={[styles.intro, { minHeight }]}>
      <ThemedText type="small" themeColor="textSecondary">
        {events} moments in order, from his birth to his passing ﷺ
      </ThemedText>
      <View style={styles.introVerse}>
        <ThemedText style={[styles.introArabic, { color: colors.pageText }]}>{verse.text}</ThemedText>
        {short ? null : (
          <ThemedText style={[styles.introTranslation, { color: colors.translationText }]}>
            {verse.translation}
          </ThemedText>
        )}
        <ThemedText type="small" themeColor="textSecondary">
          Al-Ahzab 33:21
        </ThemedText>
      </View>
      <View style={styles.introCue}>
        <MaterialCommunityIcons name="chevron-double-down" size={18} color={colors.textSecondary} />
        <ThemedText type="small" themeColor="textSecondary">
          Scroll to begin the journey
        </ThemedText>
      </View>
    </View>
  );
}

function findEventBefore(nodes: SeerahNode[], index: number) {
  for (let i = index; i >= 0; i--) {
    const n = nodes[i];
    if (n.kind === 'event') return n;
  }
  return null;
}

/** The main line (drawn up to the focus), the threads, and every node's dot. */
function Rail({
  nodes,
  centres,
  scrollY,
  focus,
  reduced,
}: {
  nodes: SeerahNode[];
  centres: number[];
  scrollY: SharedValue<number>;
  focus: number;
  reduced: boolean;
}) {
  const colors = useTheme();
  const top = centres[0];
  const span = centres[centres.length - 1] - top;
  const height = centres[centres.length - 1] + 80;
  const at = (id: string | undefined) => (id ? centres[nodes.findIndex((n) => n.id === id)] : undefined);

  const lineStyle = useAnimatedStyle(() => ({
    transform: [
      {
        scaleY: reduced ? 1 : Math.min(Math.max((scrollY.get() + focus - top) / span, 0), 1),
      },
    ],
  }));

  return (
    <View pointerEvents="none" style={[styles.rail, { height }]}>
      <View style={[styles.line, { top, height: span, backgroundColor: colors.border }]} />
      <Animated.View
        style={[styles.line, styles.lineOrigin, { top, height: span, backgroundColor: colors.accent }, lineStyle]}
      />
      <Svg width={RAIL} height={height} style={StyleSheet.absoluteFill}>
        {SEERAH_THREADS.map((t) => {
          if (t.loop) {
            const y = at(t.loop);
            if (y === undefined) return null;
            const i = nodes.findIndex((n) => n.id === t.loop);
            const h = Math.min(76, (centres[i + 1] ?? y + 100) - y - 12);
            const d = `M${LINE_X} ${y} C ${LINE_X} ${y + h * 0.3}, ${TAIF_X} ${y + h * 0.15}, ${TAIF_X} ${y + h * 0.5} C ${TAIF_X} ${y + h * 0.85}, ${LINE_X} ${y + h * 0.7}, ${LINE_X} ${y + h}`;
            return (
              <Thread
                key={t.id}
                d={d}
                from={y}
                to={y + h}
                length={h * 1.6}
                scrollY={scrollY}
                focus={focus}
                reduced={reduced}
              />
            );
          }
          const a = at(t.from);
          const b = at(t.to);
          if (a === undefined || b === undefined) return null;
          const d = `M${LINE_X} ${a} C ${LINE_X} ${a + 26}, ${ABYSSINIA_X} ${a + 16}, ${ABYSSINIA_X} ${a + 46} L ${ABYSSINIA_X} ${b - 46} C ${ABYSSINIA_X} ${b - 16}, ${LINE_X} ${b - 26}, ${LINE_X} ${b}`;
          return (
            <Thread
              key={t.id}
              d={d}
              from={a}
              to={b}
              length={b - a + 40}
              scrollY={scrollY}
              focus={focus}
              reduced={reduced}
              dashed
            />
          );
        })}
      </Svg>
      {nodes.map((n, i) => (
        <Dot key={n.id} node={n} centre={centres[i]} scrollY={scrollY} focus={focus} />
      ))}
    </View>
  );
}

/** A thread off the main line: a quiet track, and a stroke that follows the focus along it. */
function Thread({
  d,
  from,
  to,
  length,
  scrollY,
  focus,
  reduced,
  dashed,
}: {
  d: string;
  from: number;
  to: number;
  length: number;
  scrollY: SharedValue<number>;
  focus: number;
  reduced: boolean;
  dashed?: boolean;
}) {
  const colors = useTheme();
  const props = useAnimatedProps(() => {
    const p = reduced ? 1 : Math.min(Math.max((scrollY.get() + focus - from) / (to - from), 0), 1);
    return { strokeDashoffset: length * (1 - p) };
  });
  return (
    <>
      <Path
        d={d}
        fill="none"
        stroke={colors.border}
        strokeWidth={1.5}
        strokeDasharray={dashed ? [3, 4] : undefined}
      />
      <AnimatedPath
        d={d}
        fill="none"
        stroke={colors.accent}
        strokeOpacity={0.75}
        strokeWidth={1.5}
        strokeDasharray={[length, length]}
        animatedProps={props}
      />
    </>
  );
}

/** A node on the line: an outline ahead of the focus, filled once the journey reaches it. */
function Dot({
  node,
  centre,
  scrollY,
  focus,
}: {
  node: SeerahNode;
  centre: number;
  scrollY: SharedValue<number>;
  focus: number;
}) {
  const colors = useTheme();
  const marker = node.kind === 'marker';
  const size = marker ? 10 : node.major ? 14 : 8;
  const fill = useAnimatedStyle(() => ({
    opacity: interpolate(scrollY.get() + focus - centre, [-14, 0], [0, 1], 'clamp'),
  }));
  const frame = {
    left: LINE_X - size / 2,
    top: centre - size / 2,
    width: size,
    height: size,
    borderRadius: marker ? 2 : size / 2,
    transform: marker ? [{ rotate: '45deg' }] : undefined,
  };
  return (
    <View style={[styles.dot, frame, { backgroundColor: colors.background, borderColor: colors.accent }]}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: colors.accent }, fill]} />
    </View>
  );
}

function TimelineRow({
  node,
  current,
  read,
  centre,
  scrollY,
  focus,
  onLayout,
}: {
  node: SeerahNode;
  current: boolean;
  read: boolean;
  centre: number | undefined;
  scrollY: SharedValue<number>;
  focus: number;
  onLayout: (e: LayoutChangeEvent) => void;
}) {
  const colors = useTheme();
  const db = useSQLiteContext();
  // What's still ahead of the focus line is dimmed: the journey hasn't reached it yet.
  const ahead = useAnimatedStyle(() => ({
    opacity: centre === undefined ? 1 : interpolate(centre - scrollY.get() - focus, [16, 220], [1, 0.4], 'clamp'),
  }));

  if (node.kind === 'marker') {
    return (
      <Animated.View onLayout={onLayout} style={[styles.row, ahead]}>
        <View style={styles.railSpace} />
        <View style={[styles.marker, { backgroundColor: colors.background, borderColor: colors.border }]}>
          <ThemedText type="small" style={[styles.markerText, styles.medium]}>
            {node.title}
          </ThemedText>
        </View>
      </Animated.View>
    );
  }

  const opens = node.episode && !!seerahEpisode(node.id);
  const place = SEERAH_PLACES[node.place]?.name;
  const label = `${node.when}, ${place}. ${node.title}${read ? '. Read' : ''}`;

  // The smaller events between the big cards: a slim row on the same line, title and date.
  if (!node.major) {
    return (
      <Animated.View onLayout={onLayout} style={[styles.momentRow, ahead]}>
        <View style={styles.railSpace} />
        <Pressable
          onPress={opens ? () => router.push(`/seerah/${node.id}`) : undefined}
          disabled={!opens}
          accessibilityRole={opens ? 'button' : undefined}
          accessibilityLabel={label}
          style={({ pressed }) => [styles.moment, pressed && { opacity: 0.6 }]}>
          <View style={styles.flex}>
            <ThemedText style={[styles.momentTitle, current && styles.current]}>{node.title}</ThemedText>
            <ThemedText type="small" themeColor="textSecondary" numberOfLines={1} style={styles.momentWhen}>
              {node.when}
              {node.note && node.note !== node.when ? ` · ${node.note}` : ''}
            </ThemedText>
          </View>
          {read ? (
            <MaterialCommunityIcons name="check" size={16} color={colors.text} />
          ) : opens ? (
            <MaterialCommunityIcons name="chevron-right" size={18} color={colors.textSecondary} />
          ) : null}
        </Pressable>
      </Animated.View>
    );
  }

  const threadStart = SEERAH_THREADS.find((t) => t.from === node.id && t.label);
  return (
    <Animated.View onLayout={onLayout} style={[styles.row, ahead]}>
      <View style={styles.railSpace} />
      <Pressable
        onPress={opens ? () => router.push(`/seerah/${node.id}`) : undefined}
        disabled={!opens}
        accessibilityRole={opens ? 'button' : undefined}
        accessibilityLabel={label}
        style={({ pressed }) => [
          styles.card,
          {
            backgroundColor: colors.surface,
            borderColor: current ? colors.accent : colors.border,
          },
          pressed && { transform: [{ scale: 0.98 }] },
        ]}>
        <View style={styles.cardTop}>
          <ThemedText type="small" themeColor="textSecondary" style={styles.flex} numberOfLines={1}>
            {node.when} · {node.note}
          </ThemedText>
          {read ? <MaterialCommunityIcons name="check" size={16} color={colors.text} /> : null}
        </View>
        <ThemedText style={[styles.cardTitle, node.major && styles.cardTitleMajor, current && styles.current]}>{node.title}</ThemedText>
        {threadStart ? (
          <View style={styles.threadNote}>
            <ThemedText type="small" themeColor="textSecondary" style={styles.flex}>
              The dashed line follows the {threadStart.label}, until{' '}
              {SEERAH_NODES.find((n) => n.id === threadStart.to)?.title.split(':')[0] ?? 'their return'}
            </ThemedText>
          </View>
        ) : null}
        {node.verses.length || opens ? (
          <View style={styles.chips}>
            {node.verses.map((v) => (
              <Pressable
                key={v.label}
                onPress={() => openVerse(db, v.from)}
                hitSlop={6}
                accessibilityRole="button"
                accessibilityLabel={`Open Quran ${v.label}`}
                style={[styles.chip, { borderColor: colors.border }]}>
                <MaterialCommunityIcons name="book-open-page-variant-outline" size={13} color={colors.text} />
                <ThemedText type="small" style={styles.chipText}>
                  {v.label}
                </ThemedText>
              </Pressable>
            ))}
            {opens ? (
              <View style={[styles.chip, { borderColor: colors.accent }]}>
                <ThemedText type="small" style={[styles.chipText, styles.current]}>
                  Read the episode ›
                </ThemedText>
              </View>
            ) : null}
          </View>
        ) : null}
      </Pressable>
    </Animated.View>
  );
}

/**
 * A schematic map of the Hijaz (not to scale): the Red Sea, the places of the Seerah, a dot
 * that travels to the current place, and the route of a journey drawn as it's reached.
 */
function SeerahMap({ place, route, reduced }: { place: string; route: [string, string] | null; reduced: boolean }) {
  const colors = useTheme();
  const p = SEERAH_PLACES[place] ?? SEERAH_PLACES.makkah;
  const duration = reduced ? 0 : 450;
  const dot = useAnimatedProps(() => ({
    cx: withTiming(p.x, { duration, easing: EASE_IN_OUT }),
    cy: withTiming(p.y, { duration, easing: EASE_IN_OUT }),
  }));

  const from = route ? SEERAH_PLACES[route[0]] : null;
  const to = route ? SEERAH_PLACES[route[1]] : null;
  const routeD =
    from && to ? `M${from.x} ${from.y} Q ${(from.x + to.x) / 2 + 10} ${(from.y + to.y) / 2} ${to.x} ${to.y}` : null;
  const routeLength = from && to ? Math.hypot(to.x - from.x, to.y - from.y) * 1.2 : 0;
  const drawn = useSharedValue(1);
  useEffect(() => {
    drawn.set(0);
    drawn.set(withTiming(1, { duration: reduced ? 0 : 700, easing: EASE_IN_OUT }));
  }, [routeD, reduced, drawn]);
  const routeProps = useAnimatedProps(() => ({
    strokeDashoffset: routeLength * (1 - drawn.get()),
  }));

  return (
    <View accessible accessibilityLabel={`Map: ${p.name}`}>
      <Svg width={112} height={92} viewBox="0 0 92 76">
        <Path d="M31 0 C 35 20, 31 42, 22 76" fill="none" stroke={colors.backgroundSelected} strokeWidth={6} />
        {Object.entries(SEERAH_PLACES).map(([key, q]) => (
          <Circle key={key} cx={q.x} cy={q.y} r={1.6} fill={colors.textSecondary} opacity={0.5} />
        ))}
        {routeD ? (
          <AnimatedPath
            d={routeD}
            fill="none"
            stroke={colors.accent}
            strokeWidth={1.2}
            strokeDasharray={[routeLength, routeLength]}
            animatedProps={routeProps}
          />
        ) : null}
        <AnimatedCircle r={6} fill={colors.accent} opacity={0.25} animatedProps={dot} />
        <AnimatedCircle r={3.2} fill={colors.accent} animatedProps={dot} />
      </Svg>
      <ThemedText type="small" themeColor="textSecondary" style={styles.mapLabel} numberOfLines={1}>
        {p.name}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  body: {
    position: 'absolute',
    left: 0,
    right: 0,
  },
  outro: {
    gap: Spacing.two,
    paddingHorizontal: Spacing.edge,
    paddingTop: Spacing.five,
  },
  outroRule: {
    width: 28,
    height: 2,
    borderRadius: 1,
    marginBottom: Spacing.two,
  },
  outroProgress: {
    marginTop: Spacing.three,
  },
  outroButton: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: Spacing.one + 2,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    marginTop: Spacing.two,
  },
  yearLong: {
    fontSize: 22,
    lineHeight: 28,
  },
  intro: {
    justifyContent: 'flex-end',
    gap: Spacing.two,
    paddingHorizontal: Spacing.edge,
    paddingTop: Spacing.four,
    paddingBottom: Spacing.four,
  },
  introVerse: {
    gap: Spacing.one,
    marginTop: Spacing.two,
  },
  introArabic: {
    fontSize: 19,
    lineHeight: 36,
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  introTranslation: {
    fontSize: 15,
    lineHeight: 22,
    fontWeight: 400,
  },
  introCue: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    marginTop: Spacing.two,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingHorizontal: Spacing.edge,
    paddingTop: Spacing.two,
    paddingBottom: Spacing.three,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerText: {
    flex: 1,
    gap: 2,
  },
  year: {
    fontFamily: Fonts.serif,
    fontSize: 32,
    lineHeight: 40,
    letterSpacing: -0.6,
  },
  medium: {
    fontWeight: 500,
  },
  current: {
    fontWeight: 600,
  },
  draftTag: {
    fontSize: 12,
  },
  mapLabel: {
    position: 'absolute',
    right: 0,
    bottom: -2,
    fontSize: 12,
  },
  rail: {
    position: 'absolute',
    left: 0,
    top: 0,
    width: RAIL,
  },
  line: {
    position: 'absolute',
    left: LINE_X - 0.5,
    width: 1,
  },
  lineOrigin: {
    transformOrigin: 'top',
  },
  dot: {
    position: 'absolute',
    borderWidth: 1,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    paddingRight: Spacing.edge,
    marginBottom: Spacing.three,
  },
  momentRow: {
    flexDirection: 'row',
    paddingRight: Spacing.edge,
    marginBottom: Spacing.two,
  },
  moment: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    minHeight: 44,
    paddingTop: 6,
    paddingBottom: 4,
    paddingLeft: Spacing.three,
  },
  momentTitle: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: 400,
  },
  momentWhen: {
    fontSize: 13,
    lineHeight: 18,
  },
  railSpace: {
    width: RAIL,
  },
  card: {
    flex: 1,
    borderRadius: Radius.card,
    borderWidth: 1,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two + 4,
    gap: 2,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  cardTitle: {
    fontSize: 16,
    lineHeight: 22,
  },
  cardTitleMajor: {
    fontSize: 18,
    lineHeight: 24,
    fontWeight: 500,
  },
  threadNote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    marginTop: Spacing.one,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
    marginTop: Spacing.two,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderRadius: Radius.full,
    paddingHorizontal: Spacing.two + 2,
    paddingVertical: 3,
  },
  chipText: {
    fontSize: 12,
    lineHeight: 16,
  },
  marker: {
    flex: 1,
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderRadius: Radius.full,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
  },
  markerText: {
    textAlign: 'center',
  },
});
