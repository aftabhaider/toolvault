import { test } from "node:test";
import assert from "node:assert/strict";
import { approx } from "./helpers.js";
import { percentOf, whatPercent, percentChange, applyPercent, reversePercent, percentDifference } from "../calculators/percentage-engine.js";
import { parseDate, toISO, daysBetween, addToDate, weekdaysBetween, age, spanYMD } from "../calculators/date-engine.js";
import { parseTime, shiftMinutes, formatHM, weekTotals } from "../calculators/time-card-engine.js";
import { gpa, cumulativeGpa, finalNeeded, gradeWithFinal, letterFor } from "../calculators/grade-engine.js";
import { awgDiameterMm, awgAreaMm2, awgForArea, swgDiameterMm, sheetThicknessIn, sheetGaugeFor, sheetGauges } from "../converters/gauge-engine.js";

const D = s => parseDate(s);

test("percentages", () => {
  approx(percentOf(15, 80), 12);
  approx(whatPercent(30, 120), 25);
  approx(percentChange(80, 100), 25);
  approx(percentChange(100, 80), -20);
  approx(percentChange(-50, -25), 50);
  approx(applyPercent(200, -15), 170);
  approx(reversePercent(120, 20), 100);
  approx(reversePercent(applyPercent(73.5, 8), 8), 73.5);
  approx(percentDifference(40, 60), 40);
  approx(percentDifference(60, 40), 40);
  assert.ok(Number.isNaN(whatPercent(5, 0)));
  assert.ok(Number.isNaN(percentChange(0, 5)));
  assert.ok(Number.isNaN(percentOf("", 5)));
});

test("date parsing rejects impossible dates", () => {
  assert.equal(toISO(D("2024-02-29")), "2024-02-29");
  assert.equal(D("2026-02-29"), null);
  assert.equal(D("2026-13-01"), null);
  assert.equal(D("not a date"), null);
});

test("days between and adding", () => {
  assert.equal(daysBetween(D("2026-01-01"), D("2026-12-31")), 364);
  assert.equal(daysBetween(D("2024-01-01"), D("2025-01-01")), 366);
  assert.equal(daysBetween(D("2026-03-29"), D("2026-03-30")), 1); // across EU DST change
  assert.equal(toISO(addToDate(D("2026-01-31"), { months: 1 })), "2026-02-28");
  assert.equal(toISO(addToDate(D("2024-01-31"), { months: 1 })), "2024-02-29");
  assert.equal(toISO(addToDate(D("2026-11-30"), { days: 90 })), "2027-02-28");
  assert.equal(toISO(addToDate(D("2026-03-15"), { days: -20 })), "2026-02-23");
  assert.equal(toISO(addToDate(D("2024-02-29"), { years: 1 })), "2025-02-28");
});

test("weekdays", () => {
  // Mon 2026-11-30 to Mon 2026-12-07: 5 weekdays exclusive, 6 inclusive.
  assert.equal(weekdaysBetween(D("2026-11-30"), D("2026-12-07")), 5);
  assert.equal(weekdaysBetween(D("2026-11-30"), D("2026-12-07"), true), 6);
  assert.equal(weekdaysBetween(D("2026-12-05"), D("2026-12-07")), 0); // Sat, Sun
  assert.equal(weekdaysBetween(D("2026-12-07"), D("2026-11-30")), -5);
});

test("age", () => {
  const a = age(D("1990-06-15"), D("2026-11-30"));
  assert.deepEqual([a.years, a.months, a.days], [36, 5, 15]);
  assert.equal(a.totalDays, daysBetween(D("1990-06-15"), D("2026-11-30")));
  assert.equal(toISO(a.nextBirthday), "2027-06-15");
  assert.equal(a.nextAge, 37);
  const b = age(D("2000-12-01"), D("2026-11-30"));
  assert.deepEqual([b.years, b.months, b.days, b.daysToNextBirthday], [25, 11, 29, 1]);
  const leap = age(D("2004-02-29"), D("2026-02-28"));
  assert.deepEqual([leap.years, leap.months, leap.days], [22, 0, 0]);
  const born = age(D("2026-11-30"), D("2026-11-30"));
  assert.deepEqual([born.years, born.months, born.days, born.daysToNextBirthday], [0, 0, 0, 365]);
  assert.throws(() => age(D("2027-01-01"), D("2026-01-01")), /on or before/);
});

test("span in years, months, days", () => {
  assert.deepEqual(spanYMD(D("2026-01-31"), D("2026-03-01")), { years: 0, months: 1, days: 1 });
  assert.deepEqual(spanYMD(D("2020-05-10"), D("2026-11-30")), { years: 6, months: 6, days: 20 });
  assert.deepEqual(spanYMD(D("2026-11-30"), D("2020-05-10")), { years: 6, months: 6, days: 20 });
});

