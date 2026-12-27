import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { Icon, type IconName } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { Type } from '@/components/ui';
import { Manrope } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';
import { cityMatches, findPlace, fold, type Mosque, type PlaceHit } from '@/tools/mosques';

/** Looks a typed place up with the phone's geocoder; `looking` while it works. */
export function usePlaceLookup(onPlace: (hit: PlaceHit) => void, onNoPlace: () => void) {
  const [looking, setLooking] = useState(false);
  const lookUp = useCallback(
    async (query: string) => {
      if (!query.trim() || looking) return;
      setLooking(true);
      const hit = await findPlace(query);
      setLooking(false);
      if (hit) onPlace(hit);
      else onNoPlace();
    },
    [looking, onPlace, onNoPlace],
  );
  return { looking, lookUp };
}

/** The search box's text field, with the magnifier in front. */
export function SearchField({
  value,
  onChange,
  onSubmit,
  placeholder,
  autoFocus,
}: {
  value: string;
  onChange: (text: string) => void;
  onSubmit: () => void;
  placeholder: string;
  autoFocus?: boolean;
}) {
  const colors = useTheme();
  const { rtl } = useT();
  return (
    <View style={styles.field}>
      <Icon name="search" size={18} color={colors.textSecondary} />
      <TextInput
        value={value}
        onChangeText={onChange}
        onSubmitEditing={onSubmit}
        placeholder={placeholder}
        placeholderTextColor={colors.textTertiary}
        autoFocus={autoFocus}
        autoCorrect={false}
        returnKeyType="search"
        clearButtonMode="while-editing"
        accessibilityLabel={placeholder}
        style={[styles.input, { color: colors.text, textAlign: rtl ? 'right' : 'left' }]}
      />
    </View>
  );
}

/**
 * What a search turns up: mosques already on the map whose names match, our cities that match,
 * and a last row that looks the typed place up with the phone's geocoder.
 */
export function SearchResults({
  query,
  mosques,
  distance,
  looking,
  noPlace,
  onMosque,
  onPlace,
  onLookUp,
}: {
  query: string;
  mosques?: Mosque[];
  distance?: (m: number) => string;
  looking: boolean;
  noPlace: boolean;
  onMosque?: (m: Mosque) => void;
  onPlace: (hit: PlaceHit) => void;
  onLookUp: () => void;
}) {
  const colors = useTheme();
  const { t } = useT();
  const q = fold(query);
  const named = useMemo(() => (q.length < 2 || !mosques ? [] : mosques.filter((m) => fold(m.name).includes(q)).slice(0, 5)), [q, mosques]);
  const cities = useMemo(() => cityMatches(query), [query]);
  if (!q) return null;

  const row = (key: string, icon: IconName, title: string, sub: string | null, onPress: () => void, busy?: boolean) => (
    <Pressable
      key={key}
      onPress={onPress}
      disabled={busy}
      accessibilityRole="button"
      style={({ pressed }) => [styles.row, { borderTopColor: colors.divider }, pressed && styles.pressed]}>
      <View style={styles.rowIcon}>
        {busy ? <ActivityIndicator size="small" color={colors.text} /> : <Icon name={icon} size={18} color={colors.textSecondary} />}
      </View>
      <View style={styles.rowText}>
        <ThemedText numberOfLines={1} style={styles.rowTitle}>
          {title}
        </ThemedText>
        {sub ? (
          <ThemedText themeColor="textSecondary" numberOfLines={1} style={Type.caption}>
            {sub}
          </ThemedText>
        ) : null}
      </View>
    </Pressable>
  );

  return (
    <View>
      {named.map((m) => row(m.id, 'pin', m.name, distance ? distance(m.distance_m) : null, () => onMosque?.(m)))}
      {cities.map((c) => row(`city:${c.name}`, 'globe', c.name, null, () => onPlace(c)))}
      {row('look-up', 'search', t('mosques.searchFor', { q: query.trim() }), noPlace ? t('mosques.noPlace') : null, onLookUp, looking)}
    </View>
  );
}

/** A search for a town or area on its own (when the reader's location isn't known). */
export function PlaceSearch({ onPick }: { onPick: (hit: PlaceHit) => void }) {
  const colors = useTheme();
  const { t } = useT();
  const [query, setQuery] = useState('');
  const [noPlace, setNoPlace] = useState(false);
  const { looking, lookUp } = usePlaceLookup(onPick, () => setNoPlace(true));
  const change = (text: string) => {
    setQuery(text);
    setNoPlace(false);
  };
  return (
    <View style={[styles.box, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <SearchField value={query} onChange={change} onSubmit={() => lookUp(query)} placeholder={t('mosques.placePlaceholder')} />
      <SearchResults query={query} looking={looking} noPlace={noPlace} onPlace={onPick} onLookUp={() => lookUp(query)} />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderRadius: 20, borderWidth: 1, overflow: 'hidden' },
  field: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 52, paddingHorizontal: 16 },
  input: { flex: 1, fontFamily: Manrope.regular, fontSize: 16, paddingVertical: 10 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 56,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderTopWidth: 1,
  },
  pressed: { opacity: 0.6 },
  rowIcon: { width: 24, alignItems: 'center', justifyContent: 'center' },
  rowText: { flex: 1, gap: 2 },
  rowTitle: { fontSize: 16, lineHeight: 22, fontWeight: '500', letterSpacing: -0.2 },
});
