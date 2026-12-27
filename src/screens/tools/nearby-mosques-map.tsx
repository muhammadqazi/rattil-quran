import { Camera, GeoJSONSource, Images, Layer, Map, type CameraRef, type GeoJSONSourceRef } from '@maplibre/maplibre-react-native';
import { Image } from 'expo-image';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Keyboard, Linking, Pressable, Share, StyleSheet, View } from 'react-native';
import Animated, { Easing, FadeIn, FadeOut, ReduceMotion, SlideInDown, SlideOutDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, type IconName } from '@/components/icon';
import { useDrawer } from '@/components/side-drawer';
import { ThemedText } from '@/components/themed-text';
import { CircleButton, IconButton, PillButton, Txt, Type } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';
import type { Notice } from '@/screens/tools/nearby-mosques';
import { useGreyMapStyle } from '@/screens/tools/grey-map-style';
import { SearchField, SearchResults, usePlaceLookup } from '@/screens/tools/nearby-mosques-search';
import { type Mosque, type Point } from '@/tools/mosques';

/** OpenFreeMap: free vector tiles from OpenStreetMap, no key; the same maps as the website. */
/** A teardrop pin with a mosque inside: white on the dark map, black on the light one. */
const PIN = { dark: require('@/assets/images/map/pin-dark.png'), light: require('@/assets/images/map/pin-light.png') };

const STYLE = { light: 'https://tiles.openfreemap.org/styles/positron', dark: 'https://tiles.openfreemap.org/styles/dark' };
/** Ease-out for things entering, a quicker fade for leaving (expo-animation's curves). */
const ENTER = SlideInDown.duration(240).easing(Easing.bezier(0.23, 1, 0.32, 1)).reduceMotion(ReduceMotion.System);
const LEAVE = SlideOutDown.duration(160).reduceMotion(ReduceMotion.System);

type Props = {
  /** Where this search was centred. */
  at: Point;
  near: string | null;
  /** The phone's own position, when known. */
  me: Point | null;
  mosques: Mosque[];
  busy: boolean;
  notice: Notice | null;
  distance: (m: number) => string;
  onDirections: (m: Mosque) => void;
  onAdd: () => void;
  onList: () => void;
  onSearchAt: (at: Point, near: string | null) => void;
  onSearchMine: () => void;
  onNotice: (n: Notice) => void;
  onDismissNotice: () => void;
};

/** Within about 150 m: the same place, for telling "searched where I am" from "searched elsewhere". */
const samePlace = (a: Point | null, b: Point) => !!a && Math.abs(a.lat - b.lat) < 0.0015 && Math.abs(a.lng - b.lng) < 0.0015;

const circle = (p: Point): GeoJSON.Feature => ({ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: [p.lng, p.lat] } });
const NOWHERE: GeoJSON.FeatureCollection = { type: 'FeatureCollection', features: [] };

/**
 * The mosques around a point on a map. Tapping a pin opens its card; tapping anywhere else drops a
 * marker with "Search here"; the search button finds a mosque by name or a town or area.
 */
