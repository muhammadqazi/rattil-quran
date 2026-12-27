import { Image } from 'expo-image';
import * as WebBrowser from 'expo-web-browser';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Linking, Platform, Pressable, StyleSheet, View } from 'react-native';

import { Icon } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { IconButton, Type } from '@/components/ui';
import { PillButton, ToolList, ToolScroll } from '@/components/tool-layout';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';
import { NearbyMosquesMap } from '@/screens/tools/nearby-mosques-map';
import { PlaceSearch } from '@/screens/tools/nearby-mosques-search';
import { place } from '@/tools/location';
import { addMosqueUrl, currentPoint, fetchNearby, hasLocationAccess, type Credit, type Mosque, type Point } from '@/tools/mosques';

export type Notice = 'denied' | 'unavailable' | 'offline' | 'busy' | 'noPlace';

type State =
  | { phase: 'starting' }
  | { phase: 'ask' }
  | { phase: 'searching'; step: 'locating' | 'loading' }
  | {
      phase: 'found';
      at: Point;
      near: string | null;
      mosques: Mosque[];
      credits: Credit[];
      /** A new search is on its way; the map stays up meanwhile. */
      busy: boolean;
      /** Why the last search from the map didn't work, shown over the map. */
      notice: Notice | null;
    }
  | { phase: 'failed'; reason: 'denied' | 'unavailable' | 'offline' | 'busy'; at: Point | null };

