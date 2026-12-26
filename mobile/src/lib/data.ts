// Everything the app reads: the static archive (cached on the device), plus NOAA SWPC's live feeds.
import { ARCHIVE_URL, DAY, FIRST_DAY, HOUR, MIN, SWPC } from './config';
import { cachedBytes, cachedJson } from './cache';
import { decodeFlux, splitCodes } from './codec';
import { classToFlux } from './physics';

export async function fetchJson<T>(url: string, timeoutMs = 20_000): Promise<T> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const r = await fetch(url, { signal: ctl.signal });
    if (!r.ok) throw new Error(`${new URL(url).host} answered ${r.status}`);
    return (await r.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

// ---- archive index

export type ArchiveIndex = {
  generated: number; // epoch minutes
  fluxThrough: number;
  months: string[];
  fluxYears: number[];
  flareYears: number[];
  earthYears: number[];
  cmeYears: number[];
};

let indexPromise: Promise<ArchiveIndex> | null = null;
export function archiveIndex(): Promise<ArchiveIndex> {
  indexPromise ??= cachedJson<ArchiveIndex>(`${ARCHIVE_URL}/index.json`, 'index.json', HOUR).catch((e) => {
    indexPromise = null;
    throw e;
  });
  return indexPromise;
}
export const refreshIndex = () => {
  indexPromise = null;
};

// A file can only still change if the archive was generated before its period (plus settling time) was over.
async function maxAge(periodEnd: number): Promise<number> {
  const { generated } = await archiveIndex();
  return generated * MIN > periodEnd + 60 * DAY ? Infinity : 6 * HOUR;
}

const yearOf = (ms: number) => new Date(ms).getUTCFullYear();
const yearsBetween = (a: number, b: number) =>
  Array.from({ length: yearOf(b - 1) - yearOf(a) + 1 }, (_, i) => yearOf(a) + i);

// ---- X-ray flux

/** Regularly spaced flux. NaN = no data. `bMin` is the lowest value in each bucket. */
export type FluxSeries = {
  start: number;
  step: number;
  b: Float64Array;
  bMin: Float64Array;
  a: Float64Array;
  live: boolean;
};

type Block = { start: number; step: number; b: Uint16Array; bMin: Uint16Array; a: Uint16Array };

async function allBlock(): Promise<Block[]> {
  const bytes = await cachedBytes(`${ARCHIVE_URL}/flux/all.bin`, 'flux-all.bin', 12 * HOUR);
  const [b, bMin, a] = splitCodes(bytes, 3);
  return [{ start: FIRST_DAY, step: 12 * HOUR, b, bMin, a }];
}

async function yearBlock(y: number): Promise<Block[]> {
  const end = Date.UTC(y + 1, 0, 1);
  const bytes = await cachedBytes(`${ARCHIVE_URL}/flux/${y}.bin`, `flux-${y}.bin`, await maxAge(end));
  const [b, bMin, a] = splitCodes(bytes, 3);
  return [{ start: Date.UTC(y, 0, 1), step: 30 * MIN, b, bMin, a }];
}

async function monthBlock(key: string): Promise<Block[]> {
  const [y, m] = key.split('-').map(Number);
  const end = Date.UTC(y, m, 1);
  const bytes = await cachedBytes(`${ARCHIVE_URL}/flux/${key}.bin`, `flux-${key}.bin`, await maxAge(end));
  const [b, a] = splitCodes(bytes, 2);
  return [{ start: Date.UTC(y, m - 1, 1), step: MIN, b, bMin: b, a }];
}

type LiveRow = { time_tag: string; flux: number; energy: string };
const liveCache = new Map<string, { at: number; rows: Promise<LiveRow[]> }>();

/** SWPC's real-time feed, using the smallest file that reaches back far enough. */
function liveFlux(sinceMs: number): Promise<LiveRow[]> {
  const age = Date.now() - sinceMs;
  const file = age < 5.5 * HOUR ? '6-hour' : age < 0.98 * DAY ? '1-day' : age < 2.98 * DAY ? '3-day' : '7-day';
  const hit = liveCache.get(file);
  if (hit && Date.now() - hit.at < 60_000) return hit.rows;
  const rows = fetchJson<LiveRow[]>(`${SWPC}/json/goes/primary/xrays-${file}.json`, 45_000);
  liveCache.set(file, { at: Date.now(), rows });
  rows.catch(() => liveCache.delete(file));
  return rows;
}

export async function loadFlux(start: number, end: number, points = 500): Promise<FluxSeries> {
  const span = end - start;
  const now = Date.now();
  let blocks: Block[] = [];
  let through = 0;
  let archiveError: unknown = null;
  try {
    const index = await archiveIndex();
    through = index.fluxThrough * MIN;
    const jobs: Promise<Block[]>[] = [];
    if (span > 4 * 365 * DAY) jobs.push(allBlock());
    else if (span > 40 * DAY) {
      for (const y of yearsBetween(start, end)) if (index.fluxYears.includes(y)) jobs.push(yearBlock(y));
    } else {
      const have = new Set(index.months);
      for (let t = Date.UTC(yearOf(start), new Date(start).getUTCMonth(), 1); t < end; ) {
        const d = new Date(t);
        const key = d.toISOString().slice(0, 7);
        if (have.has(key)) jobs.push(monthBlock(key));
        t = Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1);
      }
    }
    blocks = (await Promise.all(jobs)).flat();
  } catch (e) {
    archiveError = e;
  }

  const native = blocks[0]?.step ?? MIN;
  const step = Math.max(native, Math.ceil(span / points / native) * native, MIN);
  const t0 = Math.floor(start / step) * step;
  const n = Math.max(1, Math.ceil((end - t0) / step));
  const b = new Float64Array(n).fill(NaN);
  const bMin = new Float64Array(n).fill(NaN);
  const a = new Float64Array(n).fill(NaN);
  const add = (t: number, hi: number, lo: number, short: number) => {
    const i = Math.floor((t - t0) / step);
    if (i < 0 || i >= n) return;
    if (hi > 0 && !(b[i] >= hi)) b[i] = hi;
    if (lo > 0 && !(bMin[i] <= lo)) bMin[i] = lo;
    if (short > 0 && !(a[i] >= short)) a[i] = short;
  };

  for (const k of blocks) {
    const from = Math.max(0, Math.floor((t0 - k.start) / k.step));
    const to = Math.min(k.b.length, Math.ceil((end - k.start) / k.step));
    for (let i = from; i < to; i++) {
      if (k.b[i] || k.a[i]) add(k.start + i * k.step, decodeFlux(k.b[i]), decodeFlux(k.bMin[i]), decodeFlux(k.a[i]));
    }
  }

  // Live tail: only worth downloading when the view is close enough to now to show it.
  let live = false;
  if (end > through && end > now - 7 * DAY && span <= 400 * DAY) {
    try {
      const since = Math.max(start, through, now - 7 * DAY);
      for (const r of await liveFlux(since)) {
        const t = Date.parse(r.time_tag);
        // 1e-9 is the feed's floor for "below the detector limit", not a measurement.
        if (t < since || !(r.flux > 1.01e-9)) continue;
        if (r.energy === '0.1-0.8nm') add(t, r.flux, r.flux, NaN);
        else add(t, NaN, NaN, r.flux);
        live = true;
      }
    } catch (e) {
      // Say so if the live feed was the only source; otherwise show what the archive has.
      if (b.every(Number.isNaN)) throw e;
    }
  }
  if (archiveError && !live) throw archiveError;
  return { start: t0, step, b, bMin, a, live };
}