export function NearbyMosquesMap({
  at,
  near,
  me,
  mosques,
  busy,
  notice,
  distance,
  onDirections,
  onAdd,
  onList,
  onSearchAt,
  onSearchMine,
  onNotice,
  onDismissNotice,
}: Props) {
  const colors = useTheme();
  const scheme = useColorScheme();
  const { t } = useT();
  const insets = useSafeAreaInsets();
  const drawer = useDrawer();
  const camera = useRef<CameraRef>(null);
  const source = useRef<GeoJSONSourceRef>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  /** A spot the reader tapped, waiting for "Search here". */
  const [dropped, setDropped] = useState<Point | null>(null);
  const [searching, setSearching] = useState(false);
  const [query, setQuery] = useState('');
  const [noPlace, setNoPlace] = useState(false);
  const selected = mosques.find((m) => m.id === selectedId) ?? null;
  const dark = scheme === 'dark';
  const mapStyle = useGreyMapStyle(dark ? STYLE.dark : STYLE.light);
  const atMe = samePlace(me, at);

  const points = useMemo<GeoJSON.FeatureCollection>(
    () => ({
      type: 'FeatureCollection',
      features: mosques.map((m) => ({
        type: 'Feature',
        id: m.id,
        properties: { id: m.id },
        geometry: { type: 'Point', coordinates: [m.location.lng, m.location.lat] },
      })),
    }),
    [mosques],
  );
  const here = useMemo(() => (me ? circle(me) : NOWHERE), [me]);
  /** Where a search away from the reader was centred (a hollow ring). */
  const centre = useMemo(() => (atMe ? NOWHERE : circle(at)), [at, atMe]);
  const droppedPoint = useMemo(() => (dropped ? circle(dropped) : NOWHERE), [dropped]);

  // The card covers the bottom of the map, so the chosen pin is centred in what's left above it.
  const cardSpace = 300;
  /** The view for a search: its centre and the closest dozen mosques, clear of the top and bottom bars. */
  const view = useMemo(() => {
    const closest = mosques.slice(0, 12);
    if (!closest.length) return { center: [at.lng, at.lat] as [number, number], zoom: 12 };
    const lngs = [at.lng, ...closest.map((m) => m.location.lng)];
    const lats = [at.lat, ...closest.map((m) => m.location.lat)];
    return {
      bounds: [Math.min(...lngs), Math.min(...lats), Math.max(...lngs), Math.max(...lats)] as [number, number, number, number],
      padding: { top: insets.top + 110, bottom: 170, left: 40, right: 40 },
    };
    // Only when the results change; not when the safe area settles.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mosques, at]);

  const fitView = useCallback(
    (duration: number) => {
      if ('bounds' in view && view.bounds) camera.current?.fitBounds(view.bounds, { padding: view.padding, duration });
      else camera.current?.easeTo({ center: view.center, zoom: view.zoom, duration });
    },
    [view],
  );

  // A new search moves the map to its results (the first one opens there already).
  const [firstView] = useState(view);
  useEffect(() => {
    // (Whatever started the search has already closed the card.)
    if (view === firstView) return;
    fitView(450);
  }, [view, firstView, fitView]);

  const choose = (m: Mosque) => {
    setSelectedId(m.id);
    setDropped(null);
    camera.current?.easeTo({
      center: [m.location.lng, m.location.lat],
      padding: { top: insets.top + 60, bottom: cardSpace, left: 0, right: 0 },
      duration: 350,
    });
  };

  const onPinPress = async (features: GeoJSON.Feature[]) => {
    const f = features[0];
    if (!f) return;
    const props = (f.properties ?? {}) as { cluster?: boolean; cluster_id?: number; id?: string };
    if (props.cluster && props.cluster_id !== undefined && f.geometry.type === 'Point') {
      // A numbered circle: zoom in until it splits.
      const zoom = await source.current?.getClusterExpansionZoom(props.cluster_id).catch(() => null);
      const [lng, lat] = f.geometry.coordinates;
      camera.current?.easeTo({ center: [lng, lat], zoom: (zoom ?? 13) + 0.5, duration: 350 });
      return;
    }
    const m = mosques.find((x) => x.id === props.id);
    if (m) choose(m);
  };

  const closeSearch = () => {
    Keyboard.dismiss();
    setSearching(false);
    setQuery('');
    setNoPlace(false);
  };

  /** An empty spot: close whatever is open, or else mark it for "Search here". */
  const onMapPress = (lngLat: [number, number]) => {
    if (searching) return closeSearch();
    if (selectedId) return setSelectedId(null);
    setDropped({ lng: lngLat[0], lat: lngLat[1] });
  };

  const searchAt = (p: Point, name: string | null) => {
    closeSearch();
    setDropped(null);
    setSelectedId(null);
    onSearchAt(p, name);
  };

  const { looking, lookUp } = usePlaceLookup(
    (hit) => searchAt(hit.at, hit.name),
    () => setNoPlace(true),
  );

  const recentre = () => {
    setSelectedId(null);
    setDropped(null);
    // Back to the reader: refit if this search was around them, otherwise search around them again.
    if (atMe) fitView(400);
    else onSearchMine();
  };

  const noticeText =
    notice === 'noPlace'
      ? t('mosques.noPlace')
      : notice === 'denied'
        ? t('mosques.deniedTitle')
        : notice === 'unavailable'
          ? t('mosques.unavailableTitle')
          : notice === 'busy'
            ? t('mosques.busyTitle')
            : notice === 'offline'
              ? t('mosques.offlineTitle')
              : null;

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      {mapStyle ? (
      <Map
        style={StyleSheet.absoluteFill}
        mapStyle={mapStyle}
        logo={false}
        compass={false}
        // The map's credit is the quiet line by the recentre button, not MapLibre's blue (i).
        attribution={false}
        onPress={(e) => onMapPress(e.nativeEvent.lngLat)}
        accessibilityLabel={t('mosques.mapA11y', { n: mosques.length })}>
        <Camera ref={camera} initialViewState={firstView} />
        <Images images={{ 'mosque-pin': dark ? PIN.dark : PIN.light }} />

        <GeoJSONSource id="centre" data={centre}>
          <Layer
            type="circle"
            id="centre-ring"
            paint={{ 'circle-radius': 9, 'circle-color': 'rgba(0,0,0,0)', 'circle-stroke-width': 2.5, 'circle-stroke-color': colors.accent }}
          />
        </GeoJSONSource>

        <GeoJSONSource id="dropped" data={droppedPoint}>
          <Layer type="circle" id="dropped-halo" paint={{ 'circle-radius': 18, 'circle-color': colors.accent, 'circle-opacity': 0.2 }} />
          <Layer
            type="circle"
            id="dropped-dot"
            paint={{ 'circle-radius': 7, 'circle-color': colors.background, 'circle-stroke-width': 3, 'circle-stroke-color': colors.accent }}
          />
        </GeoJSONSource>

        <GeoJSONSource id="here" data={here}>
          <Layer type="circle" id="here-halo" paint={{ 'circle-radius': 11, 'circle-color': colors.text, 'circle-opacity': 1 }} />
          <Layer
            type="circle"
            id="here-dot"
            paint={{ 'circle-radius': 7, 'circle-color': colors.text, 'circle-stroke-width': 3, 'circle-stroke-color': colors.background }}
          />
        </GeoJSONSource>

        <GeoJSONSource
          ref={source}
          id="mosques"
          data={points}
          cluster
          clusterRadius={44}
          clusterMaxZoom={14}
          // The pin stands above its point, so a tap on its head lands up to ~44pt above it.
          hitbox={{ top: 10, right: 16, bottom: 44, left: 16 }}
          onPress={(e) => {
            // Otherwise the tap also reaches the map, whose press closes the card.
            e.stopPropagation();
            onPinPress(e.nativeEvent.features);
          }}>
          <Layer
            type="circle"
            id="clusters"
            filter={['has', 'point_count']}
            paint={{
              'circle-color': colors.accent,
              'circle-radius': ['step', ['get', 'point_count'], 16, 10, 20, 30, 24],
              'circle-stroke-width': 3,
              'circle-stroke-color': colors.background,
            }}
          />
          <Layer
            type="symbol"
            id="cluster-count"
            filter={['has', 'point_count']}
            layout={{ 'text-field': ['get', 'point_count_abbreviated'], 'text-font': ['Noto Sans Bold'], 'text-size': 13 }}
            paint={{ 'text-color': colors.onAccent }}
          />
          <Layer
            type="symbol"
            id="pins"
            filter={['!', ['has', 'point_count']]}
            layout={{
              'icon-image': 'mosque-pin',
              'icon-anchor': 'bottom',
              // The open mosque's pin is drawn larger and on top of the others.
              'icon-size': ['case', ['==', ['get', 'id'], selectedId ?? ''], 1.3, 0.85],
              'symbol-sort-key': ['case', ['==', ['get', 'id'], selectedId ?? ''], 1, 0],
              'icon-allow-overlap': true,
              'icon-ignore-placement': true,
            }}
          />
        </GeoJSONSource>
      </Map>
      ) : null}

      {/* The top: round menu and search buttons, or the search box with its results. */}
      <View style={[styles.top, { paddingTop: insets.top + Spacing.two }]} pointerEvents="box-none">
        {searching ? (
          <View style={[styles.panel, { backgroundColor: colors.background, borderColor: colors.border }]}>
            <View style={styles.titleBar}>
              <View style={styles.titleText}>
                <SearchField
                  value={query}
                  onChange={(text) => {
                    setQuery(text);
                    setNoPlace(false);
                  }}
                  onSubmit={() => lookUp(query)}
                  placeholder={t('mosques.searchPlaceholder')}
                  autoFocus
                />
              </View>
              <IconButton icon="close" size={20} label={t('common.close')} onPress={closeSearch} />
            </View>
            <SearchResults
              query={query}
              mosques={mosques}
              distance={distance}
              looking={looking}
              noPlace={noPlace}
              onMosque={(m) => {
                closeSearch();
                choose(m);
              }}
              onPlace={(hit) => searchAt(hit.at, hit.name)}
              onLookUp={() => lookUp(query)}
            />
          </View>
        ) : (
          <View style={styles.topRow} pointerEvents="box-none">
            <RoundButton icon="menu" label={t('common.menu')} onPress={() => drawer?.open()} />
            <View accessible accessibilityRole="header" accessibilityLabel={`${t('mosques.title')}. ${near ? t('mosques.subtitleNear', { place: near }) : t('mosques.found', { n: mosques.length })}`} />
            <View style={styles.topRight} pointerEvents="box-none">
              <RoundButton icon="list" label={t('mosques.showList')} onPress={onList} />
              <RoundButton
                icon="search"
                label={t('mosques.search')}
                onPress={() => {
                  setSelectedId(null);
                  setDropped(null);
                  setSearching(true);
                }}
              />
            </View>
          </View>
        )}

        {busy || noticeText ? (
          <Animated.View entering={FadeIn.duration(150)} exiting={FadeOut.duration(120)} style={styles.statusRow} pointerEvents="box-none">
            <Pressable
              onPress={busy ? undefined : onDismissNotice}
              disabled={busy}
              accessibilityRole={busy ? undefined : 'button'}
              accessibilityLabel={busy ? t('mosques.loadingHere') : `${noticeText}. ${t('common.close')}`}
              accessibilityLiveRegion="polite"
              style={[styles.status, { backgroundColor: colors.background, borderColor: colors.border }]}>
              {busy ? <ActivityIndicator size="small" color={colors.text} /> : null}
              <ThemedText style={Type.small}>{busy ? t('mosques.loadingHere') : noticeText}</ThemedText>
              {busy ? null : <Icon name="close" size={14} color={colors.textSecondary} />}
            </Pressable>
          </Animated.View>
        ) : null}
      </View>

      {selected ? (
        <Animated.View
          key={selected.id}
          entering={ENTER}
          exiting={LEAVE}
          style={[styles.card, { backgroundColor: colors.background, borderColor: colors.border, paddingBottom: insets.bottom + Spacing.three }]}>
          <MosqueCard mosque={selected} distance={distance} onDirections={onDirections} onClose={() => setSelectedId(null)} />
        </Animated.View>
      ) : (
        <Animated.View
          entering={FadeIn.duration(180)}
          exiting={FadeOut.duration(120)}
          style={styles.bottom}
          pointerEvents="box-none">
          <View style={styles.recentreRow} pointerEvents="box-none">
            {/* OpenStreetMap and OpenFreeMap ask for a visible credit on the map itself. */}
            <Pressable
              onPress={() => Linking.openURL('https://www.openstreetmap.org/copyright')}
              accessibilityRole="link"
              hitSlop={8}
              style={[styles.mapCredit, { backgroundColor: colors.background }]}>
              <ThemedText themeColor="textSecondary" style={styles.mapCreditText}>
                OpenFreeMap © OpenStreetMap
              </ThemedText>
            </Pressable>
            <RoundButton icon="locate" label={t('mosques.recentre')} onPress={recentre} />
          </View>
          <View style={[styles.bar, { backgroundColor: colors.background, borderColor: colors.border, paddingBottom: insets.bottom + Spacing.three }]}>
            <View style={[styles.grab, { backgroundColor: colors.border }]} />
            {dropped ? (
              <View style={styles.barRow}>
                <PillButton icon="search" height={48} label={t('mosques.searchHere')} onPress={() => searchAt(dropped, null)} style={styles.flex} />
                <CircleButton icon="close" size={48} label={t('common.cancel')} onPress={() => setDropped(null)} />
              </View>
            ) : (
              <View style={styles.barText}>
                <View style={styles.barRow}>
                  <Txt kind="label" numberOfLines={1} style={[styles.barTitle, styles.flex]}>
                    {mosques.length ? t('mosques.found', { n: mosques.length }) : t('mosques.noneTitle')}
                  </Txt>
                  <AddButton onPress={onAdd} />
                </View>
                <Txt kind="small" muted numberOfLines={2}>
                  {mosques.length ? t('mosques.tapPin') : t('mosques.noneBody')}
                </Txt>
              </View>
            )}
          </View>
        </Animated.View>
      )}
    </View>
  );
}

/** A round 48 pt icon button floating on the map (the design's black circles with a hairline). */
function RoundButton({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  const colors = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={4}
      style={({ pressed }) => [styles.round, { backgroundColor: colors.background, borderColor: colors.border }, pressed && styles.pressed]}>
      <Icon name={icon} size={20} color={colors.text} />
    </Pressable>
  );
}

/** A small outlined pill with a plus: asks us to add a mosque that isn't on the map. */
function AddButton({ onPress }: { onPress: () => void }) {
  const colors = useTheme();
  const { t } = useT();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={t('mosques.requestAdd')}
      hitSlop={6}
      style={({ pressed }) => [styles.add, { borderColor: colors.border }, pressed && styles.pressed]}>
      <Icon name="plus" size={16} color={colors.text} strokeWidth={2} />
      <Txt kind="caption" style={styles.addText}>
        {t('mosques.addShort')}
      </Txt>
    </Pressable>
  );
}

