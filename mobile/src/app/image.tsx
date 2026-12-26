import { Image } from 'expo-image';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, Text, useWindowDimensions, View } from 'react-native';

import { offsetLabel, SpotMark } from '@/components/sun-gallery';
import { Button, Chips, Loading, Problem, Term } from '@/components/ui';
import { useLoad } from '@/hooks/use-load';
import { MIN } from '@/lib/config';
import { dayTime } from '@/lib/format';
import { closestImage, imageUrl, SENSORS } from '@/lib/sun-images';
import { colors, space, type } from '@/theme';

const STEPS = [
  { value: 12, label: '12 min' },
  { value: 60, label: '1 hour' },
  { value: 360, label: '6 hours' },
] as const;

export default function SunImageScreen() {
  const p = useLocalSearchParams<{ sensor: string; time: string; x?: string; y?: string }>();
  const sensor = SENSORS.find((s) => s.key === p.sensor) ?? SENSORS[0];
  const first = Number(p.time);
  const [t, setT] = useState(first);
  const [step, setStep] = useState<number>(12);
  const { width, height } = useWindowDimensions();
  const size = Math.min(width, height * 0.62);
  const { data, error, loading, reload } = useLoad(`one-${sensor.key}-${t}`, () => closestImage(sensor, t));
  const spot = p.x && p.y && Math.abs(t - first) <= 180 * MIN ? { x: Number(p.x), y: Number(p.y) } : null;

  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ gap: space.l, paddingBottom: space.xl, alignItems: 'center' }}>
      <Stack.Screen options={{ title: sensor.name }} />
      <View style={{ width: size, height: size, backgroundColor: '#000', justifyContent: 'center' }}>
        {data ? (
          <>
            <Image source={imageUrl(data, 1024)} placeholder={imageUrl(data)} style={{ width: size, height: size }} contentFit="contain" cachePolicy="disk" accessibilityLabel={`${sensor.name}, ${dayTime(data.time)} UTC`} />
            {spot && <SpotMark image={data} spot={spot} size={size} />}
          </>
        ) : error ? (
          <View style={{ padding: space.xl }}>
            <Problem what="Couldn't load this image." error={error} onRetry={reload} />
          </View>
        ) : loading ? (
          <Loading />
        ) : (
          <Text style={[type.body, { padding: space.xl, textAlign: 'center' }]}>This instrument has no image close to that time.</Text>
        )}
      </View>
      <View style={{ width: '100%', maxWidth: 600, paddingHorizontal: space.l, gap: space.m }}>
        <View>
          <Text selectable style={type.strong}>{`${dayTime(data?.time ?? t)} UTC`}</Text>
          <Text style={type.small}>
            {data && Math.abs(data.offsetMin) >= 1 ? `${offsetLabel(data.offsetMin)} than the chosen time. ` : ''}
            {`${sensor.note}. `}
            <Term k={sensor.term}>About this instrument</Term>
          </Text>
        </View>
        <Chips label="Step size" options={STEPS} value={step} onChange={setStep} />
        <View style={{ flexDirection: 'row', gap: space.s }}>
          <View style={{ flex: 1 }}>
            <Button quiet title="Earlier" onPress={() => setT(t - step * MIN)} />
          </View>
          <View style={{ flex: 1 }}>
            <Button quiet title="Later" onPress={() => setT(Math.min(t + step * MIN, Date.now()))} />
          </View>
        </View>
        <Text style={[type.small, { color: colors.muted }]}>Image: Helioviewer, ESA/NASA</Text>
      </View>
    </ScrollView>
  );
}