// ---- flares

export type Flare = {
  id: string;
  begin: number;
  peak: number;
  end: number | null;
  cls: string;
  flux: number;
  integrated: number | null;
  region: string | null;
  goes: number;
};
type FlareRow = [number, number, number | null, string, number | null, string | null, number];

const flareId = (peakMs: number, cls: string) => `${Math.round(peakMs / MIN)}-${cls}`;
// SWPC drops the leading 1 from region numbers: after 10000 was reached in June 2002, "0486" means 10486.
const fullRegion = (r: string | null, t: number) =>
  r && t > Date.UTC(2002, 5, 14) && Number(r) < 5000 ? String(10000 + Number(r)) : r;

const toFlare = ([b, p, e, cls, integrated, region, goes]: FlareRow): Flare => ({
  id: flareId(p * MIN, cls),
  begin: b * MIN,
  peak: p * MIN,
  end: e == null ? null : e * MIN,
  cls,
  flux: classToFlux(cls),
  integrated,
  region: fullRegion(region, p * MIN),
  goes,
});

const parsed = new Map<string, { rows: FlareRow[]; flares: Flare[] }>();
function parseFlares(key: string, rows: FlareRow[]): Flare[] {
  const hit = parsed.get(key);
  if (hit && hit.rows === rows) return hit.flares;
  const flares = [...new Map(rows.map(toFlare).map((f) => [f.id, f])).values()];
  parsed.set(key, { rows, flares });
  return flares;
}