/** The chosen mosque: photo (with its credit), name, distance, address and directions. */
function MosqueCard({
  mosque,
  distance,
  onDirections,
  onClose,
}: {
  mosque: Mosque;
  distance: (m: number) => string;
  onDirections: (m: Mosque) => void;
  onClose: () => void;
}) {
  const colors = useTheme();
  const { t } = useT();
  const photo = mosque.photo;
  const author = photo?.author || 'Wikimedia Commons';
  const credit = photo ? (photo.licence ? t('mosques.photoCredit', { author, licence: photo.licence }) : t('mosques.photoBy', { author })) : null;
  const creditLink = photo?.source_page ?? photo?.licence_url ?? null;
  const place = [mosque.kind === 'prayer_room' ? t('mosques.prayerRoom') : null, mosque.address].filter(Boolean).join(' · ');
  const { lat, lng } = mosque.location;
  const share = () =>
    Share.share({ message: `${mosque.name}\nhttps://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=18/${lat}/${lng}` }).catch(() => {});

  return (
    <View>
      <View style={[styles.grab, { backgroundColor: colors.border }]} />
      {photo ? (
        <View style={styles.photoWrap}>
          <Image
            source={{ uri: photo.url }}
            style={[styles.photo, { backgroundColor: colors.surface }]}
            contentFit="cover"
            transition={150}
            accessibilityIgnoresInvertColors
          />
          {credit ? (
            <Pressable
              onPress={creditLink ? () => Linking.openURL(creditLink) : undefined}
              disabled={!creditLink}
              style={styles.creditChip}
              accessibilityRole={creditLink ? 'link' : undefined}>
              <ThemedText numberOfLines={1} style={styles.creditText}>
                {credit}
              </ThemedText>
            </Pressable>
          ) : null}
        </View>
      ) : null}
      <View style={styles.cardBody}>
        <View style={styles.cardHead}>
          <View style={styles.cardTitle}>
            <ThemedText numberOfLines={2} style={styles.cardName}>
              {mosque.name}
            </ThemedText>
            <View style={styles.cardMeta}>
              <Txt kind="small" style={styles.cardDistance}>
                {distance(mosque.distance_m)}
              </Txt>
              {place ? (
                <>
                  {/* Its own text, so an Arabic address can't pull the dot to its far side. */}
                  <Txt kind="small" muted>
                    ·
                  </Txt>
                  <Txt kind="small" muted numberOfLines={1} style={styles.flexShrink}>
                    {place}
                  </Txt>
                </>
              ) : null}
            </View>
          </View>
          <CircleButton icon="close" size={36} label={t('common.close')} onPress={onClose} />
        </View>
        <View style={styles.cardActions}>
          <PillButton icon="navigate" height={52} label={t('mosques.directions')} onPress={() => onDirections(mosque)} style={styles.flex} />
          <CircleButton icon="share" size={52} label={t('common.share')} onPress={share} />
        </View>
      </View>
    </View>
  );
}

