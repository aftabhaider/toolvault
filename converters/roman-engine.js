// Roman numerals (standard subtractive form, 1–3999).
const TABLE = [[1000, "M"], [900, "CM"], [500, "D"], [400, "CD"], [100, "C"], [90, "XC"], [50, "L"], [40, "XL"], [10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"]];

export function toRoman(value) {
  const n = Number(value);
  if (!Number.isInteger(n) || n < 1 || n > 3999) throw new Error("Enter a whole number from 1 to 3,999.");
  let out = "", r = n;
  for (const [v, s] of TABLE) while (r >= v) { out += s; r -= v; }
  return out;
}

// Parses a numeral and accepts only the standard form (so "IIII", "IC" or
// "VX" are rejected with a hint showing the correct spelling).
export function fromRoman(text) {
  const s = String(text ?? "").trim().toUpperCase();
  if (!s) throw new Error("Enter a Roman numeral.");
  if (!/^[MDCLXVI]+$/.test(s)) throw new Error("Use only the letters I, V, X, L, C, D and M.");
  const V = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 };
  let total = 0;
  for (let i = 0; i < s.length; i++) {
    const a = V[s[i]], b = V[s[i + 1]] || 0;
    total += a < b ? -a : a;
  }
  if (total < 1 || total > 3999 || toRoman(total) !== s) {
    const hint = total >= 1 && total <= 3999 ? ` The standard form of ${total} is ${toRoman(total)}.` : "";
    throw new Error(`“${s}” is not a standard Roman numeral.${hint}`);
  }
  return total;
}
