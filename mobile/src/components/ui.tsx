import { router } from 'expo-router';
import type { PropsWithChildren, ReactNode } from 'react';
import { ActivityIndicator, Pressable, ScrollView, type StyleProp, Text, type TextStyle, View } from 'react-native';

import { classColors, card, colors, space, type } from '@/theme';
import { classLetter } from '@/lib/physics';

export function Card({ title, action, children }: PropsWithChildren<{ title?: ReactNode; action?: ReactNode }>) {
  return (
    <View style={card}>
      {title != null && (
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.s }}>
          <Text accessibilityRole="header" style={[type.title, { flexShrink: 1 }]}>
            {title}
          </Text>
          {action}
        </View>
      )}
      {children}
    </View>
  );
}

/** A word that opens its glossary entry. */
export function Term({ k, children, style }: PropsWithChildren<{ k: string; style?: StyleProp<TextStyle> }>) {
  return (
    <Text
      accessibilityRole="link"
      accessibilityHint="Explains this term"
      onPress={() => router.push({ pathname: '/term/[key]', params: { key: k } })}
      style={[{ textDecorationLine: 'underline', textDecorationStyle: 'dotted' }, style]}>
      {children}
    </Text>
  );
}

export function ClassBadge({ cls, size = 15 }: { cls: string; size?: number }) {
  const c = classColors[classLetter(cls)] ?? colors.muted;
  return (
    <View style={{ backgroundColor: c, borderRadius: 7, borderCurve: 'continuous', paddingHorizontal: 8, paddingVertical: 3, minWidth: size * 3.4, alignItems: 'center' }}>
      <Text style={{ color: '#10131A', fontWeight: '700', fontSize: size, fontVariant: ['tabular-nums'] }}>{cls}</Text>
    </View>
  );
}

export function Chips<T extends string | number>({
  options,
  value,
  onChange,
  label,
}: {
  options: readonly { value: T; label: string }[];
  value: T | null;
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} accessibilityLabel={label} contentContainerStyle={{ gap: space.s }}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={String(o.value)}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(o.value)}
            style={({ pressed }) => ({
              backgroundColor: on ? colors.accent : colors.raised,
              borderRadius: 20,
              paddingHorizontal: 16,
              minHeight: 40,
              justifyContent: 'center',
              opacity: pressed ? 0.7 : 1,
            })}>
            <Text style={{ color: on ? colors.onAccent : colors.text, fontWeight: '600', fontSize: 15 }}>{o.label}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

export function Button({ title, onPress, quiet }: { title: string; onPress: () => void; quiet?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({
        backgroundColor: quiet ? colors.raised : colors.accent,
        borderRadius: 14,
        borderCurve: 'continuous',
        minHeight: 48,
        paddingHorizontal: space.l,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: pressed ? 0.7 : 1,
      })}>
      <Text style={{ color: quiet ? colors.text : colors.onAccent, fontWeight: '700', fontSize: 16 }}>{title}</Text>
    </Pressable>
  );
}

export function Loading({ label = 'Loading…', height = 120 }: { label?: string; height?: number }) {
  return (
    <View style={{ minHeight: height, alignItems: 'center', justifyContent: 'center', gap: space.s }}>
      <ActivityIndicator color={colors.accent} />
      <Text style={type.small}>{label}</Text>
    </View>
  );
}

export function Problem({ what, error, onRetry }: { what: string; error: Error; onRetry: () => void }) {
  const offline = /network|abort|timed? ?out|connect/i.test(`${error.name} ${error.message}`);
  return (
    <View style={{ gap: space.m, paddingVertical: space.s }}>
      <Text selectable style={type.body}>
        {what} {offline ? 'Check your internet connection.' : `${error.message}.`}
      </Text>
      <Button quiet title="Try again" onPress={onRetry} />
    </View>
  );
}

export function Row({ label, value, note }: { label: ReactNode; value: ReactNode; note?: ReactNode }) {
  return (
    <View style={{ borderTopWidth: 1, borderTopColor: colors.line, paddingTop: space.m, gap: 2 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: space.m, flexWrap: 'wrap' }}>
        <Text style={[type.body, { color: colors.muted, flexShrink: 1 }]}>{label}</Text>
        <Text selectable style={type.number}>
          {value}
        </Text>
      </View>
      {note != null && <Text style={type.small}>{note}</Text>}
    </View>
  );
}
