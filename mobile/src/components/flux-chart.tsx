import { useId, useMemo, useRef, useState } from 'react';
import { type LayoutChangeEvent, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Svg, { Defs, G, Line, LinearGradient, Path, Polygon, Rect, Stop, Text as SvgText } from 'react-native-svg';

import { DAY, FIRST_DAY, HOUR, MIN } from '@/lib/config';
import type { Flare, FluxSeries } from '@/lib/data';
import { day, hm, MONTHS } from '@/lib/format';
import { CLASSES, fluxToClass } from '@/lib/physics';
import { classColors, colors, type } from '@/theme';

export type Range = { start: number; end: number };

export const AXIS = 26;
export const TOP = 18;
export const BOTTOM = 22;
const MIN_SPAN = 30 * MIN;

export function clampRange({ start, end }: Range): Range {
  const latest = Date.now() + 5 * MIN;
  const span = Math.min(Math.max(end - start, MIN_SPAN), latest - FIRST_DAY);
  const s = Math.min(Math.max((start + end - span) / 2, FIRST_DAY), latest - span);
  return { start: s, end: s + span };
}

/** Evenly spaced, round tick times with labels suited to the span. */
export function timeTicks({ start, end }: Range, max: number): { t: number; label: string }[] {
  const span = end - start;
  const fixed = [10 * MIN, 30 * MIN, HOUR, 2 * HOUR, 4 * HOUR, 6 * HOUR, 12 * HOUR, DAY, 2 * DAY, 5 * DAY, 10 * DAY];
  const step = fixed.find((s) => span / s <= max);
  if (step) {
    const out = [];
    for (let t = Math.ceil(start / step) * step; t <= end; t += step) {
      const midnight = t % DAY === 0;
      out.push({ t, label: step >= DAY || midnight ? day(t, false) : hm(t) });
    }
    return out;
  }
  const months = [1, 2, 3, 6, 12, 24, 60, 120].find((m) => span / (m * 30.4 * DAY) <= max) ?? 120;
  const out = [];
  const d = new Date(start);
  let i = d.getUTCFullYear() * 12 + d.getUTCMonth();
  i = Math.ceil(i / months) * months;
  for (; ; i += months) {
    const t = Date.UTC(Math.floor(i / 12), i % 12, 1);
    if (t > end) break;
    if (t < start) continue;
    const jan = i % 12 === 0;
    out.push({ t, label: jan || months >= 12 ? String(Math.floor(i / 12)) : MONTHS[i % 12] });
  }
  return out;
}

type Props = {
  range: Range;
  series: FluxSeries | null;
  flares?: Flare[];
  height?: number;
  showShort?: boolean;
  mark?: number | null;
  /** Called when a pan or pinch ends. Without it the chart is a static picture. */
  onRange?: (r: Range) => void;
  onFlare?: (f: Flare) => void;
};

export function FluxChart({ range, series, flares = [], height = 260, showShort = false, mark, onRange, onFlare }: Props) {
  const [width, setWidth] = useState(0);
  const [drag, setDrag] = useState<Range | null>(null);
  const [touch, setTouch] = useState<number | null>(null);
  const from = useRef<Range>(range);
  const gradient = `flux${useId().replace(/:/g, '')}`;
  const view = drag ?? range;
  const w = Math.max(1, width - AXIS);
  const h = height - TOP - BOTTOM;

  const top = useMemo(() => {
    let hi = 2e-4;
    if (series) for (const v of series.b) if (v > hi) hi = v;
    return Math.log10(hi) + 0.35;
  }, [series]);
  const bottom = showShort ? -9 : -8;
  const x = (t: number) => ((t - view.start) / (view.end - view.start)) * w;
  const y = (v: number) => TOP + ((top - Math.log10(v)) / (top - bottom)) * h;
  const yc = (v: number) => Math.min(Math.max(y(v), TOP), TOP + h);

  const path = (values: Float64Array) => {
    if (!series) return '';
    let d = '';
    let pen = false;
    const a = Math.max(0, Math.floor((view.start - series.start) / series.step) - 1);
    const b = Math.min(values.length, Math.ceil((view.end - series.start) / series.step) + 1);
    for (let i = a; i < b; i++) {
      const v = values[i];
      if (!(v > 0)) {
        pen = false;
        continue;
      }
      d += `${pen ? 'L' : 'M'}${x(series.start + (i + 0.5) * series.step).toFixed(1)} ${yc(v).toFixed(1)}`;
      pen = true;
    }
    return d;
  };

  // Marks: the strongest flares in view, labelled where there's room.
  const marks = flares
    .filter((f) => f.peak >= view.start && f.peak <= view.end)
    .sort((p, q) => q.flux - p.flux)
    .slice(0, 40);
  const labelled: { f: Flare; x: number }[] = [];
  for (const f of marks) {
    const px = x(f.peak);
    if (labelled.length < 8 && labelled.every((l) => Math.abs(l.x - px) > 40)) labelled.push({ f, x: px });
  }

  const readAt = (px: number) => {
    const t = view.start + (Math.min(Math.max(px, 0), w) / w) * (view.end - view.start);
    setTouch(t);
  };

  const pan = Gesture.Pan()
    .runOnJS(true)
    .maxPointers(1)
    .activeOffsetX([-8, 8])
    .failOffsetY([-12, 12])
    .onStart(() => {
      from.current = view;
      setTouch(null);
    })
    .onUpdate((e) => {
      const f = from.current;
      const shift = (-e.translationX / w) * (f.end - f.start);
      setDrag(clampRange({ start: f.start + shift, end: f.end + shift }));
    })
    .onFinalize(() => {
      if (drag) onRange?.(drag);
      setDrag(null);
    });
  const pinch = Gesture.Pinch()
    .runOnJS(true)
    .onStart(() => {
      from.current = view;
      setTouch(null);
    })
    .onUpdate((e) => {
      const f = from.current;
      const span = Math.max((f.end - f.start) / e.scale, MIN_SPAN);
      const at = f.start + (e.focalX / w) * (f.end - f.start);
      const start = at - (e.focalX / w) * span;
      setDrag(clampRange({ start, end: start + span }));
    })
    .onFinalize(() => {
      if (drag) onRange?.(drag);
      setDrag(null);
    });
  const tap = Gesture.Tap()
    .runOnJS(true)
    .onEnd((e) => {
      const near = marks.filter((f) => Math.abs(x(f.peak) - e.x) < 18).sort((p, q) => q.flux - p.flux)[0];
      if (near && onFlare && e.y < yc(near.flux) + 26) onFlare(near);
      else readAt(e.x);
    });
  const gesture = onRange ? Gesture.Exclusive(Gesture.Simultaneous(pinch, pan), tap) : tap;

  const read = touch != null && touch >= view.start && touch <= view.end ? touch : null;
  const readIndex = read != null && series ? Math.floor((read - series.start) / series.step) : -1;
  const readValue = series && readIndex >= 0 ? series.b[readIndex] : NaN;
  const ticks = width ? timeTicks(view, Math.floor(w / 62)) : [];
  const line = path(series?.b ?? new Float64Array());
  const shortLine = showShort && series ? path(series.a) : '';

  return (
    <View
      onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}
      style={{ height }}
      accessible
      accessibilityRole="image"
      accessibilityLabel={`Solar X-ray flux from ${day(view.start)} to ${day(view.end)}. ${
        marks.length ? `Strongest flare ${marks[0].cls} on ${day(marks[0].peak)}.` : 'No marked flares.'
      }`}>
      {width > 0 && (
        <GestureDetector gesture={gesture}>
          <View style={{ width, height }}>
            <Svg width={width} height={height}>
              <Defs>
                <LinearGradient id={gradient} gradientUnits="userSpaceOnUse" x1={0} y1={TOP} x2={0} y2={TOP + h}>
                  {[...CLASSES].reverse().flatMap(([c, lo], i) => {
                    const at = (v: number) => Math.min(Math.max((y(v) - TOP) / h, 0), 1);
                    return [
                      <Stop key={`${c}t`} offset={i === 0 ? 0 : at(lo * 10)} stopColor={classColors[c]} />,
                      <Stop key={`${c}b`} offset={at(lo * 1.0001)} stopColor={classColors[c]} />,
                    ];
                  })}
                </LinearGradient>
              </Defs>
              {CLASSES.map(([c, lo]) => {
                const y0 = yc(lo);
                const y1 = yc(lo * 10);
                return (
                  <G key={c}>
                    <Rect x={0} y={y1} width={w} height={Math.max(0, y0 - y1)} fill={classColors[c]} opacity={0.05} />
                    <Line x1={0} x2={w} y1={y0} y2={y0} stroke={colors.line} strokeWidth={1} />
                    {y0 - y1 > 14 && (
                      <SvgText x={w + 8} y={(y0 + y1) / 2 + 5} fill={classColors[c]} fontSize={14} fontWeight="700">
                        {c}
                      </SvgText>
                    )}
                  </G>
                );
              })}
              {ticks.map(({ t, label }) => {
                const px = x(t);
                return (
                  <G key={t}>
                    <Line x1={px} x2={px} y1={TOP} y2={TOP + h} stroke={colors.line} strokeWidth={1} strokeDasharray="2 4" />
                    <SvgText x={Math.min(Math.max(px, 16), w - 16)} y={height - 6} fill={colors.muted} fontSize={11} textAnchor="middle">
                      {label}
                    </SvgText>
                  </G>
                );
              })}
              {showShort && shortLine !== '' && <Path d={shortLine} stroke={colors.short} strokeWidth={1} fill="none" opacity={0.75} />}
              {/* An empty path with a gradient stroke paints the whole chart on iOS. */}
              {line !== '' && <Path d={line} stroke={`url(#${gradient})`} strokeWidth={1.8} strokeLinejoin="round" fill="none" />}
              {mark != null && mark >= view.start && mark <= view.end && (
                <Line x1={x(mark)} x2={x(mark)} y1={TOP} y2={TOP + h} stroke={colors.accent} strokeWidth={1.5} strokeDasharray="3 3" />
              )}
              {marks.map((f) => {
                const px = x(f.peak);
                const py = yc(f.flux) - 5;
                return <Polygon key={f.id} points={`${px},${py} ${px - 3.5},${py - 6} ${px + 3.5},${py - 6}`} fill={classColors[f.cls[0] as 'X']} />;
              })}
              {labelled.map(({ f, x: px }) => (
                <SvgText key={f.id} x={Math.min(Math.max(px, 16), w - 16)} y={Math.max(yc(f.flux) - 14, 11)} fill={colors.text} fontSize={11} fontWeight="600" textAnchor="middle">
                  {f.cls}
                </SvgText>
              ))}
              {read != null && <Line x1={x(read)} x2={x(read)} y1={TOP} y2={TOP + h} stroke={colors.text} strokeWidth={1} />}
            </Svg>
            {read != null && (
              <View
                pointerEvents="none"
                style={{
                  position: 'absolute',
                  top: 2,
                  left: Math.min(Math.max(x(read) - 75, 0), Math.max(0, w - 150)),
                  width: 150,
                  alignItems: 'center',
                  backgroundColor: colors.raised,
                  borderRadius: 8,
                  paddingVertical: 4,
                }}>
                <Text style={[type.small, { color: colors.text, fontWeight: '600' }]}>{fluxToClass(readValue)}</Text>
                <Text style={type.small}>{`${day(read)} ${hm(read)}`}</Text>
              </View>
            )}
          </View>
        </GestureDetector>
      )}
    </View>
  );
}
