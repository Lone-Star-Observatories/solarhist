import { router, Stack, useLocalSearchParams } from 'expo-router';
import { ScrollView, Text, useWindowDimensions, View } from 'react-native';

import { FlareCards, ShareFlare } from '@/components/flare-cards';
import { FluxChart } from '@/components/flux-chart';
import { MacFlare } from '@/components/mac/mac-flare';
import { SunGallery } from '@/components/sun-gallery';
import { Button, Card, Loading, Problem, Term } from '@/components/ui';
import { useLoad } from '@/hooks/use-load';
import { HOUR, MIN } from '@/lib/config';
import { findFlare, type Flare, loadFlux } from '@/lib/data';
import { dayTime, hm } from '@/lib/format';
import { isMac } from '@/lib/platform';
import { flareLocation } from '@/lib/sun-images';
import { classColors, space, type } from '@/theme';

function Detail({ flare }: { flare: Flare }) {
  const { width } = useWindowDimensions();
  const inner = width - space.l * 4;
  const range = { start: flare.peak - 2 * HOUR, end: Math.min(flare.peak + 3 * HOUR, Date.now()) };
  const flux = useLoad(`detail-${flare.id}`, () => loadFlux(range.start, range.end, 360));
  const spot = useLoad(`spot-${flare.id}`, () => flareLocation(flare.peak, flare.cls));

  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ padding: space.l, gap: space.l }}>
      <Card>
        <View>
          <Text accessibilityRole="header" style={[type.hero, { color: classColors[flare.cls[0] as 'X'] }]}>
            {flare.cls}
          </Text>
          <Text selectable style={type.strong}>{`${dayTime(flare.peak)} UTC`}</Text>
          <Text style={type.small}>
            {`Began ${hm(flare.begin)}${flare.end ? `, ended ${hm(flare.end)}` : ''}. Measured by GOES-${flare.goes}`}
            {flare.region && (
              <Text>
                {'. '}
                <Term k="ar">Active region</Term>
                {` ${flare.region}`}
              </Text>
            )}
          </Text>
        </View>
        {flux.data ? (
          <FluxChart range={range} series={flux.data} mark={flare.peak} height={190} />
        ) : flux.error ? (
          <Problem what="Couldn't load the X-ray curve." error={flux.error} onRetry={flux.reload} />
        ) : (
          <Loading height={190} />
        )}
        <Button quiet title="Show on the timeline" onPress={() => router.navigate({ pathname: '/history', params: { start: String(flare.peak - 36 * HOUR), end: String(flare.peak + 36 * HOUR) } })} />
      </Card>

      <FlareCards flare={flare} width={inner} />

      <Card title="The Sun at that moment">
        <SunGallery time={Math.round(flare.peak / MIN) * MIN} spot={spot.data} width={width - space.l * 4} />
        {spot.data && <Text style={type.small}>The green mark is where the flare happened. Images: Helioviewer, ESA/NASA.</Text>}
      </Card>

      <ShareFlare flare={flare} />
    </ScrollView>
  );
}

export default function FlareScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, error, loading, reload } = useLoad(`flare-${id}`, () => findFlare(id));
  return (
    <>
      <Stack.Screen options={{ title: data ? `${data.cls} flare` : 'Flare' }} />
      {data ? (
        isMac ? <MacFlare key={data.id} flare={data} /> : <Detail key={data.id} flare={data} />
      ) : (
        <View style={{ flex: 1, justifyContent: 'center', padding: space.xl }}>
          {error ? (
            <Problem what="Couldn't load this flare." error={error} onRetry={reload} />
          ) : loading ? (
            <Loading />
          ) : (
            <Text style={type.body}>This flare isn’t in the records any more. NOAA may have revised its list.</Text>
          )}
        </View>
      )}
    </>
  );
}
