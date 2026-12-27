import { useEffect, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, {
  cubicBezier,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { Icon, type IconName } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { Manrope } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

/**
 * Building blocks shared by every screen, sized and coloured from the design canvas
 * (black and white; Manrope 600 titles; hairline borders; one filled pill per screen).
 * Every control here is drawn by the app, never a native widget.
 */

export const MIN_TOUCH = 44;
const PRESS = cubicBezier(0.23, 1, 0.32, 1);

/** Type sizes from the canvas. */
export const Type = StyleSheet.create({
  /** Big page title (Quran, Prayer times…). */
  title: { fontFamily: Manrope.semibold, fontSize: 30, lineHeight: 36, letterSpacing: -0.9 },
  /** Full-screen menu items. */
  menu: { fontFamily: Manrope.semibold, fontSize: 26, lineHeight: 32, letterSpacing: -0.5 },
  /** Centred header title, row titles. */
  label: { fontFamily: Manrope.semibold, fontSize: 15, lineHeight: 20, letterSpacing: -0.15 },
  body: { fontFamily: Manrope.regular, fontSize: 15, lineHeight: 22 },
  small: { fontFamily: Manrope.regular, fontSize: 14, lineHeight: 20 },
  caption: { fontFamily: Manrope.regular, fontSize: 13, lineHeight: 18 },
  tiny: { fontFamily: Manrope.regular, fontSize: 11, lineHeight: 14 },
});

/** Text in one of the canvas sizes; `muted` for the grey secondary colour. */
export function Txt({
  kind = 'body',
  muted = false,
  style,
  children,
  numberOfLines,
}: {
  kind?: keyof typeof Type;
  muted?: boolean;
  style?: StyleProp<TextStyle>;
  children: ReactNode;
  numberOfLines?: number;
}) {
  return (
    <ThemedText themeColor={muted ? 'textSecondary' : 'text'} numberOfLines={numberOfLines} style={[Type[kind], style]}>
      {children}
    </ThemedText>
  );
}

const dim = ({ pressed }: { pressed: boolean }) => (pressed ? { opacity: 0.6 } : null);

/** A 44-point icon button for headers. */
export function IconButton({
  icon,
  label,
  onPress,
  size = 22,
  filled = false,
  color,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  size?: number;
  filled?: boolean;
  color?: string;
}) {
  const colors = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={4} style={(s) => [styles.iconButton, dim(s)]}>
      <Icon name={icon} color={color ?? colors.text} size={size} filled={filled} />
    </Pressable>
  );
}

/** Empty space the size of an icon button, to keep a header title centred. */
export const IconSpacer = () => <View style={styles.iconButton} />;

/** Screen header: left action, centred title (or any node), right action. */
export function Header({ left, title, right, style }: { left?: ReactNode; title?: ReactNode; right?: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.header, style]}>
      {left ?? <IconSpacer />}
      {typeof title === 'string' ? (
        <ThemedText accessibilityRole="header" numberOfLines={1} style={[Type.label, styles.headerTitle]}>
          {title}
        </ThemedText>
      ) : (
        title ?? <View style={{ flex: 1 }} />
      )}
      {right ?? <IconSpacer />}
    </View>
  );
}

/** Round action button (the ayah rail, player controls). `primary` is the filled one. */
export function CircleButton({
  icon,
  label,
  onPress,
  primary = false,
  active = false,
  busy = false,
  size = 48,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  primary?: boolean;
  active?: boolean;
  busy?: boolean;
  size?: number;
}) {
  const colors = useTheme();
  const fg = primary ? colors.onAccent : colors.text;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: active, busy }}
      onPress={onPress}
      hitSlop={size < MIN_TOUCH ? (MIN_TOUCH - size) / 2 : 0}
      style={(s) => [
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: primary ? colors.accent : 'transparent',
          borderWidth: primary ? 0 : 1,
          borderColor: colors.border,
        },
        styles.center,
        dim(s),
      ]}>
      {busy ? <ActivityIndicator color={fg} /> : <Icon name={icon} color={fg} size={primary ? Math.round(size / 3) : Math.round(size * 0.42)} filled={active} />}
    </Pressable>
  );
}

