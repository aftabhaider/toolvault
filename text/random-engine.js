// Cryptographically secure random numbers and passwords. `rand32` returns a
// uniformly random unsigned 32-bit integer (crypto.getRandomValues in the
// browser; tests pass a deterministic source).
export const cryptoRand32 = () => crypto.getRandomValues(new Uint32Array(1))[0];

// Uniform integer in [0, n) without modulo bias (rejection sampling).
export function randomBelow(n, rand32 = cryptoRand32) {
  if (!Number.isInteger(n) || n < 1 || n > 2 ** 32) throw new Error("Range too large.");
  const limit = 2 ** 32 - (2 ** 32 % n);
  for (;;) { const x = rand32(); if (x < limit) return x % n; }
}

export function randomIntegers({ min, max, count = 1, unique = false, sort = false }, rand32 = cryptoRand32) {
  const lo = Number(min), hi = Number(max), k = Number(count);
  if (!Number.isInteger(lo) || !Number.isInteger(hi)) throw new Error("Enter whole numbers for the minimum and maximum.");
  if (hi < lo) throw new Error("The maximum must be at least the minimum.");
  if (!Number.isInteger(k) || k < 1 || k > 10000) throw new Error("Generate between 1 and 10,000 numbers.");
  const span = hi - lo + 1;
  if (span > 2 ** 32) throw new Error("The range can span at most 4,294,967,296 numbers.");
  if (unique && k > span) throw new Error(`Only ${span.toLocaleString("en-US")} different numbers exist in this range.`);
  const out = [], seen = new Set();
  while (out.length < k) {
    const v = lo + randomBelow(span, rand32);
    if (unique) { if (seen.has(v)) continue; seen.add(v); }
    out.push(v);
  }
  return sort ? out.sort((a, b) => a - b) : out;
}

export const CHARSETS = {
  lower: "abcdefghijklmnopqrstuvwxyz",
  upper: "ABCDEFGHIJKLMNOPQRSTUVWXYZ",
  digits: "0123456789",
  symbols: "!@#$%^&*()-_=+[]{};:,.?/~",
};
const AMBIGUOUS = /[Il1O0o|`'"]/g;

// Password with at least one character from every chosen set, shuffled
// (Fisher–Yates) so the guaranteed characters are not at fixed positions.
export function generatePassword({ length = 16, lower = true, upper = true, digits = true, symbols = true, excludeAmbiguous = false } = {}, rand32 = cryptoRand32) {
  const n = Number(length);
  const sets = Object.entries({ lower, upper, digits, symbols }).filter(([, on]) => on)
    .map(([k]) => (excludeAmbiguous ? CHARSETS[k].replace(AMBIGUOUS, "") : CHARSETS[k]));
  if (!sets.length) throw new Error("Choose at least one character type.");
  if (!Number.isInteger(n) || n < sets.length || n > 256) throw new Error(`Choose a length from ${Math.max(4, sets.length)} to 256.`);
  const pool = sets.join("");
  const chars = sets.map(set => set[randomBelow(set.length, rand32)]);
  while (chars.length < n) chars.push(pool[randomBelow(pool.length, rand32)]);
  for (let i = chars.length - 1; i > 0; i--) { const j = randomBelow(i + 1, rand32); [chars[i], chars[j]] = [chars[j], chars[i]]; }
  return { password: chars.join(""), poolSize: pool.length, entropyBits: n * Math.log2(pool.length) };
}

// Rough strength label from entropy bits.
export function strength(bits) {
  if (bits < 40) return "Weak";
  if (bits < 60) return "Fair";
  if (bits < 80) return "Strong";
  return "Very strong";
}
