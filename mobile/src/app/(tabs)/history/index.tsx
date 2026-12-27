import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { File, Paths } from 'expo-file-system';
import { router, useLocalSearchParams } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, Switch, Text, useWindowDimensions, View } from 'react-native';

import { EarthStrips } from '@/components/earth-strips';
import { FlareRow } from '@/components/flare-row';
import { clampRange, FluxChart, type Range } from '@/components/flux-chart';
import { Filmstrip } from '@/components/mac/filmstrip';
import { Button, Card, Chips, Loading, Problem, Term } from '@/components/ui';
import { useLoad } from '@/hooks/use-load';
import { DAY, FIRST_DAY, HOUR, MIN } from '@/lib/config';
import { loadEarth, loadFlares, loadFlux } from '@/lib/data';
import { day, dayTime, duration } from '@/lib/format';
import { isMac } from '@/lib/platform';
import { classColors, colors, space, type } from '@/theme';

const PRESETS = [
  { value: 1, label: '1 day' },
  { value: 7, label: '1 week' },
  { value: 30, label: '1 month' },
  { value: 365, label: '1 year' },
  { value: 4018, label: '11 years' },
  { value: 0, label: 'All' },
] as const;

const preset = (days: number): Range => {
  const end = Date.now();
  return clampRange({ start: days ? end - days * DAY : FIRST_DAY, end });
};

function describe({ start, end }: Range) {
  return end - start < 3 * DAY ? `${dayTime(start)} to ${dayTime(end)} UTC` : `${day(start)} to ${day(end)}`;
}

async function shareCsv(range: Range) {
  if (range.end - range.start > 31 * DAY) {
    Alert.alert('Zoom in to export', 'You can export up to a month of 1-minute data at a time.');
    return;
  }
  const s = await loadFlux(range.start, range.end, Infinity);
  const num = (v: number) => (v > 0 ? v.toExponential(4) : '');
  let csv = 'time_utc,xrsb_1-8A_Wm2,xrsa_0.5-4A_Wm2\n';
  for (let i = 0; i < s.b.length; i++) csv += `${new Date(s.start + i * s.step).toISOString()},${num(s.b[i])},${num(s.a[i])}\n`;
  const iso = (t: number) => new Date(t).toISOString().slice(0, 10);
  const file = new File(Paths.cache, `goes-xray-${iso(range.start)}-to-${iso(range.end)}.csv`);
  file.create({ overwrite: true });
  file.write(csv);
  await Sharing.shareAsync(file.uri, { mimeType: 'text/csv', UTI: 'public.comma-separated-values-text' });
}

