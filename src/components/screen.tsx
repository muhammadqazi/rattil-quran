import type { PropsWithChildren, ReactNode } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import Animated, {
  interpolate,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  type SharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useDrawer } from '@/components/side-drawer';
import { ThemedText } from '@/components/themed-text';
import { IconButton, IconSpacer, Type } from '@/components/ui';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';
import { goBack } from '@/utils/navigation';

// The header's fixed geometry (from the design canvas), so the collapse needs no measuring.
/** The icon bar: menu or back on the left, the screen's own action on the right. */
const BAR = 44;
const TITLE_TOP = 16;
const TITLE_LINE = 36;
const SUB_GAP = 4;
const SUB_LINE = 22;
const BOTTOM_PAD = 18;
/** Full height of the header: icon bar plus the large title block under it. */
export const TAB_HEADER_HEIGHT = BAR + TITLE_TOP + TITLE_LINE + SUB_GAP + SUB_LINE + BOTTOM_PAD;
/** How far the header slides up before it sticks: the title block scrolls away, the bar stays. */
export const COLLAPSE = TAB_HEADER_HEIGHT - BAR;

/**
 * The button left of the title: the menu on the main pages, back on screens opened from them,
 * close on sheets. Left out, it's back.
 */
export type HeaderLeading = 'menu' | 'back' | 'close' | 'none';

export type HeaderProps = {
  title: string;
  subtitle?: string;
  /** Optional element rendered to the right of the title (e.g. a settings button). */
  accessory?: ReactNode;
  leading?: HeaderLeading;
  /** A small title that always shows centred in the icon bar (e.g. "Prayer times" over a countdown). */
  barTitle?: string;
};

/**
 * Standard screen: a large light title that tucks into a compact sticky header on scroll.
 * Every screen in the app uses this header, through `Screen`, `ToolScroll` or `TabFrame`.
 */
export function Screen({ title, subtitle, accessory, leading, barTitle, children }: PropsWithChildren<HeaderProps>) {
  const { scrollY, onScroll, contentTop } = useTabScroll(leading);
  return (
    <TabFrame title={title} subtitle={subtitle} accessory={accessory} leading={leading} barTitle={barTitle} scrollY={scrollY}>
      <Animated.ScrollView
        showsVerticalScrollIndicator={false}
        onScroll={onScroll}
        scrollEventThrottle={16}
        contentContainerStyle={[styles.content, { paddingTop: contentTop }]}>
        {children}
      </Animated.ScrollView>
    </TabFrame>
  );
}

/** Where the header starts: under the status bar, or at the top of an iOS sheet. */
function useHeaderTop(leading?: HeaderLeading) {
  const insets = useSafeAreaInsets();
  return leading === 'close' && Platform.OS === 'ios' ? Spacing.two : insets.top;
}

/** Scroll offset for a screen's list, and where its content should start (below the header). */
export function useTabScroll(leading?: HeaderLeading) {
  const top = useHeaderTop(leading);
  const scrollY = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler({
    onScroll: (e) => {
      scrollY.value = e.contentOffset.y;
    },
  });
  return { scrollY, onScroll, contentTop: top + TAB_HEADER_HEIGHT };
}

/**
 * Lays a tab out: its scrolling content fills the screen, the header floats over the top,
 * and a strip under the status bar hides the header as it slides up.
 */
export function TabFrame({
  title,
  subtitle,
  accessory,
  leading,
  barTitle,
  scrollY,
  children,
}: PropsWithChildren<HeaderProps & { scrollY: SharedValue<number> }>) {
  const colors = useTheme();
  const top = useHeaderTop(leading);
  return (
    <View style={[styles.flex, { backgroundColor: colors.background }]}>
      {children}
      <TabHeader title={title} subtitle={subtitle} accessory={accessory} leading={leading} barTitle={barTitle} scrollY={scrollY} top={top} />
      <View style={[styles.statusCover, { height: top, backgroundColor: colors.background }]} />
    </View>
  );
}

