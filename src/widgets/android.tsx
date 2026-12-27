// The widget renderer calls these as plain functions, so the React Compiler must leave them alone.
'use no memo';

import { FlexWidget, SvgWidget, TextWidget, type WidgetInfo, type WidgetRepresentation, type WidgetTaskHandlerProps } from 'react-native-android-widget';

import { PATHS } from '@/components/icon';
import { t } from '@/i18n';
import { place } from '@/tools/location';
import { prayerSettings } from '@/tools/prayer';

import type { ListenProps } from './listen';
import type { NextPrayerProps } from './next-prayer';
import type { VerseOfDayProps } from './verse-of-day';
import { listenProps, nextPrayerProps, todaysVerse, widgetListen } from './widget-data';

/**
 * The Android Home Screen widgets. Android draws them from a background task (no timeline and
 * no ticking clock), so each render works out what's current: the task runs every 30 minutes
 * and whenever the app changes the place, the settings or the week's verses.
 */

const PALETTE = {
  light: { bg: '#FFFFFF', ink: '#000000', muted: '#6B6B6B', rule: '#E5E5E5' },
  dark: { bg: '#000000', ink: '#FFFFFF', muted: '#9A9A9A', rule: '#2A2A2A' },
} as const;
type Palette = (typeof PALETTE)[keyof typeof PALETTE];

const PRAYER_URI = { clickAction: 'OPEN_URI', clickActionData: { uri: 'rattil://prayer' } } as const;
const APP = { clickAction: 'OPEN_APP' } as const;

function Card({ c, children, ...click }: { c: Palette; children: React.ReactNode; clickAction: string; clickActionData?: Record<string, unknown> }) {
  return (
    <FlexWidget
      {...click}
      style={{ height: 'match_parent', width: 'match_parent', flexDirection: 'column', padding: 16, borderRadius: 24, backgroundColor: c.bg }}>
      {children}
    </FlexWidget>
  );
}

function Label({ c, text }: { c: Palette; text: string }) {
  return <TextWidget text={text} style={{ fontSize: 11, fontWeight: '500', color: c.muted, letterSpacing: 0.06 }} />;
}

/** Shown until the app has been opened once and knows where the reader is. */
function Empty({ c, title, body }: { c: Palette; title: string; body: string }) {
  return (
    <Card c={c} {...APP}>
      <Label c={c} text={title} />
      <TextWidget text={body} maxLines={3} style={{ fontSize: 14, color: c.ink, marginTop: 8 }} />
    </Card>
  );
}

function NextPrayer({ c, p, wide }: { c: Palette; p: NextPrayerProps; wide: boolean }) {
  const name = <TextWidget text={p.name} maxLines={1} allowFontScaling={false} style={{ fontSize: 22, fontWeight: '600', color: c.ink }} />;
  const ar = <TextWidget text={p.ar} maxLines={1} style={{ fontSize: 15, color: c.muted }} />;
  const main = (
    <FlexWidget style={{ flex: 1, height: 'match_parent', flexDirection: 'column' }}>
      <Label c={c} text={t('prayer.widget.nextPrayer')} />
      {wide ? (
        <FlexWidget style={{ flexDirection: 'column', marginTop: 2 }}>
          {name}
          {ar}
        </FlexWidget>
      ) : (
        // 2×2: the Arabic name at the end of the name's line.
        <FlexWidget style={{ width: 'match_parent', flexDirection: 'row', alignItems: 'center', marginTop: 2 }}>
          {name}
          <FlexWidget style={{ flex: 1 }} />
          {ar}
        </FlexWidget>
      )}
      <FlexWidget style={{ flex: 1 }} />
      <TextWidget text={p.time} maxLines={1} allowFontScaling={false} style={{ fontSize: 30, fontWeight: '300', color: c.ink }} />
      {/* No live countdown on Android (widgets redraw every 30 minutes), so the place goes here. */}
      {!wide && <TextWidget text={p.place} maxLines={1} truncate="END" style={{ fontSize: 12, color: c.muted }} />}
    </FlexWidget>
  );
  if (!wide) return <Card c={c} {...PRAYER_URI}>{main}</Card>;

  return (
    <Card c={c} {...PRAYER_URI}>
      <FlexWidget style={{ height: 'match_parent', width: 'match_parent', flexDirection: 'row' }}>
        {main}
        <FlexWidget style={{ width: 1, height: 'match_parent', backgroundColor: c.rule, marginHorizontal: 14 }} />
        <FlexWidget style={{ flex: 1, height: 'match_parent', flexDirection: 'column', justifyContent: 'space-between' }}>
          {p.times.map((x) => {
            // The next prayer in bold, those still to come in ink, those already passed in grey.
            const style = { fontSize: 14, fontWeight: x.next ? ('600' as const) : ('normal' as const), color: x.past ? c.muted : c.ink };
            return (
              <FlexWidget key={x.name} style={{ width: 'match_parent', flexDirection: 'row' }}>
                <TextWidget text={x.name} style={style} />
                <FlexWidget style={{ flex: 1 }} />
                <TextWidget text={x.time} style={style} />
              </FlexWidget>
            );
          })}
          <TextWidget text={p.place} maxLines={1} truncate="END" style={{ fontSize: 11, color: c.muted }} />
        </FlexWidget>
      </FlexWidget>
    </Card>
  );
}

