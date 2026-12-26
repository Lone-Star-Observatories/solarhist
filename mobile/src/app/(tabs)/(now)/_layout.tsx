import { Stack } from 'expo-router/stack';

import { colors } from '@/theme';

export default function Layout() {
  return (
    <Stack screenOptions={{ headerTintColor: colors.accent, headerTitleStyle: { color: colors.text } }}>
      <Stack.Screen name="index" options={{ title: 'The Sun now' }} />
    </Stack>
  );
}
