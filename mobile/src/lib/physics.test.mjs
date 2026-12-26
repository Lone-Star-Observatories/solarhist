// node --experimental-strip-types src/lib/physics.test.mjs
import assert from 'node:assert/strict';
import { blackoutRadius, classToFlux, fluxToClass, gScale, impact, subsolarPoint } from './physics.ts';
import { decodeFlux, splitCodes } from './codec.ts';

const peak = Date.UTC(2024, 4, 14, 16, 51);
const i = impact(peak, classToFlux('X8.7'), 0.56);
assert.equal(new Date(i.atSunMs).toISOString().slice(11, 19), '16:42:35');
assert.equal(Math.round(i.peakWatts / 1e9), 111);
assert.equal(Math.round(i.earthKilotons), 17);
assert.equal(i.r, 'R3');
assert.equal(Math.round(i.blackoutMHz), 34);
const s = subsolarPoint(peak);
assert.equal(s.lat.toFixed(1), '18.6');
assert.equal(s.lon.toFixed(1), '-73.7');
assert.equal(fluxToClass(8.7e-4), 'X8.7');
assert.equal(fluxToClass(9.96e-6), 'M1.0');
assert.equal(fluxToClass(2.49e-3), 'X24.9');
assert.equal(gScale(9), 'G5');
assert.equal(gScale(4.67), 'G1');
assert.equal(gScale(4.33), null);
assert.equal(blackoutRadius(1e-6, 30), null);
const [a, b] = splitCodes(new Uint8Array(new Uint16Array([48000, 0, 1, 2]).buffer), 2);
assert.equal(decodeFlux(a[0]).toExponential(1), '1.0e-4');
assert.ok(Number.isNaN(decodeFlux(a[1])));
assert.equal(b.length, 2);
console.log('ok');
