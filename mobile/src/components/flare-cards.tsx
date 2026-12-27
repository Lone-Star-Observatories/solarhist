import { Share, Text, View } from 'react-native';
import Svg, { Circle, Line } from 'react-native-svg';

import { Globe } from '@/components/globe';
import { Button, Card, Loading, Problem, Row, Term } from '@/components/ui';
import { useLoad } from '@/hooks/use-load';
import { cmeForFlare, type Flare } from '@/lib/data';
import { dayTime, duration, hms, sci, watts } from '@/lib/format';
import { G_NAMES, gScale, impact, R_NAMES, subsolarPoint } from '@/lib/physics';
import { colors, space, type } from '@/theme';

function LightPath({ flare, width }: { flare: Flare; width: number }) {
  const i = impact(flare.peak, flare.flux, flare.integrated);
  const s = Math.round(i.lightSeconds);
  return (
    <View style={{ gap: space.s }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <View>
          <Text style={type.small}>Left the Sun</Text>
          <Text style={type.number}>{hms(i.atSunMs)}</Text>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Text style={type.small}>Reached Earth</Text>
          <Text style={type.number}>{hms(flare.peak)}</Text>
        </View>
      </View>
      <Svg width={width} height={28} accessible={false}>
        <Line x1={26} x2={width - 12} y1={14} y2={14} stroke={colors.accent} strokeWidth={2} strokeDasharray="6 5" />
        <Circle cx={14} cy={14} r={12} fill={colors.accent} />
        <Circle cx={width - 6} cy={14} r={5} fill={colors.short} />
      </Svg>
      <Text style={type.small}>
        {`${Math.floor(s / 60)} min ${s % 60} s at the speed of light, across ${i.au.toFixed(3)} `}
        <Term k="au">AU</Term>. Times are UTC.
      </Text>
    </View>
  );
}

function Consequences({ flare }: { flare: Flare }) {
  const { data, error, loading, reload } = useLoad(`cme-${flare.id}`, () => cmeForFlare(flare));
  if (error && !data) return <Problem what="Couldn't load eruption data." error={error} onRetry={reload} />;
  if (loading && !data) return <Loading height={60} />;
  if (!data?.known) return <Text style={type.body}>Eruption records for this year aren’t available yet.</Text>;
  if (!data.link) {
    return (
      <Text style={type.body}>
        No <Term k="cme">coronal mass ejection</Term> is linked to this flare.
      </Text>
    );
  }
  const { cme, launched, arrived, certain } = data.link;
  const storm = cme.storm?.kp_max != null ? cme.storm : null;
  const g = storm ? gScale(storm.kp_max!) : null;
  return (
    <View style={{ gap: space.m }}>
      <Row
        label={<Term k="cme">Eruption (CME)</Term>}
        value={cme.speed ? `${Math.round(cme.speed).toLocaleString()} km/s` : 'Speed unknown'}
        note={`Launched ${dayTime(launched)} UTC${cme.type === 'halo' ? ', aimed along the Sun–Earth line' : ''}`}
      />
      {arrived ? (
        <Row label={<Term k="shock">Reached Earth</Term>} value={`${duration(arrived - launched)} later`} note={`${dayTime(arrived)} UTC`} />
      ) : (
        cme.catalog === 'DONKI' && <Text style={type.body}>It wasn’t recorded arriving at Earth.</Text>
      )}
      {storm && (
        <Row
          label={<Term k="storm">Geomagnetic storm</Term>}
          value={g ? `${g} ${G_NAMES[g]}` : 'Minor activity'}
          note={`Highest Kp ${storm.kp_max!.toFixed(1)}${storm.dst_min != null ? `, lowest Dst ${Math.round(storm.dst_min)} nT` : ''}`}
        />
      )}
      <Text style={type.small}>
        {certain ? 'Linked by NASA’s DONKI database.' : 'Matched by timing only (SOHO/LASCO catalog), so the link is likely but not certain.'}
      </Text>
    </View>
  );
}

/** What the flare did: light travel, radio blackout, energy and any eruption. `width` is the room inside a card. */
export function FlareCards({ flare, width }: { flare: Flare; width: number }) {
  const i = impact(flare.peak, flare.flux, flare.integrated);
  const sun = subsolarPoint(flare.peak);
  const place = `${Math.abs(sun.lat).toFixed(0)}°${sun.lat >= 0 ? 'N' : 'S'}, ${Math.abs(sun.lon).toFixed(0)}°${sun.lon >= 0 ? 'E' : 'W'}`;
  return (
    <>
      <Card title="The trip to Earth">
        <LightPath flare={flare} width={width} />
      </Card>

      <Card title="Where radio went quiet">
        <View style={{ alignItems: 'center' }}>
          <Globe time={flare.peak} flux={flare.flux} size={Math.min(width, 360)} />
        </View>
        <Text style={type.body}>
          {i.r ? `${i.r} ${R_NAMES[i.r].toLowerCase()} ` : 'Below the R1 level for a '}
          <Term k="rscale">radio blackout</Term>
          {i.r && i.blackoutMHz > 0 ? `. Shortwave up to ${i.blackoutMHz.toFixed(0)} MHz was absorbed where the Sun was overhead, near ${place}.` : '.'}
        </Text>
        <Text style={type.small}>
          The view is from the Sun, so all of this side was in daylight. Estimated with NOAA’s <Term k="drap">D-RAP</Term> formula.
          X-rays are stopped 60 to 100 km up and never reach the ground.
        </Text>
      </Card>

      <Card title="Energy">
        <Row label="Peak power hitting Earth" value={watts(i.peakWatts)} note="In the 1–8 Å X-ray band" />
        {i.earthKilotons != null && (
          <Row
            label="Total absorbed by Earth"
            value={`${i.earthKilotons < 10 ? i.earthKilotons.toFixed(1) : Math.round(i.earthKilotons)} kt of TNT`}
            note={`${sci(i.earthJoules!)} joules, spread across the whole sunlit upper atmosphere`}
          />
        )}
        {i.totalJoules != null && <Row label="Given off in all directions" value={`${sci(i.totalJoules)} J`} note="X-ray band only" />}
        <Row label={<Term k="fraction">Share that hits Earth</Term>} value={sci(i.earthFraction)} note={`About 1 part in ${(1 / i.earthFraction / 1e9).toFixed(1)} billion`} />
      </Card>

      <Card title="What followed">
        <Consequences flare={flare} />
      </Card>
    </>
  );
}

export function ShareFlare({ flare }: { flare: Flare }) {
  const i = impact(flare.peak, flare.flux, flare.integrated);
  return (
    <Button
      quiet
      title="Share"
      onPress={() =>
        Share.share({
          message: `${flare.cls} solar flare, ${dayTime(flare.peak)} UTC. Its X-rays left the Sun at ${hms(i.atSunMs)} and peaked at ${watts(i.peakWatts)} hitting Earth.`,
        })
      }
    />
  );
}
