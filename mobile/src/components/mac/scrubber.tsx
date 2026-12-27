import { memo, useState } from 'react';
import { View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';

import { AXIS, BOTTOM, FluxChart, type Range, TOP } from '@/components/flux-chart';
import type { Flare, FluxSeries } from '@/lib/data';
import { dayTime } from '@/lib/format';
import { colors } from '@/theme';

// The curve is costly to draw, so only the playhead moves while a sequence plays.
const Curve = memo(FluxChart);

/** The X-ray curve as a timeline: click or drag to move through the pictures. */
export function Scrubber({ range, series, flares, time, height, onScrub }: { range: Range; series: FluxSeries | null; flares: Flare[]; time: number | null; height: number; onScrub: (t: number) => void }) {
  const [width, setWidth] = useState(0);
  const w = Math.max(1, width - AXIS);
  const to = (px: number) => onScrub(range.start + (Math.min(Math.max(px, 0), w) / w) * (range.end - range.start));
  const drag = Gesture.Pan().runOnJS(true).minDistance(0).onBegin((e) => to(e.x)).onUpdate((e) => to(e.x));
  const px = time == null ? w : ((time - range.start) / (range.end - range.start)) * w;
  const step = (range.end - range.start) / 48;
  return (
    <GestureDetector gesture={drag}>
      <View
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel="Time, on the X-ray curve"
        accessibilityValue={{ text: `${dayTime(time ?? range.end)} UTC` }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) => {
          const t = (time ?? range.end) + (e.nativeEvent.actionName === 'increment' ? step : -step);
          onScrub(Math.min(Math.max(t, range.start), range.end));
        }}>
        <View pointerEvents="none">
          <Curve range={range} series={series} flares={flares} height={height} />
        </View>
        {width > 0 && px >= 0 && px <= w && (
          <View pointerEvents="none" style={{ position: 'absolute', left: px - 5, top: TOP - 6, width: 10, height: height - TOP - BOTTOM + 6, alignItems: 'center' }}>
            <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: colors.accent }} />
            <View style={{ flex: 1, width: 2, backgroundColor: colors.accent }} />
          </View>
        )}
      </View>
    </GestureDetector>
  );
}
