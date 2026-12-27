import { Image } from 'expo-image';
import { type ReactNode, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';

import type { Range } from '@/components/flux-chart';
import type { SunSpot } from '@/components/sun-gallery';
import { Loading, Problem, Term } from '@/components/ui';
import { useLoad } from '@/hooks/use-load';
import { usePlayback } from '@/hooks/use-playback';
import { MIN } from '@/lib/config';
import type { Flare, FluxSeries } from '@/lib/data';
import { dayTime } from '@/lib/format';
import { nearest, type Source, thin } from '@/lib/frames';
import { fluxToClass } from '@/lib/physics';
import { MAC_BAR } from '@/lib/platform';
import { card, classColors, colors, space, type } from '@/theme';
import { Scrubber } from './scrubber';
import { Stage } from './stage';

export const railWidth = (window: number) => Math.round(Math.min(Math.max(window * 0.3, 290), 420));

const MOVIE = 72;
const CURVE = 130;

function Thumb({ source, time, size, on, hideEmpty, onPress }: { source: Source; time: number | null; size: number; on: boolean; hideEmpty: boolean; onPress: () => void }) {
  const { data, loading } = useLoad(`thumb-${source.key}-${time}`, () => source.thumb(time), 5 * MIN);
  if (hideEmpty && !data && !loading) return null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      accessibilityLabel={`${source.name}. ${source.note}`}
      onPress={onPress}
      style={({ pressed }) => ({ width: size, gap: 3, opacity: pressed ? 0.7 : 1 })}>
      <View style={{ width: size, height: size, borderRadius: 10, overflow: 'hidden', backgroundColor: '#000', borderWidth: 2, borderColor: on ? colors.accent : colors.line }}>
        {data && <Image source={data.url} style={{ flex: 1, transform: [{ scale: source.crop }] }} contentFit="cover" cachePolicy="disk" transition={150} />}
      </View>
      <Text numberOfLines={1} style={[type.small, { color: on ? colors.accent : colors.text, fontWeight: '600' }]}>
        {source.name}
      </Text>
    </Pressable>
  );
}

function fluxAt(s: FluxSeries | null, t: number) {
  const v = s ? s.b[Math.floor((t - s.start) / s.step)] : NaN;
  return v > 0 ? fluxToClass(v) : null;
}

