import { router, useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { ScrollView, Text, View } from 'react-native';

import { Button } from '@/components/ui';
import { useLoad } from '@/hooks/use-load';
import { glossary, wikiIntro } from '@/lib/glossary';
import { isMac } from '@/lib/platform';
import { colors, space, type } from '@/theme';

export default function TermScreen() {
  const { key } = useLocalSearchParams<{ key: string }>();
  const entry = glossary[key];
  const wiki = useLoad(`wiki-${key}`, async () => (entry?.wiki ? wikiIntro(entry.wiki) : null));
  if (!entry) return <Text style={[type.body, { padding: space.xl }]}>That term isn’t in the glossary.</Text>;
  return (
    <ScrollView contentContainerStyle={{ padding: space.xl, gap: space.l }}>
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
}