test("time card", () => {
  assert.equal(parseTime("08:30"), 510);
  assert.equal(parseTime("24:00"), null);
  assert.equal(shiftMinutes("09:00", "17:30", 30), 480);
  assert.equal(shiftMinutes("22:00", "06:00", 0), 480); // overnight
  assert.throws(() => shiftMinutes("09:00", "10:00", 90), /break/);
  assert.equal(formatHM(495), "8:15");
  const days = Array.from({ length: 5 }, () => ({ start: "08:00", end: "17:30", breakMinutes: 30 }));
  const w = weekTotals(days, { hourlyRate: 20 });
  approx(w.hours, 45);
  approx(w.regularHours, 40);
  approx(w.overtimeHours, 5);
  approx(w.totalPay, 40 * 20 + 5 * 30);
  const blank = weekTotals([{ start: "", end: "" }, { start: "09:00", end: "12:00" }], { overtimeAfter: 0 });
  approx(blank.hours, 3);
  approx(blank.overtimeHours, 0);
});

test("GPA and final grade", () => {
  const term = [{ grade: "A", credits: 3 }, { grade: "B+", credits: 4 }, { grade: "C", credits: 3 }, { grade: "", credits: 3 }];
  approx(gpa(term).gpa, (4 * 3 + 3.3 * 4 + 2 * 3) / 10);
  assert.equal(gpa(term).credits, 10);
  const weighted = gpa([{ grade: "A", credits: 1, level: "ap" }, { grade: "B", credits: 1, level: "honors" }, { grade: "F", credits: 1, level: "ap" }], { weighted: true });
  approx(weighted.gpa, (5 + 3.5 + 0) / 3);
  assert.ok(Number.isNaN(gpa([]).gpa));
  approx(cumulativeGpa(3.2, 60, 3.8, 15), (3.2 * 60 + 3.8 * 15) / 75);
  approx(finalNeeded(85, 90, 25), 105);
  approx(finalNeeded(78, 80, 40), 83);
  approx(gradeWithFinal(78, finalNeeded(78, 80, 40), 40), 80);
  assert.throws(() => finalNeeded(80, 90, 0), /between 0 and 100/);
  assert.deepEqual([93, 92.9, 97, 89.5, 81, 65, 59.9].map(letterFor), ["A", "A-", "A+", "B+", "B-", "D", "F"]);
});

test("wire gauges match published values", () => {
  approx(awgDiameterMm(12), 2.0525, 1e-3);
  approx(awgAreaMm2(12), 3.309, 1e-3);
  approx(awgAreaMm2(10), 5.261, 1e-3);
  approx(awgDiameterMm(-3), 11.684, 1e-3); // 4/0
  approx(awgDiameterMm(0), 8.2515, 1e-3);  // 1/0
  approx(swgDiameterMm(14), 2.032, 1e-12);
  approx(swgDiameterMm(18), 1.2192, 1e-12);
  assert.deepEqual([awgForArea(2.5).nearest, awgForArea(2.5).atLeast], [13, 13]);
  assert.deepEqual([awgForArea(4).nearest, awgForArea(4).atLeast], [11, 11]);
  assert.deepEqual([awgForArea(6).nearest, awgForArea(6).atLeast], [9, 9]); // 6.634 mm² is closer than AWG 10 (5.261)
  assert.equal(awgForArea(0), null);
});

test("sheet metal gauges differ by material", () => {
  assert.equal(sheetThicknessIn("steel", 16), 0.0598);
  assert.equal(sheetThicknessIn("galvanized", 16), 0.0635);
  assert.equal(sheetThicknessIn("stainless", 16), 0.0625);
  assert.equal(sheetThicknessIn("aluminum", 16), 0.0508);
  assert.equal(sheetThicknessIn("aluminum", 10), 0.1019);
  assert.equal(sheetThicknessIn("aluminum", 20), 0.032);
  assert.ok(Number.isNaN(sheetThicknessIn("galvanized", 3)));
  assert.equal(sheetGaugeFor("steel", 1.5), 16);
  assert.equal(sheetGaugeFor("aluminum", 1.6), 14);
  // Thinner sheet as the gauge number rises, for every material.
  for (const m of ["steel", "galvanized", "stainless", "aluminum"]) {
    const g = sheetGauges(m);
    for (let i = 1; i < g.length; i++) assert.ok(sheetThicknessIn(m, g[i]) < sheetThicknessIn(m, g[i - 1]), `${m} ${g[i]}`);
  }
});
