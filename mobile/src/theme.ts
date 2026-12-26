import type { TextStyle, ViewStyle } from 'react-native';

import type { ClassLetter } from '@/lib/physics';

// One dark theme on purpose: solar images and log plots read best on near-black, like an observing room.
export const colors = {
  background: '#080B12',
  surface: '#121826',
  raised: '#1C2436',
  line: '#253048',
  text: '#EEF2F9',
  muted: '#9AA7BF',
  accent: '#FFB547',
  onAccent: '#1A1206',
  long: '#FF8A4C',
  short: '#6FB4FF',
  good: '#4FBF7F',
  link: '#8CC2FF',
};

export const classColors: Record<ClassLetter, string> = {
  A: '#7C8BA8',
  B: '#6FB4FF',
  C: '#F0D860',
  M: '#FF9A3C',
  X: '#FF5468',
};

export const kpColor = (kp: number) =>
  kp >= 8.5 ? '#E0245E' : kp >= 7.5 ? '#FF5468' : kp >= 6.5 ? '#FF7A3C' : kp >= 5.5 ? '#FFB000' : kp >= 4.5 ? '#F0D860' : colors.good;

export const space = { xs: 4, s: 8, m: 12, l: 16, xl: 24 };

export const type = {
  hero: { fontSize: 64, fontWeight: '700', color: colors.text, fontVariant: ['tabular-nums'] },
  title: { fontSize: 20, fontWeight: '700', color: colors.text },
  body: { fontSize: 16, lineHeight: 22, color: colors.text },
  strong: { fontSize: 16, fontWeight: '600', color: colors.text },
  small: { fontSize: 13, lineHeight: 18, color: colors.muted },
  number: { fontSize: 22, fontWeight: '700', color: colors.text, fontVariant: ['tabular-nums'] },
} satisfies Record<string, TextStyle>;

export const card: ViewStyle = {
  backgroundColor: colors.surface,
  borderRadius: 16,
  borderCurve: 'continuous',
  padding: space.l,
  gap: space.m,
};