/** Full-width pill button (56 points). One `primary` per screen. */
export function PillButton({
  label,
  onPress,
  variant = 'primary',
  icon,
  style,
  disabled = false,
  height = 56,
}: {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'outline' | 'plain';
  icon?: IconName;
  style?: StyleProp<ViewStyle>;
  disabled?: boolean;
  height?: number;
}) {
  const colors = useTheme();
  const primary = variant === 'primary';
  const fg = primary ? colors.onAccent : colors.text;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={(s) => [
        styles.pill,
        { height, borderRadius: height / 2 },
        primary && { backgroundColor: colors.accent },
        variant === 'outline' && { borderWidth: 1, borderColor: colors.border },
        disabled && { opacity: 0.4 },
        dim(s),
        style,
      ]}>
      {icon && <Icon name={icon} color={fg} size={16} filled={icon === 'play'} />}
      {variant === 'plain' ? (
        <ThemedText themeColor="textSecondary" style={Type.small}>
          {label}
        </ThemedText>
      ) : (
        <ThemedText style={[Type.label, { fontSize: height >= 52 ? 16 : 15, color: fg }]}>{label}</ThemedText>
      )}
    </Pressable>
  );
}

/** Rounded choice chip (40 high): filled when selected, outlined otherwise. */
export function Chip({
  label,
  selected = false,
  onPress,
  icon,
  meta,
  outlineSelected = false,
}: {
  label: string;
  selected?: boolean;
  onPress: () => void;
  icon?: IconName;
  /** Small grey text after the label (e.g. "new"). */
  meta?: string;
  /** Mark the selected chip with a white outline instead of a fill (Tasbih's phrase chips). */
  outlineSelected?: boolean;
}) {
  const colors = useTheme();
  const filled = selected && !outlineSelected;
  const fg = filled ? colors.onAccent : colors.text;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={(s) => [
        styles.chip,
        filled ? { backgroundColor: colors.accent } : { borderWidth: 1, borderColor: selected ? colors.text : colors.border },
        dim(s),
      ]}>
      {icon ? <Icon name={icon} color={fg} size={16} /> : null}
      <ThemedText style={[Type.small, { color: fg }]}>{label}</ThemedText>
      {meta ? <ThemedText style={[Type.tiny, { color: filled ? fg : colors.textSecondary }]}>{meta}</ThemedText> : null}
    </Pressable>
  );
}

/** A pill-shaped segmented control (Surahs / Juz / Bookmarks, 33 / 99 / 100). */
export function Segmented<T extends string | number>({
  options,
  value,
  onChange,
  height = 34,
}: {
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  height?: number;
}) {
  const colors = useTheme();
  return (
    <View accessibilityRole="tablist" style={[styles.segmented, { borderColor: colors.border }]}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={String(o.value)}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(o.value)}
            style={[styles.segment, { height, borderRadius: height / 2 }, on && { backgroundColor: colors.accent }]}>
            <ThemedText numberOfLines={1} style={[Type.small, { fontFamily: Manrope.medium, color: on ? colors.onAccent : colors.textSecondary }]}>
              {o.label}
            </ThemedText>
          </Pressable>
        );
      })}
    </View>
  );
}

/** The thin segmented bar at the top of onboarding. */
export function StepBar({ step, total }: { step: number; total: number }) {
  const colors = useTheme();
  return (
    <View style={styles.stepBar} accessibilityLabel={t('common.stepOf', { n: step, total })}>
      {Array.from({ length: total }, (_, i) => (
        <View key={i} style={[styles.step, { backgroundColor: i < step - 1 ? colors.accent : colors.border }]}>
          {i === step - 1 && <StepFill color={colors.accent} />}
        </View>
      ))}
    </View>
  );
}