export default function History() {
  const params = useLocalSearchParams<{ start?: string; end?: string }>();
  const linked = params.start && params.end ? `${params.start}-${params.end}` : '';
  const [seen, setSeen] = useState('');
  const [range, setRange] = useState<Range>(() => preset(30));
  const [chosen, setChosen] = useState<number | null>(30);
  const [short, setShort] = useState(false);
  const [busy, setBusy] = useState(false);
  const { height } = useWindowDimensions();

  if (linked !== seen) {
    setSeen(linked);
    if (linked) {
      setRange(clampRange({ start: Number(params.start), end: Number(params.end) }));
      setChosen(null);
    }
  }

  const go = (r: Range) => {
    setRange(clampRange(r));
    setChosen(null);
  };
  const key = `${Math.round(range.start / MIN)}-${Math.round(range.end / MIN)}`;
  const span = range.end - range.start;
  // Load a little past both edges so dragging doesn't immediately run out of curve.
  const flux = useLoad(`flux-${key}`, () => loadFlux(range.start - span / 2, range.end + span / 2, 900));
  const flares = useLoad(`flares-${key}`, () => loadFlares(range.start, range.end));
  const earth = useLoad(`earth-${key}`, () => loadEarth(range.start, range.end));

  const list = flares.data?.flares.filter((f) => f.peak >= range.start && f.peak <= range.end) ?? [];
  const count = (c: string) => list.filter((f) => f.cls[0] === c).length;
  const strongest = [...list].sort((a, b) => b.flux - a.flux).slice(0, 10);

  const middle = new Date((range.start + range.end) / 2);
  const jump = (d?: Date) => {
    if (!d) return;
    // The picker works in local time; use the calendar day the person tapped, as a UTC day.
    const noon = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), 12);
    const width = Math.min(span, 30 * DAY);
    go({ start: noon - width / 2, end: noon + width / 2 });
  };
  const localNoon = new Date(middle.getUTCFullYear(), middle.getUTCMonth(), middle.getUTCDate(), 12);
  const limits = { minimumDate: new Date(1995, 0, 1), maximumDate: new Date() };

  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ padding: space.l, gap: space.l }}>
      <Chips
        label="Time span"
        options={PRESETS}
        value={chosen}
        onChange={(d) => {
          setRange(preset(d));
          setChosen(d);
        }}
      />

      <Card>
        <View style={{ gap: 2 }}>
          <Text style={type.strong}>{describe(range)}</Text>
          <Text style={type.small}>
            {flux.loading ? 'Loading…' : flux.data ? (flux.data.step <= MIN ? '1-minute data' : `Highest value in every ${duration(flux.data.step)}`) : ' '}
          </Text>
        </View>
        {flux.error && !flux.data ? (
          <Problem what="Couldn't load the X-ray record." error={flux.error} onRetry={flux.reload} />
        ) : (
          <FluxChart
            range={range}
            series={flux.data}
            flares={list.filter((f) => f.flux >= (span > 5 * 365 * DAY ? 1e-4 : 1e-5))}
            height={Math.max(260, Math.min(height * 0.42, 420))}
            showShort={short}
            onRange={go}
            onFlare={(f) => router.push({ pathname: '/flare/[id]', params: { id: f.id } })}
          />
        )}
        {isMac && <Filmstrip range={range} />}
        <Text style={type.small}>Drag to move through time, pinch to zoom, tap to read a value. Tap a marked flare for details.</Text>
        <View style={{ flexDirection: 'row', gap: space.s }}>
          <View style={{ flex: 1 }}>
            <Button quiet title="Zoom in" onPress={() => go({ start: range.start + span / 4, end: range.end - span / 4 })} />
          </View>
          <View style={{ flex: 1 }}>
            <Button quiet title="Zoom out" onPress={() => go({ start: range.start - span / 2, end: range.end + span / 2 })} />
          </View>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44, gap: space.m }}>
          <Text style={type.body}>Go to a date</Text>
          {process.env.EXPO_OS === 'ios' ? (
            <DateTimePicker value={localNoon} mode="date" display="compact" themeVariant="dark" accentColor={colors.accent} {...limits} onChange={(_, d) => jump(d)} />
          ) : (
            <Pressable
              accessibilityRole="button"
              onPress={() => DateTimePickerAndroid.open({ value: localNoon, mode: 'date', ...limits, onChange: (e, d) => e.type === 'set' && jump(d) })}
              style={{ backgroundColor: colors.raised, borderRadius: 10, paddingHorizontal: 14, minHeight: 44, justifyContent: 'center' }}>
              <Text style={type.body}>{day(middle.getTime())}</Text>
            </Pressable>
          )}
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44, gap: space.m }}>
          <Text style={[type.body, { flex: 1 }]}>
            Show <Term k="xrsa">short-wavelength X-rays</Term>
          </Text>
          <Switch accessibilityLabel="Show short-wavelength X-rays" value={short} onValueChange={setShort} trackColor={{ true: colors.accent }} />
        </View>
      </Card>

      <Card title="Strongest flares">
        {flares.data ? (
          <>
            <Text style={type.body}>
              {(flares.data.complete ? ['X', 'M', 'C'] : ['X', 'M']).map((c, i) => (
                <Text key={c}>
                  {i ? '   ' : ''}
                  <Text style={{ color: classColors[c as 'X'], fontWeight: '700' }}>{count(c).toLocaleString()}</Text>
                  {` ${c}-class`}
                </Text>
              ))}
            </Text>
            {strongest.length ? (
              <View>
                {strongest.map((f) => (
                  <FlareRow key={f.id} flare={f} />
                ))}
              </View>
            ) : (
              <Text style={type.body}>No C-class or stronger flares in this period.</Text>
            )}
          </>
        ) : flares.error ? (
          <Problem what="Couldn't load the flare list." error={flares.error} onRetry={flares.reload} />
        ) : (
          <Loading />
        )}
      </Card>

      <Card title="Effects at Earth">
        {earth.data ? (
          <EarthStrips range={range} data={earth.data} />
        ) : earth.error ? (
          <Problem what="Couldn't load solar wind and storm data." error={earth.error} onRetry={earth.reload} />
        ) : (
          <Loading />
        )}
      </Card>

      {span >= HOUR && (
        <Button
          quiet
          title={busy ? 'Preparing file…' : 'Export as CSV'}
          onPress={async () => {
            if (busy) return;
            setBusy(true);
            try {
              await shareCsv(range);
            } catch (e) {
              Alert.alert("Couldn't export", (e as Error).message);
            } finally {
              setBusy(false);
            }
          }}
        />
      )}
    </ScrollView>
  );
}
