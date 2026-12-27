import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { AXIS, type Range } from '@/components/flux-chart';
import { useLoad } from '@/hooks/use-load';
import { DAY, MIN } from '@/lib/config';
import { day, hm } from '@/lib/format';
import { pictureAt } from '@/lib/frames';
import { imageUrl } from '@/lib/sun-images';
import { colors, type } from '@/theme';

const GAP = 6;

function Still({ time, size, clock }: { time: number; size: number; clock: boolean }) {
  const { data, loading } = useLoad(`still-${time}`, () => pictureAt(time, 'aia171'));
  const label = data ? (clock ? hm(data.time) : day(data.time)) : ' ';
  return (
    <Pressable
      accessibilityRole="imagebutton"
      accessibilityLabel={data ? `The Sun on ${day(data.time)}, ${data.sensor.name}` : 'No picture'}
      disabled={!data}
      onPress={() => data && router.push({ pathname: '/image', params: { sensor: data.sensor.key, time: String(data.time) } })}
      style={({ pressed }) => ({ width: size, alignItems: 'center', gap: 2, opacity: pressed ? 0.7 : 1 })}>
      <View style={{ width: size, height: size, borderRadius: 10, overflow: 'hidden', backgroundColor: '#000', alignItems: 'center', justifyContent: 'center' }}>
        {data ? (
          <Image source={imageUrl(data)} style={{ width: size, height: size }} contentFit="cover" transition={150} cachePolicy="disk" />
        ) : (
          <Text style={[type.small, { textAlign: 'center' }]}>{loading ? '…' : 'No picture'}</Text>
        )}
      </View>
      <Text style={[type.small, { color: colors.muted, fontSize: 11 }]}>{label}</Text>
    </Pressable>
  );
}

/** The Sun across the charted period, each picture under its place on the curve. */
export function Filmstrip({ range }: { range: Range }) {
  const [width, setWidth] = useState(0);
  const w = width - AXIS;
  const n = Math.min(12, Math.max(4, Math.floor(w / 130)));
  const size = Math.floor((w - GAP * (n - 1)) / n);
  const span = range.end - range.start;
  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ flexDirection: 'row', gap: GAP, minHeight: 100 }}>
      {width > 0 &&
        Array.from({ length: n }, (_, i) => {
          const t = Math.round((range.start + ((i + 0.5) / n) * span) / MIN) * MIN;
          return <Still key={i} time={t} size={size} clock={span <= 2 * DAY} />;
        })}
    </View>
  );
}