/** The current step's segment fills in as its screen slides in (at once with Reduce Motion). */
function StepFill({ color }: { color: string }) {
  const reduced = useReducedMotion();
  const progress = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    if (!reduced) progress.set(withDelay(150, withTiming(1, { duration: 450, easing: Easing.bezier(0.23, 1, 0.32, 1) })));
  }, [progress, reduced]);
  const fill = useAnimatedStyle(() => ({ width: `${progress.get() * 100}%` }));
  return <Animated.View style={[styles.stepFill, { backgroundColor: color }, fill]} />;
}

/** A black-and-white switch drawn by the app (no native Switch). */
export function Toggle({ value, onChange, label }: { value: boolean; onChange: (v: boolean) => void; label: string }) {
  const colors = useTheme();
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value }}
      hitSlop={8}
      onPress={() => onChange(!value)}
      style={[
        styles.toggle,
        { backgroundColor: value ? colors.accent : 'transparent', borderColor: value ? colors.accent : colors.border },
      ]}>
      <Animated.View
        style={[
          styles.knob,
          { backgroundColor: value ? colors.onAccent : colors.textSecondary, transform: [{ translateX: value ? 20 : 0 }] },
          { transitionProperty: 'transform', transitionDuration: 150, transitionTimingFunction: PRESS },
        ]}
      />
    </Pressable>
  );
}

/** A thin rule between rows. */
export function Divider({ style }: { style?: StyleProp<ViewStyle> }) {
  const colors = useTheme();
  return <View style={[{ height: StyleSheet.hairlineWidth * 2, backgroundColor: colors.divider }, style]} />;
}

/** A plain list row: title, optional grey meta under it, optional trailing node, hairline under. */
export function Row({
  title,
  meta,
  trailing,
  leading,
  onPress,
  accessibilityLabel,
}: {
  title: ReactNode;
  meta?: ReactNode;
  trailing?: ReactNode;
  leading?: ReactNode;
  onPress?: () => void;
  accessibilityLabel?: string;
}) {
  const colors = useTheme();
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={accessibilityLabel}
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => [styles.row, { borderBottomColor: colors.divider }, pressed && { backgroundColor: colors.backgroundSelected }]}>
      {leading}
      <View style={{ flex: 1, gap: 2 }}>
        {typeof title === 'string' ? <Txt kind="label">{title}</Txt> : title}
        {typeof meta === 'string' ? (
          <Txt kind="caption" muted>
            {meta}
          </Txt>
        ) : (
          meta
        )}
      </View>
      {trailing}
    </Pressable>
  );
}

/** A dark-safe panel: the surface colour with a hairline border (never a white box on black). */
export function Panel({ children, style, onPress, accessibilityLabel }: { children: ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void; accessibilityLabel?: string }) {
  const colors = useTheme();
  const box = [styles.panel, { backgroundColor: colors.surface, borderColor: colors.border }, style];
  if (!onPress) return <View style={box}>{children}</View>;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel} onPress={onPress} style={(s) => [box, dim(s)]}>
      {children}
    </Pressable>
  );
}

const SHEET_SPRING = { duration: 300, dampingRatio: 0.9, overshootClamping: true } as const;

/**
 * A bottom sheet over a dimmed screen: grab handle, optional title row, scrollable content.
 * Drag down or tap outside to close. Rendered in a transparent Modal so it sits above everything.
 */
