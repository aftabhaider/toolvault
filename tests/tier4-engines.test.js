import { test } from "node:test";
import assert from "node:assert/strict";
import { approx } from "./helpers.js";
import { convert } from "../converters/convert-engine.js";
import { toRoman, fromRoman } from "../converters/roman-engine.js";
import { hoursBetween, addToClock, decimalToHM } from "../calculators/hours-engine.js";
import { countText, convertCase, words } from "../text/text-engine.js";
import { randomBelow, randomIntegers, generatePassword, CHARSETS, strength } from "../text/random-engine.js";
import { wifiPayload, emailPayload, phonePayload, textPayload } from "../text/qr-payload.js";

test("area and speed units", () => {
  approx(convert(1000, "ft2", "m2"), 92.90304, 1e-9);
  approx(convert(1, "m2", "ft2"), 10.763910416709722, 1e-9);
  approx(convert(1, "acre", "ft2"), 43560, 1e-6);
  approx(convert(1, "ha", "acre"), 2.471053814671653, 1e-9);
  approx(convert(60, "mph", "kmh"), 96.56064, 1e-9);
  approx(convert(100, "kmh", "mph"), 62.13711922373339, 1e-9);
  approx(convert(1, "knot", "kmh"), 1.852, 1e-12);
  assert.throws(() => convert(1, "ft2", "mph"), /Cannot convert/);
});

test("Roman numerals", () => {
  const cases = { 1: "I", 4: "IV", 9: "IX", 14: "XIV", 40: "XL", 90: "XC", 400: "CD", 1994: "MCMXCIV", 2026: "MMXXVI", 3999: "MMMCMXCIX" };
  for (const [n, r] of Object.entries(cases)) { assert.equal(toRoman(Number(n)), r); assert.equal(fromRoman(r), Number(n)); }
  for (let n = 1; n <= 3999; n++) assert.equal(fromRoman(toRoman(n)), n);
  assert.equal(fromRoman(" mmxxvi "), 2026);
  assert.throws(() => fromRoman("IIII"), /standard form of 4 is IV/);
  assert.throws(() => fromRoman("IC"), /99 is XCIX/);
  assert.throws(() => fromRoman("ABC"), /only the letters/);
  assert.throws(() => toRoman(0), /1 to 3,999/);
  assert.throws(() => toRoman(4000), /1 to 3,999/);
  assert.throws(() => toRoman(2.5), /whole number/);
});

test("hours between times and clock arithmetic", () => {
  assert.deepEqual(hoursBetween("09:00", "17:30", 30), { minutes: 480, hours: 8, hm: "8:00" });
  assert.equal(hoursBetween("22:00", "06:15").hm, "8:15");
  assert.equal(hoursBetween("9", "10"), null);
  assert.deepEqual(addToClock("22:30", 3, 45), { time24: "02:15", time12: "2:15 AM", dayOffset: 1 });
  assert.deepEqual(addToClock("01:00", 2, 0, -1), { time24: "23:00", time12: "11:00 PM", dayOffset: -1 });
  assert.equal(addToClock("12:00", 0, 0).time12, "12:00 PM");
  assert.equal(addToClock("00:05", 0, 0).time12, "12:05 AM");
  assert.equal(addToClock("08:00", 50, 0).dayOffset, 2);
  assert.equal(decimalToHM(7.75), "7:45");
});

test("word counter", () => {
  const t = countText("Hello world. Don't stop — it's well-known!\n\nSecond paragraph here?");
  assert.equal(t.words, 9);
  assert.equal(t.sentences, 3);
  assert.equal(t.paragraphs, 2);
  assert.equal(countText("").words, 0);
  assert.equal(countText("   ").sentences, 0);
  assert.deepEqual(words("café naïve 2026 e-mail"), ["café", "naïve", "2026", "e-mail"]);
  assert.equal(countText("a b").chars, 3);
  assert.equal(countText("a b").charsNoSpaces, 2);
  approx(countText(Array(476).fill("word").join(" ")).readingMinutes, 2);
  const k = countText("Solar panels and solar batteries. Solar power!");
  assert.deepEqual(k.top[0], { word: "solar", count: 3, percent: 3 / 7 * 100 });
});

