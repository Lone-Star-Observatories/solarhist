import { router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';

import type { Flare } from '@/lib/data';
import { day, duration, hm } from '@/lib/format';
import { colors, space, type } from '@/theme';
import { ClassBadge } from './ui';

export function FlareRow({ flare, rank, inset = 0 }: { flare: Flare; rank?: number; inset?: number }) {
  const lasted = flare.end != null ? duration(flare.end - flare.begin) : null;
  return (
      <Pressable
        accessibilityRole="button"
        onPress={() => router.push({ pathname: '/flare/[id]', params: { id: flare.id } })}
        accessibilityLabel={`${flare.cls} flare, ${day(flare.peak)} at ${hm(flare.peak)} UTC`}
        style={({ pressed }) => ({
          flexDirection: 'row',
          alignItems: 'center',
          gap: space.m,
          minHeight: 60,
          paddingVertical: space.s,
          paddingHorizontal: inset,
          borderBottomWidth: 1,
          borderBottomColor: colors.line,
          backgroundColor: pressed ? colors.raised : 'transparent',
        })}>
        {rank != null && <Text style={[type.small, { width: 26, fontVariant: ['tabular-nums'] }]}>{rank}</Text>}
        <ClassBadge cls={flare.cls} />
        <View style={{ flex: 1 }}>
          <Text style={type.strong}>{day(flare.peak)}</Text>
          <Text style={type.small}>
            {`${hm(flare.peak)} UTC`}
            {lasted ? `, lasted ${lasted}` : ''}
          </Text>
        </View>
        {flare.region && <Text style={type.small}>{`AR ${flare.region}`}</Text>}
        <Text style={{ color: colors.muted, fontSize: 20 }}>›</Text>
      </Pressable>
  );
}
