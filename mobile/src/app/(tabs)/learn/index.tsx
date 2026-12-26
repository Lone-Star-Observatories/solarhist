import { Link, router } from 'expo-router';
import { useState } from 'react';
import { FlatList, Pressable, Text, TextInput, View } from 'react-native';

import { glossary } from '@/lib/glossary';
import { colors, space, type } from '@/theme';

const ENTRIES = Object.entries(glossary).sort(([, a], [, b]) => a.name.localeCompare(b.name));

export default function Learn() {
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();
  const rows = q ? ENTRIES.filter(([, e]) => `${e.name} ${e.text}`.toLowerCase().includes(q)) : ENTRIES;
  return (
    <FlatList
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      data={rows}
      keyExtractor={([k]) => k}
      contentContainerStyle={{ padding: space.l }}
      ListHeaderComponent={
        <View style={{ gap: space.l, paddingBottom: space.s }}>
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search terms"
            placeholderTextColor={colors.muted}
            autoCorrect={false}
            clearButtonMode="while-editing"
            accessibilityLabel="Search terms"
            style={{ backgroundColor: colors.surface, color: colors.text, borderRadius: 12, paddingHorizontal: space.l, minHeight: 48, fontSize: 16 }}
          />
          {!q && (
            <Link href="/about" style={[type.body, { color: colors.link, paddingVertical: space.s }]}>
              About this app and its data
            </Link>
          )}
        </View>
      }
      renderItem={({ item: [k, e] }) => (
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push({ pathname: '/term/[key]', params: { key: k } })}
            style={({ pressed }) => ({ paddingVertical: space.m, gap: 2, borderBottomWidth: 1, borderBottomColor: colors.line, opacity: pressed ? 0.6 : 1 })}>
            <Text style={type.strong}>{e.name}</Text>
            <Text numberOfLines={2} style={type.small}>
              {e.text}
            </Text>
          </Pressable>
      )}
      ListEmptyComponent={<Text style={type.body}>{`Nothing matches “${query}”.`}</Text>}
    />
  );
}