function VerseOfDay({ c, v, large }: { c: Palette; v: VerseOfDayProps; large: boolean }) {
  return (
    <Card c={c} clickAction="OPEN_URI" clickActionData={{ uri: `rattil://reader?page=${v.page}` }}>
      <FlexWidget style={{ width: 'match_parent', flexDirection: 'row' }}>
        <Label c={c} text={t('prayer.widget.verseOfDay')} />
        <FlexWidget style={{ flex: 1 }} />
        <TextWidget text={v.ref} maxLines={1} style={{ fontSize: 11, fontWeight: '500', color: c.muted }} />
      </FlexWidget>
      {large && <FlexWidget style={{ flex: 1 }} />}
      <TextWidget
        text={v.ar}
        maxLines={large ? 5 : 2}
        truncate="END"
        style={{ width: 'match_parent', textAlign: 'center', fontSize: large ? 24 : 18, color: c.ink, marginTop: large ? 10 : 6 }}
      />
      <TextWidget
        text={v.text}
        maxLines={large ? 6 : 2}
        truncate="END"
        style={{ width: 'match_parent', textAlign: 'center', fontSize: large ? 16 : 13, fontWeight: large ? '500' : 'normal', color: c.ink, marginTop: large ? 12 : 4, lineSpacingExtra: 2 }}
      />
      {large && <FlexWidget style={{ flex: 1 }} />}
    </Card>
  );
}

/** One of the app's solid icons (play, prev, next) as an SVG for the widget. */
function icon(name: 'play' | 'prev' | 'next', color: string) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="${PATHS[name]}" fill="${color}" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}

const open = (link: string) => ({ clickAction: 'OPEN_URI', clickActionData: { uri: `rattil://${link}` } }) as const;

/** The filled play circle: ink with the triangle in the background colour, nudged right to look centred. */
function PlayCircle({ c, size, link }: { c: Palette; size: number; link: string }) {
  const glyph = Math.round(size * 0.42);
  return (
    <FlexWidget
      {...open(link)}
      style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: c.ink, justifyContent: 'center', alignItems: 'center' }}>
      <SvgWidget svg={icon('play', c.bg)} style={{ width: glyph, height: glyph, marginLeft: Math.round(size * 0.06) }} />
    </FlexWidget>
  );
}

/** Previous or next surah: an outlined circle with a solid icon; dimmed and inert at either end of the Quran. */
function StepCircle({ c, name, link }: { c: Palette; name: 'prev' | 'next'; link: string | null }) {
  return (
    <FlexWidget
      {...(link ? open(link) : {})}
      style={{ width: 40, height: 40, borderRadius: 20, borderWidth: 1, borderColor: c.rule, justifyContent: 'center', alignItems: 'center' }}>
      <SvgWidget svg={icon(name, link ? c.ink : c.rule)} style={{ width: 16, height: 16 }} />
    </FlexWidget>
  );
}