export async function flaresOfYear(y: number): Promise<Flare[]> {
  const index = await archiveIndex();
  if (!index.flareYears.includes(y)) return [];
  const rows = await cachedJson<FlareRow[]>(`${ARCHIVE_URL}/flares/${y}.json`, `flares-${y}.json`, await maxAge(Date.UTC(y + 1, 0, 1)));
  return parseFlares(String(y), rows);
}

export async function majorFlares(): Promise<Flare[]> {
  return parseFlares('major', await cachedJson<FlareRow[]>(`${ARCHIVE_URL}/flares/major.json`, 'flares-major.json', 12 * HOUR));
}

type LiveFlare = {
  begin_time: string;
  max_time: string | null;
  end_time: string | null;
  max_class: string | null;
  current_int_xrlong: number | null;
  satellite: number;
};
let recent: { at: number; flares: Promise<Flare[]> } | null = null;

/** Flares SWPC detected in the last 7 days (C class and up). */
export function recentFlares(): Promise<Flare[]> {
  if (recent && Date.now() - recent.at < 60_000) return recent.flares;
  const flares = fetchJson<LiveFlare[]>(`${SWPC}/json/goes/primary/xray-flares-7-day.json`).then((rows) =>
    rows
      .filter((r) => r.max_time && r.max_class && /^[CMX]\d/.test(r.max_class))
      .map((r) => {
        const peak = Date.parse(r.max_time!);
        const end = r.end_time ? Date.parse(r.end_time) : NaN;
        return {
          id: flareId(peak, r.max_class!),
          begin: Date.parse(r.begin_time),
          peak,
          end: Number.isFinite(end) ? end : null,
          cls: r.max_class!,
          flux: classToFlux(r.max_class!),
          integrated: r.current_int_xrlong,
          region: null,
          goes: r.satellite,
        };
      }),
  );
  recent = { at: Date.now(), flares };
  flares.catch(() => (recent = null));
  return flares;
}

/** Flares in a window, oldest first. Long windows use the ≥M1 list; `complete` says whether C flares are included. */
export async function loadFlares(start: number, end: number): Promise<{ flares: Flare[]; complete: boolean }> {
  const long = end - start > 800 * DAY;
  let list: Flare[] = [];
  let failure: unknown = null;
  try {
    list = long ? await majorFlares() : (await Promise.all(yearsBetween(start, end).map(flaresOfYear))).flat();
  } catch (e) {
    failure = e;
  }
  if (end > Date.now() - 7 * DAY) {
    try {
      const last = list.length ? list[list.length - 1].peak : 0;
      // The edited list is better, so only add live flares newer than its last entry.
      list = list.concat((await recentFlares()).filter((f) => f.peak > last + 5 * MIN && (!long || f.flux >= 1e-5)));
    } catch (e) {
      failure ??= e;
    }
  }
  if (failure && !list.length) throw failure;
  return { flares: list.filter((f) => f.peak >= start && f.peak <= end), complete: !long };
}

export async function findFlare(id: string): Promise<Flare | null> {
  const peak = Number(id.split('-')[0]) * MIN;
  const { flares } = await loadFlares(peak - DAY, peak + DAY);
  return flares.find((f) => f.id === id) ?? flares.find((f) => Math.abs(f.peak - peak) <= 5 * MIN) ?? null;
}

// ---- effects at Earth