test("case converter", () => {
  assert.equal(convertCase("hello WORLD", "upper"), "HELLO WORLD");
  assert.equal(convertCase("HELLO. how ARE you? i am fine", "sentence"), "Hello. How are you? I am fine");
  assert.equal(convertCase("the lord of the rings", "title"), "The Lord of the Rings");
  assert.equal(convertCase("a tale of two cities", "title"), "A Tale of Two Cities");
  assert.equal(convertCase("what is it for", "title"), "What Is It For");
  assert.equal(convertCase("hello world-wide web", "capitalized"), "Hello World-Wide Web");
  assert.equal(convertCase("Hello World", "inverse"), "hELLO wORLD");
  assert.equal(convertCase("user first name", "camel"), "userFirstName");
  assert.equal(convertCase("userFirstName", "snake"), "user_first_name");
  assert.equal(convertCase("User First-Name", "kebab"), "user-first-name");
  assert.equal(convertCase("max retry count", "constant"), "MAX_RETRY_COUNT");
  assert.equal(convertCase("max retry count", "pascal"), "MaxRetryCount");
  assert.equal(convertCase("abc", "alternating"), "aBc");
});

// Deterministic 32-bit source (xorshift) for reproducible tests.
const seq = (seed = 2463534242) => () => { seed ^= seed << 13; seed >>>= 0; seed ^= seed >>> 17; seed ^= seed << 5; return (seed >>>= 0); };

test("random numbers are in range, unique when asked, and unbiased", () => {
  const r = seq();
  const xs = Array.from({ length: 6 }, () => randomIntegers({ min: 1, max: 6, count: 10000 }, r)).flat();
  assert.ok(xs.every(x => x >= 1 && x <= 6 && Number.isInteger(x)));
  const counts = [1, 2, 3, 4, 5, 6].map(v => xs.filter(x => x === v).length);
  assert.ok(counts.every(c => Math.abs(c - 10000) < 400), counts.join());
  const u = randomIntegers({ min: 1, max: 49, count: 6, unique: true, sort: true }, r);
  assert.equal(new Set(u).size, 6);
  assert.deepEqual(u, [...u].sort((a, b) => a - b));
  assert.throws(() => randomIntegers({ min: 1, max: 5, count: 6, unique: true }, r), /Only 5/);
  assert.throws(() => randomIntegers({ min: 5, max: 1 }, r), /at least the minimum/);
  // Rejection: values in the biased tail are skipped.
  let calls = 0; const tail = () => (calls++ === 0 ? 2 ** 32 - 1 : 7);
  assert.equal(randomBelow(3, tail), 1); assert.equal(calls, 2);
});

test("password generator", () => {
  const r = seq(99);
  for (let i = 0; i < 200; i++) {
    const { password } = generatePassword({ length: 12 }, r);
    assert.equal(password.length, 12);
    for (const set of Object.values(CHARSETS)) assert.ok([...password].some(c => set.includes(c)), password);
  }
  const d = generatePassword({ length: 20, lower: false, upper: false, symbols: false }, r);
  assert.match(d.password, /^\d{20}$/);
  approx(d.entropyBits, 20 * Math.log2(10));
  const a = generatePassword({ length: 64, excludeAmbiguous: true }, r);
  assert.doesNotMatch(a.password, /[Il1O0o]/);
  assert.throws(() => generatePassword({ lower: false, upper: false, digits: false, symbols: false }), /at least one/);
  assert.equal(strength(generatePassword({ length: 16 }, r).entropyBits), "Very strong");
});

test("QR payloads", () => {
  assert.equal(wifiPayload({ ssid: "Home;Net", password: 'pa:ss"1', security: "WPA" }), 'WIFI:T:WPA;S:Home\\;Net;P:pa\\:ss\\"1;;');
  assert.equal(wifiPayload({ ssid: "Cafe", security: "nopass", hidden: true }), "WIFI:T:nopass;S:Cafe;H:true;;");
  assert.throws(() => wifiPayload({ ssid: "x", security: "WPA" }), /password/);
  assert.equal(emailPayload({ to: "a@b.co", subject: "Hi there" }), "mailto:a@b.co?subject=Hi%20there");
  assert.equal(phonePayload("+1 (555) 010-9999"), "tel:+15550109999");
  assert.throws(() => textPayload("  "), /Enter/);
});
