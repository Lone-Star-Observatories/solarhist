// Picture sequences for the Mac observatory: NOAA's last 24 hours, or Helioviewer's archive around a moment.
import { DAY, HOUR, MIN, SWPC } from './config';
import { fetchJson } from './data';
import { closestImage, imageUrl, type Sensor, SENSORS, type SunImage } from './sun-images';

export type Frame = { time: number; url: string; image?: SunImage };

export type Source = {
  key: string;
  name: string;
  note: string;
  term: string;
  credit: string;
  /** Enlarges the picture to hide the caption printed along its edge. */
  crop: number;
  /** Every picture in the window, oldest first. */
  load: () => Promise<Frame[]>;
  /** The picture to show as a thumbnail; null if there is none. */
  thumb: (t: number | null) => Promise<Frame | null>;
};

/** Index of the frame closest to `t`; the newest one when `t` is null. */
export function nearest(frames: Frame[], t: number | null): number {
  if (t == null) return frames.length - 1;
  let best = 0;
  for (let i = 1; i < frames.length; i++) if (Math.abs(frames[i].time - t) < Math.abs(frames[best].time - t)) best = i;
  return best;
}

/** At most `max` frames, evenly spread, always keeping the newest. */
export function thin(frames: Frame[], max: number): Frame[] {
  const step = Math.ceil(frames.length / max);
  return step <= 1 ? frames : frames.filter((_, i) => (frames.length - 1 - i) % step === 0);
}

/** NOAA puts the observation time in the file name, in one of three styles. */
export function timeInName(url: string): number {
  const m = /_s(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)Z/.exec(url) ?? /(\d{4})-?(\d\d)-?(\d\d)_(\d\d)(\d\d)(\d\d)?/.exec(url);
  return m ? Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] ?? 0)) : NaN;
}

const feeds = new Map<string, { at: number; frames: Promise<Frame[]> }>();
function liveFrames(feed: string): Promise<Frame[]> {
  const hit = feeds.get(feed);
  if (hit && Date.now() - hit.at < 4 * MIN) return hit.frames;
  const frames = fetchJson<{ url: string }[]>(`${SWPC}/products/animations/${feed}.json`).then((rows) => {
    const since = Date.now() - DAY;
    return rows
      .map((r) => ({ time: timeInName(r.url), url: SWPC + r.url }))
      .filter((f) => f.time >= since)
      .sort((a, b) => a.time - b.time);
  });
  feeds.set(feed, { at: Date.now(), frames });
  frames.catch(() => feeds.delete(feed));
  return frames;
}

const live = (feed: string, name: string, note: string, term: string, credit: string, crop = 1): Source => ({
  key: feed, name, note, term, credit, crop,
  load: () => liveFrames(feed),
  thumb: async (t) => {
    const frames = await liveFrames(feed);
    return frames[nearest(frames, t)] ?? null;
  },
});
const suvi = (nm: string, note: string) => live(`suvi-primary-${nm}`, `SUVI ${Number(nm)} Å`, note, 'suvi', 'NOAA GOES SUVI', 1.13);

export const LIVE_SOURCES: Source[] = [
  suvi('171', 'Loops in the quiet corona'),
  suvi('304', 'Filaments and prominences'),
  suvi('195', 'Corona and coronal holes'),
  suvi('131', 'Flaring plasma, 10 million °C'),
  suvi('284', 'Active regions'),
  suvi('094', 'The hottest flare plasma'),
  live('sdo-hmii', 'Sunspots', 'Visible light', 'sdo', 'NASA SDO/HMI'),
  live('lasco-c2', 'LASCO C2', 'Inner corona. The circle is the Sun', 'coronagraph', 'ESA/NASA SOHO'),
  live('lasco-c3', 'LASCO C3', 'Outer corona. The circle is the Sun', 'coronagraph', 'ESA/NASA SOHO'),
  live('ovation_north_24h', 'Aurora north', 'NOAA forecast, not a photo', 'auroraoval', 'NOAA SWPC'),
  live('ovation_south_24h', 'Aurora south', 'NOAA forecast, not a photo', 'auroraoval', 'NOAA SWPC'),
];

const toFrame = (image: SunImage): Frame => ({ time: image.time, url: imageUrl(image, 1024), image });

async function archiveFrames(sensor: Sensor, start: number, end: number): Promise<Frame[]> {
  const times: number[] = [];
  for (let t = start; t <= end; t += 10 * MIN) times.push(t);
  const found: (SunImage | null)[] = [];
  let next = 0;
  let failed = 0;
  let reason: unknown;
  await Promise.all(
    Array.from({ length: 6 }, async () => {
      while (next < times.length) {
        const i = next++;
        try {
          found[i] = await closestImage(sensor, times[i]);
        } catch (e) {
          failed++;
          reason = e;
        }
      }
    }),
  );
  if (failed === times.length) throw reason;
  const byTime = new Map(found.filter((x) => x != null).map((x) => [x.time, toFrame(x)]));
  return [...byTime.values()].filter((f) => f.time >= start - HOUR && f.time <= end + HOUR).sort((a, b) => a.time - b.time);
}

/** Every instrument that was watching at `peak`, with pictures from `start` to `end`. */
export function archiveSources(peak: number, start: number, end: number): Source[] {
  return SENSORS.filter((s) => peak >= s.from && peak <= s.to).map((s) => ({
    key: s.key, name: s.name, note: s.note, term: s.term, credit: 'Helioviewer, ESA/NASA', crop: 1,
    load: () => archiveFrames(s, start, end),
    thumb: async () => {
      const image = await closestImage(s, peak);
      return image && { ...toFrame(image), url: imageUrl(image) };
    },
  }));
}

/** The best single picture of the Sun for a moment in the archive. */
export async function pictureAt(t: number, best: 'aia131' | 'aia171'): Promise<SunImage | null> {
  for (const key of [best, 'aia193', 'eit195', 'eit304']) {
    const s = SENSORS.find((x) => x.key === key)!;
    if (t < s.from || t > s.to) continue;
    const image = await closestImage(s, t);
    if (image) return image;
  }
  return null;
}
