import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Pressable, Text, useWindowDimensions, View } from 'react-native';

import { ClassBadge } from '@/components/ui';
import { useLoad } from '@/hooks/use-load';
import type { Flare } from '@/lib/data';
import { day, hm } from '@/lib/format';
import { pictureAt } from '@/lib/frames';
import { imageUrl } from '@/lib/sun-images';
import { colors, space, type } from '@/theme';

/** Column count and tile size for the picture wall. */
export function useWall() {
  const { width } = useWindowDimensions();
  const across = Math.max(2, Math.floor((width - space.l) / 250));
  return { across, size: Math.floor((width - space.l * 2 - space.m * (across - 1)) / across) };
}

/** A flare shown as the Sun at its peak. */
export function FlareTile({ flare, size }: { flare: Flare; size: number }) {
  const { data, loading } = useLoad(`tile-${flare.id}`, () => pictureAt(flare.peak, 'aia131'));
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${flare.cls} flare, ${day(flare.peak)} at ${hm(flare.peak)} UTC`}
      onPress={() => router.push({ pathname: '/flare/[id]', params: { id: flare.id } })}
      style={({ pressed }) => ({ width: size, height: size, borderRadius: 14, borderCurve: 'continuous', overflow: 'hidden', backgroundColor: '#000', opacity: pressed ? 0.7 : 1 })}>
      {data ? (
        <Image source={imageUrl(data)} style={{ width: size, height: size }} contentFit="cover" transition={200} cachePolicy="disk" />
      ) : (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={type.small}>{loading ? 'Loading…' : 'No picture'}</Text>
        </View>
      )}
      <View style={{ position: 'absolute', left: space.s, top: space.s }}>
        <ClassBadge cls={flare.cls} />
      </View>
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: space.m, paddingVertical: space.s, backgroundColor: 'rgba(8,11,18,0.72)' }}>
        <Text style={[type.small, { color: colors.text, fontWeight: '600' }]}>{`${day(flare.peak)}, ${hm(flare.peak)}`}</Text>
        <Text style={type.small} numberOfLines={1}>{[data?.sensor.name, flare.region && `AR ${flare.region}`].filter(Boolean).join(' · ') || ' '}</Text>
      </View>
    </Pressable>
  );
}
