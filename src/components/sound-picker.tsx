import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Icon } from '@/components/icon';
import { playerState, togglePlay } from '@/audio/player';
import { Loader } from '@/components/loader';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';
import { ALERT_SOUNDS, type AlertSound } from '@/tools/reminders';

const SOURCES: Partial<Record<AlertSound, number>> = {
  adhan_makkah: require('@/assets/sounds/adhan_makkah.wav'),
  adhan_aleppo: require('@/assets/sounds/adhan_aleppo.wav'),
  adhan_aaqib: require('@/assets/sounds/adhan_aaqib.wav'),
  takbir: require('@/assets/sounds/takbir.wav'),
  rattil_chime: require('@/assets/sounds/rattil_chime.wav'),
};

/** The prayer-alert sounds, each with a play button to hear it first. */
export function SoundPicker({ value, onChange }: { value: AlertSound; onChange: (s: AlertSound) => void }) {
  const colors = useTheme();
  const { t } = useT();
  const [playing, setPlaying] = useState<AlertSound | null>(null);
  /** Between tapping play and the sound actually starting. */
  const [starting, setStarting] = useState<AlertSound | null>(null);
  // One player for all previews, so starting a sound always replaces the one before it.
  const player = useRef<AudioPlayer | null>(null);
  const current = useRef<AlertSound | null>(null);

  const stop = () => {
    current.current = null;
    player.current?.pause();
    setPlaying(null);
    setStarting(null);
  };

  useEffect(
    () => () => {
      player.current?.pause();
      player.current?.remove();
      player.current = null;
    },
    [],
  );

  const preview = async (id: AlertSound) => {
    if (current.current === id || !SOURCES[id]) {
      stop();
      return;
    }
    if (playerState.get().status === 'playing') togglePlay(); // Pause a recitation first.
    current.current = id;
    setPlaying(id);
    setStarting(id);
    if (!player.current) {
      // Play even when the ringer switch is on silent, like any preview the user asked for.
      await setAudioModeAsync({ playsInSilentMode: true, shouldPlayInBackground: true, interruptionMode: 'doNotMix' }).catch(
        () => {},
      );
      const p = createAudioPlayer(null);
      p.addListener('playbackStatusUpdate', (st) => {
        const now = current.current;
        if (!now) return;
        if (st.playing) setStarting((cur) => (cur === now ? null : cur));
        if (st.didJustFinish) stop();
      });
      player.current = p;
    }
    if (current.current !== id) return; // Another sound was chosen meanwhile.
    player.current.pause();
    player.current.replace(SOURCES[id]!);
    player.current.play();
  };

  return (
    <View>
      {ALERT_SOUNDS.map((snd, i) => {
        const on = value === snd.id;
        return (
          <Pressable
            key={snd.id}
            onPress={() => onChange(snd.id)}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            style={[
              styles.row,
              i < ALERT_SOUNDS.length - 1 && { borderBottomWidth: 1, borderBottomColor: colors.divider },
            ]}>
            <View style={styles.text}>
              <ThemedText style={[styles.title, on && styles.on]}>{snd.title}</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                {snd.subtitle}
              </ThemedText>
            </View>
            {SOURCES[snd.id] ? (
              <Pressable
                onPress={() => preview(snd.id)}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel={t(playing === snd.id ? 'common.sound.stop' : 'common.sound.play', { sound: snd.title })}>
                {starting === snd.id ? (
                  <View style={styles.spinner}>
                    <Loader size={22} color={colors.text} />
                  </View>
                ) : (
                  <View style={[styles.play, { borderColor: colors.border }]}>
                    <Icon name={playing === snd.id ? 'stop' : 'play'} size={14} color={colors.text} />
                  </View>
                )}
              </Pressable>
            ) : null}
            <View style={styles.checkSlot}>{on ? <Icon name="check" size={18} color={colors.text} /> : null}</View>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 16, lineHeight: 22, fontWeight: '500' },
  play: { width: 32, height: 32, borderRadius: 16, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  checkSlot: { width: 22, alignItems: 'center' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    minHeight: 60,
    paddingVertical: Spacing.two,
  },
  text: {
    flex: 1,
  },
  on: {
    fontWeight: 600,
  },
  spinner: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