const EARTH_KEYS = ['v', 'n', 'bz', 'kp', 'dst', 'p10'] as const;
export type EarthKey = (typeof EARTH_KEYS)[number];
export type EarthSeries = { start: number; step: number } & Record<EarthKey, Float64Array>;
type EarthYear = Record<EarthKey, (number | null)[]>;

/** Hourly solar wind and storm indices, thinned to the worst value per bucket. */
export async function loadEarth(start: number, end: number, points = 240): Promise<EarthSeries> {
  const index = await archiveIndex();
  const years = yearsBetween(start, end).filter((y) => index.earthYears.includes(y));
  const step = Math.max(HOUR, Math.ceil((end - start) / points / HOUR) * HOUR);
  const t0 = Math.floor(start / step) * step;
  const n = Math.max(1, Math.ceil((end - t0) / step));
  const out = { start: t0, step } as EarthSeries;
  for (const k of EARTH_KEYS) out[k] = new Float64Array(n).fill(NaN);
  for (const y of years) {
    const base = Date.UTC(y, 0, 1);
    const file = await cachedJson<EarthYear>(`${ARCHIVE_URL}/earth/${y}.json`, `earth-${y}.json`, await maxAge(Date.UTC(y + 1, 0, 1)));
    const from = Math.max(0, Math.floor((t0 - base) / HOUR));
    for (const k of EARTH_KEYS) {
      const low = k === 'bz' || k === 'dst';
      const col = file[k];
      const to = Math.min(col.length, Math.ceil((end - base) / HOUR));
      for (let i = from; i < to; i++) {
        const v = col[i];
        if (v == null) continue;
        const j = Math.floor((base + i * HOUR - t0) / step);
        if (j < 0 || j >= n) continue;
        const cur = out[k][j];
        if (Number.isNaN(cur) || (low ? v < cur : v > cur)) out[k][j] = v;
      }
    }
  }
  return out;
}

export async function currentKp(): Promise<{ time: number; kp: number } | null> {
  const rows = await fetchJson<{ time_tag: string; Kp: number }[]>(`${SWPC}/products/noaa-planetary-k-index.json`);
  const last = rows[rows.length - 1];
  return last ? { time: Date.parse(last.time_tag + 'Z'), kp: Number(last.Kp) } : null;
}

// ---- CMEs

export type Cme = {
  id: string;
  time: string;
  speed: number | null;
  type: string | null;
  half_angle: number | null;
  width?: number;
  source: string | null;
  flares: { peak: string | null; cls: string | null; loc: string | null }[];
  arrival: string | null;
  storm: { start: string; kp_max: number | null; dst_min: number | null } | null;
  catalog: 'DONKI' | 'CDAW';
};
const utc = (s: string) => Date.parse(s.endsWith('Z') ? s : s + 'Z');

export type CmeLink = { cme: Cme; launched: number; arrived: number | null; certain: boolean };

/** The CME that went with a flare: linked by NASA DONKI from 2010, matched on timing before that. */
export async function cmeForFlare(f: Flare): Promise<{ link: CmeLink | null; known: boolean }> {
  const y = yearOf(f.peak);
  const index = await archiveIndex();
  if (!index.cmeYears.includes(y)) return { link: null, known: false };
  const list = await cachedJson<Cme[]>(`${ARCHIVE_URL}/cmes/${y}.json`, `cmes-${y}.json`, await maxAge(Date.UTC(y + 1, 0, 1)));
  const wrap = (cme: Cme, certain: boolean) => ({
    known: true,
    link: { cme, certain, launched: utc(cme.time), arrived: cme.arrival ? utc(cme.arrival) : null },
  });
  const linked = list.find((c) =>
    c.flares.some((x) => x.peak && x.cls?.[0] === f.cls[0] && Math.abs(utc(x.peak) - f.peak) <= 15 * MIN),
  );
  if (linked) return wrap(linked, true);
  const near = list
    .filter((c) => c.catalog === 'CDAW' && ((c.width ?? 0) >= 120 || c.type === 'halo'))
    .filter((c) => utc(c.time) >= f.begin - 30 * MIN && utc(c.time) <= f.peak + 90 * MIN)
    .sort((p, q) => (q.speed ?? 0) - (p.speed ?? 0))[0];
  return near ? wrap(near, false) : { link: null, known: true };
}
