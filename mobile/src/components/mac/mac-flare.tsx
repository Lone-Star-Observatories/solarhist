import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Text, useWindowDimensions, View } from 'react-native';

import { FlareCards, ShareFlare } from '@/components/flare-cards';
import { Button, Term } from '@/components/ui';
import { useLoad } from '@/hooks/use-load';
import { HOUR } from '@/lib/config';
import { type Flare, loadFlux } from '@/lib/data';
import { dayTime, hm } from '@/lib/format';
import { archiveSources } from '@/lib/frames';
import { flareLocation } from '@/lib/sun-images';
import { space, type } from '@/theme';
import { Hero, Observatory, railWidth } from './observatory';

/** A past flare in the observatory: the pictures and the curve from two hours before to three hours after. */
export function MacFlare({ flare }: { flare: Flare }) {
  const { width } = useWindowDimensions();
  const [range] = useState(() => ({ start: flare.peak - 2 * HOUR, end: Math.min(flare.peak + 3 * HOUR, Date.now()) }));
  const flux = useLoad(`mac-detail-${flare.id}`, () => loadFlux(range.start, range.end, 360));
  const spot = useLoad(`mac-spot-${flare.id}`, () => flareLocation(flare.peak, flare.cls));
  const sources = useMemo(() => archiveSources(flare.peak, range.start, range.end), [flare.peak, range]);
  const marks = useMemo(() => [flare], [flare]);

  return (
    <Observatory
      range={range}
      series={flux.data}
      flares={marks}
      sources={sources}
      initial={flare.peak}
      spot={spot.data}
      hideEmpty
      hero={
        <Hero cls={flare.cls}>
          <Text selectable style={type.strong}>{`${dayTime(flare.peak)} UTC`}</Text>
          <Text style={type.small}>
            {`Began ${hm(flare.begin)}${flare.end ? `, ended ${hm(flare.end)}` : ''}. GOES-${flare.goes}`}
            {flare.region && (
              <Text>
                {'. '}
                <Term k="ar">Region</Term>
                {` ${flare.region}`}
              </Text>
            )}
          </Text>
          {spot.data && <Text style={type.small}>The green mark is the flare.</Text>}
        </Hero>
      }
      rail={
        <>
          <FlareCards flare={flare} width={railWidth(width) - space.l * 2} />
          <View style={{ gap: space.s }}>
            <Button quiet title="Show on the timeline" onPress={() => router.navigate({ pathname: '/history', params: { start: String(flare.peak - 36 * HOUR), end: String(flare.peak + 36 * HOUR) } })} />
            <ShareFlare flare={flare} />
          </View>
        </>
      }
    />
  );
}