/** One large picture, every other view of the same moment beside it, and the X-ray curve as the timeline. */
export function Observatory({
  range, series, flares, sources, initial = null, spot, hideEmpty = false, hero, rail,
}: {
  range: Range;
  series: FluxSeries | null;
  flares: Flare[];
  sources: Source[];
  /** Where to start; null follows the newest picture. */
  initial?: number | null;
  spot?: SunSpot | null;
  hideEmpty?: boolean;
  hero: ReactNode;
  rail: ReactNode;
}) {
  const { width, height } = useWindowDimensions();
  const [key, setKey] = useState(sources[0]?.key);
  const [time, setTime] = useState<number | null>(initial);
  const [settled, setSettled] = useState<number | null>(initial);
  const source = sources.find((s) => s.key === key) ?? sources[0];
  const { data: got, error, loading, reload } = useLoad(`frames-${source.key}`, async () => ({ key: source.key, frames: await source.load() }), 5 * MIN);
  const frames = useMemo(() => (got && got.key === source.key ? got.frames : []), [got, source.key]);
  const movie = useMemo(() => thin(frames, MOVIE), [frames]);
  const { playing, progress, failed, toggle, pause, onPainted } = usePlayback(movie, time, setTime);

  // The side pictures follow once the playhead has come to rest.
  useEffect(() => {
    if (playing) return;
    const wait = setTimeout(() => setSettled(time), 500);
    return () => clearTimeout(wait);
  }, [time, playing]);

  const frame = frames[nearest(frames, time)] ?? null;
  const railW = railWidth(width);
  const stageW = width - railW - space.l * 3;
  const room = height - MAC_BAR - space.l * 2;
  const stageH = Math.max(300, room - CURVE - 40 - space.m * 2);
  const inner = railW - space.m * 2;
  const across = inner > 340 ? 4 : 3;
  const thumb = Math.floor((inner - space.s * (across - 1)) / across);
  // Reprocessed archive readings run higher than the class a flare was given, so only quote live ones.
  const cls = frame && initial == null ? fluxAt(series, frame.time) : null;

  const scrub = (t: number) => {
    pause();
    setTime(t);
  };

  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ padding: space.l, flexDirection: 'row', gap: space.l }}>
      <View style={{ width: stageW, gap: space.m }}>
        <Stage frame={frame} source={source} spot={spot} width={stageW} height={stageH} onPainted={onPainted}>
          {!frame && (
            <View style={{ position: 'absolute', top: 0, bottom: 0, left: 60, right: 60, justifyContent: 'center' }}>
              {error ? (
                <Problem what={`Couldn't load ${source.name}.`} error={error} onRetry={reload} />
              ) : loading ? (
                <Loading label={`Loading ${source.name}…`} />
              ) : (
                <Text style={[type.body, { textAlign: 'center' }]}>{source.name} has no pictures from this time.</Text>
              )}
            </View>
          )}
          <View style={{ position: 'absolute', left: space.s, top: space.s, maxWidth: stageW * 0.4, paddingHorizontal: space.m, paddingVertical: space.s, borderRadius: 12, borderCurve: 'continuous', backgroundColor: 'rgba(8,11,18,0.62)' }}>
            {hero}
          </View>
        </Stage>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.m, height: 40 }}>
          <Pressable
            accessibilityRole="button"
            disabled={movie.length < 2}
            onPress={toggle}
            style={({ pressed }) => ({ backgroundColor: colors.accent, borderRadius: 18, height: 36, minWidth: 92, alignItems: 'center', justifyContent: 'center', opacity: movie.length < 2 ? 0.4 : pressed ? 0.7 : 1 })}>
            <Text style={{ color: colors.onAccent, fontWeight: '700', fontSize: 15 }}>{playing ? 'Pause' : 'Play'}</Text>
          </Pressable>
          <View style={{ flex: 1 }}>
            <Text numberOfLines={1} style={type.strong}>{source.name}</Text>
            <Text numberOfLines={1} style={type.small}>
              {failed ? 'These pictures didn’t download. Try again.' : playing && progress < 1 ? `Loading pictures, ${Math.round(progress * 100)}%` : `${source.note}. `}
              {!failed && !(playing && progress < 1) && <Term k={source.term}>About</Term>}
            </Text>
          </View>
          {time !== initial && (
            <Pressable accessibilityRole="button" onPress={() => { pause(); setTime(initial); }} hitSlop={8}>
              <Text style={[type.small, { color: colors.link, fontWeight: '600' }]}>{initial == null ? 'Back to latest' : 'Back to the peak'}</Text>
            </Pressable>
          )}
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={[type.strong, { fontVariant: ['tabular-nums'] }]}>{frame ? `${dayTime(frame.time)} UTC` : ' '}</Text>
            <Text style={[type.small, { fontVariant: ['tabular-nums'] }]}>{cls ? `X-rays ${cls} · ${source.credit}` : source.credit}</Text>
          </View>
        </View>
        <Scrubber range={range} series={series} flares={flares} time={frame?.time ?? time} height={CURVE} onScrub={scrub} />
      </View>

      <ScrollView style={{ width: railW, height: Math.max(room, stageH + CURVE + 60) }} contentContainerStyle={{ gap: space.l }} showsVerticalScrollIndicator={false}>
        <View style={[card, { padding: space.m }]}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.s }}>
            {sources.map((s) => (
              <Thumb key={s.key} source={s} time={settled} size={thumb} on={s.key === source.key} hideEmpty={hideEmpty} onPress={() => setKey(s.key)} />
            ))}
          </View>
        </View>
        {rail}
      </ScrollView>
    </ScrollView>
  );
}

export function Hero({ cls, children }: { cls: string | null; children?: ReactNode }) {
  return (
    <>
      <Text accessibilityLabel={cls ? `X-ray class ${cls}` : 'X-ray class unknown'} style={[type.hero, { fontSize: 46, color: cls ? (classColors[cls[0] as 'X'] ?? colors.muted) : colors.muted }]}>
        {cls ?? '–'}
      </Text>
      {children}
    </>
  );
}