/** Opens the phone's maps app with directions to the mosque. */
function directions(m: Mosque) {
  const { lat, lng } = m.location;
  const label = encodeURIComponent(m.name);
  const url = Platform.OS === 'ios' ? `https://maps.apple.com/?daddr=${lat},${lng}&q=${label}` : `geo:${lat},${lng}?q=${lat},${lng}(${label})`;
  Linking.openURL(url).catch(() => Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`));
}

const openAddForm = (at: Point | null) => WebBrowser.openBrowserAsync(addMosqueUrl(at)).catch(() => {});

/** Metres or kilometres, in the app's language. */
function useDistance() {
  const { t, tag } = useT();
  return (m: number) =>
    m < 1000
      ? t('mosques.metres', { n: (Math.round(m / 10) * 10).toLocaleString(tag) })
      : t('mosques.km', { n: (m / 1000).toLocaleString(tag, { maximumFractionDigits: m < 10_000 ? 1 : 0 }) });
}

/** Straight-line metres between two points. */
function metresBetween(a: Point, b: Point) {
  const rad = (d: number) => (d * Math.PI) / 180;
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return 2 * 6_371_000 * Math.asin(Math.sqrt(h));
}

/**
 * Mosques near the reader: a map with a pin for each (tap for its card), or the same mosques as a
 * list, closest first (the way in for screen readers), with directions and a way to ask for a missing one.
 * From the map the reader can also search a mosque or a place, or tap anywhere to look there.
 */
export function NearbyMosquesScreen() {
  const colors = useTheme();
  const { t } = useT();
  const distance = useDistance();
  const saved = place.useValue();
  const [state, setState] = useState<State>({ phase: 'starting' });
  const [view, setView] = useState<'map' | 'list'>('map');
  /** Where the phone is, once known: the blue dot, and what distances are measured from. */
  const [me, setMe] = useState<Point | null>(null);
  /** Only the latest search may change the screen (an earlier, slower one is ignored). */
  const latest = useRef(0);

  const search = useCallback(async (at: Point, near: string | null) => {
    const id = ++latest.current;
    setState((prev) => (prev.phase === 'found' ? { ...prev, busy: true, notice: null } : { phase: 'searching', step: 'loading' }));
    const r = await fetchNearby(at);
    if (id !== latest.current) return;
    setState((prev) =>
      r.ok
        ? { phase: 'found', at, near, mosques: r.mosques, credits: r.credits, busy: false, notice: null }
        : prev.phase === 'found'
          ? { ...prev, busy: false, notice: r.reason }
          : { phase: 'failed', reason: r.reason, at },
    );
  }, []);

  const searchHere = useCallback(async () => {
    const id = ++latest.current;
    setState((prev) => (prev.phase === 'found' ? { ...prev, busy: true, notice: null } : { phase: 'searching', step: 'locating' }));
    const here = await currentPoint();
    if (id !== latest.current) return;
    if (!here.ok) {
      return setState((prev) =>
        prev.phase === 'found' ? { ...prev, busy: false, notice: here.reason } : { phase: 'failed', reason: here.reason, at: null },
      );
    }
    setMe(here.at);
    return search(here.at, null);
  }, [search]);

  const searchSaved = useCallback(() => {
    if (saved) search({ lat: saved.latitude, lng: saved.longitude }, saved.name);
  }, [saved, search]);

  const dismissNotice = useCallback(() => setState((prev) => (prev.phase === 'found' ? { ...prev, notice: null } : prev)), []);
  const showNotice = useCallback((notice: Notice) => setState((prev) => (prev.phase === 'found' ? { ...prev, notice } : prev)), []);

  // With access already granted, search straight away; otherwise explain first.
  useEffect(() => {
    let live = true;
    hasLocationAccess().then((granted) => {
      if (!live) return;
      if (granted) searchHere();
      else setState({ phase: 'ask' });
    });
    return () => {
      live = false;
    };
  }, [searchHere]);

  // Distances are from the reader when we know where they are (a search elsewhere is still "how far from me").
  const mosques = useMemo(() => {
    if (state.phase !== 'found') return [];
    return me ? state.mosques.map((m) => ({ ...m, distance_m: metresBetween(me, m.location) })) : state.mosques;
  }, [state, me]);

  if (state.phase === 'found' && view === 'map') {
    return (
      <NearbyMosquesMap
        at={state.at}
        near={state.near}
        me={me}
        mosques={mosques}
        busy={state.busy}
        notice={state.notice}
        distance={distance}
        onDirections={directions}
        onAdd={() => openAddForm(state.at)}
        onList={() => setView('list')}
        onSearchAt={search}
        onSearchMine={searchHere}
        onNotice={showNotice}
        onDismissNotice={dismissNotice}
      />
    );
  }

  if (state.phase === 'found') {
    return (
      <ToolList
        title={t('mosques.title')}
        subtitle={state.near ? t('mosques.subtitleNear', { place: state.near }) : t('mosques.subtitle')}
        leading="menu"
        accessory={<IconButton icon="pin" label={t('mosques.showMap')} onPress={() => setView('map')} />}
        data={mosques}
        keyExtractor={(m) => m.id}
        contentContainerStyle={styles.list}
        renderItem={({ item, index }) => <MosqueRow mosque={item} distance={distance} last={index === mosques.length - 1} />}
        ListEmptyComponent={
          <View style={styles.empty}>
            <ThemedText style={[Type.label, styles.heading, styles.center]}>
              {t('mosques.noneTitle')}
            </ThemedText>
            <ThemedText themeColor="textSecondary" style={styles.center}>
              {t('mosques.noneBody')}
            </ThemedText>
          </View>
        }
        ListFooterComponent={<Footer credits={state.credits} at={state.at} onSearchAgain={state.near ? searchSaved : searchHere} />}
      />
    );
  }

  return (
    <ToolScroll title={t('mosques.title')} subtitle={t('mosques.subtitle')} leading="menu">
      <View style={styles.prompt}>
        {state.phase === 'starting' || state.phase === 'searching' ? (
          <View style={styles.busy}>
            <ActivityIndicator color={colors.text} />
            <ThemedText themeColor="textSecondary">
              {state.phase === 'searching' && state.step === 'locating' ? t('mosques.locating') : t('mosques.loadingHere')}
            </ThemedText>
          </View>
        ) : (
          <>
            <Ask state={state} savedName={saved?.name ?? null} onHere={searchHere} onSaved={saved ? searchSaved : null} />
            <View style={styles.placeSearch}>
              <PlaceSearch onPick={(hit) => search(hit.at, hit.name)} />
            </View>
          </>
        )}
      </View>
    </ToolScroll>
  );
}

/** Before the first search, or after one failed: why, and what to do. */
function Ask({
  state,
  savedName,
  onHere,
  onSaved,
}: {
  state: Extract<State, { phase: 'ask' } | { phase: 'failed' }>;
  savedName: string | null;
  onHere: () => void;
  onSaved: (() => void) | null;
}) {
  const colors = useTheme();
  const { t } = useT();
  const failed = state.phase === 'failed' ? state.reason : null;
  const title =
    failed === 'denied'
      ? t('mosques.deniedTitle')
      : failed === 'unavailable'
        ? t('mosques.unavailableTitle')
        : failed === 'busy'
          ? t('mosques.busyTitle')
          : failed === 'offline'
            ? t('mosques.offlineTitle')
            : t('mosques.askTitle');
  const body = failed === 'denied' ? t('mosques.deniedBody') : failed ? t('mosques.tryAgainBody') : t('mosques.privacy');
  return (
    <>
      <Icon name="pin" size={32} color={colors.text} />
      <ThemedText style={[Type.label, styles.heading, styles.center]}>
        {title}
      </ThemedText>
      <ThemedText themeColor="textSecondary" style={styles.center}>
        {body}
      </ThemedText>
      <PillButton
        label={failed === 'denied' ? t('mosques.openSettings') : failed ? t('mosques.tryAgain') : t('mosques.useMine')}
        onPress={failed === 'denied' ? () => Linking.openSettings() : onHere}
        style={styles.primary}
      />
      {onSaved && savedName ? (
        <Pressable onPress={onSaved} accessibilityRole="button" hitSlop={8}>
          <ThemedText style={[styles.center, styles.link]}>
            {t('mosques.searchNear', { place: savedName })}
          </ThemedText>
        </Pressable>
      ) : null}
    </>
  );
}

function MosqueRow({ mosque, distance, last }: { mosque: Mosque; distance: (m: number) => string; last: boolean }) {
  const colors = useTheme();
  const { t } = useT();
  const meta = [distance(mosque.distance_m), mosque.kind === 'prayer_room' ? t('mosques.prayerRoom') : null].filter(Boolean).join(' · ');
  const photo = mosque.photo;
  const author = photo?.author || 'Wikimedia Commons';
  const credit = photo ? (photo.licence ? t('mosques.photoCredit', { author, licence: photo.licence }) : t('mosques.photoBy', { author })) : null;
  const creditLink = photo?.source_page ?? photo?.licence_url ?? null;

  return (
    <View style={[styles.row, !last && { borderBottomWidth: 1, borderBottomColor: colors.divider }]}>
      {photo ? (
        <Image
          source={{ uri: photo.url }}
          style={[styles.thumb, { backgroundColor: colors.surface }]}
          contentFit="cover"
          transition={150}
          accessibilityIgnoresInvertColors
        />
      ) : (
        <View style={[styles.thumb, styles.thumbEmpty, { borderColor: colors.border }]}>
          <Icon name="pin" size={22} color={colors.textSecondary} />
        </View>
      )}
      <View style={styles.text}>
        <ThemedText numberOfLines={2} style={styles.name}>
          {mosque.name}
        </ThemedText>
        <ThemedText themeColor="textSecondary" style={Type.caption}>
          {meta}
        </ThemedText>
        {mosque.address ? (
          <ThemedText themeColor="textSecondary" numberOfLines={1} style={Type.caption}>
            {mosque.address}
          </ThemedText>
        ) : null}
        {credit ? (
          <Pressable onPress={creditLink ? () => Linking.openURL(creditLink) : undefined} disabled={!creditLink} hitSlop={6}>
            <ThemedText type="small" themeColor="textSecondary" numberOfLines={1} style={styles.credit}>
              {credit}
            </ThemedText>
          </Pressable>
        ) : null}
      </View>
      <Pressable
        onPress={() => directions(mosque)}
        accessibilityRole="button"
        accessibilityLabel={t('mosques.directionsTo', { name: mosque.name })}
        hitSlop={8}
        style={({ pressed }) => [styles.go, { borderColor: colors.border }, pressed && styles.pressed]}>
        <Icon name="navigate" size={18} color={colors.text} />
      </Pressable>
    </View>
  );
}

/** The sources' credits, and the way to ask for a missing mosque. */
function Footer({ credits, at, onSearchAgain }: { credits: Credit[]; at: Point; onSearchAgain: () => void }) {
  const colors = useTheme();
  const { t } = useT();
  return (
    <View style={styles.footer}>
      <View style={[styles.addPanel, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <ThemedText style={Type.label}>{t('mosques.missingTitle')}</ThemedText>
        <ThemedText themeColor="textSecondary" style={Type.small}>
          {t('mosques.missingBody')}
        </ThemedText>
        <PillButton compact label={t('mosques.requestAdd')} onPress={() => openAddForm(at)} style={styles.addButton} />
      </View>
      <Pressable onPress={onSearchAgain} accessibilityRole="button" hitSlop={8}>
        <ThemedText style={[styles.center, styles.link]}>
          {t('mosques.searchAgain')}
        </ThemedText>
      </Pressable>
      {credits.length ? (
        <View style={styles.credits}>
          <ThemedText type="small" themeColor="textSecondary">
            {t('mosques.dataFrom')}
          </ThemedText>
          {credits.map((c) => (
            <Pressable key={c.source} onPress={() => Linking.openURL(c.licence_url)} hitSlop={4}>
              <ThemedText type="small" themeColor="textSecondary" style={styles.credit}>
                {/* A source with no licence (Qatar's ministry list) is credited by name alone. */}
                {c.licence.startsWith('No licence') ? c.text : `${c.text} (${c.licence})`}
              </ThemedText>
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  list: {
    paddingHorizontal: Spacing.edge,
    paddingBottom: Spacing.six,
  },
  pressed: {
    opacity: 0.6,
  },
  prompt: {
    alignItems: 'center',
    gap: Spacing.three,
    paddingTop: Spacing.five,
    paddingHorizontal: Spacing.edge,
  },
  busy: {
    alignItems: 'center',
    gap: Spacing.three,
  },
  placeSearch: {
    alignSelf: 'stretch',
    marginTop: Spacing.three,
  },
  center: {
    textAlign: 'center',
  },
  heading: {
    fontSize: 22,
    lineHeight: 28,
    letterSpacing: -0.4,
  },
  primary: {
    alignSelf: 'stretch',
  },
  link: {
    fontWeight: 600,
    textDecorationLine: 'underline',
  },
  name: {
    fontSize: 17,
    lineHeight: 22,
    fontWeight: '500',
    letterSpacing: -0.2,
  },
  empty: {
    alignItems: 'center',
    gap: Spacing.two,
    paddingVertical: Spacing.five,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingVertical: Spacing.three,
  },
  thumb: {
    width: 56,
    height: 56,
    borderRadius: 14,
  },
  thumbEmpty: {
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    flex: 1,
    gap: Spacing.half,
  },
  credit: {
    fontSize: 12,
    textDecorationLine: 'underline',
  },
  go: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footer: {
    gap: Spacing.four,
    paddingTop: Spacing.four,
  },
  addPanel: {
    gap: Spacing.two,
    padding: 16,
    borderRadius: 18,
    borderWidth: 1,
  },
  addButton: {
    alignSelf: 'flex-start',
    marginTop: Spacing.one,
  },
  credits: {
    gap: Spacing.one,
  },
});
