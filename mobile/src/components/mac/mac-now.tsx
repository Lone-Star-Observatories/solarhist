import { useState } from 'react';
import { Text, View } from 'react-native';

import { FlareRow } from '@/components/flare-row';
import { Card, Loading, Problem, Term } from '@/components/ui';
import { useLoad } from '@/hooks/use-load';
import { DAY, MIN } from '@/lib/config';
import { currentKp, type FluxSeries, loadFlux, recentFlares } from '@/lib/data';
import { ago } from '@/lib/format';
import { LIVE_SOURCES } from '@/lib/frames';
import { fluxToClass, G_NAMES, gScale, R_NAMES, rScale } from '@/lib/physics';
import { colors, kpColor, space, type } from '@/theme';
import { Hero, Observatory } from './observatory';

function latest(s: FluxSeries) {
  for (let i = s.b.length - 1; i >= 0; i--) if (s.b[i] > 0) return { flux: s.b[i], time: s.start + (i + 0.5) * s.step };
  return null;
}

export function MacNow() {
  const [opened] = useState(() => Date.now());
  const flux = useLoad(
    'mac-flux',
    async () => {
      const end = Date.now();
      return { series: await loadFlux(end - DAY, end, 480), range: { start: end - DAY, end } };
    },
    2 * MIN,
  );
  const flares = useLoad('mac-flares', recentFlares, 5 * MIN);
  const kp = useLoad('mac-kp', currentKp, 15 * MIN);

  const now = flux.data ? latest(flux.data.series) : null;
  const r = now ? rScale(now.flux) : null;
  const g = kp.data ? gScale(kp.data.kp) : null;

  // Without the curve there's still a day of pictures to look at.
  if (!flux.data && !flux.error) return <View style={{ flex: 1, justifyContent: 'center' }}><Loading /></View>;
  const range = flux.data?.range ?? { start: opened - DAY, end: opened };

  return (
    <Observatory
      range={range}
      series={flux.data?.series ?? null}
      flares={flares.data ?? []}
      sources={LIVE_SOURCES}
      hero={
        <Hero cls={now ? fluxToClass(now.flux) : null}>
          <Text style={type.small}>
            {now ? `${r ? `${R_NAMES[r]} radio blackout (${r})` : now.flux >= 1e-6 ? 'Small flare or busy background' : 'Quiet'}, ${ago(now.time)}. ` : 'No current X-ray reading. '}
            <Term k="flareclass">X-ray class</Term>
          </Text>
        </Hero>
      }
      rail={
        <>
          <Card title="At Earth">
            {kp.data ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.l }}>
                <Text style={[type.hero, { fontSize: 38, color: kpColor(kp.data.kp) }]}>{kp.data.kp.toFixed(1)}</Text>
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
          <Card title="Flares this week">
            {flares.data ? (
              flares.data.length ? (
                <View>
                  {[...flares.data].sort((a, b) => b.peak - a.peak).slice(0, 8).map((f) => <FlareRow key={f.id} flare={f} />)}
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
          <Text style={[type.small, { color: colors.muted }]}>Pictures: NOAA, NASA and ESA. All times are UTC.</Text>
        </>
      }
    />
  );
}
