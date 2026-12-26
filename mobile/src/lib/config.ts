// Where the static data archive lives (built by `python -m solarhist.archive`, see ../solarhist/archive.py).
export const ARCHIVE_URL = (
  process.env.EXPO_PUBLIC_ARCHIVE_URL ?? 'https://lone-star-observatories.github.io/solarhist'
).replace(/\/$/, '');

export const REPO_URL = 'https://github.com/Lone-Star-Observatories/solarhist';
export const SWPC = process.env.EXPO_PUBLIC_SWPC_URL ?? 'https://services.swpc.noaa.gov';
export const FIRST_DAY = Date.UTC(1995, 0, 1);
export const MIN = 60_000;
export const HOUR = 60 * MIN;
export const DAY = 24 * HOUR;
