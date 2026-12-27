import { Modal, Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { PillButton, Type } from '@/components/ui';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';
import { createStore } from '@/utils/store';

export type DialogButton = { text: string; style?: 'default' | 'cancel' | 'destructive'; onPress?: () => void };
type Dialog = { title: string; message?: string; buttons: DialogButton[] };

const current = createStore<Dialog | null>(null);

/**
 * The app's own alert (drawn by the app, never the system's): same arguments as `Alert.alert`.
 * Shown by `DialogHost`, which the root layout mounts once.
 */
export function appAlert(title: string, message?: string, buttons?: DialogButton[]) {
  current.set({ title, message, buttons: buttons?.length ? buttons : [{ text: t('tools.dialog.ok') }] });
}

/** Renders the dialog asked for with `appAlert`, over everything. */
export function DialogHost() {
  const colors = useTheme();
  const dialog = current.useValue();
  const close = () => current.set(null);
  if (!dialog) return null;
  // The main action is the last non-cancel button, drawn filled; the rest are outlined.
  const primaryIndex = dialog.buttons.map((b) => b.style !== 'cancel').lastIndexOf(true);
  return (
    <Modal visible transparent animationType="fade" statusBarTranslucent onRequestClose={close}>
      <View style={styles.scrim}>
        <Pressable style={StyleSheet.absoluteFill} accessibilityRole="button" accessibilityLabel={t('common.close')} onPress={close} />
        <View accessibilityRole="alert" style={[styles.card, { backgroundColor: colors.background, borderColor: colors.border }]}>
          <ThemedText style={[Type.label, styles.title]}>{dialog.title}</ThemedText>
          {dialog.message ? (
            <ThemedText themeColor="textSecondary" style={Type.small}>
              {dialog.message}
            </ThemedText>
          ) : null}
          <View style={styles.buttons}>
            {dialog.buttons.map((b, i) => (
              <PillButton
                key={i}
                height={48}
                label={b.text}
                variant={i === primaryIndex ? 'primary' : 'outline'}
                onPress={() => {
                  close();
                  b.onPress?.();
                }}
              />
            ))}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center', padding: 24 },
  card: { width: '100%', maxWidth: 420, borderRadius: 24, borderWidth: 1, padding: 20, gap: 10 },
  title: { fontSize: 17, lineHeight: 22 },
  buttons: { gap: 8, marginTop: 8 },
});
