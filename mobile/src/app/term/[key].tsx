import { router, useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { Button } from '@/components/ui';
import { useLoad } from '@/hooks/use-load';
import { glossary, wikiIntro } from '@/lib/glossary';
import { isMac } from '@/lib/platform';
import { colors, space, type } from '@/theme';

export default function TermScreen() {
  const { key } = useLocalSearchParams<{ key: string }>();
  const { height } = useWindowDimensions();
  const entry = glossary[key];
  const wiki = useLoad(`wiki-${key}`, async () => (entry?.wiki ? wikiIntro(entry.wiki) : null));
  if (!entry) return <Text style={[type.body, { padding: space.xl }]}>That term isn’t in the glossary.</Text>;
  const page = (
    <ScrollView style={isMac && { flexGrow: 0 }} contentContainerStyle={{ padding: space.xl, gap: space.l }}>
      <Text accessibilityRole="header" style={[type.title, { fontSize: 24 }]}>
        {entry.name}
      </Text>
      <Text selectable style={[type.body, { fontSize: 17, lineHeight: 25 }]}>
        {entry.text}
      </Text>
      {wiki.data && (
        <View style={{ gap: space.s, borderTopWidth: 1, borderTopColor: colors.line, paddingTop: space.l }}>
          <Text style={type.small}>From Wikipedia</Text>
          <Text selectable style={[type.body, { color: colors.muted }]}>
            {wiki.data.text}
          </Text>
        </View>
      )}
      <View style={{ gap: space.s }}>
        {wiki.data && <Button quiet title="Read on Wikipedia" onPress={() => WebBrowser.openBrowserAsync(wiki.data!.url)} />}
        {entry.source && <Button quiet title={entry.source.name} onPress={() => WebBrowser.openBrowserAsync(entry.source!.url)} />}
      </View>
      {isMac && <Button title="Done" onPress={() => router.back()} />}
    </ScrollView>
  );
  if (!isMac) return page;
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: space.xl }}>
      <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={() => router.back()} style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.6)' }]} />
      <View style={{ width: '100%', maxWidth: 620, maxHeight: height * 0.85, borderRadius: 18, borderCurve: 'continuous', overflow: 'hidden', backgroundColor: colors.surface }}>{page}</View>
    </View>
  );
}
