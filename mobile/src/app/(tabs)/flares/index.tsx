import { useState } from 'react';
import { FlatList, Text, View } from 'react-native';

import { FlareRow } from '@/components/flare-row';
import { FlareTile, useWall } from '@/components/mac/flare-tile';
import { Chips, Loading, Problem } from '@/components/ui';
import { useLoad } from '@/hooks/use-load';
import { DAY } from '@/lib/config';
import { loadFlares, majorFlares } from '@/lib/data';
import { isMac } from '@/lib/platform';
import { space, type } from '@/theme';

const THIS_YEAR = new Date().getUTCFullYear();
const YEARS = [
  { value: 0, label: 'All years' },
  ...Array.from({ length: THIS_YEAR - 1996 + 1 }, (_, i) => ({ value: THIS_YEAR - i, label: String(THIS_YEAR - i) })),
];
const LEVELS = [
  { value: 1e-4, label: 'X only' },
  { value: 1e-5, label: 'M and up' },
  { value: 1e-6, label: 'C and up' },
] as const;
const ORDERS = [
  { value: 'strength', label: 'Strongest first' },
  { value: 'time', label: 'Newest first' },
] as const;

export default function Flares() {
  const [year, setYear] = useState(0);
  const [level, setLevel] = useState<number>(1e-4);
  const [order, setOrder] = useState<'strength' | 'time'>('strength');
  const { data, error, reload } = useLoad(`list-${year}`, async () => ({
    year,
    flares: year
      ? (await loadFlares(Date.UTC(year, 0, 1), Math.min(Date.UTC(year + 1, 0, 1), Date.now()))).flares
      : (await loadFlares(Date.now() - 6 * DAY, Date.now()).catch(() => ({ flares: [] }))).flares
          .filter((f) => f.flux >= 1e-5)
          .concat(await majorFlares())
          .filter((f, i, all) => all.findIndex((g) => g.id === f.id) === i || i > 200),
  }));
  const ready = data?.year === year ? data.flares : null;
  // C flares over 30 years would be tens of thousands of rows, so "All years" starts at M.
  const levels = year ? LEVELS : LEVELS.slice(0, 2);
  const floor = !year && level < 1e-5 ? 1e-5 : level;
  const rows = ready
    ?.filter((f) => f.flux >= floor * 0.999)
    .sort((a, b) => (order === 'time' ? b.peak - a.peak : b.flux - a.flux || b.peak - a.peak));

  const wall = useWall();

  return (
    <FlatList
      key={isMac ? `wall-${wall.across}` : 'list'}
      numColumns={isMac ? wall.across : 1}
      columnWrapperStyle={isMac ? { gap: space.m, paddingHorizontal: space.l, paddingBottom: space.l } : undefined}
      contentInsetAdjustmentBehavior="automatic"
      data={rows ?? []}
      keyExtractor={(f) => f.id}
      renderItem={({ item, index }) =>
        isMac ? (
          <FlareTile flare={item} size={wall.size} />
        ) : (
          <FlareRow flare={item} rank={order === 'strength' ? index + 1 : undefined} inset={space.l} />
        )
      }
      contentContainerStyle={{ paddingVertical: space.l }}
      initialNumToRender={isMac ? 4 : 14}
      windowSize={isMac ? 3 : undefined}
      ListHeaderComponent={
        <View style={{ gap: space.m, paddingHorizontal: space.l, paddingBottom: space.m }}>
          <Chips label="Year" options={YEARS} value={year} onChange={setYear} />
          <Chips label="Minimum class" options={levels} value={floor} onChange={setLevel} />
          <Chips label="Order" options={ORDERS} value={order} onChange={setOrder} />
          {rows && <Text style={type.small}>{`${rows.length.toLocaleString()} flares`}</Text>}
        </View>
      }
      ListEmptyComponent={
        <View style={{ paddingHorizontal: space.l }}>
          {error && !ready ? (
            <Problem what="Couldn't load the flare list." error={error} onRetry={reload} />
          ) : rows ? (
            <Text style={type.body}>No flares this strong{year ? ` in ${year}` : ''}. Try a lower class.</Text>
          ) : (
            <Loading />
          )}
        </View>
      }
    />
  );
}