const sheet = {
  position: 'absolute',
  left: 0,
  right: 0,
  bottom: 0,
  borderTopLeftRadius: 24,
  borderTopRightRadius: 24,
  borderWidth: 1,
  borderBottomWidth: 0,
} as const;

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  top: { position: 'absolute', top: 0, left: 0, right: 0, paddingHorizontal: 16 },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  topRight: { flexDirection: 'row', gap: 10 },
  panel: { borderRadius: 24, borderWidth: 1, overflow: 'hidden' },
  titleBar: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 56, paddingStart: 16, paddingEnd: 4 },
  titleText: { flex: 1 },
  statusRow: { alignItems: 'center', marginTop: 10 },
  status: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 36,
    paddingHorizontal: 16,
    borderRadius: 18,
    borderWidth: 1,
  },
  round: { width: 48, height: 48, borderRadius: 24, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.6 },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0, gap: 10 },
  recentreRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', paddingHorizontal: 16 },
  mapCredit: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6 },
  mapCreditText: { fontSize: 10, lineHeight: 14 },
  bar: { ...sheet, position: 'relative', gap: 14, paddingHorizontal: 24, paddingTop: 10 },
  grab: { alignSelf: 'center', width: 36, height: 4, borderRadius: 2, marginBottom: 6 },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  barText: { flex: 1, gap: 2 },
  barTitle: { fontSize: 17, lineHeight: 22 },
  card: { ...sheet, overflow: 'hidden', paddingTop: 10 },
  photoWrap: { marginHorizontal: 24, marginTop: 4, borderRadius: 16, overflow: 'hidden' },
  photo: { width: '100%', height: 150 },
  creditChip: { position: 'absolute', left: 8, right: 8, bottom: 8, alignSelf: 'flex-start' },
  // White over the photo itself (always a photo behind it), with a soft shadow so it reads on light skies.
  creditText: {
    fontSize: 11,
    color: '#FFFFFF',
    textShadowColor: 'rgba(0,0,0,0.7)',
    textShadowRadius: 4,
    textShadowOffset: { width: 0, height: 1 },
  },
  cardBody: { paddingHorizontal: 24, paddingTop: 14, gap: 16 },
  cardHead: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  cardTitle: { flex: 1, gap: 4 },
  cardName: { fontSize: 22, lineHeight: 28, fontWeight: '600', letterSpacing: -0.4 },
  cardActions: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  cardMeta: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  cardDistance: { fontWeight: '600' },
  flexShrink: { flexShrink: 1 },
  add: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 36, paddingHorizontal: 14, borderRadius: 18, borderWidth: 1 },
  addText: { fontWeight: '600' },
});
