import Svg, { Path } from 'react-native-svg';

import { LogoStrokes, LogoViewBox } from '@/constants/logo';
import { useTheme } from '@/hooks/use-theme';

/** The رتّل mark (Marhey Bold) at a given height, in the text colour. */
export function LogoMark({ height = 26, color }: { height?: number; color?: string }) {
  const colors = useTheme();
  const ink = color ?? colors.text;
  const width = (height * LogoViewBox.width) / LogoViewBox.height;
  return (
    <Svg width={width} height={height} viewBox={`0 0 ${LogoViewBox.width} ${LogoViewBox.height}`} accessible={false}>
      {LogoStrokes.map((s, i) => (
        <Path key={i} d={s.d} fill={ink} stroke={ink} strokeWidth={9} strokeLinejoin="round" />
      ))}
    </Svg>
  );
}
