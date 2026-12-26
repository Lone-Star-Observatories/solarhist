// On-device cache for archive files: finished months never re-download, and everything seen once works offline.
import { Directory, File, Paths } from 'expo-file-system';

const memory = new Map<string, { at: number; value: Promise<unknown> }>();

function dir(): Directory {
  const d = new Directory(Paths.cache, 'archive-v1');
  if (!d.exists) d.create({ intermediates: true, idempotent: true });
  return d;
}

async function download(url: string, name: string): Promise<Uint8Array> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 45_000);
  try {
    const r = await fetch(url, { signal: ctl.signal });
    if (!r.ok) throw new Error(`The data archive answered ${r.status} for ${name}`);
    return new Uint8Array(await r.arrayBuffer());
  } finally {
    clearTimeout(timer);
  }
}

async function load(url: string, name: string, maxAgeMs: number): Promise<Uint8Array> {
  const file = new File(dir(), name);
  const saved = file.exists && (file.size ?? 0) > 0;
  if (saved && Date.now() - (file.modificationTime ?? 0) < maxAgeMs) return file.bytes();
  try {
    const bytes = await download(url, name);
    // Write beside it and move, so an interrupted write can't leave a broken file behind.
    const part = new File(dir(), `${name}.part`);
    part.create({ overwrite: true });
    part.write(bytes);
    if (file.exists) file.delete();
    await part.move(file);
    return bytes;
  } catch (e) {
    if (saved) return file.bytes(); // offline: an older copy is better than nothing
    throw e;
  }
}

function remember<T>(name: string, maxAgeMs: number, make: () => Promise<T>): Promise<T> {
  const hit = memory.get(name);
  if (hit && Date.now() - hit.at < Math.min(maxAgeMs, 6 * 3600_000)) return hit.value as Promise<T>;
  const value = make();
  memory.set(name, { at: Date.now(), value });
  if (memory.size > 60) memory.delete(memory.keys().next().value!);
  value.catch(() => memory.delete(name));
  return value;
}

export const cachedBytes = (url: string, name: string, maxAgeMs: number) =>
  remember(name, maxAgeMs, () => load(url, name, maxAgeMs));

export const cachedJson = <T>(url: string, name: string, maxAgeMs: number) =>
  remember(name, maxAgeMs, async () => JSON.parse(new TextDecoder().decode(await load(url, name, maxAgeMs))) as T);

export function cacheSize(): number {
  return dir().size ?? 0;
}
export function clearCache() {
  memory.clear();
  dir().delete();
}
