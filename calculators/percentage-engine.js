// ToolVault percentage engine: the five everyday percentage questions.
// Pure functions; display rounding is done by the page.

const num = v => (typeof v === "string" && v.trim() === "" ? NaN : Number(v));

// What is p% of x?
export function percentOf(p, x) {
  return num(p) / 100 * num(x);
}

// a is what percent of b?
export function whatPercent(a, b) {
  const B = num(b);
  return B === 0 ? NaN : num(a) / B * 100;
}

// Percentage change from `from` to `to` (increase positive, decrease negative).
// Relative to |from| so a change from a negative base still has the right sign.
export function percentChange(from, to) {
  const F = num(from);
  return F === 0 ? NaN : (num(to) - F) / Math.abs(F) * 100;
}

// x increased (or decreased, with a negative p) by p%.
export function applyPercent(x, p) {
  return num(x) * (1 + num(p) / 100);
}

// Original value before a p% change produced `result` (reverse percentage),
// e.g. a price of 120 after a 20% increase was 100.
export function reversePercent(result, p) {
  const factor = 1 + num(p) / 100;
  return factor === 0 ? NaN : num(result) / factor;
}

// Percentage difference between two values, relative to their mean
// (symmetric: the order of a and b does not matter).
export function percentDifference(a, b) {
  const A = num(a), B = num(b), mean = (Math.abs(A) + Math.abs(B)) / 2;
  return mean === 0 ? NaN : Math.abs(A - B) / mean * 100;
}
