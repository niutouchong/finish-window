/* SPDX-License-Identifier: Apache-2.0
 * A timestamp is [numerator, positive denominator] in microseconds.
 * Clock uncertainty is a single latent shift per clock ID.
 */
const ensure = (ok, code) => { if (!ok) throw new TypeError(code); };
function integer(x, code) {
  ensure(typeof x === 'string' && /^-?(0|[1-9][0-9]{0,38})$/.test(x), code);
  return BigInt(x);
}
function rational([n, d]) {
  let a = n < 0n ? -n : n, b = d;
  while (b) [a, b] = [b, a % b];
  return a === d ? String(n / d) : String(n / a) + '/' + String(d / a);
}
const within = ([x, p], [y, q]) => x * q <= y * p;
const shift = ([n, d], delta) => [n + d * delta, d];

function readClock(c) {
  ensure(c && typeof c === 'object' && !Array.isArray(c), 'CLOCK');
  const num = integer(c.num, 'NUM'), den = integer(c.den, 'DEN');
  ensure(num > 0n && den > 0n, 'TIMEBASE');
  const origin = integer(c.origin, 'ORIGIN');
  const anchor = integer(c.anchorUs, 'ANCHOR');
  const error = integer(c.errorUs, 'BOUND');
  ensure(error >= 0n, 'BOUND');
  return { project: t => [anchor * den + (t - origin) * num * 1000000n, den], error };
}
function readTrack(track, clocks) {
  ensure(track && typeof track.clock === 'string' && /^[a-zA-Z][a-zA-Z0-9_-]{0,30}$/.test(track.clock), 'CLOCK_ID');
  ensure(Object.hasOwn(clocks, track.clock), 'MISSING_CLOCK');
  const clock = readClock(clocks[track.clock]);
  ensure(Array.isArray(track.frames) && track.frames.length >= 2 && track.frames.length <= 100000, 'FRAMES');
  let last, lo, hi;
  for (const f of track.frames) {
    ensure(Array.isArray(f) && f.length === 2, 'SAMPLE');
    const tick = integer(f[0], 'TICK');
    ensure(last === undefined || tick > last, 'ORDER');
    last = tick;
    ensure(f[1] === 0 || f[1] === 1, 'LABEL');
    ensure(!(hi !== undefined && f[1] === 0), 'REVERSAL');
    if (f[1] === 0) lo = tick;
    else if (hi === undefined) hi = tick;
  }
  ensure(lo !== undefined && hi !== undefined, 'BRACKET');
  return { id: track.clock, error: clock.error, lo: clock.project(lo), hi: clock.project(hi) };
}
const windowOf = (track, same) => {
  const budget = same ? 0n : track.error;
  return [shift(track.lo,-budget), shift(track.hi,budget)];
};
export function judge(doc) {
  try {
    ensure(doc && typeof doc.clocks === 'object' && doc.clocks && !Array.isArray(doc.clocks), 'CLOCKS');
    const a = readTrack(doc.A, doc.clocks), b = readTrack(doc.B, doc.clocks);
    const same = a.id === b.id;
    const A = windowOf(a, same), B = windowOf(b, same);
    // The lower endpoint is open. Equality here still proves strict order.
    const result = within(A[1], B[0]) ? 'A_FIRST' : within(B[1], A[0]) ? 'B_FIRST' : 'UNRESOLVED';
    return { result, scale: same ? 'common-shift-removed' : 'bounded-global', units:'us', ends:'(]', A:A.map(rational), B:B.map(rational) };
  } catch (e) {
    if (!(e instanceof TypeError)) throw e;
    return { result:'INVALID', reason:e.message };
  }
}
