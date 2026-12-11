// Text statistics and case conversion (pure functions, unit-tested).

// Words: runs of letters/digits, allowing inner apostrophes and hyphens
// ("don't", "well-known" = 1 word). Works for accented and non-Latin letters.
const WORD = /[\p{L}\p{N}]+(?:['’\-][\p{L}\p{N}]+)*/gu;
export const words = s => String(s ?? "").match(WORD) || [];

// Reading speed 238 wpm (Brysbaert 2019 meta-analysis, silent reading of
// English non-fiction); speaking ~150 wpm.
export const READ_WPM = 238, SPEAK_WPM = 150;

const STOP = new Set("a an and are as at be but by for from has have he her his i if in into is it its of on or our she so that the their them they this to was we were what when which who will with you your not do does did can could would should there than then been also about more just".split(" "));

export function countText(text) {
  const s = String(text ?? "");
  const w = words(s);
  const trimmed = s.trim();
  const sentences = trimmed ? (trimmed.match(/[^.!?…]+(?:[.!?…]+|$)/g) || []).filter(x => /[\p{L}\p{N}]/u.test(x)).length : 0;
  const paragraphs = trimmed ? trimmed.split(/\n\s*\n/).filter(p => p.trim()).length : 0;
  const chars = [...s].length;
  const charsNoSpaces = [...s.replace(/\s/g, "")].length;
  const freq = new Map();
  for (const x of w) { const k = x.toLowerCase(); if (k.length > 2 && !STOP.has(k) && !/^\d+$/.test(k)) freq.set(k, (freq.get(k) || 0) + 1); }
  const top = [...freq].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 10)
    .map(([word, count]) => ({ word, count, percent: w.length ? count / w.length * 100 : 0 }));
  return {
    words: w.length, chars, charsNoSpaces, sentences, paragraphs,
    lines: s ? s.split("\n").length : 0,
    readingMinutes: w.length / READ_WPM, speakingMinutes: w.length / SPEAK_WPM,
    avgWordLength: w.length ? w.reduce((n, x) => n + [...x].length, 0) / w.length : 0,
    top,
  };
}

// Short words kept lower case in title case (unless first or last).
const SMALL = new Set("a an and as at but by en for if in nor of on or per the to vs via".split(" "));
const cap = w => w ? w[0].toLocaleUpperCase() + w.slice(1) : w;
const splitWords = s => String(s).replace(/([\p{Ll}\p{N}])(\p{Lu})/gu, "$1 $2").split(/[^\p{L}\p{N}]+/u).filter(Boolean);

export const CASES = ["upper", "lower", "sentence", "title", "capitalized", "alternating", "inverse", "camel", "pascal", "snake", "kebab", "constant"];
export function convertCase(text, mode) {
  const s = String(text ?? "");
  switch (mode) {
    case "upper": return s.toLocaleUpperCase();
    case "lower": return s.toLocaleLowerCase();
    case "sentence": {
      // Lower-case everything, then capitalise the first letter of each sentence and "i".
      return s.toLocaleLowerCase()
        .replace(/(^\s*|[.!?…]\s+|\n\s*)(\p{L})/gu, (m, a, b) => a + b.toLocaleUpperCase())
        .replace(/\bi\b/g, "I");
    }
    case "title": {
      const parts = s.toLocaleLowerCase().split(/(\s+)/);
      const idx = parts.map((p, i) => (/\S/.test(p) ? i : -1)).filter(i => i >= 0);
      const first = idx[0], last = idx[idx.length - 1];
      return parts.map((p, i) => {
        if (!/\S/.test(p)) return p;
        const core = p.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");
        if (i !== first && i !== last && SMALL.has(core)) return p;
        return p.replace(/\p{L}/u, c => c.toLocaleUpperCase()).replace(/-(\p{L})/gu, (m, c) => "-" + c.toLocaleUpperCase());
      }).join("");
    }
    case "capitalized": return s.toLocaleLowerCase().replace(/(^|[^\p{L}\p{N}'’])(\p{L})/gu, (m, a, b) => a + b.toLocaleUpperCase());
    case "alternating": { let i = 0; return [...s].map(c => (/\p{L}/u.test(c) ? (i++ % 2 ? c.toLocaleUpperCase() : c.toLocaleLowerCase()) : c)).join(""); }
    case "inverse": return [...s].map(c => (c === c.toLocaleUpperCase() ? c.toLocaleLowerCase() : c.toLocaleUpperCase())).join("");
    case "camel": { const w = splitWords(s).map(x => x.toLocaleLowerCase()); return w.map((x, i) => (i ? cap(x) : x)).join(""); }
    case "pascal": return splitWords(s).map(x => cap(x.toLocaleLowerCase())).join("");
    case "snake": return splitWords(s).map(x => x.toLocaleLowerCase()).join("_");
    case "kebab": return splitWords(s).map(x => x.toLocaleLowerCase()).join("-");
    case "constant": return splitWords(s).map(x => x.toLocaleUpperCase()).join("_");
    default: throw new Error(`Unknown case: ${mode}`);
  }
}
