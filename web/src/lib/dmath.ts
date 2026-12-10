/**
 * Math that gives the same bits on every machine.
 *
 * `Math.exp`, `log`, `sin`, `cos`, `tanh`, `atan2`, `pow` and `hypot` are only asked to be close to the true value: each
 * engine, and each version of an engine, rounds their last digit its own way. A small network trained here is a long
 * chain of such calls, so the same page could end on 4 right answers in one browser and 49 in another. Addition,
 * subtraction, multiplication, division and `Math.sqrt` are exact to the rounding the standard fixes, so everything
 * below is built from those alone, and the result no longer depends on who runs it.
 *
 * Each function is within a few units of the last digit of the true value, which is all a chart or a training needs.
 * Use these instead of the ones on `Math` (a test fails when a file does not).
 */

const LN2_HI = 0.6931471803691238; // ln 2, with its low 32 bits at zero so that k × LN2_HI is exact
const LN2_LO = 1.9082149292705877e-10;
const LN2 = LN2_HI + LN2_LO;
const LN10 = 2.302585092994046;
const INV_LN2 = 1.4426950408889634;
const SQRT2 = 1.4142135623730951;
// π / 2 in three parts of 33 bits each, and what is left of it, so that n × part is exact for the n that matter.
const PIO2_1 = 1.5707963267341256;
const PIO2_2 = 6.077100506303966e-11;
const PIO2_3 = 2.0222662487111665e-21;
const PIO2_3T = 8.4784276603689e-32;
const TWO_OVER_PI = 0.6366197723675814;
const TWO_54 = 18014398509481984;

/** 1 / n!, for the series below. */
const FACT: number[] = [1];
for (let n = 1; n <= 30; n += 1) FACT.push(FACT[n - 1] * n);
const INV_FACT = FACT.map((f) => 1 / f);

/** The bits of a number, read and written without the help of any math function. */
const buffer = new Float64Array(1);
const words = new Uint32Array(buffer.buffer);
const HIGH = new Uint8Array(new Uint32Array([1]).buffer)[0] === 1 ? 1 : 0; // which word holds the sign and exponent
const LOW = 1 - HIGH;

/** 2^k for k from -1022 to 1023, built by doubling, so that scaling by a power of two is a single exact product. */
const POW2: number[] = [];
{
  let up = 1;
  for (let k = 0; k <= 1023; k += 1) { POW2[1022 + k] = up; up *= 2; }
  let down = 1;
  for (let k = 0; k >= -1022; k -= 1) { POW2[1022 + k] = down; down /= 2; }
}
const pow2 = (k: number) => POW2[1022 + k];

/** y × 2^k, in steps small enough never to overflow before the end. */
function scale(y: number, k: number): number {
  while (k > 1000) { y *= POW2[1022 + 1000]; k -= 1000; }
  while (k < -1000) { y *= POW2[1022 - 1000]; k += 1000; }
  return y * pow2(k);
}

/** exp(r) for |r| no more than about 0.35, by its Taylor series. */
function expSmall(r: number): number {
  let sum = INV_FACT[14];
  for (let n = 13; n >= 0; n -= 1) sum = sum * r + INV_FACT[n];
  return sum;
}

/** exp(r) - 1 for |r| no more than 0.5, kept accurate when r is close to 0. */
function expm1Small(r: number): number {
  let sum = INV_FACT[16];
  for (let n = 15; n >= 1; n -= 1) sum = sum * r + INV_FACT[n];
  return sum * r;
}

function exp(x: number): number {
  if (x !== x) return NaN;
  if (x > 709.782712893384) return Infinity;
  if (x < -745.1332191019411) return 0;
  const k = Math.round(x * INV_LN2);
  const r = (x - k * LN2_HI) - k * LN2_LO;
  return scale(expSmall(r), k);
}

function log(x: number): number {
  if (x !== x || x < 0) return NaN;
  if (x === 0) return -Infinity;
  if (x === Infinity) return Infinity;
  let e = 0;
  if (x < 2.2250738585072014e-308) { x *= TWO_54; e = -54; }
  buffer[0] = x;
  const high = words[HIGH];
  e += ((high >>> 20) & 0x7ff) - 1023;
  words[HIGH] = (high & 0x000fffff) | 0x3ff00000; // the same digits, scaled to [1, 2)
  let m = buffer[0];
  if (m > SQRT2) { m *= 0.5; e += 1; }
  const s = (m - 1) / (m + 1);
  const z = s * s;
  let sum = 1 / 27;
  for (let n = 12; n >= 0; n -= 1) sum = sum * z + 1 / (2 * n + 1);
  return e * LN2_HI + (e * LN2_LO + 2 * s * sum);
}

/** sin of r, for |r| no more than π / 4: r × (1 - z/3! + z²/5! - …), with z = r². */
function sinKernel(r: number): number {
  const z = r * r;
  let sum = INV_FACT[21];
  for (let n = 9; n >= 1; n -= 1) sum = sum * z + (n % 2 === 0 ? 1 : -1) * INV_FACT[2 * n + 1];
  return r + r * z * sum;
}

/** cos of r, for |r| no more than π / 4: 1 - z/2 + z² × (1/4! - z/6! + …). */
function cosKernel(r: number): number {
  const z = r * r;
  let sum = INV_FACT[20];
  for (let n = 9; n >= 2; n -= 1) sum = sum * z + (n % 2 === 0 ? 1 : -1) * INV_FACT[2 * n];
  return 1 - 0.5 * z + z * z * sum;
}

