// Flux codes in the archive: round((log10(W/m²) + 10) * 8000) as uint16 little-endian, 0 = no data.
export const decodeFlux = (code: number) => (code === 0 ? NaN : 10 ** (code / 8000 - 10));

/** Split a file of `parts` equally long uint16 arrays. */
export function splitCodes(bytes: Uint8Array, parts: number): Uint16Array[] {
  const copy = bytes.slice(); // guarantees 2-byte alignment
  const all = new Uint16Array(copy.buffer, 0, copy.byteLength >> 1);
  const n = Math.floor(all.length / parts);
  return Array.from({ length: parts }, (_, i) => all.subarray(i * n, (i + 1) * n));
}
