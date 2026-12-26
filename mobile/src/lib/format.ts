const p2 = (n: number) => String(n).padStart(2, '0');
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// All times in the app are UTC, as in every space-weather data set.
export const hm = (ms: number) => new Date(ms).toISOString().slice(11, 16);
export const hms = (ms: number) => new Date(ms).toISOString().slice(11, 19);
export function day(ms: number, year = true) {
  const d = new Date(ms);
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}${year ? ` ${d.getUTCFullYear()}` : ''}`;
}
export const dayTime = (ms: number, year = true) => `${day(ms, year)}, ${hm(ms)}`;
export const monthYear = (ms: number) => `${MONTHS[new Date(ms).getUTCMonth()]} ${new Date(ms).getUTCFullYear()}`;

export function duration(ms: number) {
  const m = Math.round(ms / 60000);
  if (m < 60) return `${m} min`;
  if (m < 48 * 60) return `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`;
  return `${Math.round(m / 1440)} days`;
}
export function ago(ms: number, now = Date.now()) {
  const m = Math.max(0, Math.round((now - ms) / 60000));
  if (m < 1) return 'just now';
  if (m < 60) return `${m} min ago`;
  if (m < 48 * 60) return `${Math.round(m / 60)} h ago`;
  return `${Math.round(m / 1440)} days ago`;
}
export function watts(w: number) {
  if (w >= 1e12) return `${(w / 1e12).toFixed(1)} TW`;
  if (w >= 1e9) return `${(w / 1e9).toFixed(0)} GW`;
  return `${(w / 1e6).toFixed(0)} MW`;
}
const SUP: Record<string, string> = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };
export const sup = (n: number) => String(n).replace(/./g, (c) => SUP[c] ?? c);
export function sci(v: number) {
  const e = Math.floor(Math.log10(Math.abs(v)));
  return `${(v / 10 ** e).toFixed(1)}×10${sup(e)}`;
}
export { p2, MONTHS };