/**
 * The header every page shares (design canvas): a 44pt icon bar, then the large title
 * (Manrope 600, 30/-0.9) and a grey line under it. Scrolling slides the title block away under
 * the bar, where a small centred title fades in; pulling down never moves it.
 */
function TabHeader({
  title,
  subtitle,
  accessory,
  leading,
  barTitle,
  scrollY,
  top,
}: HeaderProps & { scrollY: SharedValue<number>; top: number }) {
  const colors = useTheme();
  const drawer = useDrawer();
  const { t } = useT();
  const kind = leading ?? 'back';
  const slide = useAnimatedStyle(() => ({
    transform: [{ translateY: -Math.min(Math.max(scrollY.value, 0), COLLAPSE) }],
  }));
  // The bar moves back down by as much as the header slid up, so it stays put.
  const barStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: Math.min(Math.max(scrollY.value, 0), COLLAPSE) }],
  }));
  const bigStyle = useAnimatedStyle(() => ({
    opacity: interpolate(scrollY.value, [0, COLLAPSE * 0.7], [1, 0], 'clamp'),
  }));
  const smallStyle = useAnimatedStyle(() => ({
    opacity: barTitle ? 1 : interpolate(scrollY.value, [COLLAPSE * 0.6, COLLAPSE], [0, 1], 'clamp'),
  }));
  const dividerStyle = useAnimatedStyle(() => ({
    opacity: interpolate(scrollY.value, [COLLAPSE * 0.8, COLLAPSE + 8], [0, 1], 'clamp'),
  }));

  return (
    <Animated.View style={[styles.header, { top }, slide]}>
      <Animated.View style={[styles.bigBlock, { backgroundColor: colors.background }, bigStyle]}>
        <ThemedText
          accessibilityRole="header"
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.7}
          style={Type.title}>
          {title}
        </ThemedText>
        {subtitle ? (
          <ThemedText themeColor="textSecondary" numberOfLines={1} style={[Type.body, styles.subtitle]}>
            {subtitle}
          </ThemedText>
        ) : null}
      </Animated.View>
      <Animated.View style={[styles.bar, { backgroundColor: colors.background }, barStyle]}>
        <View style={styles.barInner}>
          {kind === 'none' ? (
            <IconSpacer />
          ) : kind === 'menu' && drawer ? (
            <MenuButton onPress={drawer.open} open={drawer.isOpen} />
          ) : (
            <IconButton
              icon={kind === 'close' ? 'close' : 'back'}
              size={kind === 'close' ? 20 : 22}
              label={kind === 'close' ? t('common.close') : t('common.back')}
              onPress={goBack}
            />
          )}
          <Animated.View style={[styles.smallTitle, smallStyle]} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
            <ThemedText numberOfLines={1} style={[Type.label, styles.center]}>
              {barTitle ?? title}
            </ThemedText>
          </Animated.View>
          <View style={styles.accessory}>{accessory ?? <IconSpacer />}</View>
        </View>
        <Animated.View style={[styles.divider, { backgroundColor: colors.divider }, dividerStyle]} />
      </Animated.View>
    </Animated.View>
  );
}

/** Opens the full-screen menu. */
export function MenuButton({ onPress }: { onPress: () => void; open?: boolean }) {
  const { t } = useT();
  return <IconButton icon="menu" label={t('common.menu')} onPress={onPress} />;
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 24,
    paddingBottom: Spacing.five,
    gap: Spacing.four,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
  statusCover: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
  },
  header: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: TAB_HEADER_HEIGHT,
  },
  bar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: BAR,
  },
  barInner: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
  smallTitle: {
    flex: 1,
    paddingHorizontal: Spacing.two,
  },
  center: {
    textAlign: 'center',
  },
  accessory: {
    minWidth: 44,
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  bigBlock: {
    position: 'absolute',
    top: BAR,
    left: 0,
    right: 0,
    height: TAB_HEADER_HEIGHT - BAR,
    paddingTop: TITLE_TOP,
    paddingHorizontal: 24,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
  subtitle: {
    marginTop: SUB_GAP,
  },
  divider: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: StyleSheet.hairlineWidth * 2,
  },
});