/** Listen: the last surah and reciter with a play button. Small plays from anywhere; wide opens the Audio screen outside the controls. */
function Listen({ c, p, wide }: { c: Palette; p: ListenProps; wide: boolean }) {
  const heading = (
    <FlexWidget style={{ flexDirection: 'column' }}>
      <Label c={c} text={p.label} />
      <TextWidget text={p.name} maxLines={1} truncate="END" allowFontScaling={false} style={{ fontSize: 22, fontWeight: '600', color: c.ink, marginTop: 2 }} />
      {p.ar ? <TextWidget text={p.ar} maxLines={1} style={{ fontSize: 15, color: c.muted }} /> : null}
    </FlexWidget>
  );
  if (!wide) {
    return (
      <Card c={c} {...open(p.play)}>
        {heading}
        <FlexWidget style={{ flex: 1 }} />
        <FlexWidget style={{ width: 'match_parent', flexDirection: 'row', alignItems: 'flex-end' }}>
          <FlexWidget style={{ flex: 1, marginRight: 8 }}>
            <TextWidget text={p.reciter} maxLines={2} truncate="END" style={{ fontSize: 12, color: c.muted }} />
          </FlexWidget>
          <PlayCircle c={c} size={44} link={p.play} />
        </FlexWidget>
      </Card>
    );
  }
  return (
    <Card c={c} {...open('audio')}>
      <FlexWidget style={{ height: 'match_parent', width: 'match_parent', flexDirection: 'row', alignItems: 'center' }}>
        <FlexWidget style={{ flex: 1, height: 'match_parent', flexDirection: 'column', marginRight: 12 }}>
          {heading}
          <FlexWidget style={{ flex: 1 }} />
          <TextWidget text={p.reciter} maxLines={1} truncate="END" style={{ fontSize: 13, fontWeight: '500', color: c.ink }} />
          {p.resume ? <TextWidget text={p.resume} maxLines={1} style={{ fontSize: 12, color: c.muted }} /> : null}
        </FlexWidget>
        <StepCircle c={c} name="prev" link={p.prev} />
        <FlexWidget style={{ width: 14 }} />
        <PlayCircle c={c} size={60} link={p.play} />
        <FlexWidget style={{ width: 14 }} />
        <StepCircle c={c} name="next" link={p.next} />
      </FlexWidget>
    </Card>
  );
}

function draw(info: WidgetInfo, c: Palette): React.JSX.Element {
  if (info.widgetName === 'Listen') {
    // Before the app's first launch there's nothing stored: offer Al-Fatiha with the reader's reciter.
    return <Listen c={c} p={widgetListen.get() ?? listenProps(null, null)} wide={info.width >= 250} />;
  }
  if (info.widgetName === 'VerseOfDay') {
    const v = todaysVerse();
    return v ? (
      <VerseOfDay c={c} v={v} large={info.height >= 220} />
    ) : (
      <Empty c={c} title={t('prayer.widget.verseOfDay')} body={t('prayer.widget.emptyVerse')} />
    );
  }
  const where = place.get();
  const p = where && nextPrayerProps(where, prayerSettings.get(), new Date());
  return p ? (
    <NextPrayer c={c} p={p} wide={info.width >= 250} />
  ) : (
    <Empty c={c} title={t('prayer.widget.nextPrayer')} body={t('prayer.widget.emptyPrayer')} />
  );
}

/** Both themes; Android picks the one that matches the system. */
export function renderWidget(info: WidgetInfo): WidgetRepresentation {
  return { light: draw(info, PALETTE.light), dark: draw(info, PALETTE.dark) };
}

export async function widgetTaskHandler({ widgetInfo, widgetAction, renderWidget: render }: WidgetTaskHandlerProps) {
  // Taps open a link or the app natively, so there's nothing to do for clicks.
  if (widgetAction === 'WIDGET_DELETED' || widgetAction === 'WIDGET_CLICK') return;
  render(renderWidget(widgetInfo));
}