export function Sheet({
  visible,
  onClose,
  title,
  right,
  children,
  scroll = true,
  maxHeight = '88%',
}: {
  visible: boolean;
  onClose: () => void;
  title?: string;
  right?: ReactNode;
  children: ReactNode;
  scroll?: boolean;
  maxHeight?: `${number}%` | number;
}) {
  const colors = useTheme();
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const y = useSharedValue(800);
  const fade = useSharedValue(0);

  useEffect(() => {
    if (visible) {
      y.set(reduced ? 0 : 800);
      if (!reduced) y.set(withSpring(0, SHEET_SPRING));
      fade.set(withTiming(1, { duration: 200 }));
    }
  }, [visible, y, fade, reduced]);

  const close = () => {
    fade.set(withTiming(0, { duration: 180 }));
    if (reduced) return onClose();
    y.set(withTiming(800, { duration: 220, easing: Easing.bezier(0.32, 0.72, 0, 1) }, (done) => done && scheduleOnRN(onClose)));
  };

  const pan = Gesture.Pan()
    .activeOffsetY(8)
    .onUpdate((e) => {
      y.set(Math.max(0, e.translationY));
    })
    .onEnd((e) => {
      if (e.translationY > 120 || e.velocityY > 800) {
        fade.set(withTiming(0, { duration: 180 }));
        y.set(withSpring(900, { ...SHEET_SPRING, velocity: e.velocityY }, (done) => done && scheduleOnRN(onClose)));
      } else y.set(withSpring(0, { ...SHEET_SPRING, velocity: e.velocityY }));
    });

  const sheetStyle = useAnimatedStyle(() => ({ transform: [{ translateY: y.get() }] }));
  const scrimStyle = useAnimatedStyle(() => ({ opacity: fade.get() }));

  return (
    <Modal visible={visible} transparent animationType="none" statusBarTranslucent navigationBarTranslucent onRequestClose={close}>
      <GestureHandlerRootView style={{ flex: 1 }}>
        <Animated.View style={[StyleSheet.absoluteFill, styles.scrim, scrimStyle]}>
          <Pressable accessibilityRole="button" accessibilityLabel={t('common.close')} style={{ flex: 1 }} onPress={close} />
        </Animated.View>
        <Animated.View
          style={[
            styles.sheet,
            { backgroundColor: colors.background, borderColor: colors.border, maxHeight, paddingBottom: insets.bottom + 8 },
            sheetStyle,
          ]}>
          <GestureDetector gesture={pan}>
            <View>
              <View style={styles.grabWrap}>
                <View style={[styles.grab, { backgroundColor: colors.border }]} />
              </View>
              {title ? (
                <View style={styles.sheetHead}>
                  <Txt kind="label" style={{ fontSize: 17, lineHeight: 22 }}>
                    {title}
                  </Txt>
                  {right ?? <IconButton icon="close" size={20} label={t('common.close')} onPress={close} />}
                </View>
              ) : null}
            </View>
          </GestureDetector>
          {scroll ? (
            <ScrollView contentContainerStyle={styles.sheetBody} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
              {children}
            </ScrollView>
          ) : (
            <View style={[styles.sheetBody, { flexShrink: 1 }]}>{children}</View>
          )}
        </Animated.View>
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  iconButton: { width: MIN_TOUCH, height: MIN_TOUCH, alignItems: 'center', justifyContent: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: MIN_TOUCH, paddingHorizontal: 10 },
  headerTitle: { flex: 1, textAlign: 'center' },
  center: { alignItems: 'center', justifyContent: 'center' },
  pill: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 20 },
  chip: { height: 40, paddingHorizontal: 16, borderRadius: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  segmented: { flexDirection: 'row', borderWidth: 1, borderRadius: 999, padding: 3 },
  segment: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  stepBar: { flex: 1, flexDirection: 'row', gap: 4 },
  step: { flex: 1, height: 3, borderRadius: 2, overflow: 'hidden' },
  stepFill: { position: 'absolute', top: 0, bottom: 0, start: 0 },
  toggle: { width: 48, height: 28, borderRadius: 14, borderWidth: 1, padding: 3, justifyContent: 'center' },
  knob: { width: 20, height: 20, borderRadius: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 56, paddingVertical: 12, borderBottomWidth: 1 },
  panel: { borderRadius: 18, borderWidth: 1, padding: 16 },
  scrim: { backgroundColor: 'rgba(0,0,0,0.55)' },
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, borderTopLeftRadius: 28, borderTopRightRadius: 28, borderWidth: 1, borderBottomWidth: 0 },
  grabWrap: { alignItems: 'center', paddingTop: 10, paddingBottom: 6 },
  grab: { width: 36, height: 4, borderRadius: 2 },
  sheetHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingStart: 20, paddingEnd: 8, minHeight: 48 },
  sheetBody: { paddingHorizontal: 20, paddingBottom: 12 },
});
