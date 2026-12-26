import { useState } from 'react';
import { Text, View } from 'react-native';
import Svg, { G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';

import type { EarthKey, EarthSeries } from '@/lib/data';
import { colors, kpColor, space, type } from '@/theme';
import { type Range, timeTicks } from './flux-chart';
import { Term } from './ui';

type Strip = { key: EarthKey; term: string; name: string; unit: string; color: string; low?: boolean; log?: boolean; worst: string };
const STRIPS: Strip[] = [
  { key: 'kp', term: 'kp', name: 'Kp index', unit: '', color: colors.good, worst: 'highest' },
  { key: 'dst', term: 'dst', name: 'Dst index', unit: 'nT', color: '#7FD1B9', low: true, worst: 'lowest' },
  { key: 'v', term: 'solarwind', name: 'Solar wind speed', unit: 'km/s', color: colors.accent, worst: 'highest' },
  { key: 'bz', term: 'bz', name: 'Magnetic field, Bz', unit: 'nT', color: '#B48CFF', low: true, worst: 'lowest' },
  { key: 'p10', term: 'protons', name: 'Protons over 10 MeV', unit: 'pfu', color: '#FF6B8B', log: true, worst: 'highest' },
];

const H = 64;
const SIDE = 26;

export function EarthStrips({ range, data }: { range: Range; data: EarthSeries }) {
  const [width, setWidth] = useState(0);
  const w = Math.max(1, width - SIDE);
  const x = (t: number) => ((t - range.start) / (range.end - range.start)) * w;
  const ticks = width ? timeTicks(range, Math.floor(w / 62)) : [];
  const shown = STRIPS.filter((s) => data[s.key].some((v) => !Number.isNaN(v)));
  if (!shown.length) {
    return <Text style={type.body}>No solar wind or storm data for this period yet. NASA publishes it about 10 days late.</Text>;
  }
  return (
    <View style={{ gap: space.l }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {shown.map((s) => {
        const vals = data[s.key];
        let lo = Infinity;
        let hi = -Infinity;
        for (const v of vals) {
          if (v < lo) lo = v;
          if (v > hi) hi = v;
        }
        const worst = s.low ? lo : hi;
        const f = s.log ? (v: number) => Math.log10(Math.max(v, 0.05)) : (v: number) => v;
        const min = s.key === 'kp' ? 0 : s.log ? -1 : f(lo);
        const max = s.key === 'kp' ? 9 : s.log ? Math.max(f(hi), 1.3) : Math.max(f(hi), f(lo) + 1);
        const y = (v: number) => 3 + (1 - (f(v) - min) / (max - min)) * (H - 6);
        const stepW = (data.step / (range.end - range.start)) * w;
        let d = '';
        let pen = false;
        if (s.key !== 'kp') {
          vals.forEach((v, i) => {
            if (Number.isNaN(v)) pen = false;
            else {
              d += `${pen ? 'L' : 'M'}${x(data.start + (i + 0.5) * data.step).toFixed(1)} ${y(v).toFixed(1)}`;
              pen = true;
            }
          });
        }
        return (
          <View key={s.key} style={{ gap: space.xs }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space.s }}>
              <Term k={s.term} style={[type.small, { color: colors.text, fontWeight: '600' }]}>
                {s.name}
              </Term>
              <Text style={type.small}>{`${s.worst} ${s.key === 'kp' ? worst.toFixed(1) : worst < 10 && s.log ? worst.toFixed(1) : Math.round(worst)}${s.unit && ` ${s.unit}`}`}</Text>
            </View>
            {width > 0 && (
              <Svg width={width} height={H} accessibilityLabel={`${s.name}, ${s.worst} ${worst} ${s.unit}`}>
                {ticks.map(({ t }) => (
                  <Line key={t} x1={x(t)} x2={x(t)} y1={0} y2={H} stroke={colors.line} strokeWidth={1} strokeDasharray="2 4" />
                ))}
                {s.key === 'kp' && (
                  <G>
                    <Line x1={0} x2={w} y1={y(5)} y2={y(5)} stroke="#F0D860" strokeWidth={1} strokeDasharray="3 3" opacity={0.6} />
                    <SvgText x={w + 4} y={y(5) + 4} fill="#F0D860" fontSize={10}>
                      G1
                    </SvgText>
                    {Array.from(vals, (v, i) =>
                      Number.isNaN(v) ? null : (
                        <Rect key={i} x={x(data.start + i * data.step)} y={y(v)} width={Math.max(stepW - (stepW > 4 ? 0.5 : 0), 0.8)} height={H - y(v)} fill={kpColor(v)} />
                      ),
                    )}
                  </G>
                )}
                {(s.key === 'bz' || s.key === 'dst') && <Line x1={0} x2={w} y1={y(0)} y2={y(0)} stroke={colors.muted} strokeWidth={0.7} opacity={0.6} />}
                {d !== '' && <Path d={d} stroke={s.color} strokeWidth={1.5} fill="none" strokeLinejoin="round" />}
              </Svg>
            )}
          </View>
        );
      })}
    </View>
  );
}
