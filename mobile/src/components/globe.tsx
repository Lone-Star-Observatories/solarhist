import { useMemo } from 'react';
import Svg, { Circle, ClipPath, Defs, G, Path, RadialGradient, Stop, Text as SvgText } from 'react-native-svg';

import land from '@/data/land.json';
import { blackoutMHz, blackoutRadius, subsolarPoint } from '@/lib/physics';
import { colors } from '@/theme';

const RAD = Math.PI / 180;

/** The sunlit side of Earth at `time`, seen from the Sun, with the radio blackout rings for a flare. */
export function Globe({ time, flux, size }: { time: number; flux: number; size: number }) {
  const r = size / 2 - 4;
  const c = size / 2;
  const outline = useMemo(() => {
    const { lat, lon } = subsolarPoint(time);
    const sin0 = Math.sin(lat * RAD);
    const cos0 = Math.cos(lat * RAD);
    let d = '';
    for (const ring of land as number[][]) {
      const pts: string[] = [];
      let visible = false;
      for (let i = 0; i < ring.length; i += 2) {
        const la = ring[i + 1] * RAD;
        const lo = (ring[i] - lon) * RAD;
        const px = Math.cos(la) * Math.sin(lo);
        const py = cos0 * Math.sin(la) - sin0 * Math.cos(la) * Math.cos(lo);
        const front = sin0 * Math.sin(la) + cos0 * Math.cos(la) * Math.cos(lo);
        visible ||= front > 0;
        // Points round the back slide to the edge, so coastlines close along the rim.
        const k = front >= 0 ? 1 : 1 / Math.max(Math.hypot(px, py), 1e-6);
        pts.push(`${(c + px * k * r).toFixed(1)} ${(c - py * k * r).toFixed(1)}`);
      }
      if (visible) d += `M${pts.join('L')}Z`;
    }
    return d;
  }, [time, r, c]);

  const topMHz = blackoutMHz(flux);
  const rings = [30, 20, 10].flatMap((mhz) => {
    const chi = blackoutRadius(flux, mhz);
    return chi == null ? [] : [{ mhz, radius: r * Math.sin(chi) }];
  });

  return (
    <Svg
      width={size}
      height={size}
      accessibilityLabel={`Globe of the sunlit side of Earth. Shortwave radio is absorbed up to ${topMHz.toFixed(0)} megahertz at the centre.`}>
      <Defs>
        <ClipPath id="disc">
          <Circle cx={c} cy={c} r={r} />
        </ClipPath>
        <RadialGradient id="absorb" cx={c} cy={c} r={r} gradientUnits="userSpaceOnUse">
          <Stop offset={0} stopColor="#FF5A3C" stopOpacity={Math.min(0.75, 0.25 + topMHz / 70)} />
          <Stop offset={0.7} stopColor="#FF9A3C" stopOpacity={0.3} />
          <Stop offset={1} stopColor="#FFB547" stopOpacity={0.04} />
        </RadialGradient>
      </Defs>
      <Circle cx={c} cy={c} r={r} fill="#0C1D38" stroke="#4A6A9C" strokeWidth={1.5} />
      <G clipPath="url(#disc)">
        <Path d={outline} fill="#355944" stroke="#6E9C80" strokeWidth={0.6} />
        {topMHz > 0 && <Circle cx={c} cy={c} r={r} fill="url(#absorb)" />}
      </G>
      {rings.map(({ mhz, radius }) => (
        <G key={mhz}>
          <Circle cx={c} cy={c} r={radius} fill="none" stroke="#FFE3B0" strokeWidth={1} strokeDasharray="4 3" />
          {radius > 24 && radius < r - 8 && (
            <SvgText x={c} y={c - radius + 13} fill="#FFE3B0" fontSize={11} fontWeight="600" textAnchor="middle">
              {`${mhz} MHz`}
            </SvgText>
          )}
        </G>
      ))}
      <Circle cx={c} cy={c} r={4} fill={colors.text} />
    </Svg>
  );
}
