import Svg, { Path } from 'react-native-svg';

import { isRTL } from '@/i18n';

/** Line icons from the design canvas (24-unit grid, round caps). */
export const PATHS = {
  menu: 'M5 9h14M5 15h9',
  close: 'M6 6l12 12M18 6L6 18',
  back: 'M15 6l-6 6 6 6',
  forward: 'M9 6l6 6-6 6',
  search: 'M11 4a7 7 0 100 14 7 7 0 000-14zM20 20l-3.5-3.5',
  heart: 'M12 20s-7-4.4-7-10a4 4 0 017-2.6A4 4 0 0119 10c0 5.6-7 10-7 10z',
  bookmark: 'M6 4h12v16l-6-4-6 4z',
  book: 'M4 5h6a2 2 0 012 2v12a2 2 0 00-2-2H4zM20 5h-6a2 2 0 00-2 2v12a2 2 0 012-2h6z',
  share: 'M12 4v11M8 8l4-4 4 4M5 13v6h14v-6',
  play: 'M7 5l12 7-12 7z',
  pause: 'M8 5h3v14H8zM13 5h3v14h-3z',
  stop: 'M7 7h10v10H7z',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
  sliders: 'M4 7h10M18 7h2M4 17h4M12 17h8M16 5v4M10 15v4',
  clock: 'M12 7v5l3 2M12 3a9 9 0 100 18 9 9 0 000-18z',
  check: 'M5 12l5 5 9-10',
  bell: 'M6 16v-5a6 6 0 0112 0v5l2 2H4zM10 21h4',
  belloff: 'M6 16v-5a6 6 0 0112 0v5l2 2H4zM10 21h4M4 4l16 16',
  prev: 'M17 6l-8 6 8 6zM7 6v12',
  next: 'M7 6l8 6-8 6zM17 6v12',
  repeat: 'M17 3l3 3-3 3M4 12v-2a4 4 0 014-4h12M7 21l-3-3 3-3M20 12v2a4 4 0 01-4 4H4',
  pin: 'M12 21s-6-5.5-6-11a6 6 0 0112 0c0 5.5-6 11-6 11zM12 8a2 2 0 100 4 2 2 0 000-4z',
  navigate: 'M4 11l16-7-7 16-2-7z',
  locate: 'M12 3v3M12 18v3M3 12h3M18 12h3M12 8a4 4 0 100 8 4 4 0 000-8z',
  reset: 'M4 12a8 8 0 103-6.3M4 4v4h4',
  globe: 'M12 3a9 9 0 100 18 9 9 0 000-18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18',
  moon: 'M20 14A8 8 0 1110 4a6 6 0 0010 10z',
  type: 'M5 7V5h14v2M12 5v14M9 19h6',
  download: 'M12 4v11M8 11l4 4 4-4M5 19h14',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  copy: 'M8 8h11v11H8zM5 16V5h11',
  list: 'M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01',
} as const;

export type IconName = keyof typeof PATHS;

/** Icons that point along the reading direction, mirrored for Arabic and Urdu. */
const DIRECTIONAL = new Set<IconName>(['back', 'forward', 'menu', 'prev', 'next']);

/** Icons drawn as solid shapes rather than outlines. */
const SOLID = new Set<IconName>(['play', 'pause', 'stop', 'prev', 'next']);

type Props = {
  name: IconName;
  color: string;
  size?: number;
  /** Solid shape, for the "on" state of heart and bookmark. */
  filled?: boolean;
  strokeWidth?: number;
};

export function Icon({ name, color, size = 22, filled = false, strokeWidth = 1.8 }: Props) {
  const solid = filled || SOLID.has(name);
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      accessible={false}
      style={DIRECTIONAL.has(name) && isRTL() ? { transform: [{ scaleX: -1 }] } : undefined}>
      <Path
        d={PATHS[name]}
        stroke={color}
        strokeWidth={name === 'more' ? 3 : strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill={solid ? color : 'none'}
      />
    </Svg>
  );
}