/** x as a quarter turn count and what is left in [-π/4, π/4]. */
function reduce(x: number): [number, number] {
  const n = Math.round(x * TWO_OVER_PI);
  const r = (((x - n * PIO2_1) - n * PIO2_2) - n * PIO2_3) - n * PIO2_3T;
  return [((n % 4) + 4) % 4, r];
}

function sin(x: number): number {
  if (x !== x || x === Infinity || x === -Infinity) return NaN;
  if (Math.abs(x) < 1e-8) return x;
  const [q, r] = reduce(x);
  return q === 0 ? sinKernel(r) : q === 1 ? cosKernel(r) : q === 2 ? -sinKernel(r) : -cosKernel(r);
}

function cos(x: number): number {
  if (x !== x || x === Infinity || x === -Infinity) return NaN;
  const [q, r] = reduce(x);
  return q === 0 ? cosKernel(r) : q === 1 ? -sinKernel(r) : q === 2 ? -cosKernel(r) : sinKernel(r);
}

function tanh(x: number): number {
  if (x !== x) return NaN;
  const a = Math.abs(x);
  if (a > 22) return x > 0 ? 1 : -1;
  const em = a < 0.25 ? expm1Small(2 * a) : exp(2 * a) - 1;
  const t = em / (em + 2);
  return x < 0 ? -t : t;
}

/** atan of a non-negative number. */
function atanPositive(t: number): number {
  if (t > 1) return Math.PI / 2 - atanPositive(1 / t);
  if (t > 0.41421356237309503) return Math.PI / 4 + atanPositive((t - 1) / (t + 1));
  const z = t * t;
  let sum = 1 / 47;
  for (let n = 22; n >= 0; n -= 1) sum = sum * -z + 1 / (2 * n + 1);
  return t * sum;
}

function atan2(y: number, x: number): number {
  if (y !== y || x !== x) return NaN;
  if (y === Infinity || y === -Infinity) {
    if (x === Infinity) return y > 0 ? Math.PI / 4 : -Math.PI / 4;
    if (x === -Infinity) return y > 0 ? 3 * Math.PI / 4 : -3 * Math.PI / 4;
    return y > 0 ? Math.PI / 2 : -Math.PI / 2;
  }
  if (x === Infinity) return y < 0 || (y === 0 && 1 / y < 0) ? -0 : 0;
  if (x === -Infinity) return y < 0 || (y === 0 && 1 / y < 0) ? -Math.PI : Math.PI;
  if (y === 0) return x > 0 || (x === 0 && 1 / x > 0) ? y : 1 / y < 0 ? -Math.PI : Math.PI;
  if (x === 0) return y > 0 ? Math.PI / 2 : -Math.PI / 2;
  const a = atanPositive(Math.abs(y / x));
  const angle = x > 0 ? a : Math.PI - a;
  return y > 0 ? angle : -angle;
}

function hypot(...values: number[]): number {
  let sum = 0;
  let biggest = 0;
  for (const v of values) {
    if (v === Infinity || v === -Infinity) return Infinity;
    if (v !== v) return NaN;
    sum += v * v;
    const a = v < 0 ? -v : v;
    if (a > biggest) biggest = a;
  }
  if (sum < 1e300 && sum > 1e-290) return Math.sqrt(sum);
  if (biggest === 0) return 0;
  let scaled = 0;
  for (const v of values) { const t = v / biggest; scaled += t * t; }
  return biggest * Math.sqrt(scaled);
}

/** An integer power by repeated squaring, which for a small base and exponent is exact. */
function powInteger(x: number, n: number): number {
  let result = 1;
  let base = x;
  for (let e = n < 0 ? -n : n; e > 0; e = Math.floor(e / 2)) {
    if (e % 2 === 1) result *= base;
    base *= base;
  }
  return n < 0 ? 1 / result : result;
}

function pow(x: number, y: number): number {
  if (y === 0) return 1;
  if (x !== x || y !== y) return NaN;
  if (Number.isInteger(y) && y > -1073741824 && y < 1073741824) return powInteger(x, y);
  if (y === 0.5 && x >= 0) return Math.sqrt(x);
  if (y === -0.5 && x > 0) return 1 / Math.sqrt(x);
  if (x === 0) return y > 0 ? 0 : Infinity;
  if (x < 0) return NaN;
  return exp(y * log(x));
}

function log2(x: number): number {
  if (x > 0 && x < Infinity) {
    buffer[0] = x;
    if (x >= 2.2250738585072014e-308 && words[LOW] === 0 && (words[HIGH] & 0x000fffff) === 0) return ((words[HIGH] >>> 20) & 0x7ff) - 1023;
  }
  return log(x) / LN2;
}

/** 10^n for a whole n, exact up to 10^22. */
const exactTen = (n: number) => (n >= 0 && n <= 22 ? powInteger(10, n) : NaN);

function log10(x: number): number {
  const value = log(x) / LN10;
  const near = Math.round(value);
  // The powers of ten give whole numbers, as the standard function does: 1000 is 3, not 2.9999999999999996.
  if (Math.abs(value - near) < 1e-9 && (near >= 0 ? exactTen(near) === x : 1 / exactTen(-near) === x)) return near;
  return value;
}

function log1p(x: number): number {
  if (x !== x || x < -1) return NaN;
  if (x === -1) return -Infinity;
  if (Math.abs(x) < 1e-5) return x - (x * x) / 2 + (x * x * x) / 3;
  const u = 1 + x;
  return u === Infinity ? Infinity : log(u) * (x / (u - 1));
}

export const dmath = { exp, log, log2, log10, log1p, sin, cos, tanh, atan2, hypot, pow };
