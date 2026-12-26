import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import Svg, { Circle, Line } from 'react-native-svg';

import { useLoad } from '@/hooks/use-load';
import { MIN } from '@/lib/config';
import { dayTime, duration } from '@/lib/format';
import { imagesAt, imageUrl, type SunImage } from '@/lib/sun-images';
import { colors, space, type } from '@/theme';
import { Loading, Problem } from './ui';

export type SunSpot = { x: number; y: number };

export function offsetLabel(min: number) {
  return Math.abs(min) < 1 ? 'same minute' : `${duration(Math.abs(min) * MIN)} ${min > 0 ? 'later' : 'earlier'}`;
}

/** Marks a position given in arcseconds from the disc centre. */
export function SpotMark({ image, spot, size }: { image: SunImage; spot: SunSpot; size: number }) {
  if (!image.sensor.earthView) return null;
  const px = ((256 + spot.x / image.sensor.scale) / 512) * size;
  const py = ((256 - spot.y / image.sensor.scale) / 512) * size;
  if (px < 0 || py < 0 || px > size || py > size) return null;
  const r = Math.max(9, size / 28);
  const arm = { stroke: '#00FFD0', strokeWidth: 2 };
  return (
    <Svg width={size} height={size} style={{ position: 'absolute' }} pointerEvents="none">
      <Circle cx={px} cy={py} r={r} fill="none" {...arm} />
      <Line x1={px - r * 1.9} x2={px - r} y1={py} y2={py} {...arm} />
      <Line x1={px + r} x2={px + r * 1.9} y1={py} y2={py} {...arm} />
      <Line x1={px} x2={px} y1={py - r * 1.9} y2={py - r} {...arm} />
      <Line x1={px} x2={px} y1={py + r} y2={py + r * 1.9} {...arm} />
    </Svg>
  );
}

/** One picture. Helioviewer draws these on request and sometimes drops one, so failures retry once, then say so. */
export function SunPicture({ image, spot, size, px = 512 }: { image: SunImage; spot?: SunSpot | null; size: number; px?: 512 | 1024 }) {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading');
  const again = () => {
    setState('loading');
    setAttempt((n) => n + 1);
  };
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Image
        key={attempt}
        source={imageUrl(image, px)}
        placeholder={px > 512 ? imageUrl(image) : undefined}
        accessibilityLabel={`${image.sensor.name}, ${dayTime(image.time)} UTC`}
        style={{ position: 'absolute', width: size, height: size }}
        contentFit="cover"
        transition={150}
        cachePolicy="disk"
        onLoad={() => setState('ready')}
        onError={() => (attempt === 0 ? again() : setState('failed'))}
      />
      {state === 'loading' && <ActivityIndicator color={colors.muted} />}
      {state === 'failed' && (
        <Pressable accessibilityRole="button" onPress={again} hitSlop={20}>
          <Text style={[type.small, { textAlign: 'center' }]}>{"Didn't load.\nTap to retry"}</Text>
        </Pressable>
      )}
      {spot && state === 'ready' && <SpotMark image={image} spot={spot} size={size} />}
    </View>
  );
}

export function SunGallery({ time, spot, width }: { time: number; spot?: SunSpot | null; width: number }) {
  const { data, error, loading, reload } = useLoad(`images-${time}`, () => imagesAt(time));
  if (loading && !data) return <Loading label="Finding images from that moment…" height={200} />;
  if (error && !data) return <Problem what="Couldn't load solar images." error={error} onRetry={reload} />;
  if (!data?.length) return <Text style={type.body}>No spacecraft images are archived for this moment.</Text>;
  const size = Math.floor((width - space.m) / 2);
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.m }}>
      {data.map((img) => (
        <Pressable
          key={img.sensor.key}
          accessibilityRole="imagebutton"
          accessibilityLabel={`${img.sensor.name}. ${img.sensor.note}. ${offsetLabel(img.offsetMin)}`}
          onPress={() =>
            router.push({
              pathname: '/image',
              params: { sensor: img.sensor.key, time: String(time), ...(spot ? { x: String(spot.x), y: String(spot.y) } : {}) },
            })
          }
          style={({ pressed }) => ({ width: size, gap: 2, opacity: pressed ? 0.7 : 1 })}>
          <View style={{ width: size, height: size, borderRadius: 12, overflow: 'hidden', backgroundColor: '#000' }}>
            <SunPicture image={img} spot={spot} size={size} />
          </View>
          <Text style={[type.small, { color: colors.text, fontWeight: '600' }]}>{img.sensor.name}</Text>
          <Text style={type.small}>{img.sensor.note}</Text>
        </Pressable>
      ))}
    </View>
  );
}
