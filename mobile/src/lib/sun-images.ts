// Solar images via Helioviewer (ESA/NASA), and where on the Sun a flare happened (HEK).
import { DAY, MIN } from './config';
import { fetchJson } from './data';

const API = 'https://api.helioviewer.org/v2/';
const y = (yr: number, m = 1) => Date.UTC(yr, m - 1, 1);

export type Sensor = {
  key: string;
  name: string;
  note: string;
  term: string;
  id: number;
  /** arcseconds per pixel at 512 px */
  scale: number;
  from: number;
  to: number;
  gapMin: number;
  /** seen from Earth's direction, so a flare position can be marked on it */
  earthView: boolean;
};

const s = (key: string, name: string, note: string, term: string, id: number, from: number, to = Infinity, scale = 4.8, gapMin = 60, earthView = true): Sensor => ({
  key, name, note, term, id, scale, from, to, gapMin, earthView,
});

export const SENSORS: Sensor[] = [
  s('aia131', 'SDO 131 Å', 'Flaring plasma, 10 million °C', 'sdo', 9, y(2010, 6)),
  s('aia171', 'SDO 171 Å', 'Quiet corona and loops', 'sdo', 10, y(2010, 6)),
  s('aia193', 'SDO 193 Å', 'Corona and coronal holes', 'sdo', 11, y(2010, 6)),
  s('aia304', 'SDO 304 Å', 'Filaments and prominences', 'sdo', 13, y(2010, 6)),
  s('hmimag', 'Magnetic field', 'SDO HMI magnetogram', 'magnetogram', 19, y(2010, 12), Infinity, 4.8, 90),
  s('hmicont', 'Visible light', 'SDO HMI, shows sunspots', 'sdo', 18, y(2010, 12), Infinity, 4.8, 90),
  s('suvi131', 'GOES SUVI 131 Å', 'From the X-ray satellite itself', 'suvi', 2001, y(2022, 6)),
  s('eit195', 'SOHO EIT 195 Å', 'Corona', 'soho', 1, y(1996), y(2010, 7), 4.8, 120),
  s('eit304', 'SOHO EIT 304 Å', 'Filaments and prominences', 'soho', 3, y(1996), y(2010, 7), 4.8, 360),
  s('mdimag', 'Magnetic field', 'SOHO MDI magnetogram', 'magnetogram', 6, y(1996, 4), y(2011, 1), 4.8, 360),
  s('halpha', 'H-alpha', 'GONG ground telescopes', 'gong', 94, y(2015, 12)),
  s('c2', 'LASCO C2', 'Inner coronagraph', 'coronagraph', 4, y(1997, 2), Infinity, 24, 120, false),
  s('c3', 'LASCO C3', 'Outer coronagraph', 'coronagraph', 5, y(1997, 2), Infinity, 110, 120, false),
  s('euvia195', 'STEREO-A 195 Å', 'From another angle', 'stereo', 21, y(2006, 12), Infinity, 4.8, 120, false),
];

export type SunImage = { sensor: Sensor; time: number; offsetMin: number };

const closest = new Map<string, Promise<SunImage | null>>();

export function closestImage(sensor: Sensor, t: number): Promise<SunImage | null> {
  const key = `${sensor.key}-${Math.round(t / MIN)}`;
  let hit = closest.get(key);
  if (!hit) {
    const date = new Date(t).toISOString().slice(0, 19) + 'Z';
    hit = fetchJson<{ date?: string }>(`${API}getClosestImage/?date=${date}&sourceId=${sensor.id}`).then((r) => {
      if (!r.date) return null;
      const time = Date.parse(r.date.replace(' ', 'T') + 'Z');
      const offsetMin = (time - t) / MIN;
      return Math.abs(offsetMin) <= sensor.gapMin ? { sensor, time, offsetMin } : null;
    });
    closest.set(key, hit);
    if (t > Date.now() - 3 * DAY) setTimeout(() => closest.delete(key), 5 * MIN); // newer images may still arrive
    hit.catch(() => closest.delete(key));
  }
  return hit;
}

export async function imagesAt(t: number): Promise<SunImage[]> {
  const list = SENSORS.filter((x) => t >= x.from && t <= x.to);
  const found = await Promise.allSettled(list.map((x) => closestImage(x, t)));
  if (found.length && found.every((f) => f.status === 'rejected')) throw new Error("Helioviewer isn't responding");
  return found.flatMap((f) => (f.status === 'fulfilled' && f.value ? [f.value] : []));
}

export function imageUrl(img: SunImage, size: 512 | 1024 = 512): string {
  const date = new Date(img.time).toISOString().slice(0, 19) + 'Z';
  const scale = (img.sensor.scale * 512) / size;
  return `${API}takeScreenshot/?date=${date}&imageScale=${scale}&layers=%5B${img.sensor.id},1,100%5D&x0=0&y0=0&width=${size}&height=${size}&display=true&watermark=false`;
}

type HekRow = { hpc_x: number; hpc_y: number; event_peaktime: string; fl_goescls: string; frm_name: string };

/** Flare position in arcseconds from the centre of the disc (west +x, north +y), or null if nobody logged one. */
export async function flareLocation(peak: number, cls: string): Promise<{ x: number; y: number } | null> {
  const t = (ms: number) => new Date(ms).toISOString().slice(0, 19);
  const q = new URLSearchParams({
    cosec: '2', cmd: 'search', type: 'column', event_type: 'fl', event_coordsys: 'helioprojective',
    event_starttime: t(peak - 30 * MIN), event_endtime: t(peak + 30 * MIN),
    x1: '-1500', x2: '1500', y1: '-1500', y2: '1500', result_limit: '100',
    return: 'hpc_x,hpc_y,event_peaktime,fl_goescls,frm_name',
  });
  const { result } = await fetchJson<{ result: HekRow[] }>(`https://www.lmsal.com/hek/her?${q}`);
  const rank = (r: HekRow) => (r.fl_goescls?.toUpperCase() === cls ? 0 : 1) * 10 + (r.frm_name === 'SSW Latest Events' ? 0 : 1);
  const best = result
    // SWPC rows carry a placeholder x = 0 when the position is unknown.
    .filter((r) => r.hpc_x != null && !(r.frm_name === 'SWPC' && Math.abs(r.hpc_x) < 1e-6))
    .map((r) => ({ r, dt: Math.abs(Date.parse(r.event_peaktime + 'Z') - peak) }))
    .filter((c) => c.dt <= 20 * MIN)
    .sort((p, q2) => rank(p.r) - rank(q2.r) || p.dt - q2.dt)[0];
  return best ? { x: Number(best.r.hpc_x), y: Number(best.r.hpc_y) } : null;
}
