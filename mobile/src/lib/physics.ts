// Light travel, energy at Earth and radio-blackout maths (same formulas as the desktop app).
export const CLASSES = [
  ['A', 1e-8],
  ['B', 1e-7],
  ['C', 1e-6],
  ['M', 1e-5],
  ['X', 1e-4],
] as const;
export type ClassLetter = (typeof CLASSES)[number][0];

const AU_M = 1.495978707e11;
const EARTH_RADIUS_M = 6.371e6;
const LIGHT_S_PER_AU = 499.004784;
const JOULES_PER_KILOTON = 4.184e12;
const RAD = Math.PI / 180;

export function classToFlux(cls: string): number {
  const base = CLASSES.find(([c]) => c === cls[0]);
  const n = parseFloat(cls.slice(1));
  return base && Number.isFinite(n) ? base[1] * n : NaN;
}

export function fluxToClass(flux: number): string {
  if (!Number.isFinite(flux) || flux <= 0) return '–';
  // Work from the rounded value so 9.96e-6 reads M1.0, not C10.0.
  const hit = [...CLASSES].reverse().find(([, lo]) => flux >= lo * 0.995) ?? CLASSES[0];
  return hit[0] + (flux / hit[1]).toFixed(1);
}

export const classLetter = (cls: string) => cls[0] as ClassLetter;

/** Sun–Earth distance in AU (Astronomical Almanac low-precision formula). */
export function sunDistanceAu(ms: number): number {
  const n = ms / 864e5 + 2440587.5 - 2451545;
  const g = (357.529 + 0.98560028 * n) * RAD;
  return 1.00014 - 0.01671 * Math.cos(g) - 0.00014 * Math.cos(2 * g);
}

/** Point on Earth with the Sun overhead (NOAA fractional-year formulas), degrees. */
export function subsolarPoint(ms: number): { lat: number; lon: number } {
  const d = new Date(ms);
  const y = d.getUTCFullYear();
  const days = (Date.UTC(y + 1, 0, 1) - Date.UTC(y, 0, 1)) / 864e5;
  const doy = Math.floor((ms - Date.UTC(y, 0, 1)) / 864e5) + 1;
  const hr = d.getUTCHours() + d.getUTCMinutes() / 60 + d.getUTCSeconds() / 3600;
  const g = ((2 * Math.PI) / days) * (doy - 1 + (hr - 12) / 24);
  const eqTime =
    229.18 *
    (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  const decl =
    0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) +
    0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
  const lon = (((-15 * (hr - 12 + eqTime / 60)) % 360) + 540) % 360 - 180;
  return { lat: decl / RAD, lon };
}

export type RScale = 'R1' | 'R2' | 'R3' | 'R4' | 'R5';
export const R_NAMES = { R1: 'Minor', R2: 'Moderate', R3: 'Strong', R4: 'Severe', R5: 'Extreme' };
export const G_NAMES = { G1: 'Minor', G2: 'Moderate', G3: 'Strong', G4: 'Severe', G5: 'Extreme' };

export function rScale(flux: number): RScale | null {
  if (flux >= 2e-3) return 'R5';
  if (flux >= 1e-3) return 'R4';
  if (flux >= 1e-4) return 'R3';
  if (flux >= 5e-5) return 'R2';
  return flux >= 1e-5 ? 'R1' : null;
}

// Kp comes in thirds (4.67 = 5-), and NOAA counts 5- as G1, so round to the nearest whole Kp.
export function gScale(kp: number): keyof typeof G_NAMES | null {
  const k = Math.round(kp);
  return k >= 5 ? (`G${Math.min(k, 9) - 4}` as keyof typeof G_NAMES) : null;
}

/** NOAA D-RAP: highest HF frequency (MHz) blacked out where the Sun is overhead. */
export const blackoutMHz = (flux: number) => 10 * Math.log10(flux) + 65;

/** Angle from the subsolar point (radians) inside which frequencies up to `mhz` are absorbed. */
export function blackoutRadius(flux: number, mhz: number): number | null {
  const top = blackoutMHz(flux);
  return mhz < top ? Math.acos((mhz / top) ** (4 / 3)) : null;
}

export function impact(peakMs: number, flux: number, integrated: number | null) {
  const au = sunDistanceAu(peakMs);
  const lightSeconds = au * LIGHT_S_PER_AU;
  const area = Math.PI * EARTH_RADIUS_M ** 2;
  const sphere = 4 * Math.PI * (au * AU_M) ** 2;
  return {
    au,
    lightSeconds,
    atSunMs: peakMs - lightSeconds * 1000,
    peakWatts: flux * area,
    earthJoules: integrated == null ? null : integrated * area,
    earthKilotons: integrated == null ? null : (integrated * area) / JOULES_PER_KILOTON,
    totalJoules: integrated == null ? null : integrated * sphere,
    earthFraction: area / sphere,
    blackoutMHz: blackoutMHz(flux),
    r: rScale(flux),
  };
}
