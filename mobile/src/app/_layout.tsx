import { DarkTheme, ThemeProvider } from 'expo-router';
import { Stack } from 'expo-router/stack';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { isMac } from '@/lib/platform';
import { colors } from '@/theme';

const theme = {
  ...DarkTheme,
  colors: { ...DarkTheme.colors, background: colors.background, card: colors.background, text: colors.text, border: colors.line, primary: colors.accent },
};

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: colors.background }}>
      <ThemeProvider value={theme}>
        <StatusBar style="light" />
        <Stack screenOptions={{ headerTintColor: colors.accent, headerTitleStyle: { color: colors.text }, headerBackButtonDisplayMode: 'minimal' }}>
          <Stack.Screen name="(tabs)" options={{ title: 'Back', headerShown: false }} />
          <Stack.Screen name="flare/[id]" options={{ title: 'Flare' }} />
          <Stack.Screen name="image" options={{ title: '' }} />
          <Stack.Screen name="about" options={{ title: 'About' }} />
          <Stack.Screen
            name="term/[key]"
            options={
              // Mouse clicks don't reliably reach buttons in a Mac form sheet, so the Mac screen draws its own pop-up.
              isMac
                ? { title: '', presentation: 'transparentModal', animation: 'fade', headerShown: false, contentStyle: { backgroundColor: 'transparent' } }
                : { title: '', presentation: 'formSheet', sheetGrabberVisible: true, sheetAllowedDetents: [0.55, 1], headerShown: false, contentStyle: { backgroundColor: colors.surface } }
            }
          />
        </Stack>
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}
