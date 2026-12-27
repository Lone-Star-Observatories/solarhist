import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, RefreshControl, ScrollView, Text, useWindowDimensions, View } from 'react-native';

import { FlareRow } from '@/components/flare-row';
import { FluxChart } from '@/components/flux-chart';
import { MacNow } from '@/components/mac/mac-now';
import { Card, Loading, Problem, Term } from '@/components/ui';
import { useLoad } from '@/hooks/use-load';
import { DAY, MIN } from '@/lib/config';
import { currentKp, type FluxSeries, loadFlux, recentFlares, refreshIndex } from '@/lib/data';
import { ago } from '@/lib/format';
import { fluxToClass, G_NAMES, gScale, R_NAMES, rScale } from '@/lib/physics';
import { isMac } from '@/lib/platform';
import { closestImage, imageUrl, SENSORS } from '@/lib/sun-images';
import { classColors, colors, kpColor, space, type } from '@/theme';

function latest(s: FluxSeries) {
  for (let i = s.b.length - 1; i >= 0; i--) if (s.b[i] > 0) return { flux: s.b[i], time: s.start + (i + 0.5) * s.step };
  return null;
}

function summary(flux: number) {
  const r = rScale(flux);
  if (r) return `A ${R_NAMES[r].toLowerCase()} radio blackout (${r}) is affecting the sunlit side of Earth.`;
  if (flux >= 1e-6) return 'A small flare or a busy background. No noticeable effect on Earth.';
  return 'The Sun is quiet in X-rays.';
}

const NOW_SENSORS = SENSORS.filter((s) => ['aia171', 'suvi131', 'halpha'].includes(s.key));

export default function Now() {
  return isMac ? <MacNow /> : <PhoneNow />;
}

function PhoneNow() {
  const { width } = useWindowDimensions();
  const [pulled, setPulled] = useState(false);
  const flux = useLoad(
    'now-flux',
    async () => {
      const end = Date.now();
      return { series: await loadFlux(end - DAY, end, 360), end };
    },
    2 * MIN,
  );
  const flares = useLoad('now-flares', recentFlares, 5 * MIN);
  const kp = useLoad('now-kp', currentKp, 15 * MIN);
  const sun = useLoad(
    'now-sun',
    async () => {
      for (const s of NOW_SENSORS) {
        const img = await closestImage(s, Date.now() - 30 * MIN).catch(() => null);
        if (img) return img;
      }
      return null;
    },
    15 * MIN,
  );

  const now = flux.data ? latest(flux.data.series) : null;
  const cls = now ? fluxToClass(now.flux) : null;
  const g = kp.data ? gScale(kp.data.kp) : null;
  const side = Math.min(width - space.l * 4, 420);

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ padding: space.l, gap: space.l }}
      refreshControl={
        <RefreshControl
          tintColor={colors.accent}
          refreshing={pulled}
          onRefresh={async () => {
            setPulled(true);
            refreshIndex();
            await Promise.all([flux.reload(), flares.reload(), kp.reload(), sun.reload()]);
            setPulled(false);
          }}
        />
      }>
      <Card title="X-ray level">
        {now && cls ? (
          <View style={{ gap: space.xs }}>
            <Text accessibilityLabel={`Current class ${cls}`} style={[type.hero, { color: classColors[cls[0] as 'X'] }]}>
              {cls}
            </Text>
            <Text style={type.body}>{summary(now.flux)}</Text>
            <Text style={type.small}>
              <Term k="flareclass">What the letter means</Term>
              {`. Measured ${ago(now.time)} by GOES.`}
            </Text>
          </View>
        ) : flux.error ? (
          <Problem what="Couldn't load the current X-ray level." error={flux.error} onRetry={flux.reload} />
        ) : flux.loading ? (
          <Loading height={140} />
        ) : (
          <Text style={type.body}>NOAA has no readings from the last 24 hours.</Text>
        )}
        {flux.data && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Last 24 hours. Opens the history chart"
            onPress={() => router.navigate({ pathname: '/history', params: { start: String(flux.data!.end - DAY), end: String(flux.data!.end) } })}>
            <View pointerEvents="none">
              <FluxChart range={{ start: flux.data.end - DAY, end: flux.data.end }} series={flux.data.series} flares={flares.data ?? []} height={190} />
            </View>
          </Pressable>
        )}
      </Card>

      <Card title="Flares this week">
        {flares.data ? (
          flares.data.length ? (
            <View>
              {[...flares.data]
                .sort((a, b) => b.peak - a.peak)
                .slice(0, 6)
                .map((f) => (
                  <FlareRow key={f.id} flare={f} />
                ))}
            </View>
          ) : (
            <Text style={type.body}>No C-class or stronger flares in the last 7 days.</Text>
          )
        ) : flares.error ? (
          <Problem what="Couldn't load recent flares." error={flares.error} onRetry={flares.reload} />
        ) : (
          <Loading />
        )}
      </Card>

      <Card title="Geomagnetic activity">
        {kp.data ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.l }}>
            <Text style={[type.hero, { fontSize: 44, color: kpColor(kp.data.kp) }]}>{kp.data.kp.toFixed(1)}</Text>
            <View style={{ flex: 1 }}>
              <Text style={type.strong}>{g ? `${G_NAMES[g]} storm (${g})` : 'No storm'}</Text>
              <Text style={type.small}>
                <Term k="kp">Kp index</Term>, 0 to 9. Storms start at 5.
              </Text>
            </View>
          </View>
        ) : kp.error ? (
          <Problem what="Couldn't load the Kp index." error={kp.error} onRetry={kp.reload} />
        ) : (
          <Loading height={60} />
        )}
      </Card>

      <Card title="Latest view of the Sun">
        {sun.data ? (
          <Pressable
            accessibilityRole="imagebutton"
            accessibilityLabel={`${sun.data.sensor.name}, ${sun.data.sensor.note}`}
            onPress={() => router.push({ pathname: '/image', params: { sensor: sun.data!.sensor.key, time: String(sun.data!.time) } })}
            style={{ alignItems: 'center', gap: space.s }}>
            <Image source={imageUrl(sun.data)} style={{ width: side, height: side, borderRadius: 14, backgroundColor: '#000' }} transition={200} cachePolicy="disk" />
            <Text style={type.small}>{`${sun.data.sensor.name}, ${ago(sun.data.time)}. Image: Helioviewer, ESA/NASA`}</Text>
          </Pressable>
        ) : sun.loading ? (
          <Loading height={side} />
        ) : (
          <Text style={type.body}>No recent image is available from Helioviewer.</Text>
        )}
      </Card>
    </ScrollView>
  );
}
